// =========================================================================
// 이미지 용량 줄이기 & 크기 조절
//  - JPG · PNG · WebP로 다시 인코딩하며 품질·최대 크기를 조절합니다.
//  - Canvas 재인코딩으로 EXIF · GPS 위치정보는 기본적으로 제거됩니다.
//    (JPG로 저장할 때 옵션을 끄면 원본 JPEG의 EXIF(APP1)만 그대로 옮겨 붙입니다.)
// 외부 전송 없음 · 라이브러리 없음(순수 Canvas)
// =========================================================================

import {
  formatBytes, baseName, readFileAsBytes, downloadBlob, canvasToBlob, clamp,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult,
  bindDropzone, blockWindowFileDrop, openImageBitmap, fetchSampleFile, friendlyError, trackToolUse,
} from './core.js?v=20261231e';

let els = null;
let state = null;   // { bitmap, name, size, type, bytes, width, height, exporting }
let estimateSeq = 0;
let estimateTimer = null;
let estimate = null; // { blob, width, height, mime, ext, exifKept }

export function initImageCompress() {
  els = {
    drop: document.getElementById('ic-drop'),
    input: document.getElementById('ic-input'),
    workspace: document.getElementById('ic-workspace'),
    fileName: document.getElementById('ic-file-name'),
    fileMeta: document.getElementById('ic-file-meta'),
    change: document.getElementById('ic-change'),
    format: document.getElementById('ic-format'),
    quality: document.getElementById('ic-quality'),
    qualityOut: document.getElementById('ic-quality-out'),
    qualityWrap: document.getElementById('ic-quality-wrap'),
    size: document.getElementById('ic-size'),
    customWrap: document.getElementById('ic-custom-wrap'),
    customW: document.getElementById('ic-custom-w'),
    customH: document.getElementById('ic-custom-h'),
    keepRatio: document.getElementById('ic-keep-ratio'),
    exif: document.getElementById('ic-exif'),
    exifNote: document.getElementById('ic-exif-note'),
    run: document.getElementById('ic-run'),
    origSize: document.getElementById('ic-orig-size'),
    newSize: document.getElementById('ic-new-size'),
    saved: document.getElementById('ic-saved'),
    newDims: document.getElementById('ic-new-dims'),
    previewWrap: document.getElementById('ic-preview-wrap'),
    preview: document.getElementById('ic-preview'),
    result: document.getElementById('ic-result'),
    target: document.getElementById('ic-target'),
    targetClear: document.getElementById('ic-target-clear'),
    targetNote: document.getElementById('ic-target-note'),
    sample: document.getElementById('ic-sample'),
  };

  bindDropzone(els.drop, els.input, (files) => loadImage(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());
  els.run.addEventListener('click', downloadResult);

  els.format.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    els.format.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateFormatUi();
    scheduleEstimate();
  });

  els.quality.addEventListener('input', () => {
    els.qualityOut.textContent = `${els.quality.value}%`;
    scheduleEstimate();
  });

  els.size.addEventListener('change', () => {
    updateSizeUi();
    scheduleEstimate();
  });
  [els.customW, els.customH].forEach((inp) => inp.addEventListener('input', () => scheduleEstimate()));
  els.keepRatio.addEventListener('change', () => scheduleEstimate());
  els.exif.addEventListener('change', () => { updateExifNote(); scheduleEstimate(); });
  if (els.target) {
    els.target.addEventListener('input', () => scheduleEstimate());
    els.target.addEventListener('keydown', (e) => { if (e.key === 'Enter') scheduleEstimate(0); });
  }
  if (els.targetClear) {
    els.targetClear.addEventListener('click', () => { els.target.value = ''; scheduleEstimate(0); els.target.focus(); });
  }
  if (els.sample) {
    els.sample.addEventListener('click', async () => {
      try {
        els.sample.disabled = true;
        const file = await fetchSampleFile('samples/sample-photo.jpg', 'sample-photo.jpg', 'image/jpeg');
        await loadImage(file);
      } catch (err) {
        console.error(err);
        showToast(friendlyError(err, '샘플 파일을 불러오지 못했습니다.'));
      } finally {
        els.sample.disabled = false;
      }
    });
  }

  updateFormatUi();
  updateSizeUi();
  updateExifNote();
  els.qualityOut.textContent = `${els.quality.value}%`;
}

