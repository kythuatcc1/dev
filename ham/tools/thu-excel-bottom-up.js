// Xuất các sheet bottom-up / semi top-down (hệ chống, liên kết, đầu cọc, nền coppha) ra file để LibreOffice tính lại và so với JS: node tools/thu-excel-bottom-up.js <thư mục ra>
globalThis.window = globalThis; globalThis.HAM = {}; globalThis.CC1 = {};
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['bien-phap', 'calc/vat-lieu', 'calc/ttgh1', 'calc/ttgh2', 'calc/bo-sung', 'calc/bottom-up', 'bai/bottom-up', 'xuat/bai-ttgh', 'xuat/bai-bottom-up']) require('../js/' + f + '.js');
const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js'), fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2] || '.', wb = new EJ.Workbook(), kqAll = {};
  for (const id of ['cu-larsen', 'coc-vay', 'he-chong-thep', 'lien-ket-chong', 'he-chong-semi', 'lien-ket-semi', 'san-thao-tac', 'dau-coc', 'nen-coppha']) {
    const st = JSON.parse(JSON.stringify(HAM.bai[id].macDinh()));
    if (id === 'nen-coppha') st.lop = [{ ten: 'Sét dẻo mềm', day: 2, g: 18.5, E: 4500 }, { ten: 'Cát pha', day: 4, g: 19, E: 9000 }];
    const kq = HAM.bai[id].tinh(st); HAM.bai[id].excel(wb, EJ, st, kq); kqAll[id] = kq;
  }
  fs.writeFileSync(path.join(out, 'bu.xlsx'), Buffer.from(await wb.xlsx.writeBuffer()));
  fs.writeFileSync(path.join(out, 'bu.json'), JSON.stringify(kqAll, (k, v) => /duong/.test(k) ? undefined : v));
})().catch((e) => { console.error(e); process.exit(1); });
