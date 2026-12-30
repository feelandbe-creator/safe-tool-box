// =========================================================================
// 이미지 포맷 변환기 — WebP ↔ PNG ↔ JPG
//  - 브라우저의 Canvas API로 여러 이미지를 한 번에 다른 포맷으로 변환합니다.
//  - 품질(WebP·JPG)과 JPG 배경색을 고를 수 있고, 투명 영역은 PNG·WebP에서는 유지됩니다.
//  - Canvas 재인코딩이므로 EXIF·GPS 등 메타데이터는 결과 파일에 남지 않습니다.
// 외부 전송 없음 · 라이브러리 없음(순수 Canvas)
// =========================================================================

import {
  formatBytes, baseName, extOf, sanitizeFilename, downloadBlob, canvasToBlob,
  showToast, showBusy, updateBusy, hideBusy, renderResult, hideResult,
  bindDropzone, blockWindowFileDrop, openImageBitmap, raf,
  fetchSampleFile, friendlyError, throwIfBusyCancelled, downloadZip, trackToolUse,
} from './core.js?v=20261231b';

const FORMATS = {
  webp: { mime: 'image/webp', ext: 'webp', label: 'WebP' },
  png: { mime: 'image/png', ext: 'png', label: 'PNG' },
  jpg: { mime: 'image/jpeg', ext: 'jpg', label: 'JPG' },
};
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif']);
const THUMB_MAX = 112;

let els = null;
let state = null;   // { items: Item[], running: boolean, fmt: 'webp'|'png'|'jpg' }
let itemSeq = 0;

// 20261231b: 일부 WebKit·사파리·구형 브라우저는 canvas.toBlob(canvas, 'image/webp')를 요청해도
//  WebP 대신 PNG를 돌려줍니다. 시작할 때 실제로 WebP 저장이 되는지 확인해 지원하지 않으면
//  기본 출력 형식을 PNG로 자동 전환하고 이유를 안내합니다.
let webpEncodeOk = true;
function detectWebpEncodeSupport() {
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    return c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
  } catch (_) {
    return false;
  }
}

function applyFormatSupportUi() {
  const webpBtn = els.format ? els.format.querySelector('button[data-format="webp"]') : null;
  if (webpBtn) {
    webpBtn.disabled = !webpEncodeOk;
    webpBtn.setAttribute('aria-disabled', webpEncodeOk ? 'false' : 'true');
    webpBtn.title = webpEncodeOk ? '' : '이 브라우저는 WebP 저장을 지원하지 않습니다';
  }
  if (els.formatNote) {
    els.formatNote.hidden = webpEncodeOk;
    els.formatNote.textContent = webpEncodeOk
      ? ''
      : '이 브라우저는 WebP 저장을 지원하지 않아 기본 출력 형식을 PNG로 바꿨습니다. PNG나 JPG로 변환해 주세요.';
  }
}

