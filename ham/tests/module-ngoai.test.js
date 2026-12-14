// Bài gộp "Tường vây" và "Kingpost" trong CC1 Hầm: chạy lõi tính của module, kết quả khớp đúng module; vào Tổng hợp, Word, Excel.
const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.window = globalThis;
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
for (const f of ['mac-dinh', 'calc/thuy-luc', 'calc/tinh-ung-dung', 'hinh', 'giao-dien', 'bao-cao/thuyet-minh', 'xuat/excel']) {
  try { require('../../on-dinh-day/js/' + f + '.js'); } catch (e) { if (f !== 'giao-dien') throw e; }
}
globalThis.CC1.etabs = { coChuongTrinh: () => false };
// lõi tính module (trình duyệt: HAM.moduleNgoai.napLoi nạp khi cần)
globalThis.MCT = globalThis.MCT || {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
require('../../kingpost/js/data/he-so-phi-e.js'); require('../../kingpost/js/data/thep.js'); require('../../kingpost/js/mac-dinh.js');
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../../kingpost/js/calc/${f}.js`));
['data/vat-lieu', 'data/mau-md3-1', 'mac-dinh', 'calc/vat-lieu', 'calc/thep', 'calc/nut', 'calc/tinh-tat-ca'].forEach((f) => require(`../../tuong-vay/js/${f}.js`));
for (const f of ['data/bctt-md31', 'bien-phap', 'bai/on-dinh-day', 'calc/vat-lieu', 'calc/san-chong', 'calc/ttgh2', 'calc/ttgh1', 'calc/lien-ket', 'calc/nhap-mo-hinh', 'cau-noi', 'bai/ea-san', 'bai/plaxis-tuong', 'bai/to-hop-tai', 'bai/ttgh2-dam', 'bai/ttgh1-dam', 'bai/xuyen-thung', 'bai/pmh-san', 'bai/lien-ket-kingpost', 'calc/bo-sung', 'bai/coc-kingpost', 'bai/gia-cuong-dam', 'bai/chuyen-vi-tuong', 'bai/lien-ket-bctt', 'bai/module-ngoai', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'mac-dinh', 'tinh', 'xuat/thuyet-minh', 'xuat/bai-ttgh', 'xuat/bai-ttgh1', 'xuat/bai-lien-ket', 'xuat/bai-bo-sung', 'xuat/bai-kt-ck', 'xuat/bai-bottom-up', 'xuat/excel']) require('../js/' + f + '.js');
const { HAM, TV, KP } = globalThis;
const KQ_ETABS = require('../../kingpost/tests/mau-ket-qua-etabs.js');

function duAnTV() {
  const s = JSON.parse(JSON.stringify(TV.macDinh));
  s.soLieu.rows = TV.data.mauMd31.map((r) => ({ z: r[0], Nmin: r[1], Nmax: r[2], Qmin: r[3], Qmax: r[4], Mmin: r[5], Mmax: r[6] }));
  s.soLieu.nguonPlaxis = 'mẫu MD3-1';
  s.duAn.ten = 'MD3-1';
  return s;
}
function duAnKP() { const s = KP.macDinhUngDung(); KP.calc.nhanKetQuaEtabs(s, KQ_ETABS); s.duAn.ten = 'KP mẫu'; return JSON.parse(JSON.stringify(s)); }

test('Tường vây: tóm tắt khớp TV.calc.tinhTatCa của module', () => {
  const s = duAnTV();
  const goc = TV.calc.tinhTatCa(s, { rows: s.soLieu.rows, etabsN: s.soLieu.etabsN });
  const t = HAM.moduleNgoai.tomTatTV(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(t.loi, []);
  assert.equal(t.soDong, goc.tom.soDong);
  assert.equal(t.tom.uonNgoai.v, goc.tom.uonNgoai.v);
  assert.equal(t.tom.cat.v, goc.tom.cat.v);
  assert.equal(t.tom.dat, goc.tom.dat);
  assert.ok(t.tom.nutDai && t.tom.nutDai.v > 0);
  assert.ok(t.dong.length > 0 && t.dong.length <= 60);
});

test('Tường vây: chưa lấy → chưa đủ số liệu (không ĐẠT / KHÔNG ĐẠT); dự án không có nội lực → báo lỗi', () => {
  const b = HAM.bai['tuong-vay'];
  const kq0 = b.tinh(b.macDinh());
  assert.equal(b.trangThai({}, kq0), null);
  assert.deepEqual(b.tomTat({}, kq0), []);
  const t = HAM.moduleNgoai.tomTatTV(JSON.parse(JSON.stringify(TV.macDinh)));
  assert.match(t.loi.join(), /chưa có nội lực PLAXIS/);
  assert.equal(b.trangThai({}, b.tinh({ ketQua: t })), null);
});

test('Kingpost: tóm tắt khớp KP.calc.tinhUngDung của module', () => {
  const s = duAnKP();
  const goc = KP.calc.tinhUngDung(JSON.parse(JSON.stringify(s)));
  const t = HAM.moduleNgoai.tomTatKP(s);
  assert.deepEqual(t.loi, []);
  assert.equal(t.tongHop.length, goc.r.tongHop.length);
  assert.equal(t.soKhongDat, goc.r.soKhongDat);
  assert.equal(t.max.ktOd.v, goc.r.max.ktOd.giaTri);
  const b = HAM.bai.kingpost, kq = b.tinh({ ketQua: t });
  assert.equal(kq.kiemTra.length, 4);
  assert.equal(b.trangThai({}, kq), goc.r.soKhongDat === 0 && kq.kiemTra.every((x) => x.v < 1));
});

test('Luồng bottom-up: bước Tường vây, Kingpost là bài gộp; vào Tổng hợp, Word, Excel (sheet + dòng Tong hop)', async () => {
  const s = HAM.macDinhUngDung(); s.bienPhap = 'bottom-up';
  s.bai['tuong-vay'].ketQua = HAM.moduleNgoai.tomTatTV(duAnTV()); s.bai['tuong-vay'].nguon = 'thử';
  s.bai.kingpost.ketQua = HAM.moduleNgoai.tomTatKP(duAnKP()); s.bai.kingpost.nguon = 'thử';
  const k = HAM.tinhTatCa(s);
  const bTV = k.buoc.find((b) => b.id === 'tuong-vay'), bKP = k.buoc.find((b) => b.id === 'kingpost');
  assert.equal(bTV.bai, 'tuong-vay'); assert.equal(bKP.bai, 'kingpost');
  assert.equal(bTV.trangThai, HAM.bai['tuong-vay'].trangThai(s.bai['tuong-vay'], k.bai['tuong-vay']));
  assert.notEqual(bTV.trangThai, null); assert.notEqual(bKP.trangThai, null);
  const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
  const buf = await HAM.xuat.excel(s, k, EJ);
  const wb = new EJ.Workbook(); await wb.xlsx.load(buf);
  assert.ok(wb.getWorksheet('Tuong vay')); assert.ok(wb.getWorksheet('Kingpost'));
  const th = wb.getWorksheet('Tong hop'); let co = 0;
  th.eachRow((r) => { r.eachCell((c) => { if (c.value && c.value.formula && /'(Tuong vay|Kingpost)'!/.test(c.value.formula)) co++; }); });
  assert.ok(co >= 3 * 6, 'Tong hop phải trỏ tới sheet Tuong vay / Kingpost (' + co + ')');
  const ch = HAM.bai['tuong-vay'].chuongWord(s.bai['tuong-vay'], k.bai['tuong-vay'], { so: 3, dem: () => 'Bảng 3.1', hinh: {} });
  assert.ok(ch.length >= 4);
});
