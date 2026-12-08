'use strict';
// Ghép nhiều file thuyết minh Word (cùng template) thành 1 file:
//   [Bìa chung] [Mục lục chung] [Bìa biện pháp 1][Nội dung 1] [Bìa biện pháp 2][Nội dung 2] ...
// - Bỏ mục lục riêng của từng file (giữ bìa làm trang ngăn chương).
// - Đánh lại số đề mục với tiền tố mã biện pháp: I.5.1, I.5.6.2 ...
// - Chép hình / OLE (Visio) / header / footer / danh sách đánh số / style thiếu sang file mới.
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const path = require('path').posix;

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const O = 'urn:schemas-microsoft-com:office:office';
const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';

const parse = (s) => new DOMParser().parseFromString(s, 'text/xml');
const ser = (d) => new XMLSerializer().serializeToString(d);
const kids = (n) => Array.from(n.childNodes).filter((c) => c.nodeType === 1);
const byLocal = (n, local, ns = W) => Array.from(n.getElementsByTagNameNS(ns, local));
const child = (n, local, ns = W) => (n ? kids(n).find((c) => c.localName === local && c.namespaceURI === ns) || null : null);
const attr = (n, local, ns = W) => (n && n.getAttributeNS(ns, local)) || '';
const textOf = (n) => byLocal(n, 't').map((t) => t.textContent).join('');
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function readPkg(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const get = async (p) => (zip.file(p) ? parse(await zip.file(p).async('string')) : null);
  return {
    zip,
    doc: await get('word/document.xml'),
    rels: await get('word/_rels/document.xml.rels'),
    ct: await get('[Content_Types].xml'),
    num: await get('word/numbering.xml'),
    styles: await get('word/styles.xml'),
    settings: await get('word/settings.xml'),
  };
}

function relMap(relsDom) {
  const m = new Map();
  if (relsDom) for (const r of kids(relsDom.documentElement)) {
    m.set(r.getAttribute('Id'), { type: r.getAttribute('Type'), target: r.getAttribute('Target'), mode: r.getAttribute('TargetMode') });
  }
  return m;
}

const isHeading = (p) => {
  if (!p || p.localName !== 'p') return 0;
  const m = attr(child(child(p, 'pPr'), 'pStyle'), 'val').match(/^Heading([1-9])$/i);
  return m ? +m[1] : 0;
};
const hasSect = (p) => p.localName === 'p' && !!child(child(p, 'pPr'), 'sectPr');

