// =========================================================================
// 이미지 선명화 · 화질 보정
//  - 100% 브라우저 내 로컬 처리 (Canvas + 순수 JS 픽셀 연산, 서버 전송 없음)
//  - 프리셋 4종: 문서·스캔 보정 / 사진 선명화 / 2배 확대 보정 / 직접 조절
//  - 선명도(Unsharp Mask) · 밝기 · 대비 · 채도 · 배율(1x / 1.5x / 2x)
//  - Canvas 재인코딩으로 EXIF · GPS 위치정보는 자동 제거됩니다.
//  - 온디바이스(비생성형) 방식: 흐린 문서·사진의 선명도·밝기·대비 보정과
//    2배 확대 보정만 하며, AI로 없던 글자·디테일을 새로 그려 넣지 않습니다.
// 외부 전송 없음 · 라이브러리 없음(순수 Canvas)
// =========================================================================

import {
  formatBytes, baseName, downloadBlob, canvasToBlob, clamp,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult,
  bindDropzone, blockWindowFileDrop, openImageBitmap, fetchSampleFile, friendlyError, trackToolUse,
} from './core.js?v=20261231c';

const PRESETS = {
  doc: {
    label: '문서 · 스캔 보정',
    sharp: 55, bright: 18, contrast: 28, sat: -10, scale: 1, levels: true,
    desc: '어두운 배경을 자동으로 밝히고(레벨 보정) 글자 대비와 선명도를 높입니다. 스캔본·영수증·서류에 맞춘 값입니다.',
  },
  photo: {
    label: '사진 선명화',
    sharp: 45, bright: 2, contrast: 8, sat: 6, scale: 1, levels: false,
    desc: '언샵 마스크(Unsharp Mask)로 윤곽을 선명하게 하고 대비·채도를 적정하게 맞춥니다.',
  },
  upscale: {
    label: '2배 확대 보정',
    sharp: 30, bright: 0, contrast: 0, sat: 0, scale: 2, levels: false,
    desc: '고품질 리샘플링으로 가로·세로를 2배로 키운 뒤 미세하게 샤프닝합니다.',
  },
  custom: {
    label: '직접 조절',
    sharp: 35, bright: 0, contrast: 0, sat: 0, scale: 1, levels: false,
    desc: '슬라이더로 선명도·밝기·대비·채도·배율을 직접 조절합니다.',
  },
};

const SCALES = [1, 1.5, 2];
const MAX_EDGE = 6000;              // 긴 변 최대 px
const MAX_PIXELS = 12_000_000;      // 최대 처리 픽셀(약 1,200만)

let els = null;
let state = null;                   // { bitmap, name, size, type, width, height, beforeUrl, exporting, last }
let currentPreset = 'photo';
let currentView = 'split';
let renderSeq = 0;
let renderTimer = null;
let lastRendered = null;            // { seq, w, h, limited, preset }

