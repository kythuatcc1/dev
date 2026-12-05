// Excel chung của biện pháp hầm: Tong hop (trạng thái các bước + bảng kiểm tra công thức sống) · Du lieu chung · Buoc ngoai · sheet của từng bài.
// Ô nhập của bài trỏ về sheet "Du lieu chung" (mặt cắt dùng số liệu chung) nên sửa dữ liệu chung trong Excel thì mọi bài tính lại.
//   HAM.xuat.excel(s, k, EJ?) → Promise<Uint8Array>   ·   HAM.xuat.tenFileExcel(s, k)
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF', DO = 'FFC00000';
  var so = function (v) { return typeof v === 'number' && isFinite(v) ? v : null; };

  function sheetChung(wb, s) {
    var ws = wb.addWorksheet('Du lieu chung'), h = s.chung.hinhHoc, d = s.chung.dat;
    ws.getColumn(1).width = 50; ws.getColumn(2).width = 12; ws.getColumn(3).width = 16; ws.getColumn(4).width = 12;
    ws.getCell('A1').value = 'DỮ LIỆU CHUNG CỦA DỰ ÁN (cao độ m, âm dưới mặt đất; chữ xanh là số liệu nhập)'; ws.getCell('A1').font = { bold: true, size: 13 };
    var ref = { hinhHoc: {}, dat: {} };
    var hang = [['Hình học và mực nước', null], ['Cao độ đáy hố đào', 'z_đáy', h.daiHo, 'm', 'hinhHoc', 'daiHo'], ['Cao độ chân tường vây', 'z_chân', h.chanTuong, 'm', 'hinhHoc', 'chanTuong'],
      ['Cao độ MNN ngoài tường vây', 'z_MNN,ng', h.mnnNgoai, 'm', 'hinhHoc', 'mnnNgoai'], ['Cao độ MNN trong hố đào (sau hạ nước)', 'z_MNN,tr', h.mnnTrong, 'm', 'hinhHoc', 'mnnTrong'],
      ['Cao độ biên không thấm', 'z_KT', h.bienKhongTham, 'm', 'hinhHoc', 'bienKhongTham'], ['Đất đáy hố đào' + (d.ten ? ' – ' + d.ten : ''), null],
      ['Dung trọng tự nhiên', 'γ', d.gamma, 'kN/m³', 'dat', 'gamma'], ['Tỷ trọng hạt', 'G_s', d.Gs, '', 'dat', 'Gs'], ['Hệ số rỗng', 'e', d.e, '', 'dat', 'e']];
    hang.forEach(function (x, i) {
      var r = 3 + i; ws.getCell(r, 1).value = x[0];
      if (x[1] === null) { ws.getCell(r, 1).font = { bold: true }; return; }
      ws.getCell(r, 2).value = x[1]; var c = ws.getCell(r, 3); c.value = so(x[2]); c.font = { color: { argb: CHU_NHAP } }; c.numFmt = '0.00'; ws.getCell(r, 4).value = x[3];
      ref[x[4]][x[5]] = "'Du lieu chung'!C" + r;
    });
    return ref;
  }

  function sheetNgoai(wb, s, bp) {
    var ws = wb.addWorksheet('Buoc ngoai'); ws.getColumn(1).width = 44; ws.getColumn(2).width = 18; ws.getColumn(3).width = 90;
    ws.getCell('A1').value = 'KẾT QUẢ KIỂM TRA NGOÀI PHẦN MỀM (bước chưa có bài tính trong CC1 Hầm)'; ws.getCell('A1').font = { bold: true, size: 13 };
    ['Bước', 'Trạng thái', 'Kết quả / kết luận'].forEach(function (t, j) { var c = ws.getCell(3, j + 1); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; });
    var r = 4;
    bp.buoc.forEach(function (b) {
      if (b.id === 'du-lieu' || b.id === 'tong-hop' || b.bai || !b.huongDan) return;
      var nn = s.buocNgoai[b.id] || {};
      ws.getCell(r, 1).value = b.ten; ws.getCell(r, 2).value = nn.xong ? 'Đã kiểm tra' : 'Chưa kiểm tra'; ws.getCell(r, 3).value = nn.ketQua || ''; ws.getCell(r, 3).alignment = { wrapText: true, vertical: 'top' };
      if (!nn.xong) ws.getCell(r, 2).font = { color: { argb: DO }, bold: true };
      r++;
    });
  }

  function excel(s, k, EJ) {
    EJ = EJ || globalThis.ExcelJS;
    if (!EJ) return Promise.reject(new Error('Chưa nạp thư viện ExcelJS.'));
    var bp = HAM.bienPhap[s.bienPhap];
    if (!bp) return Promise.reject(new Error('Chưa chọn biện pháp thi công.'));
    var wb = new EJ.Workbook(); wb.creator = 'CC1 Hầm';
    var th = wb.addWorksheet('Tong hop', { views: [{ state: 'frozen', ySplit: 4 }] });
    var chungRef = sheetChung(wb, s), ds = [];
    Object.keys(HAM.bai).forEach(function (id) { if (bp.buoc.some(function (b) { return b.bai === id; })) ds = ds.concat(HAM.bai[id].excel(wb, EJ, s.bai[id], k.bai[id], { chungRef: chungRef, tatCa: s })); });
    sheetNgoai(wb, s, bp);
    [18, 8, 56, 12, 12, 16].forEach(function (w, j) { th.getColumn(j + 1).width = w; });
    th.getCell('A1').value = 'TỔNG HỢP – BIỆN PHÁP ' + bp.ten.toUpperCase() + (k.hoanTat ? '' : ' (BẢN NHÁP – chưa hoàn tất)'); th.getCell('A1').font = { bold: true, size: 13, color: { argb: k.hoanTat ? 'FF000000' : DO } };
    th.getCell('A2').value = [s.duAn.ten, s.duAn.goiThau, s.duAn.diaDiem].filter(Boolean).join(' – '); th.getCell('A2').font = { italic: true };
    // nguồn nội lực lấy tự động từ ETABS (API / file cầu nối) của từng bài
    var nguonE = Object.keys(s.bai || {}).filter(function (id) { return HAM.bai[id] && s.bai[id] && s.bai[id].etabsTD && s.bai[id].etabsTD.nguonDaLay && bp.buoc.some(function (b) { return b.bai === id; }); })
      .map(function (id) { return HAM.bai[id].ten + ': ' + s.bai[id].etabsTD.nguonDaLay; });
    if (nguonE.length) { th.getCell('A3').value = 'Nội lực lấy từ ETABS – ' + nguonE.join('; '); th.getCell('A3').font = { italic: true, color: { argb: 'FF1F4E79' } }; }
    ['Bước', '', 'Nội dung', '', '', 'Trạng thái'].forEach(function (t, j) { var c = th.getCell(4, j + 1); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; });
    var r = 5;
    k.buoc.filter(function (b) { return b.id !== 'tong-hop'; }).forEach(function (b) {
      th.getCell(r, 1).value = 'Bước ' + b.so; th.getCell(r, 3).value = b.ten + (b.ghi ? ' (' + b.ghi + ')' : '');
      var c = th.getCell(r, 6); c.value = b.trangThai === true ? 'ĐẠT' : b.trangThai === false ? 'KHÔNG ĐẠT' : 'CHƯA XONG'; c.font = { bold: true, color: { argb: b.trangThai === true ? 'FF1E7B34' : DO } }; r++;
    });
    r += 1;
    th.getCell(r, 1).value = 'CÁC KIỂM TRA CỦA BÀI TÍNH TRONG PHẦN MỀM (công thức sống, tham chiếu các sheet bài)'; th.getCell(r, 1).font = { bold: true }; r++;
    if (ds.length) { OD_bangKiemTra(th, r, ds); if (ds.some(function (x) { return x.gh; })) { th.getCell(r, 4).value = 'Giá trị tính'; th.getCell(r, 5).value = 'Giới hạn / yêu cầu'; } }
    return wb.xlsx.writeBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function OD_bangKiemTra(ws, hang, ds) { return globalThis.OD.xuat.bangKiemTra(ws, hang, ds); }

  function tenFile(s, k) { return CC1.word.tenFileAn(['Bang_tinh_ham', s.bienPhap, s.duAn.ten, k && !k.hoanTat ? 'BAN_NHAP' : ''].filter(Boolean).join('_')) + '.xlsx'; }
  HAM.xuat.excel = excel; HAM.xuat.tenFileExcel = tenFile;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
