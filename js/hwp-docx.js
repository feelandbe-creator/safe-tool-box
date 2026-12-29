// =========================================================================
// HWP·HWPX → DOCX 변환 (WorkOnDevice 15번째 도구)
//  - 핵심 변환 로직은 ./hwp-docx-engine.js (100% 로컬 · 자체 구현 · 외부 라이브러리 없음)
//  - .hwpx(KS X 6101 OWPML) · .hwp(한글 5.0 바이너리) → 워드(.docx) OOXML
//  - 변환 결과 요약 카드: 변환된 문단·표·이미지 수 + 누락·단순화된 항목의 건수와 사유
//  - 외부 전송 없음: ZIP 해제·압축 해제는 브라우저 내장 DecompressionStream, 나머지는 순수 JS
// =========================================================================

import { convertToDocx } from './hwp-docx-engine.js?v=20261229b';
import {
  downloadBlob, formatBytes, showToast, renderResult, hideResult,
  bindDropzone, blockWindowFileDrop, buildZipBlob, baseName, trackToolUse,
} from './core.js?v=20261229b';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

let els = null;
let state = null;       // { srcName, kind, fileSize, docxBlob, stats, warnings, model }
let previewUrls = [];

export function initHwpDocx() {
  els = {
    drop: document.getElementById('hd-drop'),
    input: document.getElementById('hd-input'),
    sampleHwpx: document.getElementById('hd-sample-hwpx'),
    sampleHwp: document.getElementById('hd-sample-hwp'),
    status: document.getElementById('hd-status'),
    guide: document.getElementById('hd-guide'),
    guideTitle: document.getElementById('hd-guide-title'),
    guideText: document.getElementById('hd-guide-text'),
    workspace: document.getElementById('hd-workspace'),
    stats: document.getElementById('hd-stats'),
    summary: document.getElementById('hd-summary'),
    preview: document.getElementById('hd-preview'),
    download: document.getElementById('hd-download'),
    result: document.getElementById('hd-result'),
  };

  bindDropzone(els.drop, els.input, (files) => handleFile(files[0]), { single: true });

  els.sampleHwpx.addEventListener('click', () => loadSample('samples/sample.hwpx', 'sample.hwpx'));
  els.sampleHwp.addEventListener('click', () => loadSample('samples/sample.hwp', 'sample.hwp'));
  els.download.addEventListener('click', downloadDocx);
}

async function loadSample(path, name) {
  setStatus('샘플 불러오는 중…');
  try {
    const res = await fetch(path);
    if (!res.ok) throw new Error('샘플 파일을 불러오지 못했습니다.');
    const blob = await res.blob();
    await handleFile(new File([blob], name, { type: 'application/octet-stream' }));
  } catch (err) {
    setStatus(`⚠️ ${err.message}`);
    showToast(err.message);
  }
}

function setStatus(text) {
  if (els?.status) els.status.textContent = text;
}

function showGuide(title, text) {
  if (!els.guide) return;
  els.guideTitle.textContent = title;
  els.guideText.textContent = text;
  els.guide.hidden = false;
}

function hideGuide() { if (els?.guide) els.guide.hidden = true; }

function resetPreviewUrls() {
  for (const u of previewUrls) { try { URL.revokeObjectURL(u); } catch (_) { /* ignore */ } }
  previewUrls = [];
}

