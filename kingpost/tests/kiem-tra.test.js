// Đối chiếu từng dòng sheet "Kiem tra" (288 dòng, 4 giai đoạn) với Excel CC1 – chế độ 'excel'.
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/data/he-so-phi-e.js');
require('../js/calc/on-dinh.js');
require('../js/calc/tiet-dien.js');
require('../js/calc/kiem-tra.js');
const KP = globalThis.KP;
const REF = require('./excel-tham-chieu.json');

function gan(a, e, msg) {
  assert.ok(Math.abs(a - e) <= 1e-9 * Math.max(1, Math.abs(e)), `${msg}: app=${a} excel=${e}`);
}
const VL = { E: REF.vatLieu.E, f: REF.vatLieu.f, gammaC: REF.vatLieu.gammaC, n: REF.vatLieu.n };
// Tiết diện lấy đúng số trong bảng Excel (kể cả ô nhập tay), bổ sung i, xmax… bằng hoanThien
const TD = {};
REF.tietDien.forEach((t) => { TD[t.ten] = KP.calc.tietDien.hoanThien(Object.assign({}, t)); });

test('Hằng số vật liệu: λc, φc khớp Excel', () => {
  gan(3.14 * Math.sqrt(VL.E / VL.f), REF.vatLieu.lamC, 'λc');
  gan(KP.calc.onDinh.phi(VL.E, VL.f, REF.vatLieu.lamC), REF.vatLieu.phiC, 'φc');
});

test('Tiết diện tính từ kích thước khớp bảng Excel (H đơn, 2H xếp chồng, 2H cạnh nhau)', () => {
  const kieu = { 'H400x400x16x30': 'H', H350: 'H', H200: 'H', KP5: 'H', KP6: 'H', '2H400': '2H', H400: '2H', '2H350': '2H', '2H400N': '2H-canh' };
  Object.keys(kieu).forEach((ten) => {
    const e = REF.tietDien.find((t) => t.ten === ten);
    const a = KP.calc.tietDien.tinh({ ten, kieu: kieu[ten], H: e.H, B: e.B, tw: e.tw, tf: e.tf });
    ['A', 'Jx', 'Jy', 'Wx', 'Wy', 'ix', 'iy', 'AfAw'].forEach((k) => gan(a[k], e[k], `${ten}.${k}`));
  });
});

test('288 dòng kiểm tra: mọi đại lượng trung gian và kết quả khớp Excel', () => {
  assert.equal(REF.kiemTra.length, 288);
  REF.kiemTra.forEach((e) => {
    const s = TD[e.tietDien];
    const r = KP.calc.kiemTra({ P: e.P, M2: e.M2, M3: e.M3, Lx: e.Lx, Ly: e.Ly }, s, VL, { cheDo: 'excel' });
    const m = `dòng ${e.dong} (${e.giaiDoan} ${e.label})`;
    gan(r.ktBen, e.KTben, `${m} KT bền`);
    ['lx', 'ly', 'mx', 'my', 'phiX', 'phiY', 'phiB', 'c', 'etaX', 'etaY', 'phiEx', 'phiEy', 'phiExy', 'cmax']
      .forEach((k) => gan(r[k], e[k], `${m} ${k}`));
    e.kt.forEach((v, i) => gan(r.kt[i], v, `${m} kt[${i}]`));
    gan(r.ktUon, e.KTuon, `${m} KT uốn`);
    gan(r.ktOd, e.KTod, `${m} KT ổn định`);
    assert.equal(r.dang, e.dang, `${m} dạng`);
    gan(r.lamMax, e.lamMax, `${m} λmax`);
    gan(r.alphaLam, e.alphaLam, `${m} α`);
    gan(r.lamGH, e.lamGH, `${m} [λ]`);
  });
});

test('Chế độ tcvn: β = √(φc/φy) cho c nhỏ hơn hoặc bằng Excel khi λy > λc, không đổi khi λy ≤ λc', () => {
  let doi = 0;
  REF.kiemTra.forEach((e) => {
    const s = TD[e.tietDien];
    const d = { P: e.P, M2: e.M2, M3: e.M3, Lx: e.Lx, Ly: e.Ly };
    const x = KP.calc.kiemTra(d, s, VL, { cheDo: 'excel' });
    const t = KP.calc.kiemTra(d, s, VL, { cheDo: 'tcvn' });
    if (x.ly <= REF.vatLieu.lamC) gan(t.c, x.c, `c dòng ${e.dong}`);
    else { assert.ok(t.c <= x.c + 1e-12, `c dòng ${e.dong}`); if (t.c < x.c - 1e-9) doi++; }
  });
  assert.ok(doi > 0, 'phải có dòng λy > λc bị ảnh hưởng');
});

test('Chế độ tcvn: 2H400N lấy xmax = B (Excel lấy B/2 làm ứng suất do M2 chỉ còn một nửa)', () => {
  const s = TD['2H400N'];
  const x = KP.calc.kiemTra({ P: -100, M2: 50, M3: 0, Lx: 3, Ly: 3 }, s, VL, { cheDo: 'excel' });
  const t = KP.calc.kiemTra({ P: -100, M2: 50, M3: 0, Lx: 3, Ly: 3 }, s, VL, { cheDo: 'tcvn' });
  gan(x.xmax, s.B / 2, 'excel xmax');
  gan(t.xmax, s.B, 'tcvn xmax');
  assert.ok(t.ktBen > x.ktBen);
});

test('M trục yếu = 0, M trục khoẻ ≠ 0: không ra NaN (bỏ tỷ số φe,y / φe,xy không áp dụng)', () => {
  const s = KP.calc.tietDien.tinh({ ten: 'H400', kieu: 'H', H: 400, B: 400, tw: 13, tf: 21 });
  const k = KP.calc.kiemTra({ P: 2283, M2: 0, M3: 25, Lx: 7, Ly: 7 }, s, { E: 210000, f: 200, gammaC: 0.95, n: 1 }, { cheDo: 'tcvn' });
  assert.equal(k.dang, 'Nén uốn trong mặt phẳng chính');
  assert.ok(isFinite(k.ktOd) && isFinite(k.ktDoManh) && isFinite(k.kt_max));
  assert.ok(Math.abs(k.ktOd - 0.812) < 0.001);
});