function initImageConvert() {
  els = {
    drop: document.getElementById('imc-drop'),
    input: document.getElementById('imc-input'),
    workspace: document.getElementById('imc-workspace'),
    fileName: document.getElementById('imc-file-name'),
    fileMeta: document.getElementById('imc-file-meta'),
    change: document.getElementById('imc-change'),
    clear: document.getElementById('imc-clear'),
    format: document.getElementById('imc-format'),
    formatNote: document.getElementById('imc-format-note'),
    quality: document.getElementById('imc-quality'),
    qualityOut: document.getElementById('imc-quality-out'),
    bg: document.getElementById('imc-bg'),
    bgHex: document.getElementById('imc-bg-hex'),
    bgNote: document.getElementById('imc-bg-note'),
    run: document.getElementById('imc-run'),
    result: document.getElementById('imc-result'),
    count: document.getElementById('imc-count'),
    list: document.getElementById('imc-list'),
    sample: document.getElementById('imc-sample'),
  };

  webpEncodeOk = detectWebpEncodeSupport();
  state = { items: [], running: false, fmt: webpEncodeOk ? 'webp' : 'png' };

  bindDropzone(els.drop, els.input, (files) => addFiles(files));
  els.change.addEventListener('click', () => els.input.click());
  els.clear.addEventListener('click', clearAll);
  els.run.addEventListener('click', runConvert);
  if (els.sample) {
    els.sample.addEventListener('click', async () => {
      try {
        els.sample.disabled = true;
        const files = await Promise.all([
          fetchSampleFile('samples/sample-photo.jpg', 'sample-photo.jpg', 'image/jpeg'),
          fetchSampleFile('samples/sample-logo.png', 'sample-logo.png', 'image/png'),
        ]);
        await addFiles(files);
      } catch (err) {
        console.error(err);
        showToast(friendlyError(err, '샘플 파일을 불러오지 못했습니다.'));
      } finally {
        els.sample.disabled = false;
      }
    });
  }

  els.format.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-format]');
    if (!btn || btn.disabled || state.running) return;
    state.fmt = btn.dataset.format;
    updateFormatUi();
  });

  applyFormatSupportUi();

  els.quality.addEventListener('input', () => {
    els.qualityOut.textContent = `${els.quality.value}%`;
  });

  els.bg.addEventListener('input', () => {
    els.bgHex.textContent = els.bg.value.toUpperCase();
  });

  els.list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || state.running) return;
    const li = btn.closest('.imc-item');
    if (!li) return;
    const item = state.items.find((it) => String(it.id) === li.dataset.id);
    if (!item) return;
    if (btn.dataset.act === 'remove') removeItem(item);
    else if (btn.dataset.act === 'again' && item.resultBlob) {
      downloadBlob(item.resultBlob, item.resultName);
      showToast(`${item.resultName} 다시 다운로드합니다.`);
    }
  });

  updateFormatUi();
  refreshView();
}

function extLabel(item) {
  const e = item.ext === 'jpeg' ? 'jpg' : item.ext;
  return e ? e.toUpperCase() : 'IMG';
}

async function addFiles(fileList) {
  if (state.running) {
    showToast('변환이 끝난 뒤에 이미지를 추가해 주세요.');
    return;
  }
  const files = Array.from(fileList || []).filter((f) => (
    (f.type && f.type.startsWith('image/')) || IMAGE_EXTS.has(extOf(f.name))
  ));
  if (!files.length) {
    showToast('JPG · PNG · WebP · GIF · BMP 이미지 파일을 골라 주세요.');
    return;
  }

  let added = 0;
  for (const file of files) {
    try {
      const bitmap = await openImageBitmap(file);
      if (!bitmap.width || !bitmap.height) {
        showToast(`이미지를 읽을 수 없습니다: ${file.name}`);
        continue;
      }
      const item = {
        id: ++itemSeq,
        file,
        name: file.name,
        base: sanitizeFilename(baseName(file.name)) || 'image',
        ext: extOf(file.name),
        size: file.size,
        width: bitmap.width,
        height: bitmap.height,
        bitmap,
        resultBlob: null,
        resultName: '',
        status: 'idle',
        el: null, metaEl: null, stateEl: null, againBtn: null, canvas: null,
      };
      state.items.push(item);
      buildItemElement(item);
      added++;
    } catch (err) {
      console.warn(err);
      showToast(`이미지를 읽을 수 없습니다: ${file.name}`);
    }
  }

  if (added) {
    els.drop.hidden = true;
    els.workspace.hidden = false;
    hideResult(els.result);
    refreshView();
    showToast(`${added}장의 이미지를 불러왔습니다. 변환할 포맷을 고르고 ‘일괄 변환 · 다운로드’를 누르세요.`);
  }
}

