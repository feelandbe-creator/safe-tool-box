// =========================================================================
// 이미지 개인정보 가리기 (신분증 · 계약서 · 사진)
//  - 이미지를 브라우저 안에서만 불러와 Canvas에 표시하고, 드래그한 영역을
//    검은 박스 / 모자이크 / 블러로 가립니다.
//  - 저장 시 원본 해상도로 다시 그려 가림을 굽고(bake), PNG/JPG로 인코딩합니다.
//    → Canvas 재인코딩이므로 EXIF · GPS · 기기 정보 등 메타데이터가 자동으로 사라집니다.
// 외부 전송 없음 · 라이브러리 없음(순수 Canvas)
// =========================================================================

import {
  formatBytes, baseName, readFileAsBytes, downloadBlob, canvasToBlob, clamp,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult,
  bindDropzone, blockWindowFileDrop, openImageBitmap, fetchSampleFile, friendlyError, trackToolUse,
} from './core.js?v=20261229b';

const MAX_PREVIEW_EDGE = 1100;     // 미리보기 캔버스의 긴 변 최대 픽셀
const STRENGTH_REF = 1000;         // 모자이크/블러 강도 기준(긴 변 1000px 기준 픽셀)

let els = null;
let state = null;   // { bitmap, name, size, type, width, height, masks, history, style, strength, exporting, preview }
let currentStyle = 'black';   // 민감정보 삭제 기본값은 불투명 단색(검은 박스)
let renderSeq = 0;
let loadSeq = 0;              // 다른 이미지를 연달아 불러올 때 이전 로드 결과를 무시하기 위한 순번

export function initImageMask() {
  els = {
    drop: document.getElementById('im-drop'),
    input: document.getElementById('im-input'),
    workspace: document.getElementById('im-workspace'),
    fileName: document.getElementById('im-file-name'),
    fileMeta: document.getElementById('im-file-meta'),
    change: document.getElementById('im-change'),
    style: document.getElementById('im-style'),
    strength: document.getElementById('im-strength'),
    strengthOut: document.getElementById('im-strength-out'),
    strengthWrap: document.getElementById('im-strength-wrap'),
    undo: document.getElementById('im-undo'),
    clearAll: document.getElementById('im-clear'),
    total: document.getElementById('im-total'),
    format: document.getElementById('im-format'),
    exportBtn: document.getElementById('im-export'),
    stage: document.getElementById('im-stage'),
    canvas: document.getElementById('im-canvas'),
    overlay: document.getElementById('im-overlay'),
    result: document.getElementById('im-result'),
    sample: document.getElementById('im-sample'),
    styleNote: document.getElementById('im-style-note'),
  };

  bindDropzone(els.drop, els.input, (files) => loadImage(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());

  els.style.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    currentStyle = ['black', 'mosaic', 'blur'].includes(btn.dataset.style) ? btn.dataset.style : 'black';
    if (state) state.style = currentStyle;
    els.style.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (els.styleNote) els.styleNote.classList.toggle('is-mosaic', currentStyle !== 'black');
    updateStrengthUi();
  });

  els.strength.addEventListener('input', () => {
    els.strengthOut.textContent = strengthLabel();
  });

  els.undo.addEventListener('click', undo);
  els.clearAll.addEventListener('click', clearAll);
  els.exportBtn.addEventListener('click', exportImage);
  if (els.sample) {
    els.sample.addEventListener('click', async () => {
      try {
        els.sample.disabled = true;
        const file = await fetchSampleFile('samples/sample-id-card.png', 'sample-id-card.png', 'image/png');
        await loadImage(file);
      } catch (err) {
        console.error(err);
        showToast(friendlyError(err, '샘플 파일을 불러오지 못했습니다.'));
      } finally {
        els.sample.disabled = false;
      }
    });
  }

  els.format.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    els.format.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    hideResult(els.result);
  });

  window.addEventListener('keydown', (e) => {
    if (!state || state.exporting) return;
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey) return;
    if (String(e.key).toLowerCase() !== 'z') return;
    e.preventDefault();
    undo();
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (!state) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (state) { renderPreview(); updateGlobalUi(); } }, 180);
  });

  // 뒤로 가기(bfcache)로 페이지가 되살아났을 때도 가림 0곳 잠금·결과 숨김을 다시 맞춥니다.
  window.addEventListener('pageshow', () => { if (els) syncMaskState(); });
  syncMaskState();
  updateStrengthUi();
}

function strengthLabel() {
  const v = Number(els.strength.value) || 12;
  if (currentStyle === 'mosaic') return `블록 ${v}px`;
  if (currentStyle === 'blur') return `반경 ${v}px`;
  return `${v}`;
}

