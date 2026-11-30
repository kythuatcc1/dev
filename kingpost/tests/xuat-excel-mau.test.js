// Xuất Excel theo file mẫu .xlsm: chỉ chạy khi file mẫu có trong máy (kingpost/mau-excel/*.xlsm, không nằm trong Git).
// Kiểm tra: bảng kiểm tra dựng sẵn theo từng giai đoạn đào, dòng trống được ẩn, thông tin dự án cũ bị gỡ.
// (Đối chiếu số với phần mềm bằng LibreOffice: xem bai-hoc.md – khớp đến 1e-15.)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
globalThis.MCT = globalThis.MCT || {};
['data/bang-tra', 'data/mau-dia-chat', 'calc/dia-chat'].forEach((f) => require(`../../mong-cau-thap/js/${f}.js`));
require('../js/data/he-so-phi-e.js'); require('../js/data/thep.js'); require('../js/mac-dinh.js');
['on-dinh', 'tiet-dien', 'vat-lieu', 'kiem-tra', 'chieu-dai', 'tinh-tat-ca', 'etabs-nhap', 'dung-trang-thai', 'tinh-ung-dung'].forEach((f) => require(`../js/calc/${f}.js`));
require('../js/xuat/excel-mau.js');
const KP = globalThis.KP;

test('Excel theo file mẫu: dựng sẵn các giai đoạn, ẩn dòng trống', async () => {
  const dir = path.join(__dirname, '..', 'mau-excel');
  const f = fs.existsSync(dir) && fs.readdirSync(dir).find((x) => /\.xlsm$/i.test(x));
  let JSZip; try { JSZip = require('jszip'); } catch (e) { try { globalThis.window = globalThis; JSZip = require('../../nen-tang/vendor/jszip-3.10.1.min.js'); } catch (e2) { JSZip = null; } }
  if (!f || !JSZip) return;
  const s = KP.macDinhUngDung(); s.duAn.ten = 'DA-THU';
  KP.calc.nhanKetQuaEtabs(s, require('./mau-ket-qua-etabs.js'));
  s.tinhToan.lechTam = 'M2';
  const k = KP.calc.tinhUngDung(s);
  const out = await KP.xuat.excelMau(s, k, fs.readFileSync(path.join(dir, f)), JSZip);
  const z = await JSZip.loadAsync(out);
  const kt = await z.file('xl/worksheets/sheet1.xml').async('string');
  const nGd = k.r.hinhHoc.giaiDoan.length;
  assert.equal((kt.match(/MAX bền =|<t xml:space="preserve">MAX bền =/g) || []).length >= 1, true);
  for (let g = 1; g <= nGd; g++) assert.ok(kt.includes('>GĐ' + g + '<'), 'thiếu khối giai đoạn ' + g);
  assert.ok(/<row r="3[0-9]"[^>]* hidden="1"/.test(kt), 'dòng tiết diện trống phải ẩn');
  const ss = await z.file('xl/sharedStrings.xml').async('string');
  assert.ok(!/PHÚ MỸ HƯNG|Phú Mỹ Hưng/.test(ss), 'phải gỡ thông tin dự án của file mẫu');
  assert.ok(z.file('xl/vbaProject.bin'), 'giữ macro');
});
