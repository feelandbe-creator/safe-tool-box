// =========================================================================
// 글자수 세기 · 공백·줄바꿈·특수문자 정리
//  - 자기소개서 · 블로그 · 상품명 정리에 쓰는 텍스트 다듬기 도구.
//  - 입력한 글은 어디에도 전송되지 않으며 이 브라우저 안에서만 계산합니다.
// =========================================================================

import {
  downloadBlob, clamp, showToast, blockWindowFileDrop,
} from './core.js?v=20261226d';

const MAX_HISTORY = 30;

let els = null;
let historyStack = [];

const SAMPLE_TEXT = `안녕하세요!  좋은 하루 되세요^^

상품명:   무선  청소기  프로   ★특가★  [2026년형]
   배송비 무료!!  문의: 010-1234-5678

•  주요 특징
  - 강력한 흡입력 (최대 220W)
  - 가벼운 무게  1.2kg  ♥
  - 60분 사용 가능`;

export function initTextClean() {
  els = {
    input: document.getElementById('tc-input'),
    chars: document.getElementById('tc-chars'),
    charsNoSpace: document.getElementById('tc-chars-nospace'),
    words: document.getElementById('tc-words'),
    lines: document.getElementById('tc-lines'),
    bytes: document.getElementById('tc-bytes'),
    sentences: document.getElementById('tc-sentences'),
    goal: document.getElementById('tc-goal'),
    goalStatus: document.getElementById('tc-goal-status'),
    specialMode: document.getElementById('tc-special-mode'),
    trim: document.getElementById('tc-trim'),
    blank: document.getElementById('tc-blank'),
    join: document.getElementById('tc-join'),
    special: document.getElementById('tc-special'),
    all: document.getElementById('tc-all'),
    undo: document.getElementById('tc-undo'),
    copy: document.getElementById('tc-copy'),
    download: document.getElementById('tc-download'),
    clear: document.getElementById('tc-clear'),
    sample: document.getElementById('tc-sample'),
  };

  els.input.addEventListener('input', () => {
    updateStats();
    updateUndoUi();
  });
  els.goal.addEventListener('input', updateGoal);

  els.trim.addEventListener('click', () => applyTransform(cleanSpaces, '중복 공백을 정리했습니다.'));
  els.blank.addEventListener('click', () => applyTransform(removeBlankLines, '빈 줄을 제거했습니다.'));
  els.join.addEventListener('click', () => applyTransform(joinLines, '줄바꿈을 공백으로 합쳤습니다.'));
  els.special.addEventListener('click', () => {
    const onlyAlnum = els.specialMode.value === 'alnum';
    applyTransform((t) => removeSpecial(t, onlyAlnum),
      onlyAlnum ? '글자·숫자·공백만 남겼습니다.' : '특수문자·이모지를 제거했습니다.');
  });
  els.all.addEventListener('click', () => applyTransform((t) => {
    const onlyAlnum = els.specialMode.value === 'alnum';
    return cleanSpaces(removeSpecial(removeBlankLines(t), onlyAlnum));
  }, '공백 · 빈 줄 · 특수문자를 한 번에 정리했습니다.'));

  els.undo.addEventListener('click', undo);
  els.copy.addEventListener('click', copyText);
  els.download.addEventListener('click', downloadText);
  els.clear.addEventListener('click', () => {
    if (!els.input.value) return;
    pushHistory();
    els.input.value = '';
    updateStats();
    updateUndoUi();
    hideGoalStatus();
    showToast('입력한 내용을 지웠습니다. (실행취소로 되돌릴 수 있어요)');
  });
  els.sample.addEventListener('click', () => {
    pushHistory();
    els.input.value = SAMPLE_TEXT;
    updateStats();
    updateUndoUi();
    showToast('예시 문장을 넣었습니다. 정리 버튼을 눌러 보세요.');
  });

  updateStats();
  updateUndoUi();
}

// ----------------------------- 텍스트 변환 규칙 -----------------------------

/** 줄마다 앞뒤 공백 제거 + 연속된 공백(스페이스·탭·전각 공백)을 한 칸으로 */
function cleanSpaces(text) {
  return text.split(/\r?\n/)
    .map((line) => line.replace(/[ \t\u00A0\u3000]+/g, ' ').trim())
    .join('\n');
}

/** 공백만 있는 줄(빈 줄)을 모두 제거 */
function removeBlankLines(text) {
  return text.split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .join('\n');
}

/** 모든 줄바꿈을 한 칸 공백으로 합치기 */
function joinLines(text) {
  return text.replace(/[ \t\u00A0\u3000]*\r?\n+[ \t\u00A0\u3000]*/g, ' ').replace(/ {2,}/g, ' ').trim();
}

