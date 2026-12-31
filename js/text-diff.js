// =========================================================================
// 텍스트 · JSON 비교(Diff) & 정리
//  - 두 텍스트를 줄 단위로 비교해 추가(+) · 삭제(−) · 동일 줄을 하이라이트합니다.
//  - JSON 모드: 문법 검증, 키 알파벳순 정렬 · 2칸 들여쓰기 정리 후 비교.
//  - 입력한 내용은 어디에도 전송되지 않으며 이 브라우저 안에서만 처리됩니다.
// =========================================================================

import { showToast, trackToolUse } from './core.js?v=20261231d';

const MAX_DIFF_CELLS = 4_000_000;   // LCS 표 크기 상한 (약 2000줄 × 2000줄)
const MAX_RENDER_ROWS = 2500;

const SAMPLE_TEXT = {
  a: [
    'WorkOnDevice 사용 안내',
    '1. 파일을 선택합니다.',
    '2. 서버로 전송되지 않습니다.',
    '3. 결과를 저장합니다.',
    '문의: j2doc@naver.com',
  ].join('\n'),
  b: [
    'WorkOnDevice 사용 안내',
    '1. 파일을 선택합니다.',
    '2. 브라우저 안에서만 처리됩니다.',
    '3. 결과를 저장합니다.',
    '4. 광고는 파일 처리와 무관합니다.',
    '문의: workondevice.com/contact.html',
  ].join('\n'),
};

const SAMPLE_JSON = {
  a: '{"name":"WorkOnDevice","tools":["pdf-merge","text-clean"],"version":"1.0","count":9}',
  b: '{"count":13,"version":"1.1","tools":["pdf-merge","text-clean","qr-generator"],"name":"WorkOnDevice"}',
};

let els = null;
let mode = 'text';     // 'text' | 'json'
let statusTimer = null;

function initTextDiff() {
  els = {
    mode: document.getElementById('td-mode'),
    sample: document.getElementById('td-sample'),
    swap: document.getElementById('td-swap'),
    clear: document.getElementById('td-clear'),
    sortWrap: document.getElementById('td-sort-wrap'),
    sort: document.getElementById('td-sort'),
    a: document.getElementById('td-a'),
    b: document.getElementById('td-b'),
    aStatus: document.getElementById('td-a-status'),
    bStatus: document.getElementById('td-b-status'),
    aFormat: document.getElementById('td-a-format'),
    bFormat: document.getElementById('td-b-format'),
    run: document.getElementById('td-run'),
    error: document.getElementById('td-error'),
    result: document.getElementById('td-result'),
    added: document.getElementById('td-added'),
    removed: document.getElementById('td-removed'),
    same: document.getElementById('td-same'),
    changed: document.getElementById('td-changed'),
    verdict: document.getElementById('td-verdict'),
    diff: document.getElementById('td-diff'),
  };

  els.mode.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (btn) setMode(btn.dataset.mode);
  });
  els.sample.addEventListener('click', loadSample);
  els.swap.addEventListener('click', swapPanes);
  els.clear.addEventListener('click', clearAll);
  els.run.addEventListener('click', runCompare);
  els.aFormat.addEventListener('click', () => formatPane('a'));
  els.bFormat.addEventListener('click', () => formatPane('b'));

  [els.a, els.b].forEach((ta) => {
    ta.addEventListener('input', () => {
      if (mode === 'json') {
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => { updateJsonStatus('a'); updateJsonStatus('b'); }, 180);
      }
      hideError();
    });
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runCompare();
      }
    });
  });
  els.sort.addEventListener('change', hideError);

  setMode('text');
}

