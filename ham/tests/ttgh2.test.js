// Lõi TTGH2 (nứt, võng) và bài sàn làm chống: ghim vào số của bảng tính Excel CC1 (đã tính lại bằng Excel).
const test = require('node:test');
const assert = require('node:assert/strict');
for (const f of ['vat-lieu', 'san-chong', 'ttgh2']) require('../js/calc/' + f + '.js');
const C = globalThis.HAM.calc;
const gan = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), (m || '') + ' ' + a + ' ≠ ' + b);

const NUT = { cheDo: 'excel', betong: 'B20', thep: 'CB400-V', b: 300, h: 600, a0: 40, a0p: 40, As: { n: 5, d: 22 }, Asp: { n: 3, d: 22 }, Mtt: 100, Mht: 80, psi: 0.3 };
test('nứt (chế độ Excel): khớp bảng tính 01. Tinh nut theo 5574-2018', () => {
  const k = C.ttgh2.nut(NUT);
  gan(k.yt, 300.07976825437635, 1e-9, 'yt'); gan(k.Ired, 0.0068948684477420545, 1e-9, 'Ired'); gan(k.Ared, 0.20211681228127215, 1e-9, 'Ared');
  gan(k.Stred, 0.05919745088609895, 1e-9, 'St,red'); gan(k.Mcrc, 41.314503633579676, 1e-9, 'Mcrc'); gan(k.yc, 232.11978064700654, 1e-9, 'yc');
  gan(k.Ls, 0.4, 1e-12, 'Ls'); gan(k.acrc1.sigma, 131595.1085520858, 1e-9, 'σs1'); gan(k.acrc2.sigma, 191025.15757560838, 1e-9, 'σs2');
  gan(k.acrc1.a, 0.1842331519729201, 1e-9, 'acrc1'); gan(k.acrc2.a, 0.1910251575756084, 1e-9, 'acrc2'); gan(k.acrc3.a, 0.1315951085520858, 1e-9, 'acrc3');
  gan(k.aNgan, 0.24366320099644265, 1e-9, 'acrc ngắn hạn');
  assert.equal(k.dat, true); assert.equal(k.khongNut, false);
});
test('nứt (hiệu chỉnh): chỉ yt/Ired/Mcrc đổi, vẫn đạt; thép đối xứng thì hai chế độ trùng nhau', () => {
  const e = C.ttgh2.nut(NUT), c = C.ttgh2.nut(Object.assign({}, NUT, { cheDo: 'hieu-chinh' }));
  assert.ok(Math.abs(c.yt - e.yt) > 1); assert.ok(c.Mcrc !== e.Mcrc); gan(c.acrc1.a, e.acrc1.a, 1e-12, 'acrc1 không đổi'); assert.equal(c.dat, true);
  const sym = Object.assign({}, NUT, { Asp: { n: 5, d: 22 } });
  gan(C.ttgh2.nut(sym).yt, 300, 1e-9, 'yt đối xứng (hiệu chỉnh)');
});
test('nứt (hiệu chỉnh): ψs = 1 trước; không đạt thì tính lại theo (176) = 1 − 0,8·Mcrc/M (TCVN 5574:2018 8.2.2.3.4)', () => {
  const H = Object.assign({}, NUT, { cheDo: 'hieu-chinh', Mtt: 200, Mht: 160 });
  const k = C.ttgh2.nut(H), e = C.ttgh2.nut(Object.assign({}, H, { cheDo: 'excel' }));
  assert.equal(k.tinhLaiPsiDai, true); assert.ok(k.aDaiPsi1 > 0.3);
  gan(k.acrc1.psis, 1 - 0.8 * k.Mcrc / k.M1, 1e-12, 'ψs (176)'); assert.ok(k.aDai < k.aDaiPsi1);
  gan(e.aDai, k.aDaiPsi1, 1e-9, 'Excel = bước ψs=1'); assert.equal(e.tinhLaiPsiDai, false);
  const o = C.ttgh2.nut(Object.assign({}, NUT, { cheDo: 'hieu-chinh' })); assert.equal(o.acrc1.psis, 1);
});
test('nứt: tải nhỏ thì không nứt; thiếu số liệu báo lỗi', () => {
  const k = C.ttgh2.nut(Object.assign({}, NUT, { Mtt: 10, Mht: 5 })); assert.equal(k.khongNut, true); assert.equal(k.aNgan, 0);
  assert.ok(C.ttgh2.nut({}).loi.length);
});

const MTT = [-285.7, -46.1, 97.5, 145.4, 97.5, -46.1, -285.7], MHT = [-206.8, -33.2, 70.9, 105, 70.9, -33.2, -206.8], AS = [5, 3, 3, 5, 3, 3, 5];
const VONG = { cheDo: 'excel', betong: 'B20', thep: 'CB400-V', b: 220, h: 600, L: 8, psi: 0.3, doAm: 'Lớn hơn 75',
  tietDien: MTT.map((m, i) => ({ ten: ['Sup,L', '1-1', '2-2', '3-3', '4-4', '5-5', 'Sup,R'][i], Mtt: m, Mht: MHT[i], a0: 30, a0p: 30, As: { n: AS[i], d: 22 }, Asp: { n: 3, d: 22 } })) };
