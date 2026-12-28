// =========================================================================
// 글자수 세기 · 공백·줄바꿈·특수문자 정리
//  - 자기소개서 · 블로그 · 상품명 정리에 쓰는 텍스트 다듬기 도구.
//  - 입력한 글은 어디에도 전송되지 않으며 이 브라우저 안에서만 계산합니다.
// =========================================================================

import {
  downloadBlob, clamp, showToast, blockWindowFileDrop, trackToolUse,
} from './core.js?v=20261228c';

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
    codePoints: document.getElementById('tc-codepoints'),
    utf16: document.getElementById('tc-utf16'),
    countNote: document.getElementById('tc-count-note'),
    countBasis: document.getElementById('tc-count-basis'),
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
  trackToolUse('text-clean');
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
// 20261228c: 글자 수 기준을 '보이는 글자 수(그래핌 클러스터)'로 보완합니다.
//   · '한😀👨‍👩‍👧‍👦' → 보이는 글자 3자(한 · 😀 · 가족 이모지 1개) · 유니코드 코드포인트 9자 · UTF-16 코드 단위 14자.
//   · Intl.Segmenter(그래핌 분할)를 지원하는 브라우저에서는 표준 분할을 쓰고, 미지원 브라우저에서는 자체 폴백으로 셉니다.
//   · 유니코드 코드포인트와 UTF-16 코드 단위는 별도 통계로 함께 보여 줍니다.
const graphemeSegmenter = (() => {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      return new Intl.Segmenter('ko', { granularity: 'grapheme' });
    }
  } catch (_) { /* 아래 폴백을 사용합니다. */ }
  return null;
})();

function isGraphemeExtend(cp) {
  return cp === 0xFE0E || cp === 0xFE0F || cp === 0x20E3
    || (cp >= 0x1F3FB && cp <= 0x1F3FF)            // 피부색 조합 자모
    || (cp >= 0xE0020 && cp <= 0xE007F)            // 태그 문자(국기 세분화)
    || (cp >= 0x0300 && cp <= 0x036F) || (cp >= 0x1AB0 && cp <= 0x1AFF) || (cp >= 0x1DC0 && cp <= 0x1DFF)
    || (cp >= 0x20D0 && cp <= 0x20FF) || (cp >= 0xFE00 && cp <= 0xFE0F) || (cp >= 0x3099 && cp <= 0x309A)
    || (cp >= 0x1160 && cp <= 0x11FF) || (cp >= 0xD7B0 && cp <= 0xD7FF);
}

/** Intl.Segmenter 미지원 브라우저용 그래핌 클러스터 계산(ZWJ 조합·변형 선택자·피부색·국기·결합 문자를 한 글자로 묶음) */
function fallbackGraphemeCount(text) {
  let count = 0;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const cp = text.codePointAt(i);
    i += cp > 0xFFFF ? 2 : 1;
    count += 1;
    // 국기(지역 표시 문자 2개)는 한 글자
    if (cp >= 0x1F1E6 && cp <= 0x1F1FF && i < n) {
      const cp2 = text.codePointAt(i);
      if (cp2 >= 0x1F1E6 && cp2 <= 0x1F1FF) i += 2;
    }
    while (i < n) {
      const c2 = text.codePointAt(i);
      if (isGraphemeExtend(c2)) { i += c2 > 0xFFFF ? 2 : 1; continue; }
      if (c2 === 0x200D) {                          // ZWJ + 이어지는 그림문자를 같은 글자로
        i += 1;
        if (i < n) { const c3 = text.codePointAt(i); i += c3 > 0xFFFF ? 2 : 1; }
        continue;
      }
      break;
    }
  }
  return count;
}

function countGraphemes(text) {
  if (!text) return 0;
  if (graphemeSegmenter) {
    let n = 0;
    for (const _seg of graphemeSegmenter.segment(text)) n += 1;
    return n;
  }
  return fallbackGraphemeCount(text);
}

function updateStats() {
  const text = els.input.value;
  const chars = countGraphemes(text);                                 // 보이는 글자 수(그래핌 클러스터 · 공백 포함)
  const noSpace = countGraphemes(text.replace(/\s/g, ''));            // 공백 제외(같은 기준)
  const codePoints = Array.from(text).length;                         // 유니코드 코드포인트 수
  const utf16 = text.length;                                          // UTF-16 코드 단위 수
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;
  const sentences = (text.match(/[.!?。！？]+/g) || []).length;
  const bytes = new TextEncoder().encode(text).length;

  els.chars.textContent = chars.toLocaleString('ko-KR');
  els.charsNoSpace.textContent = noSpace.toLocaleString('ko-KR');
  if (els.codePoints) els.codePoints.textContent = codePoints.toLocaleString('ko-KR');
  if (els.utf16) els.utf16.textContent = utf16.toLocaleString('ko-KR');
  if (els.countBasis) {
    els.countBasis.textContent = graphemeSegmenter
      ? '계산 기준: 보이는 글자(그래핌 클러스터) · 브라우저 표준 Intl.Segmenter 사용'
      : '계산 기준: 보이는 글자(그래핌 클러스터) · 자체 폴백 계산(이 브라우저는 Intl.Segmenter 미지원)';
  }
  if (els.countNote) {
    // 세 기준(보이는 글자 · 코드포인트 · UTF-16)이 달라지는 글(이모지·ZWJ 조합 등)이 있을 때 안내를 강조합니다.
    els.countNote.classList.toggle('differs', !(chars === codePoints && codePoints === utf16));
  }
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
  const current = countGraphemes(els.input.value);   // 표시되는 '보이는 글자 수'와 같은 기준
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
