// HWPX (OWPML: ZIP + XML) -> Markdown, fully client-side. No dependencies.
// ZIP reading supports stored + deflate entries; inflate is injected so the
// same code runs in browsers (DecompressionStream) and Node tests (zlib).

export async function browserInflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function parseZipEntries(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  // Find End Of Central Directory record.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP 구조를 찾을 수 없습니다. HWPX 파일이 맞는지 확인해 주세요.');
  const count = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  const entries = new Map();
  const decoder = new TextDecoder('utf-8');
  for (let n = 0; n < count; n++) {
    if (view.getUint32(off, true) !== 0x02014b50) break;
    const method = view.getUint16(off + 10, true);
    const compSize = view.getUint32(off + 20, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOff = view.getUint32(off + 42, true);
    const name = decoder.decode(bytes.subarray(off + 46, off + 46 + nameLen));
    // Local header: skip to data.
    const lNameLen = view.getUint16(localOff + 26, true);
    const lExtraLen = view.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    entries.set(name, { method, data: bytes.subarray(dataStart, dataStart + compSize) });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function entryText(entries, name, inflate) {
  const e = entries.get(name);
  if (!e) return null;
  const raw = e.method === 0 ? e.data : await inflate(e.data);
  return new TextDecoder('utf-8').decode(raw);
}

// --- Minimal XML tree parser (elements, attributes, text, CDATA) ---
export function parseXml(xml) {
  const root = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  let i = 0;
  const decode = (s) => s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&');
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    if (lt < 0) { stack.at(-1).text += decode(xml.slice(i)); break; }
    if (lt > i) stack.at(-1).text += decode(xml.slice(i, lt));
    if (xml.startsWith('<!--', lt)) { i = xml.indexOf('-->', lt) + 3; continue; }
    if (xml.startsWith('<?', lt)) { i = xml.indexOf('?>', lt) + 2; continue; }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt);
      stack.at(-1).text += xml.slice(lt + 9, end);
      i = end + 3; continue;
    }
    const gt = xml.indexOf('>', lt);
    if (gt < 0) break;
    let tag = xml.slice(lt + 1, gt);
    i = gt + 1;
    if (tag.startsWith('!')) continue;
    if (tag.startsWith('/')) { if (stack.length > 1) stack.pop(); continue; }
    const selfClose = tag.endsWith('/');
    if (selfClose) tag = tag.slice(0, -1);
    const sp = tag.search(/\s/);
    const name = sp < 0 ? tag : tag.slice(0, sp);
    const attrs = {};
    if (sp >= 0) {
      const re = /([\w:.-]+)\s*=\s*"([^"]*)"|([\w:.-]+)\s*=\s*'([^']*)'/g;
      let m;
      while ((m = re.exec(tag.slice(sp)))) attrs[m[1] || m[3]] = decode(m[2] ?? m[4] ?? '');
    }
    const node = { name, attrs, children: [], text: '' };
    stack.at(-1).children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root.children[0] || root;
}

const local = (name) => name.split(':').pop();
function findAll(node, name, out = []) {
  for (const c of node.children || []) {
    if (local(c.name) === name) out.push(c);
    findAll(c, name, out);
  }
  return out;
}
function child(node, name) { return (node.children || []).find((c) => local(c.name) === name); }

function parseHeader(xml) {
  const styles = new Map(); const charPrs = new Map();
  if (!xml) return { styles, charPrs };
  const root = parseXml(xml);
  for (const s of findAll(root, 'style')) {
    styles.set(String(s.attrs.id), `${s.attrs.name || ''} ${s.attrs.engName || ''}`.trim());
  }
  for (const c of findAll(root, 'charPr')) {
    charPrs.set(String(c.attrs.id), {
      bold: !!child(c, 'bold'),
      italic: !!child(c, 'italic'),
      height: Number(c.attrs.height || 0), // 1/100 pt
    });
  }
  return { styles, charPrs };
}

