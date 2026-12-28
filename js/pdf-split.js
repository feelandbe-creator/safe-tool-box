// =========================================================================
// PDF 페이지 분할 · 추출
//  - PDF.js로 페이지별 썸네일을 그리고, 페이지 카드를 클릭하거나 범위(1-3, 5)를 입력해 선택합니다.
//  - pdf-lib으로 선택한 페이지만 새 PDF로 복사합니다. → 원본 텍스트·벡터 유지.
//  - 분할 방식: 한 파일로 추출 / 범위마다 나누기 / 한 장씩 나누기
// 100% 로컬: PDF.js(썸네일) + pdf-lib(추출·분할) 모두 사이트에 포함된 로컬 파일.
// =========================================================================

import { PDFDocument } from '../lib/pdf-lib.esm.min.js';
import {
  openPdf, formatBytes, baseName, sanitizeFilename, readFileAsBytes, downloadBlob,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult, bindDropzone,
  blockWindowFileDrop, raf, fetchSampleFile, friendlyError, throwIfBusyCancelled, isBusyCancelled, downloadZip,
  showHandoff, hideHandoff, initHandoff, clearHandoffBanner, trackToolUse,
} from './core.js?v=20261228c';

const isAbort = () => isBusyCancelled();
function abortedError() { const e = new Error('사용자가 작업을 취소했습니다.'); e.name = 'AbortError'; e.cancelled = true; return e; }

const THUMB_MAX_PX = 360;

let els = null;
let state = null;
let mode = 'extract';
let uidSeq = 0;
let loadSeq = 0;

// state = { pdf, bytes, name, size, numPages, pages: Pg[], exporting }
// Pg = { uid, index, selected, card, canvas, loading, checkEl, stateEl, renderSeq }

function initPdfSplit() {
  els = {
    drop: document.getElementById('sp-drop'),
    input: document.getElementById('sp-input'),
    workspace: document.getElementById('sp-workspace'),
    fileName: document.getElementById('sp-file-name'),
    fileMeta: document.getElementById('sp-file-meta'),
    change: document.getElementById('sp-change'),
    count: document.getElementById('sp-count'),
    selected: document.getElementById('sp-selected'),
    selectAll: document.getElementById('sp-select-all'),
    selectNone: document.getElementById('sp-select-none'),
    filename: document.getElementById('sp-filename'),
    run: document.getElementById('sp-run'),
    range: document.getElementById('sp-range'),
    apply: document.getElementById('sp-apply'),
    mode: document.getElementById('sp-mode'),
    modeNote: document.getElementById('sp-mode-note'),
    pages: document.getElementById('sp-pages'),
    result: document.getElementById('sp-result'),
    handoff: document.getElementById('sp-handoff'),
    sample: document.getElementById('sp-sample'),
  };

  bindDropzone(els.drop, els.input, (files) => loadFile(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());
  els.selectAll.addEventListener('click', () => setAllSelected(true));
  els.selectNone.addEventListener('click', () => setAllSelected(false));
  els.apply.addEventListener('click', applyRange);
  els.range.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyRange();
    }
  });
  els.mode.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (btn) setMode(btn.dataset.mode);
  });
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

  // 카드 클릭 → 선택/해제 (체크박스 자체 클릭은 change 이벤트에서 처리)
  els.pages.addEventListener('click', (e) => {
    if (!state || state.exporting) return;
    const card = e.target.closest('.sp-card');
    if (!card) return;
    if (e.target.closest('input.sp-check')) return;
    const pg = findPage(Number(card.dataset.uid));
    if (pg) setPageSelected(pg, !pg.selected);
  });
  els.pages.addEventListener('change', (e) => {
    const cb = e.target.closest('input.sp-check');
    if (!cb || !state || state.exporting) return;
    const card = cb.closest('.sp-card');
    const pg = findPage(Number(card.dataset.uid));
    if (pg) setPageSelected(pg, cb.checked, true);
  });

  setMode('extract');
  updateUi();
}

