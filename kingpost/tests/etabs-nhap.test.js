// Nhập kết quả lệnh cầu nối "kingpost-doc" (đơn vị kN, m) → dữ liệu tính toán (mm, cm, MPa).
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/data/he-so-phi-e.js');
['on-dinh', 'tiet-dien', 'etabs-nhap'].forEach((f) => require(`../js/calc/${f}.js`));
const KP = globalThis.KP;

const KQ = {
  fileMoHinh: 'D:\\x.EDB', donViGoc: 'kN_m_C', cotDay: -19,
  tang: [{ ten: 'B1', cote: -5.3 }, { ten: 'T1', cote: 0 }],
  cot: [{ ten: 'K1', label: 'C1', story: 'T1', tietDien: 'H400', x: 0, y: 0, zI: -5.3, zJ: 0 },
    { ten: 'K2', label: 'C1', story: 'B1', tietDien: 'SD1', x: 0, y: 0, zI: -10.3, zJ: -5.3 },
    { ten: 'K3', label: 'C2', story: 'T1', tietDien: 'IKHONGDX', x: 8, y: 0, zI: -5.3, zJ: 0 }],
  tietDien: {
    H400: { loai: 'I', vatLieu: 'SS400', T3: 0.4, T2: 0.4, Tf: 0.021, Tw: 0.013, T2b: 0.4, Tfb: 0.021, A: 0.02187, I33: 0.000666, I22: 0.000224, S33: 0.00333, S22: 0.00112, J: 2.7e-6 },
    SD1: { loai: 'SD', vatLieu: 'SS400', A: 0.04, I33: 0.003, I22: 0.0004, S33: 0.0075, S22: 0.002, J: 1e-5 },
    IKHONGDX: { loai: 'I', vatLieu: 'SS400', T3: 0.4, T2: 0.4, Tf: 0.021, Tw: 0.013, T2b: 0.3, Tfb: 0.021, A: 0.019, I33: 0.0005, I22: 0.0002, S33: 0.0025, S22: 0.001, J: 2e-6 }
  },
  vatLieu: { SS400: { E: 206000000, Fy: 245000, Fu: 400000 } },
  toHop: ['ULS1', 'ULS2'],
  noiLuc: [[0, 0, 0, -800, 10, 5, 0, 20, 30, ''], [0, 1, 5.3, -700, 9, 4, 0, 15, 25, 'Max'], [1, 0, 0, -900, 11, 6, 0, 22, 33, '']]
};

test('Chữ I đối xứng → kiểu H tính từ kích thước (mm), giữ số liệu ETABS để đối chiếu; vật liệu đổi sang MPa', () => {
  const n = KP.calc.nhapTuEtabs(KQ);
  const s = n.tietDien.H400;
  assert.equal(s.kieu, 'H'); assert.equal(s.H, 400); assert.equal(s.tf, 21); assert.equal(s.quyCach, 'H-400x400x13x21');
  assert.ok(Math.abs(s.etabs.A - 218.7) < 1e-9);       // m² → cm²
  assert.ok(Math.abs(s.etabs.Jx - 66600) < 1e-6);      // m⁴ → cm⁴
  assert.equal(s.E_etabs, 206000); assert.equal(s.fy_etabs, 245);
  assert.ok(Math.abs(s.A - 214.54) < 0.01);
  assert.deepEqual(n.canhBao, []);                     // lệch diện tích 1,9 % (góc lượn) < 5 %
});

test('Tiết diện không phải chữ I đối xứng → báo cần khai bảng tay; bảng tay ghi đè', () => {
  const n = KP.calc.nhapTuEtabs(KQ);
  assert.equal(n.hopLe, false);
  assert.equal(n.tietDien.SD1.chuaDu, true);
  assert.equal(n.tietDien.IKHONGDX.chuaDu, true);
  assert.equal(n.loi.length, 2);
  const m = KP.calc.nhapTuEtabs(KQ, { bangTay: {
    SD1: { kieu: '2H', H: 400, B: 400, tw: 13, tf: 21 },
    IKHONGDX: { kieu: 'tay', H: 400, B: 400, tw: 13, tf: 21, A: 190, Jx: 50000, Jy: 20000, Af: 84, Aw: 46.54 }
  } });
  assert.equal(m.hopLe, true, m.loi.join('; '));
  assert.equal(m.tietDien.SD1.kieu, '2H'); assert.equal(m.tietDien.SD1.nguon, 'bang-tay');
  assert.equal(m.tietDien.IKHONGDX.A, 190); assert.ok(m.tietDien.IKHONGDX.ix > 0);
});

test('Nội lực, gán tiết diện theo Story/Label; gợi ý cốt sàn từ cao xuống thấp kèm đáy mô hình', () => {
  const n = KP.calc.nhapTuEtabs(KQ);
  assert.equal(n.noiLuc.length, 3);
  assert.deepEqual(n.noiLuc[1], { story: 'T1', label: 'C1', ten: 'K1', combo: 'ULS2', station: 5.3, P: -700, V2: 9, V3: 4, T: 0, M2: 15, M3: 25, buoc: 'Max' });
  assert.deepEqual(n.ganTietDien[1], { story: 'B1', label: 'C1', tietDien: 'SD1', ten: 'K2' });
  assert.deepEqual(n.goiYTang.map((t) => [t.ten, t.cote, t.coKingpost]), [['T1', 0, true], ['B1', -5.3, true], ['Base', -19, false]]);
});

test('Số liệu ETABS → tính chế độ tcvn không cần tiết diện chung tdAlpha (αε theo tiết diện từng cây) – lỗi gặp với mô hình thật', () => {
  require('../js/data/thep.js');
  ['vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca'].forEach((f) => require(`../js/calc/${f}.js`));
  const kq = JSON.parse(JSON.stringify(KQ));
  kq.cot = kq.cot.filter((c) => c.tietDien === 'H400');
  kq.noiLuc = kq.noiLuc.filter((r) => r[0] === 0);
  const n = KP.calc.nhapTuEtabs(kq);
  const r = KP.calc.tinhTatCa({
    vatLieu: { E: 206000, gammaC: 0.95, n: 1, mLechTam: 0.01, mac: 'Q345B', gammaM: 1.05 },
    tietDien: n.tietDien, ganTietDien: n.ganTietDien, noiLuc: n.noiLuc,
    hinhHoc: { tang: [{ ten: 'T1', story: 'T1', cote: 0, hDam: 0.5 }, { ten: 'Base', story: 'Base', cote: -5.3, hDam: 0.5 }],
      dayDai: [0.8], betongLot: 0.1, lop: [{ dinh: 0, day: -30, k: 4000 }], E: 206e6 },
    cheDo: 'tcvn'
  });
  assert.equal(r.hopLe, true, r.loi.join('; '));
  assert.equal(r.dong.length, 2);
  assert.ok(r.max.ktBen.giaTri > 0);
});

test('Cảnh báo khi diện tích ETABS lệch > 5 % so với kích thước (tiết diện ghép khai sai loại)', () => {
  const kq = JSON.parse(JSON.stringify(KQ));
  kq.tietDien.H400.A = 0.04208;   // diện tích của 2H
  const n = KP.calc.nhapTuEtabs(kq);
  assert.equal(n.canhBao.length, 1);
  assert.match(n.canhBao[0], /H400: diện tích ETABS 420\.8 cm²/);
});
