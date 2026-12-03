// Kiểm chứng Excel xuất ra: dựng workbook từ trạng thái thử, cho LibreOffice TÍNH LẠI mọi công thức, đọc giá trị rồi so với lõi JS.
//   node on-dinh-day/tools/kiem-excel.js [thư-mục-ra]      (cần soffice + python3 openpyxl)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
globalThis.window = globalThis;
const EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
require('../js/mac-dinh.js'); require('../js/calc/thuy-luc.js'); require('../js/calc/tinh-ung-dung.js'); require('../js/xuat/excel.js');
const OD = globalThis.OD, REF = require('../tests/excel-tham-chieu.json');
const ra = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'od-xlsx-'));
fs.mkdirSync(ra, { recursive: true });

function trangThai() {
  const s = OD.macDinhUngDung();
  const m1 = s.matCat[0]; m1.bat = { catSoi: true, bungNen: false, xoiNgam: false };
  const m2 = OD.matCatMoi('Mặt cắt 2'); Object.assign(m2.hinhHoc, REF.bungNen.anh.h, { chanTuong: -45, bienKhongTham: -50 });
  m2.bat = { catSoi: false, bungNen: true, xoiNgam: false }; Object.assign(m2.bungNen, REF.bungNen.anh.b);
  const m3 = OD.matCatMoi('Mặt cắt 3'); Object.assign(m3.hinhHoc, REF.xoiNgam.h, { bienKhongTham: -37 });
  m3.bat = { catSoi: false, bungNen: false, xoiNgam: true }; Object.assign(m3.xoiNgam, { gammaP: 9.95 });
  const m4 = OD.matCatMoi('Mặt cắt 4 (L=18)'); Object.assign(m4.hinhHoc, REF.catSoi.L18.h); Object.assign(m4.dat, REF.catSoi.L18.dat);
  s.matCat.push(m2, m3, m4);
  s.cheDo = 'hieu-chinh';
  return s;
}

(async () => {
  const s = trangThai(), k = OD.calc.tinhUngDung(s);
  const buf = await OD.xuat.excel(s, k, EJ), f = path.join(ra, 'tinh.xlsx');
  fs.writeFileSync(f, buf);
  cp.execFileSync('soffice', ['--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', path.join(ra, 'tinh-lai'), f], { stdio: 'ignore' });
  // đọc giá trị đã tính lại
  const py = `
import openpyxl, json, sys
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
ws = wb['Tong hop']
out = []
r = 4
while ws.cell(r, 3).value and ws.cell(r, 3).value != 'Số kiểm tra KHÔNG ĐẠT':
    out.append([ws.cell(r, c).value for c in range(1, 7)]); r += 1
print(json.dumps({'rows': out, 'khongDat': ws.cell(r + 0, 6).value or ws.cell(r + 1, 6).value}, ensure_ascii=False))
`;
  const txt = cp.execFileSync('python3', ['-I', '-c', py, path.join(ra, 'tinh-lai', 'tinh.xlsx')]).toString();
  const x = JSON.parse(txt);
  const jsRows = [];
  k.matCat.forEach((m) => m.bang.forEach((b) => jsRows.push([m.mc.ten, b.ma, b.ten, b.fs, b.fsYc, b.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'])));
  let loi = 0;
  if (x.rows.length !== jsRows.length) { console.error('Số dòng khác nhau', x.rows.length, jsRows.length); process.exit(1); }
  x.rows.forEach((row, i) => {
    const j = jsRows[i], saiSo = Math.max(Math.abs(row[3] - j[3]) / Math.max(1, Math.abs(j[3])), Math.abs(row[4] - j[4]));
    const ok = saiSo < 1e-9 && row[5] === j[5] && row[0] === j[0] && row[1] === j[1];
    if (!ok) { loi++; console.error('LỆCH', j[0], j[1], 'excel=', row[3], row[5], 'js=', j[3], j[5]); }
  });
  if (loi) process.exit(1);
  console.log(`Excel: ${x.rows.length}/${x.rows.length} kiểm tra khớp lõi JS sau khi LibreOffice tính lại (sai số < 1e-9). File: ${f}`);
})().catch((e) => { console.error(e); process.exit(1); });
