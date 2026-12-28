// =========================================================================
// 4. 페이지 편집
//  - PDF.js로 페이지별 썸네일을 그리고, 순서 변경 · 90° 누적 회전 · 삭제를 편집합니다.
//  - 저장 시 pdf-lib으로 현재 순서대로 페이지만 복사하고 회전(/Rotate)을 더해
//    새 PDF를 만듭니다. → 원본 텍스트·벡터는 그대로 유지(재압축·평탄화 없음).
// 100% 로컬: PDF.js(썸네일) + pdf-lib(복사·회전) 모두 로컬 파일.
// =========================================================================

import { PDFDocument, degrees } from '../lib/pdf-lib.esm.min.js';
import {
  openPdf, formatBytes, baseName, sanitizeFilename, readFileAsBytes, downloadBlob,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult, bindDropzone, blockWindowFileDrop,
  bindPointerReorder, fetchSampleFile, friendlyError,
  showHandoff, hideHandoff, initHandoff, clearHandoffBanner, trackToolUse,
} from './core.js?v=20261228c';

const THUMB_MAX_PX = 420;   // 썸네일 캔버스의 긴 변 최대 픽셀

let els = null;
let state = null;
// state = {
//   pdf, bytes, name, size, numPages, exporting,
//   all: Page[],                  // 원본 순서 그대로의 페이지 목록
//   byUid: Map<number, Page>,
//   order: number[],              // 현재 화면에 남아 있는 페이지 uid 순서
// }
// Page = { uid, origIndex, baseRotate, delta, deleted, renderSeq,
//          card, canvas, loading, rotEl, numEl, prevBtn, nextBtn, rotBtn, delBtn }

let uidSeq = 0;
let loadSeq = 0;

export function initPageEdit() {
  els = {
    drop: document.getElementById('edit-drop'),
    input: document.getElementById('edit-input'),
    workspace: document.getElementById('edit-workspace'),
    fileName: document.getElementById('edit-file-name'),
    fileMeta: document.getElementById('edit-file-meta'),
    change: document.getElementById('edit-change'),
    count: document.getElementById('edit-count'),
    state: document.getElementById('edit-state'),
    reset: document.getElementById('edit-reset'),
    filename: document.getElementById('edit-filename'),
    run: document.getElementById('edit-run'),
    pages: document.getElementById('edit-pages'),
    result: document.getElementById('edit-result'),
    handoff: document.getElementById('edit-handoff'),
    sample: document.getElementById('edit-sample'),
  };

  bindDropzone(els.drop, els.input, (files) => loadFile(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());
  els.reset.addEventListener('click', resetAll);
  els.run.addEventListener('click', runExport);
  if (els.sample) {
    els.sample.addEventListener('click', async () => {
      try {
        els.sample.disabled = true;
        const file = await fetchSampleFile('samples/sample-application.pdf', 'sample-application.pdf', 'application/pdf');
        await loadFile(file);
      } catch (err) {
        console.error(err);
        showToast(friendlyError(err, '샘플 파일을 불러오지 못했습니다.'));
      } finally {
        els.sample.disabled = false;
      }
    });
  }

  // 카드 버튼 (이벤트 위임)
  els.pages.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || !state || state.exporting) return;
    const card = btn.closest('.edit-card');
    if (!card) return;
    const uid = Number(card.dataset.uid);
    const act = btn.dataset.act;
    if (act === 'prev') movePage(uid, -1);
    else if (act === 'next') movePage(uid, 1);
    else if (act === 'rotate') rotatePage(uid);
    else if (act === 'delete') deletePage(uid);
  });

  // 카드 끌어서 순서 바꾸기
  let dragUid = null;

  els.pages.addEventListener('dragstart', (e) => {
    const card = e.target.closest ? e.target.closest('.edit-card') : null;
    if (!card || !state || state.exporting) {
      e.preventDefault();
      return;
    }
    dragUid = Number(card.dataset.uid);
    card.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', String(dragUid)); } catch (_) { /* ignore */ }
    }
  });

  els.pages.addEventListener('dragend', () => {
    dragUid = null;
    clearDragClasses();
  });

  els.pages.addEventListener('dragover', (e) => {
    if (dragUid == null) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const card = e.target.closest ? e.target.closest('.edit-card') : null;
    els.pages.querySelectorAll('.edit-card').forEach((c) => {
      c.classList.toggle('drop-target', !!card && c === card && Number(c.dataset.uid) !== dragUid);
    });
  });

  els.pages.addEventListener('drop', (e) => {
    if (dragUid == null) return;
    e.preventDefault();
    const card = e.target.closest ? e.target.closest('.edit-card') : null;
    const fromUid = dragUid;
    dragUid = null;
    clearDragClasses();
    if (!card || !state) return;
    const toUid = Number(card.dataset.uid);
    const from = state.order.indexOf(fromUid);
    const to = state.order.indexOf(toUid);
    if (from < 0 || to < 0 || from === to) return;
    const [moved] = state.order.splice(from, 1);
    state.order.splice(to, 0, moved);   // 끌어다 놓은 카드가 대상 카드의 자리를 차지합니다.
    syncOrderDom();
    markChanged();
    showToast(`원본 ${state.byUid.get(fromUid).origIndex + 1}쪽을 ${to + 1}번째 자리로 옮겼습니다.`);
  });

  // 터치(손가락)로 카드 손잡이(⋮⋮)를 끌어 순서 바꾸기 — Pointer Events
  bindPointerReorder(els.pages, {
    itemSelector: '.edit-card',
    handleSelector: '.drag-handle',
    getId: (el) => el.dataset.uid,
    layout: 'grid',
    canStart: () => !!state && !state.exporting,
    onDrop: (orderUids, changed, dragUid) => {
      if (!state) return;
      if (!changed) {
        syncOrderDom();
        return;
      }
      const prev = state.order.slice();
      const next = orderUids.map(Number).filter((uid) => state.byUid.has(uid));
      if (next.length !== state.order.length) {
        syncOrderDom();
        return;
      }
      state.order = next;
      syncOrderDom();
      markChanged();
      const uid = Number(dragUid);
      const from = prev.indexOf(uid);
      const to = next.indexOf(uid);
      if (from >= 0 && to >= 0 && from !== to) {
        const pg = state.byUid.get(uid);
        showToast(`원본 ${pg.origIndex + 1}쪽을 ${to + 1}번째 자리로 옮겼습니다.`);
      }
    },
  });

  updateUi();
}

