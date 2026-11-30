// Mã hoá mã nguồn trong gói .exe: mọi file của app (html, js, css, hình, file Excel mẫu…) gộp vào MỘT file `goi.bin`, mỗi file mã hoá riêng bằng
// AES-256-GCM. Khoá do máy chủ giấy phép (Supabase) trao cho người dùng hợp lệ sau khi đăng nhập, chỉ giữ trong bộ nhớ – không nằm trong gói.
// Định dạng goi.bin: "CC1P" | uint32 độ dài chỉ mục | chỉ mục JSON [{p, o, n}] (đường dẫn, vị trí, độ dài) | các khối [iv 12 | tag 16 | dữ liệu mã hoá]
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MAGIC = Buffer.from('CC1P');

function khoaTuB64(b64) {
  const k = Buffer.from(String(b64 || ''), 'base64');
  if (k.length !== 32) throw new Error('Khoá giải mã không hợp lệ');
  return k;
}
function maHoa(buf, khoa, duongDan) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', khoa, iv);
  c.setAAD(Buffer.from(duongDan, 'utf8'));   // gắn với đường dẫn: không hoán đổi được nội dung giữa các file
  const du = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), du]);
}
function giaiMa(khoi, khoa, duongDan) {
  const d = crypto.createDecipheriv('aes-256-gcm', khoa, khoi.subarray(0, 12));
  d.setAAD(Buffer.from(duongDan, 'utf8'));
  d.setAuthTag(khoi.subarray(12, 28));
  return Buffer.concat([d.update(khoi.subarray(28)), d.final()]);
}

/** Gói mọi file trong thư mục `goc` (đệ quy) thành goi.bin. */
function dongGoi(goc, fileRa, khoaB64) {
  const khoa = khoaTuB64(khoaB64), ds = [], khoi = [];
  (function duyet(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return duyet(f);
      const p = path.relative(goc, f).split(path.sep).join('/');
      const k = maHoa(fs.readFileSync(f), khoa, p);
      ds.push({ p: p, o: 0, n: k.length }); khoi.push(k);
    });
  })(goc);
  let o = 0; ds.forEach((x, i) => { x.o = o; o += khoi[i].length; });
  const chiMuc = Buffer.from(JSON.stringify(ds), 'utf8'), dau = Buffer.alloc(4); dau.writeUInt32LE(chiMuc.length);
  fs.writeFileSync(fileRa, Buffer.concat([MAGIC, dau, chiMuc].concat(khoi)));
  return ds.length;
}

/** Đọc goi.bin; .co(p) kiểm tra tồn tại không cần khoá; .doc(p, khoaB64) → Buffer đã giải mã (hoặc null). */
function moGoi(fileGoi) {
  const b = fs.readFileSync(fileGoi);
  if (!b.subarray(0, 4).equals(MAGIC)) throw new Error('goi.bin không đúng định dạng');
  const n = b.readUInt32LE(4), ds = JSON.parse(b.subarray(8, 8 + n).toString('utf8')), goc = 8 + n, map = {};
  ds.forEach((x) => { map[x.p] = x; });
  const cache = {};
  return {
    co: (p) => !!map[p],
    danhSach: () => ds.map((x) => x.p),
    doc: (p, khoaB64) => {
      const x = map[p]; if (!x) return null;
      if (cache[p]) return cache[p];
      cache[p] = giaiMa(b.subarray(goc + x.o, goc + x.o + x.n), khoaTuB64(khoaB64), p);
      return cache[p];
    },
    xoaBoNho: () => { Object.keys(cache).forEach((k) => delete cache[k]); }
  };
}

module.exports = { dongGoi, moGoi, maHoa, giaiMa };
