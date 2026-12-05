// Thử bảng tính thủ công tường vây: xuất Excel (công thức + biểu đồ) với số liệu mẫu MD3-1, cho LibreOffice tính lại rồi so từng ô với phần mềm.
//   node tuong-vay/tools/thu-excel-cong-thuc.js [thư mục ra]     (cần soffice; chạy cả chế độ 'tcvn' và 'excel')
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
const { execFileSync } = require('child_process');
globalThis.window = globalThis;
globalThis.ExcelJS = require('../../nen-tang/vendor/exceljs-4.4.0.min.js');
globalThis.JSZip = require('../../nen-tang/vendor/jszip-3.10.1.min.js');
globalThis.CC1 = { word: { tenFileAn: (s) => s } };
require('../../nen-tang/js/excel-bieu-do.js');
['data/vat-lieu', 'data/mau-md3-1', 'mac-dinh', 'calc/nhap-so-lieu', 'calc/vat-lieu', 'calc/thep', 'calc/nut', 'calc/tinh-tat-ca', 'xuat/excel-cong-thuc', 'xuat/excel'].forEach((f) => require('../js/' + f + '.js'));
const TV = globalThis.TV;
const ra = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'tv-excel-')));
fs.mkdirSync(ra, { recursive: true });

function trangThai(cheDo, sua) {
  const s = JSON.parse(JSON.stringify(TV.macDinh));
  s.cheDo = cheDo; s.duAn.ten = 'MD3-1 (mẫu)';
  s.soLieu.rows = TV.data.mauMd31.map((r) => ({ z: r[0], Nmin: r[1], Nmax: r[2], Qmin: r[3], Qmax: r[4], Mmin: r[5], Mmax: r[6] }));
  s.soLieu.nguonPlaxis = 'số liệu mẫu MD3-1 (Excel)';
  if (sua) sua(s);
  return s;
}
const gan = (a, e, msg) => assert.ok(Math.abs((a || 0) - (e || 0)) <= 1e-6 * Math.max(1, Math.abs(e || 0)), msg + ': Excel ' + a + ' ≠ phần mềm ' + e);