function escapeMd(s) { return s.replace(/([\\`*_{}[\]()#+\-.!|<>])/g, '\\$1'); }

// 빠지거나 단순화되는 요소(알림용): 그림이 아닌 도형·개체
const SHAPE_TAGS = new Set(['rect', 'line', 'ellipse', 'arc', 'polygon', 'curve', 'connectLine', 'container',
  'textArt', 'ole', 'chart', 'video', 'object', 'equation', 'eq']);

function runText(run, ctx) {
  let out = '';
  for (const node of run.children) {
    const ln = local(node.name);
    if (ln === 't') out += node.text;
    else if (ln === 'tab') out += '\t';
    else if (ln === 'lineBreak') out += '  \n';
    else if (ln === 'pic') {
      const img = findAll(node, 'img')[0];
      const ref = img?.attrs['binaryItemIDRef'] || '';
      const file = ctx.binData.get(ref);
      const exists = !!(file && ctx.entries && ctx.entries.has(file));
      if (exists) { ctx.stats.images += 1; out += `![이미지](${file})`; }
      else { ctx.omitted.missingImages += 1; out += '![이미지]'; }
    } else if (ln === 'tbl') out += `\n\n${tableMd(node, ctx)}\n\n`;
    else if (ln === 'ctrl') {
      for (const c of node.children || []) {
        const cn = local(c.name);
        if (cn === 'header' || cn === 'footer') ctx.omitted.headers += 1;
        else if (cn === 'colPr' && Number(c.attrs.colCount || 1) > 1) ctx.omitted.columns += 1;
      }
    } else if (SHAPE_TAGS.has(ln)) { ctx.omitted.objects += 1; }
    else if (ln === 'footNote' || ln === 'endNote') {
      const paras = findAll(node, 'p').map((p) => paragraphText(p, ctx).trim()).filter(Boolean);
      if (paras.length) { ctx.notes.push(paras.join(' ')); out += `[^${ctx.notes.length}]`; }
    }
  }
  return out;
}

function paragraphText(p, ctx) {
  let out = '';
  for (const run of p.children.filter((c) => local(c.name) === 'run')) {
    let text = runText(run, ctx);
    const cp = ctx.charPrs.get(String(run.attrs.charPrIDRef));
    const trimmed = text.trim();
    if (cp && trimmed && !text.includes('\n\n')) {
      const lead = text.match(/^\s*/)[0]; const trail = text.match(/\s*$/)[0];
      let core = trimmed;
      if (cp.bold && cp.italic) core = `***${core}***`;
      else if (cp.bold) core = `**${core}**`;
      else if (cp.italic) core = `*${core}*`;
      text = lead + core + trail;
    }
    out += text;
  }
  return out;
}

function tableMd(tbl, ctx) {
  const rows = [];
  let merged = 0;
  for (const tr of tbl.children.filter((c) => local(c.name) === 'tr')) {
    const cells = [];
    for (const tc of tr.children.filter((c) => local(c.name) === 'tc')) {
      const paras = [];
      const sub = child(tc, 'subList') || tc;
      for (const p of sub.children.filter((c) => local(c.name) === 'p')) {
        const t = paragraphText(p, ctx).trim();
        if (t) paras.push(t);
      }
      cells.push(paras.join('<br>').replace(/\|/g, '\\|').replace(/\n/g, ' '));
      const cs = child(tc, 'cellSpan');
      const span = Number(tc.attrs.colSpan || cs?.attrs.colSpan || 1);
      const rspan = Number(tc.attrs.rowSpan || cs?.attrs.rowSpan || 1);
      if (rspan > 1) merged += 1;
      for (let s = 1; s < span; s++) cells.push('');
    }
    if (cells.length) rows.push(cells);
  }
  if (merged) ctx.omitted.simplifiedTables += 1;
  if (!rows.length) return '';
  const width = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => [...r, ...Array(width - r.length).fill('')]);
  const line = (r) => `| ${r.join(' | ')} |`;
  return [line(norm[0]), `| ${Array(width).fill('---').join(' | ')} |`, ...norm.slice(1).map(line)].join('\n');
}

function headingLevel(p, ctx, text) {
  const styleName = ctx.styles.get(String(p.attrs.styleIDRef)) || '';
  const m = styleName.match(/(?:제목|Heading|개요)\s*([1-6])?/i);
  if (m) return Math.min(6, Number(m[1] || 1));
  if (/제목|title/i.test(styleName)) return 1;
  // Heuristic: single run, large type, short text.
  const runs = p.children.filter((c) => local(c.name) === 'run');
  if (runs.length && text.length <= 80) {
    const heights = runs.map((r) => ctx.charPrs.get(String(r.attrs.charPrIDRef))?.height || 0);
    const max = Math.max(...heights);
    if (max >= 2000) return 1;
    if (max >= 1600) return 2;
    if (max >= 1400) return 3;
  }
  return 0;
}

export async function hwpxToMarkdown(buffer, inflate = browserInflate) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error('HWPX(ZIP) 형식이 아닙니다. 구형 .hwp 바이너리는 아직 지원하지 않습니다. 한글에서 "다른 이름으로 저장 → HWPX"로 변환해 주세요.');
  }
  const entries = parseZipEntries(buffer);
  const sectionNames = [...entries.keys()]
    .filter((n) => /(^|\/)section\d+\.xml$/i.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  if (!sectionNames.length) throw new Error('본문(section*.xml)을 찾을 수 없습니다. 손상되었거나 지원하지 않는 HWPX입니다.');

  const headerName = [...entries.keys()].find((n) => /(^|\/)header\.xml$/i.test(n));
  const { styles, charPrs } = parseHeader(headerName ? await entryText(entries, headerName, inflate) : null);

  // Map binaryItemIDRef -> BinData path via content.hpf manifest.
  const binData = new Map();
  const hpfName = [...entries.keys()].find((n) => /content\.hpf$/i.test(n));
  if (hpfName) {
    const hpf = await entryText(entries, hpfName, inflate);
    for (const m of hpf.matchAll(/<opf:item[^>]*id="([^"]+)"[^>]*href="([^"]+)"/g)) binData.set(m[1], m[2]);
    for (const m of hpf.matchAll(/<opf:item[^>]*href="([^"]+)"[^>]*id="([^"]+)"/g)) binData.set(m[2], m[1]);
  }

  const ctx = { styles, charPrs, binData, notes: [], entries,
    stats: { images: 0 },
    omitted: { missingImages: 0, simplifiedTables: 0, objects: 0, headers: 0, columns: 0 } };
  const blocks = [];
  let paragraphCount = 0; let tableCount = 0;

  for (const name of sectionNames) {
    const root = parseXml(await entryText(entries, name, inflate));
    const topParas = root.children.filter((c) => local(c.name) === 'p');
    for (const p of topParas) {
      paragraphCount++;
      const tables = findAll(p, 'tbl');
      // Paragraph that only wraps a table: emit table alone.
      const text = paragraphText(p, ctx).trim();
      if (p.attrs.pageBreak === '1' && blocks.length) blocks.push('---');
      if (!text) continue;
      if (tables.length) tableCount += tables.length;
      if (text.startsWith('|')) { blocks.push(text); continue; }
      const level = headingLevel(p, ctx, text.replace(/\*\*/g, ''));
      if (level) blocks.push(`${'#'.repeat(level)} ${text.replace(/\*\*/g, '')}`);
      else if (/^[-•·]\s+/.test(text)) blocks.push(text.replace(/^[-•·]\s+/, '- '));
      else blocks.push(text);
    }
  }
  if (ctx.notes.length) {
    blocks.push(ctx.notes.map((n, i) => `[^${i + 1}]: ${n}`).join('\n'));
  }
  return {
    markdown: blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim() + '\n',
    stats: { sections: sectionNames.length, paragraphs: paragraphCount, tables: tableCount, images: ctx.stats.images,
      notes: ctx.notes.length, omitted: ctx.omitted },
  };
}

export { escapeMd };