export function initImageEnhance() {
  els = {
    drop: document.getElementById('ie-drop'),
    input: document.getElementById('ie-input'),
    workspace: document.getElementById('ie-workspace'),
    fileName: document.getElementById('ie-file-name'),
    fileMeta: document.getElementById('ie-file-meta'),
    change: document.getElementById('ie-change'),
    presets: document.getElementById('ie-presets'),
    presetDesc: document.getElementById('ie-preset-desc'),
    sharp: document.getElementById('ie-sharp'),
    sharpOut: document.getElementById('ie-sharp-out'),
    bright: document.getElementById('ie-bright'),
    brightOut: document.getElementById('ie-bright-out'),
    contrast: document.getElementById('ie-contrast'),
    contrastOut: document.getElementById('ie-contrast-out'),
    sat: document.getElementById('ie-sat'),
    satOut: document.getElementById('ie-sat-out'),
    scale: document.getElementById('ie-scale'),
    levels: document.getElementById('ie-levels'),
    sizeNote: document.getElementById('ie-size-note'),
    format: document.getElementById('ie-format'),
    quality: document.getElementById('ie-quality'),
    qualityOut: document.getElementById('ie-quality-out'),
    qualityWrap: document.getElementById('ie-quality-wrap'),
    view: document.getElementById('ie-view'),
    compare: document.getElementById('ie-compare'),
    before: document.getElementById('ie-before'),
    after: document.getElementById('ie-after'),
    outDims: document.getElementById('ie-out-dims'),
    origDims: document.getElementById('ie-orig-dims'),
    newDims: document.getElementById('ie-new-dims'),
    outSize: document.getElementById('ie-out-size'),
    run: document.getElementById('ie-run'),
    result: document.getElementById('ie-result'),
    target: document.getElementById('ie-target'),
    targetClear: document.getElementById('ie-target-clear'),
    targetNote: document.getElementById('ie-target-note'),
    sample: document.getElementById('ie-sample'),
  };

  bindDropzone(els.drop, els.input, (files) => loadImage(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());
  els.run.addEventListener('click', downloadResult);

  els.presets.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    applyPreset(btn.dataset.preset);
  });

  [els.sharp, els.bright, els.contrast, els.sat].forEach((inp) => {
    inp.addEventListener('input', () => {
      updateSliderOuts();
      if (currentPreset !== 'custom') setPresetUi('custom');
      scheduleRender();
    });
  });

  els.levels.addEventListener('change', () => {
    if (currentPreset !== 'custom') setPresetUi('custom');
    scheduleRender();
  });

  els.scale.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    setScaleUi(parseFloat(btn.dataset.scale));
    if (currentPreset !== 'custom') setPresetUi('custom');
    scheduleRender();
  });

  els.format.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    els.format.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateFormatUi();
    scheduleRender(0);
  });

  els.quality.addEventListener('input', () => {
    els.qualityOut.textContent = `${els.quality.value}%`;
    scheduleRender();
  });

  els.view.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    setView(btn.dataset.view);
  });

  if (els.target) {
    els.target.addEventListener('input', () => updateTargetNote());
    els.target.addEventListener('keydown', (e) => { if (e.key === 'Enter') scheduleRender(0); });
  }
  if (els.targetClear) {
    els.targetClear.addEventListener('click', () => { els.target.value = ''; updateTargetNote(); els.target.focus(); });
  }
  if (els.sample) {
    els.sample.addEventListener('click', async () => {
      try {
        els.sample.disabled = true;
        const file = await fetchSampleFile('samples/sample-scan.jpg', 'sample-scan.jpg', 'image/jpeg');
        await loadImage(file);
      } catch (err) {
        console.error(err);
        showToast(friendlyError(err, '샘플 파일을 불러오지 못했습니다.'));
      } finally {
        els.sample.disabled = false;
      }
    });
  }

  setPresetUi(currentPreset);
  updateSliderOuts();
  updateFormatUi();
  setView('split');
}

// ------------------------------ 프리셋 · 컨트롤 ------------------------------

