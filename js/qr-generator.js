// =========================================================================
// QR 코드 생성기 — URL · 텍스트 · Wi-Fi
//  - 순수 JavaScript 인코더(qr-encoder.js)로 브라우저 안에서 QR 모듈을 만듭니다.
//  - 미리보기는 SVG, 다운로드는 PNG(Canvas) · SVG.
//  100% 로컬 처리 · 외부 요청 없음 · 외부 라이브러리 없음
// =========================================================================

import { encodeQR, EC_LEVELS, maxBytes } from './qr-encoder.js?v=20261231c';
import { downloadBlob, showToast, trackToolUse } from './core.js?v=20261231c';

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const EC_KEYS = ['L', 'M', 'Q', 'H'];

let els = null;
let timer = null;
let current = null;   // { payload, kind, qr, px, margin, fg, bg, svg }
let kind = 'url';
let pwVisible = false; // Wi-Fi 비밀번호 보기/숨기기 (기본 숨김)

const SAMPLES = {
  url: { url: 'https://workondevice.com' },
  text: { text: 'WorkOnDevice — 파일을 서버로 보내지 않고 브라우저 안에서만 처리하는 무료 도구 모음' },
  wifi: { ssid: 'WorkOnDevice_WiFi', password: 'workondevice2026' },
};

function initQr() {
  els = {
    type: document.getElementById('qr-type'),
    panelUrl: document.getElementById('qr-panel-url'),
    panelText: document.getElementById('qr-panel-text'),
    panelWifi: document.getElementById('qr-panel-wifi'),
    url: document.getElementById('qr-url'),
    text: document.getElementById('qr-text'),
    ssid: document.getElementById('qr-ssid'),
    password: document.getElementById('qr-password'),
    pwToggle: document.getElementById('qr-password-toggle'),
    pwToggleLabel: document.getElementById('qr-password-toggle-label'),
    wifiSec: document.getElementById('qr-wifi-sec'),
    wifiHidden: document.getElementById('qr-wifi-hidden'),
    size: document.getElementById('qr-size'),
    margin: document.getElementById('qr-margin'),
    fg: document.getElementById('qr-fg'),
    bg: document.getElementById('qr-bg'),
    ec: document.getElementById('qr-ec'),
    sample: document.getElementById('qr-sample'),
    png: document.getElementById('qr-png'),
    svg: document.getElementById('qr-svg'),
    preview: document.getElementById('qr-preview'),
    badge: document.getElementById('qr-badge'),
    meta: document.getElementById('qr-meta'),
    payload: document.getElementById('qr-payload'),
    msg: document.getElementById('qr-msg'),
  };

  els.type.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-type]');
    if (!btn) return;
    setKind(btn.dataset.type);
  });

  [els.url, els.text, els.ssid, els.password].forEach((el) => el.addEventListener('input', schedule));
  els.wifiHidden.addEventListener('change', schedule);
  els.wifiSec.addEventListener('change', () => { syncWifiPassword(); schedule(); });
  if (els.pwToggle) {
    els.pwToggle.addEventListener('click', () => {
      pwVisible = !pwVisible;
      syncWifiPassword();
      update();
    });
  }
  [els.size, els.margin, els.ec].forEach((el) => el.addEventListener('change', schedule));
  [els.fg, els.bg].forEach((el) => el.addEventListener('input', schedule));

  els.sample.addEventListener('click', () => {
    const s = SAMPLES[kind] || SAMPLES.url;
    if (kind === 'url') els.url.value = s.url;
    else if (kind === 'text') els.text.value = s.text;
    else {
      els.ssid.value = s.ssid;
      els.password.value = s.password;
      els.wifiSec.value = 'WPA';
      els.wifiHidden.checked = false;
      pwVisible = false;
    }
    syncWifiPassword(kind === 'wifi');
    update();
    showToast('예시 내용을 넣었습니다.');
  });

  els.png.addEventListener('click', downloadPng);
  els.svg.addEventListener('click', downloadSvg);

  syncWifiPassword();
  update();
}

