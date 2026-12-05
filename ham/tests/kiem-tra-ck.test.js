// Bài kiểm tra dầm / sàn tích hợp (HAM.calc.ktCk): uốn + cắt + nứt + độ cong + võng.
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.HAM = {}; globalThis.CC1 = {};
for (const f of ['calc/vat-lieu', 'calc/ttgh1', 'calc/ttgh2', 'calc/bo-sung', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck']) require('../js/' + f + '.js');
const K = HAM.calc.ktCk, gan = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, (m || '') + ': ' + a + ' ≠ ' + b);

test('sàn TM MD3-1 (ô sàn 180, B35, 17Ø10/6Ø10, Mtp 46, Mdh 22, Rb,ser×0,8, ψs theo 176): acrc 0,084 / 0,201 mm', () => {
  const st = HAM.bai['kt-san'].macDinh(), k = K.tinh(st);
  assert.deepEqual(k.loi, []);
  const x = k.ds[0];
  gan(x.As, 1335.2, 0.1, 'As 17Ø10'); gan(x.nut.yc, 57.17, 0.01, 'yc 5,72 cm'); gan(x.nut.Ls * 1000, 337.0, 0.1, 'Ls 33,70 cm');
  gan(x.nut.acrc1.psis, 0.564, 0.001, 'ψs 0,56'); gan(x.nut.aDai, 0.084, 0.0005, 'acrc dài'); gan(x.nut.aNgan, 0.201, 0.0005, 'acrc ngắn');
  assert.equal(k.datNut, true);
  const v = k.nhip[0]; gan(v.gh, 42, 1e-9, '[f] = 10 500/250'); gan(v.heSoSd, 18.3 / 42, 1e-9); assert.equal(v.dat, true);
});

test('dầm CB01 (Tân Phong): uốn, nứt khớp lõi ttgh1 / ttgh2; thép nhiều đường kính quy về thanh tương đương', () => {
  const st = HAM.bai['kt-dam'].macDinh(), k = K.tinh(st);
  assert.deepEqual(k.loi, []);
  const g = k.ds[0], u = HAM.calc.ttgh1.uon({ b: 400, h: 450, a0: 33, a0p: 33, As: 804.25, Asp: 804.25, M: -82, betong: 'B22.5', thep: 'CB400-V' });
  gan(g.uon.Mu, u.Mu, 0.05, 'Mu'); assert.equal(g.uon.dat, true);
  const n = HAM.calc.ttgh2.nut({ b: 400, h: 450, a0: 33, a0p: 33, As: { n: 4, d: 16 }, Asp: { n: 4, d: 16 }, Mtt: 59 - (73.8 - 59) / 0.7 * 0.3, Mht: (73.8 - 59) / 0.7, betong: 'B22.5', thep: 'CB400-V' });
  gan(g.nut.aDai, n.aDai, 1e-9, 'aDai'); gan(g.nut.aNgan, n.aNgan, 1e-9, 'aNgan');
  // 3d18+2d16 → As đúng diện tích, ds = 18
  const t = K.tietDien({ ten: 'D', b: 300, h: 600, a0: 50, keo: '3d18+2d16', nen: '2d16', Mtc: 150, Mdh: 100 }, k.o);
  gan(t.As, 3 * Math.PI * 81 + 2 * Math.PI * 64, 1e-6); assert.equal(t.dS, 18);
  assert.equal(k.nhip.length, 0); assert.equal(k.datVong, null, 'chưa nhập L → chưa kiểm tra võng');
});

test('cắt: đai 2d8a150 – Qu = Qb1 + qsw·h0 (TCVN 5574:2018 93–98); thiếu Q thì không kiểm tra cắt', () => {
  const o = K.tinh(HAM.bai['kt-dam'].macDinh()).o;
  const t = K.tietDien({ ten: 'D', b: 400, h: 450, a0: 33, keo: '4d16', M: 50, Q: 150, dai: '2d8a150' }, o);
  const h0 = 417, qsw = 280 * 2 * Math.PI * 16 / 150, Qb1 = 0.5 * 1.0 * 400 * h0 / 1000;
  gan(t.cat.Qu, Qb1 + qsw * h0 / 1000, 1e-6, 'Qu'); assert.equal(t.cat.dat, true);
  assert.equal(K.tietDien({ ten: 'D', b: 400, h: 450, a0: 33, keo: '4d16', M: 50 }, o).cat, undefined);
  assert.ok(K.tietDien({ ten: 'D', b: 400, h: 450, a0: 33, keo: '4d16', M: 50, Q: 10, dai: '2x8' }, o).loi.length, 'đai viết sai → lỗi');
});

test('độ võng nhịp f = L²[(1/r)T + 10(1/r)N + (1/r)P]/96: gối khớp → 5/48; hai đầu ngàm đàn hồi → wL⁴/384EI', () => {
  const ds = [{ dam: 'A', in: { viTri: 'nhip' }, cong: { r: 0.002 } }];
  gan(K.vongNhip({ ten: 'A', L: 6 }, ds).f, 5 / 48 * 0.002 * 36 * 1000, 1e-9);
  const EI = 1e5, w = 10, L = 6, ds2 = [{ dam: 'B', in: { viTri: 'goiT' }, cong: { r: -w * L * L / 12 / EI } }, { dam: 'B', in: { viTri: 'nhip' }, cong: { r: w * L * L / 24 / EI } }, { dam: 'B', in: { viTri: 'goiP' }, cong: { r: -w * L * L / 12 / EI } }];
  gan(K.vongNhip({ ten: 'B', L: L }, ds2).f, w * L ** 4 / 384 / EI * 1000, 1e-9);
  const p = K.vongNhip({ ten: 'B', L: 6, fEtabs: 25 }, ds2); assert.equal(p.n, 200, 'Bảng M.1: L = 6 m → L/200'); assert.equal(p.dat, true); gan(p.fMax, 25, 1e-9);
  assert.equal(K.vongNhip({ ten: 'B', L: 6, fEtabs: 31 }, ds2).dat, false, 'f ETABS 31 > 30');
});