function updateStrengthUi() {
  if (!els) return;
  const show = currentStyle !== 'black';
  if (els.strengthWrap) els.strengthWrap.hidden = !show;
  const isBlur = currentStyle === 'blur';
  els.strength.min = isBlur ? '4' : '8';
  els.strength.max = isBlur ? '36' : '40';
  let v = Number(els.strength.value) || 14;
  v = clamp(v, Number(els.strength.min), Number(els.strength.max));
  els.strength.value = String(v);
  els.strengthOut.textContent = strengthLabel();
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/image|이미지|decode/i.test(msg)) return '이미지를 불러오지 못했습니다. JPG · PNG · WebP 파일인지 확인해 주세요.';
  return friendlyError(err, msg);
}

function teardown() {
  if (state?.bitmap && state.bitmap.close) { try { state.bitmap.close(); } catch (_) { /* ignore */ } }
  state = null;
  if (els) {
    els.canvas.width = 0;
    els.canvas.height = 0;
    els.overlay.innerHTML = '';
  }
}

async function loadImage(file) {
  if (!file) return;
  if (state?.exporting) {
    showToast('저장이 끝난 뒤에 다른 이미지를 불러와 주세요.');
    return;
  }
  if (!(file.type && file.type.startsWith('image/')) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)) {
    showToast('이미지 파일(JPG · PNG · WebP)만 불러올 수 있습니다.');
    return;
  }

  const seqLoad = ++loadSeq;
  showBusy('이미지를 불러오는 중입니다…', file.name);
  try {
    const bitmap = await openImageBitmap(file);
    if (seqLoad !== loadSeq) { try { bitmap.close && bitmap.close(); } catch (_) { /* ignore */ } return; }
    teardown();
    const seq = ++renderSeq;
    state = {
      bitmap, name: file.name, size: file.size, type: file.type || '',
      width: bitmap.width, height: bitmap.height,
      masks: [], history: [], style: currentStyle,
      strength: Number(els.strength.value) || 14, exporting: false,
      preview: null,
    };

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${bitmap.width}×${bitmap.height}px · ${formatBytes(file.size)} · 가릴 부분을 드래그하세요`;
    // 새 이미지는 가림 0곳에서 시작합니다 — 예전 결과 카드를 닫고 저장을 바로 잠급니다.
    syncMaskState();

    if (seq !== renderSeq) return;
    renderPreview();
    updateGlobalUi();
    showToast(`이미지를 불러왔습니다 (${bitmap.width}×${bitmap.height}). 가릴 부분을 드래그하세요.`);
  } catch (err) {
    console.error(err);
    if (seqLoad === loadSeq) syncMaskState();
    showToast(humanError(err));
  } finally {
    if (seqLoad === loadSeq) hideBusy();
  }
}

/** 미리보기 캔버스를 만들고 원본을 그립니다. */
function renderPreview() {
  if (!state) return;
  const { width, height, bitmap } = state;
  const cardW = Math.max(280, Math.min(860, els.stage.clientWidth || 720));
  const cssScale = Math.min(1, cardW / width);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let scale = cssScale * dpr;
  const longEdge = Math.max(width, height) * scale;
  if (longEdge > MAX_PREVIEW_EDGE * 1.5) scale *= (MAX_PREVIEW_EDGE * 1.5) / longEdge;

  const W = Math.max(1, Math.round(width * scale));
  const H = Math.max(1, Math.round(height * scale));
  const canvas = els.canvas;
  canvas.width = W;
  canvas.height = H;

  const orig = document.createElement('canvas');
  orig.width = W;
  orig.height = H;
  const octx = orig.getContext('2d');
  octx.imageSmoothingQuality = 'high';
  // 투명 PNG를 위해 체크무늬 대신 흰 바탕은 그리지 않고 그대로 그립니다.
  octx.drawImage(bitmap, 0, 0, W, H);

  state.preview = { orig, W, H };
  els.stage.style.aspectRatio = `${width} / ${height}`;
  els.stage.hidden = false;
  bindStageOnce();
  redrawPreview();
  renderChips();
}

let stageBound = false;

function bindStageOnce() {
  if (stageBound) return;
  stageBound = true;
  const wrap = els.stage;
  let drag = null;

  wrap.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.mask-del')) return;
    if (!state || state.exporting) return;
    const rect = wrap.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return;   // 크기가 0인 무대에서는 가림을 만들지 않습니다
    drag = { id: e.pointerId, rect, sx: e.clientX, sy: e.clientY, rubber: null };
    try { wrap.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    e.preventDefault();
  });

  wrap.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = drag.rect;
    const x1 = clamp(Math.min(drag.sx, e.clientX), r.left, r.right) - r.left;
    const x2 = clamp(Math.max(drag.sx, e.clientX), r.left, r.right) - r.left;
    const y1 = clamp(Math.min(drag.sy, e.clientY), r.top, r.bottom) - r.top;
    const y2 = clamp(Math.max(drag.sy, e.clientY), r.top, r.bottom) - r.top;
    if (!drag.rubber) {
      const d = document.createElement('div');
      d.className = 'rubber';
      els.overlay.appendChild(d);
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
    try { wrap.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (cur.rubber) cur.rubber.remove();
    if (cancelled || !state) return;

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
      strength: Number(els.strength.value) || 14,
    };
    // 좌표가 0~1을 벗어나거나 유한한 숫자가 아니면 아무것도 가리지 못하는 ‘빈 가림’이 되므로 넣지 않습니다.
    m.x = clamp(m.x, 0, 1); m.y = clamp(m.y, 0, 1);
    m.w = Math.min(clamp(m.w, 0, 1), 1 - m.x); m.h = Math.min(clamp(m.h, 0, 1), 1 - m.y);
    if (!isValidMask(m)) return;

    pushHistory();
    state.masks.push(m);
    markChanged();
  };

  wrap.addEventListener('pointerup', (e) => finish(e, false));
  wrap.addEventListener('pointercancel', (e) => finish(e, true));
}

// ----------------------------- 가림 그리기 -----------------------------

function applyMasks(ctx, W, H, masks, origCanvas, refEdge) {
  const k = Math.max(W, H) / STRENGTH_REF * Math.min(1.0001, refEdge || 1);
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
    } else if (m.type === 'blur') {
      const radius = Math.max(1, m.strength * k);
      blurRegion(ctx, x, y, w, h, radius, origCanvas);
    } else {
      const block = Math.max(3, Math.round(m.strength * k));
      pixelate(ctx, x, y, w, h, block);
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

/** 영역을 흐리게(가우시안 블러) 덮습니다. 둘레 픽셀까지 함께 흐려지도록 여유분을 복사해 씁니다. */
function blurRegion(ctx, x, y, w, h, radius, srcCanvas) {
  const pad = Math.ceil(radius * 1.6);
  const px = Math.max(0, x - pad);
  const py = Math.max(0, y - pad);
  const pw = Math.min(srcCanvas.width, x + w + pad) - px;
  const ph = Math.min(srcCanvas.height, y + h + pad) - py;
  if (pw <= 0 || ph <= 0) return;

  const tmp = document.createElement('canvas');
  tmp.width = pw;
  tmp.height = ph;
  const tctx = tmp.getContext('2d');
  tctx.drawImage(srcCanvas, px, py, pw, ph, 0, 0, pw, ph);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.filter = `blur(${Math.max(1, radius)}px)`;
  ctx.drawImage(tmp, px, py);
  ctx.restore();
  ctx.filter = 'none';
  tmp.width = 0;
  tmp.height = 0;
}

function redrawPreview() {
  if (!state?.preview) return;
  const { orig, W, H } = state.preview;
  const canvas = els.canvas;
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(orig, 0, 0);
  if (state.masks.length) {
    applyMasks(ctx, W, H, state.masks, orig, 1);
  }
}

function renderChips() {
  if (!els) return;
  els.overlay.querySelectorAll('.mask-chip').forEach((n) => n.remove());
  if (!state) return;
  state.masks.forEach((m, i) => {
    const chip = document.createElement('div');
    chip.className = 'mask-chip';
    chip.style.left = `${m.x * 100}%`;
    chip.style.top = `${m.y * 100}%`;
    chip.style.width = `${m.w * 100}%`;
    chip.style.height = `${m.h * 100}%`;

    const label = m.type === 'mosaic' ? ' · 모자이크' : m.type === 'blur' ? ' · 블러' : '';
    const tag = document.createElement('span');
    tag.className = 'mask-tag';
    tag.textContent = `가림 ${i + 1}${label}`;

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
      state.masks.splice(i, 1);
      markChanged();
    });

    chip.append(tag, del);
    els.overlay.appendChild(chip);
  });
}

function pushHistory() {
  if (!state) return;
  state.history.push(JSON.stringify(state.masks));
  if (state.history.length > 40) state.history.shift();
  updateGlobalUi();
}

function undo() {
  if (!state || state.exporting || state.history.length === 0) return;
  const snap = state.history.pop();
  const masks = JSON.parse(snap);
  state.masks = (Array.isArray(masks) ? masks : []).filter(isValidMask);
  redrawPreview();
  renderChips();
  syncMaskState();
  showToast('마지막 가림 작업을 되돌렸습니다.');
}

function clearAll() {
  if (!state || state.exporting || countValidMasks() === 0) return;
  pushHistory();
  state.masks = [];
  markChanged();
}

function markChanged() {
  redrawPreview();
  renderChips();
  syncMaskState();
}

/** 저장 가능한 가림 영역인지 — 좌표가 유한한 숫자이고 실제로 0보다 큰 영역만 셉니다. */
function isValidMask(m) {
  return !!m && Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.w) && Number.isFinite(m.h)
    && m.x >= 0 && m.y >= 0 && m.w > 0 && m.h > 0 && m.x + m.w <= 1.000001 && m.y + m.h <= 1.000001;
}

/** 유효한 가림 영역 수 — 0곳이면 저장을 잠급니다. */
function countValidMasks() {
  if (!state || !Array.isArray(state.masks)) return 0;
  let n = 0;
  for (const m of state.masks) if (isValidMask(m)) n += 1;
  return n;
}

/** 가림 상태가 바뀐 뒤 화면을 한 곳에서 맞춥니다 — 0곳이면 결과 카드·저장을 모두 닫고 잠급니다. */
function syncMaskState() {
  if (!els) return;
  if (!state || countValidMasks() === 0) hideResult(els.result);
  updateGlobalUi();
}

function updateGlobalUi() {
  if (!els) return;
  const total = countValidMasks();
  if (els.total) els.total.textContent = `가림 ${total}곳`;
  if (els.undo) els.undo.disabled = !state || state.history.length === 0 || state.exporting;
  if (els.clearAll) els.clearAll.disabled = !state || total === 0 || state.exporting;
  // 가림 영역이 0곳이면 저장 버튼을 잠가, 가리지 않은 원본이 그대로 저장·공유되지 않게 합니다.
  const locked = !!state && total === 0;
  if (els.exportBtn) {
    els.exportBtn.disabled = !state || state.exporting || total === 0;
    els.exportBtn.title = locked ? '가릴 영역을 먼저 지정해 주세요' : '';
    els.exportBtn.setAttribute('aria-disabled', els.exportBtn.disabled ? 'true' : 'false');
  }
  if (els.change) els.change.disabled = !!state?.exporting;
}

async function exportImage() {
  if (!state || state.exporting) return;
  const myState = state;
  const { bitmap, width, height, masks } = state;
  if (countValidMasks() === 0) {
    // 버튼의 disabled를 강제로 풀고 호출해도 여기서 막고, 화면(버튼·결과 카드)을 다시 잠근 상태로 되돌립니다.
    syncMaskState();
    showToast('가린 영역이 없습니다. 가릴 곳을 먼저 그려 주세요.');
    return;
  }
  const format = els.format.querySelector('.seg.active')?.dataset.format === 'jpg' ? 'jpg' : 'png';

  state.exporting = true;
  updateGlobalUi();
  showBusy('가림을 구워 이미지를 저장하는 중입니다…', `${width}×${height}px · 원본 해상도로 다시 그리는 중`);

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (format === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(bitmap, 0, 0, width, height);

    if (masks.length) {
      updateBusy('가림 영역을 적용하는 중…', 0.35);
      applyMasks(ctx, width, height, masks, canvas, 1);
      await new Promise((r) => setTimeout(r, 0));
      // 블러는 원본을 기준으로 그렸으므로, 원본 픽셀이 결과에 남지 않았는지
      // 흑백 박스·모자이크와 함께 그대로 평탄화됩니다.
    }

    updateBusy('이미지 파일로 저장하는 중…', 0.8);
    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const blob = await canvasToBlob(canvas, mime, format === 'jpg' ? 0.93 : undefined);
    canvas.width = 0;
    canvas.height = 0;

    const ext = format === 'jpg' ? 'jpg' : 'png';
    const filename = `${baseName(state.name)}_가림.${ext}`;

    renderResult(els.result, {
      ok: true,
      title: `가림 완료 · ${width}×${height}px ${ext.toUpperCase()}`,
      meta: `${filename} · 원본 ${formatBytes(state.size)} → ${formatBytes(blob.size)} · 가림 ${masks.length}곳 · 저장 시 EXIF/GPS 메타데이터 제거됨`,
      preview: [{ name: filename, blob, type: mime }],
      previewNote: '저장 전에 확대해 가린 곳이 충분한지 확인하세요. 모자이크·블러는 시각적 가림(픽셀 변형)이며, 원본의 시각적 단서가 일부 남을 수 있습니다. 저장 시 EXIF/GPS 메타데이터는 제거됩니다.',
      actions: [
        { label: '다시 다운로드', onClick: () => downloadBlob(blob, filename) },
      ],
    });

    downloadBlob(blob, filename);
    showToast(`가림 처리한 이미지를 저장했습니다 — 다운로드를 시작합니다.`);
    trackToolUse('image-mask');
  } catch (err) {
    console.error(err);
    renderResult(els.result, {
      ok: false,
      title: '이미지를 저장하지 못했습니다',
      meta: humanError(err),
    });
    showToast('저장 중 오류가 발생했습니다.');
  } finally {
    if (state === myState) state.exporting = false;
    hideBusy();
    syncMaskState();
  }
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initImageMask();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] 이미지 개인정보 가리기 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
