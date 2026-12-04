// Lõi TTGH1 (uốn, cắt, chọc thủng) theo TCVN 5574:2018 – ghim vào số tay và bảng tính chọc thủng của báo cáo thẩm tra MD3-1 (Bảng 2-17).
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['vat-lieu', 'ttgh1', 'nhap-mo-hinh']) require('../js/calc/' + f + '.js');
const T = globalThis.HAM.calc.ttgh1;
const gan = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), (m || '') + ' ' + a + ' ≠ ' + b);

test('chọc thủng: khớp bảng tính thẩm tra MD3-1 (N = 2220, Mx = 72, My = 196, cột 400, h0 = 575, B35)', () => {
  const r = T.chocThung({ F: 2220, Mx: 72, My: 196, cx: 400, cy: 400, h0: 575, betong: 'B35' });
  assert.equal(r.u, 3900); gan(r.Fbu, 2915.25, 1e-9, 'Fb,u'); gan(r.Mbx, 947.5, 2e-3, 'Mbx,u'); gan(r.Mby, 947.5, 2e-3, 'Mby,u');
  gan(r.heSoSd, 0.903, 2e-3, 'F/Fbu + γv·Mx/Mbx + γv·My/Mby'); assert.equal(r.dat, true);
  assert.equal(T.chocThung({ F: 4000, cx: 400, cy: 400, h0: 575, betong: 'B35' }).dat, false);
});
test('uốn chữ nhật có thép nén: số tay (34)(35); ξR theo (31)(32)', () => {
  const u = T.uon({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, a0p: 30, As: 1900.66, Asp: 1140.4, M: 300 });
  gan(u.x, 105.17, 1e-4, 'x'); gan(u.Mu, 353.21, 1e-4, 'Mu'); gan(u.xiR, 0.8 / (1 + 350 / 200000 / 0.0035), 1e-12, 'ξR'); assert.equal(u.dat, true);
  assert.equal(T.uon({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, a0p: 30, As: 1900.66, Asp: 1140.4, M: 400 }).dat, false);
});
test('uốn: x vượt ξR·h0 thì lấy x = ξR·h0; chữ T: trục trung hoà trong cánh / trong sườn', () => {
  const qua = T.uon({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, a0p: 30, As: 6000, Asp: 0, M: 100 });
  assert.equal(qua.hanChe, true); gan(qua.x, qua.xiR * 570, 1e-12, 'x = ξR·h0');
  const tcanh = T.uon({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, a0p: 30, As: 1900.66, Asp: 0, bf: 1000, hf: 150, M: 200 });
  assert.match(tcanh.kieu, /trong cánh/); gan(tcanh.bTinh, 1000, 0, 'b tính = bf');
  const tson = T.uon({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, a0p: 30, As: 1900.66, Asp: 0, bf: 400, hf: 80, M: 200 });
  assert.match(tson.kieu, /trong sườn/);
  const x = (350 * 1900.66 - 11.5 * 180 * 80) / (11.5 * 220), Mu = (11.5 * 220 * x * (570 - x / 2) + 11.5 * 180 * 80 * (570 - 40)) / 1e6;
  gan(tson.x, x, 1e-9, 'x (38)'); gan(tson.Mu, Mu, 1e-9, 'Mu (37)');
});
test('cắt: (88), (93)–(96), (98) với đai 2Ø8a150', () => {
  const c = T.cat({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, Q: 250, n: 2, d: 8, s: 150 });
  gan(c.qsw, 280 * 100.531 / 150, 1e-4, 'qsw'); gan(c.Qb1, 56.43, 1e-3, 'Qb1'); gan(c.Qsw1, 106.97, 1e-3, 'Qsw1'); gan(c.Qu, 163.4, 1e-3, 'Qb1+Qsw1'); gan(c.Qmax, 432.63, 1e-3, '0,3Rb·b·h0');
  assert.equal(c.dat, false); assert.equal(T.cat({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, Q: 150, n: 2, d: 8, s: 150 }).dat, true);
  const khong = T.cat({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, Q: 40 }); assert.equal(khong.coDai, false); assert.equal(khong.dat, true, 'Q ≤ Qb1 không cần đai');
  assert.equal(T.cat({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, Q: 80 }).dat, false);
  const yeu = T.cat({ betong: 'B20', thep: 'CB400-V', b: 220, h: 600, a0: 30, Q: 60, n: 2, d: 6, s: 400 }); assert.equal(yeu.kemDai, true, 'qsw < 0,25Rbt·b (96): bỏ đai');
});
test('hệ số cường độ bê tông chưa đủ tuổi giảm Rb, Rbt', () => {
  const a = T.uon({ betong: 'B35', thep: 'CB500-V', b: 300, h: 600, a0: 40, a0p: 40, As: 2000, Asp: 0, M: 100 }), b = T.uon({ betong: 'B35', thep: 'CB500-V', b: 300, h: 600, a0: 40, a0p: 40, As: 2000, Asp: 0, M: 100, heSo: 0.8 });
  assert.ok(b.Mu < a.Mu); gan(b.c.Rb, 19.5 * 0.8, 1e-12, 'Rb giảm'); assert.ok(T.uon({}).loi.length);
});