function setKind(next) {
  if (!['url', 'text', 'wifi'].includes(next)) return;
  kind = next;
  els.type.querySelectorAll('button[data-type]').forEach((b) => {
    const on = b.dataset.type === kind;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  els.panelUrl.hidden = kind !== 'url';
  els.panelText.hidden = kind !== 'text';
  els.panelWifi.hidden = kind !== 'wifi';
  if (kind !== 'wifi') pwVisible = false; // 다른 유형으로 바꾸면 비밀번호는 다시 가립니다.
  syncWifiPassword(true);
  update();
}

function syncWifiPassword(syncToggle) {
  const open = els.wifiSec.value === 'nopass';
  els.password.disabled = open;
  els.password.type = (!open && pwVisible) ? 'text' : 'password';
  if (open) els.password.placeholder = '개방형(비밀번호 없음) 네트워크입니다';
  else els.password.placeholder = '네트워크 비밀번호';
  if (els.pwToggle) {
    els.pwToggle.hidden = kind !== 'wifi';
    els.pwToggle.disabled = open;
    els.pwToggle.setAttribute('aria-pressed', pwVisible ? 'true' : 'false');
    els.pwToggle.setAttribute('aria-label', pwVisible ? '비밀번호 숨기기' : '비밀번호 보기');
    els.pwToggle.title = pwVisible ? '비밀번호 숨기기' : '비밀번호 보기';
    if (els.pwToggleLabel) els.pwToggleLabel.textContent = pwVisible ? '숨기기' : '보기';
  }
  if (syncToggle === false) syncToggle = true;
}

/** 화면에 보여 주는 Wi-Fi 페이로드 문자열에서 비밀번호를 '•'로 가립니다(QR에 들어가는 실제 값은 그대로). */
function maskWifiPassword(payload) {
  return String(payload || '').replace(/P:(?:\\[\s\S]|[^;\\])*;/, (m) => 'P:' + '•'.repeat(Math.max(4, m.length - 3)) + ';');
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(update, 120);
}

/** Wi-Fi QR 문자열 규칙: 특수문자(\, ; , :, ")는 백슬래시로 이스케이프 */
function escapeWifi(value) {
  return String(value ?? '').replace(/([\\;,:"])/g, '\\$1');
}

function wifiPayload() {
  const sec = els.wifiSec.value || 'WPA';
  const ssid = els.ssid.value.trim();
  if (!ssid) return { kind: 'wifi', payload: '', hint: '네트워크 이름(SSID)을 입력해 주세요.' };
  let s = `WIFI:T:${sec};S:${escapeWifi(ssid)};`;
  if (sec !== 'nopass') s += `P:${escapeWifi(els.password.value)};`;
  if (els.wifiHidden.checked) s += 'H:true;';
  s += ';';
  return { kind: 'wifi', payload: s };
}

function urlPayload() {
  let v = els.url.value.trim();
  if (!v) return { kind: 'url', payload: '', hint: 'URL을 입력하면 QR 코드가 만들어집니다.' };
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v)) v = `https://${v}`;
  return { kind: 'url', payload: v };
}

function textPayload() {
  const v = els.text.value.replace(/\s+$/, '');
  if (!v.trim()) return { kind: 'text', payload: '', hint: 'QR 코드에 담을 텍스트를 입력해 주세요.' };
  return { kind: 'text', payload: v };
}

function safeColor(value, fallback) {
  return COLOR_RE.test(String(value || '')) ? value : fallback;
}

function luminance(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const f = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function buildSvg(qr, margin, px, fg, bg) {
  const total = qr.size + margin * 2;
  let d = '';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) d += `M${c + margin} ${r + margin}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR 코드"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
}

function setDownloads(enabled) {
  els.png.disabled = !enabled;
  els.svg.disabled = !enabled;
}

function clearPreview(hint) {
  current = null;
  els.preview.innerHTML = '';
  const empty = document.createElement('div');
  empty.className = 'qr-empty';
  empty.textContent = hint || '내용을 입력하면 QR 코드가 만들어집니다.';
  els.preview.appendChild(empty);
  els.badge.textContent = '—';
  els.meta.textContent = '내용을 입력하면 QR 코드가 만들어집니다.';
  els.payload.textContent = '';
  els.payload.hidden = true;
  setDownloads(false);
}

function setMessage(text, isError) {
  els.msg.textContent = text || '';
  els.msg.classList.toggle('err', !!isError && !!text);
}

function update() {
  if (!els) return;
  let info;
  if (kind === 'url') info = urlPayload();
  else if (kind === 'text') info = textPayload();
  else info = wifiPayload();

  const ecKey = EC_KEYS.includes(els.ec.value) ? els.ec.value : 'M';

  if (!info.payload) {
    clearPreview();
    setMessage(info.hint || '', false);
    return;
  }

  let qr;
  try {
    qr = encodeQR(info.payload, { ecLevel: ecKey });
  } catch (err) {
    clearPreview('QR 코드를 만들 수 없습니다.');
    const limit = maxBytes(ecKey);
    setMessage(`${err.message || 'QR 코드를 만들지 못했습니다.'} (현재 ${new TextEncoder().encode(info.payload).length}바이트 · ${ecKey} 최대 ${limit}바이트)`, true);
    return;
  }

  const px = Math.max(64, parseInt(els.size.value, 10) || 512);
  const margin = Math.max(0, Math.min(16, parseInt(els.margin.value, 10) || 0));
  const fg = safeColor(els.fg.value, '#000000');
  const bg = safeColor(els.bg.value, '#ffffff');
  const svg = buildSvg(qr, margin, px, fg, bg);

  current = { payload: info.payload, kind: info.kind, qr, px, margin, fg, bg, svg };

  els.preview.innerHTML = svg;
  els.badge.textContent = `${qr.size}×${qr.size} 모듈`;
  els.meta.textContent = `버전 ${qr.version} · 오류 정정 ${ecKey} (${EC_LEVELS[ecKey].label}) · PNG ${px}×${px}px · 여백 ${margin}모듈`;
  const masked = info.kind === 'wifi' && !pwVisible && els.wifiSec.value !== 'nopass';
  els.payload.textContent = masked ? maskWifiPassword(info.payload) : info.payload;
  els.payload.hidden = false;
  setDownloads(true);

  const diff = Math.abs(luminance(fg) - luminance(bg));
  if (diff < 0.2) {
    setMessage('전면색과 배경색 대비가 낮으면 QR 코드가 잘 읽히지 않을 수 있습니다. 밝은 배경에 어두운 색을 권장합니다.', true);
  } else {
    setMessage('', false);
  }
}

function downloadPng() {
  if (!current) return;
  const { qr, px, margin, fg, bg, kind: k } = current;
  const total = qr.size + margin * 2;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = fg;
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (!qr.modules[r][c]) continue;
      const x0 = Math.round(((c + margin) * px) / total);
      const x1 = Math.round(((c + margin + 1) * px) / total);
      const y0 = Math.round(((r + margin) * px) / total);
      const y1 = Math.round(((r + margin + 1) * px) / total);
      ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    }
  }
  canvas.toBlob((blob) => {
    if (!blob) {
      showToast('PNG 이미지를 만들지 못했습니다.');
      return;
    }
    downloadBlob(blob, `qr-${k}.png`);
    showToast(`QR 코드 PNG를 저장했습니다 (${px}×${px}px).`);
    trackToolUse('qr-generator');
  }, 'image/png');
}

function downloadSvg() {
  if (!current) return;
  const blob = new Blob([current.svg], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, `qr-${current.kind}.svg`);
  showToast('QR 코드 SVG를 저장했습니다 — 크기를 줄여도 선명합니다.');
  trackToolUse('qr-generator');
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  initQr();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] QR 코드 생성기 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
