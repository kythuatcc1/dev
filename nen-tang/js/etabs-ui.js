// Kết nối ETABS dùng chung cho mọi module (chạy trong chương trình .exe – vỏ Electron đưa ra window.mctDesktop.etabs).
// Gọi cầu nối MctEtabs (C# .NET 8): lệnh "kiem-tra" (gắn vào ETABS đang mở) và lệnh riêng từng module (vd "kingpost-doc").
// Phần chữ (tên bước, lời khuyên khi lỗi) lấy từ trang Kết nối ETABS của móng cẩu tháp (mong-cau-thap/js/app.js) – sửa ở đây thì xem lại bên đó.
(function (CC1) {
  'use strict';
  var esc = function (s) { return CC1.ui.esc(s); };

  function coChuongTrinh() { return !!(globalThis.mctDesktop && globalThis.mctDesktop.etabs); }

  var TEN_BUOC = {
    'doc-yeu-cau': 'Đọc yêu cầu', 'tim-etabs': 'Tìm ETABS đang mở', 'tim-dll': 'Tìm thư viện API (ETABSv1.dll)',
    'nap-dll': 'Nạp thư viện API', 'kiem-tra-com': 'Đăng ký COM của ETABS', 'ket-noi': 'Gắn vào phiên ETABS',
    'doc-mo-hinh': 'Đọc mô hình đang mở', 'he-dieu-hanh': 'Hệ điều hành', 'cau-noi': 'Chạy cầu nối',
    'net8': '.NET 8', 'loi-chung': 'Lỗi khác', 'tim-tlb': 'Tìm type library (.tlb)', 'dang-ky': 'Đăng ký giao diện',
    'go-dang-ky': 'Gỡ đăng ký giao diện', 'kiem-tra-dang-ky': 'Kiểm tra đăng ký',
    // kingpost-doc
    'don-vi': 'Đơn vị đọc (kN, m)', 'tang': 'Story (cao độ sàn)', 'danh-sach': 'Group, tổ hợp, load case',
    'chon-cot': 'Cột kingpost', 'tiet-dien': 'Tiết diện & vật liệu', 'trang-thai-phan-tich': 'Kết quả phân tích',
    'chon-to-hop': 'Chọn tổ hợp xuất kết quả', 'noi-luc': 'Nội lực cột'
  };

  function badge(ok) { return ok ? '<span class="badge badge-ok">OK</span>' : '<span class="badge badge-fail">Lỗi</span>'; }

  function bangBuoc(r) {
    var dong = (r && r.buoc || []).map(function (b) {
      return '<tr><td class="c">' + badge(b.ok) + '</td><td>' + esc(TEN_BUOC[b.ten] || b.ten) + '</td><td>' + esc(b.chiTiet) + '</td></tr>';
    }).join('');
    return dong ? '<div class="table-wrap"><table class="tbl compact"><thead><tr><th></th><th>Bước</th><th>Chi tiết</th></tr></thead><tbody>' +
      dong + '</tbody></table></div>' : '';
  }

  // Lời khuyên theo mã gợi ý cầu nối trả về (giống móng cẩu tháp). tenCt: tên chương trình hiện trong lời khuyên.
  function goiY(r, tenCt) {
    var t = r.thongTin || {}, ct = '<strong>' + esc(tenCt || 'chương trình CC1') + '</strong>';
    var dk = t.registerEtabs ? '<code>' + esc(t.registerEtabs) + '</code>' : '<code>RegisterETABS.exe</code> trong thư mục cài ETABS';
    var GOI_Y = {
      'mo-etabs': ['Chưa mở ETABS', 'Mở ETABS v23 và mở mô hình cần lấy số liệu rồi bấm lại.'],
      'tim-dll': ['Không thấy thư viện API', 'Nhập thư mục cài ETABS vào ô phía trên, ví dụ <code>C:\\Program Files\\Computers and Structures\\ETABS 23</code>.'],
      'mo-mo-hinh': ['ETABS chưa mở mô hình', 'Đã gắn được vào ETABS nhưng chưa có mô hình. Mở file .EDB, đợi mô hình hiện ra rồi bấm lại.'],
      'quyen-admin': ['ETABS đang chạy bằng quyền Administrator', 'ETABS đang chạy bằng <strong>Run as administrator</strong> còn ' + ct + ' thì không, ' +
        'Windows chặn hai bên trao đổi. Đóng ETABS rồi mở lại <strong>bình thường</strong> (nhấp đúp, không chọn Run as administrator), mở mô hình, rồi bấm lại.'],
      'dang-ky-api': ['ETABS chưa đăng ký API với Windows', 'Đóng ETABS, nhấp chuột phải ' + dk + ' → <strong>Run as administrator</strong>, rồi mở lại ETABS và thử lại.'],
      'rot': ['ETABS chưa đăng ký phiên làm việc', 'Windows không thấy phiên ETABS đang mở. Đóng ETABS, mở lại (không dùng Run as administrator) rồi thử lại. ' +
        'Nếu vẫn lỗi: chạy ' + dk + ' bằng Run as administrator.'],
      'net8': ['Thiếu .NET 8', 'Cầu nối chạy trên .NET 8 (ETABS 22+ thường đã cài sẵn). Cài <strong>.NET Desktop Runtime 8</strong> (x64) từ trang dotnet.microsoft.com rồi thử lại.'],
      'dang-ky-giao-dien': ['Windows thiếu đăng ký giao diện API của ETABS',
        'Chương trình đã gắn được vào ETABS và gọi được hàm đơn giản' + (t.apiPhienBan ? ' (phiên bản API ' + esc(t.apiPhienBan) + ')' : '') +
        ', nhưng Windows không chuyển được đối tượng mô hình (SapModel) giữa ETABS và chương trình – lỗi E_NOINTERFACE, ' +
        'do thiếu đăng ký type library của ETABS.</p><p><strong>Cách 1 (khuyên dùng):</strong> đóng ETABS, nhấp chuột phải ' + dk +
        ' → <strong>Run as administrator</strong>, mở lại ETABS bình thường rồi bấm Kiểm tra kết nối.</p>' +
        (t.nguonTypeLib && t.nguonTypeLib.length
          ? '<p><strong>Cách 2 (không cần quyền Administrator):</strong> bấm nút bên dưới để đăng ký cho riêng tài khoản Windows này, ' +
            'sau đó đóng ETABS, mở lại rồi bấm Kiểm tra kết nối.</p>' +
            '<p><button type="button" class="btn" data-action="etabs-dang-ky">Đăng ký giao diện ETABS cho tài khoản này</button> ' +
            '<button type="button" class="btn btn-ghost" data-action="etabs-go-dang-ky">Gỡ đăng ký</button>'
          : '<p>Không tìm thấy type library trong thư mục ETABS nên chỉ dùng được cách 1.')],
      'chay-register': ['Windows chưa đăng ký giao diện API của ETABS', 'Các giao diện API của ETABS (cOAPI, cSapModel…) chưa được đăng ký với Windows, ' +
        'nên chương trình khác gắn được vào ETABS nhưng không lấy được mô hình. Chỉ cần làm <strong>một lần</strong>:</p><ol>' +
        '<li>Đóng ETABS.</li><li>Nhấp chuột phải ' + dk + ' → <strong>Run as administrator</strong>, đợi chạy xong.</li>' +
        '<li>Mở lại ETABS <strong>bình thường</strong> (không chọn Run as administrator) và mở mô hình.</li>' +
        '<li>Bấm Kiểm tra kết nối.</li></ol><p>Nếu vẫn báo lỗi này sau khi chạy RegisterETABS.exe, mở Chi tiết kỹ thuật và gửi lại nội dung.'],
      'het-gio': ['ETABS không phản hồi', 'Có thể ETABS đang mở một hộp thoại hoặc đang chạy phân tích. Đóng các hộp thoại trong ETABS, đợi ETABS rảnh rồi thử lại.'],
      'ket-noi': ['Không gắn được vào ETABS', 'Thử: đóng hết ETABS rồi mở lại một phiên; mở cả ETABS và ' + ct + ' cùng quyền (cùng chạy bình thường). ' +
        'Nếu vẫn lỗi, mở Chi tiết kỹ thuật bên dưới và gửi lại nội dung.']
    };
    return [r.goiY].concat(r.goiYThem || []).filter(function (m, i, ds) { return m && GOI_Y[m] && ds.indexOf(m) === i; })
      .map(function (m, i) {
        var g = GOI_Y[m];
        return '<div class="ghi-chu-lech"' + (i ? ' style="margin-top:10px"' : '') + '><h3>' + (i ? 'Thêm: ' : '') + g[0] + '</h3><p>' + g[1] + '</p></div>';
      }).join('');
  }

  function chiTietKyThuat(r) {
    return '<details class="more"><summary>Chi tiết kỹ thuật (gửi lại khi cần hỗ trợ)</summary>' +
      '<textarea class="in wide" rows="8" readonly>' + esc(JSON.stringify(r, null, 2)) + '</textarea></details>';
  }

  // Kết quả lệnh "kiem-tra": kết luận, lời khuyên, bảng bước, thông tin mô hình
  function ketQuaKiemTra(r, tenCt) {
    if (!r) return '';
    var t = r.thongTin || {};
    function dongTT(nhan, v) {
      if (v === undefined || v === null || v === '') return '';
      var hien = Array.isArray(v) ? (v.length ? v.join(', ') : '(không có)') : String(v);
      return '<tr><td>' + nhan + '</td><td>' + esc(hien) + '</td></tr>';
    }
    function coKhong(v) { return v === true ? 'Có' : v === false ? 'Không' : null; }
    var thu = (r.thuHam || []).map(function (h) {
      return '<tr><td class="c">' + badge(h.ok) + '</td><td class="nowrap">' + esc(h.ten) + '</td><td>' + esc(h.ok ? h.ketQua : h.loi + (h.hresult ? ' (' + h.hresult + ')' : '')) + '</td></tr>';
    }).join('');
    return '<section class="card"><h2>Kết quả kiểm tra kết nối</h2>' +
      '<div class="ket-luan-lon ' + (r.ok ? 'ok' : 'fail') + '">' + (r.ok ? 'Đã kết nối được ETABS' : 'Chưa kết nối được: ' + esc(r.loi || '')) + '</div>' +
      (r.ok ? '' : goiY(r, tenCt)) + bangBuoc(r) +
      '<div class="table-wrap"><table class="tbl compact"><tbody>' +
      dongTT('Phiên bản ETABS', t.etabsPhienBan) + dongTT('Phiên bản API', t.apiPhienBan) +
      dongTT('File mô hình đang mở', t.fileMoHinh || (r.ok ? '(mô hình chưa lưu)' : null)) + dongTT('Đơn vị hiện tại', t.donVi) +
      dongTT('Mô hình đang khóa (đã chạy phân tích)', t.moHinhKhoa === undefined ? null : (t.moHinhKhoa ? 'Có' : 'Không')) +
      dongTT('Số điểm / thanh / vùng', t.soDiem == null ? null : t.soDiem + ' / ' + t.soThanh + ' / ' + t.soVung) +
      dongTT('Load pattern', t.loadPatterns) + dongTT('Thư viện API', t.dll ? t.dll + (t.dllDich ? ' (' + t.dllDich + ')' : '') : null) +
      dongTT('Cách gắn', t.cachKetNoi) + dongTT('ETABS chạy bằng quyền Administrator', coKhong(t.etabsAdmin)) +
      dongTT('Chương trình chạy bằng quyền Administrator', coKhong(t.chuongTrinhAdmin)) +
      dongTT('Cầu nối', r.cauNoi ? r.cauNoi + (r.ghiChuChay ? ' – ' + r.ghiChuChay : '') : null) + '</tbody></table></div>' +
      (thu && !r.ok ? '<h3>Thử từng hàm API</h3><div class="table-wrap"><table class="tbl compact"><tbody>' + thu + '</tbody></table></div>' : '') +
      chiTietKyThuat(r) + '</section>';
  }

  // Kết quả lệnh đăng ký / gỡ đăng ký giao diện
  function ketQuaDangKy(r) {
    if (!r) return '';
    var go = r.lenh === 'go-dang-ky-giao-dien';
    return '<section class="card"><h2>' + (go ? 'Gỡ đăng ký giao diện ETABS' : 'Đăng ký giao diện ETABS') + '</h2>' +
      '<div class="ket-luan-lon ' + (r.ok ? 'ok' : 'fail') + '">' +
      (r.ok ? (go ? 'Đã gỡ đăng ký cho tài khoản này.' : 'Đã đăng ký. Đóng ETABS, mở lại, rồi bấm Kiểm tra kết nối.') : 'Chưa làm được: ' + esc(r.loi || '')) +
      '</div>' + (r.ok ? '' : goiY(r)) + bangBuoc(r) + '</section>';
  }

  // Gửi một lệnh cho cầu nối; luôn trả Promise<kết quả> (không ném lỗi)
  function chay(lenh, duLieu, opt) {
    opt = opt || {};
    if (!coChuongTrinh()) return Promise.resolve({ ok: false, lenh: lenh, loi: 'Chỉ chạy được trong chương trình .exe trên Windows.', buoc: [] });
    return Promise.resolve().then(function () {
      return globalThis.mctDesktop.etabs({ lenh: lenh, duongDanEtabs: String(opt.duongDanEtabs || '').trim(), thoiGianToiDa: opt.thoiGianToiDa || 90000, duLieu: duLieu });
    }).then(function (kq) {
      kq = kq || { ok: false, loi: 'Không nhận được kết quả.', buoc: [] };
      kq.lenh = kq.lenh || lenh;
      return kq;
    }, function (e) {
      return { ok: false, lenh: lenh, loi: e && e.message ? e.message : String(e), buoc: [] };
    });
  }

  CC1.etabs = { coChuongTrinh: coChuongTrinh, TEN_BUOC: TEN_BUOC, bangBuoc: bangBuoc, goiY: goiY, chiTietKyThuat: chiTietKyThuat,
    ketQuaKiemTra: ketQuaKiemTra, ketQuaDangKy: ketQuaDangKy, chay: chay };
})(globalThis.CC1 = globalThis.CC1 || {});
