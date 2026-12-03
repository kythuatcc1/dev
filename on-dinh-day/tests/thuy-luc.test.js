// Đối chiếu lõi tính ổn định đáy hố đào với file Excel SAND_BOILING (CC1).
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/calc/thuy-luc.js');
const T = globalThis.OD.calc.thuyLuc;
const REF = require('./excel-tham-chieu.json');

function gan(a, e, msg) { assert.ok(Math.abs(a - e) <= 1e-9 * Math.max(1, Math.abs(e)), `${msg}: app=${a} excel=${e}`); }

for (const [ten, r] of Object.entries(REF.catSoi)) {
  test(`Dòng thấm + cát sôi – sheet ${ten}`, () => {
    const dt = T.dongTham(r.h);
    gan(dt.dh, r.dh, 'Δh'); gan(dt.L, r.L, 'L'); gan(dt.i, r.i, 'i');
    gan(T.gradientToiHan(dt, r.dat, 2).icr, (r.dat.Gs - 1) / (1 + r.dat.e), 'icr');
    if (r.icr) gan(T.gradientToiHan(dt, r.dat, 2).icr, r.icr, 'icr Excel');
    const tz = T.terzaghi(r.h, dt, r.dat, 1.5);
    gan(tz.fs, r.terzaghi, 'Terzaghi');
    if (r.terzaghiDat !== undefined) assert.equal(tz.dat, r.terzaghiDat, 'Terzaghi đạt/không');
    if (r.ec7) {
      const e = T.catSoiEC7(r.h, dt, r.dat, { dst: 1.35, stb: 0.9 }, 'excel');
      gan(e.dstF, r.ec7.dstF, 'Sdst'); gan(e.stbF, r.ec7.stbF, "G'stb"); gan(e.fs, r.ec7.fs, 'FS EC7');
      assert.equal(e.dat, r.ec7.dat);
      gan(e.fsYc, 1.5, 'FS yêu cầu = 1,35/0,9');
      gan(T.gradientToiHan(dt, r.dat, 2).fs, r.kGrad, 'FS gradient tới hạn');
    }
  });
}

test('Cát sôi EC7 – chế độ hiệu chỉnh dùng γ cho phần đất trên MNN hạ (ô D45)', () => {
  const r = REF.catSoi['1-1'], dt = T.dongTham(r.h);
  const e = T.catSoiEC7(r.h, dt, r.dat, { dst: 1.35, stb: 0.9 }, 'hieu-chinh');
  const tay = (10.2 * 3.7 + 20.2 * 1) / (10 * r.i * 3.7);
  gan(e.fs, tay, 'FS hiệu chỉnh');
  assert.ok(e.fs > REF.catSoi['1-1'].ec7.fs, 'hiệu chỉnh lớn hơn Excel (Excel thiên về an toàn)');
  assert.equal(e.dat, true);
});

test('Cát sôi EC7 – MNN trong hố cao hơn đáy hố: cảnh báo, d\' = 0', () => {
  const h = { chanTuong: -13, daiHo: -8.3, mnnNgoai: -4, mnnTrong: -7, bienThamNgoai: -4 };
  const e = T.catSoiEC7(h, T.dongTham(h), { gamma: 20.2 }, { dst: 1.35, stb: 0.9 }, 'hieu-chinh');
  assert.equal(e.dp, 0); assert.ok(e.canhBao.length === 1);
});

test('Bùng nền – sheet UPHEAVAL (không đạt, cần bơm hạ nước)', () => {
  const r = REF.bungNen.sheetUpheaval, k = T.bungNen(r.h, r.b, r.fsYc);
  gan(k.hw, r.hw, 'hw'); gan(k.tong, r.tong, 'Σγh'); gan(k.F, r.F, 'F'); assert.equal(k.dat, r.dat); assert.equal(k.loi.length, 0);
});

test('Bùng nền – ví dụ trong ảnh: h = 6,2 / 4,5 / 6,3; hw = 28,9; F = 1,135', () => {
  const r = REF.bungNen.anh, k = T.bungNen(r.h, r.b, 1.2);
  k.lop.forEach((l, i) => gan(l.h, r.hi[i], 'h' + (i + 1)));
  gan(k.hw, r.hw, 'hw'); gan(k.F, r.F, 'F'); assert.equal(Math.round(k.F * 1000) / 1000, 1.135);
  assert.equal(k.dat, false, 'F = 1,135 < 1,2');
  assert.equal(T.bungNen(r.h, r.b, 1.1).dat, true, 'đạt nếu FS yêu cầu 1,1');
});

test('Bùng nền – lớp đất không phủ tới đáy lớp cách nước thì báo lỗi; lớp thừa bị cắt', () => {
  const h = { daiHo: -10, mnnNgoai: -1 };
  assert.ok(T.bungNen(h, { dayLop: -20, lop: [{ ten: 'a', cotDay: -15, gamma: 19 }] }, 1.2).loi.length === 1);
  const k = T.bungNen(h, { dayLop: -20, lop: [{ ten: 'a', cotDay: -15, gamma: 19 }, { ten: 'b', cotDay: -40, gamma: 20 }] }, 1.2);
  assert.equal(k.lop[1].h, 5); assert.equal(k.loi.length, 0);
});

test('Xói ngầm chân tường (Kt day troi ho dao): lưu lượng, uD, F, Ks', () => {
  const { h, x, kq } = REF.xoiNgam, k = T.xoiNgam(h, x, 1.4);
  for (const key of Object.keys(kq)) gan(k[key], kq[key], key);
  assert.equal(k.dat, true); assert.equal(k.datKs, true); assert.equal(k.loi.length, 0);
});

test('Hệ số đồng đều Cu', () => {
  gan(T.heSoDongDeu(0.13, 0.02), 6.5, 'Cu H-4-15'); gan(T.heSoDongDeu(0.12, 0.012), 10, 'Cu H-4-23');
});

test('Dòng thấm: báo lỗi khi MNN ngoài thấp hơn MNN trong', () => {
  assert.ok(T.dongTham({ chanTuong: -13, daiHo: -8, mnnNgoai: -10, mnnTrong: -9 }).loi.length > 0);
});
