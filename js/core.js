// =========================================================================
// WorkOnDevice — 공통 코어
// PDF.js 로컬 로딩(지연) · 다운로드 · 토스트 · 처리 중 오버레이 · 드롭존 헬퍼
// 외부 URL을 전혀 사용하지 않습니다. 모든 라이브러리는 ../lib/ 안의 로컬 파일입니다.
// =========================================================================

// 20261231b: 이 모듈의 버전을 노출합니다. 각 HTML <head>의 인라인 점검 스크립트가
// 페이지(HTML)의 버전과 비교해, 예전 서비스 워커 캐시가 돌려준 낡은 JS(같은 이름의 구버전 파일)를
// 감지하면 캐시·서비스 워커를 정리하고 한 번 새로고침합니다.
window.__WOD_JS_VERSION = '20261231b';

const LIB_BASE = new URL('../lib/', import.meta.url).href;

// PDF.js(약 464KB)는 PDF 도구 5종에서만 필요하므로, 비PDF 페이지(csv·hwpx·이미지·텍스트·QR)에서는
// 내려받지 않도록 openPdf()가 처음 호출될 때 동적 import로 불러옵니다. (오프라인에서도 SW 캐시에서 그대로 로드)
let pdfjsLibPromise = null;
function loadPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import('../lib/pdf.min.js').then((mod) => {
      // PDF.js 워커도 로컬 파일을 사용합니다. (GitHub Pages 하위 경로 · 로컬 서버 모두 동일)
      mod.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', LIB_BASE).href;
      return mod;
    }).catch((err) => {
      pdfjsLibPromise = null;
      throw err;
    });
  }
  return pdfjsLibPromise;
}

/** PDF.js 문서를 엽니다. 데이터는 복사해서 넘겨 원본 바이트가 detach되지 않게 합니다. */
export async function openPdf(bytes) {
  const pdfjsLib = await loadPdfJs();
  const data = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes);
  const task = pdfjsLib.getDocument({
    data,
    cMapUrl: new URL('cmaps/', LIB_BASE).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', LIB_BASE).href,
    wasmUrl: new URL('wasm/', LIB_BASE).href,
    iccUrl: new URL('iccs/', LIB_BASE).href,
    isEvalSupported: false,
    useSystemFonts: true,
  });
  try {
    return await task.promise;
  } catch (err) {
    if (err && (err.name === 'PasswordException' || /password/i.test(String(err.message)))) {
      const e = new Error('비밀번호로 잠긴 PDF입니다. 암호가 설정된 문서는 이 도구에서 열 수 없습니다.');
      e.cause = err;
      throw e;
    }
    throw err;
  }
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function baseName(name) {
  return String(name || '').replace(/\.[^./\\]+$/, '');
}

export function extOf(name) {
  const m = /\.([^.]+)$/.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
}

