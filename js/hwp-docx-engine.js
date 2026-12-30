// =========================================================================
// WorkOnDevice — HWP · HWPX → DOCX 변환 엔진 (100% 브라우저 로컬 · 자체 구현)
//
//  · .hwpx : KS X 6101(OWPML) ZIP + XML → 본문 · 제목 · 표 · 이미지 · 각주 → OOXML(.docx)
//  · .hwp  : HWP 5.0 바이너리(CFB 복합 파일) → 텍스트 · 기본 표 · 그림 → OOXML(.docx)
//  · 외부 라이브러리 없이 순수 JavaScript로 동작합니다.
//    ZIP 해제 · 스트림 압축 해제는 브라우저 내장 DecompressionStream(deflate-raw)을 씁니다.
//  · 어떤 데이터도 서버로 보내지 않습니다. 파일은 이 탭의 메모리 안에서만 읽고 씁니다.
//  · 공개된 형식 문서(한글 문서 파일 형식 5.0 · KS X 6101)를 바탕으로 구현한 독립 도구이며
//    한컴(Hancom) · 마이크로소프트(Microsoft)와 제휴·보증 관계가 없습니다.
// =========================================================================
import { parseZipEntries, parseXml, browserInflate } from './hwpx-converter.js?v=20261231b';

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// 변환 결과에 누락·단순화가 생겼을 때 결과 카드에 건수와 사유를 그대로 보여 줍니다.
export const WARNING_DEFS = {
  'img-missing': { label: '이미지', reason: '연결된 이미지 데이터(BinData)를 찾을 수 없어 넣지 않았습니다.' },
  'img-format': { label: '이미지', reason: '워드 문서에 넣을 수 없는 이미지 형식이라 넣지 않았습니다.' },
  'img-external': { label: '이미지', reason: '외부 파일을 링크한 이미지라 넣지 않았습니다.' },
  'shape': { label: '도형·그림 개체', reason: '선·도형·차트 등은 변환하지 않았습니다.' },
  'textbox': { label: '글상자', reason: '상자 안 글자를 별도 문단으로 옮겼습니다(배치·테두리 단순화).' },
  'equation': { label: '수식', reason: '수식 개체 대신 스크립트 글자로 단순화했습니다.' },
  'note': { label: '각주·미주', reason: '본문 안 괄호 글자로 단순화했습니다.' },
  'header': { label: '머리말·꼬리말', reason: '본문만 변환하여 넣지 않았습니다.' },
  'columns': { label: '다단', reason: '한 단으로 단순화했습니다.' },
  'comment': { label: '숨은 설명', reason: '변환하지 않았습니다.' },
  'ole': { label: 'OLE 개체', reason: '변환하지 않았습니다.' },
};

const IMG_MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp',
};
const IMG_MAGIC_OK = ['png', 'jpg', 'jpeg', 'gif', 'bmp'];

// ------------------------------------------------------------------ helpers
function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function i32(b, o) { return b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24); }
function utf16(b, o, count) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const c = u16(b, o + i * 2);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s;
}

function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function cleanText(s) {
  return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

function createReport() {
  const map = new Map();
  return {
    add(key, n = 1) {
      if (!WARNING_DEFS[key]) return;
      const w = map.get(key) || { key, count: 0 };
      w.count += n;
      map.set(key, w);
    },
    list() {
      return [...map.values()].map((w) => ({
        key: w.key, label: WARNING_DEFS[w.key].label, count: w.count, reason: WARNING_DEFS[w.key].reason,
      }));
    },
  };
}

const DEFAULT_CP = { bold: false, italic: false, underline: false, sz: 0, color: '' };

function cpStyleOf(cp) {
  const c = cp || DEFAULT_CP;
  return { b: !!c.bold, i: !!c.italic, u: !!c.underline, sz: c.sz || 0, color: c.color || '' };
}

/**
 * 같은 글자 모양이 이어지면 텍스트 런 하나로 합칩니다.
 * HWP 5.0은 글자 하나마다 글자 모양 위치가 기록되므로 그대로 두면 글자 단위로 런이
 * 쪼개집니다(미리보기에서 <strong>공</strong><strong>백</strong>처럼 요소가 글자마다 생겨
 * 복사·화면읽기 프로그램에서 공백이 사라지거나 단어 사이에 공백이 끼어 보임).
 */
function pushTextRun(runs, text, cp) {
  const s = cleanText(text);
  if (!s) return;
  const st = cpStyleOf(cp);
  const last = runs[runs.length - 1];
  if (last && last.b === st.b && last.i === st.i && last.u === st.u
      && (last.sz || 0) === st.sz && (last.color || '') === st.color) {
    last.text += s;
    return;
  }
  runs.push({ text: s, b: st.b, i: st.i, u: st.u, sz: st.sz, color: st.color });
}

function headingLevelFromStyle(name) {
  const n = cleanText(name || '').replace(/\s+/g, ' ').trim();
  if (!n) return 0;
  const m = n.match(/(?:제목|개요|Heading|Outline|Title)\s*([1-6])/i);
  if (m) return Number(m[1]);
  if (/^(제목|Title)$/i.test(n)) return 1;
  return 0;
}

function imagePixelSize(bytes, ext) {
  try {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if ((ext === 'png') && bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
      return { w: dv.getUint32(16), h: dv.getUint32(20) };
    }
    if (ext === 'gif' && bytes.length >= 10) return { w: dv.getUint16(6, true), h: dv.getUint16(8, true) };
    if (ext === 'bmp' && bytes.length >= 26 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
      return { w: Math.abs(dv.getInt32(18, true)), h: Math.abs(dv.getInt32(22, true)) };
    }
    if ((ext === 'jpg' || ext === 'jpeg') && bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let p = 2;
      while (p + 9 < bytes.length) {
        if (bytes[p] !== 0xff) { p++; continue; }
        const m = bytes[p + 1];
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }
        if (m === 0xd9 || m === 0xda) break;
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          return { w: dv.getUint16(p + 7), h: dv.getUint16(p + 5) };
        }
        const len = dv.getUint16(p + 2);
        if (len < 2) break;
        p += 2 + len;
      }
    }
  } catch (_) { /* ignore */ }
  return null;
}

/** 그림 크기(HWPUNIT 또는 픽셀)를 DOCX EMU로 바꾸고 본문 폭을 넘지 않게 줄입니다. */
function emuSize(wHwp, hHwp, px, maxW) {
  let w = 0; let h = 0;
  if (wHwp > 0 && hHwp > 0) { w = wHwp * 127; h = hHwp * 127; }
  else if (px && px.w > 0 && px.h > 0) { w = px.w * 9525; h = px.h * 9525; }
  else { w = 300 * 9525; h = 200 * 9525; }
  const MAXW = maxW || 5950000;
  const MAXH = 7700000;
  if (w > MAXW) { h = Math.round(h * MAXW / w); w = MAXW; }
  if (h > MAXH) { w = Math.round(w * MAXH / h); h = MAXH; }
  return { w: Math.round(w), h: Math.round(h) };
}

