const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/mac-dinh.js'); require('../js/calc/thuy-luc.js'); require('../js/calc/tinh-ung-dung.js');
const OD = globalThis.OD, REF = require('./excel-tham-chieu.json');
function gan(a, e, msg) { assert.ok(Math.abs(a - e) <= 1e-9 * Math.max(1, Math.abs(e)), `${msg}: app=${a} excel=${e}`); }

test('Mặc định: mặt cắt mẫu = sheet 1-1, chế độ hiệu chỉnh, 3 kiểm tra cát sôi', () => {
  const s = OD.macDinhUngDung(), k = OD.calc.tinhUngDung(s), m = k.matCat[0];
  assert.equal(m.bang.length, 3); assert.equal(k.soKhongDat, 0); assert.equal(m.dat, true);
  gan(m.terzaghi.fs, REF.catSoi['1-1'].terzaghi, 'Terzaghi'); gan(m.gradient.fs, REF.catSoi['1-1'].kGrad, 'gradient');
  const tay = (10.2 * 3.7 + 20.2 * 1) / (10 * REF.catSoi['1-1'].i * 3.7);
  gan(m.catSoiEC7.fs, tay, 'EC7 hiệu chỉnh');
});

test('Chế độ excel tái hiện đúng ô E50 = 3,1047', () => {
  const s = OD.macDinhUngDung(); s.cheDo = 'excel';
  gan(OD.calc.tinhUngDung(s).matCat[0].catSoiEC7.fs, REF.catSoi['1-1'].ec7.fs, 'FS EC7 excel');
});

test('Sheet L=18 (Terzaghi 1,18) → không đạt, kết luận chung không đạt', () => {
  const s = OD.macDinhUngDung(), r = REF.catSoi.L18, mc = s.matCat[0];
  Object.assign(mc.hinhHoc, r.h); Object.assign(mc.dat, r.dat);
  const k = OD.calc.tinhUngDung(s), m = k.matCat[0];
  gan(m.terzaghi.fs, r.terzaghi, 'Terzaghi'); assert.equal(m.dat, false); assert.equal(k.soKhongDat >= 1, true);
});

test('Bùng nền ví dụ ảnh qua trạng thái: F = 1,135 < 1,2 → không đạt; FS yêu cầu 1,1 → đạt', () => {
  const s = OD.macDinhUngDung(), mc = s.matCat[0];
  Object.assign(mc.hinhHoc, REF.bungNen.anh.h); mc.bat = { catSoi: false, bungNen: true, xoiNgam: false };
  Object.assign(mc.bungNen, REF.bungNen.anh.b);
  let m = OD.calc.tinhUngDung(s).matCat[0];
  gan(m.bungNen.F, REF.bungNen.anh.F, 'F'); assert.equal(m.dat, false); assert.ok(m.bang[0].ghi.includes('hạ nước'));
  mc.fs.bungNen = 1.1; m = OD.calc.tinhUngDung(s).matCat[0]; assert.equal(m.dat, true);
});

test('Xói ngầm chân tường qua trạng thái (ô để trống dùng mặc định: hạ MNN = đáy hố − 0,5)', () => {
  const s = OD.macDinhUngDung(), mc = s.matCat[0], r = REF.xoiNgam;
  Object.assign(mc.hinhHoc, r.h, { bienKhongTham: r.x.bienKhongTham }); mc.bat = { catSoi: false, bungNen: false, xoiNgam: true };
  Object.assign(mc.xoiNgam, { Nf: 5, Ne: 9, n: 4, k: 7.2e-6, gammaP: 9.95, haMNN: '', bienKhongTham: '' });
  const m = OD.calc.tinhUngDung(s).matCat[0];
  gan(m.xoiNgam.F, r.kq.F, 'F'); gan(m.xoiNgam.Ks, r.kq.Ks, 'Ks'); gan(m.xoiNgam.qGio, r.kq.qGio, 'q m3/h'); assert.equal(m.dat, true);
});

test('Thiếu số liệu: báo lỗi, không có kết luận đạt', () => {
  const s = OD.macDinhUngDung(); s.matCat[0].hinhHoc.mnnTrong = '';
  const m = OD.calc.tinhUngDung(s).matCat[0];
  assert.ok(m.loi.length > 0); assert.equal(m.dat, null);
  s.matCat[0].hinhHoc.chanTuong = ''; assert.equal(OD.calc.tinhUngDung(s).matCat[0].dat, null);
});

test('Không có mặt cắt', () => { const s = OD.macDinhUngDung(); s.matCat = []; assert.equal(OD.calc.tinhUngDung(s).loi.length, 1); });