export function sanitizeFilename(name) {
  return String(name || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pad2(n) { return String(n).padStart(2, '0'); }

export function todayStamp(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function monthStamp(d = new Date()) {
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}`;
}

export async function readFileAsBytes(file) {
  return new Uint8Array(await file.arrayBuffer());
}

/** Blob을 임시 링크로 다운로드합니다. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return url;
}

export function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('이미지를 변환하지 못했습니다.'));
    }, type, quality);
  });
}

export function raf() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

// ----------------------------- 가상 샘플 · ZIP(무압축 STORE) -----------------------------

/** 사이트에 포함된 가상 샘플 파일을 fetch로 읽어 File로 돌려줍니다. (오프라인에서는 SW 캐시에서 로드) */
export async function fetchSampleFile(path, filename, type) {
  const res = await fetch(path);
  if (!res.ok) throw new Error('샘플 파일을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  const blob = await res.blob();
  return new File([blob], filename, { type: type || blob.type || 'application/octet-stream' });
}

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * 여러 결과를 하나의 ZIP 파일(무압축 STORE)로 묶습니다.
 *  - 외부 라이브러리 없이 자체 구현한 표준 ZIP(PKZIP) 구조이며, 파일 이름은 UTF-8 플래그(0x0800)를 씁니다.
 *  - 결과물이 이미 압축된 PDF·JPG·PNG·WebP이므로 압축 없이(STORE) 빠르게 묶습니다.
 * @param {{name:string, blob?:Blob, data?:Uint8Array}[]} entries
 * @returns {Promise<Blob>}
 */
export async function buildZipBlob(entries) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  for (const e of entries) {
    const data = e.data instanceof Uint8Array ? e.data : new Uint8Array(await e.blob.arrayBuffer());
    const nameBytes = enc.encode(e.name);
    const crc = crc32(data);
    const lh = new Uint8Array(30 + nameBytes.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, dosTime, true);
    dv.setUint16(12, dosDate, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, data.length, true);
    dv.setUint32(22, data.length, true);
    dv.setUint16(26, nameBytes.length, true);
    dv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);
    chunks.push(lh, data);
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    central.push(ch);
    offset += lh.length + data.length;
  }
  const centralSize = central.reduce((a, c) => a + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  return new Blob([...chunks, ...central, eocd], { type: 'application/zip' });
}

/** 결과 여러 개를 ZIP 하나로 묶어 다운로드합니다. */
export async function downloadZip(entries, zipName) {
  const blob = await buildZipBlob(entries);
  downloadBlob(blob, zipName || 'workondevice_결과.zip');
  return blob;
}

/** 자주 나오는 오류(메모리 부족 · 저장 공간 · 손상된 이미지 · 취소)를 사람이 읽기 쉬운 문장으로 바꿉니다. */
export function friendlyError(err, fallback = '알 수 없는 오류가 발생했습니다.') {
  const name = String(err?.name || '');
  const msg = String(err?.message || err || '');
  if (name === 'AbortError' || err?.cancelled) return '사용자가 작업을 취소했습니다.';
  if (name === 'QuotaExceededError' || /quota/i.test(msg)) {
    return '브라우저 저장 공간이 부족해 파일을 만들지 못했습니다. 다운로드 폴더의 여유 공간을 확인해 주세요.';
  }
  if (name === 'RangeError' || /allocation failed|out of memory|Array buffer allocation|Invalid typed array length|Invalid array length/i.test(msg)) {
    return '파일이 너무 커서 이 기기의 메모리로 처리하지 못했습니다. 파일을 나누거나 크기를 줄여 다시 시도해 주세요.';
  }
  if (/could not be decoded|InvalidStateError|The source image/i.test(msg)) {
    return '이미지를 읽지 못했습니다. 손상되지 않은 JPG·PNG·WebP 파일인지 확인해 주세요.';
  }
  return msg || fallback;
}

/** 이미지 파일을 ImageBitmap으로 엽니다. (JPG · PNG · WebP · GIF 첫 프레임 · BMP) */
export async function openImageBitmap(file) {
  try {
    return await createImageBitmap(file);
  } catch (_) {
    // 일부 브라우저는 파일 형식을 못 알아볼 수 있어 다시 시도합니다.
    const blob = file instanceof Blob ? file : new Blob([file]);
    return await createImageBitmap(blob);
  }
}

// ----------------------------- 도구별 익명 실행 횟수 카운터 -----------------------------
// 20261231b: 도구의 실행·변환·저장이 실제로 끝났을 때 도구 식별자 하나만 workondevice.com/api/count로 보냅니다.
//  · 보내는 값: { "tool": "<tool-id>" } — 파일 내용·입력 텍스트·파일 이름·쿠키·개인정보는 보내지 않습니다.
//    (서버는 어떤 값도 저장하지 않고 도구별 합산 횟수만 1 늘립니다. privacy.html 5항 참고)
//  · 운영 도메인 https://workondevice.com 에서만 전송합니다. localhost · 127.0.0.1 · file: · 미리보기 등에서는 전혀 보내지 않습니다.
//  · 광고 차단기·네트워크 오류로 실패해도 도구 동작에는 영향을 주지 않도록 조용히 무시합니다.
const TOOL_COUNT_IDS = new Set([
  'pdf-merge', 'pdf-split', 'pdf-pageedit', 'pdf-watermark', 'pdf-mask',
  'image-convert', 'image-compress', 'image-enhance', 'image-mask',
  'hwpx-markdown', 'hwp-docx', 'csv-fix', 'text-clean', 'text-diff', 'qr-generator',
]);

export function trackToolUse(toolId) {
  try {
    if (typeof window === 'undefined' || typeof location === 'undefined') return;
    if (location.hostname !== 'workondevice.com' || location.protocol !== 'https:') return;
    if (!TOOL_COUNT_IDS.has(toolId)) return;
    const body = JSON.stringify({ tool: toolId });
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon('/api/count', blob)) return;
      }
    } catch (_) { /* sendBeacon을 못 쓰면 아래 fetch로 대체합니다. */ }
    if (typeof fetch === 'function') {
      fetch('/api/count', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => { /* 통계 전송 실패는 무시합니다. */ });
    }
  } catch (_) { /* 통계 실패가 도구 동작에 영향을 주지 않도록 조용히 무시합니다. */ }
}

// ----------------------------- 토스트 · 처리 중 오버레이 -----------------------------

let toastTimer = null;

export function showToast(message, ms = 2400) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

let busyCancelHandler = null;
let busyCancelled = false;

export function showBusy(title, detail = '', options = {}) {
  const overlay = document.getElementById('busy');
  if (!overlay) return;
  const t = document.getElementById('busy-title');
  const d = document.getElementById('busy-detail');
  const bar = document.getElementById('busy-bar');
  if (t) t.textContent = title;
  if (d) d.textContent = detail;
  if (bar) bar.style.width = '0%';
  busyCancelled = false;
  busyCancelHandler = typeof options.onCancel === 'function' ? options.onCancel : null;
  const cancelBtn = document.getElementById('busy-cancel');
  if (cancelBtn) {
    cancelBtn.hidden = !busyCancelHandler;
    cancelBtn.disabled = false;
    cancelBtn.textContent = '취소';
    cancelBtn.onclick = () => {
      if (!busyCancelHandler || busyCancelled) return;
      busyCancelled = true;
      cancelBtn.disabled = true;
      cancelBtn.textContent = '취소 중…';
      const dd = document.getElementById('busy-detail');
      if (dd) dd.textContent = '작업을 취소하는 중…';
      try { busyCancelHandler(); } catch (_) { /* ignore */ }
    };
  }
  overlay.hidden = false;
}

/** 처리 도중 취소 버튼을 누르면 실행할 함수를 지정합니다. (showBusy 옵션 없이도 설정 가능) */
export function setBusyCancel(onCancel) {
  busyCancelHandler = typeof onCancel === 'function' ? onCancel : null;
  const cancelBtn = document.getElementById('busy-cancel');
  if (cancelBtn) cancelBtn.hidden = !busyCancelHandler;
}

export function isBusyCancelled() { return busyCancelled; }

/** 취소되었으면 AbortError를 던져 처리 루프를 빠져나갑니다. */
export function throwIfBusyCancelled() {
  if (!busyCancelled) return;
  const err = new Error('사용자가 작업을 취소했습니다.');
  err.name = 'AbortError';
  err.cancelled = true;
  throw err;
}

export function updateBusy(detail, fraction) {
  if (busyCancelled) return;
  const d = document.getElementById('busy-detail');
  const bar = document.getElementById('busy-bar');
  if (d && detail != null) d.textContent = detail;
  if (bar && typeof fraction === 'number') {
    const pct = Math.round(clamp(fraction, 0, 1) * 100);
    bar.style.width = `${pct}%`;
  }
}

export function hideBusy() {
  const overlay = document.getElementById('busy');
  if (overlay) overlay.hidden = true;
  busyCancelHandler = null;
}

// ----------------------------- 결과 카드 · 드롭존 -----------------------------

/**
 * 결과 카드를 그립니다.
 * @param {HTMLElement} host
 * @param {{ok:boolean, title:string, meta?:string, note?:string, actions?:{label:string, onClick:Function, primary?:boolean}[], noteHtml?:string}} info
 */
export function renderResult(host, info) {
  host.hidden = false;
  host.classList.toggle('error', !info.ok);
  host.innerHTML = '';

  const icon = document.createElement('div');
  icon.className = 'result-icon';
  icon.textContent = info.ok ? '✓' : '!';

  const body = document.createElement('div');
  body.className = 'result-body';
  const title = document.createElement('div');
  title.className = 'result-title';
  title.textContent = info.title;
  body.appendChild(title);
  if (info.meta || info.note) {
    const meta = document.createElement('div');
    meta.className = 'result-meta';
    meta.textContent = [info.meta, info.note].filter(Boolean).join(' · ');
    body.appendChild(meta);
  }

  const actions = document.createElement('div');
  actions.className = 'result-actions';
  const hasSave = (info.actions || []).some((a) => a && a.save);
  // 저장 전 확대 확인(미리보기 모달) — 결과 카드의 첫 번째 동작으로 제공합니다.
  if (info.preview && info.preview.length && info.ok !== false) {
    const pv = document.createElement('button');
    pv.type = 'button';
    pv.className = `btn small ${hasSave ? 'ghost' : 'primary'}`;
    pv.id = info.previewId || '';
    if (!pv.id) pv.removeAttribute('id');
    pv.textContent = info.previewLabel || '🔍 크게 확인';
    pv.addEventListener('click', () => {
      openPreviewModal({
        title: info.title || '결과 미리보기',
        items: info.preview,
        note: info.previewNote || '',
        zipName: info.zipName || '',
      });
    });
    actions.appendChild(pv);
  }
  for (const act of info.actions || []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn small ${act.primary ? 'primary' : 'ghost'}`;
    // 20261231b: 결과 카드의 명시적 저장 버튼 — 자동 다운로드 대신 이 버튼을 눌렀을 때만 파일을 저장합니다.
    if (act.save) { b.dataset.save = '1'; b.classList.add('result-save'); }
    b.textContent = act.label;
    b.addEventListener('click', act.onClick);
    actions.appendChild(b);
  }

  host.appendChild(icon);
  host.appendChild(body);
  if ((info.actions || []).length) host.appendChild(actions);
}

export function hideResult(host) {
  host.hidden = true;
  host.innerHTML = '';
}

/** 클릭 · 키보드 · 드래그 앤 드롭을 모두 처리하는 드롭존 바인딩
 *  options.single = true 이면 한 번에 여러 파일을 골랐을 때 첫 번째 파일만 쓰도록 안내합니다. */
export function bindDropzone(zone, input, onFiles, options = {}) {
  const deliver = (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    if (options.single && list.length > 1) {
      showToast(`한 번에 한 파일씩 처리합니다. 첫 번째 파일(${list[0].name})만 불러옵니다.`);
      onFiles(list.slice(0, 1));
      return;
    }
    onFiles(list);
  };
  zone.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    input.click();
  });
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
  ['dragenter', 'dragover'].forEach((evt) => {
    zone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      zone.classList.add('dragover');
    });
  });
  ['dragleave', 'dragend'].forEach((evt) => {
    zone.addEventListener(evt, (e) => {
      if (!zone.contains(e.relatedTarget)) zone.classList.remove('dragover');
    });
  });
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    zone.classList.remove('dragover');
    deliver(e.dataTransfer?.files);
  });
  input.addEventListener('change', () => {
    const files = Array.from(input.files || []);
    input.value = '';
    deliver(files);
  });
}

