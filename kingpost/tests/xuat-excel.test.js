// Xuất Excel có công thức: đủ sheet, công thức sống (không phải giá trị), tên vùng tham chiếu đúng. (Đối chiếu số với phần mềm: xem docs – chạy bằng LibreOffice.)
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
globalThis.MCT = globalThis.MCT || {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
require('../js/data/he-so-phi-e.js'); require('../js/data/thep.js'); require('../js/mac-dinh.js');
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../js/calc/${f}.js`));
require('../js/xuat/excel.js');
const KP = globalThis.KP;

test('Xuất Excel: đủ sheet, công thức sống, tên vùng', async () => {
  let EJ; try { EJ = require('exceljs'); } catch (e) { EJ = null; }
  if (!EJ) { try { globalThis.window = globalThis; EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js'); } catch (e) { EJ = globalThis.ExcelJS; } }
  if (!EJ || !EJ.Workbook) return;   // máy không nạp được ExcelJS: bỏ qua
  const s = KP.macDinhUngDung();
  KP.calc.nhanKetQuaEtabs(s, require('./mau-ket-qua-etabs.js'));
  const k = KP.calc.tinhUngDung(s);
  const buf = await KP.xuat.excel(s, k, EJ);
  const wb = new EJ.Workbook(); await wb.xlsx.load(buf);
  assert.deepEqual(wb.worksheets.map((w) => w.name), ['Huong dan', 'Thong so', 'Dia chat', 'Giai doan', 'Tiet dien', 'Chieu dai', 'Gan tiet dien', 'Bang phi e', 'Kiem tra', 'Tong hop']);
  const kt = wb.getWorksheet('Kiem tra');
  assert.equal(kt.rowCount - 5, k.r.dong.length * 2, 'mỗi mặt cắt × 2 trường hợp lệch tâm');
  let congThuc = 0;
  kt.getRow(6).eachCell((c) => { if (c.value && c.value.formula) congThuc++; });
  assert.ok(congThuc > 60, 'hàng kiểm tra chủ yếu là công thức: ' + congThuc);
  assert.match(wb.getWorksheet('Tong hop').getCell('E10').value.formula, /MAXIFS/);
});