function emptyP() { return { t: 'p', style: 0, align: null, runs: [] }; }

function countStats(model) {
  let paragraphs = 0; let tables = 0; let images = 0; let chars = 0;
  const walk = (blocks) => {
    for (const b of blocks || []) {
      if (b.t === 'p') {
        paragraphs++;
        for (const r of b.runs || []) chars += (r.text || '').length;
      } else if (b.t === 'img') {
        images++;
      } else if (b.t === 'tbl') {
        tables++;
        for (const row of b.rows || []) for (const c of row.cells || []) if (c.blocks) walk(c.blocks);
      }
    }
  };
  walk(model.blocks);
  return { paragraphs, tables, images, chars };
}

// =========================================================================
// 0) 공통: 표 정규화 (행/열 배치 · 병합 셀)
// =========================================================================
function normalizeTable(rawCells) {
  const used = new Set();
  const placed = [];
  const place = (cell) => {
    if (cell.r == null) cell.r = 0;
    if (cell.c == null) {
      let c = 0;
      while (used.has(`${cell.r},${c}`)) c++;
      cell.c = c;
    }
    for (let rr = cell.r; rr < cell.r + cell.rs; rr++) {
      for (let cc = cell.c; cc < cell.c + cell.cs; cc++) used.add(`${rr},${cc}`);
    }
    placed.push(cell);
  };
  for (const cell of rawCells) if (cell.c != null) place(cell);
  for (const cell of rawCells) if (cell.c == null) place(cell);
  placed.sort((a, b) => (a.r - b.r) || (a.c - b.c));
  let cols = 0; let maxR = 0;
  for (const cell of placed) { cols = Math.max(cols, cell.c + cell.cs); maxR = Math.max(maxR, cell.r + cell.rs); }
  const rows = [];
  for (let r = 0; r < maxR; r++) rows.push({ cells: [] });
  for (const cell of placed) {
    if (!cell.blocks || !cell.blocks.length) cell.blocks = [emptyP()];
    rows[cell.r].cells.push(cell);
  }
  return { t: 'tbl', cols: Math.max(1, cols), rows };
}

// =========================================================================
// 1) HWPX (OWPML : ZIP + XML) → 문서 모델
// =========================================================================
function local(name) { return String(name || '').split(':').pop(); }
function kids(node, name) { return (node.children || []).filter((c) => local(c.name) === name); }
function firstKid(node, name) { return (node.children || []).find((c) => local(c.name) === name) || null; }
function findAll(node, name, out = []) {
  for (const c of node.children || []) {
    if (local(c.name) === name) out.push(c);
    findAll(c, name, out);
  }
  return out;
}
function findFirst(node, name) { return findAll(node, name)[0] || null; }
function nodeText(node) {
  let s = node.text || '';
  for (const c of node.children || []) s += nodeText(c);
  return s;
}

const HWPX_SHAPES = new Set(['rect', 'line', 'ellipse', 'arc', 'polygon', 'curve', 'connectLine', 'container',
  'textArt', 'ole', 'chart', 'video', 'object']);
const HWPX_ALIGN = { JUSTIFY: 'both', LEFT: 'left', RIGHT: 'right', CENTER: 'center', DISTRIBUTE: 'both' };

async function hwpxInflate(bytes) {
  try { return await browserInflate(bytes); }
  catch (_) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
}

