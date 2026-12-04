// Gọi cầu nối ETABS / PLAXIS từ các bài của CC1 Hầm. Trong .exe: chạy lệnh trực tiếp; trên web: mở file kết quả cầu nối (.json) đã chạy ở máy khác.
//   HAM.cauNoi.etabs(app, duLieu, xong(ketQua))    – lệnh "san-doc" (dầm 7 tiết diện / chuyển vị điểm)
//   HAM.cauNoi.plaxis(app, yeuCau, xong(ketQua))   – lệnh "san" (chuyển vị tường theo giai đoạn, lực anchor, ΣMsf)
//   HAM.cauNoi.moFile(app, xong(ketQua))           – chọn file .json (kết quả cầu nối, hoặc {ketQua:…})
(function (HAM, CC1) {
  'use strict';
  var U = function () { return CC1.ui; };
  var dang = false;
  function baoLoi(a, kq, ten) {
    var msg = (kq && kq.loi) || 'Không nhận được kết quả.';
    a.datTrangThai('Chưa lấy được số liệu ' + ten);
    window.alert('Chưa lấy được số liệu ' + ten + ':\n' + msg + (kq && kq.goiYThem ? '\n' + kq.goiYThem : ''));
  }
  HAM.cauNoi = {
    coEtabs: function () { return !!(CC1.etabs && CC1.etabs.coChuongTrinh()); },
    coPlaxis: function () { return !!(globalThis.mctDesktop && globalThis.mctDesktop.plaxis); },
    etabs: function (a, duLieu, xong) {
      if (dang) return;
      if (!HAM.cauNoi.coEtabs()) { window.alert('Kết nối ETABS chỉ có trong chương trình .exe trên Windows. Trên web, dùng "Mở file kết quả cầu nối (.json)".'); return; }
      dang = true; a.datTrangThai('Đang đọc ETABS…');
      CC1.etabs.chay('san-doc', duLieu, { thoiGianToiDa: 20 * 60 * 1000 }).then(function (kq) {
        dang = false;
        if (!kq.ok) return baoLoi(a, kq, 'ETABS');
        a.datTrangThai('Đã đọc xong ETABS'); xong(kq.ketQua);
      });
    },
    plaxis: function (a, yc, xong) {
      if (dang) return;
      if (!HAM.cauNoi.coPlaxis()) { window.alert('Kết nối PLAXIS chỉ có trong chương trình .exe trên Windows. Trên web, dùng "Mở file kết quả cầu nối (.json)".'); return; }
      dang = true; a.datTrangThai('Đang đọc PLAXIS…');
      globalThis.mctDesktop.plaxis(Object.assign({ lenh: 'san', thoiGianToiDa: 10 * 60 * 1000 }, yc)).then(function (kq) {
        dang = false;
        if (!kq || !kq.ok) return baoLoi(a, kq, 'PLAXIS');
        a.datTrangThai('Đã đọc xong PLAXIS'); xong(kq);
      }, function (e) { dang = false; baoLoi(a, { loi: e.message }, 'PLAXIS'); });
    },
    moFile: function (a, xong) {
      U().chonFile('.json,application/json').then(function (f) {
        var d; try { d = JSON.parse(f.chuoi); } catch (e) { window.alert('File không đọc được: ' + e.message); return; }
        if (d && d.ok === false) { window.alert('File báo lỗi: ' + (d.loi || '')); return; }
        a.datTrangThai('Đã mở ' + f.ten); xong(d && d.ketQua && !d.phase ? d.ketQua : d);
      });
    }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
// Chú thích bảng dính với bảng ngay sau (không bị tách trang)
(function (HAM, CC1) {
  HAM.capBang = function (text) { var w = CC1.word; return w.p(text, { bold: true, italics: true, align: w.D().AlignmentType.CENTER, keepNext: true, spacing: { before: 140, after: 60 } }); };
})(globalThis.HAM, globalThis.CC1 = globalThis.CC1 || {});
