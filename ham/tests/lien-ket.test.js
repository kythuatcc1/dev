// Ghim số liệu theo 4 bảng tính Excel của CC1 (kết quả đọc từ ô đã tính).
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
require('../js/calc/lien-ket.js');
const L = globalThis.HAM.calc.lienKet, near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);

test('liên kết kingpost – sàn T1: bu lông, đinh, hàn, tổng', () => {
  const r = L.lienKetSan({ Nmax: 2288, bl: { d: 22, cap: '8.8', n: 30, gb: 0.9, nv: 1 }, dinh: { d: 19, hsc: 90, fu: 420, fck: 35, Ecm: 34000, gv: 1.25, gb: 0.9, nv: 1, n: 20 }, han: { que: 'N 42', hf: 12, fu: 510, bf: 0.7, bs: 1, gc: 0.9, d: 19 } });
  near(r.bl.Nvb, 109.4782); near(r.bl.Ntb, 121.2); near(r.bl.Nmin, 109.4782); near(r.Nbl, 3284.3466);
  near(r.dinh.PRd1, 76.2125); near(r.dinh.PRd2, 91.3626); near(r.dinh.Nvb, 40.7261); near(r.dinh.Ntb, 50.0145); near(r.dinh.Nss, 814.5214);
  near(r.tong, 4098.868); assert.equal(r.datTong, true);
  near(r.han.Awf, 501.398, 0.01); near(r.han.Aws, 716.283, 0.01); near(r.han.twf, 81.225); near(r.han.tws, 56.8575); near(r.han.gfwf, 162); near(r.han.gfws, 206.55); assert.equal(r.dat, true);
});
test('nối kingpost bằng bu lông H350', () => {
  const c = L.noiCat({ d: 22, cap: '8.8', fcb: 710, tmin: 16, V: 169, n: 4, gc: 0.9, gb: 0.9 });
  near(c.bl.Nmin, 109.4782); near(c.bl.Ncb, 224.928); near(c.V1, 46.9444); assert.equal(c.dat, true);
  const m = L.noiMomen({ d: 27, cap: '8.8', fcb: 710, tmin: 16, M: 432, h: 350, n: 10, gc: 0.9, gb: 0.9 });
  near(m.bl.Nmin, 164.8959); near(m.bl.Ncb, 276.048); near(m.V, 1234.2857); near(m.V1, 137.1429); assert.equal(m.dat, true);
});
test('liên kết kingpost – cọc nhồi', () => {
  const r = L.dinhCoc({ P: 3834, L: 2, CV: 2068, dd: 19, ld: 90, nd: 4, Rbt: 1.3, beta: 1, gamma: 1, k: 0.7 });
  near(r.Ptong, 214.8849); near(r.Pk, 2282.8849); near(r.tau, 1.3); near(r.F, 4154.8506, 0.01); assert.equal(r.dat, true);
});
test('chọc thủng theo bảng PMH (M250: Rbt 0,9)', () => {
  const g = (ca, cy, P) => L.chocThungPmh({ Rbt: 0.9, h: 20, a0: 2, cx: 150, cy, ca, P });
  near(g(2, 60, 197.7).Fb, 738.72); near(g(4, 60, 369.4).Fb, 767.88); near(g(3, 60, 649.4).um, 474); near(g(4, 70, 461.5).Fb, 800.28); near(g(1, 60, 1).um, 492);
  assert.equal(g(2, 60, 197.7).dat, true);
});
