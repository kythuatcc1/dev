// Lấy nội lực tự động từ ETABS (lệnh cầu nối "thanh-doc"): điền vào các bài từ file kết quả cầu nối mẫu
// (tests/du-lieu/thanh-doc-mau.json – sinh bởi tools/thu-cau-noi-thanh.js với ETABS giả lập).
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['bien-phap', 'calc/vat-lieu', 'calc/ttgh1', 'calc/ttgh2', 'calc/bo-sung', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'etabs-tu-dong']) require('../js/' + f + '.js');
const HAM = globalThis.HAM, E = HAM.etabsTuDong, K = require('./du-lieu/thanh-doc-mau.json').ketQua;
const st0 = (id) => JSON.parse(JSON.stringify(HAM.bai[id].macDinh()));
const gan = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

test('bao nội lực: N nén = −P lớn nhất, |M|, |V| lớn nhất; lọc theo tổ hợp', () => {
  const i = K.thanh.findIndex((t) => t.ten === 'C1'), s = E.thongKe(K, i);
  gan(s.Nnen, 598.6); gan(s.Nkeo, 20); gan(s.M3, 35); gan(s.M2, 12); assert.equal(s.thNnen, 'ULS');
  assert.equal(E.thongKe(K, i, ['SLS']).Nnen, 0);
});
test('hệ chống thép (cả bản semi): tiết diện mm, L, loại theo phương, giữ μ / e0 đã nhập theo tên', () => {
  const s = st0('he-chong-semi'); s.dong.push({ ten: 'S1 B1', muX: 0.7, muY: 0.5, e0: 2 });
  E.ap['he-chong-semi'](s, K);
  const d = s.dong.find((x) => x.ten === 'S1 B1');
  assert.deepEqual([d.H, d.tw, d.L, d.muX, d.muY, d.e0, d.loai], [400, 13, 10, 0.7, 0.5, 2, 'Shoring']);
  assert.deepEqual(HAM.bai['he-chong-semi'].tinh(s).loi, []);
});
test('liên kết: thiếu n bố trí → báo thiếu số liệu (chưa kiểm tra), không kết luận', () => {
  const s = st0('lien-ket-chong'); s.u = []; s.ct = []; E.ap['lien-ket-chong'](s, K);
  assert.equal(s.bu.length, 3); assert.ok(HAM.bai['lien-ket-chong'].tinh(s).loi.some((x) => /số bu lông bố trí/.test(x)));
});
test('dầm: M gối âm / nhịp dương (đảo dấu M3 khi chọn), Mtc / Mdh để trống khi không nhập tổ hợp tiêu chuẩn', () => {
  const s = st0('kt-dam'); s.etabsTD = { toHop: 'ULS' }; const a = E.ap['kt-dam'](s, K);
  assert.deepEqual(s.dong.map((x) => x.M), [-180, 130, -170]); assert.deepEqual(s.dong.map((x) => x.Mtc), ['', '', '']);
  assert.ok(a.canhBao.some((x) => /chưa kiểm tra nứt/.test(x)));
  const s2 = st0('kt-dam'); s2.etabsTD = { toHop: 'ULS', dauM3: true }; E.ap['kt-dam'](s2, K);
  assert.deepEqual(s2.dong.map((x) => x.M), [180, 180, 170]);   // mô hình mẫu không cần đảo: chỉ kiểm tra dấu đổi
});
test('ô "Tổ hợp" lọc cả khi mở file .json nhiều tổ hợp', () => {
  const s = st0('he-chong-thep'); s.etabsTD = { toHop: 'SLS' }; E.ap['he-chong-thep'](s, K);
  gan(s.dong.find((x) => x.ten === 'S1 B1').P, 667.5);
});
test('sàn: M11 / M22 từ lực vỏ, h theo chiều dày vỏ; thiếu tổ hợp tiêu chuẩn → chưa kiểm tra nứt', () => {
  const s = st0('kt-san'); s.etabsTD = { toHop: 'ULS', phuongM: 'M22' }; const a = E.ap['kt-san'](s, K);
  assert.deepEqual(s.dong.map((x) => [x.viTri, x.h, x.M, x.Mtc]), [['goiT', 180, -20, ''], ['nhip', 180, 12, '']]);
  assert.ok(a.canhBao.some((x) => /chưa kiểm tra nứt/.test(x)));
});
test('mối nối kingpost theo cao độ: lấy trạm gần nhất; thanh không qua cao độ bị bỏ khỏi bảng mối nối', () => {
  const b = { etabsTD: { zNoi: -3.9 }, noi: { dong: [] }, coc: { dong: [] } }; const a = E.ap['lien-ket-bctt'](b, K);
  assert.deepEqual(b.noi.dong.map((x) => x.ten), ['X1 B1 @-3.9', 'C1 T1 @-3.9']); gan(b.noi.dong[1].M3, 30);
  assert.equal(b.coc.dong.length, 4); assert.ok(a.canhBao.some((x) => /không đi qua/.test(x)));
});
