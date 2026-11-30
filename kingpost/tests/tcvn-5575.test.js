// Đối chiếu trực tiếp với bản gốc TCVN 5575:2024 (người dùng gửi PDF): Bảng D.1, mục 7.1.2.1, Bảng 22, 9.2.5,
// Bảng D.3 (φe ≤ φ), Bảng 3 (γm), Phụ lục B / M (fy theo mác và chiều dày), Phụ lục F (φb).
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/data/he-so-phi-e.js');
require('../js/data/thep.js');
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra'].forEach((f) => require(`../js/calc/${f}.js`));
const KP = globalThis.KP;
const od = KP.calc.onDinh;

// Bảng D.1 – φ khi nén đúng tâm (λ̄: a, b, c) – trang 155
const D1 = [
  [0.4, 1.000, 1.000, 0.984], [0.6, 0.994, 0.986, 0.956], [0.8, 0.981, 0.967, 0.929], [1.0, 0.968, 0.948, 0.901],
  [1.2, 0.953, 0.927, 0.872], [1.4, 0.938, 0.905, 0.842], [1.6, 0.920, 0.881, 0.811], [1.8, 0.900, 0.855, 0.778],
  [2.0, 0.877, 0.826, 0.744], [2.2, 0.851, 0.794, 0.709], [2.4, 0.821, 0.760, 0.672], [2.6, 0.786, 0.723, 0.635],
  [2.8, 0.747, 0.683, 0.598], [3.0, 0.704, 0.643, 0.562], [3.2, 0.660, 0.602, 0.527], [3.4, 0.616, 0.562, 0.493],
  [3.6, 0.572, 0.524, 0.460], [3.8, 0.526, 0.487, 0.430], [4.0, 0.475, 0.453, 0.402], [4.2, 0.431, 0.422, 0.375],
  [4.4, 0.393, 0.392, 0.351], [4.6, 0.359, 0.359, 0.329], [5.0, 0.304, 0.304, 0.289], [5.6, 0.242, 0.242, 0.241],
  [6.0, 0.211, 0.211, 0.211], [8.0, 0.119, 0.119, 0.119], [10.0, 0.076, 0.076, 0.076]
];

test('Bảng D.1: φ theo CT (7), (8) và Bảng 7 khớp bảng tiêu chuẩn (3 chữ số) cho loại a, b, c', () => {
  D1.forEach(([lq, a, b, c]) => {
    [['a', a], ['b', b], ['c', c]].forEach(([loai, e]) => {
      const v = od.phiLamQ(lq, loai, 'tcvn');
      assert.ok(Math.abs(v - e) <= 0.0006, `λ̄=${lq} loại ${loai}: app=${v.toFixed(4)} bảng=${e}`);
    });
  });
});

test('7.1.2.1: φ = 1 khi λ̄ < 0,6 với loại a, b; loại c vẫn tính theo CT (7)', () => {
  assert.equal(od.phiLamQ(0.55, 'b', 'tcvn'), 1);
  assert.equal(od.phiLamQ(0.55, 'a', 'tcvn'), 1);
  assert.ok(od.phiLamQ(0.55, 'c', 'tcvn') < 1);
  // Excel (VBA cũ) dùng ngưỡng 0,4
  assert.ok(od.phiLamQ(0.5, 'b', 'excel') < 1);
});

test('Bảng 22 + 9.2.5: β = √(φc/φy) khi λ̄y > 3,14; c không nhỏ hơn 0,3', () => {
  const o = { lamY: 100, lamC: 80, mx: 2, phiY: 0.4, phiC: 0.6, phiB: 1 };
  const alpha = 0.65 + 0.05 * 2;
  assert.ok(Math.abs(od.heSoC(Object.assign({ betaCan: true }, o)) - Math.sqrt(0.6 / 0.4) / (1 + alpha * 2)) < 1e-12);
  assert.equal(od.heSoC({ lamY: 50, lamC: 80, mx: 30, phiY: 0.9, phiC: 0.6, phiB: 0.5, betaCan: true }), 0.3);
});

test('Phụ lục B / M: fy theo mác và chiều dày; Bảng 3: γm theo nguồn tiêu chuẩn', () => {
  const vl = KP.calc.vatLieu;
  assert.equal(vl.fyTheoDay('Q345B', 16), 345);
  assert.equal(vl.fyTheoDay('Q345B', 19), 325);   // GB/T 1591: > 16; ≤ 35
  assert.equal(vl.fyTheoDay('Q345B', 40), 295);   // > 35; ≤ 50
  assert.equal(vl.fyTheoDay('SS400', 12), 245);
  assert.equal(vl.fyTheoDay('SS400', 21), 235);
  assert.equal(vl.fyTheoDay('SM490', 30), 315);
  assert.equal(vl.fyTheoDay('S355 (TCVN 9986-2)', 30), 345);
  assert.equal(vl.fyTheoDay('SS400', 45), null);  // ngoài phạm vi bảng
  assert.equal(vl.gammaM('SS400', 'tu-dong'), 1.10);
  assert.equal(vl.gammaM('HSWS 400', 'tu-dong'), 1.05);
  assert.equal(vl.gammaM('Q345B', 'tam'), 1.00);
  assert.equal(vl.gammaM('Q345B', 1.05), 1.05);
  const H350 = KP.calc.tietDien.tinh({ ten: 'H350', kieu: 'H', H: 350, B: 350, tw: 12, tf: 19 });
  const m = vl.choTietDien({ E: 206000, gammaC: 0.95, n: 1, mac: 'Q345B', gammaM: 'tam' }, H350);
  assert.equal(m.tDay, 19); assert.equal(m.fy, 325); assert.equal(m.f, 325); assert.ok(Math.abs(m.fv - 0.58 * 325) < 1e-12);
});

test('Chế độ tcvn: φy loại c, φe ≤ φ, φb chữ I cán (F.4), It k = 1,29', () => {
  const s = KP.calc.tietDien.tinh({ ten: 'H350', kieu: 'H', H: 350, B: 350, tw: 12, tf: 19 });
  const vl = { E: 206000, f: 325, gammaC: 0.95, n: 1 };
  const d = { P: -900, M2: 60, M3: 40, V2: 30, V3: 20, Lx: 8, Ly: 7 };
  const r = KP.calc.kiemTra(d, s, vl, { cheDo: 'tcvn' });
  assert.equal(r.loaiX, 'b'); assert.equal(r.loaiY, 'c'); assert.equal(r.cheTao, 'can');
  assert.ok(Math.abs(r.phiY - od.phi(206000, 325, r.ly, 'c', 'tcvn')) < 1e-12);
  assert.ok(r.phiEx <= r.phiX + 1e-15 && r.phiEy <= r.phiY + 1e-15);
  const It = (1.29 / 3) * ((350 - 38) * 12 ** 3 + 2 * 350 * 19 ** 3) * 1e-4;
  const a = 1.54 * It / s.Jy * Math.pow(Math.min(8, 7) * 1000 / 350, 2);
  const psi = a <= 40 ? 2.25 + 0.07 * a : 3.6 + 0.04 * a - 3.5e-5 * a * a;
  const p1 = psi * s.Jy / s.Jx * Math.pow(350 / 7000, 2) * 206000 / 325;
  assert.ok(Math.abs(r.phiB - (p1 <= 0.85 ? p1 : Math.min(1, 0.68 + 0.21 * p1))) < 1e-12);
  assert.ok(r.ktCat > 0);
});
