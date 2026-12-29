// =========================================================================
// 2. 개인정보 영구 마스킹
//  - 페이지를 Canvas로 렌더링해 보여 주고, 드래그한 영역을 검은 박스 / 모자이크로 가립니다.
//  - 저장 시 모든 페이지를 고해상도 래스터(JPEG)로 다시 렌더링해 가림을 굽고(bake),
//    pdf-lib로 새 PDF를 만듭니다. → 원본 텍스트 레이어가 남지 않는 '영구 마스킹'.
// =========================================================================

import { PDFDocument, PDFName } from '../lib/pdf-lib.esm.min.js';
import {
  openPdf, formatBytes, baseName, readFileAsBytes, downloadBlob, clamp, raf,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult, bindDropzone, blockWindowFileDrop,
  fetchSampleFile, friendlyError, throwIfBusyCancelled,
  showHandoff, hideHandoff, initHandoff, clearHandoffBanner, trackToolUse,
} from './core.js?v=20261229c';

const EXPORT_MAX_SCALE = 2.5;      // 72dpi 기준 2.5배 → 약 180dpi 고해상도
const EXPORT_MAX_DIM = 4200;       // 큰 페이지(포스터 등)에서도 메모리를 지키기 위한 상한(px)
const MOSAIC_BLOCK_PT = 9;         // 모자이크 한 블록의 크기(72dpi 포인트 기준) — 미리보기와 저장본이 같은 비율

let els = null;
let state = null;                  // { pdf, name, size, pages: Pg[], observer, style, history: [], exporting }
let currentStyle = 'black';
let renderQueue = Promise.resolve();
let loadSeq = 0;                   // 다른 파일을 연달아 불러올 때 이전 로드 결과를 무시하기 위한 순번

export function initMask() {
  els = {
    drop: document.getElementById('mask-drop'),
    input: document.getElementById('mask-input'),
    workspace: document.getElementById('mask-workspace'),
    fileBar: document.getElementById('mask-filebar'),
    fileName: document.getElementById('mask-file-name'),
    fileMeta: document.getElementById('mask-file-meta'),
    change: document.getElementById('mask-change'),
    style: document.getElementById('mask-style'),
    undo: document.getElementById('mask-undo'),
    clearAll: document.getElementById('mask-clear-all'),
    total: document.getElementById('mask-total'),
    exportBtn: document.getElementById('mask-export'),
    pages: document.getElementById('mask-pages'),
    result: document.getElementById('mask-result'),
    handoff: document.getElementById('mask-handoff'),
    sample: document.getElementById('mask-sample'),
    styleNote: document.getElementById('mask-style-note'),
  };

  bindDropzone(els.drop, els.input, (files) => loadFile(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());

  els.style.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    currentStyle = btn.dataset.style === 'mosaic' ? 'mosaic' : 'black';
    if (state) state.style = currentStyle;
    els.style.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (els.styleNote) els.styleNote.classList.toggle('is-mosaic', currentStyle === 'mosaic');
  });

  els.undo.addEventListener('click', undo);
  els.clearAll.addEventListener('click', clearAll);
  els.exportBtn.addEventListener('click', exportMasked);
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

  // Ctrl/⌘ + Z 로 실행취소
  window.addEventListener('keydown', (e) => {
    if (!state || state.exporting) return;
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey) return;
    if (String(e.key).toLowerCase() !== 'z') return;
    e.preventDefault();
    undo();
  });

  // 뒤로 가기(bfcache)로 페이지가 되살아났을 때도 가림 0곳 잠금·결과 숨김을 다시 맞춥니다.
  window.addEventListener('pageshow', () => { if (els) syncMaskState(); });
  syncMaskState();
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/password|비밀번호/i.test(msg)) return msg;
  if (/Invalid PDF|No PDF/i.test(msg)) return '올바른 PDF 파일이 아닙니다.';
  return friendlyError(err, msg);
}

