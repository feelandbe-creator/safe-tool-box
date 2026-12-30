// =========================================================================
// 1. PDF 병합 — PDF + JPG/PNG 이미지를 원하는 순서로 하나의 PDF로 합칩니다.
// 100% 로컬: pdf-lib(병합) + PDF.js(썸네일) 모두 로컬 파일.
// =========================================================================

import { PDFDocument } from '../lib/pdf-lib.esm.min.js';
import {
  openPdf, formatBytes, baseName, extOf, sanitizeFilename, todayStamp,
  readFileAsBytes, downloadBlob, canvasToBlob, showToast,
  showBusy, updateBusy, hideBusy, renderResult, hideResult, bindDropzone, blockWindowFileDrop,
  bindPointerReorder, fetchSampleFile, friendlyError, throwIfBusyCancelled,
  showHandoff, hideHandoff, trackToolUse,
} from './core.js?v=20261231a';

const A4_W = 595.28;
const A4_H = 841.89;
const IMAGE_MARGIN = 32;
const IMAGE_KINDS = new Set(['jpg', 'jpeg', 'png', 'webp']);

let items = [];        // { id, name, size, kind, bytes, pages?, thumbUrl, keepPng?, mime }
let seq = 0;
let lastResult = null; // { blob, filename, pages, size }
let running = false;

let els = null;

export function initMerge() {
  els = {
    drop: document.getElementById('merge-drop'),
    input: document.getElementById('merge-input'),
    workspace: document.getElementById('merge-workspace'),
    list: document.getElementById('merge-list'),
    count: document.getElementById('merge-count'),
    clear: document.getElementById('merge-clear'),
    filename: document.getElementById('merge-filename'),
    run: document.getElementById('merge-run'),
    result: document.getElementById('merge-result'),
    handoff: document.getElementById('merge-handoff'),
    sample: document.getElementById('merge-sample'),
  };

  els.filename.value = `병합문서_${todayStamp()}.pdf`;

  bindDropzone(els.drop, els.input, (files) => addFiles(files));
  els.clear.addEventListener('click', () => {
    items = [];
    lastResult = null;
    renderList();
  });
  els.run.addEventListener('click', runMerge);
  if (els.sample) {
    els.sample.addEventListener('click', async () => {
      try {
        els.sample.disabled = true;
        const [f1, f2] = await Promise.all([
          fetchSampleFile('samples/sample-application.pdf', 'sample-application.pdf', 'application/pdf'),
          fetchSampleFile('samples/sample-notice.pdf', 'sample-notice.pdf', 'application/pdf'),
        ]);
        await addFiles([f1, f2]);
      } catch (err) {
        console.error(err);
        showToast(friendlyError(err, '샘플 파일을 불러오지 못했습니다.'));
      } finally {
        els.sample.disabled = false;
      }
    });
  }

  // 목록 이벤트 (순서 이동 · 삭제)
  els.list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const li = btn.closest('.file-item');
    const id = li?.dataset.id;
    const idx = items.findIndex((it) => String(it.id) === id);
    if (idx < 0) return;
    const act = btn.dataset.act;
    if (act === 'up' && idx > 0) {
      [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
    } else if (act === 'down' && idx < items.length - 1) {
      [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
    } else if (act === 'remove') {
      items.splice(idx, 1);
    }
    markStale();
    renderList();
  });

  // 드래그로 순서 바꾸기
  let dragId = null;
  els.list.addEventListener('dragstart', (e) => {
    const li = e.target.closest('.file-item');
    if (!li) return;
    dragId = li.dataset.id;
    li.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', dragId); } catch (_) { /* ignore */ }
    }
  });
  els.list.addEventListener('dragend', () => {
    dragId = null;
    els.list.querySelectorAll('.file-item').forEach((n) => n.classList.remove('dragging', 'drop-target'));
  });
  els.list.addEventListener('dragover', (e) => {
    if (!dragId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    const li = e.target.closest('.file-item');
    els.list.querySelectorAll('.file-item').forEach((n) => {
      n.classList.toggle('drop-target', !!li && n === li && n.dataset.id !== dragId);
    });
  });
  els.list.addEventListener('drop', (e) => {
    if (!dragId) return;
    e.preventDefault();
    const li = e.target.closest('.file-item');
    if (!li) return;
    const from = items.findIndex((it) => String(it.id) === dragId);
    const to = items.findIndex((it) => String(it.id) === li.dataset.id);
    dragId = null;
    if (from < 0 || to < 0 || from === to) return;
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    markStale();
    renderList();
  });

  // 터치(손가락)로 손잡이(⋮⋮)를 끌어 순서 바꾸기 — Pointer Events
  bindPointerReorder(els.list, {
    itemSelector: '.file-item',
    handleSelector: '.drag-handle',
    getId: (el) => el.dataset.id,
    layout: 'list',
    onDrop: (orderIds, changed) => {
      if (changed) {
        const byId = new Map(items.map((it) => [String(it.id), it]));
        const next = orderIds.map((id) => byId.get(id)).filter(Boolean);
        if (next.length === items.length) {
          items = next;
          markStale();
        }
      }
      renderList();
    },
  });
}

