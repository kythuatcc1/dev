// Kiểm tra lại toàn bộ Excel tính thủ công của CC1 Hầm: với mỗi biện pháp (số liệu mẫu mặc định), xuất workbook đầy đủ,
// cho LibreOffice tính lại rồi so: (1) không ô lỗi công thức, (2) sheet bài có công thức sống, (3) bảng "Tong hop" (công thức tham chiếu
// các sheet bài) khớp giá trị và kết luận của phần mềm. In bảng tóm tắt; thoát mã 1 nếu có lệch.
//   node ham/tools/kiem-tra-excel-toan-bo.js [thư mục ra]       (cần soffice)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const ra = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'ham-excel-'));
fs.mkdirSync(ra, { recursive: true });
globalThis.window = globalThis;
globalThis.docx = require('../../nen-tang/vendor/docx-9.15.3.umd.js');
require('../../nen-tang/js/word.js');
for (const f of ['mac-dinh', 'calc/thuy-luc', 'calc/tinh-ung-dung', 'hinh', 'giao-dien', 'bao-cao/thuyet-minh', 'xuat/excel']) { try { require('../../on-dinh-day/js/' + f + '.js'); } catch (e) { if (f !== 'giao-dien') throw e; } }
globalThis.CC1.etabs = { coChuongTrinh: () => false };
for (const f of ['data/he-so-phi-e', 'data/thep', 'calc/tiet-dien', 'calc/on-dinh', 'calc/kiem-tra']) require('../../kingpost/js/' + f + '.js');
for (const f of ['data/bctt-md31', 'bien-phap', 'bai/on-dinh-day', 'calc/vat-lieu', 'calc/san-chong', 'calc/ttgh2', 'calc/ttgh1', 'calc/lien-ket', 'calc/nhap-mo-hinh', 'cau-noi', 'etabs-tu-dong', 'bai/ea-san', 'bai/plaxis-tuong', 'bai/to-hop-tai', 'bai/ttgh2-dam', 'bai/ttgh1-dam', 'bai/xuyen-thung', 'bai/pmh-san', 'bai/lien-ket-kingpost', 'calc/bo-sung', 'bai/coc-kingpost', 'bai/gia-cuong-dam', 'bai/chuyen-vi-tuong', 'bai/lien-ket-bctt', 'bai/module-ngoai', 'calc/kiem-tra-ck', 'bai/kiem-tra-ck', 'calc/bottom-up', 'bai/bottom-up', 'mac-dinh', 'tinh', 'xuat/thuyet-minh', 'xuat/bai-ttgh', 'xuat/bai-ttgh1', 'xuat/bai-lien-ket', 'xuat/bai-bo-sung', 'xuat/bai-kt-ck', 'xuat/bai-bottom-up', 'xuat/excel']) require('../js/' + f + '.js');
const HAM = globalThis.HAM, MD31 = require('./chay-toan-bo-md31.js'), EJ = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');

const giaTri = (c) => { const v = c.value; if (v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v)) return v.result === undefined ? 0 : v.result; return v; };
const laCongThuc = (c) => { const v = c.value; return !!(v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v)); };
const laLoi = (c) => { const v = c.value; return !!(v && typeof v === 'object' && v.result && typeof v.result === 'object' && v.result.error) || (v && typeof v === 'object' && v.error); };

