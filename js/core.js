// =========================================================================
// WorkOnDevice — 공통 코어
// PDF.js 로컬 로딩 · 다운로드 · 토스트 · 처리 중 오버레이 · 드롭존 헬퍼
// 외부 URL을 전혀 사용하지 않습니다. 모든 라이브러리는 ../lib/ 안의 로컬 파일입니다.
// =========================================================================

import * as pdfjsLib from '../lib/pdf.min.js';

const LIB_BASE = new URL('../lib/', import.meta.url).href;

// PDF.js 워커도 로컬 파일을 사용합니다. (GitHub Pages 하위 경로 · 로컬 서버 모두 동일)
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', LIB_BASE).href;

export { pdfjsLib };

/** PDF.js 문서를 엽니다. 데이터는 복사해서 넘겨 원본 바이트가 detach되지 않게 합니다. */
export async function openPdf(bytes) {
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

// ----------------------------- 토스트 · 처리 중 오버레이 -----------------------------

let toastTimer = null;

export function showToast(message, ms = 3400) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

export function showBusy(title, detail = '') {
  const overlay = document.getElementById('busy');
  if (!overlay) return;
  const t = document.getElementById('busy-title');
  const d = document.getElementById('busy-detail');
  const bar = document.getElementById('busy-bar');
  if (t) t.textContent = title;
  if (d) d.textContent = detail;
  if (bar) bar.style.width = '0%';
  overlay.hidden = false;
}

export function updateBusy(detail, fraction) {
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
  for (const act of info.actions || []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn small ${act.primary ? 'primary' : 'ghost'}`;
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
