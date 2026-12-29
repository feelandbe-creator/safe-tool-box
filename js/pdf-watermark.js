// =========================================================================
// 3. 제출용 워터마크
//  - 문구를 Canvas로 투명 PNG로 렌더링(시스템 한글 폰트 사용 → 별도 폰트 파일 불필요)
//  - pdf-lib으로 모든 페이지에 대각선 반투명 워터마크 이미지로 삽입
//  - 미리보기는 저장 결과와 같은 좌표 계산식을 사용해 WYSIWYG로 보여 줍니다.
// =========================================================================

import { PDFDocument, degrees } from '../lib/pdf-lib.esm.min.js';
import {
  openPdf, formatBytes, baseName, monthStamp, clamp, canvasToBlob,
  readFileAsBytes, downloadBlob, showToast, showBusy, updateBusy, hideBusy,
  renderResult, hideResult, bindDropzone, blockWindowFileDrop,
  fetchSampleFile, friendlyError, throwIfBusyCancelled,
  showHandoff, hideHandoff, initHandoff, clearHandoffBanner, trackToolUse,
} from './core.js?v=20261229b';

const WM_ANGLE_DEG = 35;
const WM_FONT_STACK = '"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","NanumGothic",sans-serif';
const PREVIEW_MAX_H = 600;
const PREVIEW_MAX_W = 680;

let els = null;
let state = null;   // { pdf, bytes, name, size, numPages, pageIndex, baseCanvas, baseW, baseH, cssW, cssH, wmCache: Map, exporting, renderSeq, lastWrapW }
let currentLayout = 'single';
let textTimer = null;

export function initWatermark() {
  els = {
    drop: document.getElementById('wm-drop'),
    input: document.getElementById('wm-input'),
    workspace: document.getElementById('wm-workspace'),
    fileName: document.getElementById('wm-file-name'),
    fileMeta: document.getElementById('wm-file-meta'),
    change: document.getElementById('wm-change'),
    text: document.getElementById('wm-text'),
    presets: document.getElementById('wm-presets'),
    color: document.getElementById('wm-color'),
    opacity: document.getElementById('wm-opacity'),
    opacityOut: document.getElementById('wm-opacity-out'),
    layout: document.getElementById('wm-layout'),
    rangeInfo: document.getElementById('wm-range-info'),
    run: document.getElementById('wm-run'),
    result: document.getElementById('wm-result'),
    handoff: document.getElementById('wm-handoff'),
    previewWrap: document.getElementById('wm-preview-wrap'),
    canvas: document.getElementById('wm-canvas'),
    pageBadge: document.getElementById('wm-page-badge'),
    prev: document.getElementById('wm-prev'),
    next: document.getElementById('wm-next'),
    sample: document.getElementById('wm-sample'),
  };

  // 프리셋 (이번 달 표기를 현재 날짜로 자동 생성)
  const ym = monthStamp();
  const presets = [
    `은행 제출용 · ${ym}`,
    `관공서 제출용 · ${ym}`,
    `회사 제출용 · ${ym}`,
    '계약 검토용',
    '대외비 · 열람 제한',
    '사본',
  ];
  els.presets.innerHTML = '';
  presets.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'preset';
    b.textContent = p;
    b.addEventListener('click', () => {
      els.text.value = p;
      scheduleRedraw(0);
    });
    els.presets.appendChild(b);
    if (i === 0) els.text.value = p;
  });

  bindDropzone(els.drop, els.input, (files) => loadFile(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());
  els.run.addEventListener('click', applyWatermark);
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

  els.text.addEventListener('input', () => scheduleRedraw(120));
  els.color.addEventListener('change', () => scheduleRedraw(0));
  els.opacity.addEventListener('input', () => {
    els.opacityOut.textContent = `${els.opacity.value}%`;
    scheduleRedraw(0);
  });
  els.opacityOut.textContent = `${els.opacity.value}%`;

  els.layout.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    currentLayout = btn.dataset.layout === 'grid' ? 'grid' : 'single';
    els.layout.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    scheduleRedraw(0);
  });

  els.prev.addEventListener('click', () => changePage(-1));
  els.next.addEventListener('click', () => changePage(1));

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (!state) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (els.previewWrap.clientWidth !== state.lastWrapW) renderPreview();
    }, 180);
  });

  updatePager();
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/password|비밀번호/i.test(msg)) return msg;
  if (/Invalid PDF|No PDF/i.test(msg)) return '올바른 PDF 파일이 아닙니다.';
  return friendlyError(err, msg);
}