(async () => {
  let tongLech = 0;
  for (const id of Object.keys(HAM.bienPhap)) {
    const bp = HAM.bienPhap[id], s = id === 'semi-top-down' ? MD31.trangThaiMd31() : HAM.macDinhUngDung(); s.bienPhap = id; if (id !== 'semi-top-down') s.chung = HAM.chungMau();
    const k = HAM.tinhTatCa(s), f = path.join(ra, 'Ham-' + id + '.xlsx');
    fs.writeFileSync(f, Buffer.from(await HAM.xuat.excel(s, k, EJ)));
    const tl = path.join(ra, 'tinh-lai'); fs.mkdirSync(tl, { recursive: true });
    execFileSync('soffice', ['--headless', '--calc', '--convert-to', 'xlsx', '--outdir', tl, f], { stdio: 'ignore' });
    const wb = new EJ.Workbook(); await wb.xlsx.load(fs.readFileSync(path.join(tl, path.basename(f))));
    const sheet = [];
    wb.eachSheet((ws) => { let ct = 0, loi = 0, dsLoi = []; ws.eachRow((r) => r.eachCell((c) => { if (laCongThuc(c)) ct++; if (laLoi(c)) { loi++; if (dsLoi.length < 3) dsLoi.push(c.address); } })); sheet.push({ ten: ws.name, ct, loi, dsLoi }); });
    // giá trị phần mềm theo tên kiểm tra
    const js = [];
    bp.buoc.filter((b) => b.bai && HAM.bai[b.bai]).forEach((b) => { const kq = k.bai[b.bai]; if (kq && !(kq.loi || []).length) (HAM.bai[b.bai].tomTat(s.bai[b.bai], kq) || []).forEach((x) => js.push(x)); });
    const th = wb.getWorksheet('Tong hop'); let dau = 0;
    th.eachRow((r, i) => { if (!dau && r.getCell(3).value === 'Kiểm tra' && r.getCell(1).value === 'Mặt cắt') dau = i; });
    const lech = [], dung = new Set(); let soSo = 0;
    if (dau) for (let i = dau + 1; ; i++) {
      const r = th.getRow(i), ten = r.getCell(3).value; if (!ten) break;
      const fs0 = giaTri(r.getCell(4)), kl = giaTri(r.getCell(6));
      let j = js.findIndex((x, n) => !dung.has(n) && x.ten === ten);
      if (j < 0) j = js.findIndex((x, n) => !dung.has(n) && x.ten.indexOf(ten + ' (') === 0);
      if (j < 0) { lech.push('không có trong phần mềm: ' + ten); continue; }
      dung.add(j); soSo++;
      const x = js[j];
      if (typeof x.fs === 'number' && isFinite(x.fs) && Math.abs(fs0 - x.fs) > 1e-6 * Math.max(1, Math.abs(x.fs)) + 1e-9) lech.push(ten + ': Excel ' + fs0 + ' ≠ ' + x.fs);
      if ((kl === 'ĐẠT') !== !!x.dat) lech.push(ten + ': kết luận Excel ' + kl + ' ≠ ' + (x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'));
    }
    const thieu = js.filter((x, n) => !dung.has(n)).map((x) => x.ten);
    const loiO = sheet.filter((x) => x.loi), khongCT = sheet.filter((x) => !x.ct && !/^(Buoc ngoai|Hinh)/.test(x.ten));
    const buocChua = k.buoc.filter((b) => b.trangThai == null && b.id !== 'tong-hop').map((b) => b.so + '.' + b.id);
    console.log('\n=== ' + id + ' (' + bp.ten + '): ' + wb.worksheets.length + ' sheet, ' + soSo + '/' + js.length + ' kiểm tra trong Tong hop đối chiếu');
    console.log('  ô lỗi công thức: ' + (loiO.length ? loiO.map((x) => x.ten + ' ' + x.loi + ' (' + x.dsLoi.join(',') + ')').join('; ') : 0));
    console.log('  sheet không có công thức: ' + (khongCT.map((x) => x.ten).join(', ') || 'không'));
    console.log('  lệch Excel ↔ phần mềm: ' + (lech.length ? '\n    ' + lech.join('\n    ') : 0));
    if (thieu.length) console.log('  kiểm tra phần mềm KHÔNG có dòng trong Tong hop: ' + thieu.join(' | '));
    if (buocChua.length) console.log('  bước chưa xong (thiếu số liệu / ngoài phần mềm): ' + buocChua.join(', '));
    tongLech += lech.length + loiO.length + thieu.length;
  }
  console.log('\nFile: ' + ra + (tongLech ? '\nCÓ ' + tongLech + ' điểm cần xem' : '\nKhớp toàn bộ.'));
  process.exitCode = tongLech ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
