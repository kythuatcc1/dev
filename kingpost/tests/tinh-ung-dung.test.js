// Trạng thái giao diện → tính toán: nhận kết quả cầu nối, tiết diện SD, cốt sàn, địa chất móng cẩu tháp.
const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.MCT = globalThis.MCT || {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
require('../js/data/he-so-phi-e.js'); require('../js/data/thep.js'); require('../js/mac-dinh.js');
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../js/calc/${f}.js`));
const KP = globalThis.KP;

const KQ = require('./mau-ket-qua-etabs.js');

test('Nhận kết quả ETABS: cốt sàn từ Story (h dầm, đào sâu mặc định), SD lấy kích thước H gốc, mác theo vật liệu', () => {
  const s = KP.macDinhUngDung();
  assert.equal(s.vatLieu.gammaM, 'tam'); assert.equal(s.diaChat.cotMatDat, -0.48); assert.equal(s.diaChat.hoKhoan, 'HK7');
  const gc = KP.calc.nhanKetQuaEtabs(s, KQ);
  assert.ok(gc.length >= 2);
  assert.deepEqual(s.hinhHoc.tang.map((t) => [t.story, t.cote, t.hDam, t.daoThem]), [['T1', 0, 0.6, undefined], ['B1', -4.8, 0.6, 0.6], ['Base', -12, 0.6, undefined]]);
  assert.deepEqual(s.tietDien.sd.H350X350GC, { H: 350, B: 350, tw: 16, tf: 30 });
  assert.equal(s.vatLieu.mac, 'Q345B');
  assert.equal(s.etabs.ketQua, KQ);
});

test('Tính từ trạng thái app: đủ cây, fy theo chiều dày, γm = 1,00; đổi cao độ mặt đất làm đổi k và lε', () => {
  const s = KP.macDinhUngDung();
  KP.calc.nhanKetQuaEtabs(s, KQ);
  const a = KP.calc.tinhUngDung(s);
  assert.deepEqual(a.loi, []);
  assert.equal(a.r.dong.length, 6);
  assert.equal(a.r.tongHop.length, 5);
  const vl = a.r.vatLieuTheoTD['H400x400x16x30'];
  assert.equal(vl.fy, 325); assert.equal(vl.gammaM, 1); assert.equal(vl.f, 325);
  assert.equal(a.nhap.tietDien.H350X350GC.nguon, 'bang-tay');
  s.diaChat.cotMatDat = 0.5;
  const b = KP.calc.tinhUngDung(s);
  // GĐ1 nằm trọn trong lớp 1 (k không đổi); các trường hợp đào sâu cắt qua ranh giới lớp → k đổi
  assert.ok(b.r.hinhHoc.truongHopDao.some((d, i) => Math.abs(d.k - a.r.hinhHoc.truongHopDao[i].k) > 1));
  assert.ok(Math.abs(b.lop[0].dinh - a.lop[0].dinh - 0.98) < 1e-9);
});

test('Thiếu số liệu: chưa có ETABS, SD chưa đủ kích thước → báo lỗi rõ', () => {
  const s = KP.macDinhUngDung();
  assert.match(KP.calc.tinhUngDung(s).loi[0], /Chưa có số liệu ETABS/);
  KP.calc.nhanKetQuaEtabs(s, KQ);
  s.tietDien.sd.H350X350GC.tf = '';
  assert.match(KP.calc.tinhUngDung(s).loi.join(' '), /H350X350GC/);
});