function getSpec() {
  const op = parseInt(els.opacity.value, 10);
  return {
    text: els.text.value.replace(/\s+/g, ' ').trim(),
    color: els.color.value,
    opacity: clamp(Number.isFinite(op) ? op : 28, 10, 70) / 100,
    layout: currentLayout,
  };
}

function scheduleRedraw(delay = 0) {
  clearTimeout(textTimer);
  textTimer = setTimeout(() => { redrawPreview(); }, delay);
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

  showBusy('PDF를 불러오는 중입니다…', file.name);
  try {
    const bytes = await readFileAsBytes(file);
    const pdf = await openPdf(bytes);
    if (state?.pdf) {
      try { state.pdf.destroy(); } catch (_) { /* ignore */ }
    }
    state = {
      pdf, bytes, name: file.name, size: file.size, numPages: pdf.numPages,
      pageIndex: 0, baseCanvas: null, baseW: 0, baseH: 0, cssW: 0, cssH: 0,
      wmCache: new Map(), exporting: false, renderSeq: 0, lastWrapW: 0,
    };

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${pdf.numPages}페이지 · ${formatBytes(file.size)} · 모든 페이지에 워터마크가 적용됩니다`;
    els.rangeInfo.textContent = `모든 페이지(${pdf.numPages}페이지)에 적용됩니다`;
    hideResult(els.result);
    hideHandoff(els.handoff);
    updatePager();

    await renderPreview();
    showToast(`PDF를 불러왔습니다 (${pdf.numPages}페이지). 오른쪽에서 미리보기를 확인하세요.`);
    return true;
  } catch (err) {
    console.error(err);
    showToast(humanError(err));
    return false;
  } finally {
    hideBusy();
  }
}

function updatePager() {
  if (!els) return;
  if (!state) {
    els.pageBadge.textContent = '1 / 1페이지';
    els.prev.disabled = true;
    els.next.disabled = true;
    return;
  }
  els.pageBadge.textContent = `${state.pageIndex + 1} / ${state.numPages}페이지`;
  els.prev.disabled = state.pageIndex <= 0;
  els.next.disabled = state.pageIndex >= state.numPages - 1;
}

async function changePage(delta) {
  if (!state) return;
  const next = state.pageIndex + delta;
  if (next < 0 || next >= state.numPages) return;
  state.pageIndex = next;
  updatePager();
  await renderPreview();
}

/** 워터마크 문구를 투명 배경 PNG 캔버스로 만듭니다. */
function buildWatermarkCanvas(text, color) {
  let fontSize = 160;
  const padRatio = 0.28;
  const measure = document.createElement('canvas').getContext('2d');
  const measureWidth = (size) => {
    measure.font = `800 ${size}px ${WM_FONT_STACK}`;
    return measure.measureText(text).width;
  };
  let tw = measureWidth(fontSize);
  const maxW = 7000;
  if (tw + fontSize * padRatio * 2 > maxW) {
    fontSize = Math.max(48, Math.floor(fontSize * (maxW - 180) / tw));
    tw = measureWidth(fontSize);
  }
  const pad = Math.round(fontSize * padRatio);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(tw) + pad * 2);
  c.height = fontSize + pad * 2;
  const ctx = c.getContext('2d');
  ctx.font = `800 ${fontSize}px ${WM_FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, c.width / 2, c.height / 2 + fontSize * 0.03);
  return c;
}

/**
 * 페이지(포인트 단위 W×H) 안에서 워터마크 이미지의 배치를 계산합니다.
 * PDF 좌표계(왼쪽 아래가 원점, y 위쪽) 기준이며 pdf-lib과 미리보기가 같은 값을 씁니다.
 * rotate는 반시계 방향(도) — 왼쪽 아래에서 오른쪽 위로 읽히는 대각선.
 */
function computeWatermarkPlacements(W, H, aspect, layout) {
  const theta = WM_ANGLE_DEG;
  const rad = (theta * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const place = (cx, cy, w) => {
    const h = w * aspect;
    return {
      x: cx - (w * cos - h * sin) / 2,
      y: cy - (w * sin + h * cos) / 2,
      w, h, rotate: theta,
    };
  };

  if (layout === 'grid') {
    const landscape = W > H;
    const cols = landscape ? 3 : 2;
    const rows = landscape ? 2 : 3;
    const w = Math.min(W, H) * (landscape ? 0.36 : 0.5);
    const out = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = W * ((c + 0.5) / cols);
        const cy = H * ((r + 0.5) / rows);
        out.push(place(cx, cy, w));
      }
    }
    return out;
  }

  // 대각선 1줄 — 페이지의 짧은 변에 맞춰 최대한 크게
  const w = Math.min(W / cos, H / sin) * 0.78;
  return [place(W / 2, H / 2, w)];
}

