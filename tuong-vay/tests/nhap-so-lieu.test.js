// Nhận số liệu Plaxis (bao các giai đoạn) và ETABS (lực dọc Pier → kN/m theo cao độ).
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/calc/nhap-so-lieu.js');
const TV = globalThis.TV;

const KQ_PLAXIS = {
  ok: true, giaiDoan: [{ ma: 'Phase_1', ten: 'Khởi tạo' }, { ma: 'Phase_2', ten: 'Đào 1' }, { ma: 'Phase_3', ten: 'Đào 2' }],
  tam: [{ ten: 'Plate_1', x: [0, 0, 0], y: [0, -2, -4] }],
  luc: [
    { gd: 0, tam: 0, N: [0, -10, -20], Q: [0, 5, -5], M: [0, 100, -50] },
    { gd: 1, tam: 0, N: [-1, -12, -18], Q: [10, -20, 8], M: [20, 300, -80] },
    { gd: 2, tam: 0, N: [-2, -30, -25], Q: [-3, 30, 2], M: [-40, 250, -120] }
  ]
};

test('Bao Plaxis: min / max từng nút trên các giai đoạn đã chọn, cao độ giảm dần', () => {
  const r = TV.calc.baoPlaxis(KQ_PLAXIS, ['Phase_2', 'Phase_3']);
  assert.deepEqual(r.map((x) => x.z), [0, -2, -4]);
  assert.equal(r[1].Mmax, 300); assert.equal(r[1].Mmin, 250); assert.equal(r[2].Mmin, -120); assert.equal(r[2].Mmax, -80);
  assert.equal(r[1].Nmin, -30); assert.equal(r[1].Qmin, -20); assert.equal(r[1].Qmax, 30);
  const tatCa = TV.calc.baoPlaxis(KQ_PLAXIS, []);               // không chọn = tất cả
  assert.equal(tatCa[1].Mmin, 100); assert.equal(tatCa[1].Mmax, 300);
  assert.throws(() => TV.calc.baoPlaxis(KQ_PLAXIS, ['Phase_9']), /không có kết quả/);
});

test('Bảng Plaxis có tiêu đề như sheet Excel (tab) và không tiêu đề', () => {
  const t = ['Structural element\tNode\tLocal number\tX [m]\t Y [m]\tN [kN/m]\tN_min [kN/m]\tN_max [kN/m]\tQ [kN/m]\tQ_min [kN/m]\tQ_max [kN/m]\tM [kNm/m]\tM_min [kNm/m]\tM_max [kNm/m]',
    'Plate_1\t516\t1\t42\t-2\t-42.19\t-49.48\t0\t-43.67\t-43.67\t147.90\t-10.75\t-10.75\t335.68',
    'Plate_1\t517\t2\t42\t-2.075\t-40\t-48\t0\t-40\t-40\t140\t-9\t-9\t340'].join('\n');
  const r = TV.calc.docBangPlaxis(t);
  assert.equal(r.length, 2); assert.equal(r[0].z, -2); assert.equal(r[0].Nmin, -49.48); assert.equal(r[0].Mmax, 335.68); assert.equal(r[1].Qmax, 140);
  const khongTD = '42\t-2\t-42.19\t-49.48\t0\t-43.67\t-43.67\t147.90\t-10.75\t-10.75\t335.68';
  const r2 = TV.calc.docBangPlaxis(khongTD);
  assert.equal(r2[0].Mmax, 335.68); assert.equal(r2[0].z, -2);
  const don = 'Y\tN\tQ\tM\n-2\t-5\t10\t100\n-3\t-6\t11\t120';
  const r3 = TV.calc.docBangPlaxis(don);
  assert.equal(r3[1].Mmin, 120); assert.equal(r3[1].Mmax, 120); assert.equal(r3[1].Nmin, -6);
  assert.throws(() => TV.calc.docBangPlaxis('abc\ndef'), /Không nhận ra/);
});

const TANG = [{ ten: 'T1', cote: 0 }, { ten: 'B1', cote: -3.5 }, { ten: 'B2', cote: -7 }];
test('Lực dọc ETABS: Top / Bottom của Story đổi ra cao độ, chia bề rộng pier, min / max theo tổ hợp', () => {
  const kq = { tang: [{ ten: 'T1' }, { ten: 'B1' }, { ten: 'B2' }], pier: ['W1'], toHop: ['C1', 'C2'], cotDay: -10.5,
    luc: [[0, 0, 0, 'Top', -2000, 0, 0, 0, 0, 0], [0, 0, 0, 'Bottom', -2100, 0, 0, 0, 0, 0], [0, 0, 1, 'Bottom', -1800, 0, 0, 0, 0, 0],
      [0, 1, 0, 'Top', -2100, 0, 0, 0, 0, 0], [0, 2, 0, 'Bottom', -2600, 0, 0, 0, 0, 0]] };
  const n = TV.calc.luaChonEtabs(kq, { tang: TANG, cotDay: -10.5, rong: 2 });
  assert.deepEqual(n.map((x) => x.z), [0, -3.5, -10.5]);
  assert.equal(n[0].Nmin, -1000);                                // T1 Top: −2000 / 2 m
  assert.equal(n[1].Nmin, -1050); assert.equal(n[1].Nmax, -900); // T1 Bottom và B1 Top cùng −3,5 m: C1 −2100, C2 −1800
  assert.equal(n[2].Nmin, -1300);
  const chiC2 = TV.calc.luaChonEtabs(kq, { tang: TANG, cotDay: -10.5, rong: 2, toHop: ['C2'] });
  assert.equal(chiC2.length, 1); assert.equal(chiC2[0].Nmin, -900);
  assert.throws(() => TV.calc.luaChonEtabs(kq, { tang: TANG, rong: 2, pier: ['X'] }), /Không có lực dọc/);
});

test('Bảng Pier Forces xuất từ ETABS', () => {
  const t = ['Story\tPier\tOutput Case\tCase Type\tLocation\tP\tV2\tV3\tT\tM2\tM3', 'T1\tW1\tC1\tCombination\tTop\t-2000\t1\t1\t0\t1\t1', 'T1\tW1\tC1\tCombination\tBottom\t-2100\t1\t1\t0\t1\t1',
    'B1\tW1\tC1\tCombination\tBottom\t-2400\t1\t1\t0\t1\t1'].join('\n');
  const r = TV.calc.docBangEtabs(t, { tang: TANG, cotDay: -7, rong: 2 });
  assert.deepEqual(r.N.map((x) => x.z), [0, -3.5, -7]);
  assert.equal(r.N[2].Nmin, -1200);
  assert.throws(() => TV.calc.docBangEtabs('a\tb', { tang: TANG }), /tiêu đề/);
});

test('Bao min / max do PLAXIS tính (Mmn, Mmx) được dùng cùng giá trị từng giai đoạn', () => {
  const kq = { giaiDoan: [{ ma: 'P1' }], tam: [{ ten: 'T', x: [0, 0], y: [0, -1] }],
    luc: [{ gd: 0, tam: 0, N: [-1, -2], Q: [1, 2], M: [10, 20], Mmn: [5, -30], Mmx: [12, 40] }] };
  const r = TV.calc.baoPlaxis(kq, ['P1']);
  assert.equal(r[1].Mmin, -30); assert.equal(r[1].Mmax, 40); assert.equal(r[0].Mmin, 5); assert.equal(r[0].Mmax, 12);
  assert.equal(r[1].Nmin, -2); assert.equal(r[1].Nmax, -2);
});
