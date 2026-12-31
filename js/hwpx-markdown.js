// =========================================================================
// HWPX → Markdown 변환기 (WorkOnDevice 통합본)
//  - 원본: feelandbe-creator/hwpx-markdown-converter 의 app.js 흐름을 유지하되
//    사이트 공통 UI(드롭존 · 토스트 · 결과 카드)에 맞게 맞춘 진입점입니다.
//  - 변환 핵심 로직은 ./hwpx-converter.js 를 그대로 사용합니다. (100% 로컬 처리)
//  - 외부 전송 없음: ZIP 해제는 브라우저 내장 DecompressionStream,
//    XML 파싱·Markdown 변환은 순수 JavaScript.
// =========================================================================

import { hwpxToMarkdown } from './hwpx-converter.js?v=20261231f';
import {
  downloadBlob, formatBytes, showToast, renderResult, hideResult,
  bindDropzone, blockWindowFileDrop, trackToolUse,
} from './core.js?v=20261231f';

let els = null;
let currentName = 'document';
let currentSize = 0;
let lastMarkdown = '';
let copyResetTimer = null;

export function initHwpxMarkdown() {
  els = {
    drop: document.getElementById('hw-drop'),
    input: document.getElementById('hw-input'),
    sample: document.getElementById('hw-sample'),
    status: document.getElementById('hw-status'),
    guide: document.getElementById('hw-guide'),
    workspace: document.getElementById('hw-workspace'),
    stats: document.getElementById('hw-stats'),
    md: document.getElementById('hw-md'),
    preview: document.getElementById('hw-preview'),
    copy: document.getElementById('hw-copy'),
    download: document.getElementById('hw-download'),
    result: document.getElementById('hw-result'),
    omit: document.getElementById('hw-omit'),
  };

  bindDropzone(els.drop, els.input, (files) => handleFile(files[0]), { single: true });

  els.sample.addEventListener('click', async () => {
    els.status.textContent = '샘플 불러오는 중…';
    try {
      const res = await fetch('samples/sample.hwpx');
      if (!res.ok) throw new Error('샘플 파일을 불러오지 못했습니다.');
      const blob = await res.blob();
      await handleFile(new File([blob], 'sample.hwpx', { type: 'application/octet-stream' }));
    } catch (err) {
      els.status.textContent = `⚠️ ${err.message}`;
      showToast(err.message);
    }
  });

  els.copy.addEventListener('click', copyMarkdown);
  els.download.addEventListener('click', downloadMarkdown);
  els.md.addEventListener('input', () => {
    lastMarkdown = els.md.value;
    els.preview.innerHTML = renderPreview(lastMarkdown);
    hideResult(els.result);
  });
}

function setStatus(text) {
  if (els?.status) els.status.textContent = text;
}

async function handleFile(file) {
  if (!file) return;
  if (els.guide) els.guide.hidden = true;
  if (els.workspace) els.workspace.hidden = true;
  hideResult(els.result);
  renderOmission(null);

  if (!/\.(hwpx|hwp)$/i.test(file.name)) {
    setStatus('⚠️ .hwpx (한글 문서) 파일만 변환할 수 있습니다.');
    showToast('.hwpx 파일을 선택해 주세요.');
    return;
  }

  currentName = file.name.replace(/\.(hwpx|hwp)$/i, '') || 'document';
  currentSize = file.size || 0;
  setStatus('읽는 중…');

  try {
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 4));
    const isZip = head[0] === 0x50 && head[1] === 0x4b;
    if (!isZip) {
      // 구형 .hwp(바이너리) 등 ZIP이 아닌 파일 → HWPX로 저장하는 방법 안내
      els.guide.hidden = false;
      setStatus('');
      showToast('구형 .hwp 파일은 HWPX로 저장한 뒤 넣어 주세요.');
      return;
    }

    setStatus('변환 중…');
    const { markdown, stats } = await hwpxToMarkdown(buf);
    lastMarkdown = markdown;
    els.md.value = markdown;
    els.preview.innerHTML = renderPreview(markdown);
    els.stats.textContent = `${file.name} · ${formatBytes(file.size)} · 문단 ${stats.paragraphs}개 · 표 ${stats.tables}개 · ${markdown.length.toLocaleString()}자`;
    renderOmission(stats.omitted);
    els.workspace.hidden = false;
    els.result.hidden = true;
    setStatus('✅ 변환 완료 — 파일은 이 브라우저 밖으로 나가지 않았습니다.');
    showToast(`HWPX → Markdown 변환 완료 (문단 ${stats.paragraphs}개 · 표 ${stats.tables}개)`);
    trackToolUse('hwpx-markdown');
  } catch (err) {
    console.error(err);
    setStatus(`⚠️ ${err.message}`);
    showToast(err.message || '변환하지 못했습니다.');
  }
}