/** 페이지 어디든 파일을 떨어뜨렸을 때 브라우저가 그 파일을 열어버리지 않도록 막습니다. */
export function blockWindowFileDrop() {
  ['dragover', 'drop'].forEach((evt) => {
    window.addEventListener(evt, (e) => {
      if (e.target && e.target.closest && e.target.closest('.dropzone')) return;
      e.preventDefault();
    });
  });
}

/**
 * 손가락(터치)·펜 포인터로 목록·카드 순서 바꾸기.
 * HTML5 drag & drop(dragstart/dragover/drop)은 터치에서 동작하지 않으므로,
 * 손잡이(.drag-handle)를 Pointer Events로 잡아 끌면 항목이 실시간으로 재배치됩니다.
 * 마우스(pointerType === 'mouse')는 기존 HTML5 드래그를 그대로 사용합니다.
 */
export function bindPointerReorder(container, { itemSelector, handleSelector, getId, onDrop, canStart, layout = 'list' }) {
  let drag = null;

  const orderIds = () => Array.from(container.querySelectorAll(itemSelector)).map(getId);

  const finish = (e, cancelled) => {
    if (!drag || (e && e.pointerId !== drag.pointerId)) return;
    const d = drag;
    drag = null;
    document.body.classList.remove('wod-reordering');
    d.el.classList.remove('dragging');
    try { d.handle.releasePointerCapture(d.pointerId); } catch (_) { /* ignore */ }
    if (cancelled) {
      // 원래 순서로 되돌립니다.
      const byId = new Map(Array.from(container.querySelectorAll(itemSelector)).map((el) => [getId(el), el]));
      d.startOrder.forEach((id) => { const el = byId.get(id); if (el) container.appendChild(el); });
    }
    const order = orderIds();
    const changed = !cancelled
      && order.length === d.startOrder.length
      && order.some((id, i) => id !== d.startOrder[i]);
    if (onDrop) onDrop(order, changed, d.id);
  };

  container.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return; // 데스크톱은 기존 HTML5 드래그 사용
    if (e.button !== undefined && e.button !== 0) return;
    if (drag) return;
    const handle = e.target && e.target.closest ? e.target.closest(handleSelector) : null;
    if (!handle || !container.contains(handle)) return;
    const item = handle.closest(itemSelector);
    if (!item || !container.contains(item)) return;
    if (canStart && !canStart(item)) return;
    e.preventDefault();
    drag = { pointerId: e.pointerId, handle, el: item, id: getId(item), startOrder: orderIds() };
    item.classList.add('dragging');
    document.body.classList.add('wod-reordering');
    try { handle.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  });

  container.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    // 화면 가장자리에서 자동 스크롤
    const edge = 64;
    if (e.clientY < edge) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - edge) window.scrollBy(0, 14);

    const under = document.elementFromPoint(e.clientX, e.clientY);
    const target = under && under.closest ? under.closest(itemSelector) : null;
    if (!target || target === drag.el || !container.contains(target)) return;
    const r = target.getBoundingClientRect();
    const midY = r.top + r.height / 2;
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - midY;
    const before = layout === 'grid'
      ? (Math.abs(dy) >= Math.abs(dx) ? dy < 0 : dx < 0)
      : dy < 0;
    if (before) {
      if (drag.el.nextElementSibling !== target) container.insertBefore(drag.el, target);
    } else if (target.nextElementSibling !== drag.el) {
      container.insertBefore(drag.el, target.nextElementSibling);
    }
  });

  container.addEventListener('pointerup', (e) => finish(e, false));
  container.addEventListener('pointercancel', (e) => finish(e, true));
}

// ----------------------------- 저장 전 확대 미리보기 모달 -----------------------------
// 모든 도구가 공통으로 쓰는 결과 확대 확인 뷰어입니다. (이미지는 <img>, PDF는 PDF.js 캔버스)
// 결과 카드의 '🔍 크게 확인' 버튼이나 도구에서 openPreviewModal()을 호출해 엽니다.

let previewEls = null;
let previewState = null;