// ----------------------------- JSON 도우미 -----------------------------
// JSON.parse()는 Number.MAX_SAFE_INTEGER(±9,007,199,254,740,991)를 넘는 정수를
// IEEE-754 배정밀도 숫자로 바꾸면서 정밀도를 잃습니다. 예를 들어
// {"id":9007199254740992} 와 {"id":9007199254740993} 이 둘 다 9007199254740992가 됩니다.
// 그래서 이 도구는 숫자를 JS 숫자로 변환하지 않고 "원문 토큰" 그대로 보존하는
// 자체 JSON 파서로 문법을 검증·정리·비교합니다. → 큰 정수도 정확히 다른 값으로 검출합니다.

const MAX_SAFE_INT = 9007199254740991n;

function parseJsonLossless(text) {
  const src = String(text);
  const len = src.length;
  let pos = 0;
  const bigNumbers = [];
  const fail = (msg) => { throw new SyntaxError(`${msg} (위치 ${pos})`); };
  const skipWs = () => {
    while (pos < len) {
      const c = src.charCodeAt(pos);
      if (c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09) pos++;
      else break;
    }
  };
  const parseString = () => {
    pos++; // 여는 큰따옴표
    let out = '';
    while (pos < len) {
      const ch = src[pos];
      if (ch === '"') { pos++; return out; }
      if (ch === '\\') {
        pos++;
        if (pos >= len) fail('Unterminated escape in JSON string');
        const e = src[pos++];
        if (e === '"' || e === '\\' || e === '/') out += e;
        else if (e === 'b') out += '\b';
        else if (e === 'f') out += '\f';
        else if (e === 'n') out += '\n';
        else if (e === 'r') out += '\r';
        else if (e === 't') out += '\t';
        else if (e === 'u') {
          const hex = src.slice(pos, pos + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail('Invalid Unicode escape in JSON string');
          pos += 4;
          out += String.fromCharCode(parseInt(hex, 16));
        } else {
          fail(`Bad escaped character ${JSON.stringify(e)} in JSON string`);
        }
      } else {
        if (ch.charCodeAt(0) < 0x20) fail('Bad control character in JSON string');
        out += ch;
        pos++;
      }
    }
    fail('Unterminated string in JSON');
  };
  const parseNumber = () => {
    const start = pos;
    if (src[pos] === '-') pos++;
    if (pos >= len) fail('Unexpected end of number in JSON');
    if (src[pos] === '0') {
      pos++;
    } else if (src[pos] >= '1' && src[pos] <= '9') {
      while (pos < len && src[pos] >= '0' && src[pos] <= '9') pos++;
    } else {
      fail('Invalid number in JSON');
    }
    let isInteger = true;
    if (src[pos] === '.') {
      isInteger = false;
      pos++;
      if (!(src[pos] >= '0' && src[pos] <= '9')) fail('Unterminated fractional number in JSON');
      while (pos < len && src[pos] >= '0' && src[pos] <= '9') pos++;
    }
    if (src[pos] === 'e' || src[pos] === 'E') {
      isInteger = false;
      pos++;
      if (src[pos] === '+' || src[pos] === '-') pos++;
      if (!(src[pos] >= '0' && src[pos] <= '9')) fail('Exponent part is missing a number in JSON');
      while (pos < len && src[pos] >= '0' && src[pos] <= '9') pos++;
    }
    const raw = src.slice(start, pos);   // ← 숫자 원문 토큰을 그대로 보존합니다.
    if (isInteger) {
      try {
        const big = BigInt(raw);
        if (big > MAX_SAFE_INT || big < -MAX_SAFE_INT) bigNumbers.push(raw);
      } catch (_) { /* ignore */ }
    }
    return { type: 'number', raw };
  };
  const parseObject = () => {
    pos++; // {
    const map = new Map();
    skipWs();
    if (src[pos] === '}') { pos++; return { type: 'object', entries: [] }; }
    while (true) {
      skipWs();
      if (src[pos] !== '"') fail('Expected double-quoted property name in JSON');
      const key = parseString();
      skipWs();
      if (src[pos] !== ':') fail("Expected ':' after property name in JSON");
      pos++;
      const val = parseValue();
      map.set(key, val);   // 같은 키가 다시 나오면 마지막 값이 이깁니다(JSON.parse와 동일).
      skipWs();
      if (src[pos] === ',') { pos++; continue; }
      if (src[pos] === '}') { pos++; break; }
      fail("Expected ',' or '}' after property value in JSON");
    }
    return { type: 'object', entries: [...map.entries()] };
  };
  const parseArray = () => {
    pos++; // [
    const items = [];
    skipWs();
    if (src[pos] === ']') { pos++; return { type: 'array', items }; }
    while (true) {
      items.push(parseValue());
      skipWs();
      if (src[pos] === ',') { pos++; continue; }
      if (src[pos] === ']') { pos++; break; }
      fail("Expected ',' or ']' after array element in JSON");
    }
    return { type: 'array', items };
  };
  const parseValue = () => {
    skipWs();
    if (pos >= len) fail('Unexpected end of JSON input');
    const ch = src[pos];
    if (ch === '{') return parseObject();
    if (ch === '[') return parseArray();
    if (ch === '"') return { type: 'string', value: parseString() };
    if (ch === '-' || (ch >= '0' && ch <= '9')) return parseNumber();
    if (src.startsWith('true', pos)) { pos += 4; return { type: 'boolean', value: true }; }
    if (src.startsWith('false', pos)) { pos += 5; return { type: 'boolean', value: false }; }
    if (src.startsWith('null', pos)) { pos += 4; return { type: 'null' }; }
    fail(`Unexpected token ${JSON.stringify(ch)} in JSON`);
  };

  const node = parseValue();
  skipWs();
  if (pos < len) fail('Unexpected non-whitespace character after JSON');
  return { node, bigNumbers };
}

/** 보존한 AST를 2칸 들여쓰기 JSON 문자열로 되돌립니다. (숫자는 원문 그대로) */
function stringifyJsonLossless(node, sortKeys) {
  const fmt = (n, depth) => {
    if (n.type === 'object') {
      if (!n.entries.length) return '{}';
      const entries = sortKeys
        ? [...n.entries].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
        : n.entries;
      const pad = '  '.repeat(depth + 1);
      return `{\n${entries.map(([k, v]) => `${pad}${JSON.stringify(k)}: ${fmt(v, depth + 1)}`).join(',\n')}\n${'  '.repeat(depth)}}`;
    }
    if (n.type === 'array') {
      if (!n.items.length) return '[]';
      const pad = '  '.repeat(depth + 1);
      return `[\n${n.items.map((v) => `${pad}${fmt(v, depth + 1)}`).join(',\n')}\n${'  '.repeat(depth)}]`;
    }
    if (n.type === 'string') return JSON.stringify(n.value);
    if (n.type === 'number') return n.raw;          // ← 원문 숫자 토큰 그대로 출력
    if (n.type === 'boolean') return n.value ? 'true' : 'false';
    return 'null';
  };
  return fmt(node, 0);
}

function validateJson(text) {
  try {
    const { node, bigNumbers } = parseJsonLossless(text);
    return { ok: true, node, bigNumbers };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

function jsonTypeLabel(node) {
  if (node.type === 'array') return `배열 ${node.items.length}개`;
  if (node.type === 'object') return `객체 ${node.entries.length}개 키`;
  return '기본 값';
}

function normalizeJson(text, sortKeys) {
  const res = validateJson(text);
  if (!res.ok) return res;
  return { ok: true, node: res.node, bigNumbers: res.bigNumbers, text: stringifyJsonLossless(res.node, sortKeys) };
}

function setStatus(el, text, cls) {
  el.textContent = text;
  el.classList.remove('ok', 'err');
  if (cls) el.classList.add(cls);
}

function updateBigIntNote() {
  const el = document.getElementById('td-bigint');
  if (!el) return;
  if (mode !== 'json') { el.hidden = true; el.textContent = ''; return; }
  const ra = validateJson(els.a.value);
  const rb = validateJson(els.b.value);
  const nums = [...(ra.ok ? ra.bigNumbers : []), ...(rb.ok ? rb.bigNumbers : [])];
  const uniq = [...new Set(nums)];
  if (!uniq.length) { el.hidden = true; el.textContent = ''; return; }
  el.hidden = false;
  el.textContent = `정밀도 안내: JS Number.MAX_SAFE_INTEGER(±9,007,199,254,740,991)를 넘는 큰 정수가 ${uniq.length}개 있습니다(예: ${uniq[0]}). `
    + '일반 JSON.parse()는 이 값을 반올림해 정밀도를 잃지만, 이 도구는 숫자 원문을 그대로 보존해 비교하므로 다른 값은 정확히 “다름”으로 표시합니다.';
}

function updateJsonStatus(which) {
  const ta = which === 'a' ? els.a : els.b;
  const el = which === 'a' ? els.aStatus : els.bStatus;
  if (mode !== 'json') return;
  const text = ta.value;
  if (!text.trim()) {
    setStatus(el, 'JSON 입력 대기', '');
    updateBigIntNote();
    return;
  }
  const res = validateJson(text);
  if (res.ok) {
    setStatus(el, `유효한 JSON · ${jsonTypeLabel(res.node)}`, 'ok');
  } else {
    setStatus(el, `JSON 오류: ${res.error}`, 'err');
  }
  updateBigIntNote();
}

// ----------------------------- 모드 · 동작 -----------------------------

function setMode(next) {
  if (!['text', 'json'].includes(next)) return;
  mode = next;
  els.mode.querySelectorAll('button[data-mode]').forEach((b) => {
    const on = b.dataset.mode === mode;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const json = mode === 'json';
  els.sortWrap.hidden = !json;
  els.aFormat.hidden = !json;
  els.bFormat.hidden = !json;
  els.aStatus.hidden = !json;
  els.bStatus.hidden = !json;
  els.a.placeholder = json ? 'JSON을 붙여 넣으세요. 예: {"name":"WorkOnDevice","count":13}' : '비교할 원본 텍스트를 붙여 넣으세요.';
  els.b.placeholder = json ? '비교할 다른 JSON을 붙여 넣으세요.' : '비교할 변경 후 텍스트를 붙여 넣으세요.';
  if (json) { updateJsonStatus('a'); updateJsonStatus('b'); }
  else updateBigIntNote();
  hideError();
  els.result.hidden = true;
}

function loadSample() {
  if (mode === 'json') {
    els.a.value = SAMPLE_JSON.a;
    els.b.value = SAMPLE_JSON.b;
    els.sort.checked = true;
    updateJsonStatus('a');
    updateJsonStatus('b');
    showToast('JSON 예시를 넣었습니다. ‘비교하기’를 눌러 보세요.');
  } else {
    els.a.value = SAMPLE_TEXT.a;
    els.b.value = SAMPLE_TEXT.b;
    showToast('텍스트 예시를 넣었습니다. ‘비교하기’를 눌러 보세요.');
  }
  hideError();
  els.result.hidden = true;
}

function swapPanes() {
  const a = els.a.value;
  els.a.value = els.b.value;
  els.b.value = a;
  if (mode === 'json') { updateJsonStatus('a'); updateJsonStatus('b'); }
  showToast('원본(A)과 변경 후(B)를 바꿨습니다.');
  if (!els.result.hidden || !els.error.hidden) runCompare();
}

function clearAll() {
  if (mode === 'json') { els.a.value = ''; els.b.value = ''; }
  else { els.a.value = ''; els.b.value = ''; }
  if (mode === 'json') { updateJsonStatus('a'); updateJsonStatus('b'); }
  hideError();
  els.result.hidden = true;
  els.diff.innerHTML = '';
  els.a.focus();
  showToast('입력한 내용을 지웠습니다.');
}

function formatPane(which) {
  const ta = which === 'a' ? els.a : els.b;
  const label = which === 'a' ? '원본(A)' : '변경 후(B)';
  if (!ta.value.trim()) {
    showToast(`${label}에 정리할 JSON을 입력해 주세요.`);
    return;
  }
  const res = normalizeJson(ta.value, true);
  if (!res.ok) {
    updateJsonStatus(which);
    showToast(`${label} JSON 문법 오류: ${res.error}`);
    return;
  }
  ta.value = res.text;
  updateJsonStatus(which);
  hideError();
  showToast(`${label} JSON을 키 알파벳순으로 정렬하고 2칸 들여쓰기로 정리했습니다.`);
}

function hideError() {
  els.error.hidden = true;
  els.error.textContent = '';
}

function showError(text) {
  els.error.hidden = false;
  els.error.textContent = text;
  els.result.hidden = true;
}

// ----------------------------- 줄 단위 Diff (LCS) -----------------------------

/**
 * 두 줄 배열을 비교해 [{op:'same'|'add'|'del', a:number|null, b:number|null, text:string}] 반환.
 *  - 앞·뒤의 공통 부분을 먼저 잘라내고, 가운데만 LCS DP로 비교합니다.
 */
function computeDiff(aLines, bLines) {
  const rows = [];
  const minLen = Math.min(aLines.length, bLines.length);
  let start = 0;
  while (start < minLen && aLines[start] === bLines[start]) start++;
  let endA = aLines.length;
  let endB = bLines.length;
  while (endA > start && endB > start && aLines[endA - 1] === bLines[endB - 1]) { endA--; endB--; }

  for (let i = 0; i < start; i++) rows.push({ op: 'same', a: i + 1, b: i + 1, text: aLines[i] });

  const n = endA - start;
  const m = endB - start;
  if (n > 0 && m > 0) {
    if (n * m <= MAX_DIFF_CELLS) {
      const W = m + 1;
      const dp = new Uint32Array((n + 1) * W);
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          if (aLines[start + i] === bLines[start + j]) dp[i * W + j] = dp[(i + 1) * W + j + 1] + 1;
          else dp[i * W + j] = Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
        }
      }
      let i = 0;
      let j = 0;
      while (i < n && j < m) {
        if (aLines[start + i] === bLines[start + j]) {
          rows.push({ op: 'same', a: start + i + 1, b: start + j + 1, text: aLines[start + i] });
          i++; j++;
        } else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) {
          rows.push({ op: 'del', a: start + i + 1, b: null, text: aLines[start + i] });
          i++;
        } else {
          rows.push({ op: 'add', a: null, b: start + j + 1, text: bLines[start + j] });
          j++;
        }
      }
      for (; i < n; i++) rows.push({ op: 'del', a: start + i + 1, b: null, text: aLines[start + i] });
      for (; j < m; j++) rows.push({ op: 'add', a: null, b: start + j + 1, text: bLines[start + j] });
    } else {
      // 아주 큰 입력: 가운데는 삭제 → 추가 순으로 단순 표시
      for (let i = 0; i < n; i++) rows.push({ op: 'del', a: start + i + 1, b: null, text: aLines[start + i] });
      for (let j = 0; j < m; j++) rows.push({ op: 'add', a: null, b: start + j + 1, text: bLines[start + j] });
    }
  } else if (n > 0) {
    for (let i = 0; i < n; i++) rows.push({ op: 'del', a: start + i + 1, b: null, text: aLines[start + i] });
  } else if (m > 0) {
    for (let j = 0; j < m; j++) rows.push({ op: 'add', a: null, b: start + j + 1, text: bLines[start + j] });
  }

  for (let k = 0; k < aLines.length - endA; k++) {
    rows.push({ op: 'same', a: endA + k + 1, b: endB + k + 1, text: aLines[endA + k] });
  }
  return rows;
}

function splitLines(text) {
  if (text === '') return [];
  return text.split('\n').map((line) => line.replace(/\r$/, ''));
}

function renderDiff(rows) {
  const host = els.diff;
  host.innerHTML = '';
  const frag = document.createDocumentFragment();
  const limit = Math.min(rows.length, MAX_RENDER_ROWS);
  for (let i = 0; i < limit; i++) {
    const r = rows[i];
    const row = document.createElement('div');
    row.className = `td-row ${r.op}`;
    row.setAttribute('role', 'row');

    const oldLn = document.createElement('span');
    oldLn.className = 'td-ln old';
    oldLn.textContent = r.a == null ? '' : String(r.a);

    const newLn = document.createElement('span');
    newLn.className = 'td-ln new';
    newLn.textContent = r.b == null ? '' : String(r.b);

    const sign = document.createElement('span');
    sign.className = 'td-sign';
    sign.textContent = r.op === 'add' ? '+' : r.op === 'del' ? '−' : '';

    const txt = document.createElement('span');
    txt.className = 'td-text';
    txt.textContent = r.text === '' ? ' ' : r.text;

    row.append(oldLn, newLn, sign, txt);
    frag.appendChild(row);
  }
  if (rows.length > limit) {
    const more = document.createElement('div');
    more.className = 'td-row td-more';
    more.textContent = `… 표시하지 않은 줄 ${rows.length - limit}줄이 더 있습니다.`;
    frag.appendChild(more);
  }
  host.appendChild(frag);
}

function showResult(rows, label) {
  let added = 0, removed = 0, same = 0;
  for (const r of rows) {
    if (r.op === 'add') added++;
    else if (r.op === 'del') removed++;
    else same++;
  }
  els.added.textContent = String(added);
  els.removed.textContent = String(removed);
  els.same.textContent = String(same);
  els.changed.textContent = String(added + removed);

  if (added === 0 && removed === 0) {
    els.verdict.textContent = `${label}두 내용이 같습니다 (${same}줄 동일)`;
  } else {
    els.verdict.textContent = `${label}차이가 있습니다 — 추가 ${added}줄 · 삭제 ${removed}줄`;
  }
  renderDiff(rows);
  els.result.hidden = false;
}

function runCompare() {
  if (!els) return;
  hideError();

  if (mode === 'text') {
    const av = els.a.value;
    const bv = els.b.value;
    if (!av && !bv) {
      showError('비교할 텍스트를 입력해 주세요. ‘예시 넣기’를 눌러 예시로 먼저 시험해 볼 수도 있습니다.');
      return;
    }
    const rows = computeDiff(splitLines(av), splitLines(bv));
    showResult(rows, '');
    trackToolUse('text-diff');
    return;
  }

  // JSON 모드 — 먼저 문법 검증
  const ra = validateJson(els.a.value);
  const rb = validateJson(els.b.value);
  updateJsonStatus('a');
  updateJsonStatus('b');
  const problems = [];
  if (!els.a.value.trim()) problems.push('원본(A) JSON이 비어 있습니다.');
  else if (!ra.ok) problems.push(`원본(A) JSON 문법 오류: ${ra.error}`);
  if (!els.b.value.trim()) problems.push('변경 후(B) JSON이 비어 있습니다.');
  else if (!rb.ok) problems.push(`변경 후(B) JSON 문법 오류: ${rb.error}`);
  if (problems.length) {
    showError(`JSON 문법 오류가 있어 비교할 수 없습니다.\n${problems.join('\n')}`);
    return;
  }

  const sortKeys = els.sort.checked;
  const na = normalizeJson(els.a.value, sortKeys);
  const nb = normalizeJson(els.b.value, sortKeys);
  const rows = computeDiff(splitLines(na.text), splitLines(nb.text));
  showResult(rows, sortKeys ? 'JSON(키 정렬 기준) ' : 'JSON ');
  trackToolUse('text-diff');
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  initTextDiff();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] 텍스트 · JSON 비교 · 정리 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
