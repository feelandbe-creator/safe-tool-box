// =========================================================================
// 엑셀 한글 깨짐 CSV 복구 (UTF-8 BOM 변환)
//  - CSV 파일의 인코딩을 자동 감지(UTF-8 BOM / UTF-8 / EUC-KR·CP949 / UTF-16)해
//    한국어 엑셀에서 한글이 깨지지 않는 'UTF-8 + BOM' CSV로 다시 저장합니다.
//  - TextDecoder / TextEncoder만 사용하는 순수 브라우저 로컬 처리.
// =========================================================================

import {
  formatBytes, baseName, sanitizeFilename, readFileAsBytes, downloadBlob, clamp,
  showToast, showBusy, hideBusy, renderResult, hideResult, bindDropzone, blockWindowFileDrop, trackToolUse,
} from './core.js?v=20261231f';

const PREVIEW_ROWS = 8;
const PREVIEW_COLS = 6;

// '한글 깨짐(EUC-KR/CP949) 샘플 불러오기' 버튼용 가상 CSV (개인정보 없음 · CP949 바이트를 base64로 내장)
// 내용: 이름,계좌번호,금액,거래일 / 홍길동…정한글 6행. 네트워크 요청 없이 오프라인에서도 동작합니다.
const SAMPLE_EUCKR_NAME = 'sample-csv-euckr.csv';
const SAMPLE_EUCKR_B64 = 'wMy4pyyw6MHCufjIoyyx3b7XLLDFt6HAzwrIq7Hmtb8sMTEwLTEyMy00NTY3ODksMTUwMDAwLDIwMjYtMTItMDEKsei8vMG+LDMzMy0wMS0xMjM0NTYsMjgwMDAwLDIwMjYtMTItMDIKudq+yL3JLDExMC0yMjItMzMzMzMzLDk5MDAwLDIwMjYtMTItMDMKw9a1tbG4LDExMC01NTUtNzc3ODg4LDEyNTAwMDAsMjAyNi0xMi0wNArBpMfRsdssMTEwLTk5OS04ODg3NzcsNTQwMDAwLDIwMjYtMTItMDUK';

function buildSampleEuckrFile() {
  const bin = atob(SAMPLE_EUCKR_B64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], SAMPLE_EUCKR_NAME, { type: 'text/csv' });
}

let els = null;
let state = null; // { name, size, bytes, encoding, encodingKey, text, hadBom, bomChars, target, output, result }

export function initCsvFix() {
  els = {
    drop: document.getElementById('cs-drop'),
    input: document.getElementById('cs-input'),
    workspace: document.getElementById('cs-workspace'),
    fileName: document.getElementById('cs-file-name'),
    fileMeta: document.getElementById('cs-file-meta'),
    change: document.getElementById('cs-change'),
    detectName: document.getElementById('cs-detect-name'),
    detectDesc: document.getElementById('cs-detect-desc'),
    detectBadge: document.getElementById('cs-detect-badge'),
    target: document.getElementById('cs-target'),
    stats: document.getElementById('cs-stats'),
    tableHead: document.getElementById('cs-table-head'),
    tableBody: document.getElementById('cs-table-body'),
    run: document.getElementById('cs-run'),
    result: document.getElementById('cs-result'),
    sample: document.getElementById('cs-sample'),
    beforeText: document.getElementById('cs-before-text'),
    beforeBadge: document.getElementById('cs-before-badge'),
  };

  bindDropzone(els.drop, els.input, (files) => loadFile(files[0]), { single: true });
  els.change.addEventListener('click', () => els.input.click());
  els.run.addEventListener('click', downloadResult);
  if (els.sample) {
    els.sample.addEventListener('click', () => {
      loadFile(buildSampleEuckrFile());
    });
  }

  els.target.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg');
    if (!btn) return;
    els.target.querySelectorAll('.seg').forEach((b) => {
      const on = b === btn;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (state) {
      state.target = btn.dataset.target === 'utf8' ? 'utf8' : 'utf8bom';
      hideResult(els.result);
      prepareOutput();
    }
  });
}

function humanError(err) {
  const msg = String(err?.message || err || '알 수 없는 오류');
  return msg;
}