function clearDragClasses() {
  els.pages.querySelectorAll('.edit-card').forEach((c) => c.classList.remove('dragging', 'drop-target'));
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/password|비밀번호/i.test(msg)) return msg;
  if (/Invalid PDF|No PDF/i.test(msg)) return '올바른 PDF 파일이 아닙니다.';
  return friendlyError(err, msg);
}

function teardown() {
  if (state) {
    if (state.pdf) {
      try { state.pdf.destroy(); } catch (_) { /* ignore */ }
    }
    for (const pg of state.all) {
      pg.canvas.width = 0;
      pg.canvas.height = 0;
    }
  }
  state = null;
  if (els?.pages) els.pages.innerHTML = '';
  if (els?.result) hideResult(els.result);
  if (els?.handoff) hideHandoff(els.handoff);
}

async function loadFile(file) {
  if (!file) return false;
  clearHandoffBanner();
  if (state?.exporting) {
    showToast('저장이 끝난 뒤에 다른 파일을 불러와 주세요.');
    return false;
  }
  if (!(file.type === 'application/pdf' || /\.pdf$/i.test(file.name))) {
    showToast('PDF 파일만 불러올 수 있습니다.');
    return false;
  }

  const myLoad = ++loadSeq;
  showBusy('PDF 페이지를 불러오는 중입니다…', file.name);

  try {
    const bytes = await readFileAsBytes(file);
    const pdf = await openPdf(bytes);
    if (myLoad !== loadSeq) {
      try { await pdf.destroy(); } catch (_) { /* ignore */ }
      return false;
    }

    teardown();

    const all = [];
    for (let i = 0; i < pdf.numPages; i++) {
      const page = await pdf.getPage(i + 1);
      const raw = Number(page.rotate) || 0;
      const baseRotate = ((Math.round(raw / 90) * 90) % 360 + 360) % 360;
      all.push(createPageEntry(i, baseRotate));
    }

    state = {
      pdf, bytes, name: file.name, size: file.size, numPages: pdf.numPages,
      all, byUid: new Map(all.map((p) => [p.uid, p])),
      order: all.map((p) => p.uid), exporting: false,
    };

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${pdf.numPages}페이지 · ${formatBytes(file.size)} · 페이지 순서·회전·삭제를 편집할 수 있습니다`;
    els.filename.value = `${baseName(file.name)}_편집.pdf`;
    hideResult(els.result);

    for (const pg of all) els.pages.appendChild(pg.card);
    syncOrderDom();
    updateUi();

    for (let i = 0; i < all.length; i++) {
      if (state?.pdf !== pdf || myLoad !== loadSeq) return false;
      updateBusy(`${i + 1} / ${all.length}페이지 미리보기 준비 중…`, i / all.length);
      await renderThumb(all[i]);
      await new Promise((r) => setTimeout(r, 0));
    }

    if (state?.pdf !== pdf || myLoad !== loadSeq) return false;
    updateBusy('', 1);
    showToast(`PDF를 불러왔습니다 (${pdf.numPages}페이지). 카드를 끌어 순서를 바꾸거나 회전·삭제해 보세요.`);
    return true;
  } catch (err) {
    console.error(err);
    showToast(humanError(err));
    return false;
  } finally {
    if (myLoad === loadSeq) hideBusy();
  }
}

function createPageEntry(origIndex, baseRotate) {
  const uid = ++uidSeq;

  const card = document.createElement('article');
  card.className = 'edit-card';
  card.draggable = true;
  card.dataset.uid = String(uid);
  card.dataset.orig = String(origIndex);

  const head = document.createElement('div');
  head.className = 'edit-card-head';

  const drag = document.createElement('span');
  drag.className = 'drag-handle';
  drag.setAttribute('aria-hidden', 'true');
  drag.textContent = '⋮⋮';

  const num = document.createElement('span');
  num.className = 'edit-order';
  num.textContent = String(origIndex + 1);

  const origin = document.createElement('span');
  origin.className = 'edit-origin';
  origin.textContent = `원본 ${origIndex + 1}쪽`;

  const spacer = document.createElement('span');
  spacer.className = 'tool-spacer';

  const rot = document.createElement('span');
  rot.className = 'edit-rot';
  rot.hidden = true;
  rot.title = '현재 회전 각도';

  head.append(drag, num, origin, spacer, rot);

  const wrap = document.createElement('div');
  wrap.className = 'edit-thumb-wrap';

  const canvas = document.createElement('canvas');
  canvas.className = 'edit-thumb';
  canvas.setAttribute('aria-label', `원본 ${origIndex + 1}쪽 미리보기`);

  const loading = document.createElement('div');
  loading.className = 'edit-loading';
  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  const loadingText = document.createElement('span');
  loadingText.textContent = '미리보기 준비 중…';
  loading.append(spinner, loadingText);

  wrap.append(canvas, loading);

  const actions = document.createElement('div');
  actions.className = 'edit-actions';

  const mkBtn = (act, label, title, cls) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `icon-btn${cls ? ' ' + cls : ''}`;
    b.dataset.act = act;
    b.textContent = label;
    b.title = title;
    b.setAttribute('aria-label', `${title}: 원본 ${origIndex + 1}쪽`);
    return b;
  };

  const prevBtn = mkBtn('prev', '←', '앞쪽으로 이동', '');
  const nextBtn = mkBtn('next', '→', '뒤쪽으로 이동', '');
  const rotBtn = mkBtn('rotate', '↻ 90°', '시계 방향 90° 회전', 'rotate');
  const delBtn = mkBtn('delete', '✕', '이 페이지 삭제', 'danger');
  actions.append(prevBtn, nextBtn, rotBtn, delBtn);

  card.append(head, wrap, actions);

  return {
    uid, origIndex, baseRotate, delta: 0, deleted: false, renderSeq: 0,
    card, canvas, loading, rotEl: rot, numEl: num, prevBtn, nextBtn, rotBtn, delBtn,
  };
}

/** PDF.js로 페이지 썸네일을 (기존 회전 + 편집 회전) 각도로 그립니다. */
async function renderThumb(pg) {
  const st = state;
  if (!st) return;
  const seq = ++pg.renderSeq;
  pg.loading.hidden = false;
  pg.loading.querySelector('span').textContent = '미리보기 준비 중…';

  try {
    const page = await st.pdf.getPage(pg.origIndex + 1);
    if (state !== st || pg.renderSeq !== seq) return;

    const rotation = (((pg.baseRotate + pg.delta) % 360) + 360) % 360;
    const vp1 = page.getViewport({ scale: 1, rotation });
    const scale = Math.min(THUMB_MAX_PX / vp1.width, THUMB_MAX_PX / vp1.height);
    const vp = page.getViewport({ scale, rotation });

    const canvas = pg.canvas;
    canvas.width = Math.max(1, Math.ceil(vp.width));
    canvas.height = Math.max(1, Math.ceil(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    if (state !== st || pg.renderSeq !== seq) return;

    canvas.dataset.rendered = 'true';
    pg.loading.hidden = true;
  } catch (err) {
    console.error(err);
    if (pg.renderSeq === seq) {
      pg.loading.querySelector('span').textContent = '미리보기를 표시하지 못했습니다.';
      const sp = pg.loading.querySelector('.spinner');
      if (sp) sp.remove();
    }
  }
}

function updateRotBadge(pg) {
  pg.rotEl.hidden = pg.delta === 0;
  pg.rotEl.textContent = pg.delta ? `${pg.delta}°` : '';
}

/** 현재 order 순서대로 DOM 카드를 다시 배치하고 번호·버튼 상태를 갱신합니다. */
function syncOrderDom() {
  if (!state) return;
  const n = state.order.length;
  const canDelete = n > 1;
  state.order.forEach((uid, i) => {
    const pg = state.byUid.get(uid);
    els.pages.appendChild(pg.card);
    pg.numEl.textContent = String(i + 1);
    pg.prevBtn.disabled = i === 0;
    pg.nextBtn.disabled = i === n - 1;
    pg.delBtn.disabled = !canDelete;
    pg.delBtn.title = canDelete ? '이 페이지 삭제' : '최소 1페이지는 남아야 합니다';
    pg.card.setAttribute('aria-label', `${i + 1}번째 페이지 (원본 ${pg.origIndex + 1}쪽)`);
  });
}

function isDirty() {
  if (!state) return false;
  if (state.order.length !== state.numPages) return true;
  return state.order.some((uid, i) => {
    const pg = state.byUid.get(uid);
    return pg.origIndex !== i || pg.delta !== 0;
  });
}

function describeChanges() {
  if (!state) return '';
  const parts = [];
  const remaining = state.order.length;
  const deleted = state.numPages - remaining;
  if (deleted > 0) parts.push(`삭제 ${deleted}페이지`);
  const rotated = state.order.filter((uid) => state.byUid.get(uid).delta !== 0).length;
  if (rotated > 0) parts.push(`회전 ${rotated}페이지`);
  const keptOriginal = state.all.filter((p) => !p.deleted).map((p) => p.origIndex);
  const orderChanged = !keptOriginal.every((v, i) => v === state.byUid.get(state.order[i]).origIndex);
  if (orderChanged) parts.push('순서 변경');
  return parts.length ? parts.join(' · ') : '원본 그대로';
}

function updateUi() {
  if (!els) return;
  if (!state) {
    els.reset.disabled = true;
    els.run.disabled = true;
    return;
  }
  const remaining = state.order.length;
  const deleted = state.numPages - remaining;
  els.count.textContent = deleted > 0
    ? `${remaining}페이지 / 원본 ${state.numPages}페이지`
    : `${state.numPages}페이지`;
  const dirty = isDirty();
  els.state.textContent = dirty ? '변경 사항 있음' : '변경 없음';
  els.state.classList.toggle('dirty', dirty);
  els.reset.disabled = !dirty || state.exporting;
  els.run.disabled = state.exporting;
  els.change.disabled = state.exporting;
  els.filename.disabled = state.exporting;
}

function markChanged() {
  updateUi();
  hideResult(els.result);
  hideHandoff(els.handoff);
}

function movePage(uid, dir) {
  if (!state || state.exporting) return;
  const idx = state.order.indexOf(uid);
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= state.order.length) return;
  [state.order[idx], state.order[next]] = [state.order[next], state.order[idx]];
  syncOrderDom();
  markChanged();
}

function rotatePage(uid) {
  if (!state || state.exporting) return;
  const pg = state.byUid.get(uid);
  if (!pg || pg.deleted) return;
  pg.delta = (pg.delta + 90) % 360;
  updateRotBadge(pg);
  pg.card.classList.toggle('is-rotated', pg.delta !== 0);
  renderThumb(pg);
  markChanged();
}

function deletePage(uid) {
  if (!state || state.exporting) return;
  if (state.order.length <= 1) {
    showToast('최소 1페이지는 남아야 합니다.');
    return;
  }
  const idx = state.order.indexOf(uid);
  if (idx < 0) return;
  const pg = state.byUid.get(uid);
  pg.deleted = true;
  pg.renderSeq += 1;          // 진행 중인 썸네일 렌더 결과 무시
  state.order.splice(idx, 1);
  pg.card.remove();
  syncOrderDom();
  markChanged();
  showToast(`원본 ${pg.origIndex + 1}쪽을 삭제했습니다. (${state.order.length}페이지 남음 · '처음 상태로'로 되돌릴 수 있습니다)`);
}

function resetAll() {
  if (!state || state.exporting) return;
  if (!isDirty()) return;
  const needRender = [];
  for (const pg of state.all) {
    if (pg.delta !== 0 && pg.canvas.dataset.rendered === 'true') needRender.push(pg);
    pg.delta = 0;
    pg.deleted = false;
    updateRotBadge(pg);
    pg.card.classList.remove('is-rotated', 'dragging', 'drop-target');
  }
  state.order = state.all.map((p) => p.uid);
  for (const pg of state.all) els.pages.appendChild(pg.card);
  syncOrderDom();
  markChanged();
  needRender.forEach((pg) => renderThumb(pg));
  showToast('모든 변경 사항을 처음 상태로 되돌렸습니다.');
}

async function runExport() {
  if (!state || state.exporting) return;
  const order = state.order.slice();
  if (order.length === 0) {
    showToast('저장할 페이지가 없습니다.');
    return;
  }

  state.exporting = true;
  updateUi();
  showBusy('페이지 편집본을 만드는 중입니다…', `0 / ${order.length}페이지`);

  try {
    const src = await PDFDocument.load(state.bytes.slice(), {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    updateBusy(`${order.length}페이지를 복사하는 중…`, 0.3);
    const indices = order.map((uid) => state.byUid.get(uid).origIndex);
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, indices);

    copied.forEach((p, i) => {
      const pg = state.byUid.get(order[i]);
      if (pg.delta) {
        const cur = Number(p.getRotation()?.angle) || 0;
        const nextAngle = (((cur + pg.delta) % 360) + 360) % 360;
        p.setRotation(degrees(nextAngle));
      }
      out.addPage(p);
    });

    updateBusy('PDF 파일로 저장하는 중…', 0.9);

    let filename = sanitizeFilename(els.filename.value) || `${baseName(state.name)}_편집`;
    if (!/\.pdf$/i.test(filename)) filename += '.pdf';

    out.setTitle(`${baseName(state.name)} (페이지 편집본)`);
    out.setSubject('페이지 순서·회전·삭제 편집본');
    out.setCreator('WorkOnDevice — 100% 브라우저 로컬 처리');
    out.setProducer('pdf-lib (100% browser-local)');
    out.setCreationDate(new Date());
    out.setModificationDate(new Date());

    const bytes = await out.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });

    renderResult(els.result, {
      ok: true,
      title: `페이지 편집 완료 · ${order.length}페이지`,
      meta: `${filename} · 원본 ${state.numPages}페이지 ${formatBytes(state.size)} → ${order.length}페이지 ${formatBytes(blob.size)} · ${describeChanges()}`,
      preview: [{ name: filename, blob, type: 'application/pdf' }],
      previewNote: '‘🔍 크게 확인’으로 페이지 순서·회전을 확인한 뒤 ‘⬇ .pdf 다운로드’를 누르세요. ‘다음 단계로 바로 이어가기’는 다운로드 없이 바로 다음 도구로 넘깁니다.',
      actions: [
        { label: '⬇ .pdf 다운로드', primary: true, save: true, onClick: () => downloadBlob(blob, filename) },
      ],
    });
    // 결과가 준비되면 ‘다음 단계로 바로 이어가기’ — 방금 만든 PDF를 IndexedDB에 잠깐 담아 다음 도구로 넘깁니다.
    showHandoff(els.handoff, { from: 'pdf-edit', blob, filename });
    trackToolUse('pdf-pageedit');

    // 20261228c: 자동 다운로드하지 않습니다 — 확인 후 결과 카드의 ‘⬇ .pdf 다운로드’ 버튼으로 저장합니다.
    showToast(`페이지 편집 결과가 준비되었습니다 (${order.length}페이지) — ‘크게 확인’으로 확인한 뒤 ‘⬇ .pdf 다운로드’를 눌러 저장하세요.`);
  } catch (err) {
    console.error(err);
    hideHandoff(els.handoff);
    renderResult(els.result, {
      ok: false,
      title: '페이지 편집 PDF를 만들지 못했습니다',
      meta: humanError(err),
    });
    showToast('저장 중 오류가 발생했습니다.');
  } finally {
    if (state) state.exporting = false;
    updateUi();
    hideBusy();
  }
}


// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initPageEdit();
  // 이전 도구에서 ‘다음 단계로’ 넘어온 PDF(?handoff=1)를 자동으로 불러옵니다. (IndexedDB 1회용 · 서버 전송 없음)
  initHandoff('pdf-edit', els.workspace, (file) => loadFile(file));
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] PDF 페이지 편집 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
