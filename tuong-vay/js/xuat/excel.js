// Xuất Excel tường vây (.xlsx): khi có nội lực PLAXIS → bảng tính thủ công công thức sống (xuat/excel-cong-thuc.js) + biểu đồ Excel thật
// (nen-tang/js/excel-bieu-do.js); kèm sheet "KQ phan mem" (giá trị phần mềm, đối chiếu) và "Hinh thuyet minh" (ảnh PNG như thuyết minh).
//   TV.xuat.excel(state, kq, hinh?) → Promise<ArrayBuffer|Buffer>   hinh: [{ id, tieuDe, data (PNG Uint8Array), w, h }]     TV.xuat.tenFile(state)
(function (TV, CC1) {
  'use strict';
  TV.xuat = TV.xuat || {};
  var XANH = 'FF106B3C', DO = 'FFFDE2E2';

  function tieuDe(ws, ds, hang) {
    var r = ws.getRow(hang);
    ds.forEach(function (t, i) { var c = r.getCell(i + 1); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    r.height = 30;
  }

  function excel(state, kq, hinh) {
    var ExcelJS = globalThis.ExcelJS;
    if (!ExcelJS) return Promise.reject(new Error('Chưa nạp thư viện ExcelJS.'));
    var wb = new ExcelJS.Workbook(); wb.creator = 'Tường vây CC1'; wb.created = new Date();
    var vl = kq.vl, tu = state.tuong, t = state.tinh;
    // Bảng tính thủ công (công thức sống, nối PLAXIS) + biểu đồ Excel thật
    var bieuDo = TV.xuat.sheetCongThuc && (state.soLieu.rows || []).length ? TV.xuat.sheetCongThuc(wb, state, kq) : [];
    if (!bieuDo.length) {
    var a = wb.addWorksheet('Thông số');
    a.columns = [{ width: 46 }, { width: 18 }, { width: 14 }];
    var d = [['Dự án', state.duAn.ten, ''], ['Tường', tu.ten, ''], ['Chế độ tính', kq.cheDo === 'excel' ? 'Như Excel cũ' : 'TCVN 5574:2018', ''],
      ['Mác bê tông / thép', state.vatLieu.macBT + ' / ' + state.vatLieu.macThep, ''], ['Hệ số triết giảm', state.vatLieu.heSo, ''],
      ['Rb', vl.Rb, 'MPa'], ['Rbt', vl.Rbt, 'MPa'], ['Rb,ser', vl.RbSer, 'MPa'], ['Rbt,ser', vl.RbtSer, 'MPa'], ['Eb (chưa nứt)', vl.EbNut, 'MPa'], ['Rs', vl.Rs, 'MPa'], ['Rsw', vl.Rsw, 'MPa'],
      ['Es', vl.Es, 'MPa'], ['ξR', vl.xiR, ''], ['b × h', tu.b + ' × ' + tu.h, 'mm'], ['Lớp bảo vệ / hở giữa hai lớp', tu.abv + ' / ' + tu.asp, 'mm'],
      ['Đai', 'ϕ' + tu.dai.phi + ' a' + tu.dai.buoc + ' (nhánh cách ' + tu.dai.buocNgang + ')', ''], ['Hệ số vượt tải', t.nVuotTai, ''], ['Mô men dài hạn / toàn phần', t.mDaiHan, ''],
      ['Giới hạn nứt ngắn hạn / dài hạn', t.aNgan + ' / ' + t.aDai, 'mm'], ['Nguồn nội lực PLAXIS', state.soLieu.nguonPlaxis, ''], ['Nguồn lực dọc ETABS', state.soLieu.nguonEtabs || '(dùng lực dọc PLAXIS)', '']];
    d.forEach(function (r, i) { a.getRow(i + 1).values = r; a.getRow(i + 1).getCell(1).font = { bold: true }; });

    var b = wb.addWorksheet('Khả năng');
    b.columns = [{ width: 10 }, { width: 14 }, { width: 22 }, { width: 14 }, { width: 10 }, { width: 10 }, { width: 10 }, { width: 18 }, { width: 14 }];
    tieuDe(b, ['Mặt', 'Từ cao độ (m)', 'Thép', 'As (cm²/m)', 'a (mm)', 'h0 (mm)', 'μ (%)', 'M_Rd (kN.m/m)', 'Q_Rd (kN/m)'], 1);
    var rr = 2;
    ['ngoai', 'trong'].forEach(function (mat) { kq.vung[mat].forEach(function (v) { b.getRow(rr++).values = [mat === 'ngoai' ? 'Ngoài' : 'Trong', v.z, v.l1 + (v.l2 ? ' + ' + v.l2 : ''), v.As / 100, v.a, v.h0, v.rho, v.M, v.Q]; }); });
    }
    themKetQua(wb, state, kq, hinh);
    return ghi(wb, bieuDo);
  }

  // Sheet "KQ phan mem": giá trị phần mềm tính (đối chiếu với công thức); "Hinh thuyet minh": ảnh PNG như thuyết minh
  function themKetQua(wb, state, kq, hinh) {
    var t = state.tinh;
    var c = wb.addWorksheet('KQ phan mem'); c.views = [{ state: 'frozen', ySplit: 2 }];
    var cot = ['Cao độ (m)', 'M ngoài', 'M_Rd ngoài', 'M/M_Rd', 'M trong', 'M_Rd trong', 'M/M_Rd', 'Q', 'Q_Rd', 'Q/Q_Rd', 'Q/Q_max (88)', 'N (kN/m)', 'Mặt ngoài', 'acrc ngắn hạn ngoài (mm)', 'acrc dài hạn ngoài (mm)', 'Mặt trong', 'acrc ngắn hạn trong (mm)', 'acrc dài hạn trong (mm)', 'Kết luận nứt'];
    c.columns = cot.map(function () { return { width: 14 }; });
    var cuoi = 2 + kq.dong.length, gh = t.aNgan;
    // thanh dữ liệu màu như file Excel gốc: cam (mặt ngoài), xanh (mặt trong), thang 0 … giới hạn vết nứt
    [['N3:N' + cuoi, 'FFF4B084', t.aNgan], ['O3:O' + cuoi, 'FFF4B084', t.aDai], ['Q3:Q' + cuoi, 'FF9DC3E6', t.aNgan], ['R3:R' + cuoi, 'FF9DC3E6', t.aDai]].forEach(function (x) {
      c.addConditionalFormatting({ ref: x[0], rules: [{ type: 'dataBar', priority: 1, minLength: 0, maxLength: 100, gradient: true, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: x[2] }], color: { argb: x[1] } }] });
    });
    c.getRow(1).values = ['Giá trị phần mềm tính (đối chiếu với sheet Kiem tra / Nut) – ' + (state.duAn.ten || '') + ' (' + (kq.cheDo === 'excel' ? 'như Excel cũ' : 'TCVN 5574:2018') + ')']; c.getRow(1).font = { bold: true, size: 13 };
    tieuDe(c, cot, 2);
    var dsx = kq.dong.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return b[0].z - a[0].z || a[1] - b[1]; }).map(function (x) { return x[0]; });
    dsx.forEach(function (o, i) {
      var r = c.getRow(3 + i), nn = o.nutNgoai, nt = o.nutTrong;
      r.values = [o.z, o.MuNgoai, o.MRngoai, o.tyUonNgoai, o.MuTrong, o.MRtrong, o.tyUonTrong, o.Qu, o.QR, o.tyCat, o.tyDaiNen, o.N, !nn ? '' : nn.khongNut ? 'Không nứt' : 'Nứt', nn && !nn.khongNut ? nn.aNgan : null, nn && !nn.khongNut ? nn.aDai : null, !nt ? '' : nt.khongNut ? 'Không nứt' : 'Nứt', nt && !nt.khongNut ? nt.aNgan : null, nt && !nt.khongNut ? nt.aDai : null,
        (nn && nn.ketLuan === 'NOT OK') || (nt && nt.ketLuan === 'NOT OK') ? 'NOT OK' : 'OK'];
      [4, 7, 10, 11].forEach(function (k) { if (r.getCell(k).value > 1) r.getCell(k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DO } }; });
      [19].forEach(function (k) { if (r.getCell(k).value === 'NOT OK') r.getCell(k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DO } }; });
      [2, 3, 5, 6, 8, 9, 12].forEach(function (k) { r.getCell(k).numFmt = '0.0'; });
      [4, 7, 10, 11].forEach(function (k) { r.getCell(k).numFmt = '0.000'; });
      [14, 15, 17, 18].forEach(function (k) { r.getCell(k).numFmt = '0.000'; });
    });
    // biểu đồ mô men, lực cắt, lực dọc, vết nứt ngắn / dài hạn (ảnh PNG giống thuyết minh), 2 hình mỗi hàng
    if (hinh && hinh.length) {
      var e = wb.addWorksheet('Hinh thuyet minh');
      e.getCell('A1').value = 'Biểu đồ theo cao độ – ' + (state.duAn.ten || ''); e.getCell('A1').font = { bold: true, size: 13 };
      hinh.forEach(function (h, i) {
        var id = wb.addImage({ buffer: h.data, extension: 'png' }), cot = (i % 2) * 9, hang = 2 + Math.floor(i / 2) * 32;
        e.getCell(hang + 1, cot + 1).value = h.tieuDe || h.id; e.getCell(hang + 1, cot + 1).font = { bold: true };
        e.addImage(id, { tl: { col: cot, row: hang + 1 }, ext: { width: Math.round(h.w * 0.9), height: Math.round(h.h * 0.9) } });
      });
    }
  }

  function ghi(wb, bieuDo) {
    return wb.xlsx.writeBuffer().then(function (buf) {
      // ExcelJS ghi thêm extLst rỗng (x14:id) cho thanh dữ liệu – Excel có thể báo sửa file: bỏ phần đó
      if (!globalThis.JSZip) return buf;
      return globalThis.JSZip.loadAsync(buf).then(function (z) {
        var tenSheet = Object.keys(z.files).filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); });
        return Promise.all(tenSheet.map(function (n) {
          return z.file(n).async('string').then(function (x) {
            var moi = x.replace(/<extLst><ext uri="\{B025F937[^]*?<\/ext><\/extLst>/g, '');
            if (moi !== x) z.file(n, moi);
          });
        })).then(function () { return z.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }); });
      });
    }).then(function (b) { return bieuDo.length && CC1.excelBieuDo ? CC1.excelBieuDo.chen(b, bieuDo) : b; });
  }

  function tenFile(s) { return CC1.word.tenFileAn(['Ket_qua_tuong_vay', s.duAn.ten].filter(Boolean).join('_')) + '.xlsx'; }
  TV.xuat.excel = excel; TV.xuat.tenFile = tenFile;
})(globalThis.TV = globalThis.TV || {}, globalThis.CC1 = globalThis.CC1 || {});