const R86 = [-0.008535216494973605, -0.0018980385220788273, 0.0040302299341042815, 0.004339677520222752, 0.0040302299341042815, -0.0018980385220788273, -0.008535216494973605];
test('võng dầm hai đầu ngàm (chế độ Excel): khớp bảng tính 04. Tinh vong', () => {
  const k = C.ttgh2.vong(VONG);
  assert.deepEqual(k.loi, []);
  gan(k.tietDien[0].Mcrc, 33.94798705004579, 1e-9, 'Mcrc gối'); gan(k.tietDien[1].Mcrc, 30.240034762149534, 1e-9, 'Mcrc 1-1');
  gan(k.tietDien[0].yc1, 252.3388908442633, 1e-9, 'yc gối'); gan(k.tietDien[1].yc1, 201.7991941884033, 1e-9, 'yc 1-1'); gan(k.tietDien[0].yc3, 279.3135965616893, 1e-9, 'yc dài hạn');
  gan(k.tietDien[0].r1, -0.008019001733253312, 1e-9, '(1/r)1'); gan(k.tietDien[0].r2, -0.005661985101972603, 1e-9, '(1/r)2'); gan(k.tietDien[0].r3, -0.006178199863692897, 1e-9, '(1/r)3');
  k.tietDien.forEach((t, i) => { assert.equal(t.nut, true); gan(t.r, R86[i], 1e-9, '(1/r) tiết diện ' + i); });
  gan(k.f, 18.713105701803503, 1e-9, 'f'); gan(k.xFu, 205.55555555555554, 1e-12, 'L/x'); gan(k.fu, 38.918918918918926, 1e-9, 'fu'); assert.equal(k.dat, true);
});
test('võng (hiệu chỉnh): thép đối xứng a0 = a0\' → số trùng chế độ Excel với tiết diện nứt', () => {
  const c = C.ttgh2.vong(Object.assign({}, VONG, { cheDo: 'hieu-chinh' }));
  gan(c.f, 18.713105701803503, 1e-9, 'f hiệu chỉnh = Excel khi mọi tiết diện đã nứt');
  const kn = C.ttgh2.vong(Object.assign({}, VONG, { cheDo: 'hieu-chinh', doAm: 'Từ 40 đến 75' }));
  assert.equal(kn.epsDai, 0.0028); assert.equal(C.ttgh2.vong(Object.assign({}, VONG, { doAm: 'Từ 40 đến 75' })).epsDai, 0.0048);
});
test('võng: tiết diện không nứt đi nhánh riêng và nhánh Excel khác nhánh hiệu chỉnh', () => {
  const nho = Object.assign({}, VONG, { tietDien: VONG.tietDien.map((t) => Object.assign({}, t, { Mtt: t.Mtt / 20, Mht: t.Mht / 20 })) });
  const e = C.ttgh2.vong(Object.assign({}, nho, { cheDo: 'excel' })), c = C.ttgh2.vong(Object.assign({}, nho, { cheDo: 'hieu-chinh' }));
  assert.ok(e.tietDien.every((t) => !t.nut) && c.tietDien.every((t) => !t.nut));
  assert.ok(Math.abs(e.f - c.f) > 1e-6, 'hai nhánh phải khác nhau');
});
test('độ võng giới hạn Bảng M.1 nội suy L/x', () => {
  const V = C.vatLieu;
  assert.equal(V.fuTheoNhip(0.5), 120); assert.equal(V.fuTheoNhip(3), 150); assert.equal(V.fuTheoNhip(6), 200); assert.equal(V.fuTheoNhip(40), 300); gan(V.fuTheoNhip(15), 225, 1e-12);
});

test('độ cứng sàn EA: khớp thuyết minh MD3-1 (T1, B1, B2)', () => {
  const T1 = C.doCungSan({ N: 204, L: 51.5, delta: [3.72, 4.63], gamma: 0.8 });
  gan(T1.EA, 1258204, 1e-5, 'EA T1'); gan(T1.gammaEA, 1006563, 1e-5, 'γEA T1');
  gan(C.doCungSan({ N: 356, L: 51.5, delta: [4.25, 4.68], gamma: 0.9 }).gammaEA, 1847772, 1e-5, 'γEA B1');
  gan(C.doCungSan({ N: 436, L: 51.5, delta: [3.05, 3.23], gamma: 0.9 }).gammaEA, 3217930, 1e-5, 'γEA B2');
  assert.ok(C.doCungSan({}).loi.length);
});
test('tải xe quy đổi: khớp thuyết minh MD3-1', () => {
  const q = (xe) => C.taiXe(xe, 1.3).q;
  gan(q({ L: 9.415, B: 2.78, W1: 205, W2: 14.4 }), 10.90, 1e-3, 'xe đào 0,9'); gan(q({ L: 6.8, B: 2.405, W1: 95, W2: 6.4 }), 8.06, 2e-3, 'xe đào 0,4');
  gan(q({ L: 5.94, B: 1.925, W1: 52.5, W2: 4.8 }), 6.51, 2e-3, 'xe đào 0,3'); gan(q({ L: 7.595, B: 2.495, W1: 110.6, W2: 150 }), 17.88, 1e-3, 'xe chở đất');
  gan(q({ L: 8.31, B: 2.495, W1: 116.4, W2: 162.45 }), 17.48, 1e-3, 'xe trộn'); gan(q({ L: 12.245, B: 2.495, W1: 105.2, W2: 190 }), 12.56, 1e-3, 'xe chở thép');
  gan(q({ L: 11.565, B: 2.62, W1: 248, W2: 200 }), 19.22, 1e-3, 'cẩu Kato');
});