async function handleFile(file) {
  if (!file) return;
  hideGuide();
  if (els.workspace) els.workspace.hidden = true;
  hideResult(els.result);
  resetPreviewUrls();
  state = null;

  const name = String(file.name || '');
  if (!/\.(hwpx|hwp)$/i.test(name)) {
    setStatus('');
    showGuide('한글 문서(.hwp · .hwpx)만 변환할 수 있습니다.',
      '한글(.hwp·.hwpx) 파일을 선택해 주세요. 다른 형식(예: PDF·워드)은 지원하지 않습니다.');
    showToast('한글 문서(.hwp · .hwpx) 파일을 선택해 주세요.');
    return;
  }

  setStatus('변환하는 중…');
  try {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const res = await convertToDocx(bytes, name);
    const blob = await buildZipBlob(res.parts);

    state = {
      srcName: name,
      outName: `${baseName(name) || 'document'}.docx`,
      kind: res.kind,
      fileSize: file.size || 0,
      docxBlob: blob,
      stats: res.stats,
      warnings: res.warnings,
      model: res.model,
    };

    els.stats.textContent = `${name} · ${formatBytes(file.size)} · 문단 ${res.stats.paragraphs}개 · 표 ${res.stats.tables}개 · 이미지 ${res.stats.images}개`;
    renderSummary(res);
    renderPreview(res.model);
    els.workspace.hidden = false;
    setStatus('✅ 변환 완료 — 파일은 이 브라우저 밖으로 나가지 않았습니다.');
    const warnTotal = res.warnings.reduce((a, w) => a + w.count, 0);
    showToast(`DOCX 변환 완료 (문단 ${res.stats.paragraphs}개 · 표 ${res.stats.tables}개 · 이미지 ${res.stats.images}개${warnTotal ? ` · 누락·단순화 ${warnTotal}건` : ''})`);
    trackToolUse('hwp-docx');
  } catch (err) {
    console.warn(err);
    setStatus('');
    const msg = (err && err.message) ? err.message : '변환하지 못했습니다.';
    const unsupported = /비밀번호|배포용|DRM|형식|손상|찾을 수 없|지원하지 않|아닙니다/.test(msg);
    showGuide(unsupported ? '이 문서는 변환할 수 없습니다.' : '변환하지 못했습니다.',
      unsupported ? msg : `${msg} 파일을 다시 확인하거나 한글에서 다시 저장한 뒤 시도해 주세요.`);
    showToast(msg);
  }
}

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** 변환 결과 요약 카드 — 변환된 문단·표·이미지 수 + 누락·단순화된 항목의 건수와 사유 */
function renderSummary(res) {
  const st = res.stats;
  const w = res.warnings || [];
  const total = w.reduce((a, x) => a + x.count, 0);
  const kindLabel = res.kind === 'hwpx' ? 'HWPX (KS X 6101 OWPML)' : 'HWP 5.0 (구형 바이너리 · 베타)';
  let html = '';
  html += `<div class="hd-sum-head"><strong>변환 결과 요약</strong><span>${esc(kindLabel)} · ${esc(state.srcName)}</span></div>`;
  html += '<ul class="hd-counts">'
    + `<li><span>문단</span><b>${st.paragraphs}</b>개</li>`
    + `<li><span>표</span><b>${st.tables}</b>개</li>`
    + `<li><span>이미지</span><b>${st.images}</b>개</li>`
    + `<li><span>글자</span><b>${st.chars.toLocaleString()}</b>자</li>`
    + '</ul>';
  if (total > 0) {
    html += `<div class="hd-omit warn" id="hd-omit-box"><strong>⚠️ 누락·단순화된 항목 ${total}건 — 결과를 꼭 확인해 주세요</strong><ul>`
      + w.map((x) => `<li><b>${esc(x.label)} ${x.count}건</b> — ${esc(x.reason)}</li>`).join('')
      + '</ul><p class="hd-omit-foot">도구가 감지한 항목만 센 것입니다. 그 밖에도 원본과 줄바꿈·배치·서식이 다를 수 있으므로 제출 전에 확인해 주세요.</p></div>';
  } else {
    html += '<div class="hd-omit ok" id="hd-omit-box">감지된 미지원 항목은 없습니다. 원본과 줄바꿈·배치·서식은 다를 수 있으므로 제출 전에 확인해 주세요.</div>';
  }
  if (res.kind === 'hwp') {
    html += '<div class="hd-beta" id="hd-beta-note"><b>베타 기능</b> — 구형 HWP(5.0 바이너리) 변환은 텍스트·기본 표·그림 위주로만 지원합니다. 감지하지 못한 서식·배치 차이가 있을 수 있으니 제출 전에 결과를 확인해 주세요.</div>';
  }
  els.summary.innerHTML = html;
}