function buildItemElement(item) {
  const li = document.createElement('li');
  li.className = 'imc-item';
  li.dataset.id = String(item.id);

  const canvas = document.createElement('canvas');
  canvas.className = 'imc-thumb';
  canvas.setAttribute('aria-hidden', 'true');
  const scale = Math.min(THUMB_MAX / item.width, THUMB_MAX / item.height, 1);
  canvas.width = Math.max(1, Math.round(item.width * scale));
  canvas.height = Math.max(1, Math.round(item.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(item.bitmap, 0, 0, canvas.width, canvas.height);

  const info = document.createElement('div');
  info.className = 'imc-info';
  const nameEl = document.createElement('strong');
  nameEl.className = 'imc-name';
  nameEl.textContent = item.name;
  nameEl.title = item.name;
  const metaEl = document.createElement('span');
  metaEl.className = 'imc-meta';
  info.append(nameEl, metaEl);

  const stateEl = document.createElement('span');
  stateEl.className = 'imc-state';
  stateEl.textContent = '대기';

  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'btn ghost small';
  again.dataset.act = 'again';
  again.textContent = '받기';
  again.hidden = true;
  again.setAttribute('aria-label', `${item.name} 다시 다운로드`);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'icon-btn danger';
  del.dataset.act = 'remove';
  del.textContent = '✕';
  del.title = '목록에서 빼기';
  del.setAttribute('aria-label', `${item.name} 목록에서 빼기`);

  li.append(canvas, info, stateEl, again, del);
  els.list.appendChild(li);

  item.el = li;
  item.metaEl = metaEl;
  item.stateEl = stateEl;
  item.againBtn = again;
  item.canvas = canvas;
  renderItemMeta(item);
}

function targetExt() {
  return FORMATS[state.fmt].ext;
}

function renderItemMeta(item) {
  const fmt = FORMATS[state.fmt];
  if (item.status === 'error' && item.errorMessage) {
    item.metaEl.textContent = `${extLabel(item)} · ${item.width}×${item.height} · ${item.errorMessage}`;
    return;
  }
  let meta = `${extLabel(item)} · ${item.width}×${item.height} · ${formatBytes(item.size)}`;
  if (item.resultBlob) {
    const before = item.size;
    const after = item.resultBlob.size;
    const pct = before > 0 ? Math.round((1 - after / before) * 100) : 0;
    const diff = pct >= 0 ? `${pct}% 절감` : `${-pct}% 증가`;
    meta += ` → ${fmt.label} ${formatBytes(after)} (${diff})`;
  } else {
    meta += ` → ${fmt.label}로 변환`;
  }
  item.metaEl.textContent = meta;
}

function refreshView() {
  const n = state.items.length;
  if (!n) {
    els.workspace.hidden = true;
    els.drop.hidden = false;
    return;
  }
  const total = state.items.reduce((s, it) => s + it.size, 0);
  els.fileName.textContent = n === 1 ? state.items[0].name : `${n}장 선택됨`;
  els.fileMeta.textContent = `${n}장 · 총 ${formatBytes(total)} · ${FORMATS[state.fmt].label}로 변환합니다`;
  els.count.textContent = `${n}장`;
  els.run.disabled = state.running;
  els.change.disabled = state.running;
  els.clear.disabled = state.running;
  state.items.forEach(renderItemMeta);
}

function updateFormatUi() {
  if (!webpEncodeOk && state.fmt === 'webp') state.fmt = 'png';
  els.format.querySelectorAll('button[data-format]').forEach((b) => {
    const on = b.dataset.format === state.fmt;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const fmt = state.fmt;
  const qualityApplicable = fmt !== 'png';
  els.quality.disabled = !qualityApplicable || state.running;
  els.qualityOut.textContent = qualityApplicable ? `${els.quality.value}%` : '무손실';
  els.bg.disabled = fmt !== 'jpg' || state.running;
  els.bg.setAttribute('aria-disabled', fmt !== 'jpg' ? 'true' : 'false');
  els.bgNote.textContent = fmt === 'jpg'
    ? 'JPG는 투명 배경을 지원하지 않아, 투명한 부분을 이 배경색으로 채웁니다.'
    : fmt === 'png'
      ? 'PNG는 무손실이라 품질 설정이 적용되지 않으며, 투명 배경을 그대로 유지합니다.'
      : 'WebP는 품질 설정이 적용되고, 투명 배경을 그대로 유지합니다. (배경색은 JPG 변환 시에만 사용)';
  if (state) refreshView();
}

function removeItem(item) {
  state.items = state.items.filter((it) => it !== item);
  item.el.remove();
  if (item.canvas) { item.canvas.width = 0; item.canvas.height = 0; }
  hideResult(els.result);
  refreshView();
  showToast(`${item.name}을(를) 목록에서 뺐습니다.`);
}

function clearAll() {
  if (!state.items.length || state.running) return;
  for (const it of state.items) if (it.canvas) { it.canvas.width = 0; it.canvas.height = 0; }
  state.items = [];
  els.list.innerHTML = '';
  hideResult(els.result);
  refreshView();
  showToast('목록을 비웠습니다.');
}

function uniqueName(item, ext) {
  const base = item.base || 'image';
  const same = item.ext === ext || (item.ext === 'jpeg' && ext === 'jpg');
  let name = same ? `${base}_변환.${ext}` : `${base}.${ext}`;
  const taken = new Set(state.items.filter((it) => it !== item).map((it) => it.resultName).filter(Boolean));
  if (taken.has(name)) {
    let i = 2;
    while (taken.has(`${base}_${i}.${ext}`)) i++;
    name = `${base}_${i}.${ext}`;
  }
  return name;
}

async function convertItem(item, fmtKey) {
  const fmt = FORMATS[fmtKey];
  const canvas = document.createElement('canvas');
  canvas.width = item.width;
  canvas.height = item.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fmtKey === 'jpg') {
    ctx.fillStyle = /^#[0-9a-fA-F]{6}$/.test(els.bg.value) ? els.bg.value : '#ffffff';
    ctx.fillRect(0, 0, item.width, item.height);
  }
  ctx.drawImage(item.bitmap, 0, 0);
  const quality = fmtKey === 'png' ? undefined : Math.max(0.1, Math.min(1, (parseInt(els.quality.value, 10) || 85) / 100));
  const blob = await canvasToBlob(canvas, fmt.mime, quality);
  canvas.width = 0;
  canvas.height = 0;
  if (blob.type && blob.type !== fmt.mime) {
    const err = new Error(`이 브라우저에서는 ${fmt.label} 형식으로 저장할 수 없습니다. 출력 형식을 PNG 또는 JPG로 바꿔 다시 시도해 주세요.`);
    err.code = 'FORMAT_UNSUPPORTED';
    throw err;
  }
  return blob;
}

async function redownloadAll(items) {
  for (const it of items) {
    downloadBlob(it.resultBlob, it.resultName);
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function runConvert() {
  if (state.running || !state.items.length) return;

  state.running = true;
  updateFormatUi();
  const fmtKey = state.fmt;
  const fmt = FORMATS[fmtKey];
  const items = state.items.slice();
  showBusy(`이미지를 ${fmt.label}로 변환하는 중입니다…`, `0 / ${items.length}장`, { onCancel: () => {} });

  try {
    let totalBefore = 0;
    let totalAfter = 0;
    for (let i = 0; i < items.length; i++) {
      throwIfBusyCancelled();
      const item = items[i];
      updateBusy(`${i + 1} / ${items.length}장 · ${item.name}`, i / items.length);
      try {
        const blob = await convertItem(item, fmtKey);
        item.resultBlob = blob;
        item.resultName = uniqueName(item, fmt.ext);
        item.status = 'done';
        item.errorMessage = '';
        item.stateEl.textContent = '변환 완료';
        item.stateEl.classList.remove('error');
        item.stateEl.classList.add('done');
        item.againBtn.hidden = false;
        totalBefore += item.size;
        totalAfter += blob.size;
        renderItemMeta(item);
        await new Promise((r) => setTimeout(r, 140));   // 연속 다운로드 간격
        throwIfBusyCancelled();
        downloadBlob(blob, item.resultName);
      } catch (err) {
        if (err?.name === 'AbortError' || err?.cancelled) throw err;
        console.error(err);
        item.status = 'error';
        item.errorCode = err?.code || '';
        item.errorMessage = err?.message || '변환하지 못했습니다.';
        item.stateEl.textContent = '변환 실패';
        item.stateEl.classList.add('error');
        renderItemMeta(item);
      }
      await raf();
    }
    throwIfBusyCancelled();
    updateBusy('', 1);

    const done = items.filter((it) => it.status === 'done');
    if (!done.length) {
      const failed = items.filter((it) => it.status === 'error');
      const allFormatUnsupported = failed.length > 0 && failed.every((it) => it.errorCode === 'FORMAT_UNSUPPORTED');
      if (allFormatUnsupported) {
        renderResult(els.result, {
          ok: false,
          title: `이 브라우저에서는 ${fmt.label} 형식으로 저장할 수 없습니다`,
          meta: '출력 형식을 PNG 또는 JPG로 바꾼 뒤 다시 시도해 주세요. (이 브라우저는 WebP 저장을 지원하지 않습니다)',
        });
        showToast(`변환하지 못했습니다 — 출력 형식을 PNG 또는 JPG로 바꿔 보세요.`, 2600);
      } else {
        renderResult(els.result, { ok: false, title: '이미지를 변환하지 못했습니다', meta: '파일 형식과 크기를 확인해 주세요.' });
        showToast('변환에 성공한 이미지가 없습니다.');
      }
      return;
    }

    const pct = totalBefore > 0 ? Math.round((1 - totalAfter / totalBefore) * 100) : 0;
    const sizeText = pct >= 0
      ? `${formatBytes(totalBefore)} → ${formatBytes(totalAfter)} (${pct}% 절감)`
      : `${formatBytes(totalBefore)} → ${formatBytes(totalAfter)} (${-pct}% 증가)`;

    const zipName = `변환결과_${fmt.label}.zip`;
    const actions = [];
    if (done.length > 1) {
      actions.push({
        label: '📦 ZIP 한 번에 받기', primary: true,
        onClick: async () => {
          try {
            await downloadZip(done.map((it) => ({ name: it.resultName, blob: it.resultBlob })), zipName);
            showToast(`결과 ${done.length}장을 ZIP 하나로 저장했습니다.`);
          } catch (e2) {
            console.error(e2);
            showToast(friendlyError(e2, 'ZIP 파일을 만들지 못했습니다.'));
          }
        },
      });
    }
    actions.push({ label: '모두 다시 다운로드', onClick: () => redownloadAll(done) });

    renderResult(els.result, {
      ok: true,
      title: `이미지 변환 완료 · ${done.length}장 → ${fmt.label}`,
      meta: `${sizeText} · ${done.map((it) => it.resultName).join(', ')}`,
      preview: done.map((it) => ({ name: it.resultName, blob: it.resultBlob, type: it.resultBlob.type })),
      previewNote: '저장 전에 확대해 변환 결과를 확인하세요. 여러 장은 ‘ZIP 한 번에 받기’로 한 번에 저장할 수 있습니다.',
      zipName,
      actions,
    });
    // 20261231b: 완료 결과 카드를 화면 가운데로 가져와, 화면 하단 안내바(토스트)가 결과·버튼을 가리지 않게 합니다.
    try { els.result.scrollIntoView({ block: 'center' }); } catch (_) { /* scrollIntoView 미지원 환경 무시 */ }
    showToast(`${done.length}장을 ${fmt.label}로 변환했습니다 — 다운로드 시작`, 1800);
    trackToolUse('image-convert');
  } catch (err) {
    if (err?.name === 'AbortError' || err?.cancelled) {
      hideResult(els.result);
      showToast('변환을 취소했습니다.');
      return;
    }
    console.error(err);
    renderResult(els.result, { ok: false, title: '이미지를 변환하지 못했습니다', meta: humanError(err) });
    showToast('변환 중 오류가 발생했습니다. 다른 출력 형식(PNG·JPG)을 골라 다시 시도해 주세요.');
  } finally {
    state.running = false;
    updateFormatUi();
    hideBusy();
  }
}

// ----------------------------- 페이지 진입점 -----------------------------
function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  if (/저장할 수 없습니다|PNG 또는 JPG/.test(msg)) return msg;
  if (/image|이미지|decode/i.test(msg)) return '이미지를 불러오지 못했습니다. JPG · PNG · WebP · GIF · BMP 파일인지 확인해 주세요.';
  if (/memory|메모리/i.test(msg)) return '이미지가 너무 커서 처리하지 못했습니다. 더 작은 이미지로 나눠 변환해 주세요.';
  return friendlyError(err, msg || '알 수 없는 오류가 발생했습니다.');
}

function boot() {
  blockWindowFileDrop();
  initImageConvert();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] 이미지 포맷 변환기 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