function markStale() {
  lastResult = null;
  hideResult(els.result);
  hideHandoff(els.handoff);
}

async function addFiles(files) {
  let added = 0;
  for (const file of files) {
    const ext = extOf(file.name);
    const isPdf = file.type === 'application/pdf' || ext === 'pdf';
    const isImage = (file.type && file.type.startsWith('image/')) || IMAGE_KINDS.has(ext);

    if (!isPdf && !isImage) {
      showToast(`${file.name} — 지원하지 않는 형식입니다. (PDF · JPG · PNG)`);
      continue;
    }
    if (isImage && !IMAGE_KINDS.has(ext) && !/^image\/(jpeg|png|webp)$/.test(file.type)) {
      showToast(`${file.name} — JPG · PNG 이미지만 추가할 수 있습니다.`);
      continue;
    }

    try {
      const bytes = await readFileAsBytes(file);
      if (isPdf) {
        const { pages, thumbUrl } = await inspectPdf(bytes);
        items.push({
          id: ++seq, name: file.name, size: file.size, kind: 'pdf',
          bytes, pages, thumbUrl,
        });
      } else {
        const keepPng = ext === 'png' || file.type === 'image/png';
        const { thumbUrl, width, height } = await inspectImage(bytes, file.type, keepPng);
        items.push({
          id: ++seq, name: file.name, size: file.size, kind: 'image',
          bytes, thumbUrl, keepPng, mime: file.type || '', width, height,
        });
      }
      added += 1;
    } catch (err) {
      console.error(err);
      showToast(`${file.name} — ${humanError(err)}`);
    }
  }
  if (added > 0) {
    markStale();
    renderList();
    showToast(`${added}개 파일을 목록에 추가했습니다.`);
  }
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/password|비밀번호/i.test(msg)) return '비밀번호로 잠긴 문서는 열 수 없습니다.';
  if (/Invalid PDF|No PDF|구조/i.test(msg)) return '올바른 PDF 파일이 아닙니다.';
  if (/이미지/.test(msg)) return msg;
  return friendlyError(err, msg);
}

async function inspectPdf(bytes) {
  const pdf = await openPdf(bytes);
  try {
    const page = await pdf.getPage(1);
    const vp1 = page.getViewport({ scale: 1 });
    const scale = 112 / vp1.width;
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(vp.width));
    canvas.height = Math.max(1, Math.ceil(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return { pages: pdf.numPages, thumbUrl: canvas.toDataURL('image/png') };
  } finally {
    try { await pdf.destroy(); } catch (_) { /* ignore */ }
  }
}

async function inspectImage(bytes, mime, keepPng) {
  const blob = new Blob([bytes], { type: mime || (keepPng ? 'image/png' : 'image/jpeg') });
  let bmp;
  try {
    bmp = await createImageBitmap(blob);
  } catch (_) {
    throw new Error('이미지를 불러오지 못했습니다.');
  }
  const width = bmp.width;
  const height = bmp.height;
  const targetW = 92;
  const scale = Math.min(1, targetW / width, 120 / height);
  const tw = Math.max(1, Math.round(width * scale));
  const th = Math.max(1, Math.round(height * scale));
  const c = document.createElement('canvas');
  c.width = tw;
  c.height = th;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tw, th);
  ctx.drawImage(bmp, 0, 0, tw, th);
  if (bmp.close) bmp.close();
  return { thumbUrl: c.toDataURL('image/png'), width, height };
}

