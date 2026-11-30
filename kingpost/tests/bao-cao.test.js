// Thuyết minh Word kingpost (khuôn CC1 dùng chung nen-tang/js/word.js): file docx hợp lệ, đủ chương mục, số khớp kết quả tính.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');

globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
globalThis.MCT = globalThis.MCT || {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
require('../js/data/he-so-phi-e.js'); require('../js/data/thep.js'); require('../js/mac-dinh.js');
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../js/calc/${f}.js`));
require('../js/bao-cao/thuyet-minh.js');
const KP = globalThis.KP, CC1 = globalThis.CC1;

function docTrongZip(buf, ten) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let p = buf.readUInt32LE(eocd + 16);
  const n = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < n; i++) {
    const nen = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const lenTen = buf.readUInt16LE(p + 28), lenExtra = buf.readUInt16LE(p + 30), lenCmt = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    if (buf.slice(p + 46, p + 46 + lenTen).toString() === ten) {
      const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
      const data = buf.slice(start, start + csize);
      return (nen === 0 ? data : zlib.inflateRawSync(data)).toString('utf8');
    }
    p += 46 + lenTen + lenExtra + lenCmt;
  }
  return null;
}

test('Thuyết minh kingpost: docx hợp lệ, đủ chương mục, số khớp kết quả tính', async () => {
  CC1.word.datCauHinh({ tenPhanMem: 'Kingpost CC1', loaiBia: 'TÍNH TOÁN KIỂM TRA', tienToTen: '' });
  const s = KP.macDinhUngDung();
  Object.assign(s.duAn, { ten: 'Dự án A', goiThau: 'Gói 1' });
  KP.calc.nhanKetQuaEtabs(s, require('./mau-ket-qua-etabs.js'));
  const k = KP.calc.tinhUngDung(s);
  assert.deepEqual(k.loi, []);
  const buf = await globalThis.docx.Packer.toBuffer(KP.baoCao.taoThuyetMinh(s, k));
  assert.equal(buf.slice(0, 2).toString(), 'PK');
  const chu = docTrongZip(buf, 'word/document.xml').replace(/<[^>]+>/g, '');
  const f = CC1.word.f;
  [
    'TÍNH TOÁN KIỂM TRA', 'KINGPOST HỐ ĐÀO', 'CHƯƠNG I. TỔNG QUAN', 'TCVN 5575:2024', 'TCVN 10304:2025', 'Q345B', 'x.EDB',
    'CHƯƠNG II. KIỂM TRA KINGPOST', '1. Số liệu đầu vào', '2. Chiều dài tính toán', '3. Phương pháp kiểm tra', '4. Kết quả kiểm tra',
    '5. Kiểm tra chi tiết', '6. Kết luận', 'H350X350GC *', 'HK7', '(105)', '(108)', '(110)', '(115)', '(41)', 'Bảng 33',
    f(k.r.max.ktBen.giaTri, 3), f(k.r.max.ktOd.giaTri, 3), f(k.r.hinhHocTheoTD['H400x400x16x30'].giaiDoan[0].LttX, 2)
  ].forEach((t) => assert.ok(chu.includes(t), 'thiếu: ' + t));
  assert.ok(!chu.includes('D:\\'), 'không in đường dẫn thư mục của file ETABS');
  const header = docTrongZip(buf, 'word/header1.xml') || docTrongZip(buf, 'word/header2.xml');
  assert.match(header.replace(/<[^>]+>/g, ''), /Dự án A/);
  assert.equal(KP.baoCao.tenFile(s), 'Thuyet_minh_kingpost_Du_an_A.docx');
  s.duAn.ten = '';
  assert.equal(KP.baoCao.tenFile(s), 'Thuyet_minh_kingpost.docx');
});
