'use strict';
// Quét thư viện thư mục:
//   <goc>/BanVe/<NhaNuoc|TuNhan>/<hạng mục>/<MA>_<tên>.dwg
//   <goc>/ThuyetMinh/<NhaNuoc|TuNhan>/<hạng mục>/<MA>_<tên>.docx
// Hai file được ghép cặp theo MÃ (phần đầu tên file, ví dụ "I.5") + loại + hạng mục.
const fs = require('fs');
const path = require('path');

const LOAI = { NhaNuoc: 'Nhà nước', TuNhan: 'Tư nhân' };

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('_') || e.name.startsWith('~$') || e.name.startsWith('.')) continue; // _LichSu, file tạm
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// "I.5._BPTC_coc_ep_PHC_D600.docx" -> { ma: "I.5", ten: "BPTC coc ep PHC D600" }
function parseTen(file) {
  const base = path.basename(file).replace(/\.[^.]+$/, '');
  const m = base.match(/^((?:[IVXL]+|\d+)(?:\.\d+)*)[._\s-]+(.*)$/i);
  const ma = m ? m[1].toUpperCase() : base;
  const ten = (m ? m[2] : base).replace(/^[._\s-]+/, '').replace(/_/g, ' ').trim();
  return { ma, ten };
}

function scan(goc) {
  const items = new Map();
  const kinds = [['BanVe', '.dwg', 'banVe'], ['ThuyetMinh', '.docx', 'thuyetMinh']];
  for (const [folder, ext, field] of kinds) {
    const base = path.join(goc, folder);
    for (const f of walk(base)) {
      if (path.extname(f).toLowerCase() !== ext) continue;
      const rel = path.relative(base, f).split(path.sep);
      const loaiKey = Object.keys(LOAI).includes(rel[0]) ? rel[0] : null;
      const hangMuc = rel.slice(loaiKey ? 1 : 0, -1).join('/') || '(chưa phân loại)';
      const { ma, ten } = parseTen(f);
      const key = [loaiKey || '', hangMuc, ma].join('|');
      const it = items.get(key) || { ma, ten, loai: loaiKey ? LOAI[loaiKey] : 'Chưa rõ', hangMuc, banVe: null, thuyetMinh: null };
      it[field] = f;
      if (field === 'thuyetMinh' || !it.ten) it.ten = ten;
      items.set(key, it);
    }
  }
  const list = [...items.values()];
  for (const it of list) it.thieu = [!it.banVe && 'bản vẽ', !it.thuyetMinh && 'thuyết minh'].filter(Boolean);
  return list.sort((a, b) => a.loai.localeCompare(b.loai) || a.hangMuc.localeCompare(b.hangMuc) || a.ma.localeCompare(b.ma, 'vi', { numeric: true }));
}

// ---------------------------------------------------------------- cấu trúc thực tế: <goc>/1.BanVe, <goc>/2.ThuyetMinh (tên có thể có số đầu, có/không dấu)
const noDau = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
function findSub(root, re) {
  if (!fs.existsSync(root)) return null;
  const d = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).find((e) => re.test(noDau(e.name).replace(/[^a-z]/g, '')));
  return d ? path.join(root, d.name) : null;
}
function loaiOf(seg) {
  const n = noDau(seg).replace(/[^a-z]/g, '');
  return n === 'nhanuoc' ? 'Nhà nước' : n === 'tunhan' ? 'Tư nhân' : null;
}
function listFiles(dir, ext) {
  return walk(dir).filter((f) => path.extname(f).toLowerCase() === ext).map((f) => {
    const seg = path.relative(dir, f).split(path.sep).slice(0, -1);
    const loai = seg.length ? loaiOf(seg[0]) : null;
    const hm = seg.slice(loai ? 1 : 0).join(' / ');
    const { ma, ten } = parseTen(f);
    return { rel: path.relative(dir, f), file: f, ma, ten, loai: loai || 'Chưa phân loại', hangMuc: hm || '(chung)' };
  }).sort((a, b) => a.loai.localeCompare(b.loai) || a.hangMuc.localeCompare(b.hangMuc) || a.ma.localeCompare(b.ma, 'vi', { numeric: true }) || a.ten.localeCompare(b.ten, 'vi'));
}
function scanLibrary(goc) {
  const out = { goc, banVeDir: null, thuyetMinhDir: null, thuyetMinh: [], banVe: [], khung: [], canhBao: [] };
  if (!goc || !fs.existsSync(goc)) { out.canhBao.push('Chưa chọn thư mục thư viện hoặc thư mục không tồn tại.'); return out; }
  out.banVeDir = findSub(goc, /^\d*banve$/);
  out.thuyetMinhDir = findSub(goc, /^\d*thuyetminh$/);
  if (!out.banVeDir) out.canhBao.push('Không thấy thư mục bản vẽ (tên dạng "1.BanVe") trong thư viện.');
  if (!out.thuyetMinhDir) out.canhBao.push('Không thấy thư mục thuyết minh (tên dạng "2.ThuyetMinh") trong thư viện.');
  if (out.thuyetMinhDir) out.thuyetMinh = listFiles(out.thuyetMinhDir, '.docx');
  if (out.banVeDir) {
    const all = listFiles(out.banVeDir, '.dwg');
    out.khung = all.filter((x) => /khung/i.test(noDau(path.basename(x.file))) || /xref/i.test(x.rel));
    out.banVe = all.filter((x) => !out.khung.includes(x));
  }
  // tự ghép cặp theo mã (nếu bản vẽ có mã đầu tên)
  out.tuGhep = {};
  for (const t of out.thuyetMinh) {
    const b = out.banVe.find((x) => x.ma === t.ma && /^((?:[IVXL]+|\d+)(?:\.\d+)*)$/.test(x.ma));
    if (b) out.tuGhep[t.rel] = b.rel;
  }
  return out;
}

module.exports = { scan, parseTen, scanLibrary };