function renderList() {
  els.workspace.hidden = items.length === 0;
  const n = items.length;
  els.count.textContent = `${n}개 파일`;

  els.list.innerHTML = '';
  items.forEach((it, i) => {
    const li = document.createElement('li');
    li.className = 'file-item';
    li.draggable = true;
    li.dataset.id = String(it.id);

    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.setAttribute('aria-hidden', 'true');
    handle.textContent = '⋮⋮';

    const num = document.createElement('span');
    num.className = 'order-num';
    num.textContent = String(i + 1);

    const thumb = document.createElement('img');
    thumb.className = 'thumb';
    thumb.alt = '';
    thumb.src = it.thumbUrl;

    const info = document.createElement('div');
    info.className = 'file-info';
    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = it.name;
    name.title = it.name;
    const meta = document.createElement('span');
    meta.className = 'file-meta';
    const badge = document.createElement('span');
    badge.className = `kind-badge${it.kind === 'image' ? ' img' : ''}`;
    badge.textContent = it.kind === 'pdf' ? 'PDF' : (it.keepPng ? 'PNG' : 'JPG');
    meta.appendChild(badge);
    meta.appendChild(document.createTextNode(
      it.kind === 'pdf'
        ? `${it.pages}페이지 · ${formatBytes(it.size)}`
        : `이미지 ${it.width}×${it.height} · ${formatBytes(it.size)}`,
    ));
    info.appendChild(name);
    info.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'file-actions';
    const mkBtn = (act, label, title, cls, disabled) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `icon-btn${cls ? ' ' + cls : ''}`;
      b.dataset.act = act;
      b.textContent = label;
      b.title = title;
      b.setAttribute('aria-label', `${title}: ${it.name}`);
      b.disabled = !!disabled;
      return b;
    };
    actions.appendChild(mkBtn('up', '↑', '위로 이동', '', i === 0));
    actions.appendChild(mkBtn('down', '↓', '아래로 이동', '', i === n - 1));
    actions.appendChild(mkBtn('remove', '✕', '목록에서 빼기', 'danger', false));

    li.appendChild(handle);
    li.appendChild(num);
    li.appendChild(thumb);
    li.appendChild(info);
    li.appendChild(actions);
    els.list.appendChild(li);
  });

  if (n === 0) {
    els.filename.value = `병합문서_${todayStamp()}.pdf`;
  }
}

async function prepareImageBytes(item) {
  const blob = new Blob([item.bytes], { type: item.mime || (item.keepPng ? 'image/png' : 'image/jpeg') });
  const bmp = await createImageBitmap(blob);
  const MAX = 3000; // 너무 큰 사진은 비율을 유지해 줄여 PDF 부피를 관리합니다.
  const ratio = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * ratio));
  const h = Math.max(1, Math.round(bmp.height * ratio));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!item.keepPng) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  const out = await canvasToBlob(c, item.keepPng ? 'image/png' : 'image/jpeg', 0.92);
  c.width = 0;
  c.height = 0;
  return new Uint8Array(await out.arrayBuffer());
}