function findPage(uid) {
  return state ? state.pages.find((p) => p.uid === uid) : null;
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
    for (const pg of state.pages) {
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
    if (els.result) hideResult(els.result);

    const pages = [];
    for (let i = 0; i < pdf.numPages; i++) pages.push(createPageEntry(i));

    state = {
      pdf, bytes, name: file.name, size: file.size, numPages: pdf.numPages,
      pages, exporting: false,
    };

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${pdf.numPages}페이지 · ${formatBytes(file.size)} · 페이지를 골라 추출하거나 나눌 수 있습니다`;
    els.filename.value = `${baseName(file.name)}_추출.pdf`;
    els.range.value = '';

    for (const pg of pages) els.pages.appendChild(pg.card);
    updateUi();

    for (let i = 0; i < pages.length; i++) {
      if (state?.pdf !== pdf || myLoad !== loadSeq) return false;
      updateBusy(`${i + 1} / ${pages.length}페이지 미리보기 준비 중…`, i / pages.length);
      await renderThumb(pages[i]);
      await raf();
    }
    if (state?.pdf !== pdf || myLoad !== loadSeq) return false;
    updateBusy('', 1);
    showToast(`PDF를 불러왔습니다 (${pdf.numPages}페이지). 페이지 카드를 클릭하거나 범위를 입력해 선택하세요.`);
    return true;
  } catch (err) {
    console.error(err);
    showToast(humanError(err));
    return false;
  } finally {
    if (myLoad === loadSeq) hideBusy();
  }
}

function createPageEntry(index) {
  const uid = ++uidSeq;
  const card = document.createElement('article');
  card.className = 'sp-card selected';
  card.dataset.uid = String(uid);
  card.dataset.page = String(index + 1);
  card.setAttribute('role', 'checkbox');
  card.setAttribute('aria-checked', 'true');
  card.setAttribute('aria-label', `${index + 1}쪽 선택`);

  const head = document.createElement('div');
  head.className = 'sp-card-head';

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'sp-check';
  check.checked = true;
  check.setAttribute('aria-label', `${index + 1}쪽 선택`);

  const no = document.createElement('span');
  no.className = 'sp-card-no';
  no.textContent = `${index + 1}쪽`;

  const st = document.createElement('span');
  st.className = 'sp-card-state';
  st.textContent = '선택됨';

  head.append(check, no, st);

  const wrap = document.createElement('div');
  wrap.className = 'sp-thumb-wrap';

  const canvas = document.createElement('canvas');
  canvas.className = 'sp-thumb';
  canvas.setAttribute('aria-label', `${index + 1}쪽 미리보기`);

  const loading = document.createElement('div');
  loading.className = 'sp-loading';
  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  const text = document.createElement('span');
  text.textContent = '미리보기 준비 중…';
  loading.append(spinner, text);

  wrap.append(canvas, loading);
  card.append(head, wrap);

  return { uid, index, selected: true, card, canvas, loading, checkEl: check, stateEl: st, renderSeq: 0 };
}

async function renderThumb(pg) {
  const st = state;
  if (!st) return;
  const seq = ++pg.renderSeq;
  pg.loading.hidden = false;
  try {
    const page = await st.pdf.getPage(pg.index + 1);
    if (state !== st || pg.renderSeq !== seq) return;
    const vp1 = page.getViewport({ scale: 1 });
    const scale = Math.min(THUMB_MAX_PX / vp1.width, THUMB_MAX_PX / vp1.height);
    const vp = page.getViewport({ scale });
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

function setPageSelected(pg, val, fromCheckbox) {
  pg.selected = !!val;
  pg.card.classList.toggle('selected', pg.selected);
  pg.card.setAttribute('aria-checked', pg.selected ? 'true' : 'false');
  pg.checkEl.checked = pg.selected;
  pg.stateEl.textContent = pg.selected ? '선택됨' : '미선택';
  if (!fromCheckbox) pg.checkEl.focus({ preventScroll: true });
  updateUi();
}

function setAllSelected(val) {
  if (!state || state.exporting) return;
  for (const pg of state.pages) {
    pg.selected = val;
    pg.card.classList.toggle('selected', val);
    pg.card.setAttribute('aria-checked', val ? 'true' : 'false');
    pg.checkEl.checked = val;
    pg.stateEl.textContent = val ? '선택됨' : '미선택';
  }
  updateUi();
  showToast(val ? '모든 페이지를 선택했습니다.' : '선택을 모두 해제했습니다.');
}

function selectedPages() {
  return state ? state.pages.filter((p) => p.selected).map((p) => p.index + 1) : [];
}

/** ‘1-3, 5, 7-9, 3-’ 같은 범위 문자열을 그룹 배열로 해석합니다. */
function parseRanges(text, max) {
  const tokens = String(text || '').split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!tokens.length) return { error: '페이지 범위를 입력해 주세요. 예: 1-3, 5' };
  const groups = [];
  for (const tok of tokens) {
    const m = /^(\d+)\s*(?:([-~])\s*(\d*))?$/.exec(tok);
    if (!m) return { error: `‘${tok}’ 범위를 해석할 수 없습니다. 예: 1-3, 5` };
    const a = parseInt(m[1], 10);
    const hasDash = !!m[2];
    const b = hasDash ? (m[3] ? parseInt(m[3], 10) : max) : a;
    if (a < 1 || b < 1 || a > max || b > max) {
      return { error: `‘${tok}’: 페이지 번호는 1~${max} 사이여야 합니다.` };
    }
    if (a > b) return { error: `‘${tok}’ 범위는 시작 페이지가 끝 페이지보다 클 수 없습니다.` };
    const pages = [];
    for (let p = a; p <= b; p++) pages.push(p);
    groups.push({ label: a === b ? String(a) : `${a}-${b}`, pages });
  }
  return { groups };
}

function applyRange() {
  if (!state || state.exporting) return;
  const res = parseRanges(els.range.value, state.numPages);
  if (res.error) {
    showToast(res.error);
    els.range.focus();
    return;
  }
  const wanted = new Set();
  for (const g of res.groups) for (const p of g.pages) wanted.add(p);
  for (const pg of state.pages) {
    const on = wanted.has(pg.index + 1);
    pg.selected = on;
    pg.card.classList.toggle('selected', on);
    pg.card.setAttribute('aria-checked', on ? 'true' : 'false');
    pg.checkEl.checked = on;
    pg.stateEl.textContent = on ? '선택됨' : '미선택';
  }
  updateUi();
  showToast(`범위 ${res.groups.map((g) => g.label).join(', ')} → ${wanted.size}페이지를 선택했습니다.`);
}

function setMode(next) {
  if (!['extract', 'byrange', 'each'].includes(next)) return;
  mode = next;
  if (els.mode) {
    els.mode.querySelectorAll('button[data-mode]').forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  if (els.modeNote) {
    els.modeNote.textContent = mode === 'extract'
      ? '선택한 페이지를 순서대로 하나의 새 PDF로 만듭니다. 위의 ‘저장 파일 이름’으로 저장됩니다.'
      : mode === 'byrange'
        ? '위의 ‘페이지 범위’ 입력칸에 적은 범위마다 각각 별도 PDF로 저장합니다. 예: 1-2, 3-4 → 파일 2개'
        : '선택한 페이지를 각각 1장짜리 PDF로 저장합니다. 예: 3페이지 선택 → 파일 3개';
  }
  updateUi();
}

function updateUi() {
  if (!els) return;
  const n = selectedPages().length;
  if (els.selected) els.selected.textContent = state ? `선택 ${n} / ${state.numPages}페이지` : '선택 0페이지';
  if (!state) {
    if (els.run) els.run.disabled = true;
    return;
  }
  if (els.count) els.count.textContent = `${state.numPages}페이지`;
  if (els.run) {
    els.run.disabled = n === 0 || state.exporting;
    els.run.textContent = mode === 'extract' ? 'PDF 추출 · 다운로드' : 'PDF 분할 · 다운로드';
  }
  if (els.filename) {
    els.filename.disabled = state.exporting || mode !== 'extract';
    els.filename.title = mode === 'extract' ? '저장 파일 이름 (한 파일로 추출할 때)' : '분할 모드에서는 파일 이름 뒤에 페이지 범위가 붙습니다';
  }
  if (els.change) els.change.disabled = state.exporting;
  if (els.selectAll) els.selectAll.disabled = state.exporting;
  if (els.selectNone) els.selectNone.disabled = state.exporting;
  if (els.apply) els.apply.disabled = state.exporting;
}

async function buildPdf(src, indices, title, subject) {
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  out.setTitle(title);
  out.setSubject(subject);
  out.setCreator('WorkOnDevice — 100% 브라우저 로컬 처리');
  out.setProducer('pdf-lib (100% browser-local)');
  out.setCreationDate(new Date());
  out.setModificationDate(new Date());
  const bytes = await out.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

async function redownloadAll(items) {
  for (const item of items) {
    downloadBlob(item.blob, item.filename);
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function downloadAllZip(items, zipName) {
  try {
    await downloadZip(items.map((it) => ({ name: it.filename, blob: it.blob })), zipName);
    showToast(`결과 ${items.length}개를 ZIP 하나로 저장했습니다.`);
  } catch (err) {
    console.error(err);
    showToast(friendlyError(err, 'ZIP 파일을 만들지 못했습니다.'));
  }
}

async function runExport() {
  if (!state || state.exporting) return;
  const numPages = state.numPages;
  const base = sanitizeFilename(baseName(state.name)) || '문서';
  const chosen = selectedPages();

  // 분할 작업 목록 만들기
  let jobs = null;   // [{ label, indices(0-based), filename }]
  if (mode === 'extract') {
    if (!chosen.length) {
      showToast('추출할 페이지를 하나 이상 선택해 주세요.');
      return;
    }
    jobs = [{ label: chosen.join(', '), indices: chosen.map((p) => p - 1), filename: null }];
  } else if (mode === 'byrange') {
    const parsed = parseRanges(els.range.value, numPages);
    if (parsed.error) {
      showToast(`${parsed.error} (범위를 입력한 뒤 ‘범위 적용’을 누르세요)`);
      els.range.focus();
      return;
    }
    jobs = parsed.groups.map((g) => ({
      label: g.label,
      indices: g.pages.map((p) => p - 1),
      filename: `${base}_${g.label}.pdf`,
    }));
  } else {
    if (!chosen.length) {
      showToast('나눌 페이지를 하나 이상 선택해 주세요.');
      return;
    }
    jobs = chosen.map((p) => ({
      label: String(p),
      indices: [p - 1],
      filename: `${base}_${p}쪽.pdf`,
    }));
  }

  state.exporting = true;
  updateUi();
  showBusy(mode === 'extract' ? '선택한 페이지를 추출하는 중입니다…' : 'PDF를 분할하는 중입니다…', '', { onCancel: () => {} });

  try {
    const src = await PDFDocument.load(state.bytes.slice(), {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    if (mode === 'extract') {
      updateBusy(`${jobs[0].indices.length}페이지를 복사하는 중…`, 0.4);
      let filename = sanitizeFilename(els.filename.value) || `${base}_추출`;
      if (!/\.pdf$/i.test(filename)) filename += '.pdf';
      const blob = await buildPdf(src, jobs[0].indices, `${baseName(state.name)} (페이지 추출본)`, `PDF 페이지 추출본 (${jobs[0].label}쪽)`);
      updateBusy('PDF 파일로 저장하는 중…', 0.9);

      renderResult(els.result, {
        ok: true,
        title: `PDF 추출 완료 · ${jobs[0].indices.length}페이지`,
        meta: `${filename} · 원본 ${state.numPages}페이지 ${formatBytes(state.size)} → ${jobs[0].indices.length}페이지 ${formatBytes(blob.size)} · ${jobs[0].label}쪽`,
        preview: [{ name: filename, blob, type: 'application/pdf' }],
        previewNote: '‘🔍 크게 확인’으로 추출된 페이지를 확인한 뒤 ‘⬇ .pdf 다운로드’를 누르세요. ‘다음 단계로 바로 이어가기’는 다운로드 없이 바로 다음 도구로 넘깁니다.',
        actions: [{ label: '⬇ .pdf 다운로드', primary: true, save: true, onClick: () => downloadBlob(blob, filename) }],
      });
      // 결과가 준비되면 ‘다음 단계로 바로 이어가기’ — 방금 만든 PDF를 IndexedDB에 잠깐 담아 다음 도구로 넘깁니다.
      showHandoff(els.handoff, { from: 'pdf-split', blob, filename });
      trackToolUse('pdf-split');
      // 20261228c: 자동 다운로드하지 않습니다 — 확인 후 결과 카드의 ‘⬇ .pdf 다운로드’ 버튼으로 저장합니다.
      showToast(`PDF 추출 결과가 준비되었습니다 (${jobs[0].indices.length}페이지) — ‘크게 확인’으로 확인한 뒤 ‘⬇ .pdf 다운로드’를 눌러 저장하세요.`);
      return;
    }

    // 분할: 범위마다 / 한 장씩 → 파일 여러 개
    const results = [];
    let totalBytes = 0;
    for (let i = 0; i < jobs.length; i++) {
      throwIfBusyCancelled();
      if (state === null) return;
      const job = jobs[i];
      updateBusy(`${i + 1} / ${jobs.length}개 파일 만드는 중… (${job.label})`, i / jobs.length);
      const blob = await buildPdf(src, job.indices, `${baseName(state.name)} (${job.label}쪽 분할본)`, `PDF 페이지 분할본 (${job.label}쪽)`);
      results.push({ blob, filename: job.filename, pages: job.indices.length });
      totalBytes += blob.size;
      await raf();
      if (isAbort()) break;
      // 20261228c: 파일을 만들 때마다 자동 다운로드하지 않습니다 — 결과 확인 후 ‘⬇ .pdf 모두 다운로드’/ZIP 버튼으로 저장합니다.
    }
    if (isAbort()) { throw abortedError(); }
    updateBusy('', 1);

    const zipName = `${base}_분할결과.zip`;
    renderResult(els.result, {
      ok: true,
      title: `PDF 분할 완료 · ${results.length}개 파일`,
      meta: `${results.map((r) => r.filename).join(', ')} · 원본 ${state.numPages}페이지 ${formatBytes(state.size)} → 총 ${formatBytes(totalBytes)}`,
      preview: results.map((r) => ({ name: r.filename, blob: r.blob, type: 'application/pdf' })),
      previewNote: '‘🔍 크게 확인’으로 각 파일을 확인한 뒤 ‘⬇ .pdf 모두 다운로드’ 또는 ‘📦 ZIP 한 번에 받기’를 누르세요. ‘다음 단계로 바로 이어가기’는 다운로드 없이 바로 다음 도구로 넘깁니다.',
      zipName,
      actions: [
        { label: '⬇ .pdf 모두 다운로드', onClick: () => redownloadAll(results), primary: true, save: true },
        { label: '📦 ZIP 한 번에 받기', onClick: () => downloadAllZip(results, zipName) },
      ],
    });
    // 결과가 여러 파일이면 첫 번째 파일을 넘깁니다. (나머지는 다운로드·ZIP으로 받은 파일을 사용)
    showHandoff(els.handoff, {
      from: 'pdf-split', blob: results[0].blob, filename: results[0].filename,
      note: results.length > 1 ? `결과가 ${results.length}개 파일이라 첫 번째 파일(${results[0].filename})을 다음 단계로 넘깁니다.` : '',
    });
    trackToolUse('pdf-split');
    // 20261228c: 자동 다운로드하지 않습니다 — 확인 후 결과 카드의 ‘⬇ .pdf 모두 다운로드’/‘📦 ZIP 한 번에 받기’ 버튼으로 저장합니다.
    showToast(`PDF 분할 완료 — ${results.length}개 파일이 준비되었습니다. ‘크게 확인’으로 확인한 뒤 저장 버튼을 눌러 주세요.`);
  } catch (err) {
    if (err?.name === 'AbortError' || err?.cancelled) {
      hideResult(els.result);
      hideHandoff(els.handoff);
      showToast('분할을 취소했습니다. 결과 파일을 만들지 않았습니다.');
      return;
    }
    console.error(err);
    hideHandoff(els.handoff);
    renderResult(els.result, {
      ok: false,
      title: 'PDF를 분할하지 못했습니다',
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
  initPdfSplit();
  // 이전 도구에서 ‘다음 단계로’ 넘어온 PDF(?handoff=1)를 자동으로 불러옵니다. (IndexedDB 1회용 · 서버 전송 없음)
  initHandoff('pdf-split', els.workspace, (file) => loadFile(file));
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] PDF 페이지 분할 · 추출 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