function setPresetUi(key) {
  currentPreset = PRESETS[key] ? key : 'custom';
  els.presets.querySelectorAll('[data-preset]').forEach((b) => {
    const on = b.dataset.preset === currentPreset;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  if (els.presetDesc) els.presetDesc.textContent = PRESETS[currentPreset].desc;
}

function applyPreset(key) {
  const p = PRESETS[key] || PRESETS.custom;
  setPresetUi(key);
  els.sharp.value = String(p.sharp);
  els.bright.value = String(p.bright);
  els.contrast.value = String(p.contrast);
  els.sat.value = String(p.sat);
  els.levels.checked = !!p.levels;
  setScaleUi(p.scale);
  updateSliderOuts();
  scheduleRender();
}

function currentScale() {
  const btn = els.scale.querySelector('.seg.active');
  const v = btn ? parseFloat(btn.dataset.scale) : 1;
  return SCALES.includes(v) ? v : 1;
}

function setScaleUi(scale) {
  let target = String(scale);
  if (!SCALES.some((s) => String(s) === target)) target = '1';
  els.scale.querySelectorAll('.seg').forEach((b) => {
    const on = b.dataset.scale === target;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function updateSliderOuts() {
  els.sharpOut.textContent = els.sharp.value;
  els.brightOut.textContent = signed(els.bright.value);
  els.contrastOut.textContent = signed(els.contrast.value);
  els.satOut.textContent = signed(els.sat.value);
}

function signed(v) {
  const n = parseInt(v, 10) || 0;
  return n > 0 ? `+${n}` : String(n);
}

function currentFormat() {
  const v = els.format.querySelector('.seg.active')?.dataset.format;
  return ['png', 'jpg', 'webp'].includes(v) ? v : 'png';
}

function setFormatUi(fmt) {
  els.format.querySelectorAll('.seg').forEach((b) => {
    const on = b.dataset.format === fmt;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  updateFormatUi();
}

function updateFormatUi() {
  const fmt = currentFormat();
  if (els.qualityWrap) els.qualityWrap.hidden = fmt === 'png';
}

function setView(view) {
  currentView = ['split', 'before', 'after'].includes(view) ? view : 'split';
  els.compare.classList.remove('view-split', 'view-before', 'view-after');
  els.compare.classList.add(`view-${currentView}`);
  els.view.querySelectorAll('.seg').forEach((b) => {
    const on = b.dataset.view === currentView;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

// ------------------------------ 파일 불러오기 ------------------------------

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/image|이미지|decode/i.test(msg)) return '이미지를 불러오지 못했습니다. JPG · PNG · WebP · GIF · BMP 파일인지 확인해 주세요.';
  if (/memory|메모리/i.test(msg)) return '이미지가 너무 커서 처리하지 못했습니다. 더 작은 이미지로 나눠 보정해 주세요.';
  return friendlyError(err, msg || '알 수 없는 오류가 발생했습니다.');
}

function targetBytesFromInput() {
  if (!els.target) return null;
  const kb = Number(els.target.value);
  if (!Number.isFinite(kb) || kb <= 0) return null;
  return Math.round(Math.min(kb, 51200) * 1024);
}

function updateTargetNote(blobSize) {
  if (!els.targetNote) return;
  const tb = targetBytesFromInput();
  if (!tb) {
    els.targetNote.classList.remove('target-hit', 'target-miss');
    els.targetNote.textContent = '비워 두면 품질 슬라이더 값 그대로 저장합니다. 입력하면 목표 용량 이하가 되도록 품질(필요하면 크기)을 자동으로 맞춥니다. PNG는 크기만 줄입니다.';
    return;
  }
  const kb = Math.round(tb / 1024);
  els.targetNote.classList.remove('target-hit', 'target-miss');
  els.targetNote.textContent = blobSize
    ? `목표 ${kb}KB — 현재 ${formatBytes(blobSize)}입니다. ‘보정 · 다운로드’를 누르면 목표 용량 이하가 되도록 품질·크기를 자동 조절합니다.`
    : `목표 ${kb}KB 이하 — ‘보정 · 다운로드’를 누르면 품질·크기를 자동 조절해 맞춥니다.`;
}

function teardown() {
  if (state?.bitmap && state.bitmap.close) { try { state.bitmap.close(); } catch (_) { /* ignore */ } }
  if (state?.beforeUrl) { try { URL.revokeObjectURL(state.beforeUrl); } catch (_) { /* ignore */ } }
  state = null;
  lastRendered = null;
  clearTimeout(renderTimer);
  renderSeq += 1;
  estimateSeq += 1;
}

async function loadImage(file) {
  if (!file) return;
  if (state?.exporting) {
    showToast('저장이 끝난 뒤에 다른 이미지를 불러와 주세요.');
    return;
  }
  if (!(file.type && file.type.startsWith('image/')) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)) {
    showToast('이미지 파일(JPG · PNG · WebP · GIF · BMP)만 불러올 수 있습니다.');
    return;
  }

  showBusy('이미지를 불러오는 중입니다…', file.name);
  try {
    const bitmap = await openImageBitmap(file);
    const beforeUrl = URL.createObjectURL(file);
    teardown();

    state = {
      bitmap, beforeUrl, name: file.name, size: file.size, type: file.type || '',
      width: bitmap.width, height: bitmap.height, exporting: false, last: null,
    };

    // 원본 형식에 어울리는 저장 형식을 기본으로 골라 줍니다.
    const ext = /\.([^.]+)$/.exec(file.name.toLowerCase())?.[1] || '';
    let fmt = 'jpg';
    if (file.type === 'image/png' || ext === 'png' || ext === 'gif' || ext === 'bmp' || file.type === 'image/gif' || file.type === 'image/bmp') fmt = 'png';
    else if (file.type === 'image/webp' || ext === 'webp') fmt = 'webp';
    setFormatUi(fmt);

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${bitmap.width}×${bitmap.height}px · ${formatBytes(file.size)} · ${file.type || '이미지'}`;
    els.origDims.textContent = `${bitmap.width}×${bitmap.height}px`;
    els.newDims.textContent = '계산 중…';
    els.outSize.textContent = '계산 중…';
    els.outDims.textContent = `${bitmap.width}×${bitmap.height}px`;
    els.before.src = beforeUrl;
    els.sizeNote.hidden = true;
    hideResult(els.result);

    scheduleRender(0);
    showToast(`이미지를 불러왔습니다 (${bitmap.width}×${bitmap.height}). 프리셋을 골라 보정해 보세요.`);
  } catch (err) {
    console.error(err);
    showToast(humanError(err));
  } finally {
    hideBusy();
  }
}

// ------------------------------ 이미지 처리 ------------------------------

/** 보정 결과의 목표 픽셀 크기 (배율 · 최대 크기 제한). */
function computeTarget() {
  const scale = currentScale();
  let w = Math.max(1, Math.round(state.width * scale));
  let h = Math.max(1, Math.round(state.height * scale));
  let limited = false;
  if (Math.max(w, h) > MAX_EDGE) {
    const k = MAX_EDGE / Math.max(w, h);
    w = Math.max(1, Math.round(w * k));
    h = Math.max(1, Math.round(h * k));
    limited = true;
  }
  if (w * h > MAX_PIXELS) {
    const k = Math.sqrt(MAX_PIXELS / (w * h));
    w = Math.max(1, Math.floor(w * k));
    h = Math.max(1, Math.floor(h * k));
    limited = true;
  }
  return { w, h, scale, limited };
}

/** 자동 레벨 보정: 어두운 배경을 밝히고 밝은 쪽을 흰색으로 늘립니다. */
function applyAutoLevels(data) {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] + 0.5) | 0;
    hist[y] += 1;
    n += 1;
  }
  if (!n) return;
  const pick = (frac) => {
    const target = n * frac;
    let acc = 0;
    for (let v = 0; v < 256; v += 1) {
      acc += hist[v];
      if (acc >= target) return v;
    }
    return 255;
  };
  const lo = pick(0.01);
  const hi = pick(0.92);
  if (hi - lo < 24) return; // 이미 범위가 넓거나 평평한 이미지는 건드리지 않습니다.
  const inv = 255 / (hi - lo);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v += 1) lut[v] = clamp((v - lo) * inv, 0, 255);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }
}

/** 밝기 · 대비 · 채도 보정. */
function applyTone(data, brightness, contrast, saturation) {
  const b = brightness * 2.55;
  const c = contrast * 2.55; // -102 ~ +102
  const cf = (259 * (c + 255)) / (255 * (259 - c));
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v += 1) lut[v] = clamp(cf * (v + b - 128) + 128, 0, 255);
  const sf = 1 + saturation / 40; // 0 ~ 2
  const vary = saturation !== 0;
  for (let i = 0; i < data.length; i += 4) {
    let r = lut[data[i]];
    let g = lut[data[i + 1]];
    let bl = lut[data[i + 2]];
    if (vary) {
      const y = 0.299 * r + 0.587 * g + 0.114 * bl;
      r = clamp(y + (r - y) * sf, 0, 255);
      g = clamp(y + (g - y) * sf, 0, 255);
      bl = clamp(y + (bl - y) * sf, 0, 255);
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = bl;
  }
}

/** 언샵 마스크: 3×3 가우시안 근사 블러를 빼서 윤곽을 선명하게 합니다. (RGB만, 알파 유지) */
function applyUnsharp(data, w, h, amount) {
  if (amount <= 0 || w < 2 || h < 2) return;
  const len = data.length;
  const rowBytes = w * 4;
  const tmp = new Uint8ClampedArray(len);
  const blur = new Uint8ClampedArray(len);

  // 가로 [1,2,1]/4
  for (let y = 0; y < h; y += 1) {
    const row = y * rowBytes;
    for (let x = 0; x < w; x += 1) {
      const i = row + x * 4;
      const il = x > 0 ? i - 4 : i;
      const ir = x < w - 1 ? i + 4 : i;
      tmp[i] = (data[il] + 2 * data[i] + data[ir] + 2) >> 2;
      tmp[i + 1] = (data[il + 1] + 2 * data[i + 1] + data[ir + 1] + 2) >> 2;
      tmp[i + 2] = (data[il + 2] + 2 * data[i + 2] + data[ir + 2] + 2) >> 2;
      tmp[i + 3] = data[i + 3];
    }
  }
  // 세로 [1,2,1]/4
  for (let y = 0; y < h; y += 1) {
    const row = y * rowBytes;
    const up = y > 0 ? row - rowBytes : row;
    const dn = y < h - 1 ? row + rowBytes : row;
    for (let x = 0; x < w; x += 1) {
      const i = row + x * 4;
      blur[i] = (tmp[up + x * 4] + 2 * tmp[i] + tmp[dn + x * 4] + 2) >> 2;
      blur[i + 1] = (tmp[up + x * 4 + 1] + 2 * tmp[i + 1] + tmp[dn + x * 4 + 1] + 2) >> 2;
      blur[i + 2] = (tmp[up + x * 4 + 2] + 2 * tmp[i + 2] + tmp[dn + x * 4 + 2] + 2) >> 2;
      blur[i + 3] = tmp[i + 3];
    }
  }
  // 원본 + amount × (원본 − 블러)
  for (let i = 0; i < len; i += 4) {
    data[i] = data[i] + amount * (data[i] - blur[i]);
    data[i + 1] = data[i + 1] + amount * (data[i + 1] - blur[i + 1]);
    data[i + 2] = data[i + 2] + amount * (data[i + 2] - blur[i + 2]);
  }
}

function processImageData(img, opts) {
  const { data, width: w, height: h } = img;
  if (opts.levels) applyAutoLevels(data);
  if (opts.bright !== 0 || opts.contrast !== 0 || opts.sat !== 0) {
    applyTone(data, opts.bright, opts.contrast, opts.sat);
  }
  const amount = (opts.sharp / 100) * 1.5;
  if (amount > 0) applyUnsharp(data, w, h, amount);
}

let estimateSeq = 0;
let estimateTimer = null;

function scheduleRender(delay = 180) {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(renderNow, delay);
}

/** 현재 슬라이더·프리셋 값으로 결과를 다시 계산해 캔버스에 그립니다. (동기 처리) */
function renderNow() {
  if (!state) return;
  clearTimeout(renderTimer);
  const seq = ++renderSeq;
  const t = computeTarget();
  const canvas = els.after;
  canvas.width = t.w;
  canvas.height = t.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // JPG는 투명을 지원하지 않으므로 흰 배경으로 채웁니다.
  if (currentFormat() === 'jpg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, t.w, t.h);
  } else {
    ctx.clearRect(0, 0, t.w, t.h);
  }
  ctx.drawImage(state.bitmap, 0, 0, t.w, t.h);

  const img = ctx.getImageData(0, 0, t.w, t.h);
  processImageData(img, {
    sharp: clamp(parseInt(els.sharp.value, 10) || 0, 0, 100),
    bright: clamp(parseInt(els.bright.value, 10) || 0, -40, 40),
    contrast: clamp(parseInt(els.contrast.value, 10) || 0, -40, 40),
    sat: clamp(parseInt(els.sat.value, 10) || 0, -40, 40),
    levels: !!els.levels.checked,
  });
  ctx.putImageData(img, 0, 0);

  lastRendered = { seq, w: t.w, h: t.h, limited: t.limited, preset: currentPreset };
  state.last = lastRendered;

  els.newDims.textContent = `${t.w}×${t.h}px`;
  els.outDims.textContent = `${t.w}×${t.h}px`;
  if (els.sizeNote) {
    if (t.limited) {
      els.sizeNote.hidden = false;
      els.sizeNote.textContent = `원본이 커서 최대 1,200만 픽셀 · 긴 변 6,000px에 맞춰 배율을 조정했습니다 (${t.w}×${t.h}px).`;
    } else {
      els.sizeNote.hidden = true;
    }
  }
  els.outSize.textContent = '계산 중…';
  scheduleEstimate(seq);
}

function scheduleEstimate(seq) {
  clearTimeout(estimateTimer);
  estimateTimer = setTimeout(() => runEstimate(seq), 30);
}

async function runEstimate(seq) {
  if (!state || seq !== renderSeq) return;
  try {
    const fmt = currentFormat();
    const mime = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    const q = clamp((parseInt(els.quality.value, 10) || 92) / 100, 0.4, 1);
    const blob = await canvasToBlob(els.after, mime, fmt === 'png' ? undefined : q);
    if (!state || seq !== renderSeq) return;
    const ext = fmt === 'webp' && blob.type !== 'image/webp' ? 'png' : fmt;
    els.outSize.textContent = formatBytes(blob.size);
    els.outDims.textContent = `${lastRendered.w}×${lastRendered.h}px · ${ext.toUpperCase()}`;
    updateTargetNote(blob.size);
  } catch (err) {
    if (seq === renderSeq) els.outSize.textContent = '계산 실패';
  }
}

// ------------------------------ 저장 ------------------------------

async function encodeToTarget(canvas, mime, fmt, baseQ, targetBytes) {
  const isPng = fmt === 'png';
  let tw = canvas.width;
  let th = canvas.height;
  let quality = baseQ;
  let blob = await canvasToBlob(canvas, mime, isPng ? undefined : quality);
  if (!targetBytes || blob.size <= targetBytes) {
    return { blob, width: tw, height: th, quality, targetBytes, targetHit: targetBytes ? blob.size <= targetBytes : null, attempted: false };
  }
  let hit = false;
  if (!isPng) {
    let lo = 0.30;
    let hi = Math.max(0.30, baseQ);
    let best = null;
    for (let it = 0; it < 8; it++) {
      const mid = Math.round(((lo + hi) / 2) * 100) / 100;
      const b = await canvasToBlob(canvas, mime, mid);
      await new Promise((r) => setTimeout(r, 0));
      if (b.size <= targetBytes) { best = { blob: b, q: mid }; hi = mid; } else { lo = mid; }
      if (hi - lo < 0.02) break;
    }
    if (best) { blob = best.blob; quality = best.q; hit = true; }
    else { quality = 0.30; blob = await canvasToBlob(canvas, mime, quality); if (blob.size <= targetBytes) hit = true; }
  }
  if (!hit) {
    if (!isPng) { quality = 0.30; blob = await canvasToBlob(canvas, mime, quality); }
    for (let it = 0; it < 9; it++) {
      if (blob.size <= targetBytes) { hit = true; break; }
      const ratio = Math.sqrt(targetBytes / blob.size) * 0.96;
      const scale = Math.max(0.25, Math.min(0.9, ratio));
      const nw = Math.max(64, Math.round(tw * scale));
      const nh = Math.max(64, Math.round(th * scale));
      if (nw === tw && nh === th) break;
      tw = nw; th = nh;
      const c2 = document.createElement('canvas');
      c2.width = tw; c2.height = th;
      const ctx2 = c2.getContext('2d');
      if (fmt === 'jpg') { ctx2.fillStyle = '#ffffff'; ctx2.fillRect(0, 0, tw, th); }
      ctx2.imageSmoothingEnabled = true;
      ctx2.imageSmoothingQuality = 'high';
      ctx2.drawImage(canvas, 0, 0, tw, th);
      blob = await canvasToBlob(c2, mime, isPng ? undefined : quality);
      c2.width = 0; c2.height = 0;
      await new Promise((r) => setTimeout(r, 0));
    }
    if (blob.size <= targetBytes) hit = true;
  }
  return { blob, width: tw, height: th, quality, targetBytes, targetHit: blob.size <= targetBytes, attempted: true };
}

async function downloadResult() {
  if (!state || state.exporting) return;
  state.exporting = true;
  els.run.disabled = true;
  showBusy('이미지를 보정하는 중입니다…', `${state.width}×${state.height}px 원본 · ${PRESETS[currentPreset].label}`);

  try {
    renderNow();
    const t = lastRendered;
    const fmt = currentFormat();
    const mime = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    const q = clamp((parseInt(els.quality.value, 10) || 92) / 100, 0.4, 1);
    const targetBytes = targetBytesFromInput();
    if (targetBytes) updateBusy('목표 용량에 맞추는 중…', 0.45);
    else updateBusy('파일로 저장하는 중…', 0.8);

    const out = await encodeToTarget(els.after, mime, fmt, q, targetBytes);
    const blob = out.blob;
    updateBusy('파일로 저장하는 중…', 0.92);
    const ext = fmt === 'webp' && blob.type !== 'image/webp' ? 'png' : fmt;
    const filename = `${baseName(state.name)}_보정.${ext}`;
    const targetText = out.targetBytes
      ? ` · 목표 ${Math.round(out.targetBytes / 1024)}KB ${out.targetHit ? `맞춤(품질 ${Math.round(out.quality * 100)}%${out.width !== t.w ? ` · ${out.width}×${out.height}px` : ''})` : '미달(가장 가까운 결과)'}`
      : '';
    updateTargetNote(out.targetHit === false ? null : out.blob.size);
    if (out.targetBytes) {
      els.targetNote.textContent = out.targetHit
        ? `목표 ${Math.round(out.targetBytes / 1024)}KB 이하 맞춤 완료 — 결과 ${formatBytes(blob.size)}`
        : `목표에 맞추지 못했습니다 — 현재 ${formatBytes(blob.size)} (${out.width}×${out.height}px). JPG·WebP를 고르거나 배율을 낮춰 보세요.`;
      els.targetNote.classList.add(out.targetHit ? 'target-hit' : 'target-miss');
    }
    const usedDims = `${out.width}×${out.height}px`;

    renderResult(els.result, {
      ok: true,
      title: `화질 보정 완료 · ${PRESETS[t.preset].label}`,
      meta: `${filename} · ${usedDims} · ${ext.toUpperCase()} · EXIF·위치정보 제거${targetText}`,
      preview: [{ name: filename, blob, type: blob.type || mime }],
      previewNote: '저장 전에 확대해 보정 결과를 확인하세요. 목표 용량에 맞춘 결과라면 글자가 흐려지지 않았는지 함께 살펴보세요.',
      actions: [{ label: '다시 다운로드', onClick: () => downloadBlob(blob, filename) }],
    });

    downloadBlob(blob, filename);
    showToast('보정한 이미지를 저장했습니다 — 다운로드를 시작합니다.');
    trackToolUse('image-enhance');
  } catch (err) {
    console.error(err);
    renderResult(els.result, {
      ok: false,
      title: '이미지를 보정하지 못했습니다',
      meta: humanError(err),
    });
    showToast('저장 중 오류가 발생했습니다.');
  } finally {
    if (state) state.exporting = false;
    els.run.disabled = false;
    hideBusy();
  }
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initImageEnhance();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] 이미지 선명화 · 화질 보정 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
