// CC1 Hầm: luồng bước, thuyết minh Word và Excel chung.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
globalThis.window = globalThis;
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
for (const f of ['mac-dinh', 'calc/thuy-luc', 'calc/tinh-ung-dung', 'hinh', 'giao-dien', 'bao-cao/thuyet-minh', 'xuat/excel']) {
  try { require('../../on-dinh-day/js/' + f + '.js'); } catch (e) { if (f !== 'giao-dien') throw e; }
}
for (const f of ['bien-phap', 'bai/on-dinh-day', 'mac-dinh', 'tinh', 'xuat/thuyet-minh', 'xuat/excel']) require('../js/' + f + '.js');
const HAM = globalThis.HAM;

function trangThai() { const s = HAM.macDinhUngDung(); s.bienPhap = 'bottom-up'; s.chung = HAM.chungMau(); return s; }
function docXml(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let p = buf.readUInt32LE(eocd + 16); const n = buf.readUInt16LE(eocd + 10);
  for (let i = 0; i < n; i++) {
    const nen = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), lt = buf.readUInt16LE(p + 28), le = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    if (buf.slice(p + 46, p + 46 + lt).toString() === 'word/document.xml') {
      const st = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), d = buf.slice(st, st + cs);
      return (nen === 0 ? d : zlib.inflateRawSync(d)).toString('utf8').replace(/<[^>]+>/g, '');
    }
    p += 46 + lt + le + lc;
  }
}

test('danh mục: 3 biện pháp, bottom-up đủ 7 bước, bước cuối là tổng hợp', () => {
  assert.deepEqual(HAM.thuTuBienPhap, ['bottom-up', 'semi-top-down', 'top-down']);
  const b = HAM.bienPhap['bottom-up'].buoc;
  assert.equal(b.length, 7); assert.equal(b[b.length - 1].id, 'tong-hop');
  assert.ok(b.every((x) => x.id === 'tong-hop' || x.huongDan));
});

test('tính tất cả: chưa nhập số liệu chung thì chưa xong; có số liệu mẫu thì bước dữ liệu và ổn định đáy xong', () => {
  let k = HAM.tinhTatCa(Object.assign(HAM.macDinhUngDung(), { bienPhap: 'bottom-up' }));
  assert.notEqual(k.buoc[0].trangThai, true);
  const s = trangThai(); k = HAM.tinhTatCa(s);
  const t = (id) => k.buoc.find((b) => b.id === id).trangThai;
  assert.equal(t('du-lieu'), true); assert.equal(t('on-dinh-day'), true);
  assert.equal(k.hoanTat, false); assert.ok(k.thieu.length >= 3);
});

test('đánh dấu các bước ngoài xong thì hoàn tất', () => {
  const s = trangThai();
  for (const b of HAM.bienPhap['bottom-up'].buoc) if (!b.bai && b.id !== 'du-lieu' && b.id !== 'tong-hop') s.buocNgoai[b.id] = { xong: true, ketQua: 'Đạt' };
  const k = HAM.tinhTatCa(s); assert.equal(k.hoanTat, true, JSON.stringify(k.thieu));
});

test('thuyết minh Word: bản nháp có cảnh báo, bản đủ thì không', async () => {
  const s = trangThai();
  let buf = Buffer.from(await globalThis.docx.Packer.toBuffer(HAM.xuat.thuyetMinh(s, HAM.tinhTatCa(s), { hinh: {} })));
  let t = docXml(buf);
  assert.match(t, /BẢN NHÁP/); assert.match(t, /Cát sôi/); assert.match(t, /Chưa thực hiện kiểm tra bước này/);
  for (const b of HAM.bienPhap['bottom-up'].buoc) if (!b.bai && b.id !== 'du-lieu' && b.id !== 'tong-hop') s.buocNgoai[b.id] = { xong: true, ketQua: 'Kết quả riêng XYZ' };
  buf = Buffer.from(await globalThis.docx.Packer.toBuffer(HAM.xuat.thuyetMinh(s, HAM.tinhTatCa(s), { hinh: {} })));
  t = docXml(buf); assert.doesNotMatch(t, /BẢN NHÁP/); assert.match(t, /Kết quả riêng XYZ/);
});

test('Excel chung: có sheet tổng hợp, dữ liệu chung, bài; công thức sống', async () => {
  const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
  const s = trangThai(), k = HAM.tinhTatCa(s);
  const buf = await HAM.xuat.excel(s, k, EJ);
  const wb = new EJ.Workbook(); await wb.xlsx.load(buf);
  const ten = wb.worksheets.map((w) => w.name);
  for (const x of ['Tong hop', 'Du lieu chung', 'Day ho 1', 'Buoc ngoai']) assert.ok(ten.includes(x), ten.join());
  let ct = 0; wb.getWorksheet('Day ho 1').eachRow((r) => r.eachCell((c) => { if (c.value && c.value.formula) ct++; }));
  assert.ok(ct >= 20, 'số công thức ' + ct);
});

test('semi top-down: đủ 9 bước theo trình tự ETABS → PLAXIS → ETABS → TTGH, đều có hướng dẫn, trộn bài ổn định đáy', () => {
  const b = HAM.bienPhap['semi-top-down'].buoc.map((x) => x.id);
  assert.deepEqual(b, ['du-lieu', 'etabs-do-cung', 'plaxis', 'tuong-vay', 'on-dinh-day', 'etabs-ket-cau', 'ttgh', 'kingpost', 'tong-hop']);
  assert.ok(HAM.bienPhap['semi-top-down'].buoc.every((x) => x.huongDan));
  const s = trangThai(); s.bienPhap = 'semi-top-down';
  const k = HAM.tinhTatCa(s);
  assert.equal(k.buoc.length, 9); assert.equal(k.buoc.find((x) => x.id === 'on-dinh-day').trangThai, true);
});