function currentFormat() {
  const v = els.format.querySelector('.seg.active')?.dataset.format;
  return ['jpg', 'png', 'webp'].includes(v) ? v : 'jpg';
}

function updateFormatUi() {
  const fmt = currentFormat();
  if (els.qualityWrap) els.qualityWrap.hidden = fmt === 'png';
  if (els.exif) els.exif.disabled = fmt === 'png';
  updateExifNote();
}

function updateExifNote() {
  if (!els.exifNote) return;
  const fmt = currentFormat();
  if (fmt === 'png') {
    els.exifNote.textContent = 'PNG에는 위치정보 같은 메타데이터를 저장하지 않습니다.';
  } else if (els.exif.checked) {
    els.exifNote.textContent = '저장할 때 EXIF·GPS 위치정보·촬영기기 정보를 모두 지웁니다.';
  } else {
    els.exifNote.textContent = fmt === 'jpg'
      ? '원본 JPEG의 EXIF(촬영 정보·위치)를 결과 파일에 그대로 옮겨 붙입니다.'
      : 'WebP에는 EXIF를 옮기지 못하므로 이 경우에도 제거됩니다.';
  }
}

function updateSizeUi() {
  const custom = els.size.value === 'custom';
  if (els.customWrap) els.customWrap.hidden = !custom;
  if (els.keepRatio) els.keepRatio.disabled = !custom;
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/image|이미지|decode/i.test(msg)) return '이미지를 불러오지 못했습니다. JPG · PNG · WebP 파일인지 확인해 주세요.';
  return friendlyError(err, msg);
}

/** 목표 용량(KB) 입력값 → 바이트. 비었거나 잘못된 값이면 null */
function targetBytesFromInput() {
  if (!els.target) return null;
  const kb = Number(els.target.value);
  if (!Number.isFinite(kb) || kb <= 0) return null;
  return Math.round(Math.min(kb, 51200) * 1024);
}