// ---------------------------------------------------------------- numbering
function maxId(dom, tag, idAttr) {
  return Math.max(0, ...byLocal(dom, tag).map((e) => +attr(e, idAttr) || 0));
}
const randHex = () => Array.from({ length: 8 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');

function findNum(numDom, numId) {
  return byLocal(numDom, 'num').find((n) => attr(n, 'numId') === String(numId)) || null;
}
function findAbstract(numDom, id) {
  return byLocal(numDom, 'abstractNum').find((n) => attr(n, 'abstractNumId') === String(id)) || null;
}

// Chép abstractNum + num từ file nguồn sang file đích, trả về numId mới.
function cloneNumbering(srcNum, srcNumId, dst, { prefix } = {}) {
  const sn = findNum(srcNum, srcNumId);
  if (!sn) return null;
  const sa = findAbstract(srcNum, attr(child(sn, 'abstractNumId'), 'val'));
  if (!sa) return null;
  const root = dst.documentElement;
  const newAbs = maxId(dst, 'abstractNum', 'abstractNumId') + 1;
  const newNum = maxId(dst, 'num', 'numId') + 1;
  const a = dst.importNode(sa, true);
  a.setAttributeNS(W, 'w:abstractNumId', String(newAbs));
  const nsid = child(a, 'nsid'); if (nsid) nsid.setAttributeNS(W, 'w:val', randHex());
  for (const tag of ['tmpl', 'styleLink', 'numStyleLink']) { const e = child(a, tag); if (e) a.removeChild(e); }
  for (const lvl of byLocal(a, 'lvl')) {
    const ps = child(lvl, 'pStyle'); if (ps) lvl.removeChild(ps);
    if (prefix && +attr(lvl, 'ilvl') <= 3) {
      const t = child(lvl, 'lvlText');
      if (t) t.setAttributeNS(W, 'w:val', `${prefix}.${attr(t, 'val').replace(/\.$/, '')}`);
    }
  }
  const firstNum = byLocal(dst, 'num')[0];
  firstNum ? root.insertBefore(a, firstNum) : root.appendChild(a);
  const n = dst.importNode(sn, true);
  n.setAttributeNS(W, 'w:numId', String(newNum));
  child(n, 'abstractNumId').setAttributeNS(W, 'w:val', String(newAbs));
  root.appendChild(n);
  return newNum;
}

// ---------------------------------------------------------------- styles
function copyMissingStyles(srcStyles, dstStyles, usedIds, warnings) {
  const has = (id) => byLocal(dstStyles, 'style').some((s) => attr(s, 'styleId') === id);
  const find = (id) => byLocal(srcStyles, 'style').find((s) => attr(s, 'styleId') === id);
  const queue = [...usedIds];
  while (queue.length) {
    const id = queue.pop();
    if (!id || has(id)) continue;
    const s = find(id);
    if (!s) continue;
    const c = dstStyles.importNode(s, true);
    for (const np of byLocal(c, 'numPr')) np.parentNode.removeChild(np);
    dstStyles.documentElement.appendChild(c);
    warnings.push(`Đã chép style thiếu "${id}" từ file nguồn.`);
    for (const t of ['basedOn', 'next', 'link']) queue.push(attr(child(s, t), 'val'));
  }
}

// ---------------------------------------------------------------- parts / relationships
class Importer {
  constructor(base, src, tag, warnings) {
    this.base = base; this.src = src; this.tag = tag; this.warnings = warnings;
    this.srcRels = relMap(src.rels);
    this.cache = new Map(); // rId nguồn -> rId đích
    this.partCache = new Map();
  }
  addRel(type, target, mode) {
    const root = this.base.rels.documentElement;
    let i = 1, id;
    const ids = new Set(kids(root).map((r) => r.getAttribute('Id')));
    do { id = `rIdM${this.tag}_${i++}`; } while (ids.has(id));
    const r = this.base.rels.createElementNS(PR, 'Relationship');
    r.setAttribute('Id', id); r.setAttribute('Type', type); r.setAttribute('Target', target);
    if (mode) r.setAttribute('TargetMode', mode);
    root.appendChild(r);
    return id;
  }
  ensureContentType(srcPath, dstPath) {
    const ext = path.extname(dstPath).slice(1).toLowerCase();
    const root = this.base.ct.documentElement;
    const ov = kids(this.src.ct.documentElement).find((e) => e.localName === 'Override' && e.getAttribute('PartName') === '/' + srcPath);
    if (ov) {
      const o = this.base.ct.createElementNS(CT, 'Override');
      o.setAttribute('PartName', '/' + dstPath); o.setAttribute('ContentType', ov.getAttribute('ContentType'));
      root.appendChild(o);
      return;
    }
    const has = kids(root).some((e) => e.localName === 'Default' && (e.getAttribute('Extension') || '').toLowerCase() === ext);
    if (has) return;
    const df = kids(this.src.ct.documentElement).find((e) => e.localName === 'Default' && (e.getAttribute('Extension') || '').toLowerCase() === ext);
    const d = this.base.ct.createElementNS(CT, 'Default');
    d.setAttribute('Extension', ext);
    d.setAttribute('ContentType', df ? df.getAttribute('ContentType') : 'application/octet-stream');
    root.appendChild(d);
  }
  // Chép 1 part (và các part nó trỏ tới) sang file đích, trả về đường dẫn đích.
  async copyPart(srcPath) {
    if (this.partCache.has(srcPath)) return this.partCache.get(srcPath);
    const file = this.src.zip.file(srcPath);
    if (!file) { this.warnings.push(`Thiếu part ${srcPath} trong file nguồn.`); return null; }
    const dst = `${path.dirname(srcPath)}/d${this.tag}_${path.basename(srcPath)}`;
    this.partCache.set(srcPath, dst);
    this.base.zip.file(dst, await file.async('nodebuffer'));
    this.ensureContentType(srcPath, dst);
    const relPath = `${path.dirname(srcPath)}/_rels/${path.basename(srcPath)}.rels`;
    const relFile = this.src.zip.file(relPath);
    if (relFile) {
      const dom = parse(await relFile.async('string'));
      for (const r of kids(dom.documentElement)) {
        if (r.getAttribute('TargetMode') === 'External') continue;
        const t = path.normalize(path.join(path.dirname(srcPath), r.getAttribute('Target')));
        const nt = await this.copyPart(t);
        if (nt) r.setAttribute('Target', path.relative(path.dirname(dst), nt));
      }
      this.base.zip.file(`${path.dirname(dst)}/_rels/${path.basename(dst)}.rels`, ser(dom));
    }
    return dst;
  }
  async mapRel(rid) {
    if (this.cache.has(rid)) return this.cache.get(rid);
    const r = this.srcRels.get(rid);
    if (!r) { this.warnings.push(`Không thấy quan hệ ${rid} trong file nguồn.`); return rid; }
    let id;
    if (r.mode === 'External') id = this.addRel(r.type, r.target, 'External');
    else {
      const sp = path.normalize(path.join('word', r.target));
      const dp = await this.copyPart(sp);
      id = dp ? this.addRel(r.type, path.relative('word', dp), null) : rid;
    }
    this.cache.set(rid, id);
    return id;
  }
  // Đổi mọi thuộc tính trỏ quan hệ (r:id, r:embed, r:link, o:relid, r:pict ...) trong nhánh `node`.
  async remap(node) {
    const todo = [];
    const walk = (n) => {
      if (n.nodeType !== 1) return;
      for (let i = 0; i < n.attributes.length; i++) {
        const a = n.attributes.item(i);
        if (a.namespaceURI === R || (a.namespaceURI === O && a.localName === 'relid')) todo.push(a);
      }
      for (const c of Array.from(n.childNodes)) walk(c);
    };
    walk(node);
    for (const a of todo) { const v = await this.mapRel(a.value); a.value = v; a.nodeValue = v; }
  }
}

// ---------------------------------------------------------------- front matter
function para(opts) {
  const { text = '', size = 28, bold = false, align = 'center', before = 0, after = 120, caps = false } = opts;
  if (!text) return `<w:p xmlns:w="${W}"><w:pPr><w:spacing w:before="${before}" w:after="${after}"/></w:pPr></w:p>`;
  return `<w:p xmlns:w="${W}"><w:pPr><w:spacing w:before="${before}" w:after="${after}"/><w:jc w:val="${align}"/></w:pPr>` +
    `<w:r><w:rPr>${bold ? '<w:b/>' : ''}${caps ? '<w:caps/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r></w:p>`;
}
function tocPara() {
  return `<w:p xmlns:w="${W}"><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>` +
    `<w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r>` +
    `<w:r><w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r><w:t>Nhấn chuột phải chọn "Cập nhật trường" (hoặc F9) để lập mục lục.</w:t></w:r>` +
    `<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>`;
}
function plainSection(sectPrSrc) {
  const s = sectPrSrc.cloneNode(true);
  for (const e of kids(s)) if (['headerReference', 'footerReference', 'titlePg'].includes(e.localName)) s.removeChild(e);
  const p = parse(`<w:p xmlns:w="${W}"><w:pPr/></w:p>`).documentElement;
  child(p, 'pPr').appendChild(p.ownerDocument.importNode(s, true));
  return p;
}

function frontMatter(info) {
  const v = (k, d = '') => (info && info[k]) || d;
  const x = [
    para({ before: 1200 }),
    para({ text: v('ChuDauTu'), size: 28, bold: true, caps: true }),
    para({ before: 1800 }),
    para({ text: 'THUYẾT MINH BIỆN PHÁP THI CÔNG', size: 40, bold: true, after: 400 }),
    para({ text: v('TenCongTrinh', '[Tên công trình]'), size: 32, bold: true, after: 400 }),
    para({ text: v('DiaDiem') ? `Địa điểm: ${v('DiaDiem')}` : '', size: 26 }),
    para({ before: 1800 }),
    para({ text: v('NhaThau', 'CC1'), size: 28, bold: true }),
    para({ text: v('NgayThang'), size: 26 }),
  ];
  return x.map((s) => parse(s).documentElement);
}

// ---------------------------------------------------------------- merge
/**
 * @param {{buffer:Buffer, ma:string, ten?:string}[]} docs  danh sách thuyết minh theo thứ tự
 * @param {object} info  thông tin dự án: TenCongTrinh, ChuDauTu, DiaDiem, NhaThau, NgayThang ...
 * @returns {Promise<{buffer:Buffer, warnings:string[]}>}
 */
async function mergeDocx(docs, info = {}) {
  if (!docs.length) throw new Error('Chưa chọn thuyết minh nào để ghép.');
  const warnings = [];
  const base = await readPkg(docs[0].buffer);
  const baseBody = child(base.doc.documentElement, 'body');
  const baseFinalSect = child(baseBody, 'sectPr');
  const out = []; // các nút sẽ nằm trong body mới, theo thứ tự
  let docPrId = 100000;
  const bookmarkNames = new Set();
  let bmOffset = 0;

  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    const isBase = i === 0;
    const src = isBase ? base : await readPkg(d.buffer);
    const body = child(src.doc.documentElement, 'body');
    const finalSect = child(body, 'sectPr');
    let list = kids(body).filter((e) => e !== finalSect);
    const imp = isBase ? null : new Importer(base, src, i + 1, warnings);

    // 1) Bỏ mục lục riêng (giữ bìa làm trang ngăn chương)
    const firstH1 = list.findIndex((e) => isHeading(e) === 1);
    const coverEnd = list.findIndex(hasSect);
    if (coverEnd > -1 && firstH1 > coverEnd) list = list.filter((_, k) => k <= coverEnd || k >= firstH1);
    else list = list.filter((e) => !(e.localName === 'sdt' && /\bTOC\b/.test(byLocal(e, 'instrText').map((t) => t.textContent).join(' '))) &&
      attr(child(child(e, 'pPr'), 'pStyle'), 'val') !== 'TOCHeading');

    // 2) Đề mục: số riêng cho từng biện pháp, có tiền tố mã (I.5.1 ...)
    const styleNum = (level) => {
      const st = byLocal(src.styles, 'style').find((s) => attr(s, 'styleId') === `Heading${level}`);
      return st ? attr(child(child(child(st, 'pPr'), 'numPr'), 'numId'), 'val') : '';
    };
    const newHeadNum = new Map();
    for (const p of list.flatMap((e) => byLocal(e, 'p').concat(e.localName === 'p' ? [e] : []))) {
      const lv = isHeading(p);
      if (!lv) continue;
      const srcNumId = styleNum(lv);
      if (!srcNumId) continue;
      if (!newHeadNum.has(srcNumId)) newHeadNum.set(srcNumId, cloneNumbering(src.num, srcNumId, base.num, { prefix: d.ma }));
      const nid = newHeadNum.get(srcNumId);
      if (!nid) continue;
      const pPr = child(p, 'pPr');
      for (const old of byLocal(pPr, 'numPr')) if (old.parentNode === pPr) pPr.removeChild(old);
      const np = src.doc.createElementNS(W, 'w:numPr');
      const il = src.doc.createElementNS(W, 'w:ilvl'); il.setAttributeNS(W, 'w:val', String(lv - 1));
      const ni = src.doc.createElementNS(W, 'w:numId'); ni.setAttributeNS(W, 'w:val', String(nid)); ni.__m = 1;
      np.appendChild(il); np.appendChild(ni);
      // numPr phải đứng sau pStyle/keepNext/... và trước spacing: chèn ngay sau pStyle (hợp lệ với thứ tự CT_PPr khi chỉ có pStyle)
      const ps = child(pPr, 'pStyle');
      const order = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl'];
      let anchor = null;
      for (const c of kids(pPr)) if (order.includes(c.localName)) anchor = c;
      anchor || ps ? pPr.insertBefore(np, (anchor || ps).nextSibling) : pPr.insertBefore(np, pPr.firstChild);
    }

    if (!isBase) {
      // 3) Danh sách đánh số khác trong thân (không phải đề mục)
      const numMap = new Map();
      for (const nid of list.flatMap((e) => byLocal(e, 'numId').concat(e.localName === 'numId' ? [e] : []))) {
        const v = attr(nid, 'val');
        if (v === '0' || nid.__m) continue;
        if (!numMap.has(v)) numMap.set(v, cloneNumbering(src.num, v, base.num));
        const nv = numMap.get(v);
        if (nv) { nid.setAttributeNS(W, 'w:val', String(nv)); nid.__m = 1; }
      }
      // 4) Style thiếu
      const used = new Set();
      for (const e of list) for (const t of ['pStyle', 'rStyle', 'tblStyle']) for (const s of byLocal(e, t)) used.add(attr(s, 'val'));
      copyMissingStyles(src.styles, base.styles, used, warnings);
    }

    // 5) Mục cuối thân -> đoạn ngắt section (giữ header/footer riêng của biện pháp)
    const last = i === docs.length - 1;
    if (finalSect && !last) {
      const p = src.doc.createElementNS(W, 'w:p');
      const pp = src.doc.createElementNS(W, 'w:pPr');
      pp.appendChild(finalSect.cloneNode(true)); p.appendChild(pp);
      list.push(p);
    }

    // 6) Quan hệ (hình, OLE, header/footer, hyperlink ngoài)
    if (!isBase) {
      for (const e of list) await imp.remap(e);
      if (last && finalSect) await imp.remap(finalSect);
    }

    // 7) ID duy nhất: docPr, bookmark
    for (const e of list.concat(last && finalSect ? [finalSect] : [])) {
      for (const dp of byLocal(e, 'docPr', WP)) dp.setAttribute('id', String(docPrId++));
      for (const b of byLocal(e, 'bookmarkStart')) {
        const nm = attr(b, 'name');
        if (nm.startsWith('_Toc') || nm === '_GoBack') { b.parentNode.removeChild(b); continue; }
        if (!isBase) {
          let n2 = nm;
          while (bookmarkNames.has(n2)) n2 = `${nm}_${i + 1}`;
          if (n2 !== nm) b.setAttributeNS(W, 'w:name', n2);
        }
        bookmarkNames.add(attr(b, 'name'));
        b.setAttributeNS(W, 'w:id', String(+attr(b, 'id') + bmOffset));
      }
      for (const b of byLocal(e, 'bookmarkEnd')) b.setAttributeNS(W, 'w:id', String(+attr(b, 'id') + bmOffset));
    }
    bmOffset += 10000;

    // 8) Đưa vào thân của file đích
    for (const e of list) out.push(isBase ? e : base.doc.importNode(e, true));
    if (last && finalSect) out.push(isBase ? finalSect : base.doc.importNode(finalSect, true));
  }

  // Bìa chung + mục lục chung đặt ở đầu
  const front = frontMatter(info).map((e) => base.doc.importNode(e, true));
  const plain = (() => { const p = plainSection(baseFinalSect || child(baseBody, 'sectPr')); return base.doc.importNode(p, true); })();
  const toc = [
    para({ text: 'MỤC LỤC', size: 32, bold: true, after: 240 }),
    tocPara(),
  ].map((s) => base.doc.importNode(parse(s).documentElement, true));
  const plain2 = plain.cloneNode(true);

  while (baseBody.firstChild) baseBody.removeChild(baseBody.firstChild);
  for (const e of [...front, plain, ...toc, plain2, ...out]) baseBody.appendChild(e);

  // Thay thông tin dự án {{...}} trong toàn bộ văn bản
  for (const t of byLocal(baseBody, 't')) {
    if (t.textContent.includes('{{')) {
      const nt = t.textContent.replace(/\{\{(\w+)\}\}/g, (m, k) => (info[k] != null ? info[k] : m));
      t.textContent = nt;
    }
  }

  // Yêu cầu Word cập nhật mục lục khi mở
  if (base.settings) {
    const root = base.settings.documentElement;
    if (!byLocal(root, 'updateFields').length) {
      const u = base.settings.createElementNS(W, 'w:updateFields');
      u.setAttributeNS(W, 'w:val', 'true');
      // updateFields đứng trước các phần tử này trong CT_Settings
      const after = ['hdrShapeDefaults', 'footnotePr', 'endnotePr', 'compat', 'docVars', 'rsids', 'mathPr', 'attachedSchema', 'themeFontLang', 'clrSchemeMapping', 'doNotIncludeSubdocsInStats', 'doNotAutoCompressPictures', 'forceUpgrade', 'captions', 'readModeInkLockDown', 'smartTagType', 'schemaLibrary', 'shapeDefaults', 'doNotEmbedSmartTags', 'decimalSymbol', 'listSeparator'];
      const ref = kids(root).find((c) => after.includes(c.localName));
      ref ? root.insertBefore(u, ref) : root.appendChild(u);
    }
    base.zip.file('word/settings.xml', ser(base.settings));
  }

  base.zip.file('word/document.xml', ser(base.doc));
  base.zip.file('word/_rels/document.xml.rels', ser(base.rels));
  base.zip.file('[Content_Types].xml', ser(base.ct));
  base.zip.file('word/numbering.xml', ser(base.num));
  base.zip.file('word/styles.xml', ser(base.styles));
  const buffer = await base.zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { buffer, warnings };
}

module.exports = { mergeDocx };