(async () => {
  const truongHop = [['tcvn', null], ['excel', null], ['tcvn-don-gian', (s) => { s.tinh.phuongPhapCat = 'don-gian'; s.tinh.mDaiHan = 0.6; s.tinh.daoDauM = true; }],
    // kết quả cầu nối PLAXIS 2 giai đoạn (nút theo thứ tự PLAXIS, chưa sắp) → sheet "PLAXIS giai doan", bao bằng công thức
    ['tcvn-cau-noi-plaxis', (s) => {
      const m = TV.data.mauMd31, cot = (k) => m.map((r) => r[k]);
      const kqP = { tam: [{ ten: 'Plate_1', x: m.map(() => 0), y: cot(0) }], giaiDoan: [{ ma: 'Phase_0', ten: 'Ban đầu' }, { ma: 'Phase_1', ten: 'Đào 1' }, { ma: 'Phase_2', ten: 'Đào 2' }],
        luc: [{ tam: 0, gd: 1, N: cot(1), Q: cot(3), M: cot(5) }, { tam: 0, gd: 2, N: cot(2), Q: cot(4), M: cot(6), Mmn: cot(6).map((v) => v * 0.9), Mmx: cot(6).map((v) => v * 0.95) }] };
      s.plaxis.ketQua = kqP; s.plaxis.chon = ['Phase_1', 'Phase_2']; s.plaxis.tam = 0;
      s.soLieu.rows = TV.calc.baoPlaxis(kqP, s.plaxis.chon, 0); s.soLieu.nguonPlaxis = 'PLAXIS – tấm Plate_1 – 2 giai đoạn';
    }]];
  for (const [ten, sua] of truongHop) {
    const s = trangThai(ten.startsWith('excel') ? 'excel' : 'tcvn', sua), kq = TV.calc.tinhTatCa(s, { rows: s.soLieu.rows, etabsN: [] });
    assert.deepStrictEqual(kq.loi, []);
    const buf = await TV.xuat.excel(s, kq, []);
    const f = path.join(ra, 'TV-' + ten + '.xlsx'); fs.writeFileSync(f, Buffer.from(buf));
    const tl = path.join(ra, 'tinh-lai'); fs.mkdirSync(tl, { recursive: true });
    execFileSync('soffice', ['--headless', '--calc', '--convert-to', 'xlsx', '--outdir', tl, f], { stdio: 'ignore' });
    const wb = new globalThis.ExcelJS.Workbook(); await wb.xlsx.load(fs.readFileSync(path.join(tl, path.basename(f))));
    const v = (sh, ref) => { const c = wb.getWorksheet(sh).getCell(ref).value; return c && typeof c === 'object' && 'result' in c ? c.result : c; };
    // vị trí cột theo tên ở hàng 2
    const cot = (sh, t) => { const r = wb.getWorksheet(sh).getRow(2); let k = null; r.eachCell((c, j) => { if (k === null && c.value === t) k = j; }); assert.ok(k, sh + ' thiếu cột ' + t); return k; };
    const o = (sh, t, i) => { const c = wb.getWorksheet(sh).getRow(4 + i).getCell(cot(sh, t)).value; return c && typeof c === 'object' && ('formula' in c || 'sharedFormula' in c) ? (c.result === undefined ? 0 : c.result) : c; };
    let loi = 0;
    // khả năng theo vùng
    let i = 0;
    ['ngoai', 'trong'].forEach((m) => kq.vung[m].forEach((z) => { gan(o('Kha nang', 'M_Rd = Rb·b·x(h0 − x/2)', i), z.M, ten + ' M_Rd ' + m + i); gan(o('Kha nang', 'Q_Rd = Qb + Qsw', i), z.Q, ten + ' Q_Rd ' + m + i); i++; }));
    const thuTu = TV.xuat.thuTuCaoDo(s.soLieu.rows);
    thuTu.map((k) => kq.dong[k]).forEach((d, j) => {
      gan(o('Kiem tra', 'Mu/M_Rd ngoài', j) || 0, d.tyUonNgoai || 0, ten + ' uốn ngoài ' + j);
      gan(o('Kiem tra', 'Mu/M_Rd trong', j) || 0, d.tyUonTrong || 0, ten + ' uốn trong ' + j);
      gan(o('Kiem tra', 'Qu/Q_Rd', j), d.tyCat, ten + ' cắt ' + j);
      if (d.tyDaiNen != null) gan(o('Kiem tra', 'Qu/(0,3Rb·b·h0) (88)', j), d.tyDaiNen, ten + ' (88) ' + j);
      [['Nut ngoai', d.nutNgoai], ['Nut trong', d.nutTrong]].forEach(([sh, n]) => {
        gan(o(sh, 'Mcrc (158)', j), n.Mcrc, ten + ' ' + sh + ' Mcrc ' + j);
        gan(o(sh, 'acrc ngắn hạn (157)', j), n.khongNut ? o(sh, 'acrc ngắn hạn (157)', j) : n.aNgan, ten + ' ' + sh + ' aNgan ' + j);
        gan(o(sh, 'acrc dài hạn (156)', j), n.khongNut ? o(sh, 'acrc dài hạn (156)', j) : n.aDai, ten + ' ' + sh + ' aDai ' + j);
        const kl = o(sh, 'Kết luận', j); assert.strictEqual(kl === 'NOT OK', n.ketLuan === 'NOT OK', ten + ' ' + sh + ' kết luận ' + j);
      });
      const klC = o('Kiem tra', 'Kết luận', j);
      const sai = (d.tyUonNgoai > 1) || (d.tyUonTrong > 1) || (d.tyCat > 1) || (d.tyDaiNen > 1) || d.nutNgoai.ketLuan === 'NOT OK' || d.nutTrong.ketLuan === 'NOT OK';
      if ((klC === 'KHÔNG ĐẠT') !== sai) loi++;
    });
    assert.strictEqual(loi, 0, ten + ': kết luận lệch ' + loi + ' dòng');
    // không có ô lỗi công thức
    let soLoi = 0;
    wb.eachSheet((ws) => ws.eachRow((r) => r.eachCell((c) => { const x = c.value; if (x && typeof x === 'object' && x.result && typeof x.result === 'object' && x.result.error) soLoi++; })));
    assert.strictEqual(soLoi, 0, ten + ': ' + soLoi + ' ô lỗi');
    // biểu đồ thật trong gói
    const z = await globalThis.JSZip.loadAsync(fs.readFileSync(f));
    if (ten === 'tcvn-cau-noi-plaxis') { assert.ok(wb.getWorksheet('PLAXIS giai doan'), 'thiếu sheet PLAXIS giai doan'); assert.ok(/^MIN\(/.test(wb.getWorksheet('PLAXIS').getCell('B4').value.formula), 'PLAXIS phải là công thức bao'); }
    const charts = Object.keys(z.files).filter((n) => /xl\/charts\/chart\d+\.xml/.test(n));
    assert.strictEqual(charts.length, 4, 'phải có 4 biểu đồ');
    console.log('✔ ' + ten + ': ' + kq.dong.length + ' nút, ' + (i) + ' vùng thép – khớp phần mềm, 0 ô lỗi, 4 biểu đồ (' + f + ')');
  }
})().catch((e) => { console.error(e); process.exit(1); });