// 빠지거나 단순화된 표·이미지·개체를 건수와 이유로 요약해 안내합니다. (인스팅트 점검 반영)
function omissionParts(o) {
  const parts = [];
  if (!o) return parts;
  if (o.missingImages) parts.push(`이미지 ${o.missingImages}건(연결된 이미지 데이터를 찾지 못해 자리 표시자 ![이미지]로만 표시)`);
  if (o.simplifiedTables) parts.push(`표 ${o.simplifiedTables}건(세로 병합 셀 단순화 — 병합 표는 변환 후 확인 필요)`);
  if (o.objects) parts.push(`도형·수식 등 개체 ${o.objects}건(변환하지 않아 빠짐)`);
  if (o.headers) parts.push(`머리말·꼬리말 ${o.headers}건(빠짐)`);
  if (o.columns) parts.push(`다단 ${o.columns}건(한 단으로 단순화)`);
  return parts;
}

function renderOmission(o) {
  if (!els || !els.omit) return;
  const parts = omissionParts(o);
  if (!parts.length) { els.omit.hidden = true; els.omit.textContent = ''; return; }
  els.omit.hidden = false;
  els.omit.textContent = `⚠️ 빠지거나 단순화된 항목: ${parts.join(' · ')} — 결과를 꼭 확인해 주세요.`;
}

async function copyMarkdown() {
  const text = els.md.value;
  if (!text) {
    showToast('복사할 Markdown 내용이 없습니다.');
    return;
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      els.md.select();
      if (!document.execCommand('copy')) throw new Error('copy failed');
    }
    showToast('Markdown을 클립보드에 복사했습니다.');
  } catch (_) {
    try {
      els.md.select();
      document.execCommand('copy');
      showToast('Markdown을 클립보드에 복사했습니다.');
    } catch (__) {
      showToast('복사하지 못했습니다. Markdown 영역을 직접 선택해 복사(Ctrl+C)해 주세요.');
    }
  }
  els.copy.textContent = '✅ 복사됨';
  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => { if (els?.copy) els.copy.textContent = '📋 복사'; }, 1500);
}

function downloadMarkdown() {
  const text = els.md.value;
  if (!text) {
    showToast('저장할 Markdown 내용이 없습니다.');
    return;
  }
  const filename = `${currentName}.md`;
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, filename);
  renderResult(els.result, {
    ok: true,
    title: `Markdown 파일 저장 준비 완료 · ${filename}`,
    meta: `원본 ${formatBytes(currentSize)} → ${formatBytes(blob.size)} · ${Array.from(text).length.toLocaleString()}자 · UTF-8 Markdown · 서버 전송 없음`,
    actions: [
      { label: '다시 다운로드', onClick: () => downloadBlob(blob, filename) },
    ],
  });
  showToast(`Markdown 파일(${filename})을 저장했습니다 — 다운로드를 시작합니다.`);
}

// Tiny safe Markdown preview (escape first, then a few constructs).
// 원본 변환기의 미리보기 렌더러를 그대로 유지합니다. (HTML은 항상 이스케이프 후 처리)
function renderPreview(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => esc(s)
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
    .replace(/\\\|/g, '|');
  const lines = md.split('\n'); const out = []; let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\|.*\|$/.test(line) && /^\|[\s:|-]+\|$/.test(lines[i + 1] || '')) {
      const cells = (r) => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
      out.push('<table><thead><tr>' + cells(line).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>');
      i += 2;
      while (i < lines.length && /^\|.*\|$/.test(lines[i])) {
        out.push('<tr>' + cells(lines[i]).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>'); i++;
      }
      out.push('</tbody></table>'); continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)/);
    if (h) out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
    else if (/^-\s+/.test(line)) out.push(`<ul><li>${inline(line.slice(2))}</li></ul>`);
    else if (line.trim() === '---') out.push('<hr>');
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    i++;
  }
  return out.join('\n');
}

// ----------------------------- 페이지 진입점 -----------------------------
function boot() {
  blockWindowFileDrop();
  initHwpxMarkdown();
  document.documentElement.dataset.appReady = 'true';
  console.log('[WorkOnDevice] HWPX → Markdown 변환기 준비 완료 · 100% 로컬 모드');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
