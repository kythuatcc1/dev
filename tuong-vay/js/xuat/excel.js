// Xuất bảng kết quả tường vây ra Excel (.xlsx): thông số, khả năng chịu lực từng vùng thép, kết quả từng cao độ (giá trị, tô đỏ chỗ không đạt).
//   TV.xuat.excel(state, kq) → Promise<ArrayBuffer>     TV.xuat.tenFile(state)
(function (TV, CC1) {
  'use strict';
  TV.xuat = TV.xuat || {};
  var XANH = 'FF106B3C', DO = 'FFFDE2E2';

  function tieuDe(ws, ds, hang) {
    var r = ws.getRow(hang);
    ds.forEach(function (t, i) { var c = r.getCell(i + 1); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    r.height = 30;
  }

  function excel(state, kq) {
    var ExcelJS = globalThis.ExcelJS;
    if (!ExcelJS) return Promise.reject(new Error('Chưa nạp thư viện ExcelJS.'));
    var wb = new ExcelJS.Workbook(); wb.creator = 'Tường vây CC1'; wb.created = new Date();
    var vl = kq.vl, tu = state.tuong, t = state.tinh;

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

    var c = wb.addWorksheet('Kết quả'); c.views = [{ state: 'frozen', ySplit: 2 }];
    var cot = ['Cao độ (m)', 'M ngoài', 'M_Rd ngoài', 'M/M_Rd', 'M trong', 'M_Rd trong', 'M/M_Rd', 'Q', 'Q_Rd', 'Q/Q_Rd', 'Q/Q_max (88)', 'N (kN/m)', 'acrc ngoài (mm)', 'Kết luận nứt ngoài', 'acrc trong (mm)', 'Kết luận nứt trong'];
    c.columns = cot.map(function () { return { width: 14 }; });
    c.getRow(1).values = ['Kết quả kiểm tra tường vây – ' + (state.duAn.ten || '') + ' (' + (kq.cheDo === 'excel' ? 'như Excel cũ' : 'TCVN 5574:2018') + ')']; c.getRow(1).font = { bold: true, size: 13 };
    tieuDe(c, cot, 2);
    kq.dong.forEach(function (o, i) {
      var r = c.getRow(3 + i), nn = o.nutNgoai, nt = o.nutTrong;
      r.values = [o.z, o.MuNgoai, o.MRngoai, o.tyUonNgoai, o.MuTrong, o.MRtrong, o.tyUonTrong, o.Qu, o.QR, o.tyCat, o.tyDaiNen, o.N, nn ? nn.aNgan : null, nn ? nn.ketLuan : '', nt ? nt.aNgan : null, nt ? nt.ketLuan : ''];
      [4, 7, 10, 11].forEach(function (k) { if (r.getCell(k).value > 1) r.getCell(k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DO } }; });
      [14, 16].forEach(function (k) { if (r.getCell(k).value === 'NOT OK') r.getCell(k).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DO } }; });
      [2, 3, 5, 6, 8, 9, 12].forEach(function (k) { r.getCell(k).numFmt = '0.0'; });
      [4, 7, 10, 11].forEach(function (k) { r.getCell(k).numFmt = '0.000'; });
      [13, 15].forEach(function (k) { r.getCell(k).numFmt = '0.0000'; });
    });
    return wb.xlsx.writeBuffer();
  }

  function tenFile(s) { return CC1.word.tenFileAn(['Ket_qua_tuong_vay', s.duAn.ten].filter(Boolean).join('_')) + '.xlsx'; }
  TV.xuat.excel = excel; TV.xuat.tenFile = tenFile;
})(globalThis.TV = globalThis.TV || {}, globalThis.CC1 = globalThis.CC1 || {});
