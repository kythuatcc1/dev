// Ghim các phép kiểm tra bổ sung theo số liệu thuyết minh (TM) và báo cáo thẩm tra (BCTT) MD3-1.
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
require('../js/calc/bo-sung.js');
const B = globalThis.HAM.calc.boSung, near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

const lop = (l5) => [{ ten: 'SL', loai: 'dinh', day: 2.5, N: 5 }, { ten: '1', loai: 'dinh', day: 13.4, N: 1.8 }, { ten: '2', loai: 'dinh', day: 19.7, N: 21.3 },
  { ten: '3', loai: 'dinh', day: 23.6, N: 17 }, { ten: '4', loai: 'dinh', day: 30.2, N: 15.3 }, { ten: '5', loai: l5, day: 50, N: 45.1 }];
const COC = { d: 800, nThep: 16, dThep: 20, Rb: 19.5, Rs: 434.7826, gcb: 0.85, gcb2: 0.7, phi: 0.93272, dau: 12.9, L: 25, g0: 1, gn: 1.2, gk: 1.5, Nd: 3181 };

test('cọc đỡ kingpost – tái hiện BCTT 2.8.10 (lớp 5 coi là đất dính như BCTT)', () => {
  const r = B.coc(Object.assign({}, COC, { lop: lop('dinh') }));
  near(r.Qn, 7478.4, 0.5); near(r.Qk, 2185.5, 0.1);
  assert.deepEqual(r.lop.map((x) => Math.round(x.R)), [0, 14, 1979, 1041, 1586, 2419]);
  near(r.Ruf, 7040, 0.5); near(r.qb, 1691.25, 0.01); near(r.Rub, 850.1, 0.1);
  near(r.Rcu, 7890.1, 0.5, 'BCTT ghi "chọn 85" → 7125 là lỗi chép; đúng là 7890'); near(r.gnNd, 3817.2, 0.01); assert.equal(r.dat, true);
});
test('cọc đỡ kingpost – lớp 5 là cát (đất rời): ma sát min(2,5N;125), mũi min(150N;9000)', () => {
  const r = B.coc(Object.assign({}, COC, { lop: lop('roi') }));
  near(r.lop[5].f, 112.75, 1e-9); near(r.Ruf, 6802.9, 0.1); near(r.qb, 6765, 1e-6); near(r.Rub, 3400.5, 0.1); near(r.Rcd, 6802.3, 0.1);
  near(r.hsDat, 1.2 * 3181 / 6802.3, 1e-3); near(r.hsVl, 3181 / 7478.4, 1e-3);
});
test('cọc: thiếu lớp tới mũi thì báo lỗi', () => {
  const r = B.coc(Object.assign({}, COC, { lop: lop('roi').slice(0, 4) })); assert.ok(r.loi.length);
});

test('thép dạng chữ', () => {
  near(B.dienTich('3d18+2d16').A, 1165.53, 0.01); near(B.dienTich('d10a200').A, 392.70, 0.01); near(B.dienTich('6Ø10+11Φ12').A, 1715.31, 0.01);
  assert.equal(B.dienTich('3x18').ok, false); assert.equal(B.dienTich('').A, 0);
});
test('gia cường dầm – khớp bảng BCTT 2.9.4 (B25, CB500-V)', () => {
  const v = { Rb: 14.5, Rs: 435, Rsc: 435, Es: 200000 };
  [[-113, 0.5, 0.0755, '3d18+2d16', 5.1, 11.7, 0.44], [118, 0.5, 0.0755, '3d18+2d16', 5.3, 11.7, 0.44], [-460, 0.8, 0.0755, '5d18+4d18', 21.9, 22.9, 0.55],
    [-555, 0.8, 0.0755, '5d18+4d22', 26.9, 27.9, 0.67], [-700, 0.6, 0.0755, '4d18+3d25+7d18', 37.3, 42.7, 1.36], [-590, 0.6, 0.0755, '4d18+3d16+7d16', 30.2, 30.3, 0.96]]
    .forEach(([M, b, a0, t, Ac, As, mu]) => {
      const r = B.uonDong({ M, b, h: 0.6, a0, As: B.dienTich(t).A }, v);
      near(r.AsCan / 100, Ac, 0.05); near(r.As / 100, As, 0.05); near(r.mu * 100, mu, 0.005); assert.equal(r.datAs, true);
    });
});
test('gia cường sàn – TM: kRb = kRs = 0,8 và bỏ giới hạn x ≥ 2a\' cho Mu ≈ 78,5; phần mềm thận trọng hơn', () => {
  const v = { Rb: 19.5 * 0.8, Rs: 435 * 0.8, Rsc: 435 * 0.8, Es: 200000 };
  const r = B.uonDong({ M: 45, b: 1, h: 0.18, a0: 0.03, a0p: 0.03, As: B.dienTich('6d10+11d12').A, Asp: B.dienTich('6d10').A }, v);
  near(r.Mu, 71.63, 0.01); assert.equal(r.dat, true);
});
test('độ võng sàn BCTT: 20,3 mm < 44 mm', () => { const r = B.doVong(20.3, 11, 250); near(r.gh, 44, 1e-9); assert.equal(r.dat, true); });

