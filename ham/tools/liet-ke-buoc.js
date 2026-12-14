// Liệt kê các bước theo biện pháp: bài, có Excel (sheet tính thủ công) và có nút lấy ETABS hay không.
//   node ham/tools/liet-ke-buoc.js
'use strict';
globalThis.window = globalThis;
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
for (const f of ['mac-dinh', 'calc/thuy-luc', 'calc/tinh-ung-dung', 'hinh', 'giao-dien', 'bao-cao/thuyet-minh', 'xuat/excel']) { try { require('../../on-dinh-day/js/' + f + '.js'); } catch (e) { if (f !== 'giao-dien') throw e; } }
globalThis.CC1.etabs = { coChuongTrinh: () => false };
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['data/bctt-md31', 'bien-phap', 'bai/on-dinh-day', 'calc/vat-lieu', 'calc/san-chong', 'calc/ttgh2', 'calc/ttgh1', 'calc/lien-ket', 'calc/nhap-mo-hinh', 'cau-noi', 'bai/ea-san', 'bai/plaxis-tuong', 'bai/to-hop-tai', 'bai/ttgh2-dam', 'bai/ttgh1-dam', 'bai/xuyen-thung', 'bai/pmh-san', 'bai/lien-ket-kingpost', 'calc/bo-sung', 'bai/coc-kingpost', 'bai/gia-cuong-dam', 'bai/chuyen-vi-tuong', 'bai/lien-ket-bctt', 'bai/module-ngoai', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'mac-dinh', 'tinh', 'xuat/thuyet-minh', 'xuat/bai-ttgh', 'xuat/bai-ttgh1', 'xuat/bai-lien-ket', 'xuat/bai-bo-sung', 'xuat/bai-kt-ck', 'xuat/bai-bottom-up', 'xuat/excel']) require('../js/' + f + '.js');
const HAM = globalThis.HAM;
module.exports = HAM;
if (require.main === module) {
  const bp = HAM.bienPhap || HAM.BIEN_PHAP;
  console.log(Object.keys(HAM).join(' '));
}
