// Bài "Kết quả PLAXIS: tường vây, lực anchor / sàn chống, ổn định tổng thể" – bước PLAXIS của semi top-down.
// Số liệu lấy từ PLAXIS Output qua cầu nối (lệnh "san") hoặc từ file kết quả cầu nối; phần mềm kiểm tra chuyển vị tường ≤ H/200 và ΣMsf.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, N = function () { return HAM.calc.nhapMoHinh; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function tinh(st) {
    var rows = st.rows || [];
    if (!rows.length) return { loi: ['Chưa có kết quả PLAXIS – lấy từ PLAXIS hoặc mở file kết quả cầu nối.'], rows: [] };
    var ux = rows.reduce(function (a, b) { return b.uxAbsMm > a.uxAbsMm ? b : a; });
    var ms = rows.filter(function (r) { return num(r.msf); });
    var msfMin = ms.length ? ms.reduce(function (a, b) { return b.msf < a.msf ? b : a; }) : null;
    var neo = {};
    rows.forEach(function (r) { (r.neo || []).forEach(function (n) { if (!neo[n.ten] || Math.abs(n.F) > Math.abs(neo[n.ten].F)) neo[n.ten] = { ten: n.ten, F: n.F, pha: r.ten }; }); });
    var r = { loi: [], rows: rows, uxMax: ux, msfMin: msfMin, neo: Object.keys(neo).map(function (k) { return neo[k]; }), H: st.H, mau: num(st.mau) && st.mau > 0 ? st.mau : 200, msfYc: num(st.msfYc) ? st.msfYc : null };
    if (num(st.H) && st.H > 0) { var k = N().kiemTraChuyenVi(ux.uxAbsMm, st.H * 1000, r.mau); r.gioiHan = k.gioiHan; r.datUx = k.dat; }
    r.datMsf = r.msfYc != null && msfMin ? msfMin.msf >= r.msfYc : null;
    return r;
  }

  function ketQuaHtml(a, ctx) {
    var kq = ctx.kq, f = U().so, e = U().esc;
    if (kq.loi.length) return U().canhBao('warn', kq.loi.map(e).join('; '));
    var h = U().the('Chuyển vị ngang của tường theo giai đoạn', U().bang(['Giai đoạn', 'Ux lớn nhất (mm)', 'ΣMsf'], kq.rows.map(function (r) {
      return [e(r.ten), f(r.uxMm, 2), num(r.msf) ? f(r.msf, 3) : '–'];
    }), { lop: 'tbl-kq', canhTrai: [0] }));
    var kt = [];
    kt.push(['Chuyển vị tường lớn nhất (' + e(kq.uxMax.ten) + ')', f(kq.uxMax.uxAbsMm, 2) + ' mm', kq.gioiHan != null ? '≤ H/' + kq.mau + ' = ' + f(kq.gioiHan, 1) + ' mm' : 'nhập chiều sâu đào H', kq.datUx == null ? '–' : U().nhanKl(kq.datUx)]);
    if (kq.msfMin) kt.push(['Hệ số ổn định ΣMsf nhỏ nhất (' + e(kq.msfMin.ten) + ')', f(kq.msfMin.msf, 3), kq.msfYc != null ? '≥ ' + f(kq.msfYc, 2) : 'nhập ΣMsf yêu cầu', kq.datMsf == null ? '–' : U().nhanKl(kq.datMsf)]);
    h += U().the('Kiểm tra', U().bang(['Kiểm tra', 'Tính toán', 'Yêu cầu', 'Kết luận'], kt, { lop: 'tbl-kq', canhTrai: [0] }));
    if (kq.neo.length) h += U().the('Lực lớn nhất trong anchor / thanh chống (đưa sang thiết kế sàn, dầm đai)', U().bang(['Phần tử', 'Lực lớn nhất (kN/m)', 'Giai đoạn'], kq.neo.map(function (n) { return [e(n.ten), f(n.F, 1), e(n.pha)]; }), { lop: 'tbl-kq', canhTrai: [0, 2] }));
    return h;
  }

  HAM.bai['plaxis-tuong'] = {
    id: 'plaxis-tuong', ten: 'Kết quả PLAXIS: tường vây, lực vào sàn, ổn định', chuong: 'KẾT QUẢ PLAXIS – TƯỜNG VÂY, LỰC VÀO SÀN, ỔN ĐỊNH TỔNG THỂ',
    macDinh: function () { return { H: '', mau: 200, msfYc: '', host: 'localhost', cong: 10001, matKhau: '', python: '', giaiDoan: '', dsGiaiDoan: [], rows: [], nguon: '' }; },
    tinh: function (st) { return tinh(st); },
    trangThai: function (st, kq) { if (kq.loi.length || kq.datUx == null) return null; return kq.datUx && kq.datMsf !== false; },
    tomTat: function (st, kq) {
      if (kq.loi.length) return [];
      var ra = [];
      if (kq.gioiHan != null) ra.push({ gh: true, mc: 'Tường vây', ma: 'Ux', ten: 'Chuyển vị ngang tường lớn nhất (mm) ≤ H/' + kq.mau, fs: kq.uxMax.uxAbsMm, fsYc: kq.gioiHan, dat: kq.datUx });
      if (kq.msfMin && kq.msfYc != null) ra.push({ gh: true, mc: 'Tường vây', ma: 'Msf', ten: 'Hệ số ổn định ΣMsf nhỏ nhất ≥ yêu cầu', fs: kq.msfMin.msf, fsYc: kq.msfYc, dat: kq.datMsf });
      return ra;
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, s = a.state.bai['plaxis-tuong'], ds = s.dsGiaiDoan || [];
        return U().the('Số liệu kiểm tra', '<div class="params">' + a.oNhapSo(P + 'H', 'Chiều sâu đào (từ mặt đất tới đáy hố)', 'H', 'm') + a.oNhapSo(P + 'mau', 'Chuyển vị cho phép = H / …', '', '') +
          a.oNhapSo(P + 'msfYc', 'ΣMsf yêu cầu (để trống nếu chỉ báo cáo)', '', '', 'giá trị do thiết kế chọn') + '</div>') +
          U().the('Lấy kết quả từ PLAXIS', '<p class="hint">Mở dự án PLAXIS 2D, chạy xong tính toán, bật Remote scripting server (Output) rồi bấm "Đọc danh sách giai đoạn", chọn các giai đoạn cần lấy, bấm "Lấy kết quả".</p>' +
            '<div class="grid-2">' + a.oChu(P + 'host', 'Máy chủ (thường là localhost)') + a.oChu(P + 'matKhau', 'Mật khẩu server') + a.oChu(P + 'python', 'Đường dẫn Python (để trống = tự tìm)') + '</div>' +
            '<div class="params">' + a.oNhapSo(P + 'cong', 'Cổng Output', '', '') + '</div>' +
            (ds.length ? '<p class="hint">Giai đoạn trong mô hình: ' + ds.map(function (g) { return '<code>' + U().esc(g.ma) + '</code>'; }).join(', ') + '</p>' : '') +
            '<div class="grid-2">' + a.oChu(P + 'giaiDoan', 'Giai đoạn cần lấy (mã, cách nhau dấu phẩy; @hien-tai = giai đoạn đang chọn)') + '</div>' +
            '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="plx-doc-ds">Đọc danh sách giai đoạn</button><button type="button" class="btn" data-action="plx-lay">Lấy kết quả từ PLAXIS</button>' +
            '<button type="button" class="btn btn-ghost" data-action="plx-mo-file">Mở file kết quả cầu nối (.json)</button></p>' +
            (s.nguon ? '<p class="hint">Nguồn hiện tại: ' + U().esc(s.nguon) + ' (' + s.rows.length + ' giai đoạn).</p>' : ''));
      },
      ketQua: ketQuaHtml
    },
    hanhDong: {
      'plx-doc-ds': function (el, a) { HAM.bai['plaxis-tuong'].goi(a, []); },
      'plx-lay': function (el, a) {
        var g = String(a.state.bai['plaxis-tuong'].giaiDoan || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!g.length) { window.alert('Nhập mã giai đoạn cần lấy (bấm "Đọc danh sách giai đoạn" để xem mã).'); return; }
        HAM.bai['plaxis-tuong'].goi(a, g);
      },
      'plx-mo-file': function (el, a) { HAM.cauNoi.moFile(a, function (kq) { HAM.bai['plaxis-tuong'].nhan(a, kq, 'file cầu nối'); }); }
    },
    goi: function (a, g) {
      var s = a.state.bai['plaxis-tuong'];
      HAM.cauNoi.plaxis(a, { host: s.host, cong: Number(s.cong) || 10001, matKhau: s.matKhau, python: s.python, giaiDoan: g }, function (kq) { HAM.bai['plaxis-tuong'].nhan(a, kq, 'PLAXIS'); });
    },
    nhan: function (a, kq, nguon) {
      var s = a.state.bai['plaxis-tuong'], r = N().plaxisTuSan(kq);
      s.dsGiaiDoan = kq.giaiDoan || s.dsGiaiDoan || [];
      if (!kq.phase || !kq.phase.length) { a.capNhat(true); window.alert('Đã đọc danh sách ' + s.dsGiaiDoan.length + ' giai đoạn. Nhập mã giai đoạn cần lấy rồi bấm "Lấy kết quả".'); return; }
      if (r.loi.length) { window.alert(r.loi.join('\n')); return; }
      s.rows = r.phase; s.nguon = nguon; a.capNhat(true);
    },
    chuongWord: function (st, kq, o) {
      var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + this.chuong, 1));
      ra.push(w.doan('Mô hình PLAXIS 2D mô phỏng các giai đoạn đào và lắp sàn làm chống (độ cứng EA lấy từ mô hình ETABS). Kết quả chuyển vị tường, lực trong anchor / thanh chống và hệ số ổn định ΣMsf (phân tích phi / giảm cường độ) lấy trực tiếp từ PLAXIS Output.'));
      if (kq.loi.length) { ra.push(w.doan('Chưa có kết quả PLAXIS trong hồ sơ.', { bold: true, color: 'FF0000' })); return ra; }
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Chuyển vị ngang của tường và hệ số ổn định theo giai đoạn'));
      ra.push(w.bangDayDu(['Giai đoạn', 'Ux lớn nhất (mm)', 'ΣMsf'], kq.rows.map(function (r) { return [r.ten, f(r.uxMm, 2), num(r.msf) ? f(r.msf, 3) : '–']; }), [4338, 2300, 2300], { canhTrai: [0], co: 22 }));
      if (kq.gioiHan != null) ra.push(w.doan('Chuyển vị ngang lớn nhất của tường là ' + f(kq.uxMax.uxAbsMm, 2) + ' mm (' + kq.uxMax.ten + '), so với giá trị cho phép H/' + kq.mau + ' = ' + f(kq.gioiHan, 1) + ' mm: ' + (kq.datUx ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
      if (kq.msfMin) ra.push(w.doan('Hệ số ổn định ΣMsf nhỏ nhất là ' + f(kq.msfMin.msf, 3) + ' (' + kq.msfMin.ten + ')' + (kq.msfYc != null ? ', so với yêu cầu ' + f(kq.msfYc, 2) + ': ' + (kq.datMsf ? 'ĐẠT' : 'KHÔNG ĐẠT') : '') + '.', { bold: kq.msfYc != null }));
      if (kq.neo.length) {
        ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Lực lớn nhất trong anchor / thanh chống (dùng thiết kế sàn, dầm đai)'));
        ra.push(w.bangDayDu(['Phần tử', 'Lực lớn nhất (kN/m)', 'Giai đoạn'], kq.neo.map(function (n) { return [n.ten, f(n.F, 1), n.pha]; }), [3438, 2700, 2800], { canhTrai: [0, 2], co: 22 }));
      }
      return ra;
    },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetPlaxis(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