async function parseHwpxModel(bytes, report) {
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const entries = parseZipEntries(ab);
  const names = [...entries.keys()];
  const dec = new TextDecoder('utf-8');
  const entryBytes = async (name) => {
    const e = entries.get(name);
    if (!e) return null;
    return e.method === 0 ? e.data : await browserInflate(e.data);
  };
  const sectionNames = names.filter((n) => /(^|\/)section\d+\.xml$/i.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  if (!sectionNames.length) {
    throw new Error('본문(section*.xml)을 찾을 수 없습니다. 손상되었거나 지원하지 않는 HWPX 파일입니다.');
  }

  // ---- header.xml : 문자 모양 · 문단 모양 · 스타일
  const charPrs = new Map(); const paraPrs = new Map(); const styles = new Map();
  const headerName = names.find((n) => /(^|\/)header\.xml$/i.test(n));
  if (headerName) {
    const root = parseXml(dec.decode(await entryBytes(headerName)));
    for (const node of findAll(root, 'charPr')) {
      const height = Number(node.attrs.height || 0); // 1/100 pt
      const ul = firstKid(node, 'underline');
      const color = String(node.attrs.textColor || '').replace('#', '').toLowerCase();
      charPrs.set(String(node.attrs.id), {
        bold: !!firstKid(node, 'bold'),
        italic: !!firstKid(node, 'italic'),
        underline: !!(ul && ul.attrs.type && ul.attrs.type.toUpperCase() !== 'NONE'),
        sz: height > 0 ? Math.round(height / 50) : 0, // half-points
        color: /^[0-9a-f]{6}$/.test(color) ? color : '',
      });
    }
    for (const node of findAll(root, 'paraPr')) {
      const al = firstKid(node, 'align');
      paraPrs.set(String(node.attrs.id), { align: al ? String(al.attrs.horizontal || '') : '' });
    }
    for (const node of findAll(root, 'style')) {
      styles.set(String(node.attrs.id), `${node.attrs.name || ''} ${node.attrs.engName || ''}`.trim());
    }
  }

  // ---- BinData : content.hpf 매니페스트 + BinData/* 항목
  const idToHref = new Map();
  const hpfName = names.find((n) => /content\.hpf$/i.test(n));
  if (hpfName) {
    const hpfText = dec.decode(await entryBytes(hpfName));
    for (const m of hpfText.matchAll(/<opf:item\b[^>]*>/g)) {
      const id = (m[0].match(/\bid="([^"]+)"/) || [])[1];
      const href = (m[0].match(/\bhref="([^"]+)"/) || [])[1];
      if (id && href) idToHref.set(id, href);
    }
  }
  const binLookup = new Map();
  for (const n of names) {
    if (!/(^|\/)BinData\//i.test(n)) continue;
    const base = n.split('/').pop();
    const ext = ((base.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
    const mime = IMG_MIME[ext] || '';
    const data = await entryBytes(n);
    if (!data || !data.length) continue;
    const rec = { bytes: data, ext, mime };
    binLookup.set(n.toLowerCase(), rec);
    binLookup.set(base.toLowerCase(), rec);
    binLookup.set(base.replace(/\.[^.]+$/, '').toLowerCase(), rec);
  }
  const resolveBin = (ref) => {
    if (!ref) return null;
    const keys = [];
    const href = idToHref.get(ref);
    if (href) {
      const h = href.replace(/\\/g, '/');
      keys.push(h.toLowerCase(), `contents/${h.toLowerCase()}`, h.split('/').pop().toLowerCase());
    }
    keys.push(String(ref).toLowerCase());
    for (const k of keys) if (binLookup.has(k)) return binLookup.get(k);
    return null;
  };

  const model = { blocks: [], media: [], page: null, kind: 'hwpx' };
  const ctx = { charPrs, paraPrs, styles, report, resolveBin, model };

  const addImage = (node, out) => {
    const img = findFirst(node, 'img');
    const ref = img ? String(img.attrs.binaryItemIDRef || '') : '';
    if (!ref) { report.add('img-missing'); return; }
    if (img.attrs && String(img.attrs.isEmbeded || '') === '0') { report.add('img-external'); return; }
    const bin = resolveBin(ref);
    if (!bin) { report.add('img-missing'); return; }
    if (!IMG_MAGIC_OK.includes(bin.ext)) { report.add('img-format'); return; }
    const sz = firstKid(node, 'sz');
    const wh = Number(sz ? sz.attrs.width || 0 : 0);
    const hh = Number(sz ? sz.attrs.height || 0 : 0);
    const px = imagePixelSize(bin.bytes, bin.ext);
    const e = emuSize(wh, hh, px, ctx.maxImageW);
    const idx = model.media.length;
    model.media.push({ ext: bin.ext, mime: bin.mime, bytes: bin.bytes });
    out.push({ t: 'img', media: idx, w: e.w, h: e.h });
  };

  const blocksOfParas = (container, out) => {
    for (const c of container.children || []) {
      if (local(c.name) === 'p') parseHwpxParagraph(c, ctx, out);
    }
    return out;
  };
  ctx.parseBlocks = blocksOfParas;

  function parseHwpxParagraph(p, ctx, out) {
    const styleName = ctx.styles.get(String(p.attrs.styleIDRef ?? '')) || '';
    const level = headingLevelFromStyle(styleName);
    const pp = ctx.paraPrs.get(String(p.attrs.paraPrIDRef ?? ''));
    const align = pp ? (HWPX_ALIGN[String(pp.align || '').toUpperCase()] || null) : null;
    const runs = [];
    const pushText = (text, cp) => { pushTextRun(runs, text, cp); };
    const flush = () => {
      while (runs.length && !runs[runs.length - 1].text) runs.pop();
      if (runs.some((r) => r.text)) out.push({ t: 'p', style: level, align, runs: runs.splice(0) });
      else runs.length = 0;
    };
    for (const run of p.children || []) {
      if (local(run.name) !== 'run') continue;
      const cp = ctx.charPrs.get(String(run.attrs.charPrIDRef ?? '')) || DEFAULT_CP;
      for (const node of run.children || []) {
        const ln = local(node.name);
        if (ln === 't') pushText(nodeText(node), cp);
        else if (ln === 'tab') pushText('\t', cp);
        else if (ln === 'lineBreak') pushText('\n', cp);
        else if (ln === 'pic') {
          flush();
          addImage(node, out);
        } else if (ln === 'tbl') {
          flush();
          parseHwpxTable(node, ctx, out);
        } else if (ln === 'footNote' || ln === 'endNote') {
          const inner = [];
          for (const sub of kids(node, 'subList')) ctx.parseBlocks(sub, inner);
          const txt = inner.filter((b) => b.t === 'p').map((b) => b.runs.map((r) => r.text).join('')).join(' ').trim();
          if (txt) { pushText(` [${ln === 'footNote' ? '각주' : '미주'}: ${txt}]`, cp); ctx.report.add('note'); }
        } else if (ln === 'eq' || ln === 'equation') {
          const sc = firstKid(node, 'script') || findFirst(node, 'script');
          if (sc) pushText(` ${nodeText(sc)} `, cp);
          ctx.report.add('equation');
        } else if (ln === 'ctrl') {
          for (const c of node.children || []) {
            const cn = local(c.name);
            if (cn === 'colPr') {
              const n = Number(c.attrs.colCount || 1);
              if (n > 1) ctx.report.add('columns');
            } else if (cn === 'header' || cn === 'footer') ctx.report.add('header');
            else if (cn === 'hiddenComment' || cn === 'tcmt') ctx.report.add('comment');
            else if (cn === 'footNote' || cn === 'endNote') {
              const inner = [];
              for (const sub of kids(c, 'subList')) ctx.parseBlocks(sub, inner);
              const txt = inner.filter((b) => b.t === 'p').map((b) => b.runs.map((r) => r.text).join('')).join(' ').trim();
              if (txt) { pushText(` [${cn === 'footNote' ? '각주' : '미주'}: ${txt}]`, cp); ctx.report.add('note'); }
            }
          }
        } else if (HWPX_SHAPES.has(ln)) {
          handleHwpxShape(node, ctx, () => flush(), out, cp);
        }
        // 그 외(pageBreak·fieldBegin 등)는 문단 흐름을 방해하지 않도록 건너뜁니다.
      }
    }
    flush();
  }

  function handleHwpxShape(node, ctx, flush, out, cp) {
    const ln = local(node.name);
    if (ln === 'container') {
      for (const c of node.children || []) {
        if (HWPX_SHAPES.has(local(c.name))) handleHwpxShape(c, ctx, flush, out, cp);
      }
      return;
    }
    if (ln === 'ole') { ctx.report.add('ole'); return; }
    if (ln === 'textArt' || ln === 'chart' || ln === 'video') { ctx.report.add('shape'); return; }
    // 글상자(도형 안 문단): 안의 글자를 별도 문단으로 옮깁니다.
    const inner = [];
    const paras = findAll(node, 'p');
    if (paras.length) {
      for (const p of paras) parseHwpxParagraph(p, ctx, inner);
    }
    const hasText = inner.some((b) => b.t === 'p' ? b.runs.some((r) => r.text.trim()) : true);
    if (hasText) {
      flush();
      for (const b of inner) out.push(b);
      ctx.report.add('textbox');
    } else {
      ctx.report.add('shape');
    }
  }

  function parseHwpxTable(tbl, ctx, out) {
    const trs = kids(tbl, 'tr');
    const raw = [];
    trs.forEach((tr, ri) => {
      for (const tc of tr.children || []) {
        if (local(tc.name) !== 'tc') continue;
        const addr = firstKid(tc, 'cellAddr');
        const span = firstKid(tc, 'cellSpan');
        const r = (addr && addr.attrs.rowAddr != null) ? Number(addr.attrs.rowAddr) : ri;
        const c = (addr && addr.attrs.colAddr != null) ? Number(addr.attrs.colAddr) : null;
        const cs = Math.max(1, Number((span && span.attrs.colSpan) || tc.attrs.colSpan || 1) || 1);
        const rs = Math.max(1, Number((span && span.attrs.rowSpan) || tc.attrs.rowSpan || 1) || 1);
        const blocks = [];
        const sub = firstKid(tc, 'subList');
        ctx.parseBlocks(sub || tc, blocks);
        raw.push({ r, c, cs, rs, blocks });
      }
    });
    out.push(normalizeTable(raw));
  }

  for (const name of sectionNames) {
    const text = dec.decode(await entryBytes(name));
    const root = parseXml(text);
    for (const c of root.children || []) {
      if (local(c.name) === 'p') parseHwpxParagraph(c, ctx, model.blocks);
    }
  }
  return model;
}

// =========================================================================
// 2) HWP 5.0 바이너리 (CFB 복합 파일) → 문서 모델
// =========================================================================
function readCfb(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== sig[i]) throw new Error('HWP 5.0(복합 파일) 형식이 아닙니다. 파일이 손상되었거나 지원하지 않는 형식입니다.');
  }
  const sectorShift = dv.getUint16(30, true);
  const miniShift = dv.getUint16(32, true);
  const sectorSize = 1 << sectorShift;
  const miniSize = 1 << miniShift;
  const numFat = dv.getUint32(44, true);
  const firstDir = dv.getUint32(48, true);
  const miniCutoff = dv.getUint32(56, true);
  const firstMiniFat = dv.getUint32(60, true);
  const numMiniFat = dv.getUint32(64, true);
  const firstDifat = dv.getUint32(68, true);
  const numDifat = dv.getUint32(72, true);
  const END = 0xFFFFFFFA;
  const secOff = (s) => (s + 1) * sectorSize;

  // DIFAT → FAT 섹터 목록
  const fatSectors = [];
  for (let i = 0; i < 109; i++) {
    const v = dv.getUint32(76 + i * 4, true);
    if (v < END) fatSectors.push(v);
  }
  let difat = firstDifat; let guard = 0;
  while (difat < END && guard++ < 1000) {
    const off = secOff(difat);
    const per = sectorSize / 4;
    for (let i = 0; i < per - 1; i++) {
      const v = dv.getUint32(off + i * 4, true);
      if (v < END) fatSectors.push(v);
    }
    difat = dv.getUint32(off + (per - 1) * 4, true);
  }
  const fat = [];
  for (let i = 0; i < fatSectors.length && i < numFat; i++) {
    const off = secOff(fatSectors[i]);
    for (let j = 0; j < sectorSize / 4; j++) fat.push(dv.getUint32(off + j * 4, true));
  }
  const chain = (start, limit = 1e6) => {
    const out = []; let s = start; let g = 0;
    while (s < END && g++ < limit) {
      out.push(s);
      s = fat[s];
      if (s === undefined) break;
    }
    return out;
  };
  const readChain = (start, sizeLimit) => {
    const secs = chain(start);
    const total = secs.length * sectorSize;
    const size = sizeLimit != null ? Math.min(sizeLimit, total) : total;
    const out = new Uint8Array(size);
    let p = 0;
    for (const s of secs) {
      const off = secOff(s);
      const n = Math.min(sectorSize, size - p);
      if (n <= 0) break;
      out.set(bytes.subarray(off, off + n), p);
      p += n;
    }
    return out;
  };

  // 디렉터리
  const dirBytes = readChain(firstDir, null);
  const entries = [];
  for (let o = 0; o + 128 <= dirBytes.length; o += 128) {
    const nameLen = u16(dirBytes, o + 64);
    let name = '';
    for (let i = 0; i + 2 <= Math.min(nameLen, 64); i += 2) name += String.fromCharCode(u16(dirBytes, o + i));
    entries.push({
      name: name.replace(/\0+$/, ''),
      type: dirBytes[o + 66],
      left: u32(dirBytes, o + 68),
      right: u32(dirBytes, o + 72),
      child: u32(dirBytes, o + 76),
      start: u32(dirBytes, o + 116),
      size: u32(dirBytes, o + 120),
    });
  }
  const byPath = new Map();
  const walk = (idx, prefix, depth) => {
    if (idx >= END || idx >= entries.length || depth > 48) return;
    const e = entries[idx];
    walk(e.left, prefix, depth + 1);
    if (e.type === 2) byPath.set(prefix + e.name, e);
    else if (e.type === 1) walk(e.child, `${prefix + e.name}/`, depth + 1);
    else if (e.type === 5) walk(e.child, '', depth + 1);
    walk(e.right, prefix, depth + 1);
  };
  const root = entries[0];
  if (!root) throw new Error('HWP 5.0 복합 파일의 디렉터리를 읽지 못했습니다.');
  walk(root.child, '', 0);

  // 미니 스트림 + 미니 FAT
  const miniStream = readChain(root.start, root.size);
  const miniFat = [];
  if (numMiniFat > 0) {
    const secs = chain(firstMiniFat);
    for (const s of secs) {
      const off = secOff(s);
      for (let j = 0; j < sectorSize / 4; j++) miniFat.push(dv.getUint32(off + j * 4, true));
    }
  }
  const readStream = (entry) => {
    if (!entry || !entry.size) return new Uint8Array(0);
    if (entry.size < miniCutoff) {
      const out = new Uint8Array(entry.size);
      let p = 0; let s = entry.start; let g = 0;
      while (s < END && p < entry.size && g++ < 1e6) {
        const off = s * miniSize;
        const n = Math.min(miniSize, entry.size - p);
        if (off + n <= miniStream.length) out.set(miniStream.subarray(off, off + n), p);
        p += n;
        s = miniFat[s];
        if (s === undefined) break;
      }
      return out;
    }
    return readChain(entry.start, entry.size);
  };
  return { byPath, readStream };
}

async function inflateRawOrZlib(bytes) {
  for (const fmt of ['deflate-raw', 'deflate']) {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(fmt));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (_) { /* try next */ }
  }
  throw new Error('압축된 스트림을 풀지 못했습니다.');
}

function parseRecords(bytes) {
  const records = [];
  let p = 0;
  while (p + 4 <= bytes.length) {
    const h = u32(bytes, p); p += 4;
    const tag = h & 0x3ff;
    const level = (h >> 10) & 0x3ff;
    let size = (h >> 20) & 0xfff;
    if (size === 0xfff) { size = u32(bytes, p); p += 4; }
    if (p + size > bytes.length) size = Math.max(0, bytes.length - p);
    records.push({ tag, level, data: bytes.subarray(p, p + size), children: [] });
    p += size;
  }
  return records;
}

function buildRecordTree(records) {
  const root = { tag: -1, level: -1, data: null, children: [] };
  const stack = [root];
  for (const r of records) {
    while (stack.length > 1 && stack[stack.length - 1].level >= r.level) stack.pop();
    stack[stack.length - 1].children.push(r);
    stack.push(r);
  }
  return root.children;
}

function parseHwpDocInfo(bytes) {
  const charShapes = []; const paraShapes = []; const styles = []; const binData = [];
  const recs = parseRecords(bytes);
  for (const r of recs) {
    const d = r.data;
    try {
      if (r.tag === 0x15 && d.length >= 54) {
        const base = i32(d, 42);
        const props = u32(d, 46);
        const colorRef = u32(d, 52);
        const rgb = `${(colorRef & 0xff).toString(16).padStart(2, '0')}${((colorRef >> 8) & 0xff).toString(16).padStart(2, '0')}${((colorRef >> 16) & 0xff).toString(16).padStart(2, '0')}`;
        charShapes.push({
          italic: (props & 1) !== 0,
          bold: (props & 2) !== 0,
          underline: ((props >> 2) & 3) !== 0,
          sz: base > 0 ? Math.round(base / 50) : 0,
          color: rgb === '000000' ? '' : rgb,
        });
      } else if (r.tag === 0x19 && d.length >= 4) {
        const p1 = u32(d, 0);
        const al = (p1 >> 2) & 7;
        paraShapes.push({ align: ({ 0: 'both', 1: 'left', 2: 'right', 3: 'center', 4: 'both', 5: 'both' })[al] || 'both' });
      } else if (r.tag === 0x1A && d.length >= 14) {
        let p = 0;
        const l1 = u16(d, p); p += 2;
        const name = utf16(d, p, l1); p += l1 * 2;
        const l2 = u16(d, p); p += 2;
        const eng = utf16(d, p, l2); p += l2 * 2;
        styles.push({ name, engName: eng });
      } else if (r.tag === 0x12 && d.length >= 2) {
        const props = u16(d, 0);
        const type = props & 0x0f;
        const comp = (props >> 4) & 0x03;
        let p = 2; let id = 0; let ext = ''; let link = '';
        if (type === 0) {
          const l1 = u16(d, p); p += 2; link = utf16(d, p, l1); p += l1 * 2;
        } else {
          id = u16(d, p); p += 2;
          if (type === 1) { const l3 = u16(d, p); p += 2; ext = utf16(d, p, l3).toLowerCase(); }
        }
        binData.push({ type, comp, id, ext, link });
      }
    } catch (_) { /* 손상된 레코드는 건너뜀 */ }
  }
  return { charShapes, paraShapes, styles, binData };
}

const HWP_EXTENDED = new Set([1, 2, 3, 11, 12, 14, 15, 16, 17, 18, 21, 22, 23]);

async function parseHwpModel(bytes, report) {
  const cfb = readCfb(bytes);
  const fh = cfb.readStream(cfb.byPath.get('FileHeader'));
  if (!fh || fh.length < 40) throw new Error('HWP 5.0 파일 헤더(FileHeader)를 찾을 수 없습니다.');
  const dec = new TextDecoder('utf-8');
  if (!dec.decode(fh.subarray(0, 17)).startsWith('HWP Document File')) {
    throw new Error('HWP 5.0 형식이 아닙니다. 지원하지 않는 한글 문서 형식입니다.');
  }
  const flags = u32(fh, 36);
  const compressed = (flags & 1) !== 0;
  if (flags & 2) throw new Error('비밀번호로 잠긴(암호화된) 한글 문서는 변환할 수 없습니다. 한글에서 암호를 해제한 뒤 다시 시도해 주세요.');
  if (flags & 4) throw new Error('배포용(보안) 문서는 본문이 암호화되어 있어 변환할 수 없습니다. 한글에서 “배포용 문서 해제”로 저장한 뒤 다시 시도해 주세요.');
  if (flags & (1 << 4)) throw new Error('DRM으로 보호된 문서는 변환할 수 없습니다.');

  const decomp = async (b) => (compressed ? await inflateRawOrZlib(b) : b);

  const docInfoEntry = cfb.byPath.get('DocInfo');
  if (!docInfoEntry) throw new Error('문서 정보(DocInfo) 스트림을 찾을 수 없습니다. 손상되었거나 지원하지 않는 HWP 파일입니다.');
  const docInfo = parseHwpDocInfo(await decomp(cfb.readStream(docInfoEntry)));

  // BinData 스트림 미리 읽기 (압축 여부는 매직 바이트로 판별)
  const binStreams = new Map();
  for (const [path, entry] of cfb.byPath) {
    const m = path.match(/^BinData\/BIN([0-9A-Fa-f]{4})\.([A-Za-z0-9]+)$/);
    if (!m) continue;
    const idNum = parseInt(m[1], 16);
    const ext = m[2].toLowerCase();
    let data = cfb.readStream(entry);
    const looksImage = (b) => (ext === 'png' && b[0] === 0x89 && b[1] === 0x50)
      || ((ext === 'jpg' || ext === 'jpeg') && b[0] === 0xff && b[1] === 0xd8)
      || (ext === 'gif' && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46)
      || (ext === 'bmp' && b[0] === 0x42 && b[1] === 0x4d);
    if (!looksImage(data) && data.length > 2) {
      try {
        const inf = await inflateRawOrZlib(data);
        if (looksImage(inf)) data = inf;
      } catch (_) { /* 압축되지 않은 데이터일 수 있음 */ }
    }
    binStreams.set(idNum, { bytes: data, ext });
  }

  const sectionKeys = [...cfb.byPath.keys()].filter((k) => /^BodyText\/Section\d+$/.test(k))
    .sort((a, b) => Number(a.match(/(\d+)$/)[1]) - Number(b.match(/(\d+)$/)[1]));
  if (!sectionKeys.length) throw new Error('본문(BodyText/Section) 스트림을 찾을 수 없습니다. 손상되었거나 지원하지 않는 HWP 파일입니다.');

  const model = { blocks: [], media: [], page: null, kind: 'hwp' };
  const ctx = {
    report, charShapes: docInfo.charShapes, paraShapes: docInfo.paraShapes, styles: docInfo.styles,
    binData: docInfo.binData, binStreams, model, maxImageW: null,
  };

  const resolveBin = (binId) => {
    for (const id of [binId, binId + 1, binId - 1]) {
      const s = binStreams.get(id);
      if (s) return s;
    }
    return null;
  };
  ctx.resolveBin = resolveBin;

  const collectParaNodes = (node, acc = []) => {
    for (const c of node.children || []) {
      if (c.tag === 0x42) acc.push(c);
      else collectParaNodes(c, acc);
    }
    return acc;
  };
  const flattenNoPara = (nodes, acc) => {
    for (const n of nodes) {
      acc.push(n);
      if (n.tag !== 0x42) flattenNoPara(n.children, acc);
    }
    return acc;
  };
  const blocksToText = (blocks) => blocks.filter((b) => b.t === 'p')
    .map((b) => b.runs.map((r) => r.text).join('')).join(' ').trim();

  function parseHwpPara(node, ctx, out) {
    const hdr = node.data;
    if (!hdr || hdr.length < 12) return;
    const paraShapeId = u16(hdr, 8);
    const styleId = hdr[10];
    const style = ctx.styles[styleId] || null;
    const level = style ? headingLevelFromStyle(`${style.name} ${style.engName}`) : 0;
    const ps = ctx.paraShapes[paraShapeId];
    const align = ps ? ps.align : null;

    const textNode = (node.children || []).find((c) => c.tag === 0x43);
    const shapeNode = (node.children || []).find((c) => c.tag === 0x44);
    const ctrls = (node.children || []).filter((c) => c.tag === 0x47);

    const csRuns = [];
    if (shapeNode && shapeNode.data && shapeNode.data.length >= 8) {
      for (let i = 0; i + 8 <= shapeNode.data.length; i += 8) {
        csRuns.push([u32(shapeNode.data, i), u32(shapeNode.data, i + 4)]);
      }
    }
    const cpAt = (pos) => {
      let id = 0;
      for (const [p, sid] of csRuns) { if (p <= pos) id = sid; else break; }
      return ctx.charShapes[id] || DEFAULT_CP;
    };

    const runs = [];
    const pushRun = (t, pos) => { pushTextRun(runs, t, cpAt(pos)); };
    const flush = () => {
      while (runs.length && !runs[runs.length - 1].text) runs.pop();
      if (runs.some((r) => r.text)) out.push({ t: 'p', style: level, align: align === 'both' ? null : align, runs: runs.splice(0) });
      else runs.length = 0;
    };

    let ctrlIdx = 0;
    const data = textNode && textNode.data ? textNode.data : new Uint8Array(0);
    const n = Math.floor(data.length / 2);
    let i = 0;
    while (i < n) {
      const c = u16(data, i * 2);
      if (c === 13) break; // 문단 끝
      if (c === 10) { pushRun('\n', i); i++; continue; }
      if (c === 9) { pushRun('\t', i); i += 8; continue; }
      if (c === 24) { pushRun('-', i); i++; continue; }
      if (c === 30 || c === 31) { pushRun(' ', i); i++; continue; }
      if (c === 0 || (c >= 25 && c <= 29)) { i++; continue; }
      if (c < 32) {
        if (HWP_EXTENDED.has(c)) {
          const ctrl = ctrls[ctrlIdx++];
          if (ctrl) {
            const cd = ctrl.data || new Uint8Array(0);
            const id = cd.length >= 4 ? String.fromCharCode(cd[3], cd[2], cd[1], cd[0]) : '';
            if (id === 'fn  ' || id === 'en  ') {
              const inner = [];
              for (const pn of collectParaNodes(ctrl)) parseHwpPara(pn, ctx, inner);
              const txt = blocksToText(inner);
              if (txt) { pushRun(` [${id === 'fn  ' ? '각주' : '미주'}: ${txt}]`, i); ctx.report.add('note'); }
            } else if (id === 'eqed') {
              const eq = (ctrl.children || []).find((x) => x.tag === 0x58);
              if (eq && eq.data.length >= 6) {
                const len = u16(eq.data, 4);
                const sc = utf16(eq.data, 6, len);
                if (sc) pushRun(` ${sc} `, i);
              }
              ctx.report.add('equation');
            } else {
              flush();
              handleHwpCtrl(id, ctrl, ctx, out);
            }
          }
          i += 8; continue;
        }
        i += 8; continue; // 인라인 컨트롤(필드 끝·예약 등)
      }
      pushRun(String.fromCharCode(c), i);
      i++;
    }
    flush();
  }

  function handleHwpCtrl(id, ctrl, ctx, out) {
    if (id === 'tbl ') { parseHwpTable(ctrl, ctx, out); return; }
    if (id === 'gso ') { handleHwpGso(ctrl, ctx, out); return; }
    if (id === 'secd') {
      const pg = (ctrl.children || []).find((c) => c.tag === 0x49);
      if (pg && pg.data.length >= 36) {
        const pw = u32(pg.data, 0); const ph = u32(pg.data, 4);
        const ml = u32(pg.data, 8); const mr = u32(pg.data, 12);
        const mt = u32(pg.data, 16); const mb = u32(pg.data, 20);
        if (pw > 20000 && ph > 20000 && pw < 200000 && ph < 200000) {
          const tw = (v) => Math.max(200, Math.round(v / 5));
          ctx.model.page = {
            w: tw(pw), h: tw(ph), left: tw(ml), right: tw(mr), top: tw(mt), bottom: tw(mb),
          };
        }
      }
      return;
    }
    if (id === 'cold') {
      const cols = (u16(ctrl.data || new Uint8Array(2), 0) >> 2) & 0xff;
      if (cols > 1) ctx.report.add('columns');
      return;
    }
    if (id === 'head' || id === 'foot') { ctx.report.add('header'); return; }
    if (id === 'tcmt') { ctx.report.add('comment'); return; }
    // atno · nwno · pghd · pgct · pgnp · idxm · bokm · tcps · tdut · 필드(%…)는 본문 흐름을 막지 않도록 건너뜁니다.
  }

  function handleHwpGso(ctrl, ctx, out) {
    const comp = (ctrl.children || []).find((c) => c.tag === 0x4C);
    if (!comp || !comp.data || comp.data.length < 4) { ctx.report.add('shape'); return; }
    const cd = comp.data;
    const kind = String.fromCharCode(cd[3], cd[2], cd[1], cd[0]); // '$pic' · '$rec' · '$con' …
    const descTag = (node, tag) => {
      const stack = [...(node.children || [])];
      while (stack.length) {
        const x = stack.shift();
        if (x.tag === tag) return x;
        stack.push(...(x.children || []));
      }
      return null;
    };
    if (kind === '$pic') {
      const pic = descTag(comp, 0x55) || descTag(ctrl, 0x55);
      if (!pic || pic.data.length < 73) { ctx.report.add('img-missing'); return; }
      const binId = u16(pic.data, 71);
      const bin = ctx.resolveBin(binId);
      if (!bin) { ctx.report.add('img-missing'); return; }
      if (!IMG_MAGIC_OK.includes(bin.ext)) { ctx.report.add('img-format'); return; }
      const ch = ctrl.data || new Uint8Array(0);
      const wH = ch.length >= 24 ? u32(ch, 16) : 0;
      const hH = ch.length >= 24 ? u32(ch, 20) : 0;
      const px = imagePixelSize(bin.bytes, bin.ext);
      const e = emuSize(wH, hH, px, ctx.maxImageW);
      const idx = ctx.model.media.length;
      ctx.model.media.push({ ext: bin.ext, mime: IMG_MIME[bin.ext] || 'image/png', bytes: bin.bytes });
      out.push({ t: 'img', media: idx, w: e.w, h: e.h });
      return;
    }
    // 그림이 아닌 도형: 글상자 안 글자를 별도 문단으로 옮기고, 글자가 없으면 도형으로 셉니다.
    const paraNodes = collectParaNodes(comp);
    const inner = [];
    for (const pn of paraNodes) parseHwpPara(pn, ctx, inner);
    const hasText = inner.some((b) => b.t === 'p' ? b.runs.some((r) => r.text.trim()) : true);
    if (hasText) {
      for (const b of inner) out.push(b);
      ctx.report.add('textbox');
    } else {
      ctx.report.add('shape');
    }
  }

  function parseHwpTable(ctrl, ctx, out) {
    const flat = flattenNoPara(ctrl.children || [], []);
    const tbl = flat.find((r) => r.tag === 0x4D);
    if (!tbl || tbl.data.length < 8) { ctx.report.add('shape'); return; }
    const cells = [];
    let cur = null;
    let caption = null;
    for (const r of flat) {
      if (r.tag === 0x48) {
        if (r.data.length >= 32) {
          cur = { c: u16(r.data, 6), r: u16(r.data, 8), cs: Math.max(1, u16(r.data, 10)), rs: Math.max(1, u16(r.data, 12)), blocks: [] };
          cells.push(cur);
        } else {
          cur = null;
          caption = { blocks: [] };
        }
      } else if (r.tag === 0x42) {
        if (cur) parseHwpPara(r, ctx, cur.blocks);
        else if (caption) parseHwpPara(r, ctx, caption.blocks);
      }
    }
    out.push(normalizeTable(cells));
    if (caption && caption.blocks.length) out.push(...caption.blocks);
  }

  for (const key of sectionKeys) {
    const secBytes = await decomp(cfb.readStream(cfb.byPath.get(key)));
    const tree = buildRecordTree(parseRecords(secBytes));
    for (const node of tree) {
      if (node.tag === 0x42) parseHwpPara(node, ctx, model.blocks);
    }
  }
  if (!model.blocks.length) model.blocks.push(emptyP());
  return model;
}

// =========================================================================
// 3) 문서 모델 → OOXML(.docx) 파트
// =========================================================================
const W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
  + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
  + ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'
  + ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
  + ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

function emitRun(run) {
  if (!run.text) return '';
  const pr = [];
  if (run.b) pr.push('<w:b/><w:bCs/>');
  if (run.i) pr.push('<w:i/><w:iCs/>');
  if (run.color && run.color !== '000000') pr.push(`<w:color w:val="${run.color}"/>`);
  if (run.sz && run.sz !== 20) pr.push(`<w:sz w:val="${run.sz}"/><w:szCs w:val="${run.sz}"/>`);
  if (run.u) pr.push('<w:u w:val="single"/>');
  const rPr = pr.length ? `<w:rPr>${pr.join('')}</w:rPr>` : '';
  const parts = String(run.text).split('\n');
  let inner = '';
  parts.forEach((t, idx) => {
    if (idx > 0) inner += '<w:br/>';
    if (t) inner += `<w:t xml:space="preserve">${xmlEsc(t)}</w:t>`;
  });
  return `<w:r>${rPr}${inner}</w:r>`;
}

function emitParagraph(block) {
  const pr = [];
  if (block.style >= 1 && block.style <= 6) pr.push(`<w:pStyle w:val="Heading${block.style}"/>`);
  else if (block.style === 7) pr.push('<w:pStyle w:val="Title"/>');
  if (block.align && block.align !== 'both') pr.push(`<w:jc w:val="${block.align}"/>`);
  const pPr = pr.length ? `<w:pPr>${pr.join('')}</w:pPr>` : '';
  // 같은 글자 모양이 이어지는 run은 하나로 합칩니다. (HWP 5.0은 글자 속성이 바뀔 때마다 run이 나뉘어 있어 그대로 두면 글자마다 <w:r>이 생깁니다)
  let runs = '';
  let cur = null;
  const flushRun = () => { if (cur) { runs += emitRun(cur); cur = null; } };
  for (const run of block.runs || []) {
    if (!run || !run.text) continue;
    const key = (run.b ? 1 : 0) + '|' + (run.i ? 1 : 0) + '|' + (run.u ? 1 : 0) + '|' + (run.sz || 0) + '|' + (run.color || '');
    if (cur && cur.key === key) {
      cur.text += run.text;
    } else {
      flushRun();
      cur = { key, text: run.text, b: run.b, i: run.i, u: run.u, sz: run.sz, color: run.color };
    }
  }
  flushRun();
  return `<w:p>${pPr}${runs}</w:p>`;
}

export function buildDocxParts(model) {
  const media = model.media || [];
  const rels = [];
  media.forEach((m, i) => {
    rels.push({ id: `rIdImg${i + 1}`, type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image', target: `media/image${i + 1}.${m.ext}` });
  });
  rels.push({ id: 'rIdStyles', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles', target: 'styles.xml' });
  rels.push({ id: 'rIdSettings', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings', target: 'settings.xml' });

  let docPrId = 0;
  const emitImg = (b) => {
    docPrId++;
    const cx = Math.max(1, Math.round(b.w || 300 * 9525));
    const cy = Math.max(1, Math.round(b.h || 200 * 9525));
    const rid = `rIdImg${b.media + 1}`;
    const name = `image${b.media + 1}.${(media[b.media] && media[b.media].ext) || 'png'}`;
    return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing>'
      + `<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>`
      + `<wp:docPr id="${docPrId}" name="Picture ${docPrId}" descr="${xmlEsc(b.alt || '')}"/>`
      + '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'
      + '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
      + `<pic:pic><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${xmlEsc(name)}"/><pic:cNvPicPr/></pic:nvPicPr>`
      + `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
      + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>`
      + '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  };

  const contentW = model.page ? Math.max(4000, model.page.w - model.page.left - model.page.right) : 9638;

  const emitTable = (tbl) => {
    const N = Math.max(1, tbl.cols);
    const colW = Math.max(1, Math.floor(contentW / N));
    const borders = '<w:tblBorders>'
      + '<w:top w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:left w:val="single" w:sz="4" w:space="0" w:color="808080"/>'
      + '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:right w:val="single" w:sz="4" w:space="0" w:color="808080"/>'
      + '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="808080"/>'
      + '</w:tblBorders>';
    let xml = `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="${colW * N}" w:type="dxa"/>${borders}`
      + '<w:tblLayout w:type="fixed"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>';
    xml += `<w:tblGrid>${`<w:gridCol w:w="${colW}"/>`.repeat(N)}</w:tblGrid>`;
    const rows = tbl.rows || [];
    // 점유 격자: (r,c) → { cell, start }
    const cover = new Map();
    rows.forEach((row, r) => {
      for (const cell of row.cells || []) {
        const rs = cell.rs || 1; const cs = cell.cs || 1;
        for (let rr = r; rr < Math.min(rows.length, r + rs); rr++) {
          for (let cc = cell.c; cc < Math.min(N, cell.c + cs); cc++) {
            cover.set(`${rr},${cc}`, { cell, c: cc, start: rr === r && cc === cell.c, rs, cs });
          }
        }
      }
    });
    for (let r = 0; r < rows.length; r++) {
      xml += '<w:tr>';
      let c = 0;
      while (c < N) {
        const cv = cover.get(`${r},${c}`);
        if (!cv) {
          xml += `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/></w:tcPr><w:p/></w:tc>`;
          c++;
          continue;
        }
        const span = Math.max(1, Math.min(cv.cs, N - cv.c));
        const tw = colW * span;
        let tcPr = `<w:tcW w:w="${tw}" w:type="dxa"/>`;
        if (cv.cs > 1) tcPr += `<w:gridSpan w:val="${span}"/>`;
        if (cv.cell.rs > 1) tcPr += cv.start ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>';
        let inner = '';
        if (cv.start) {
          for (const b of cv.cell.blocks || []) inner += emitBlock(b);
          if (!inner) inner = '<w:p/>';
        } else inner = '<w:p/>';
        xml += `<w:tc><w:tcPr>${tcPr}</w:tcPr>${inner}</w:tc>`;
        c = cv.c + span > c ? cv.c + span : c + 1;
      }
      xml += '</w:tr>';
    }
    xml += '</w:tbl>';
    return xml;
  };

  const emitBlock = (b) => {
    if (b.t === 'p') return emitParagraph(b);
    if (b.t === 'img') return emitImg(b);
    if (b.t === 'tbl') return emitTable(b);
    return '';
  };

  let body = (model.blocks || []).map(emitBlock).join('');
  if (!body) body = '<w:p/>';

  const pg = model.page || { w: 11906, h: 16838, left: 1134, right: 1134, top: 1134, bottom: 1134 };
  const sectPr = `<w:sectPr><w:pgSz w:w="${pg.w}" w:h="${pg.h}"/>`
    + `<w:pgMar w:top="${pg.top}" w:right="${pg.right}" w:bottom="${pg.bottom}" w:left="${pg.left}" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>`;

  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + `<w:document ${W_NS}><w:body>${body}${sectPr}</w:body></w:document>`;

  // styles.xml
  const headingSizes = { 1: 36, 2: 32, 3: 28, 4: 26, 5: 24, 6: 22 };
  let headingStyles = '';
  for (let lv = 1; lv <= 6; lv++) {
    headingStyles += `<w:style w:type="paragraph" w:styleId="Heading${lv}"><w:name w:val="heading ${lv}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>`
      + `<w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${lv === 1 ? 240 : 200}" w:after="100"/><w:outlineLvl w:val="${lv - 1}"/></w:pPr>`
      + `<w:rPr><w:b/><w:bCs/><w:sz w:val="${headingSizes[lv]}"/><w:szCs w:val="${headingSizes[lv]}"/></w:rPr></w:style>`;
  }
  const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + `<w:styles ${W_NS}>`
    + '<w:docDefaults><w:rPrDefault><w:rPr>'
    + '<w:rFonts w:ascii="Malgun Gothic" w:hAnsi="Malgun Gothic" w:eastAsia="Malgun Gothic" w:cs="Malgun Gothic"/>'
    + '<w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/>'
    + '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'
    + '<w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="44"/><w:szCs w:val="44"/></w:rPr></w:style>'
    + headingStyles
    + '<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:uiPriority w:val="39"/>'
    + '<w:tblPr><w:tblBorders>'
    + '<w:top w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:left w:val="single" w:sz="4" w:space="0" w:color="808080"/>'
    + '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:right w:val="single" w:sz="4" w:space="0" w:color="808080"/>'
    + '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="808080"/>'
    + '</w:tblBorders></w:tblPr></w:style>'
    + '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/>'
    + '<w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/>'
    + '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>'
    + '</w:styles>';

  const settingsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + `<w:settings ${W_NS}><w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/>`
    + '<w:characterSpacingControl w:val="compressPunctuation"/>'
    + '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>';

  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + [...new Set(media.map((m) => m.ext))].map((ext) => `<Default Extension="${ext}" ContentType="${IMG_MIME[ext] || 'application/octet-stream'}"/>`).join('')
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
    + '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
    + '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
    + '</Types>';

  const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
    + '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>'
    + '</Relationships>';

  const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.map((r) => `<Relationship Id="${r.id}" Type="${r.type}" Target="${r.target}"/>`).join('')}</Relationships>`;

  const coreXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    + `<dc:title>${xmlEsc(model.title || '')}</dc:title><dc:creator>WorkOnDevice</dc:creator><cp:lastModifiedBy>WorkOnDevice</cp:lastModifiedBy></cp:coreProperties>`;

  const appXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>WorkOnDevice HWP·HWPX → DOCX</Application></Properties>';

  const tee = new TextEncoder();
  const parts = [
    { name: '[Content_Types].xml', data: tee.encode(contentTypes) },
    { name: '_rels/.rels', data: tee.encode(rootRels) },
    { name: 'word/document.xml', data: tee.encode(documentXml) },
    { name: 'word/styles.xml', data: tee.encode(stylesXml) },
    { name: 'word/settings.xml', data: tee.encode(settingsXml) },
    { name: 'word/_rels/document.xml.rels', data: tee.encode(docRels) },
    { name: 'docProps/core.xml', data: tee.encode(coreXml) },
    { name: 'docProps/app.xml', data: tee.encode(appXml) },
  ];
  media.forEach((m, i) => parts.push({ name: `word/media/image${i + 1}.${m.ext}`, data: m.bytes }));
  return parts;
}

// =========================================================================
// 4) 공개 진입점
// =========================================================================
export async function convertToDocx(bytes, fileName, opts = {}) {
  const report = createReport();
  const name = String(fileName || '');
  const head = bytes.subarray(0, 8);
  let kind = '';
  if (head[0] === 0x50 && head[1] === 0x4b) kind = 'hwpx';
  else if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) kind = 'hwp';
  else if (/\.hwpx$/i.test(name)) kind = 'hwpx';
  else if (/\.hwp$/i.test(name)) kind = 'hwp';
  else throw new Error('HWP·HWPX 파일이 아닙니다. .hwpx 또는 .hwp 파일을 선택해 주세요.');

  const model = kind === 'hwpx' ? await parseHwpxModel(bytes, report) : await parseHwpModel(bytes, report);
  model.kind = kind;
  if (opts && opts.maxImageW) { /* 사이즈 상한은 emuSize 기본값을 사용 */ }
  const parts = buildDocxParts(model);
  const stats = countStats(model);
  const warnings = report.list();
  return { kind, model, parts, stats, warnings };
}