async function runMerge() {
  if (running) return;
  if (items.length === 0) {
    showToast('병합할 파일을 먼저 추가해 주세요.');
    return;
  }
  if (items.length === 1) {
    // 한 개여도 그대로 PDF로 정리해 줄 수 있습니다. (이미지 1장 → PDF 변환 등)
  }

  running = true;
  els.run.disabled = true;
  showBusy('PDF를 병합하는 중입니다…', `${items.length}개 파일 준비 중`, { onCancel: () => {} });

  try {
    const out = await PDFDocument.create();

    for (let i = 0; i < items.length; i++) {
      throwIfBusyCancelled();
      const it = items[i];
      updateBusy(`${i + 1} / ${items.length} · ${it.name}`, i / items.length);

      if (it.kind === 'pdf') {
        const src = await PDFDocument.load(it.bytes.slice(), {
          ignoreEncryption: true,
          updateMetadata: false,
        });
        const copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach((p) => out.addPage(p));
      } else {
        const imgBytes = await prepareImageBytes(it);
        const image = it.keepPng ? await out.embedPng(imgBytes) : await out.embedJpg(imgBytes);
        const iw = image.width;
        const ih = image.height;
        const landscape = iw > ih;
        const pw = landscape ? A4_H : A4_W;
        const ph = landscape ? A4_W : A4_H;
        const page = out.addPage([pw, ph]);
        const availW = pw - IMAGE_MARGIN * 2;
        const availH = ph - IMAGE_MARGIN * 2;
        const s = Math.min(availW / iw, availH / ih);
        const dw = iw * s;
        const dh = ih * s;
        page.drawImage(image, {
          x: (pw - dw) / 2,
          y: (ph - dh) / 2,
          width: dw,
          height: dh,
        });
      }
      await new Promise((r) => setTimeout(r, 0));
    }
    throwIfBusyCancelled();

    updateBusy('PDF 파일로 저장하는 중…', 0.96);

    let filename = sanitizeFilename(els.filename.value) || `병합문서_${todayStamp()}`;
    if (!/\.pdf$/i.test(filename)) filename += '.pdf';

    out.setTitle(baseName(filename));
    out.setCreator('WorkOnDevice — 100% 브라우저 로컬 처리');
    out.setProducer('pdf-lib (100% browser-local)');
    out.setCreationDate(new Date());
    out.setModificationDate(new Date());

    const bytes = await out.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const pages = out.getPageCount();

    lastResult = { blob, filename, pages, size: blob.size };
    const inputBytes = items.reduce((sum, it) => sum + (it.size || 0), 0);
    renderResult(els.result, {
      ok: true,
      title: `병합 완료 · ${pages}페이지`,
      meta: `${items.length}개 파일 ${formatBytes(inputBytes)} → ${formatBytes(blob.size)} · ${filename} · 브라우저 안에서 생성됨`,
      preview: [{ name: filename, blob, type: 'application/pdf' }],
      previewNote: '‘🔍 크게 확인’으로 페이지를 넘겨 확인한 뒤 ‘⬇ .pdf 다운로드’를 누르세요. ‘다음 단계로 바로 이어가기’는 다운로드 없이 바로 다음 도구로 넘깁니다.',
      actions: [
        { label: '⬇ .pdf 다운로드', primary: true, save: true, onClick: () => downloadBlob(lastResult.blob, lastResult.filename) },
      ],
    });
    // 결과가 준비되면 ‘다음 단계로 바로 이어가기’ — 방금 만든 PDF를 IndexedDB에 잠깐 담아 다음 도구로 넘깁니다.
    showHandoff(els.handoff, { from: 'pdf-merge', blob, filename });
    trackToolUse('pdf-merge');

    // 20261231a: 자동 다운로드하지 않습니다 — ‘크게 확인’으로 모든 페이지를 확인한 뒤 결과 카드의 ‘⬇ .pdf 다운로드’ 버튼으로 저장합니다.
    showToast(`결과가 준비되었습니다 (${pages}페이지) — ‘크게 확인’으로 확인한 뒤 ‘⬇ .pdf 다운로드’를 눌러 저장하세요.`);
  } catch (err) {
    if (err?.name === 'AbortError' || err?.cancelled) {
      hideResult(els.result);
      hideHandoff(els.handoff);
      showToast('병합을 취소했습니다. 결과 파일을 만들지 않았습니다.');
      return;
    }
    console.error(err);
    hideHandoff(els.handoff);
    renderResult(els.result, {
      ok: false,
      title: '병합하지 못했습니다',
      meta: humanError(err),
    });
    showToast('병합 중 오류가 발생했습니다.');
  } finally {
    hideBusy();
    els.run.disabled = false;
    running = false;
    updateBusy('', 1);
  }
}


// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initMerge();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] PDF 병합 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
