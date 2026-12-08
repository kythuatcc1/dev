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

module.exports = { scan, parseTen };
