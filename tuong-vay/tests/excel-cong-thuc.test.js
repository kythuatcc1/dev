// Excel tường vây: bảng tính thủ công công thức sống + biểu đồ Excel thật (so số bằng LibreOffice: tools/thu-excel-cong-thuc.js).
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
globalThis.ExcelJS = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
globalThis.JSZip = require('../../nen-tang/vendor/jszip-3.10.1.min.js');
globalThis.CC1 = globalThis.CC1 || {}; globalThis.CC1.word = globalThis.CC1.word || { tenFileAn: (s) => s };
require('../../nen-tang/js/excel-bieu-do.js');
['data/vat-lieu', 'data/mau-md3-1', 'mac-dinh', 'calc/vat-lieu', 'calc/thep', 'calc/nut', 'calc/tinh-tat-ca', 'xuat/excel-cong-thuc', 'xuat/excel'].forEach((f) => require('../js/' + f + '.js'));
const TV = globalThis.TV;

test('Excel có sheet công thức nối PLAXIS và 4 biểu đồ Excel', async () => {
  const s = JSON.parse(JSON.stringify(TV.macDinh));
  s.soLieu.rows = TV.data.mauMd31.map((r) => ({ z: r[0], Nmin: r[1], Nmax: r[2], Qmin: r[3], Qmax: r[4], Mmin: r[5], Mmax: r[6] }));
  const kq = TV.calc.tinhTatCa(s, { rows: s.soLieu.rows });
  const buf = await TV.xuat.excel(s, kq, []);
  const z = await globalThis.JSZip.loadAsync(buf);
  const wbXml = await z.file('xl/workbook.xml').async('string');
  ['Thong so', 'PLAXIS', 'Kha nang', 'Kiem tra', 'Nut ngoai', 'Nut trong', 'Bieu do', 'KQ phan mem'].forEach((t) => assert.ok(wbXml.includes('name="' + t + '"'), t));
  assert.ok(wbXml.includes('name="tv_RbtSer"'));
  const charts = Object.keys(z.files).filter((n) => /^xl\/charts\/chart\d+\.xml$/.test(n));
  assert.equal(charts.length, 4);
  const c1 = await z.file(charts[0]).async('string');
  assert.match(c1, /'Nut ngoai'!\$AS\$4:\$AS\$83/);
  const ct = await z.file('[Content_Types].xml').async('string');
  assert.match(ct, /drawingml\.chart\+xml/);
  // không có PLAXIS → xuất bảng giá trị như cũ, không lỗi
  const s2 = JSON.parse(JSON.stringify(TV.macDinh));
  const b2 = await TV.xuat.excel(s2, TV.calc.tinhTatCa(s2, { rows: [] }), []);
  assert.ok(b2.byteLength > 1000);
});