/** 특수문자·이모지 제거. onlyAlnum=true면 한글·영문·숫자·공백만 남김 */
function removeSpecial(text, onlyAlnum) {
  if (onlyAlnum) {
    return text.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9\s]/g, '');
  }
  // 기본 문장부호와 자주 쓰는 기호(·…~%&+:/()[]-.,!?'")는 남기고 이모지·장식 기호 제거
  return text.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9\s.,?!'"()[\]{}\-~%&+:/·…]/g, '')
    .replace(/[ \t]{2,}/g, ' ');
}

function pushHistory() {
  historyStack.push(els.input.value);
  if (historyStack.length > MAX_HISTORY) historyStack.shift();
}

function applyTransform(fn, message) {
  const before = els.input.value;
  if (!before) {
    showToast('먼저 정리할 글을 입력해 주세요.');
    els.input.focus();
    return;
  }
  const after = fn(before);
  if (after === before) {
    showToast('바꿀 내용이 없습니다.');
    return;
  }
  pushHistory();
  els.input.value = after;
  updateStats();
  updateUndoUi();
  showToast(message);
}

function undo() {
  if (historyStack.length === 0) return;
  els.input.value = historyStack.pop();
  updateStats();
  updateUndoUi();
  showToast('이전 상태로 되돌렸습니다.');
}

function updateUndoUi() {
  els.undo.disabled = historyStack.length === 0;
}

// ----------------------------- 글자수 계산 -----------------------------

function updateStats() {
  const text = els.input.value;
  const chars = Array.from(text).length;                       // 서로게이트 문자 포함 실제 글자 수
  const noSpace = Array.from(text.replace(/\s/g, '')).length;   // 공백 제외
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;
  const sentences = (text.match(/[.!?。！？]+/g) || []).length;
  const bytes = new TextEncoder().encode(text).length;

  els.chars.textContent = chars.toLocaleString('ko-KR');
  els.charsNoSpace.textContent = noSpace.toLocaleString('ko-KR');
  els.words.textContent = words.toLocaleString('ko-KR');
  els.lines.textContent = lines.toLocaleString('ko-KR');
  els.sentences.textContent = sentences.toLocaleString('ko-KR');
  els.bytes.textContent = `${bytes.toLocaleString('ko-KR')} B`;
  updateGoal();
}

function hideGoalStatus() {
  els.goalStatus.textContent = '목표 글자수를 입력하면 남은 글자 수를 알려드려요.';
  els.goalStatus.classList.remove('over', 'ok');
}

function updateGoal() {
  const raw = els.goal.value.trim();
  if (!raw) {
    hideGoalStatus();
    return;
  }
  const goal = clamp(parseInt(raw, 10) || 0, 0, 1_000_000);
  const current = Array.from(els.input.value).length;
  const diff = goal - current;
  if (diff > 0) {
    els.goalStatus.textContent = `목표 ${goal.toLocaleString('ko-KR')}자까지 ${diff.toLocaleString('ko-KR')}자 남았습니다.`;
    els.goalStatus.classList.remove('over');
    els.goalStatus.classList.add('ok');
  } else if (diff === 0) {
    els.goalStatus.textContent = `목표 ${goal.toLocaleString('ko-KR')}자에 딱 맞았습니다!`;
    els.goalStatus.classList.remove('over');
    els.goalStatus.classList.add('ok');
  } else {
    els.goalStatus.textContent = `목표 ${goal.toLocaleString('ko-KR')}자보다 ${Math.abs(diff).toLocaleString('ko-KR')}자 넘었습니다.`;
    els.goalStatus.classList.add('over');
    els.goalStatus.classList.remove('ok');
  }
}

// ----------------------------- 복사 · 저장 -----------------------------

async function copyText() {
  const text = els.input.value;
  if (!text) {
    showToast('복사할 내용이 없습니다.');
    return;
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      els.input.select();
      if (!document.execCommand('copy')) throw new Error('copy failed');
    }
    showToast('정리한 글을 클립보드에 복사했습니다.');
  } catch (_) {
    try {
      els.input.select();
      document.execCommand('copy');
      showToast('정리한 글을 클립보드에 복사했습니다.');
    } catch (__) {
      showToast('복사하지 못했습니다. 글을 직접 선택해 복사(Ctrl+C)해 주세요.');
    }
  }
}

function downloadText() {
  const text = els.input.value;
  if (!text) {
    showToast('저장할 내용이 없습니다.');
    return;
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, '정리한_텍스트.txt');
  showToast('텍스트 파일(txt)로 저장했습니다 — 다운로드를 시작합니다.');
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initTextClean();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] 글자수 세기 · 텍스트 정리 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