async function getWatermarkImage(text, color) {
  const key = `${text}\u0000${color}`;
  let entry = state.wmCache.get(key);
  if (entry) return entry;

  const canvas = buildWatermarkCanvas(text, color);
  const img = new Image();
  img.src = canvas.toDataURL('image/png');
  await img.decode();
  entry = { canvas, img, aspect: canvas.height / canvas.width };
  if (state.wmCache.size > 24) state.wmCache.clear();
  state.wmCache.set(key, entry);
  return entry;
}

async function renderPreview() {
  if (!state) return;
  const seq = ++state.renderSeq;
  const page = await state.pdf.getPage(state.pageIndex + 1);
  const vp1 = page.getViewport({ scale: 1 });

  const wrapW = els.previewWrap.clientWidth || 680;
  state.lastWrapW = els.previewWrap.clientWidth;
  const availW = Math.max(220, Math.min(PREVIEW_MAX_W, wrapW - 36));
  const availH = PREVIEW_MAX_H;
  const cssScale = Math.min(availW / vp1.width, availH / vp1.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vp = page.getViewport({ scale: cssScale * dpr });

  const base = document.createElement('canvas');
  base.width = Math.max(1, Math.round(vp.width));
  base.height = Math.max(1, Math.round(vp.height));
  const bctx = base.getContext('2d');
  bctx.fillStyle = '#ffffff';
  bctx.fillRect(0, 0, base.width, base.height);
  await page.render({ canvasContext: bctx, viewport: vp }).promise;

  if (seq !== state.renderSeq || !state) return;

  state.baseCanvas = base;
  state.baseW = vp1.width;
  state.baseH = vp1.height;
  state.cssW = Math.round(vp1.width * cssScale);
  state.cssH = Math.round(vp1.height * cssScale);

  els.canvas.width = base.width;
  els.canvas.height = base.height;
  els.canvas.style.width = `${state.cssW}px`;
  els.canvas.style.height = `${state.cssH}px`;
  updatePager();

  await redrawPreview();
}

async function redrawPreview() {
  if (!state?.baseCanvas) return;
  const spec = getSpec();
  const ctx = els.canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  ctx.drawImage(state.baseCanvas, 0, 0);
  if (!spec.text) return;

  let entry;
  try {
    entry = await getWatermarkImage(spec.text, spec.color);
  } catch (err) {
    console.error(err);
    return;
  }
  if (!state?.baseCanvas) return;

  const placements = computeWatermarkPlacements(state.baseW, state.baseH, entry.aspect, spec.layout);
  const k = els.canvas.width / state.baseW;
  const Hpx = els.canvas.height;

  ctx.save();
  ctx.globalAlpha = spec.opacity;
  for (const pl of placements) {
    ctx.save();
    ctx.translate(pl.x * k, Hpx - pl.y * k);
    ctx.rotate((-pl.rotate * Math.PI) / 180);
    ctx.drawImage(entry.img, 0, -pl.h * k, pl.w * k, pl.h * k);
    ctx.restore();
  }
  ctx.restore();
}

async function applyWatermark() {
  if (!state || state.exporting) return;
  const spec = getSpec();
  if (!spec.text) {
    showToast('워터마크 문구를 입력해 주세요.');
    els.text.focus();
    return;
  }

  state.exporting = true;
  els.run.disabled = true;
  els.change.disabled = true;
  showBusy('워터마크를 모든 페이지에 넣는 중입니다…', `0 / ${state.numPages}페이지`, { onCancel: () => {} });

  try {
    const wmCanvas = buildWatermarkCanvas(spec.text, spec.color);
    const pngBlob = await canvasToBlob(wmCanvas, 'image/png');
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const aspect = wmCanvas.height / wmCanvas.width;

    const out = await PDFDocument.load(state.bytes.slice(), { ignoreEncryption: true, updateMetadata: false });
    const pngImage = await out.embedPng(pngBytes);
    const pages = out.getPages();

    for (let i = 0; i < pages.length; i++) {
      throwIfBusyCancelled();
      updateBusy(`${i + 1} / ${pages.length}페이지에 워터마크 삽입 중…`, i / pages.length);
      const page = pages[i];
      const { width: W, height: H } = page.getSize();
      const placements = computeWatermarkPlacements(W, H, aspect, spec.layout);
      for (const pl of placements) {
        page.drawImage(pngImage, {
          x: pl.x, y: pl.y, width: pl.w, height: pl.h,
          rotate: degrees(pl.rotate),
          opacity: spec.opacity,
        });
      }
      await new Promise((r) => setTimeout(r, 0));
    }

    updateBusy('PDF 파일로 저장하는 중…', 0.96);
    out.setModificationDate(new Date());

    const saved = await out.save();
    const blob = new Blob([saved], { type: 'application/pdf' });
    const filename = `${baseName(state.name)}_워터마크.pdf`;
    const layoutLabel = spec.layout === 'grid' ? '대각선 반복 (2×3)' : '대각선 1줄';

    renderResult(els.result, {
      ok: true,
      title: `워터마크 적용 완료 · ${pages.length}페이지 전체`,
      meta: `"${spec.text}" · ${Math.round(spec.opacity * 100)}% · ${layoutLabel} · 원본 ${formatBytes(state.size)} → ${formatBytes(blob.size)} · ${filename}`,
      preview: [{ name: filename, blob, type: 'application/pdf' }],
      previewNote: '‘🔍 크게 확인’으로 워터마크 위치·문구를 확인한 뒤 ‘⬇ .pdf 다운로드’를 누르세요. ‘다음 단계로 바로 이어가기’는 다운로드 없이 바로 다음 도구로 넘깁니다.',
      actions: [
        { label: '⬇ .pdf 다운로드', primary: true, save: true, onClick: () => downloadBlob(blob, filename) },
      ],
    });
    // 결과가 준비되면 ‘다음 단계로 바로 이어가기’ — 방금 만든 PDF를 IndexedDB에 잠깐 담아 다음 도구로 넘깁니다.
    showHandoff(els.handoff, { from: 'pdf-watermark', blob, filename });
    trackToolUse('pdf-watermark');

    // 20261229b: 자동 다운로드하지 않습니다 — 확인 후 결과 카드의 ‘⬇ .pdf 다운로드’ 버튼으로 저장합니다.
    showToast(`워터마크 결과가 준비되었습니다 (${pages.length}페이지) — ‘크게 확인’으로 확인한 뒤 ‘⬇ .pdf 다운로드’를 눌러 저장하세요.`);
  } catch (err) {
    if (err?.name === 'AbortError' || err?.cancelled) {
      hideResult(els.result);
      hideHandoff(els.handoff);
      showToast('워터마크 적용을 취소했습니다. 결과 파일을 만들지 않았습니다.');
      return;
    }
    console.error(err);
    hideHandoff(els.handoff);
    renderResult(els.result, {
      ok: false,
      title: '워터마크 PDF를 만들지 못했습니다',
      meta: humanError(err),
    });
    showToast('저장 중 오류가 발생했습니다.');
  } finally {
    if (state) state.exporting = false;
    els.run.disabled = false;
    els.change.disabled = false;
    hideBusy();
  }
}

/** 탭이 다시 보일 때(숨김 상태에서 폭이 0이었던 경우 등) 미리보기를 다시 그립니다. */
export function onWatermarkShown() {
  if (!state) return;
  const w = els.previewWrap.clientWidth;
  if (!w) return;
  if (!state.baseCanvas || w !== state.lastWrapW) renderPreview();
  else redrawPreview();
}


// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initWatermark();
  // 이전 도구에서 ‘다음 단계로’ 넘어온 PDF(?handoff=1)를 자동으로 불러옵니다. (IndexedDB 1회용 · 서버 전송 없음)
  initHandoff('pdf-watermark', els.workspace, (file) => loadFile(file));
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] PDF 제출용 워터마크 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