function countHangul(text) {
  const m = text.match(/[\uAC00-\uD7A3]/g);
  return m ? m.length : 0;
}

function countSuspicious(text) {
  // UTF-8을 다른 인코딩으로 잘못 읽었을 때 흔히 보이는 라틴 확장 문자·대체 문자
  const m = text.match(/[\u0080-\u00FF\uFFFD]/g);
  return m ? m.length : 0;
}

function decodeStrict(bytes, enc) {
  try {
    return new TextDecoder(enc, { fatal: true }).decode(bytes);
  } catch (_) {
    return null;
  }
}

/**
 * 인코딩을 감지합니다.
 * 반환: { key, label, text, hadBom, bomChars, description }
 */
export function detectEncoding(bytes) {
  // 1) BOM 확인
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const text = new TextDecoder('utf-8').decode(bytes.subarray(3));
    return {
      key: 'utf-8-bom', label: 'UTF-8 (BOM 있음)', text, hadBom: true, bomChars: 1,
      description: '이미 UTF-8 BOM이 붙어 있어요. 엑셀에서 더블클릭해 바로 열 때 한글이 깨지지 않는 상태입니다.',
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
    return {
      key: 'utf-16le', label: 'UTF-16 LE', text, hadBom: true, bomChars: 1,
      description: 'UTF-16으로 저장된 파일이에요. UTF-8 BOM CSV로 바꾸면 엑셀이나 다른 프로그램에서도 열립니다.',
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
    return {
      key: 'utf-16be', label: 'UTF-16 BE', text, hadBom: true, bomChars: 1,
      description: 'UTF-16으로 저장된 파일이에요. UTF-8 BOM CSV로 바꾸면 엑셀이나 다른 프로그램에서도 열립니다.',
    };
  }

  // 2) UTF-8로 엄격하게 읽어 봅니다.
  const utf8 = decodeStrict(bytes, 'utf-8');
  const euckr = decodeStrict(bytes, 'euc-kr'); // CP949(확장 완성형) 포함

  if (utf8 !== null) {
    const hangul8 = countHangul(utf8);
    const susp8 = countSuspicious(utf8);
    // UTF-8이지만 다른 인코딩으로 잘못 저장된 '모지바케'처럼 보이는 경우에만 EUC-KR을 검토
    if (euckr !== null && hangul8 === 0 && susp8 > 8) {
      const hangulKr = countHangul(euckr);
      if (hangulKr > 0 && hangulKr > susp8) {
        return {
          key: 'euc-kr', label: 'EUC-KR (CP949)', text: euckr, hadBom: false, bomChars: 0,
          description: 'EUC-KR(CP949)로 저장된 파일이에요. UTF-8 BOM으로 바꾸면 엑셀에서 더블클릭해 바로 열 때도 한글이 깨지지 않습니다.',
        };
      }
    }
    return {
      key: 'utf-8', label: 'UTF-8 (BOM 없음)', text: utf8, hadBom: false, bomChars: 0,
      description: 'BOM이 없어 엑셀에서 더블클릭해 바로 열면 CP949로 잘못 읽고 한글이 깨질 수 있는 파일이에요. BOM을 붙이면 엑셀에서 바로 열 때도 UTF-8로 인식됩니다.',
    };
  }

  if (euckr !== null) {
    return {
      key: 'euc-kr', label: 'EUC-KR (CP949)', text: euckr, hadBom: false, bomChars: 0,
      description: 'EUC-KR(CP949)로 저장된 파일이에요. UTF-8 BOM으로 바꾸면 엑셀에서 더블클릭해 바로 열 때도 한글이 깨지지 않습니다.',
    };
  }

  // 3) 마지막 수단: UTF-8로 읽되 깨진 글자는 대체 문자로 표시
  const text = new TextDecoder('utf-8').decode(bytes);
  return {
    key: 'unknown', label: '알 수 없는 인코딩', text, hadBom: false, bomChars: 0,
    description: '인코딩을 정확히 알아내지 못했어요. 깨진 글자가 보이면 원본 파일을 다른 이름으로 저장한 뒤 다시 시도해 주세요.',
  };
}

/** 간단한 CSV 파서 (따옴표로 감싼 쉼표·줄바꿈 처리) */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  // 완전히 빈 마지막 행은 제거
  while (rows.length && rows[rows.length - 1].every((c) => c === '')) rows.pop();
  return rows;
}