function teardown() {
  if (state?.bitmap && state.bitmap.close) { try { state.bitmap.close(); } catch (_) { /* ignore */ } }
  state = null;
  estimate = null;
  if (els && els.preview) els.preview.removeAttribute('src');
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

  showBusy('이미지를 불러오는 중입니다…', file.name);
  try {
    const bytes = await readFileAsBytes(file);
    const bitmap = await openImageBitmap(file);
    teardown();

    state = {
      bitmap, name: file.name, size: file.size, type: file.type || '',
      bytes, width: bitmap.width, height: bitmap.height, exporting: false,
    };
    estimate = null;

    // 원본 형식에 맞춰 기본 출력 형식을 맞춰 줍니다.
    const ext = /\.([^.]+)$/.exec(file.name.toLowerCase())?.[1] || '';
    let fmt = 'jpg';
    if (file.type === 'image/png' || ext === 'png') fmt = 'png';
    else if (file.type === 'image/webp' || ext === 'webp') fmt = 'webp';
    els.format.querySelectorAll('.seg').forEach((b) => {
      const on = b.dataset.format === fmt;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateFormatUi();

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${bitmap.width}×${bitmap.height}px · ${formatBytes(file.size)} · ${file.type || '이미지'}`;
    els.origSize.textContent = formatBytes(file.size);
    els.newSize.textContent = '계산 중…';
    els.saved.textContent = '–';
    els.newDims.textContent = `${bitmap.width}×${bitmap.height}px`;
    hideResult(els.result);
    els.preview.removeAttribute('src');

    scheduleEstimate(0);
    showToast(`이미지를 불러왔습니다 (${bitmap.width}×${bitmap.height}). 옵션을 조절해 보세요.`);
  } catch (err) {
    console.warn(err);
    showToast(humanError(err));
  } finally {
    hideBusy();
  }
}

/** 옵션에 따라 목표 픽셀 크기를 계산합니다. */
function computeTargetSize() {
  const w0 = state.width;
  const h0 = state.height;
  const choice = els.size.value;
  if (choice === 'orig') return { w: w0, h: h0 };

  if (choice === 'custom') {
    const cw = parseInt(els.customW.value, 10);
    const ch = parseInt(els.customH.value, 10);
    const keep = els.keepRatio.checked;
    const hasW = Number.isFinite(cw) && cw > 0;
    const hasH = Number.isFinite(ch) && ch > 0;
    if (!hasW && !hasH) return { w: w0, h: h0 };
    if (!keep) {
      return { w: hasW ? Math.min(cw, 12000) : w0, h: hasH ? Math.min(ch, 12000) : h0 };
    }
    if (hasW && hasH) {
      const s = Math.min(cw / w0, ch / h0);
      return { w: Math.max(1, Math.round(w0 * s)), h: Math.max(1, Math.round(h0 * s)) };
    }
    if (hasW) {
      const s = cw / w0;
      return { w: Math.max(1, Math.round(w0 * s)), h: Math.max(1, Math.round(h0 * s)) };
    }
    const s = ch / h0;
    return { w: Math.max(1, Math.round(w0 * s)), h: Math.max(1, Math.round(h0 * s)) };
  }

  const maxEdge = parseInt(choice, 10);
  if (!Number.isFinite(maxEdge) || maxEdge <= 0) return { w: w0, h: h0 };
  const s = Math.min(1, maxEdge / Math.max(w0, h0));
  return { w: Math.max(1, Math.round(w0 * s)), h: Math.max(1, Math.round(h0 * s)) };
}

/** 고품질 축소: 2배 넘게 줄일 때는 절반씩 나눠 그립니다. */
function drawScaled(bitmap, tw, th, fillWhite) {
  let curW = bitmap.width;
  let curH = bitmap.height;
  let cur = document.createElement('canvas');
  cur.width = curW;
  cur.height = curH;
  cur.getContext('2d').drawImage(bitmap, 0, 0);

  while (curW / 2 > tw && curH / 2 > th) {
    const nw = Math.max(tw, Math.round(curW / 2));
    const nh = Math.max(th, Math.round(curH / 2));
    const next = document.createElement('canvas');
    next.width = nw;
    next.height = nh;
    const nctx = next.getContext('2d');
    nctx.imageSmoothingEnabled = true;
    nctx.imageSmoothingQuality = 'high';
    nctx.drawImage(cur, 0, 0, curW, curH, 0, 0, nw, nh);
    cur.width = 0; cur.height = 0;
    cur = next; curW = nw; curH = nh;
  }

  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fillWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
  }
  ctx.drawImage(cur, 0, 0, curW, curH, 0, 0, tw, th);
  cur.width = 0; cur.height = 0;
  return out;
}

/** 원본 JPEG에서 APP1 Exif 세그먼트를 꺼냅니다. */
function extractExifSegment(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let pos = 2;
  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) break;
    const marker = bytes[pos + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI — 헤더 끝
    const len = (bytes[pos + 2] << 8) | bytes[pos + 3];
    if (len < 2) break;
    if (marker === 0xe1) {
      const chunk = bytes.subarray(pos, pos + 2 + len);
      if (chunk.length >= 10 && chunk[4] === 0x45 && chunk[5] === 0x78 && chunk[6] === 0x69 && chunk[7] === 0x66) {
        return chunk;
      }
    }
    pos += 2 + len;
  }
  return null;
}

/** JPEG SOI 바로 뒤에 APP1 세그먼트를 끼워 넣습니다. */
function injectExifSegment(jpegBytes, segment) {
  if (!segment) return jpegBytes;
  if (jpegBytes.length < 2 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return jpegBytes;
  const out = new Uint8Array(2 + segment.length + (jpegBytes.length - 2));
  out.set(jpegBytes.subarray(0, 2), 0);
  out.set(segment, 2);
  out.set(jpegBytes.subarray(2), 2 + segment.length);
  return out;
}

async function buildCompressed() {
  if (!state) return null;
  const fmt = currentFormat();
  const mime = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
  const baseQuality = clamp((parseInt(els.quality.value, 10) || 80) / 100, 0.1, 1);
  const targetBytes = targetBytesFromInput();

  const encodeAt = async (w, h, q) => {
    const canvas = drawScaled(state.bitmap, w, h, fmt === 'jpg');
    const b = await canvasToBlob(canvas, mime, fmt === 'png' ? undefined : q);
    canvas.width = 0;
    canvas.height = 0;
    return b;
  };

  const { w: startW, h: startH } = computeTargetSize();
  let tw = startW;
  let th = startH;
  let quality = baseQuality;
  let blob = await encodeAt(tw, th, quality);
  let targetAttempted = false;

  // 목표 용량이 정해졌고 기본 설정 결과가 목표를 넘으면 → 품질 자동 조절 → 필요하면 크기 축소
  if (targetBytes && blob.size > targetBytes) {
    targetAttempted = true;
    let hit = false;
    if (fmt !== 'png') {
      // 0.10 ~ 기본 품질 사이에서 이진 탐색(8회)으로 목표 이하가 되는 가장 높은 품질을 찾습니다.
      let lo = 0.10;
      let hi = baseQuality;
      let best = null;
      for (let iter = 0; iter < 8; iter++) {
        const mid = Math.round(((lo + hi) / 2) * 100) / 100;
        const b = await encodeAt(tw, th, mid);
        await new Promise((r) => setTimeout(r, 0));
        if (b.size <= targetBytes) {
          best = { blob: b, q: mid };
          hi = mid;
        } else {
          lo = mid;
        }
        if (hi - lo < 0.02) break;
      }
      if (best) {
        blob = best.blob;
        quality = best.q;
        hit = true;
      } else {
        quality = 0.10;
        blob = await encodeAt(tw, th, quality);
        if (blob.size <= targetBytes) hit = true;
      }
    }
    if (!hit) {
      // 크기 줄이기: 현재 용량과 목표의 비율(제곱근)만큼 가로·세로를 줄여 반복합니다.
      if (fmt !== 'png') {
        quality = 0.10;
        blob = await encodeAt(tw, th, quality);
      }
      for (let iter = 0; iter < 9; iter++) {
        if (blob.size <= targetBytes) { hit = true; break; }
        const ratio = Math.sqrt(targetBytes / blob.size) * 0.96;
        const scale = Math.max(0.25, Math.min(0.9, ratio));
        const nw = Math.max(64, Math.round(tw * scale));
        const nh = Math.max(64, Math.round(th * scale));
        if (nw === tw && nh === th) break;
        tw = nw;
        th = nh;
        blob = await encodeAt(tw, th, quality);
        await new Promise((r) => setTimeout(r, 0));
      }
      if (blob.size <= targetBytes) hit = true;
    }
    if (fmt === 'png' && targetBytes && blob.size > targetBytes) hit = false;
  }

  // 브라우저가 WebP 인코딩을 지원하지 않으면 canvas.toBlob이 PNG를 반환합니다.
  let ext = fmt;
  if (fmt === 'webp' && blob.type !== 'image/webp') {
    ext = 'png';
  }

  let exifKept = false;
  const srcIsJpeg = /jpe?g/i.test(state.type || '') || /\.jpe?g$/i.test(state.name);
  if (fmt === 'jpg' && !els.exif.checked && srcIsJpeg) {
    const seg = extractExifSegment(state.bytes);
    if (seg) {
      const raw = new Uint8Array(await blob.arrayBuffer());
      const withExif = injectExifSegment(raw, seg);
      blob = new Blob([withExif], { type: 'image/jpeg' });
      exifKept = true;
    }
  }

  return {
    blob, width: tw, height: th, mime: blob.type || mime, ext: ext === 'jpg' ? 'jpg' : ext,
    exifKept, quality, targetBytes,
    targetHit: targetBytes ? blob.size <= targetBytes : null,
    targetAttempted,
  };
}

function scheduleEstimate(delay = 260) {
  clearTimeout(estimateTimer);
  estimateTimer = setTimeout(runEstimate, delay);
}

async function runEstimate() {
  if (!state) return;
  const seq = ++estimateSeq;
  const myState = state;
  els.newSize.textContent = '계산 중…';
  try {
    const result = await buildCompressed();
    if (seq !== estimateSeq || state !== myState || !result) return;
    estimate = result;
    els.newSize.textContent = formatBytes(result.blob.size);
    els.newDims.textContent = `${result.width}×${result.height}px · ${result.ext.toUpperCase()}`;
    const diff = state.size - result.blob.size;
    const pct = state.size > 0 ? Math.round((diff / state.size) * 100) : 0;
    els.saved.textContent = pct > 0 ? `${pct}% 절감` : pct === 0 ? '변화 없음' : `${Math.abs(pct)}% 증가`;
    els.saved.classList.toggle('up', pct <= 0);
    updateTargetNote(result);

    if (!els.preview.src || els.preview.dataset.seq !== String(seq)) {
      const url = URL.createObjectURL(result.blob);
      const old = els.preview.dataset.url;
      els.preview.src = url;
      els.preview.dataset.url = url;
      els.preview.dataset.seq = String(seq);
      if (old) setTimeout(() => URL.revokeObjectURL(old), 1500);
    }
  } catch (err) {
    if (seq !== estimateSeq) return;
    console.error(err);
    els.newSize.textContent = '계산 실패';
    if (els.targetNote) els.targetNote.textContent = friendlyError(err);
  }
}

function updateTargetNote(result) {
  if (!els.targetNote) return;
  if (!result || !result.targetBytes) {
    els.targetNote.classList.remove('target-hit', 'target-miss');
    els.targetNote.textContent = '비워 두면 품질 슬라이더 값 그대로 저장합니다. 입력하면 목표 용량 이하가 될 때까지 품질을 자동으로 낮추고, 필요하면 크기도 단계적으로 줄입니다.';
    return;
  }
  const kb = Math.round(result.targetBytes / 1024);
  if (result.targetHit) {
    els.targetNote.classList.add('target-hit');
    els.targetNote.classList.remove('target-miss');
    const qText = result.ext === 'png' ? `크기 ${result.width}×${result.height}px` : `품질 ${Math.round(result.quality * 100)}%`;
    els.targetNote.textContent = `목표 ${kb}KB 이하 맞춤 완료 — 결과 ${formatBytes(result.blob.size)} (${qText}로 자동 조절)`;
  } else {
    els.targetNote.classList.add('target-miss');
    els.targetNote.classList.remove('target-hit');
    els.targetNote.textContent = `목표에 맞추지 못했습니다 — 현재 ${formatBytes(result.blob.size)} (${result.width}×${result.height}px). JPG·WebP를 고르거나 최대 크기를 더 줄여 보세요.`;
  }
}

async function downloadResult() {
  if (!state || state.exporting) return;
  state.exporting = true;
  els.run.disabled = true;
  showBusy('이미지를 압축하는 중입니다…', `${state.width}×${state.height}px 원본 처리`);

  try {
    const result = await buildCompressed();   // 목표 용량 입력 직후에도 최신 설정으로 다시 계산합니다.
    if (!result) throw new Error('이미지를 변환하지 못했습니다.');
    estimate = result; updateTargetNote(result);
    updateBusy('파일로 저장하는 중…', 0.9);

    const filename = `${baseName(state.name)}_압축.${result.ext}`;
    const diff = state.size - result.blob.size;
    const pct = state.size > 0 ? Math.round((diff / state.size) * 100) : 0;
    const savedText = pct > 0 ? `${pct}% 절감` : pct === 0 ? '용량 변화 없음' : `용량 ${Math.abs(pct)}% 증가`;
    const exifText = result.exifKept ? '원본 EXIF 유지' : 'EXIF·위치정보 제거';
    const targetText = result.targetBytes
      ? ` · 목표 ${Math.round(result.targetBytes / 1024)}KB ${result.targetHit ? '맞춤' : '미달(가장 가까운 결과)'}`
      : '';

    renderResult(els.result, {
      ok: true,
      title: `압축 완료 · ${formatBytes(state.size)} → ${formatBytes(result.blob.size)} (${savedText})`,
      meta: `${filename} · ${result.width}×${result.height}px · ${result.ext.toUpperCase()} · ${exifText}${targetText}`,
      preview: [{ name: filename, blob: result.blob, type: result.mime }],
      previewNote: '저장 전에 확대해 화질을 확인하세요. 목표 용량에 맞춘 결과라면 글자가 흐려지지 않았는지 함께 살펴보세요.',
      actions: [
        { label: '다시 다운로드', onClick: () => downloadBlob(result.blob, filename) },
      ],
    });

    downloadBlob(result.blob, filename);
    showToast(`압축한 이미지를 저장했습니다 — 다운로드를 시작합니다.`);
    trackToolUse('image-compress');
  } catch (err) {
    console.error(err);
    renderResult(els.result, {
      ok: false,
      title: '이미지를 압축하지 못했습니다',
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
  initImageCompress();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] 이미지 용량 줄이기 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
