// Xuất sheet "KT dam" / "KT san" ra file để LibreOffice tính lại và so với kết quả JS: node tools/thu-excel-kt-ck.js <thư mục ra>
globalThis.HAM = {}; globalThis.CC1 = {};
for (const f of ['calc/vat-lieu', 'calc/ttgh1', 'calc/ttgh2', 'calc/bo-sung', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'xuat/bai-kt-ck']) require('../js/' + f + '.js');
const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js'), fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2] || '.', wb = new EJ.Workbook(), mong = {};
  const d = HAM.bai['kt-dam'].macDinh();
  d.dong.push(Object.assign({}, d.dong[0], { viTri: 'goiP' }));
  d.dong[0].Q = 150; d.dong[0].dai = '2d8a150'; d.dong.push({ ten: 'D2', viTri: 'nhip', b: 300, h: 600, a0: 45, a0p: 40, keo: '3d22+2d18', nen: '2d16', M: 260, Q: 210, dai: '2d10a200', Mtc: 180, Mdh: 120 });
  d.nhip = [{ ten: 'CB01', L: 6, n: '', fEtabs: '' }, { ten: 'D2', L: 7.2, n: 250, fEtabs: 12 }];
  const s = HAM.bai['kt-san'].macDinh(); s.dong.push({ ten: 'Dải X', viTri: 'goiT', b: 1000, h: 200, a0: 30, keo: 'd12a150', nen: 'd10a200', M: -60, Mtc: -45, Mdh: -30 }, { ten: 'Dải X', viTri: 'nhip', b: 1000, h: 200, a0: 30, keo: 'd10a150', M: 25, Mtc: 20, Mdh: 14 });
  s.psi176 = false; s.nhip.push({ ten: 'Dải X', L: 6.6, n: '', fEtabs: '' });
  for (const [id, st] of [['kt-dam', d], ['kt-san', s]]) {
    const kq = HAM.calc.ktCk.tinh(st); if (kq.loi.length) throw new Error(kq.loi.join('; '));
    HAM.bai[id].excel(wb, EJ, st, kq);
    mong[id] = { ds: kq.ds.map((x) => ({ ten: x.ten, Mu: x.uon ? x.uon.Mu : null, Qu: x.cat ? x.cat.Qu : null, aDai: x.nut ? x.nut.aDai : null, aNgan: x.nut ? x.nut.aNgan : null, r: x.cong ? x.cong.r : null })),
      nhip: kq.nhip.map((p) => ({ ten: p.ten, f: p.f, he: p.heSoSd })) };
  }
  fs.writeFileSync(path.join(out, 'kt-ck.xlsx'), Buffer.from(await wb.xlsx.writeBuffer()));
  fs.writeFileSync(path.join(out, 'kt-ck.json'), JSON.stringify(mong, null, 1));
})();