async function loadFile(file) {
  if (!file) return;
  if (!/\.(csv|tsv|txt)$/i.test(file.name) && !/text\/(csv|plain|tab-separated-values)/i.test(file.type || '')) {
    showToast('CSV · TXT 파일만 불러올 수 있습니다.');
    return;
  }
  if (file.size > 30 * 1024 * 1024) {
    showToast('30MB 이하의 CSV 파일을 권장합니다.');
    return;
  }

  showBusy('CSV 파일을 읽는 중입니다…', file.name);
  try {
    const bytes = await readFileAsBytes(file);
    const info = detectEncoding(bytes);
    state = {
      name: file.name, size: file.size, bytes,
      encoding: info.label, encodingKey: info.key, text: info.text,
      hadBom: info.hadBom, description: info.description,
      target: els.target.querySelector('.seg.active')?.dataset.target === 'utf8' ? 'utf8' : 'utf8bom',
      output: null,
    };

    els.drop.hidden = true;
    els.workspace.hidden = false;
    els.fileName.textContent = file.name;
    els.fileMeta.textContent = `${formatBytes(file.size)} · ${info.label} 감지됨`;
    els.detectName.textContent = info.label;
    els.detectDesc.textContent = info.description;
    els.detectBadge.textContent = info.key === 'utf-8-bom' && state.target === 'utf8bom' ? '이미 정상' : '변환 필요';
    els.detectBadge.classList.toggle('ok', info.key === 'utf-8-bom');
    hideResult(els.result);

    prepareOutput();
    renderPreview();
    showToast(`CSV를 불러왔습니다 — ${info.label} 감지`);
    trackToolUse('csv-fix');
  } catch (err) {
    console.error(err);
    showToast(humanError(err));
  } finally {
    hideBusy();
  }
}

function prepareOutput() {
  if (!state) return;
  const text = state.text;
  const enc = new TextEncoder(); // 항상 UTF-8
  let outBytes = enc.encode(text);
  if (state.target === 'utf8bom') {
    const withBom = new Uint8Array(outBytes.length + 3);
    withBom.set([0xef, 0xbb, 0xbf], 0);
    withBom.set(outBytes, 3);
    outBytes = withBom;
  }
  state.output = outBytes;

  const rows = parseCsv(text);
  const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  els.stats.innerHTML = '';
  const items = [
    ['원본 크기', formatBytes(state.size)],
    ['변환 후 크기', formatBytes(outBytes.length)],
    ['행 수', `${rows.length}행`],
    ['열 수', `${cols}열`],
    ['저장 형식', state.target === 'utf8bom' ? 'UTF-8 + BOM (엑셀 권장)' : 'UTF-8 (BOM 없음)'],
  ];
  for (const [k, v] of items) {
    const d = document.createElement('div');
    d.className = 'stat-tile';
    const kk = document.createElement('span');
    kk.textContent = k;
    const vv = document.createElement('strong');
    vv.textContent = v;
    d.append(kk, vv);
    els.stats.appendChild(d);
  }

  els.run.textContent = state.target === 'utf8bom' ? 'UTF-8 BOM CSV로 저장 · 다운로드' : 'UTF-8 CSV로 저장 · 다운로드';
  if (state.encodingKey === 'utf-8-bom' && state.target === 'utf8bom') {
    els.detectBadge.textContent = '이미 정상';
    els.detectBadge.classList.add('ok');
  } else {
    els.detectBadge.textContent = '변환 준비됨';
    els.detectBadge.classList.remove('ok');
  }
}