/** 변환된 문서 모델을 화면으로 미리 보여 줍니다. (모든 글자는 이스케이프) */
function renderPreview(model) {
  const mediaUrls = (model.media || []).map((m) => {
    const url = URL.createObjectURL(new Blob([m.bytes], { type: m.mime || 'image/png' }));
    previewUrls.push(url);
    return url;
  });
  const out = [];
  let count = 0;
  const MAX = 160;
  const hidden = { n: 0 };

  const renderBlocks = (blocks, depth) => {
    for (const b of blocks || []) {
      if (count >= MAX) { hidden.n++; continue; }
      if (b.t === 'p') {
        // 같은 글자 모양이 이어지는 런은 하나로 합칩니다 — 글자마다 <strong> 요소가 생기면 복사·화면읽기에서 공백이 깨져 보입니다.
        const merged = [];
        for (const r of b.runs || []) {
          const t = r.text || '';
          if (!t) continue;
          const last = merged[merged.length - 1];
          if (last && !!last.b === !!r.b && !!last.i === !!r.i && !!last.u === !!r.u) last.text += t;
          else merged.push({ text: t, b: !!r.b, i: !!r.i, u: !!r.u });
        }
        const inner = merged.map((r) => {
          let t = esc(r.text).replace(/\n/g, '<br>').replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;');
          if (!t) return '';
          if (r.u) t = `<u>${t}</u>`;
          if (r.i) t = `<em>${t}</em>`;
          if (r.b) t = `<strong>${t}</strong>`;
          return t;
        }).join('');
        if (!inner.trim()) { out.push('<p class="hd-pv-empty">&nbsp;</p>'); count++; continue; }
        if (b.style >= 1 && b.style <= 6) out.push(`<h${Math.min(6, b.style + 1)}>${inner}</h${Math.min(6, b.style + 1)}>`);
        else out.push(`<p>${inner}</p>`);
        count++;
      } else if (b.t === 'img') {
        const url = mediaUrls[b.media];
        out.push(`<figure class="hd-pv-img"><img src="${url}" alt="${esc(b.alt || '변환된 이미지')}" loading="lazy"></figure>`);
        count++;
      } else if (b.t === 'tbl') {
        const N = Math.max(1, b.cols);
        const cover = new Map();
        (b.rows || []).forEach((row, r) => {
          for (const cell of row.cells || []) {
            for (let rr = r; rr < Math.min(b.rows.length, r + (cell.rs || 1)); rr++) {
              for (let cc = cell.c; cc < Math.min(N, cell.c + (cell.cs || 1)); cc++) cover.set(`${rr},${cc}`, { cell, start: rr === r && cc === cell.c });
            }
          }
        });
        let t = '<table>';
        (b.rows || []).forEach((row, r) => {
          t += '<tr>';
          let c = 0;
          while (c < N) {
            const cv = cover.get(`${r},${c}`);
            if (!cv) { t += '<td></td>'; c++; continue; }
            const span = Math.min(cv.cell.cs || 1, N - cv.cell.c);
            let inner = '';
            if (cv.start) {
              for (const blk of cv.cell.blocks || []) {
                if (blk.t === 'p') inner += esc(blk.runs.map((x) => x.text).join('')).replace(/\n/g, '<br>') || '&nbsp;';
                else if (blk.t === 'img') inner += '[이미지]';
                else if (blk.t === 'tbl') inner += '[표]';
                inner += ' ';
              }
            }
            const attrs = (span > 1 ? ` colspan="${span}"` : '')
              + ((cv.cell.rs || 1) > 1 ? (cv.start ? ` rowspan="${cv.cell.rs}"` : ' hidden') : '');
            if (!(attrs.includes('hidden'))) t += `<td${attrs}>${inner.trim() || '&nbsp;'}</td>`;
            c = cv.cell.c + (cv.cell.cs || 1) > c ? cv.cell.c + (cv.cell.cs || 1) : c + 1;
          }
          t += '</tr>';
        });
        t += '</table>';
        out.push(t);
        count++;
        // 표 안의 다른 블록(이미지·중첩 표)은 미리보기에서 생략합니다.
      }
    }
  };
  renderBlocks(model.blocks, 0);
  if (hidden.n > 0) out.push(`<p class="hd-pv-more">… 그 밖에 ${hidden.n}개 항목은 미리보기에서 생략했습니다. (DOCX 파일에는 모두 들어 있습니다)</p>`);
  els.preview.innerHTML = out.join('\n');
}

function downloadDocx() {
  if (!state) { showToast('먼저 한글 파일을 변환해 주세요.'); return; }
  downloadBlob(state.docxBlob, state.outName);
  const warnTotal = state.warnings.reduce((a, w) => a + w.count, 0);
  renderResult(els.result, {
    ok: true,
    title: `Word 문서 저장 준비 완료 · ${state.outName}`,
    meta: `원본 ${formatBytes(state.fileSize)} → DOCX ${formatBytes(state.docxBlob.size)} · 문단 ${state.stats.paragraphs}개 · 표 ${state.stats.tables}개 · 이미지 ${state.stats.images}개`
      + (warnTotal ? ` · 누락·단순화 ${warnTotal}건(위 요약 참고)` : ' · 감지된 미지원 항목 0건')
      + ' · 서버 전송 없음',
    note: '워드·한컴오피스·구글 문서에서 열어 확인해 주세요. 감지되지 않은 서식·배치 차이가 있을 수 있습니다.',
    actions: [
      { label: '⬇ .docx 다시 다운로드', primary: true, onClick: () => downloadBlob(state.docxBlob, state.outName) },
    ],
  });
  showToast(`Word 문서(${state.outName})를 저장했습니다 — 다운로드를 시작합니다.`);
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initHwpDocx();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] HWP·HWPX → DOCX 변환 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