test('chuyển vị tường – TM Bảng 3.1 và Rankin', () => {
  const r = B.chuyenVi([{ ten: 'T1', H: 2, Ux: 25.18, canh: 25, dung: 35 }, { ten: 'B1', H: 5.7, Ux: 31.71, canh: 31, dung: 44 }, { ten: 'B2', H: 9.2, Ux: 42.45, canh: 46, dung: 65 }, { ten: 'B3', H: 14, Ux: 58.73, canh: 65, dung: 83 }], 14, 200);
  near(r.gh, 70, 1e-9); assert.equal(r.dat, true); near(r.max.pH, 0.4195, 1e-4);
  assert.equal(r.rows[3].rankin.cap, 3, '58,73 mm thuộc khoảng 50–75 mm'); assert.equal(r.rows[3].nguongHop, false, 'ngưỡng dừng 83 > 70');
  assert.equal(r.rows[0].canhHop, false, 'Ux 25,18 đã vượt ngưỡng cảnh báo 25'); assert.equal(B.rankin(54.4).cap, 3); assert.equal(B.rankin(9).cap, 1);
});

test('liên kết kingpost – sàn: BCTT Bảng 2-15, 2-16', () => {
  const o = (V, n1, n2) => B.lienKetSan2({ V, gc: 0.9, n1, n2, bl: { d: 22, fvb: 320, gb: 0.9, fcb: 670, tmin: 30 }, dinh: { d: 19, fvb: 160, gb: 0.9, fcb: 670, tmin: 16 }, pr: { alpha: 1, d: 19, fck: 28, Ecm: 32000, gv: 1.25 } });
  let r = o(2660, 30, 24); near(r.bl.Nmin, 109.44, 0.05); near(r.dinh.Nmin, 40.83, 0.01); near(r.dinh.Ncb, 183.3, 0.05); near(r.PRd2, 79.28, 0.01);
  near(r.T1, 2955, 1); near(r.T2, 882, 0.5); near(r.T, 3837, 1); near(r.Vbt, 4281, 0.5); assert.equal(r.dat, true);
  r = o(907, 18, 12); near(r.T1, 1773, 1); near(r.T2, 441, 0.5); near(r.Vbt, 2378, 0.5);
});
test('nối kingpost: BCTT Bảng 2-18', () => {
  const c = B.blCat({ d: 27, fvb: 320, gb: 0.9, fcb: 710, tmin: 20 }), w = B.blCat({ d: 22, fvb: 320, gb: 0.9, fcb: 710, tmin: 20 });
  near(c.Nmin, 164.9, 0.05); near(c.Ncb, 345.06, 0.01); near(w.Nmin, 109.48, 0.01); near(w.Ncb, 281.16, 0.01);
  const p = { h: 0.4, b: 0.4, a: 0.075, n1: 4, n2: 10 };
  [[35, 54, 31, 16, 28, 17, 8.7, 8], [118, 54, -18, -41, 61, 37, 11.2, 10], [-18, 157, 63, -9, 46, 28, 15.9, 15]].forEach(([M2, M3, V2, V3, N1, k1, N2, k2]) => {
    const r = B.noiKP({ M2, M3, V2, V3 }, p, c.Nmin, w.Nmin);
    near(r.N1, N1, 0.6); near(r.k1 * 100, k1, 0.6); near(r.N2, N2, 0.06); near(r.k2 * 100, k2, 0.6);
  });
});

test('chuyển vị tường: lún mặt đất Sv (Tây Hồ δy < 10 cm), Rankin theo Sv; không nhập Sv thì giữ cách cũ', () => {
  const CV = globalThis.HAM.calc.boSung.chuyenVi;
  const r = CV([{ ten: 'GĐ1', H: 7, Ux: 34.5, Sv: 37.7 }, { ten: 'GĐ2', H: 7, Ux: 35.4, Sv: 54.4 }, { ten: 'GĐ4', H: 10, Ux: 41.7, Sv: 60.2 }], 10, 200, 100);
  assert.equal(r.coSv, true); assert.equal(r.maxSv.Sv, 60.2); assert.equal(r.dat, true);
  assert.equal(r.rows[0].rankin.cap, 2); assert.equal(r.rows[1].rankin.cap, 3); assert.equal(r.rows[1].rankinTheo, 'Sv');
  const r2 = CV([{ ten: 'GĐ', H: 7, Ux: 34.5, Sv: 120 }], 10, 200); assert.equal(r2.svGh, 100); assert.equal(r2.dat, false); assert.equal(r2.rows[0].datGh, true);
  const r3 = CV([{ ten: 'GĐ', H: 14, Ux: 58.73 }], 14, 200); assert.equal(r3.coSv, false); assert.equal(r3.rows[0].rankin.cap, 3); assert.equal(r3.rows[0].datSv, null); assert.equal(r3.dat, true);
});
