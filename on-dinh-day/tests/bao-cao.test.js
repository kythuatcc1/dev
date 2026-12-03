// Thuyết minh Word ổn định đáy hố đào: docx hợp lệ, đủ chương mục, số khớp kết quả tính.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
require('../js/mac-dinh.js'); require('../js/calc/thuy-luc.js'); require('../js/calc/tinh-ung-dung.js'); require('../js/hinh.js'); require('../js/bao-cao/thuyet-minh.js');
const OD = globalThis.OD, CC1 = globalThis.CC1, REF = require('./excel-tham-chieu.json');

function docTrongZip(buf, ten) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let p = buf.readUInt32LE(eocd + 16); const n = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < n; i++) {
    const nen = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), lenTen = buf.readUInt16LE(p + 28), lenExtra = buf.readUInt16LE(p + 30), lenCmt = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    if (buf.slice(p + 46, p + 46 + lenTen).toString() === ten) {
      const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), data = buf.slice(start, start + csize);
      return (nen === 0 ? data : zlib.inflateRawSync(data)).toString('utf8');
    }
    p += 46 + lenTen + lenExtra + lenCmt;
  }
  return null;
}
const chu = (xml) => xml.replace(/<[^>]+>/g, '');

function trangThaiDayDu() {
  const s = OD.macDinhUngDung();
  Object.assign(s.duAn, { ten: 'Dự án A', goiThau: 'Gói 1' });
  const m2 = OD.matCatMoi('Mặt cắt 2');
  Object.assign(m2.hinhHoc, REF.bungNen.anh.h, { chanTuong: -45, bienKhongTham: -50 });
  m2.bat = { catSoi: false, bungNen: true, xoiNgam: false }; Object.assign(m2.bungNen, REF.bungNen.anh.b);
  const m3 = OD.matCatMoi('Mặt cắt 3');
  Object.assign(m3.hinhHoc, REF.xoiNgam.h, { bienKhongTham: -37 }); m3.bat = { catSoi: false, bungNen: false, xoiNgam: true };
  Object.assign(m3.xoiNgam, { gammaP: 9.95 });
  s.matCat.push(m2, m3);
  s.thuyetMinh.trinhTu = 'Thi công tường vây\nĐào đất tới cao độ thiết kế';
  s.thuyetMinh.nhanXet = 'Bổ sung giếng quan trắc áp lực nước lớp 5';
  return s;
}

test('Thuyết minh: docx hợp lệ, đủ mục, số khớp kết quả (đạt và không đạt)', async () => {
  CC1.word.datCauHinh({ tenPhanMem: 'Ổn định đáy hố đào CC1', loaiBia: 'TÍNH TOÁN', tienToTen: '' });
  const s = trangThaiDayDu(), k = OD.calc.tinhUngDung(s);
  assert.deepEqual(k.loi, []);
  const buf = await globalThis.docx.Packer.toBuffer(OD.baoCao.taoThuyetMinh(s, k));
  assert.equal(buf.slice(0, 2).toString(), 'PK');
  const t = chu(docTrongZip(buf, 'word/document.xml'));
  for (const muc of ['1. TỔNG QUAN', '2. THÔNG SỐ TÍNH TOÁN', '3. KIỂM TRA ỔN ĐỊNH ĐÁY HỐ ĐÀO', '4. KẾT LUẬN', 'Cát sôi – Eurocode 7', 'Terzaghi', 'Bùng nền', 'Xói ngầm tại chân tường',
    'Thi công tường vây', 'Bổ sung giếng quan trắc áp lực nước lớp 5', 'Dự án A'])
    assert.ok(t.includes(muc), 'thiếu: ' + muc);
  assert.ok(t.includes('1.135') || t.includes('1.1353'), 'F bùng nền 1.135');
  assert.ok(t.includes('KHÔNG ĐẠT') && t.includes('ĐẠT'));
  assert.ok(t.includes('không đảm bảo ổn định chống bùng nền'));
  assert.ok(t.includes('KHÔNG ĐẠT') && t.includes(`${k.soKhongDat}/${k.soKiemTra} kiểm tra KHÔNG ĐẠT`));
  const m1 = k.matCat[0];
  assert.ok(t.includes(m1.terzaghi.fs.toFixed(2)), 'Terzaghi trong Word');
  assert.ok(t.includes(m1.catSoiEC7.fs.toFixed(2)), 'EC7 trong Word');
  assert.ok(t.includes('0.1440'), 'lưu lượng 0.144 m3/h');
});

test('Thuyết minh: mặt cắt thiếu số liệu vẫn xuất được, ghi rõ chưa tính được', async () => {
  const s = OD.macDinhUngDung(); s.matCat[0].hinhHoc.mnnTrong = '';
  const k = OD.calc.tinhUngDung(s);
  const t = chu(docTrongZip(await globalThis.docx.Packer.toBuffer(OD.baoCao.taoThuyetMinh(s, k)), 'word/document.xml'));
  assert.ok(t.includes('Chưa tính được') && t.includes('chưa đủ số liệu để kết luận'));
});

test('Hình mặt cắt SVG: có tường, MNN, biên không thấm; chưa đủ số liệu thì có thông báo', () => {
  const s = trangThaiDayDu();
  const svg = OD.hinh.matCat(s.matCat[0]);
  assert.ok(svg.startsWith('<svg') && svg.includes('MNN') && svg.includes('Biên không thấm') && svg.includes('Δh = 5,3 m'));
  assert.ok(OD.hinh.matCat(s.matCat[1]).includes('Đáy lớp cách nước'));
  s.matCat[0].hinhHoc.chanTuong = '';
  assert.ok(OD.hinh.matCat(s.matCat[0]).includes('chưa đủ số liệu'));
});