/** 원본 바이트를 UTF-8로 그대로 읽었을 때의 모습(변환 전 미리보기) */
function renderBeforePreview() {
  if (!els.beforeText) return;
  let before;
  if (state.encodingKey === 'utf-8-bom') {
    before = new TextDecoder('utf-8').decode(state.bytes.subarray(3));
  } else if (state.encodingKey === 'utf-16le') {
    before = new TextDecoder('utf-16le').decode(state.bytes.subarray(2));
  } else if (state.encodingKey === 'utf-16be') {
    before = new TextDecoder('utf-16be').decode(state.bytes.subarray(2));
  } else {
    before = new TextDecoder('utf-8').decode(state.bytes);
  }
  const lines = before.split(/\r\n|\n|\r/).filter((l, i, a) => !(i === a.length - 1 && l === ''));
  const shown = lines.slice(0, PREVIEW_ROWS);
  const broken = state.encodingKey === 'euc-kr' || state.encodingKey === 'utf-16le' || state.encodingKey === 'utf-16be' || state.encodingKey === 'unknown';
  els.beforeText.textContent = shown.join('\n') + (lines.length > PREVIEW_ROWS ? `\n… (총 ${lines.length}행 중 앞 ${PREVIEW_ROWS}행)` : '');
  els.beforeText.classList.toggle('ok', !broken);
  if (els.beforeBadge) {
    if (state.encodingKey === 'euc-kr') els.beforeBadge.textContent = 'EUC-KR(CP949) 원본 — UTF-8로 읽으면 위처럼 깨집니다';
    else if (state.encodingKey === 'utf-8') els.beforeBadge.textContent = 'UTF-8(BOM 없음) — 글자는 정상, 엑셀에서 BOM이 없어 깨질 수 있음';
    else if (state.encodingKey === 'utf-8-bom') els.beforeBadge.textContent = 'UTF-8(BOM 있음) — 이미 정상';
    else if (state.encodingKey === 'utf-16le' || state.encodingKey === 'utf-16be') els.beforeBadge.textContent = 'UTF-16 원본 — UTF-8로 읽으면 깨집니다';
    else els.beforeBadge.textContent = '인코딩을 알아내지 못한 원본';
  }
}

function renderPreview() {
  if (!state) return;
  renderBeforePreview();
  const rows = parseCsv(state.text).slice(0, PREVIEW_ROWS);
  const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const showCols = Math.min(PREVIEW_COLS, cols);

  els.tableHead.innerHTML = '';
  els.tableBody.innerHTML = '';

  const hr = document.createElement('tr');
  for (let c = 0; c < showCols; c++) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = `${String.fromCharCode(65 + (c % 26))}열`;
    hr.appendChild(th);
  }
  if (cols > showCols) {
    const th = document.createElement('th');
    th.textContent = '…';
    hr.appendChild(th);
  }
  els.tableHead.appendChild(hr);

  rows.forEach((row) => {
    const tr = document.createElement('tr');
    for (let c = 0; c < showCols; c++) {
      const td = document.createElement('td');
      td.textContent = row[c] ?? '';
      td.title = row[c] ?? '';
      tr.appendChild(td);
    }
    if (cols > showCols) {
      const td = document.createElement('td');
      td.textContent = `+${cols - showCols}열`;
      td.className = 'more-cell';
      tr.appendChild(td);
    }
    els.tableBody.appendChild(tr);
  });
}

async function downloadResult() {
  if (!state || !state.output) return;
  try {
    const ext = /\.tsv$/i.test(state.name) ? 'tsv' : 'csv';
    const suffix = state.target === 'utf8bom' ? '_UTF-8BOM' : '_UTF-8';
    const filename = sanitizeFilename(`${baseName(state.name)}${suffix}.${ext}`) || `변환본${suffix}.${ext}`;
    const blob = new Blob([state.output], { type: 'text/csv;charset=utf-8' });

    renderResult(els.result, {
      ok: true,
      title: state.target === 'utf8bom' ? '엑셀용 UTF-8 BOM CSV가 준비되었습니다' : 'UTF-8 CSV가 준비되었습니다',
      meta: `${filename} · ${formatBytes(state.size)} → ${formatBytes(blob.size)} · ${state.encoding} → ${state.target === 'utf8bom' ? 'UTF-8 + BOM' : 'UTF-8'}`,
      actions: [
        { label: '다시 다운로드', onClick: () => downloadBlob(blob, filename) },
      ],
    });

    downloadBlob(blob, filename);
    showToast('CSV 파일을 저장했습니다 — 이제 엑셀에서 열면 한글이 깨지지 않습니다.');
  } catch (err) {
    console.error(err);
    renderResult(els.result, { ok: false, title: 'CSV를 저장하지 못했습니다', meta: humanError(err) });
  }
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initCsvFix();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] CSV 한글 깨짐 복구 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