function ensurePreviewModal() {
  if (previewEls) return previewEls;
  const root = document.createElement('div');
  root.className = 'wd-preview';
  root.id = 'wd-preview';
  root.hidden = true;
  root.innerHTML = `
    <div class="wd-preview-backdrop" data-wd-preview-close></div>
    <div class="wd-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="wd-preview-title">
      <div class="wd-preview-head">
        <strong id="wd-preview-title">결과 미리보기</strong>
        <span class="badge-subtle" id="wd-preview-count" hidden></span>
        <span class="tool-spacer"></span>
        <button type="button" class="icon-btn" id="wd-preview-prev" aria-label="이전 결과" hidden>‹</button>
        <button type="button" class="icon-btn" id="wd-preview-next" aria-label="다음 결과" hidden>›</button>
        <button type="button" class="icon-btn" id="wd-preview-close" aria-label="미리보기 닫기">✕</button>
      </div>
      <div class="wd-preview-stage" id="wd-preview-stage" tabindex="0"></div>
      <div class="wd-preview-pager" id="wd-preview-pager" hidden>
        <button type="button" class="btn ghost small" id="wd-preview-page-prev">‹ 이전 페이지</button>
        <output id="wd-preview-page" aria-live="polite">1 / 1</output>
        <button type="button" class="btn ghost small" id="wd-preview-page-next">다음 페이지 ›</button>
      </div>
      <div class="wd-preview-bar">
        <button type="button" class="btn ghost small" id="wd-preview-zoom-out" aria-label="축소">− 축소</button>
        <output id="wd-preview-zoom" aria-live="polite">맞춤 100%</output>
        <button type="button" class="btn ghost small" id="wd-preview-zoom-in" aria-label="확대">＋ 확대</button>
        <span class="wd-preview-name" id="wd-preview-name"></span>
        <span class="tool-spacer"></span>
        <button type="button" class="btn primary small" id="wd-preview-save">이 결과 저장</button>
        <button type="button" class="btn ghost small" id="wd-preview-zip" hidden>ZIP 한 번에 받기</button>
      </div>
      <p class="wd-preview-note" id="wd-preview-note"></p>
    </div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector('#' + id);
  previewEls = {
    root, title: $('wd-preview-title'), count: $('wd-preview-count'), prev: $('wd-preview-prev'), next: $('wd-preview-next'),
    close: $('wd-preview-close'), stage: $('wd-preview-stage'), pager: $('wd-preview-pager'), pagePrev: $('wd-preview-page-prev'),
    pageNext: $('wd-preview-page-next'), pageOut: $('wd-preview-page'), zoomOut: $('wd-preview-zoom-out'), zoomIn: $('wd-preview-zoom-in'),
    zoom: $('wd-preview-zoom'), name: $('wd-preview-name'), save: $('wd-preview-save'), zip: $('wd-preview-zip'), note: $('wd-preview-note'),
  };
  previewEls.close.addEventListener('click', closePreviewModal);
  previewEls.root.querySelector('.wd-preview-backdrop').addEventListener('click', closePreviewModal);
  previewEls.prev.addEventListener('click', () => stepPreview(-1));
  previewEls.next.addEventListener('click', () => stepPreview(1));
  previewEls.pagePrev.addEventListener('click', () => stepPreviewPage(-1));
  previewEls.pageNext.addEventListener('click', () => stepPreviewPage(1));
  previewEls.zoomOut.addEventListener('click', () => setPreviewZoom(-0.25));
  previewEls.zoomIn.addEventListener('click', () => setPreviewZoom(0.25));
  previewEls.save.addEventListener('click', () => {
    if (!previewState) return;
    const it = previewState.items[previewState.idx];
    downloadBlob(it.blob, it.name);
    showToast(`‘${it.name}’ 파일 저장을 시작했습니다.`);
  });
  previewEls.zip.addEventListener('click', async () => {
    if (!previewState) return;
    try {
      await downloadZip(previewState.items.map((it) => ({ name: it.name, blob: it.blob })), previewState.zipName || 'workondevice_결과.zip');
      showToast(`결과 ${previewState.items.length}개를 ZIP 하나로 저장했습니다.`);
    } catch (err) {
      showToast(friendlyError(err, 'ZIP 파일을 만들지 못했습니다.'));
    }
  });
  window.addEventListener('keydown', (e) => {
    if (!previewEls || previewEls.root.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closePreviewModal(); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setPreviewZoom(0.25); }
    else if (e.key === '-') { e.preventDefault(); setPreviewZoom(-0.25); }
  });
  return previewEls;
}

function releasePreviewResources() {
  const st = previewState;
  if (!st) return;
  if (st.url) { try { URL.revokeObjectURL(st.url); } catch (_) { /* ignore */ } st.url = null; }
  if (st.pdf) { try { st.pdf.destroy(); } catch (_) { /* ignore */ } st.pdf = null; }
}

/**
 * 저장 전 결과를 크게 확인하는 미리보기 모달을 엽니다.
 * @param {{title?:string, items:{name:string, blob:Blob, type?:string}[], note?:string, zipName?:string}} opts
 */
export async function openPreviewModal({ title = '결과 미리보기', items = [], note = '', zipName = '' } = {}) {
  const els = ensurePreviewModal();
  const list = (items || []).filter((it) => it && it.blob).map((it) => ({
    name: it.name || '결과', blob: it.blob, type: it.type || it.blob.type || '',
  }));
  if (!list.length) return;
  releasePreviewResources();
  previewState = { items: list, idx: 0, zoom: 1, page: 1, pageCount: 1, pdf: null, url: null, zipName, seq: 0, focusBack: document.activeElement };
  els.title.textContent = title || '결과 미리보기';
  els.count.hidden = list.length < 2;
  els.count.textContent = `${list.length}개 결과`;
  els.prev.hidden = list.length < 2;
  els.next.hidden = list.length < 2;
  els.zip.hidden = list.length < 2;
  els.note.textContent = note || '저장 전에 결과를 확대해 확인하세요. 고칠 부분이 있으면 닫고 설정을 바꾼 뒤 다시 저장하면 됩니다.';
  els.root.hidden = false;
  document.body.classList.add('wd-preview-open');
  els.close.focus();
  await renderPreviewItem();
}

export function closePreviewModal() {
  if (!previewEls || previewEls.root.hidden) return;
  const fb = previewState?.focusBack;
  releasePreviewResources();
  previewState = null;
  previewEls.root.hidden = true;
  previewEls.stage.innerHTML = '';
  document.body.classList.remove('wd-preview-open');
  if (fb && typeof fb.focus === 'function') { try { fb.focus(); } catch (_) { /* ignore */ } }
}

function stepPreview(delta) {
  if (!previewState || previewState.items.length < 2) return;
  const n = previewState.items.length;
  previewState.idx = (previewState.idx + delta + n) % n;
  previewState.zoom = 1;
  previewState.page = 1;
  renderPreviewItem();
}

function stepPreviewPage(delta) {
  if (!previewState || previewState.pageCount < 2) return;
  const n = previewState.pageCount;
  previewState.page = Math.min(n, Math.max(1, previewState.page + delta));
  renderPreviewItem();
}

function setPreviewZoom(delta) {
  if (!previewState) return;
  previewState.zoom = Math.round(clamp(previewState.zoom + delta, 0.5, 3) * 100) / 100;
  renderPreviewItem();
}

async function renderPreviewItem() {
  const els = previewEls;
  const st = previewState;
  if (!els || !st) return;
  const seq = ++st.seq;
  const item = st.items[st.idx];
  if (st.url) { try { URL.revokeObjectURL(st.url); } catch (_) { /* ignore */ } st.url = null; }
  if (st.pdf) { try { st.pdf.destroy(); } catch (_) { /* ignore */ } st.pdf = null; }
  // 20261231b: renderPreviewItem은 현재 페이지(st.page)를 1로 되돌리지 않습니다.
  //   → 페이지 이동(이전/다음)·확대 시 현재 페이지를 유지하고, 새 결과를 열 때(openPreviewModal)·다른 결과로 넘길 때(stepPreview)만 1페이지로 초기화합니다.
  els.stage.innerHTML = '';
  els.stage.setAttribute('aria-busy', 'true');
  els.count.textContent = `${st.idx + 1} / ${st.items.length}`;
  els.name.textContent = item.name;
  els.zoom.textContent = st.zoom === 1 ? '맞춤 100%' : `${Math.round(st.zoom * 100)}%`;
  els.pager.hidden = true;

  const isPdf = /\.pdf$/i.test(item.name) || item.type === 'application/pdf';
  try {
    if (isPdf) {
      const bytes = new Uint8Array(await item.blob.arrayBuffer());
      const pdf = await openPdf(bytes);
      if (!previewState || seq !== previewState.seq) { try { pdf.destroy(); } catch (_) { /* ignore */ } return; }
      st.pdf = pdf;
      st.pageCount = pdf.numPages;
      st.page = Math.min(Math.max(1, st.page || 1), st.pageCount);   // 현재 페이지 유지(범위를 벗어나면 마지막 페이지로)
      els.pager.hidden = st.pageCount < 2;
      await renderPreviewPdfPage(seq);
    } else {
      st.pageCount = 1;
      st.page = 1;
      const url = URL.createObjectURL(item.blob);
      st.url = url;
      const img = document.createElement('img');
      img.className = 'wd-preview-img';
      img.alt = `${item.name} 미리보기`;
      img.decoding = 'async';
      await new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
        img.src = url;
      });
      if (!previewState || seq !== previewState.seq) return;
      const stageW = Math.max(240, els.stage.clientWidth - 28);
      const natW = img.naturalWidth || 800;
      const fit = Math.min(1, stageW / natW);
      img.style.width = `${Math.round(natW * fit * st.zoom)}px`;
      els.stage.appendChild(img);
    }
  } catch (err) {
    if (!previewState || seq !== previewState.seq) return;
    const msg = document.createElement('p');
    msg.className = 'wd-preview-error';
    msg.textContent = `미리보기를 표시하지 못했습니다: ${friendlyError(err)}`;
    els.stage.appendChild(msg);
  } finally {
    if (previewState && seq === previewState.seq) els.stage.removeAttribute('aria-busy');
  }
}

async function renderPreviewPdfPage(seq) {
  const els = previewEls;
  const st = previewState;
  if (!st?.pdf) return;
  els.pageOut.textContent = `${st.page} / ${st.pageCount}`;
  els.pagePrev.disabled = st.page <= 1;
  els.pageNext.disabled = st.page >= st.pageCount;
  const page = await st.pdf.getPage(st.page);
  if (!previewState || seq !== previewState.seq) return;
  const base = page.getViewport({ scale: 1 });
  const stageW = Math.max(240, els.stage.clientWidth - 28);
  const fit = Math.min(1.25, stageW / base.width);
  let scale = Math.max(0.3, fit * st.zoom);
  const maxDim = 4200;
  scale = Math.min(scale, maxDim / Math.max(base.width, base.height));
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.className = 'wd-preview-canvas';
  canvas.width = Math.max(1, Math.ceil(vp.width));
  canvas.height = Math.max(1, Math.ceil(vp.height));
  canvas.setAttribute('aria-label', `${st.items[st.idx].name} ${st.page}페이지 미리보기`);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  if (!previewState || seq !== previewState.seq) return;
  els.stage.innerHTML = '';
  els.stage.appendChild(canvas);
  els.zoom.textContent = st.zoom === 1 ? '맞춤 100%' : `${Math.round(st.zoom * 100)}%`;
}

// ----------------------------- 도구 간 파일 이어받기 (‘다음 단계로 바로 이어가기’) -----------------------------
// PDF 도구(pdf-merge · pdf-mask · pdf-watermark · pdf-split · pdf-edit)는 결과가 나오면
// ‘다음 단계로 바로 이어가기’ 버튼을 보여 줍니다. 버튼을 누르면 방금 만든 PDF(Blob)와 파일명을
// 이 브라우저의 IndexedDB(wod-handoff DB)에 잠깐(2분) 저장하고 다음 도구를 ?handoff=1 로 엽니다.
// · 전달마다 암호학적 난수 ID를 새로 만들고, 이 탭의 sessionStorage에는 그 ID만 적어 둡니다.
//   (PDF 본문·파일명은 sessionStorage에 절대 저장하지 않습니다.)
// · 다음 도구는 sessionStorage의 ID와 대상 도구가 모두 일치하는 레코드만 1회 꺼내며,
//   꺼내는 즉시 같은 IndexedDB 트랜잭션 안에서 그 레코드를 삭제합니다.
// · 만료된 레코드(2분)와 예전 버전의 고정 키('current') 레코드는 모든 페이지 진입(core.js 공통 초기화)·
//   화면 복귀(visibilitychange·pageshow·focus)·활성 페이지 주기 검사(setInterval)에서 실제로 삭제합니다.
// 전달은 전부 같은 출처의 브라우저 안(IndexedDB)에서만 일어나며 서버로는 아무것도 보내지 않습니다.

const HANDOFF_DB = 'wod-handoff';
const HANDOFF_STORE = 'handoff';
const HANDOFF_LEGACY_KEY = 'current';          // 20261226b·c 버전의 고정 키 — 더 이상 쓰지 않으며 발견 즉시 정리합니다.
const HANDOFF_TTL_MS = 2 * 60 * 1000;          // 2분 — 다음 페이지로 이동해 파일을 넘기기에 필요한 시간만 보관합니다.
const HANDOFF_SESSION_KEY = 'wod:handoff-id';  // 이 탭의 sessionStorage에는 전달 ID 문자열 하나만 저장합니다.
const HANDOFF_SWEEP_INTERVAL_MS = 4 * 1000;    // 활성 페이지에서 만료된 레코드를 주기적으로 점검합니다(4초).

export const HANDOFF_TOOLS = {
  'pdf-merge': { href: 'pdf-merge.html', short: 'PDF 병합', verb: 'PDF 병합으로 넘기기' },
  'pdf-mask': { href: 'pdf-mask.html', short: '개인정보 마스킹', verb: '개인정보 마스킹으로 넘기기' },
  'pdf-watermark': { href: 'pdf-watermark.html', short: '한글 워터마크', verb: '한글 워터마크로 넘기기' },
  'pdf-split': { href: 'pdf-split.html', short: '페이지 분할', verb: '페이지 분할로 넘기기' },
  'pdf-edit': { href: 'pdf-edit.html', short: '페이지 편집', verb: '페이지 편집으로 넘기기' },
};

// 각 도구의 결과 화면에 보여 줄 다음 단계 (제출 패키지 흐름 순서)
export const HANDOFF_NEXT = {
  'pdf-merge': ['pdf-mask', 'pdf-watermark', 'pdf-split', 'pdf-edit'],
  'pdf-mask': ['pdf-watermark', 'pdf-split', 'pdf-edit'],
  'pdf-watermark': ['pdf-mask', 'pdf-split', 'pdf-edit'],
  'pdf-split': ['pdf-mask', 'pdf-watermark', 'pdf-edit'],
  'pdf-edit': ['pdf-mask', 'pdf-watermark', 'pdf-split'],
};

function openHandoffDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('이 브라우저에서는 IndexedDB를 사용할 수 없습니다.')); return; }
    let req;
    try { req = indexedDB.open(HANDOFF_DB, 1); } catch (err) { reject(err); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDOFF_STORE)) db.createObjectStore(HANDOFF_STORE, { keyPath: 'id' });
    };
    req.onerror = () => reject(req.error || new Error('IndexedDB를 열지 못했습니다.'));
    req.onblocked = () => reject(new Error('IndexedDB가 다른 탭에서 사용 중입니다.'));
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains(HANDOFF_STORE)) { resolve(db); return; }
      // 저장소가 없는 이전 상태라면 버전을 올려 다시 열면서 저장소를 만듭니다.
      try {
        const next = db.version + 1;
        db.close();
        const r2 = indexedDB.open(HANDOFF_DB, next);
        r2.onupgradeneeded = () => {
          const d2 = r2.result;
          if (!d2.objectStoreNames.contains(HANDOFF_STORE)) d2.createObjectStore(HANDOFF_STORE, { keyPath: 'id' });
        };
        r2.onsuccess = () => resolve(r2.result);
        r2.onerror = () => reject(r2.error || new Error('IndexedDB를 열지 못했습니다.'));
        r2.onblocked = () => reject(new Error('IndexedDB가 다른 탭에서 사용 중입니다.'));
      } catch (err) { reject(err); }
    };
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB 저장에 실패했습니다.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB 저장이 취소되었습니다.'));
  });
}

/** 이미 wod-handoff DB가 있을 때만 true — 한 번도 이어받기를 쓰지 않은 브라우저에 빈 DB를 새로 만들지 않습니다. */
async function handoffDbExists() {
  try {
    if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
      const list = await indexedDB.databases();
      return Array.isArray(list) && list.some((d) => d && d.name === HANDOFF_DB);
    }
  } catch (_) { /* 확인할 수 없으면 아래에서 직접 열어 봅니다. */ }
  return true;
}

/** 레코드가 만료되었는지 — exp(저장한 만료 시각)가 있으면 exp, 없으면 ts + 2분. */
function isHandoffExpired(rec, now = Date.now()) {
  if (!rec) return true;
  const exp = Number(rec.exp) > 0 ? Number(rec.exp) : (Number(rec.ts) > 0 ? Number(rec.ts) + HANDOFF_TTL_MS : 0);
  return !exp || now >= exp;
}

/** 전달마다 새로 만드는 암호학적 난수 ID (crypto.randomUUID → 없으면 crypto.getRandomValues). */
function newHandoffId() {
  try {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch (_) { /* 아래 난수 생성으로 대체합니다. */ }
  try {
    if (typeof crypto !== 'undefined' && crypto && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint8Array(16);
      crypto.getRandomValues(buf);
      return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (_) { /* 아래에서 안내합니다. */ }
  throw new Error('이 브라우저에서는 안전한 전달 ID를 만들 수 없습니다. 파일을 직접 선택해 주세요.');
}

function readHandoffSessionId() {
  try { return sessionStorage.getItem(HANDOFF_SESSION_KEY) || ''; } catch (_) { return ''; }
}
function writeHandoffSessionId(id) {
  try { sessionStorage.setItem(HANDOFF_SESSION_KEY, id); }
  catch (_) { throw new Error('이 브라우저에서는 파일을 다음 단계로 넘길 수 없습니다. 파일을 직접 선택해 주세요.'); }
}
function clearHandoffSessionId() {
  try { sessionStorage.removeItem(HANDOFF_SESSION_KEY); } catch (_) { /* ignore */ }
}

async function saveHandoff({ id, from, to, blob, filename }) {
  const db = await openHandoffDb();
  try {
    const tx = db.transaction(HANDOFF_STORE, 'readwrite');
    const now = Date.now();
    tx.objectStore(HANDOFF_STORE).put({
      id, from: from || '', to: to || '', blob,
      name: filename || '이전_단계_결과.pdf',
      ts: now, exp: now + HANDOFF_TTL_MS,
    });
    await txDone(tx);
  } finally {
    try { db.close(); } catch (_) { /* ignore */ }
  }
}

/** 이 탭의 ID에 해당하는 레코드 하나만 지웁니다. (다른 작업·다른 탭의 레코드는 건드리지 않음) */
async function deleteHandoffRecord(id) {
  if (!id) return false;
  const db = await openHandoffDb();
  try {
    const tx = db.transaction(HANDOFF_STORE, 'readwrite');
    tx.objectStore(HANDOFF_STORE).delete(id);
    await txDone(tx);
    return true;
  } finally {
    try { db.close(); } catch (_) { /* ignore */ }
  }
}

/** 전달이 취소됐거나 실패했을 때 — 이 탭이 만든 대기 중 레코드와 sessionStorage ID만 정리합니다. */
export async function cancelPendingHandoff() {
  const id = readHandoffSessionId();
  if (!id) return false;
  try { await deleteHandoffRecord(id); } catch (_) { /* 저장소에 접근할 수 없으면 ID만이라도 지웁니다. */ }
  clearHandoffSessionId();
  return true;
}

let handoffSweepBusy = false;
// 저장(IndexedDB put)이 진행 중인 인계 ID — 저장이 끝나기 전에 sweepExpiredHandoffs가 이 ID를 '없는 레코드'로 보고 지우지 않게 합니다.
const handoffSavingIds = new Set();

/**
 * 만료된 인계 레코드와 예전 버전의 고정 키('current') 레코드를 IndexedDB에서 실제로 삭제합니다.
 * 다른 탭이 아직 넘기고 있는 유효한 레코드는 건드리지 않습니다. 삭제한 레코드 수를 돌려줍니다.
 */
export async function sweepExpiredHandoffs() {
  if (handoffSweepBusy) return 0;
  if (typeof indexedDB === 'undefined') return 0;
  if (!(await handoffDbExists())) return 0;
  handoffSweepBusy = true;
  let removed = 0;
  try {
    const db = await openHandoffDb();
    try {
      const sidBefore = readHandoffSessionId();
      let sidAlive = false;
      const tx = db.transaction(HANDOFF_STORE, 'readwrite');
      const store = tx.objectStore(HANDOFF_STORE);
      await new Promise((resolve, reject) => {
        const req = store.openCursor();
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur) { resolve(); return; }
          const rec = cur.value || {};
          const legacy = rec.id === HANDOFF_LEGACY_KEY;
          if (legacy || isHandoffExpired(rec)) {
            cur.delete();               // 같은 트랜잭션 안에서 즉시 삭제
            removed += 1;
          } else if (sidBefore && rec.id === sidBefore) {
            sidAlive = true;
          }
          cur.continue();
        };
      });
      await txDone(tx);
      // 이 탭의 ID가 가리키던 레코드가 이미 없거나 만료로 삭제됐으면 ID만 정리합니다.
      // (저장 중인 ID는 레코드가 아직 커밋되지 않았을 뿐이므로 지우지 않습니다.)
      if (sidBefore && !sidAlive && !handoffSavingIds.has(sidBefore) && readHandoffSessionId() === sidBefore) clearHandoffSessionId();
    } finally {
      try { db.close(); } catch (_) { /* ignore */ }
    }
  } finally {
    handoffSweepBusy = false;
  }
  return removed;
}

/**
 * 이 탭의 ID에 해당하는 레코드가 '대상 도구'와 일치하고 만료 전일 때만 꺼내고,
 * 같은 IndexedDB 트랜잭션 안에서 즉시 삭제합니다(1회용).
 * ID가 없거나 다르거나 대상 도구가 다르면 그 레코드는 읽지도 지우지도 않습니다.
 */
async function takeHandoff(id, targetSlug) {
  const db = await openHandoffDb();
  try {
    const tx = db.transaction(HANDOFF_STORE, 'readwrite');
    const store = tx.objectStore(HANDOFF_STORE);
    const result = await new Promise((resolve, reject) => {
      const g = store.get(id);
      g.onerror = () => reject(g.error);
      g.onsuccess = () => {
        const rec = g.result || null;
        if (!rec) { resolve({ status: 'missing' }); return; }
        // 예전 고정 키('current')나 다른 도구로 넘기는 레코드는 대상이 다르므로 그대로 둡니다.
        if (rec.id === HANDOFF_LEGACY_KEY || rec.to !== targetSlug) { resolve({ status: 'mismatch', to: rec.to || '' }); return; }
        if (isHandoffExpired(rec)) {
          store.delete(id);             // 만료된 이 작업의 레코드를 같은 트랜잭션에서 삭제
          resolve({ status: 'expired' });
          return;
        }
        store.delete(id);               // 같은 IndexedDB 트랜잭션 안에서 꺼내는 즉시 삭제(1회용)
        resolve({ status: 'ok', rec });
      };
    });
    await txDone(tx);
    return result;
  } finally {
    try { db.close(); } catch (_) { /* ignore */ }
  }
}

/**
 * 결과 카드 아래 ‘다음 단계로 바로 이어가기’ 패널을 채우고 보여 줍니다.
 * @param {HTMLElement} hostEl  .handoff-panel
 * @param {{from:string, blob:Blob, filename:string, note?:string}} opts
 */
export function showHandoff(hostEl, opts) {
  if (!hostEl) return;
  const { from, blob, filename, note } = opts || {};
  if (!blob) { hideHandoff(hostEl); return; }
  hostEl._handoff = { blob, filename: filename || '결과.pdf' };
  hostEl.dataset.from = from || '';
  const list = hostEl.querySelector('.handoff-actions');
  if (!list) return;
  list.innerHTML = '';
  for (const slug of HANDOFF_NEXT[from] || []) {
    const t = HANDOFF_TOOLS[slug];
    if (!t) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ghost small handoff-btn';
    b.dataset.target = slug;
    b.dataset.href = t.href;
    b.textContent = `${t.verb} →`;
    b.setAttribute('aria-label', `${t.verb} — 지금 만든 PDF(${filename})를 그대로 넘깁니다`);
    b.addEventListener('click', async () => {
      const cur = hostEl._handoff;
      if (!cur || !cur.blob) return;
      const btns = list.querySelectorAll('button');
      btns.forEach((x) => { x.disabled = true; });
      let id = '';
      try {
        // 이전에 남은 대기 중 인계가 있으면 이 탭의 것만 먼저 정리하고 새 ID로 넘깁니다.
        if (readHandoffSessionId()) { try { await cancelPendingHandoff(); } catch (_) { /* ignore */ } }
        id = newHandoffId();
        // 20261231b: IndexedDB 저장이 완전히 성공한 '뒤에' sessionStorage에 ID를 기록합니다.
        // (먼저 기록하면 저장 중에 주기 정리(sweep)가 레코드를 찾지 못해 ID를 지워 버릴 수 있습니다.)
        handoffSavingIds.add(id);
        try {
          await saveHandoff({ id, from, to: slug, blob: cur.blob, filename: cur.filename });
        } finally {
          handoffSavingIds.delete(id);
        }
        writeHandoffSessionId(id);   // 이 탭에는 ID만 저장 — PDF 본문은 sessionStorage에 넣지 않습니다.
        location.href = `${t.href}?handoff=1`;
      } catch (err) {
        console.error(err);
        if (id) { try { await deleteHandoffRecord(id); } catch (_) { /* ignore */ } }
        clearHandoffSessionId();
        let message = friendlyError(err, '파일을 다음 단계로 넘기지 못했습니다.');
        if (!message.includes('직접 선택')) message += ' 파일을 직접 선택해 주세요.';
        showToast(message);
        btns.forEach((x) => { x.disabled = false; });
      }
    });
    list.appendChild(b);
  }
  const noteEl = hostEl.querySelector('.handoff-note');
  if (noteEl) {
    noteEl.textContent = note || '';
    noteEl.hidden = !note;
  }
  hostEl.hidden = false;
}

/** ‘다음 단계로’ 패널을 숨기고 넘길 파일 참조를 비웁니다. */
export function hideHandoff(hostEl) {
  if (!hostEl) return;
  hostEl.hidden = true;
  hostEl._handoff = null;
  const list = hostEl.querySelector('.handoff-actions');
  if (list) list.innerHTML = '';
}

/** 이전 단계에서 넘어온 파일 안내 배너를 지웁니다. (다른 파일을 새로 불러올 때 호출) */
export function clearHandoffBanner() {
  const b = document.getElementById('handoff-banner');
  if (b) b.remove();
}

function showHandoffBanner(workspaceEl, rec, name) {
  clearHandoffBanner();
  if (!workspaceEl || !workspaceEl.parentNode || workspaceEl.hidden) return;
  const b = document.createElement('div');
  b.className = 'handoff-banner';
  b.id = 'handoff-banner';
  b.setAttribute('role', 'status');
  const ico = document.createElement('span');
  ico.className = 'handoff-banner-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.textContent = '↪';
  const wrap = document.createElement('div');
  wrap.className = 'handoff-banner-text';
  const t1 = document.createElement('span');
  const fromShort = (HANDOFF_TOOLS[rec.from] && HANDOFF_TOOLS[rec.from].short) || '이전 단계';
  t1.textContent = `${fromShort}에서 넘어온 파일을 이어받았습니다 · ${name}`;
  const t2 = document.createElement('small');
  t2.textContent = '이 파일은 이 브라우저 안(IndexedDB)에서만 전달되었고 서버로 전송되지 않았습니다. 전달 직후 임시 저장소에서 삭제되었습니다.';
  wrap.append(t1, t2);
  b.append(ico, wrap);
  workspaceEl.parentNode.insertBefore(b, workspaceEl);
}

/**
 * 다음 도구 페이지가 ?handoff=1 로 열렸을 때, 이 탭의 sessionStorage ID와 대상 도구가 모두 일치하는
 * IndexedDB 레코드만 꺼내 onFile(file)로 넘깁니다. 레코드는 꺼내는 즉시 같은 트랜잭션에서 삭제됩니다(1회용).
 * 만료·불일치·불러오기 실패 시에는 파일을 직접 선택하도록 안내하고, 이 탭의 ID·레코드만 정리합니다.
 * @param {string} targetSlug   현재 도구 slug (예: 'pdf-mask')
 * @param {HTMLElement} workspaceEl  이어받은 파일이 열릴 작업 영역(.workspace) — 배너 위치 기준
 * @param {(file:File, rec:object)=>Promise<any>} onFile  파일을 실제로 불러온 뒤 false를 돌려주면 실패로 봅니다.
 */
export async function initHandoff(targetSlug, workspaceEl, onFile) {
  let params;
  try { params = new URLSearchParams(location.search); } catch (_) { return false; }
  if (params.get('handoff') !== '1') {
    // ?handoff=1 없이 들어오면 자동으로 이어받지 않습니다. 이 탭에 남은 대기 중 인계는 '전달 취소'로 보고 정리합니다.
    if (readHandoffSessionId()) { try { await cancelPendingHandoff(); } catch (_) { /* ignore */ } }
    return false;
  }
  // 주소에서 handoff 파라미터를 지워 새로고침해도 다시 시도하지 않게 합니다.
  params.delete('handoff');
  try {
    const q = params.toString();
    history.replaceState(null, '', `${location.pathname}${q ? `?${q}` : ''}${location.hash}`);
  } catch (_) { /* ignore */ }

  const id = readHandoffSessionId();
  if (!id) {
    showToast('이어받을 파일이 없습니다. 파일을 직접 선택해 주세요.');
    return false;
  }
  let res;
  try {
    res = await takeHandoff(id, targetSlug);
  } catch (err) {
    console.warn('[handoff]', err);
    try { await deleteHandoffRecord(id); } catch (_) { /* ignore */ }
    clearHandoffSessionId();
    showToast('이어받을 파일을 불러오지 못했습니다. 파일을 직접 선택해 주세요.');
    return false;
  }
  if (res.status === 'mismatch') {
    // 다른 도구로 넘기는 작업(대상 도구가 다름)의 레코드는 읽지도 지우지도 않고 그대로 둡니다.
    // 이 탭의 ID도 남겨 두어, 원래 대상 도구로 이동하면 2분 안에 이어받을 수 있게 합니다.
    showToast('다른 도구로 넘어온 파일이라 여기서는 이어받을 수 없습니다. 파일을 직접 선택해 주세요.');
    return false;
  }
  clearHandoffSessionId();
  if (res.status === 'expired') {
    showToast('이어받을 파일의 보관 시간(2분)이 지나 삭제되었습니다. 파일을 직접 선택해 주세요.');
    return false;
  }
  if (res.status !== 'ok' || !res.rec || !res.rec.blob) {
    showToast('이어받을 파일이 없습니다. 파일을 직접 선택해 주세요.');
    return false;
  }
  const rec = res.rec;
  const name = rec.name || '이전_단계_결과.pdf';
  let file;
  try {
    file = new File([rec.blob], name, { type: 'application/pdf' });
  } catch (_) {
    file = new Blob([rec.blob], { type: 'application/pdf' });
    try { Object.defineProperty(file, 'name', { value: name }); } catch (__) { /* ignore */ }
  }
  const fromShort = (HANDOFF_TOOLS[rec.from] && HANDOFF_TOOLS[rec.from].short) || '';
  showToast(fromShort ? `‘${fromShort}’에서 넘어온 PDF를 이어받았습니다…` : '이전 단계에서 넘어온 PDF를 이어받았습니다…');
  let loaded = false;
  try {
    loaded = (await onFile(file, rec)) !== false;
  } catch (err) {
    console.error(err);
    loaded = false;
  }
  if (!loaded) {
    // 파일 로드 실패 — 레코드는 꺼낼 때 이미 삭제했고 sessionStorage ID도 지웠습니다. 혹시 남은 것이 있으면 한 번 더 정리합니다.
    try { await deleteHandoffRecord(id); } catch (_) { /* ignore */ }
    clearHandoffSessionId();
    clearHandoffBanner();
    showToast('이어받은 PDF를 불러오지 못했습니다. 파일을 직접 선택해 주세요.');
    return false;
  }
  document.documentElement.dataset.handoffFrom = rec.from || '';
  document.documentElement.dataset.handoffTarget = targetSlug || '';
  document.documentElement.dataset.handoffName = name;
  showHandoffBanner(workspaceEl, rec, name);
  return true;
}

// ----------------------------- 인계 데이터 자동 정리 (모든 페이지 공통 초기화) -----------------------------
// 페이지에 들어올 때 · 화면으로 돌아올 때(visibilitychange · pageshow · focus) · 페이지가 열려 있는 동안
// 주기적으로(setInterval) 만료된 인계 레코드와 예전 고정 키('current') 레코드를 IndexedDB에서 실제로 삭제합니다.
// core.js를 불러오는 모든 페이지(도구 14종 + 홈·소개·문의·개인정보·404)에서 공통으로 실행됩니다.

let handoffHygieneStarted = false;

export function startHandoffHygiene() {
  if (handoffHygieneStarted) return;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  handoffHygieneStarted = true;
  const run = () => { sweepExpiredHandoffs().catch(() => { /* IndexedDB를 쓸 수 없는 환경은 조용히 건너뜁니다. */ }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
  window.addEventListener('pageshow', (e) => {
    // 뒤로가기로 되살아난 페이지에 소비되지 않은 인계가 남아 있으면 '전달 취소'로 보고 이 탭의 것만 정리합니다.
    if (e && e.persisted) cancelPendingHandoff().catch(() => { /* ignore */ });
    run();
  });
  window.addEventListener('focus', run);
  setInterval(() => { if (document.visibilityState !== 'hidden') run(); }, HANDOFF_SWEEP_INTERVAL_MS);
}

startHandoffHygiene();