function teardown() {
  if (state?.observer) state.observer.disconnect();
  if (state?.pages) {
    for (const pg of state.pages) {
      pg.canvas.width = 0;
      pg.canvas.height = 0;
      if (pg.original) {
        pg.original.width = 0;
        pg.original.height = 0;
      }
    }
  }
  if (state?.pdf) {
    try { state.pdf.destroy(); } catch (_) { /* ignore */ }
  }
  state = null;
  renderQueue = Promise.resolve();
  els.pages.innerHTML = '';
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

  const seq = ++loadSeq;             // 연달아 불러오면 마지막 로드만 반영합니다
  showBusy('PDF를 불러오는 중입니다…', file.name);
  try {
    const bytes = await readFileAsBytes(file);
    if (seq !== loadSeq) return false;
    const pdf = await openPdf(bytes);
    if (seq !== loadSeq) { try { pdf.destroy(); } catch (_) { /* ignore */ } return false; }

    teardown();
    state = {
      pdf, name: file.name, size: file.size, pages: [],
      observer: null, style: currentStyle, history: [], exporting: false,
    };

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${pdf.numPages}페이지 · ${formatBytes(file.size)} · 페이지 위를 드래그해 가릴 영역을 지정하세요`;
    // 새 파일은 가림 0곳에서 시작합니다 — 예전 파일의 결과 카드·이어받기를 닫고 저장을 바로 잠급니다.
    syncMaskState();

    for (let i = 0; i < pdf.numPages; i++) {
      const page = await pdf.getPage(i + 1);
      if (seq !== loadSeq) return false;
      const vp1 = page.getViewport({ scale: 1 });
      state.pages.push(createPageCard(i, vp1.width, vp1.height, pdf.numPages));
    }
    setupObserver();
    syncMaskState();
    showToast(`PDF를 불러왔습니다 (${pdf.numPages}페이지). 가릴 부분을 드래그하세요.`);
    return true;
  } catch (err) {
    console.error(err);
    if (seq === loadSeq) syncMaskState();
    showToast(humanError(err));
    return false;
  } finally {
    if (seq === loadSeq) hideBusy();
  }
}

function createPageCard(index, w, h, numPages) {
  const card = document.createElement('article');
  card.className = 'page-card';
  card.dataset.page = String(index);

  const head = document.createElement('div');
  head.className = 'page-head';

  const no = document.createElement('span');
  no.className = 'page-no';
  no.textContent = `페이지 ${index + 1} / ${numPages}`;

  const count = document.createElement('span');
  count.className = 'mask-count';
  count.textContent = '가림 0곳';

  const spacer = document.createElement('span');
  spacer.className = 'tool-spacer';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'link-btn page-clear';
  clearBtn.textContent = '이 페이지 영역 지우기';
  clearBtn.disabled = true;

  head.append(no, count, spacer, clearBtn);

  const wrap = document.createElement('div');
  wrap.className = 'canvas-wrap';
  wrap.style.aspectRatio = `${w} / ${h}`;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', `페이지 ${index + 1} 미리보기`);

  const overlay = document.createElement('div');
  overlay.className = 'overlay';

  const loading = document.createElement('div');
  loading.className = 'page-loading';
  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  const loadingText = document.createElement('span');
  loadingText.textContent = '페이지를 불러오는 중…';
  loading.append(spinner, loadingText);

  wrap.append(canvas, overlay, loading);
  card.append(head, wrap);
  els.pages.appendChild(card);

  const pg = {
    index, w, h, card, wrap, canvas, ctx: null, overlay, loading,
    countEl: count, clearBtn, masks: [], original: null,
    rendered: false, rendering: false, renderScale: 0,
  };

  clearBtn.addEventListener('click', () => {
    if (!pg.masks.length) return;
    pushHistory();
    pg.masks = [];
    markChanged(pg);
  });

  bindDrawing(pg);
  return pg;
}

function bindDrawing(pg) {
  let drag = null;

  pg.wrap.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.mask-del')) return;
    if (!pg.rendered || !state || state.exporting) return;
    const rect = pg.wrap.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return;   // 크기가 0인 캔버스에서는 가림을 만들지 않습니다
    drag = { id: e.pointerId, rect, sx: e.clientX, sy: e.clientY, rubber: null };
    try { pg.wrap.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    e.preventDefault();
  });

  pg.wrap.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = drag.rect;
    const x1 = clamp(Math.min(drag.sx, e.clientX), r.left, r.right) - r.left;
    const x2 = clamp(Math.max(drag.sx, e.clientX), r.left, r.right) - r.left;
    const y1 = clamp(Math.min(drag.sy, e.clientY), r.top, r.bottom) - r.top;
    const y2 = clamp(Math.max(drag.sy, e.clientY), r.top, r.bottom) - r.top;
    if (!drag.rubber) {
      const d = document.createElement('div');
      d.className = 'rubber';
      pg.overlay.appendChild(d);
      drag.rubber = d;
    }
    drag.rubber.style.left = `${x1}px`;
    drag.rubber.style.top = `${y1}px`;
    drag.rubber.style.width = `${Math.max(0, x2 - x1)}px`;
    drag.rubber.style.height = `${Math.max(0, y2 - y1)}px`;
  });

  const finish = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const cur = drag;
    drag = null;
    try { pg.wrap.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (cur.rubber) cur.rubber.remove();
    if (cancelled) return;

    const r = cur.rect;
    const x1 = clamp(Math.min(cur.sx, e.clientX), r.left, r.right);
    const x2 = clamp(Math.max(cur.sx, e.clientX), r.left, r.right);
    const y1 = clamp(Math.min(cur.sy, e.clientY), r.top, r.bottom);
    const y2 = clamp(Math.max(cur.sy, e.clientY), r.top, r.bottom);
    const px = x2 - x1;
    const py = y2 - y1;
    if (px < 4 || py < 4) return; // 단순 클릭만 무시 — 한 줄짜리 얇은 텍스트(4px 이상)도 가림 영역으로 인정

    if (!(r.width > 0 && r.height > 0)) return;
    const m = {
      x: (x1 - r.left) / r.width,
      y: (y1 - r.top) / r.height,
      w: px / r.width,
      h: py / r.height,
      type: currentStyle,
    };
    // 좌표가 0~1을 벗어나거나 유한한 숫자가 아니면 아무것도 가리지 못하는 ‘빈 가림’이 되므로 넣지 않습니다.
    m.x = clamp(m.x, 0, 1); m.y = clamp(m.y, 0, 1);
    m.w = Math.min(clamp(m.w, 0, 1), 1 - m.x); m.h = Math.min(clamp(m.h, 0, 1), 1 - m.y);
    if (!isValidMask(m)) return;

    pushHistory();
    pg.masks.push(m);
    markChanged(pg);
  };

  pg.wrap.addEventListener('pointerup', (e) => finish(e, false));
  pg.wrap.addEventListener('pointercancel', (e) => finish(e, true));
}

function setupObserver() {
  const st = state;
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const idx = Number(entry.target.dataset.page);
      const pg = state?.pages[idx];
      if (state !== st || !pg || pg.rendered || pg.rendering) continue;
      io.unobserve(entry.target);
      renderQueue = renderQueue
        .then(() => {
          if (state !== st) return undefined;
          return renderPagePreview(pg);
        })
        .catch((err) => console.error(err));
    }
  }, { rootMargin: '700px 0px' });
  state.pages.forEach((pg) => io.observe(pg.card));
  state.observer = io;
}

async function renderPagePreview(pg) {
  const myState = state;
  if (!myState) return;
  pg.rendering = true;
  try {
    const page = await myState.pdf.getPage(pg.index + 1);
    if (state !== myState) return;
    let cssW = pg.wrap.clientWidth;
    if (!cssW) {
      await raf();
      cssW = pg.wrap.clientWidth;
    }
    if (!cssW) cssW = Math.min(760, Math.max(320, window.innerWidth - 80));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = (cssW * dpr) / pg.w;
    const vp = page.getViewport({ scale });

    pg.canvas.width = Math.max(1, Math.round(vp.width));
    pg.canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = pg.canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pg.canvas.width, pg.canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    if (state !== myState) return;

    const orig = document.createElement('canvas');
    orig.width = pg.canvas.width;
    orig.height = pg.canvas.height;
    orig.getContext('2d').drawImage(pg.canvas, 0, 0);

    pg.original = orig;
    pg.ctx = ctx;
    pg.renderScale = pg.canvas.width / pg.w;
    pg.rendered = true;

    pg.wrap.style.aspectRatio = '';
    pg.loading.remove();

    updatePage(pg);
  } catch (err) {
    console.error(err);
    if (pg.loading) pg.loading.textContent = '페이지를 표시하지 못했습니다.';
  } finally {
    pg.rendering = false;
  }
}

/**
 * 캔버스 픽셀에 가림 영역을 굽습니다.
 * 검은색 박스 → 순수 검정(#000)으로 완전히 덮음.
 * 모자이크 → 영역을 blockPx 크기 블록으로 나눠 각 블록의 평균색으로 채움(원본 픽셀 제거).
 */
function applyMasks(ctx, W, H, masks, blockPx) {
  for (const m of masks) {
    const x = clamp(Math.round(m.x * W), 0, W);
    const y = clamp(Math.round(m.y * H), 0, H);
    const w = clamp(Math.round(m.w * W), 0, W - x);
    const h = clamp(Math.round(m.h * H), 0, H - y);
    if (w <= 0 || h <= 0) continue;

    if (m.type === 'black') {
      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    } else {
      pixelate(ctx, x, y, w, h, blockPx);
    }
  }
}

function pixelate(ctx, x, y, w, h, blockPx) {
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  const short = Math.min(w, h);
  let bs = Math.max(3, Math.round(blockPx));
  if (short / bs < 3) bs = Math.max(2, Math.floor(short / 3));
  if (bs < 2) bs = 2;

  for (let by = 0; by < h; by += bs) {
    const bh = Math.min(bs, h - by);
    for (let bx = 0; bx < w; bx += bs) {
      const bw = Math.min(bs, w - bx);
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let yy = by; yy < by + bh; yy++) {
        let idx = (yy * w + bx) * 4;
        for (let xx = 0; xx < bw; xx++) {
          r += d[idx]; g += d[idx + 1]; b += d[idx + 2]; a += d[idx + 3];
          idx += 4; n++;
        }
      }
      r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n); a = Math.round(a / n);
      for (let yy = by; yy < by + bh; yy++) {
        let idx = (yy * w + bx) * 4;
        for (let xx = 0; xx < bw; xx++) {
          d[idx] = r; d[idx + 1] = g; d[idx + 2] = b; d[idx + 3] = a;
          idx += 4;
        }
      }
    }
  }
  ctx.putImageData(img, x, y);
}

function updatePage(pg) {
  if (pg.rendered && pg.ctx && pg.original) {
    const ctx = pg.ctx;
    const W = pg.canvas.width;
    const H = pg.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(pg.original, 0, 0);
    if (pg.masks.length) {
      applyMasks(ctx, W, H, pg.masks, Math.max(5, Math.round(MOSAIC_BLOCK_PT * pg.renderScale)));
    }
  }
  renderChips(pg);
}

function renderChips(pg) {
  pg.overlay.querySelectorAll('.mask-chip').forEach((n) => n.remove());
  pg.masks.forEach((m, i) => {
    const chip = document.createElement('div');
    chip.className = 'mask-chip';
    chip.style.left = `${m.x * 100}%`;
    chip.style.top = `${m.y * 100}%`;
    chip.style.width = `${m.w * 100}%`;
    chip.style.height = `${m.h * 100}%`;

    const tag = document.createElement('span');
    tag.className = 'mask-tag';
    tag.textContent = `가림 ${i + 1}${m.type === 'mosaic' ? ' · 모자이크' : ''}`;

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'mask-del';
    del.title = '이 가림 영역 삭제';
    del.setAttribute('aria-label', `가림 영역 ${i + 1} 삭제`);
    del.textContent = '×';
    del.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    del.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (!state || state.exporting) return;
      pushHistory();
      pg.masks.splice(i, 1);
      markChanged(pg);
    });

    chip.append(tag, del);
    pg.overlay.appendChild(chip);
  });

  const n = pg.masks.length;
  pg.countEl.textContent = `가림 ${n}곳`;
  pg.clearBtn.disabled = n === 0;
  pg.card.classList.toggle('has-mask', n > 0);
}

function pushHistory() {
  if (!state) return;
  state.history.push(JSON.stringify(state.pages.map((p) => p.masks)));
  if (state.history.length > 40) state.history.shift();
  updateGlobalUi();
}

function undo() {
  if (!state || state.exporting || state.history.length === 0) return;
  const snap = state.history.pop();
  const masks = JSON.parse(snap);
  state.pages.forEach((pg, i) => {
    pg.masks = (Array.isArray(masks[i]) ? masks[i] : []).filter(isValidMask);
    if (pg.rendered) updatePage(pg);
  });
  syncMaskState();
  showToast('마지막 가림 작업을 되돌렸습니다.');
}

function clearAll() {
  if (!state || state.exporting) return;
  if (countValidMasks() === 0) { syncMaskState(); return; }
  pushHistory();
  state.pages.forEach((pg) => {
    pg.masks = [];
    if (pg.rendered) updatePage(pg);
  });
  syncMaskState();
}

function markChanged(pg) {
  updatePage(pg);
  syncMaskState();
}

/** 저장 가능한 가림 영역인지 — 좌표가 유한한 숫자이고 실제로 0보다 큰 영역만 셉니다. */
function isValidMask(m) {
  return !!m && Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.w) && Number.isFinite(m.h)
    && m.x >= 0 && m.y >= 0 && m.w > 0 && m.h > 0 && m.x + m.w <= 1.000001 && m.y + m.h <= 1.000001;
}

/** 전체 페이지의 유효한 가림 영역 수 — 0곳이면 저장을 잠급니다. */
function countValidMasks() {
  if (!state || !Array.isArray(state.pages)) return 0;
  let n = 0;
  for (const pg of state.pages) for (const m of (pg.masks || [])) if (isValidMask(m)) n += 1;
  return n;
}

/** 가림 상태가 바뀐 뒤 화면을 한 곳에서 맞춥니다 — 0곳이면 결과 카드·이어받기·저장을 모두 닫고 잠급니다. */
function syncMaskState() {
  if (!els) return;
  if (!state || countValidMasks() === 0) {
    hideResult(els.result);
    hideHandoff(els.handoff);
  }
  updateGlobalUi();
}

function updateGlobalUi() {
  if (!els) return;
  const total = countValidMasks();
  if (els.total) els.total.textContent = `가림 ${total}곳`;
  if (els.undo) els.undo.disabled = !state || state.history.length === 0 || state.exporting;
  if (els.clearAll) els.clearAll.disabled = !state || total === 0 || state.exporting;
  // 가림 영역이 0곳이면 저장(평탄화) 버튼을 잠가, 가리지 않은 원본이 실수로 저장·공유되지 않게 합니다.
  const locked = !!state && total === 0;
  if (els.exportBtn) {
    els.exportBtn.disabled = !state || state.exporting || total === 0;
    els.exportBtn.title = locked ? '가릴 영역을 먼저 지정해 주세요' : '';
    els.exportBtn.setAttribute('aria-disabled', els.exportBtn.disabled ? 'true' : 'false');
  }
}

async function renderFlattenedPage(pg) {
  const page = await state.pdf.getPage(pg.index + 1);
  const vp1 = page.getViewport({ scale: 1 });
  const exportScale = Math.max(1.5, Math.min(EXPORT_MAX_SCALE, EXPORT_MAX_DIM / Math.max(vp1.width, vp1.height)));
  const vp = page.getViewport({ scale: exportScale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(vp.width));
  canvas.height = Math.max(1, Math.ceil(vp.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;

  if (pg.masks.length) {
    applyMasks(ctx, canvas.width, canvas.height, pg.masks, Math.max(6, Math.round(MOSAIC_BLOCK_PT * exportScale)));
  }

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('페이지 이미지를 만들지 못했습니다.'))), 'image/jpeg', 0.94);
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const pageW = vp.width / exportScale;
  const pageH = vp.height / exportScale;
  canvas.width = 0;
  canvas.height = 0;
  return { bytes, pageW, pageH };
}

/** PDF 이름/필터 값을 문자열로 비교하기 위한 도우미 */
function pdfNameStr(obj) {
  if (!obj) return '';
  try { return obj.asString ? obj.asString() : String(obj); } catch (_) { return String(obj); }
}

/**
 * 저장된 마스킹 PDF를 실제로 다시 열어 자동으로 검사할 수 있는 항목만 검사합니다.
 *  · 검사함: 본문 텍스트 레이어(PDF.js 글자 추출) · 페이지 수 · 페이지마다 임베드 이미지 1개 · 글꼴 0 · 주석 0 · 첨부 0 · 문서 정보 메타데이터
 *  · 검사하지 않음: 가림 영역이 실제로 화면에서 덮였는지 · 가림 밖 개인정보 · 모자이크·블러의 원본 복원 가능성
 *    (화면상 검게 보인다는 이유만으로 안전을 판정하지 않습니다)
 */
async function verifyMaskedPdf(bytes, maskTotal, expectedPages) {
  const rep = {
    textChars: null, textOk: false, error: '',
    masks: maskTotal, expectedPages: expectedPages || 0,
    pageCount: 0, pdfjsPages: 0, imagePages: 0, jpgPages: 0, noImagePages: 0, extraImagePages: 0,
    fontCount: 0, annotCount: 0, attachmentCount: 0,
    metaRemoved: false, meta: null, creator: '', producer: '', structureError: '',
  };
  try {
    const pdf = await openPdf(bytes.slice());
    try {
      rep.pdfjsPages = pdf.numPages;
      let chars = 0;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        const s = (tc.items || []).map((it) => (it.str || '')).join('').replace(/\s+/g, '');
        chars += s.length;
      }
      rep.textChars = chars;
      rep.textOk = chars === 0;
    } finally {
      try { await pdf.destroy(); } catch (_) { /* ignore */ }
    }
  } catch (err) {
    console.error(err);
    rep.error = String(err?.message || err || '텍스트 확인 오류');
  }
  try {
    const doc = await PDFDocument.load(bytes.slice(), { ignoreEncryption: true, updateMetadata: false });
    const pages = doc.getPages();
    rep.pageCount = pages.length;
    const NAME_SUBTYPE = PDFName.of('Subtype');
    const NAME_FILTER = PDFName.of('Filter');
    const NAME_XOBJECT = PDFName.of('XObject');
    const NAME_FONT = PDFName.of('Font');
    const NAME_ANNOTS = PDFName.of('Annots');
    const NAME_NAMES = PDFName.of('Names');
    const NAME_EMBEDDED = PDFName.of('EmbeddedFiles');
    const NAME_AF = PDFName.of('AF');
    for (const page of pages) {
      const node = page.node;
      let res = null;
      try { res = node.Resources() || null; } catch (_) { res = null; }
      let images = 0; let jpgs = 0;
      try {
        const xo = res ? res.lookup(NAME_XOBJECT) : null;
        if (xo && typeof xo.keys === 'function') {
          for (const k of xo.keys()) {
            const obj = xo.lookup(k);
            const dict = obj && obj.dict ? obj.dict : obj;
            if (dict && typeof dict.get === 'function' && pdfNameStr(dict.get(NAME_SUBTYPE)) === '/Image') {
              images += 1;
              if (pdfNameStr(dict.get(NAME_FILTER)).includes('DCTDecode')) jpgs += 1;
            }
          }
        }
      } catch (_) { /* 구조를 읽지 못하면 아래 결과에서 미확인으로 표시 */ }
      if (images === 1) rep.imagePages += 1;
      else if (images === 0) rep.noImagePages += 1;
      else rep.extraImagePages += 1;
      if (jpgs >= 1) rep.jpgPages += 1;
      try {
        const fonts = res ? res.lookup(NAME_FONT) : null;
        if (fonts && typeof fonts.keys === 'function') rep.fontCount += fonts.keys().length;
      } catch (_) { /* ignore */ }
      try {
        const annots = node.lookup(NAME_ANNOTS);
        if (annots && typeof annots.size === 'function') rep.annotCount += annots.size();
        else if (Array.isArray(annots)) rep.annotCount += annots.length;
      } catch (_) { /* ignore */ }
    }
    try {
      const catalog = doc.catalog;
      const names = catalog.lookup(NAME_NAMES);
      const emb = names ? names.lookup(NAME_EMBEDDED) : null;
      const af = catalog.lookup(NAME_AF);
      if (emb) rep.attachmentCount += 1;
      if (af && typeof af.size === 'function') rep.attachmentCount += af.size();
      else if (Array.isArray(af)) rep.attachmentCount += af.length;
    } catch (_) { /* ignore */ }
    const meta = {
      title: doc.getTitle() || '', author: doc.getAuthor() || '', subject: doc.getSubject() || '', keywords: doc.getKeywords() || '',
      creator: doc.getCreator() || '', producer: doc.getProducer() || '',
    };
    rep.meta = meta;
    rep.creator = meta.creator;
    rep.producer = meta.producer;
    // 원본의 제목·작성자·주제·키워드가 없고, 원본 도구(ReportLab·Local PDF Shield 등)의 흔적도 없어야 ‘원본 메타데이터 없음’입니다.
    rep.metaRemoved = !meta.title && !meta.author && !meta.subject && !meta.keywords
      && !/Local PDF Shield|ReportLab|anonymous/i.test(`${meta.creator} ${meta.producer}`);
  } catch (err) {
    console.error(err);
    rep.error = rep.error || String(err?.message || err || '메타데이터 확인 오류');
    rep.structureError = String(err?.message || err || '구조 확인 오류');
    rep.metaRemoved = false;
  }
  return rep;
}

/** 결과 카드 안에 ‘저장된 PDF 자동 확인 결과’ 박스를 그립니다 — 검사한 항목과 검사하지 않은 항목을 나눠 보여 줍니다. */
function renderMaskReport(rep) {
  if (!els?.result) return;
  const old = els.result.querySelector('#mask-report');
  if (old) old.remove();
  const box = document.createElement('div');
  box.className = 'mask-report';
  box.id = 'mask-report';
  box.setAttribute('role', 'status');
  const title = document.createElement('strong');
  title.className = 'mask-report-title';
  title.textContent = '저장된 PDF 자동 확인 결과';
  box.appendChild(title);

  const sub1 = document.createElement('span');
  sub1.className = 'mask-report-sub';
  sub1.textContent = '✔ 자동으로 확인한 항목';
  box.appendChild(sub1);
  const ul = document.createElement('ul');
  ul.className = 'mask-report-list';
  const add = (k, v, ok) => {
    const li = document.createElement('li');
    li.className = ok ? 'ok' : 'warn';
    li.textContent = `${k}: ${v}`;
    ul.appendChild(li);
  };
  if (rep.textOk) add('텍스트 레이어', '0자 — PDF.js로 전 페이지 글자 추출 결과 없음 (선택·복사·검색 가능한 본문 텍스트 없음)', true);
  else if (rep.textChars == null) add('텍스트 레이어', `확인하지 못했습니다${rep.error ? ` — ${rep.error}` : ''}`, false);
  else add('텍스트 레이어', `${rep.textChars}자 — 글자가 남아 있어 평탄화를 확인해 주세요`, false);

  const pagesSame = rep.pageCount > 0 && rep.pdfjsPages === rep.pageCount
    && (!rep.expectedPages || rep.pageCount === rep.expectedPages);
  add('페이지 수', pagesSame
    ? `원본 ${rep.expectedPages || rep.pageCount}쪽 → 결과 ${rep.pageCount}쪽 (누락 없음)`
    : `원본 ${rep.expectedPages || '?'}쪽 → 결과 ${rep.pageCount || '?'}쪽 — 쪽 수가 달라 확인이 필요합니다`, pagesSame);

  const flatOk = rep.pageCount > 0 && rep.imagePages === rep.pageCount && rep.noImagePages === 0 && rep.extraImagePages === 0 && rep.fontCount === 0;
  add('페이지 평탄화', flatOk
    ? `전 페이지 ${rep.pageCount}쪽에 이미지 1개씩(JPEG ${rep.jpgPages}쪽) · 글꼴 0개`
    : `이미지 1개인 쪽 ${rep.imagePages}/${rep.pageCount} · 이미지 없음 ${rep.noImagePages}쪽 · 이미지 여러 개 ${rep.extraImagePages}쪽 · 글꼴 ${rep.fontCount}개 — 구조를 다시 확인해 주세요`, flatOk);

  const cleanOk = rep.annotCount === 0 && rep.attachmentCount === 0;
  add('주석·첨부', `주석 ${rep.annotCount}개 · 첨부 파일 ${rep.attachmentCount}개`, cleanOk);
  add('가림 영역', `${rep.masks}곳 적용 — 페이지 안(0~1)에 있는 유효한 영역만 반영`, rep.masks > 0);
  add('문서 정보(메타데이터)', rep.metaRemoved
    ? '원본 제목·작성자·주제·키워드 없음 (작성 도구 WorkOnDevice만 기록)'
    : '원본 메타데이터가 남아 있습니다 — 확인이 필요합니다', rep.metaRemoved);
  box.appendChild(ul);

  const sub2 = document.createElement('span');
  sub2.className = 'mask-report-sub warn';
  sub2.textContent = '! 자동으로 확인하지 않은 항목 — 직접 확인해 주세요';
  box.appendChild(sub2);
  const skip = document.createElement('ul');
  skip.className = 'mask-report-list skip';
  const addSkip = (t) => { const li = document.createElement('li'); li.textContent = t; skip.appendChild(li); };
  addSkip('가린 곳이 실제로 모두 덮였는지와 가림 영역 밖에 개인정보가 더 없는지 — ‘🔍 크게 확인’이나 PDF 뷰어로 눈으로 확인');
  addSkip('모자이크·블러로 가린 글자의 원본 복원 가능성 — 시각적 가림이며 원본 픽셀 단서가 남을 수 있음');
  addSkip('가림 영역 밖의 글자·표·도장·서명 — 평탄화는 원본을 통째로 이미지로 굽기 때문에 가리지 않은 내용은 이미지에 그대로 남음');
  addSkip('이미지 안에 흐릿하게 남은 정보나 외부 복원 도구로 되살릴 수 있는지 여부');
  box.appendChild(skip);

  const note = document.createElement('p');
  note.className = 'mask-report-note';
  const pc = rep.pageCount ? `${rep.pageCount}쪽` : '파일';
  note.textContent = `저장된 PDF ${pc}을 방금 다시 열어 PDF.js(본문 글자)와 pdf-lib(페이지·이미지·주석·첨부·문서 정보)로 자동 검사한 결과입니다. 위 ‘자동으로 확인하지 않은 항목’은 보장하지 않으므로 제출 전에 화면에서 가린 곳을 한 번 더 확인해 주세요. 텍스트 레이어가 없어 글자 검색·복사와 스크린리더 접근성 기능은 원본과 달라집니다.`;
  box.appendChild(note);
  els.result.appendChild(box);
}

async function exportMasked() {
  if (!state || state.exporting) return;
  const myState = state;
  const total = state.pages.length;
  const maskTotal = countValidMasks();

  // 가린 영역이 하나도 없으면 원본이 그대로 저장·공유될 수 있으므로 저장하지 않습니다(버튼도 잠김).
  // 버튼의 disabled를 강제로 풀고 호출해도 여기서 막고, 화면(버튼·결과 카드·이어받기)을 다시 잠근 상태로 되돌립니다.
  if (maskTotal === 0) {
    syncMaskState();
    showToast('가린 영역이 없습니다. 가릴 곳을 먼저 그려 주세요.');
    return;
  }

  state.exporting = true;
  els.change.disabled = true;
  els.exportBtn.disabled = true;
  updateGlobalUi();
  showBusy('영구 마스킹 PDF를 만드는 중입니다…', `0 / ${total}페이지 · 고해상도로 평탄화하는 중`, { onCancel: () => {} });

  try {
    const out = await PDFDocument.create();

    for (let i = 0; i < total; i++) {
      throwIfBusyCancelled();
      updateBusy(`${i + 1} / ${total}페이지 평탄화 중…`, i / total);
      const { bytes, pageW, pageH } = await renderFlattenedPage(state.pages[i]);
      throwIfBusyCancelled();
      const img = await out.embedJpg(bytes);
      const p = out.addPage([pageW, pageH]);
      p.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
      await new Promise((r) => setTimeout(r, 0));
    }

    updateBusy('새 PDF 파일로 저장하는 중…', 0.96);

    // 원본의 제목·작성자·주제·키워드·생성일 등 메타데이터는 새 PDF에 복사하지 않습니다.
    // (원본 파일 이름에서 제목을 만들지도 않습니다 — 파일 이름에 민감한 정보가 있을 수 있기 때문)
    out.setCreator('WorkOnDevice');
    out.setProducer('WorkOnDevice (브라우저 로컬 이미지 평탄화)');

    const outBytes = await out.save();
    const blob = new Blob([outBytes], { type: 'application/pdf' });
    const filename = `${baseName(state.name)}_마스킹.pdf`;

    renderResult(els.result, {
      ok: true,
      title: `영구 마스킹 완료 · ${total}페이지`,
      meta: `${filename} · 원본 ${formatBytes(state.size)} → ${formatBytes(blob.size)} · 가림 ${maskTotal}곳 · 전 페이지 이미지 평탄화(본문 텍스트 레이어 없음 — 원본과 용량·접근성이 달라질 수 있음)`,
      preview: [{ name: filename, blob, type: 'application/pdf' }],
      previewNote: '‘🔍 크게 확인’으로 모든 페이지의 가린 곳을 확인한 뒤 ‘⬇ .pdf 다운로드’를 누르세요. ‘다음 단계로 바로 이어가기’는 다운로드 없이 바로 다음 도구로 넘깁니다.',
      actions: [
        { label: '⬇ .pdf 다운로드', primary: true, save: true, onClick: () => downloadBlob(blob, filename) },
      ],
    });

    // 20261229c: 자동 다운로드하지 않습니다 — 확인 후 결과 카드의 ‘⬇ .pdf 다운로드’ 버튼으로 저장합니다.

    // 저장된 마스킹 PDF를 방금 다시 열어 실제로 검증한 뒤, 결과 화면에 검증 리포트 박스를 붙입니다.
    updateBusy('저장된 PDF를 다시 열어 검증하는 중…', 0.98);
    const rep = await verifyMaskedPdf(outBytes, maskTotal, total);
    // 검증을 기다리는 동안 가림 영역이 그대로이고 0곳이 아닐 때만 결과 리포트·이어받기를 엽니다.
    if (state === myState && countValidMasks() === maskTotal && maskTotal > 0) {
      renderMaskReport(rep);
      // 결과가 준비되면 ‘다음 단계로 바로 이어가기’ — 방금 만든 PDF를 IndexedDB에 잠깐 담아 다음 도구로 넘깁니다.
      showHandoff(els.handoff, { from: 'pdf-mask', blob, filename });
    } else {
      syncMaskState();
    }
    showToast(`영구 마스킹 결과가 준비되었습니다 (${total}페이지) — ‘크게 확인’으로 확인한 뒤 ‘⬇ .pdf 다운로드’를 눌러 저장하세요.`);
    trackToolUse('pdf-mask');
  } catch (err) {
    if (err?.name === 'AbortError' || err?.cancelled) {
      hideResult(els.result);
      hideHandoff(els.handoff);
      showToast('저장을 취소했습니다. 결과 파일을 만들지 않았습니다.');
      return;
    }
    console.error(err);
    hideHandoff(els.handoff);
    renderResult(els.result, {
      ok: false,
      title: '마스킹 PDF를 만들지 못했습니다',
      meta: humanError(err),
    });
    showToast('저장 중 오류가 발생했습니다.');
  } finally {
    if (state === myState) state.exporting = false;
    els.change.disabled = false;
    hideBusy();
    syncMaskState();
  }
}


// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initMask();
  // 이전 도구에서 ‘다음 단계로’ 넘어온 PDF(?handoff=1)를 자동으로 불러옵니다. (IndexedDB 1회용 · 서버 전송 없음)
  initHandoff('pdf-mask', els.workspace, (file) => loadFile(file));
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] PDF 개인정보 마스킹 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
