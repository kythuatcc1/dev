// Giao diện module Tường vây – dựng trên khung dùng chung nen-tang/js/ha-tang.js (CC1.taoUngDung)
(function (TV, CC1) {
  'use strict';
  var U = CC1.ui, esc = U.esc, so = U.so;
  var C = TV.calc;

  var MUC = [
    { nhom: 'Chung' },
    { id: 'du-an', ma: '', ten: 'Thông tin dự án' },
    { nhom: 'Số liệu' },
    { id: 'vat-lieu', ma: '1', ten: 'Vật liệu & tường' },
    { id: 'thep', ma: '2', ten: 'Bố trí thép' },
    { id: 'plaxis', ma: '3', ten: 'Nội lực PLAXIS' },
    { id: 'etabs', ma: '4', ten: 'Lực dọc ETABS' },
    { nhom: 'Kết quả' },
    { id: 'ket-qua', ma: '5', ten: 'Kết quả kiểm tra' },
    { id: 'chi-tiet', ma: '6', ten: 'Chi tiết mặt cắt' },
    { id: 'doi-chieu', ma: '7', ten: 'Đối chiếu Excel ↔ TCVN 2018' }
  ];
  var R = function (app) { return app.kq || {}; };
  function soO(v, d, nguong) {
    return '<span' + (typeof v === 'number' && v > (nguong || 1) ? ' style="color:var(--fail-ink);font-weight:600"' : '') + '>' + so(v, d === undefined ? 3 : d) + '</span>';
  }
  function loiHtml(k) {
    return (k.loi && k.loi.length ? U.canhBao('fail', k.loi.map(esc).join('<br>')) : '') +
      (k.canhBao && k.canhBao.length ? U.canhBao('warn', k.canhBao.map(esc).join('<br>')) : '');
  }
  function sao(o) { return JSON.parse(JSON.stringify(o)); }
  var TRANG = {};

  // ---------------- Thông tin dự án ----------------
  TRANG['du-an'] = {
    tieuDe: 'Thông tin dự án',
    moTa: 'Thông tin in trên khung tiêu đề, trang bìa và trang ký của thuyết minh. Nội dung tính toán lấy từ các mục bên dưới.',
    nhap: function (app) {
      return U.the('Thông tin chung', '<div class="grid-2">' + app.oChu('duAn.ten', 'Dự án') + app.oChu('duAn.goiThau', 'Gói thầu') + app.oChu('duAn.diaDiem', 'Địa điểm') +
        app.oChu('duAn.hangMuc', 'Hạng mục') + app.oChu('duAn.tenTM', 'Tên thuyết minh') + app.oChu('duAn.moTa', 'Dòng phụ đề') + app.oChu('duAn.trangThai', 'Trạng thái hồ sơ (ô phải khung tiêu đề)') + '</div>') +
        U.the('Các đơn vị (trang ký)', '<div class="grid-2">' + app.oChu('duAn.chuDauTu', 'Chủ đầu tư') + app.oChu('duAn.tuVanGiamSat', 'Tư vấn giám sát') +
          app.oChu('duAn.nhaThau', 'Nhà thầu') + app.oChu('duAn.donViThamTra', 'Đơn vị thẩm tra') + '</div>') +
        U.the('Nội dung thuyết minh', app.oVan('thuyetMinh.tongQuan', 'Tổng quan công trình và tường vây (mỗi dòng một đoạn; để trống = tự điền)', 4) +
          app.oVan('thuyetMinh.coSo', 'Cơ sở tính toán bổ sung (báo cáo địa chất, bản vẽ, hồ sơ thiết kế biện pháp…)', 3) +
          app.oVan('thuyetMinh.ghiChuTai', 'Mô tả tải trọng, giai đoạn thi công đưa vào mô hình PLAXIS (để trống = bỏ qua)', 4) +
          '<p>' + app.oTick('thuyetMinh.phuLuc', 'Có phụ lục: bảng kiểm tra đủ mọi cao độ (khổ ngang)') + '</p>') +
        U.the('Lưu / mở dự án và xuất file', '<p class="hang-nut"><button type="button" class="btn" data-action="du-an-luu">Lưu dự án (.tv.json)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-mo">Mở dự án…</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-moi">Dự án mới</button></p>' +
          '<p class="hang-nut"><button type="button" class="btn" data-action="xuat-tm">Xuất thuyết minh (.docx)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="xuat-excel">Xuất bảng kết quả (.xlsx)</button></p>' +
          '<p class="hint">Ctrl+S: lưu dự án. Số liệu tự lưu trên máy này sau mỗi lần sửa. Khi mở file Word, chọn <strong>Yes</strong> để cập nhật mục lục.</p>');
    },
    ketQua: function () { return ''; }
  };

  // ---------------- Vật liệu & tường ----------------
  var MAC_BT = Object.keys(TV.data.betong2018);
  var MAC_THEP = Object.keys(TV.data.thep);
  TRANG['vat-lieu'] = {
    tieuDe: 'Vật liệu & tường',
    moTa: 'Mác bê tông, thép, hệ số triết giảm (bê tông đổ trong dung dịch), kích thước dải tường và các hệ số kiểm tra. Chế độ tính chọn theo TCVN 5574:2018 hoặc như Excel cũ.',
    nhap: function (app) {
      var s = app.state, excel = s.cheDo === 'excel';
      var cheDo = U.the('Chế độ tính', '<div class="params">' + app.oChon('cheDo', [{ v: 'tcvn', t: 'TCVN 5574:2018 (khuyến nghị)' }, { v: 'excel', t: 'Như Excel cũ (đối chiếu hồ sơ đã nộp)' }], 'Chế độ tính') + '</div>' +
        '<p class="hint">' + (excel
          ? 'Chế độ "như Excel": ξR theo TCVN 5574:2012, Qb,min = 0,6·Rbt·b·h0 và Qsw = √(2·Rbt·b·h0·qsw), cắt dùng Rbt chưa giảm, Eb nội suy theo Rb đã giảm, bảng vật liệu của Excel. Chỉ để đối chiếu – không dùng cho hồ sơ mới.'
          : 'Chế độ TCVN 5574:2018: ξR theo (31), lực cắt theo tiết diện nghiêng (89)–(92) với Qb,min = 0,5·Rbt·b·h0, kiểm tra dải nén (88), hàm lượng thép tối thiểu 0,1 %, bảng vật liệu theo Bảng 6, 7, 10.') + ' Xem mục 7 để so từng chỗ.</p>');
      var vl = U.the('Vật liệu', '<div class="params">' + app.oChon('vatLieu.macBT', (excel ? Object.keys(TV.data.betongExcel) : MAC_BT), 'Mác bê tông', '', '', false, true) +
        app.oChon('vatLieu.macThep', MAC_THEP, 'Mác thép', '', '', false, true) +
        app.oNhapSo('vatLieu.heSo', 'Hệ số triết giảm vật liệu', 'k', '', 'Nhân vào Rb, Rbt, Rb,ser, Rbt,ser (bê tông đổ trong dung dịch giữ thành); Eb giữ theo cấp bền') + '</div>');
      var tuong = U.the('Tường vây (dải tính)', '<div class="grid-2">' + app.oChu('tuong.ten', 'Tên / ký hiệu tường') + '</div><div class="params">' +
        app.oNhapSo('tuong.b', 'Bề rộng dải', 'b', 'mm') + app.oNhapSo('tuong.h', 'Chiều dày tường', 'h', 'mm') +
        app.oNhapSo('tuong.abv', 'Lớp bê tông bảo vệ đến mép thanh dọc', 'a_{bv}', 'mm', 'Nếu đo đến cốt đai thì cộng thêm đường kính đai') +
        app.oNhapSo('tuong.asp', 'Khoảng hở giữa hai lớp thép', 'a_{sp}', 'mm') + app.oNhapSo('tuong.cotDinh', 'Cao độ đỉnh tường', 'Z_{đ}', 'm') +
        app.oNhapSo('tuong.cotDay', 'Cao độ đáy tường', 'Z_{đáy}', 'm') + '</div>' +
        '<h3>Cốt thép đai / giằng ngang</h3><div class="params">' + app.oNhapSo('tuong.dai.phi', 'Đường kính', 'ϕ', 'mm') + app.oNhapSo('tuong.dai.buoc', 'Bước theo chiều cao', 's', 'mm') +
        app.oNhapSo('tuong.dai.buocNgang', 'Khoảng cách nhánh theo bề rộng', 's_{n}', 'mm', 'Số nhánh trên dải = b / s_n (Excel: 10a200 → 5 nhánh / m)') + '</div>');
      var tinh = U.the('Hệ số kiểm tra', '<div class="params">' + app.oNhapSo('tinh.nVuotTai', 'Hệ số vượt tải (nhân vào M, Q thiết kế)', 'n', '', 'Excel: 1,0; nứt dùng tải tiêu chuẩn') +
        app.oNhapSo('tinh.mDaiHan', 'Mô men dài hạn / toàn phần', 'M_{dh}/M', '', 'Excel: 0,7') +
        app.oNhapSo('tinh.aNgan', 'Giới hạn vết nứt ngắn hạn', '[a_{crc,ngắn}]', 'mm', 'Bảng 17: 0,3 (hạn chế thấm)') +
        app.oNhapSo('tinh.aDai', 'Giới hạn vết nứt dài hạn', '[a_{crc,dài}]', 'mm', 'Bảng 17: 0,2 (hạn chế thấm)') +
        '<p class="hang-nut" style="grid-column:1/-1"><span class="hint">Bảng 17 TCVN 5574:2018:</span> <button type="button" class="btn btn-ghost" data-action="nut-bang17" data-dk="tham">Hạn chế thấm (0,3 / 0,2 mm)</button> <button type="button" class="btn btn-ghost" data-action="nut-bang17" data-dk="thep">Bảo vệ cốt thép (0,4 / 0,3 mm)</button></p>' +
        app.oNhapSo('tinh.beta', 'Hệ số γ của Wpl = γ·Wred', 'γ', '', '(159): 1,3 cho tiết diện chữ nhật') +
        app.oNhapSo('tinh.phi2', 'Hệ số φ2 (thép có gân)', 'φ_{2}', '', '0,5') + app.oNhapSo('tinh.phi3', 'Hệ số φ3 (cấu kiện chịu uốn)', 'φ_{3}', '', '1,0') +
        app.oNhapSo('tinh.phi1Dai', 'Hệ số φ1 dài hạn', 'φ_{1,dài}', '', '1,4') + app.oNhapSo('tinh.epsRed', 'Biến dạng εb1,red', 'ε_{b1,red}', '', '0,0015 (169)') +
        app.oChon('tinh.phuongPhapCat', [{ v: 'nghieng', t: 'Tiết diện nghiêng (89)–(92), C từ h0 đến 2h0' }, { v: 'don-gian', t: 'Điều kiện đơn giản (93)–(95), thiên về an toàn' }], 'Cách tính lực cắt (chế độ TCVN)') + '</div>' +
        '<p>' + app.oTick('tinh.xetN', 'Kể lực dọc N vào kiểm tra nứt (Mcrc, σs) – như Excel') + '</p>' +
        '<p>' + app.oTick('tinh.daoDauM', 'Đổi dấu mô men Plaxis (mặc định: M dương = kéo mặt ngoài tường, phía đất)') + '</p>');
      return cheDo + vl + tuong + tinh;
    },
    ketQua: function (app) {
      var k = R(app), vl = k.vl;
      if (!vl) return loiHtml(k);
      return loiHtml(k) + U.the('Đặc trưng vật liệu dùng để tính', U.bang(['Đại lượng', 'Giá trị', 'Đơn vị'], [
        ['Rb (đã nhân hệ số)', so(vl.Rb, 2), 'MPa'], ['Rbt (đã nhân hệ số)', so(vl.Rbt, 3), 'MPa'], ['Rb,ser', so(vl.RbSer, 2), 'MPa'], ['Rbt,ser', so(vl.RbtSer, 3), 'MPa'],
        ['Eb (tiết diện chưa nứt)', so(vl.EbNut, 0), 'MPa'], ['Rs / Rsw / Rs,ser', so(vl.Rs, 0) + ' / ' + so(vl.Rsw, 0) + ' / ' + so(vl.RsSer, 0), 'MPa'], ['Es', so(vl.Es, 0), 'MPa'],
        ['ξR', so(vl.xiR, 4), ''], ['Asw (mọi nhánh trong một mặt cắt)', so(k.Asw, 1), 'mm²']], { canhTrai: [0] }));
    }
  };

  // ---------------- Bố trí thép ----------------
  function bangThepNhap(app, mat, tieuDe) {
    var ds = app.state.thep[mat];
    var hang = ds.map(function (d, i) {
      return [String(i + 1), app.oSoBang('thep.' + mat + '.' + i + '.z', 'Cao độ đỉnh vùng', 90), app.oChuBang('thep.' + mat + '.' + i + '.l1', 'Lớp 1', 110), app.oChuBang('thep.' + mat + '.' + i + '.l2', 'Lớp 2', 110),
        '<button type="button" class="btn-x" data-action="xoa-dong" data-ds="thep.' + mat + '" data-i="' + i + '" aria-label="Xoá dòng"' + (ds.length <= 1 ? ' disabled' : '') + '>✕</button>'];
    });
    return U.the(tieuDe, U.bang(['STT', 'Cao độ đỉnh vùng (m)', 'Lớp 1', 'Lớp 2', ''], hang, { lop: 'tbl-nhap', canhTrai: [0] }) +
      '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="thep.' + mat + '">Thêm vùng</button></p>');
  }
  TRANG.thep = {
    tieuDe: 'Bố trí thép',
    moTa: 'Mỗi dòng là một vùng bố trí thép, bắt đầu từ cao độ ghi ở cột 2 và kéo dài tới cao độ của dòng kế tiếp (dòng cuối kéo tới đáy tường). Cách ghi: T28a100 = ϕ28 khoảng cách 100 mm; lớp 2 để trống nếu chỉ một lớp. Mặt ngoài là mặt tiếp xúc với đất.',
    nhap: function (app) {
      return bangThepNhap(app, 'ngoai', 'Thép mặt ngoài tường (mặt tiếp xúc với đất)') + bangThepNhap(app, 'trong', 'Thép mặt trong tường (mặt không tiếp xúc với đất)');
    },
    ketQua: function (app) {
      var k = R(app);
      if (!k.vung) return loiHtml(k);
      function bangVung(vung, ten) {
        return U.the('Khả năng chịu lực – ' + ten, U.bang(['Từ cao độ (m)', 'Thép', 'A_{s} (cm²/m)', 'a (mm)', 'h_{0} (mm)', 'μ (%)', 'M_{Rd} (kN.m/m)', 'Q_{Rd} (kN/m)'],
          vung.map(function (v) { return [so(v.z, 2), esc(v.l1 + (v.l2 ? ' + ' + v.l2 : '')), so(v.As / 100, 2), so(v.a, 1), so(v.h0, 1), so(v.rho, 3), so(v.M, 1) + (v.hanChe ? ' *' : ''), so(v.Q, 0)]; }),
          { canhTrai: [1] }) + (vung.some(function (v) { return v.hanChe; }) ? '<p class="hint">* x > ξR·h0: mô men tính theo x = ξR·h0.</p>' : ''));
      }
      return loiHtml(k) + bangVung(k.vung.ngoai, 'mặt ngoài') + bangVung(k.vung.trong, 'mặt trong') +
        '<p class="hint">Cách tính lực cắt: ' + esc((k.vung.ngoai[0] && k.vung.ngoai[0].cat && k.vung.ngoai[0].cat.cach) || '') + '. Mô men chỉ kể cốt chịu kéo (bỏ qua cốt nén và lực dọc – thiên về an toàn khi nén).</p>';
    }
  };

  // ---------------- Plaxis ----------------
  var P = { dangChay: '', ketQua: null, loi: null };
  function veLai(app, trang) { if (app.trang === trang) app.ve(); }
  function loiPlaxisHtml(r) {
    var g = {
      'thieu-plxscripting': ['Python chưa có thư viện plxscripting', 'Dùng Python kèm PLAXIS (thường ở <code>C:\\ProgramData\\Bentley\\Geotechnical\\PLAXIS Python Distribution V2\\python\\python.exe</code>, nhập vào ô "Đường dẫn Python") hoặc cài <code>pip install plxscripting</code>.'],
      'khong-ket-noi': ['Không nối được PLAXIS Output', 'Mở <strong>PLAXIS Output</strong> của dự án, vào menu <em>Expert → Configure remote scripting server</em>, bật máy chủ và ghi lại cổng (mặc định 10001) và mật khẩu rồi nhập vào đây. Cổng của Input (10000) và Output (10001) khác nhau.'],
      'chua-mo-output': ['PLAXIS Output chưa có kết quả', 'Tính xong các giai đoạn trong Input rồi bấm <em>View calculation results</em> để mở Output của dự án, sau đó thử lại.'],
      'phien-ban': ['Tên kiểu kết quả khác với phiên bản PLAXIS đang dùng', 'Cầu nối thử Nx2D, Q2D, M2D (PLAXIS 2D CONNECT V22+). Gửi lại "Chi tiết kỹ thuật" để chỉnh theo phiên bản của bạn.'],
      'thieu-python': ['Không tìm thấy Python', 'Cài Python 3 (hoặc dùng Python kèm PLAXIS) và nhập đường dẫn python.exe vào ô bên trên.']
    }[r.goiY];
    var them = r.goiY === 'thieu-plxscripting' ? '<p>Đã thử: <code>' + esc((r.daThuPython || [r.python]).join('</code>, <code>')) + '</code>.</p><p>Cách nhanh nhất: mở Command Prompt và chạy <code>"' + esc(r.python || 'py') + '" -m pip install plxscripting</code> (cần mạng), hoặc nhập đường dẫn <code>python.exe</code> kèm PLAXIS vào ô "Đường dẫn python.exe" (tìm bằng Everything / tìm file python.exe trong thư mục <code>C:\\ProgramData\\Bentley</code> hoặc thư mục cài PLAXIS).</p>' : '';
    return '<div class="ket-luan-lon fail">' + esc(r.loi || 'Lỗi') + '</div>' + them + (g ? '<div class="ghi-chu-lech"><h3>' + g[0] + '</h3><p>' + g[1] + '</p></div>' : '') +
      '<details class="more"><summary>Chi tiết kỹ thuật (gửi lại khi cần hỗ trợ)</summary><textarea class="in wide" rows="8" readonly>' + esc(JSON.stringify(r, null, 2)) + '</textarea></details>';
  }
  function chayPlaxis(app, action, giaiDoan, xong) {
    if (P.dangChay) return;
    var dt = globalThis.mctDesktop;
    if (!dt || !dt.plaxis) { window.alert('Kết nối PLAXIS chỉ có trong chương trình .exe. Dùng "Nhập bảng PLAXIS" bên dưới.'); return; }
    var s = app.state.plaxis;
    P.dangChay = action; veLai(app, 'plaxis');
    dt.plaxis({ lenh: 'doc', host: s.host, cong: Number(s.cong) || 10001, matKhau: s.matKhau, python: s.python, giaiDoan: giaiDoan, thoiGianToiDa: 10 * 60 * 1000 }).then(function (r) {
      P.dangChay = ''; P.loi = r.ok ? null : r;
      if (r.ok) xong(r);
      veLai(app, 'plaxis');
    }, function (e) { P.dangChay = ''; P.loi = { ok: false, loi: e.message }; veLai(app, 'plaxis'); });
  }
  function ketNapPlaxis(app, rows, nguon) {
    app.state.soLieu.rows = rows; app.state.soLieu.nguonPlaxis = nguon;
    app.datTrangThai('Đã nhận ' + rows.length + ' nút nội lực PLAXIS (' + nguon + ')');
    app.capNhat(true);
  }
  TRANG.plaxis = {
    tieuDe: 'Nội lực PLAXIS',
    moTa: 'Lấy N, Q, M của tấm (Plate) tường vây từ PLAXIS 2D Output (bao trị tuyệt đối các giai đoạn đã chọn), hoặc nhập bảng xuất từ Output. Quy ước: lực dọc nén âm; M dương = kéo mặt ngoài.',
    nhap: function (app) {
      var s = app.state.plaxis, kq = s.ketQua, ban = !!P.dangChay, dt = !!(globalThis.mctDesktop && globalThis.mctDesktop.plaxis);
      var nut = function (a, t, dang, lop) { return '<button type="button" class="btn' + (lop ? ' ' + lop : '') + '" data-action="' + a + '"' + (ban ? ' disabled' : '') + '>' + (P.dangChay === a ? dang : t) + '</button>'; };
      var truc = dt ? U.the('Cách 1: kết nối trực tiếp PLAXIS 2D Output (cần Python có plxscripting)', '<ol><li>Mở dự án trong PLAXIS, tính xong và mở <strong>Output</strong>.</li>' +
        '<li>Trong Output: <em>Expert → Configure remote scripting server</em>, bật máy chủ, ghi cổng và mật khẩu.</li><li>Nhập vào đây rồi bấm <strong>Đọc giai đoạn</strong>.</li></ol>' +
        '<div class="grid-2">' + app.oChu('plaxis.host', 'Máy chủ (thường là localhost)') + '</div><div class="params">' + app.oNhapSo('plaxis.cong', 'Cổng Output', '', '') +
        '</div><div class="grid-2">' + app.oChu('plaxis.matKhau', 'Mật khẩu máy chủ (nếu có)') + app.oChu('plaxis.python', 'Đường dẫn python.exe (để trống = tự tìm)') + '</div>' +
        '<p class="hang-nut">' + nut('plaxis-doc', 'Đọc giai đoạn và tấm', 'Đang đọc…', 'btn-ghost') + nut('plaxis-lay-hien-tai', 'Lấy bao của giai đoạn đang chọn trong Output', 'Đang lấy…') + '</p>' +
        '<p class="hint">"Giai đoạn đang chọn" là phase đang hiển thị trong PLAXIS Output; lấy N, Q, M cùng bao min / max PLAXIS tính cho phase đó (tấm đầu tiên – đổi tấm ở bước 2).</p>') :
        '';
      var cach2 = U.the(dt ? 'Hoặc cách 2: chạy script trong PLAXIS (không cần Python)' : '1. Lấy từ PLAXIS bằng script (không cần Python)', '<ol><li>Bấm <strong>Tải script</strong> để lưu file <code>lay-noi-luc-plaxis.py</code>.</li>' +
        '<li>Trong PLAXIS Output: <em>Expert → Run Python script…</em> → chọn file vừa tải. Script xuất mọi tấm, mọi giai đoạn ra <code>Documents\\plaxis-noi-luc.json</code>.</li>' +
        '<li>Bấm <strong>Mở file kết quả PLAXIS</strong>, chọn file đó, rồi chọn tấm và giai đoạn bên dưới.</li></ol>' +
        '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="plaxis-tai-script">Tải script (.py)</button>' +
        '<button type="button" class="btn" data-action="plaxis-mo-json">Mở file kết quả PLAXIS (.json)…</button></p>');
      var chon = '';
      if (kq && kq.giaiDoan && (dt || kq.tuFile)) {
        chon = U.the('2. Chọn tấm và giai đoạn', '<div class="params">' + app.oChon('plaxis.tam', kq.tam.map(function (t, i) { return { v: i, t: t.ten }; }), 'Tấm (Plate) tường vây', '', '', true, false) + '</div>' +
          '<div class="ds-tick">' + kq.giaiDoan.map(function (g) {
            return '<label class="tick"><input type="checkbox" data-action="plaxis-chon" data-ma="' + esc(g.ma) + '"' + (s.chon.indexOf(g.ma) >= 0 ? ' checked' : '') + '> ' + esc(g.ten) +
              (g.ten !== g.ma ? ' <span class="muted">(' + esc(g.ma) + ')</span>' : '') + '</label>';
          }).join('') + '</div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="plaxis-chon-het">Chọn hết</button> ' + nut('plaxis-lay', 'Lấy nội lực các giai đoạn đã chọn', 'Đang lấy nội lực…') + '</p>' +
          '<p class="hint">Chỉ chọn các giai đoạn thi công cần kiểm tra (bỏ giai đoạn khởi tạo, giai đoạn an toàn). Nội lực lấy bao: M, Q, N lớn nhất / nhỏ nhất theo từng nút.</p>');
      }
      var dan = U.the('Nhập bảng PLAXIS (dán hoặc mở file)', '<p>Dán bảng xuất từ Output (<em>Structural forces in plates → Table → copy</em>): cột Y, N, N_min, N_max, Q, Q_min, Q_max, M, M_min, M_max như sheet "Plaxis" của Excel. Có thể chỉ có cột Y, N, Q, M.</p>' +
        app.oVan('plaxis.bangDan', 'Bảng dán từ PLAXIS', 6) + '<p class="hang-nut"><button type="button" class="btn" data-action="plaxis-ap-dung-bang">Áp dụng bảng dán</button>' +
        '<button type="button" class="btn btn-ghost" data-action="plaxis-mo-file">Mở file (.txt, .csv)…</button>' +
        '<button type="button" class="btn btn-ghost" data-action="plaxis-mau">Nạp số liệu mẫu MD3-1 (80 nút)</button></p>');
      return truc + cach2 + chon + dan;
    },
    ketQua: function (app) {
      var rows = app.state.soLieu.rows, html = P.loi ? U.the('Không lấy được từ PLAXIS', loiPlaxisHtml(P.loi)) : '';
      if (!rows.length) return html + U.canhBao('warn', 'Chưa có nội lực PLAXIS. Lấy từ Output, dán bảng hoặc nạp số liệu mẫu.');
      var mx = function (f) { return Math.max.apply(null, rows.map(f)); }, mn = function (f) { return Math.min.apply(null, rows.map(f)); };
      return html + U.the('Nội lực đã nhận – ' + esc(app.state.soLieu.nguonPlaxis), U.bang(['Đại lượng', 'Nhỏ nhất', 'Lớn nhất', 'Đơn vị'], [
        ['Cao độ Y', so(mn(function (r) { return r.z; }), 2), so(mx(function (r) { return r.z; }), 2), 'm'], ['M', so(mn(function (r) { return r.Mmin; }), 1), so(mx(function (r) { return r.Mmax; }), 1), 'kN.m/m'],
        ['Q', so(mn(function (r) { return r.Qmin; }), 1), so(mx(function (r) { return r.Qmax; }), 1), 'kN/m'], ['N (nén âm)', so(mn(function (r) { return r.Nmin; }), 1), so(mx(function (r) { return r.Nmax; }), 1), 'kN/m']], { canhTrai: [0] }) +
        '<p class="hint">' + rows.length + ' nút.</p>');
    }
  };

  // ---------------- ETABS ----------------
  var E = { dangChay: '', kiemTra: null, lay: null, loi: '' };
  function veLaiEtabs(app) { veLai(app, 'etabs'); }
  function chayEtabs(app, action, lenh, duLieu, thoiGian, xong) {
    if (E.dangChay) return;
    E.dangChay = action; veLaiEtabs(app);
    CC1.etabs.chay(lenh, duLieu, { duongDanEtabs: app.state.etabs.duongDan, thoiGianToiDa: thoiGian }).then(function (kq) { E.dangChay = ''; xong(kq); veLaiEtabs(app); });
  }
  function tinhLaiN(app) {   // từ kết quả ETABS đã lưu + lựa chọn pier / tổ hợp / bề rộng → lực dọc kN/m theo cao độ
    var e = app.state.etabs, kq = e.ketQua;
    if (!kq || !kq.luc) return;
    try {
      app.state.soLieu.etabsN = C.luaChonEtabs(kq, { rong: Number(e.rongPier) || 1, pier: e.chonPier, toHop: e.cachToHop === 'chon' ? e.chonToHop : [] });
      app.state.soLieu.nguonEtabs = 'ETABS – ' + (e.chonPier.length ? e.chonPier.join(', ') : 'mọi pier') + ' – ' + (e.cachToHop === 'chon' ? e.chonToHop.length + ' tổ hợp' : 'mọi tổ hợp');
      E.loi = '';
    } catch (er) { app.state.soLieu.etabsN = []; E.loi = er.message; }
  }
  function nutE(action, t, dang, lop) { var b = !!E.dangChay; return '<button type="button" class="btn' + (lop ? ' ' + lop : '') + '" data-action="' + action + '"' + (b ? ' disabled' : '') + '>' + (E.dangChay === action ? dang : t) + '</button>'; }
  TRANG.etabs = {
    tieuDe: 'Lực dọc ETABS',
    moTa: 'Lấy lực dọc P của tường vây (Pier Force) theo cao độ từ ETABS: chia cho bề rộng pier ra kN/m, lấy lớn nhất / nhỏ nhất trên các tổ hợp, ghép với cao độ PLAXIS (có thể nhập độ lệch cao độ giữa hai mô hình).',
    nhap: function (app) {
      var s = app.state.etabs, ds = s.danhSach || s.ketQua, coCt = CC1.etabs.coChuongTrinh();
      var truc = !coCt ? U.the('Kết nối ETABS chỉ có trong chương trình Windows', '<p>Bấm nút lấy thẳng từ ETABS cần chương trình <strong>.exe</strong> trên máy có ETABS v22/v23. Trên trình duyệt: dán bảng <em>Pier Forces</em> xuất từ ETABS (bên dưới).</p>') :
        U.the('1. Kết nối ETABS và đọc danh sách', '<p>Mở ETABS và mô hình có tường (shell) đã gán <em>Pier Label</em>; chạy phân tích. Bấm Kiểm tra kết nối rồi đọc danh sách.</p>' +
          '<div class="field field-wide"><label for="in-etabs.duongDan">Thư mục cài ETABS (để trống để tự tìm)</label><input class="in wide" type="text" id="in-etabs.duongDan" data-bind="etabs.duongDan" value="' + esc(s.duongDan || '') + '"></div>' +
          '<p class="hang-nut">' + nutE('etabs-kiem-tra', 'Kiểm tra kết nối', 'Đang kết nối…', 'btn-ghost') + nutE('etabs-doc', 'Đọc pier, tổ hợp, tầng', 'Đang đọc…', 'btn-ghost') + '</p>');
      var chon = '';
      if (coCt && ds && ds.pier) {
        var th = (ds.toHopCo || []).concat(ds.loadCase || []);
        chon = U.the('2. Chọn pier, tổ hợp và lấy lực dọc', '<h3>Pier (tường) của tường vây</h3><div class="ds-tick">' + ds.pier.map(function (p) {
          return '<label class="tick"><input type="checkbox" data-action="etabs-chon-pier" data-ten="' + esc(p) + '"' + (s.chonPier.indexOf(p) >= 0 ? ' checked' : '') + '> ' + esc(p) + '</label>';
        }).join('') + '</div><p class="hint">Không chọn pier nào = lấy mọi pier (cùng bề rộng).</p>' +
          '<div class="params">' + app.oChon('etabs.cachToHop', [{ v: 'tat-ca', t: 'Mọi tổ hợp tải trọng của mô hình' }, { v: 'chon', t: 'Chọn tổ hợp' }], 'Tổ hợp') + app.oNhapSo('etabs.rongPier', 'Bề rộng pier (chia P ra kN/m)', 'L', 'm') + '</div>' +
          (s.cachToHop === 'chon' ? '<div class="ds-tick">' + th.map(function (t) { return '<label class="tick"><input type="checkbox" data-action="etabs-chon-th" data-ten="' + esc(t) + '"' + (s.chonToHop.indexOf(t) >= 0 ? ' checked' : '') + '> ' + esc(t) + '</label>'; }).join('') + '</div>' : '') +
          '<p>' + app.oTick('etabs.chayPhanTich', 'Mô hình chưa có kết quả thì tự chạy phân tích') + '</p><p class="hang-nut">' + nutE('etabs-lay', 'Lấy lực dọc từ ETABS', 'Đang lấy lực dọc…') + '</p>');
      }
      var dan = U.the('Hoặc dán bảng Pier Forces xuất từ ETABS', '<p>ETABS: <em>Display → Show Tables → Wall Results → Pier Forces</em> → copy bảng (cột Story, Pier, Output Case, Location, P…). Cần danh sách tầng: mỗi dòng "Tên tầng, cao độ đỉnh tầng (m)", dòng cuối "Base, cao độ chân" (nếu có).</p>' +
        app.oVan('etabs.tangDan', 'Danh sách tầng (tên, cao độ đỉnh)', 4) + app.oVan('etabs.bangDan', 'Bảng Pier Forces', 6) +
        '<div class="params">' + app.oNhapSo('etabs.rongPier', 'Bề rộng pier', 'L', 'm') + '</div><p class="hang-nut"><button type="button" class="btn" data-action="etabs-ap-dung-bang">Áp dụng bảng dán</button></p>');
      var ghep = U.the('Ghép với PLAXIS', '<div class="params">' + app.oChon('etabs.nguonN', [{ v: 'bao', t: 'Bao của ETABS và PLAXIS (trị tuyệt đối lớn hơn)' }, { v: 'etabs', t: 'Chỉ dùng lực dọc ETABS' }, { v: 'plaxis', t: 'Chỉ dùng lực dọc PLAXIS' }], 'Nguồn lực dọc N') +
        app.oNhapSo('etabs.deltaZ', 'Độ lệch cao độ ETABS − PLAXIS', 'ΔZ', 'm', 'z ETABS = z PLAXIS + ΔZ (vd: 0 nếu cùng gốc cao độ)') + '</div>');
      return truc + chon + dan + ghep;
    },
    ketQua: function (app) {
      var html = '';
      if (E.kiemTra) html += CC1.etabs.ketQuaKiemTra(E.kiemTra, 'chương trình CC1 Tính toán');
      if (E.lay && !E.lay.ok) html += U.the('Không lấy được lực dọc', '<div class="ket-luan-lon fail">' + esc(E.lay.loi || '') + '</div>' + (E.lay.goiY ? CC1.etabs.goiY(E.lay, 'chương trình CC1 Tính toán') : '') + CC1.etabs.bangBuoc(E.lay));
      if (E.loi) html += U.canhBao('fail', esc(E.loi));
      var n = app.state.soLieu.etabsN;
      if (!n.length) return html + U.canhBao('info', 'Chưa có lực dọc ETABS – kiểm tra dùng lực dọc PLAXIS.');
      return html + U.the('Lực dọc tường theo cao độ – ' + esc(app.state.soLieu.nguonEtabs), U.bang(['Cao độ (m)', 'N nhỏ nhất (kN/m)', 'N lớn nhất (kN/m)'],
        n.map(function (x) { return [so(x.z, 2), so(x.Nmin, 1), so(x.Nmax, 1)]; })));
    }
  };

  // ---------------- Kết quả ----------------
  var hienKhongDat = false;
  TRANG['ket-qua'] = {
    tieuDe: 'Kết quả kiểm tra',
    moTa: 'Kiểm tra mô men, lực cắt (TCVN 5574:2018 mục 8.1) và bề rộng vết nứt (8.2.2) tại từng nút của tường vây.',
    nhap: function (app) {
      if (!app.state.hien3d) app.state.hien3d = { cheDo: 'max' };
      return (R(app).dong && R(app).dong.length ? U.the('Hình 3D tường vây (tô màu theo nút)', '<div class="params">' +
          app.oChon('hien3d.cheDo', [{ v: 'max', t: 'Tỷ số lớn nhất (uốn, nứt, cắt)' }, { v: 'uon', t: 'Mô men M/M_gh' }, { v: 'nut', t: 'Vết nứt a_crc/[a_crc]' }], 'Tô màu theo') + '</div>' +
          '<div data-h3d="tv" data-cao="520"></div>') : '') +
        '<p>' + '<label class="tick"><input type="checkbox" data-action="chi-khong-dat"' + (hienKhongDat ? ' checked' : '') + '> Chỉ hiện các cao độ không đạt</label></p>';
    },
    ketQua: function (app) {
      var k = R(app), t = k.tom;
      if (!k.dong || !k.dong.length) return loiHtml(k) + U.canhBao('warn', 'Chưa có nội lực – nhập ở mục 3.');
      var gh = app.state.tinh.aNgan;
      var tile = function (nhan, v, xau) { return '<div><div class="gt' + (xau ? ' fail' : '') + '">' + v + '</div><div class="nhan">' + nhan + '</div></div>'; };
      var cacThe = '<div class="the-so">' +
        tile('Mô men: tỷ số lớn nhất ngoài / trong', (t.uonNgoai ? so(t.uonNgoai.v, 2) : '–') + ' / ' + (t.uonTrong ? so(t.uonTrong.v, 2) : '–'), t.khongDatUon > 0) +
        tile('Lực cắt: tỷ số lớn nhất', t.cat ? so(t.cat.v, 2) : '–', t.khongDatCat > 0) + tile('Dải nén (88): tỷ số lớn nhất', t.daiNen ? so(t.daiNen.v, 2) : '–', t.daiNen && t.daiNen.v > 1) +
        tile('Nứt: acrc lớn nhất / giới hạn (ngoài, trong)', (t.nutNgoai ? so(t.nutNgoai.v, 2) : '0') + ' / ' + (t.nutTrong ? so(t.nutTrong.v, 2) : '0'), t.khongDatNut > 0) +
        tile('Số cao độ không đạt (uốn / cắt / nứt)', t.khongDatUon + ' / ' + t.khongDatCat + ' / ' + t.khongDatNut, !t.dat) + '</div>';
      var kl = U.canhBao(t.dat ? 'ok' : 'fail', t.dat ? 'Tường vây đạt khả năng chịu lực và điều kiện nứt tại mọi cao độ đã xét (' + t.soDong + ' nút).' :
        'Có cao độ KHÔNG ĐẠT – xem bảng bên dưới (tô đỏ). Chế độ tính: ' + (k.cheDo === 'excel' ? 'như Excel cũ' : 'TCVN 5574:2018') + '.');
      var hinh = '<div class="luoi-hinh">' + TV.hinh.boBieuDo(k, app.state.tuong.cotDay, gh, app.state.tinh.aDai).map(function (b) { return '<div class="hinh">' + TV.hinh.bieuDo(Object.assign({ rong: 520, cao: 560 }, b)) + '</div>'; }).join('') + '</div>';
      var khongDat = function (o) {
        return (o.tyUonNgoai > 1) || (o.tyUonTrong > 1) || (o.tyCat > 1) || (o.tyDaiNen > 1) || (o.nutNgoai && o.nutNgoai.ketLuan === 'NOT OK') || (o.nutTrong && o.nutTrong.ketLuan === 'NOT OK');
      };
      var thanh = function (n, gt, gioiHan, mau) {   // ô bề rộng vết nứt có thanh màu tỷ lệ với acrc / [a] (như file Excel)
        if (!n || n.khongNut) return '<span class="muted">–</span>';
        var tl = Math.min(100, gt / gioiHan * 100);
        return '<div class="thanh' + (gt > gioiHan ? ' vuot' : '') + '" style="--w:' + tl.toFixed(0) + '%;--mau:' + mau + '"><span>' + so(gt, 3) + '</span></div>';
      };
      var tt = function (n) { return !n ? '–' : n.khongNut ? '<span class="muted">Không nứt</span>' : '<strong class="' + (n.ketLuan === 'NOT OK' ? 'vuot-chu' : '') + '">Nứt</strong>'; };
      var gd = app.state.tinh.aDai, CAM = 'rgba(237,125,49,.55)', XANH = 'rgba(91,155,213,.55)';
      var ds = k.dong.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return b[0].z - a[0].z || a[1] - b[1]; }).map(function (e) { return e[0]; })
        .filter(function (o) { return !hienKhongDat || khongDat(o); });
      var hang = ds.map(function (o) {
        var nn = o.nutNgoai, nt = o.nutTrong;
        return [so(o.z, 3), so(o.MuNgoai, 1), so(o.MRngoai, 0), soO(o.tyUonNgoai, 2), so(o.MuTrong, 1), so(o.MRtrong, 0), soO(o.tyUonTrong, 2), so(o.Qu, 0), so(o.QR, 0), soO(o.tyCat, 2), so(o.N, 0),
          tt(nn), thanh(nn, nn && nn.aNgan, gh, CAM), thanh(nn, nn && nn.aDai, gd, CAM), tt(nt), thanh(nt, nt && nt.aNgan, gh, XANH), thanh(nt, nt && nt.aDai, gd, XANH), U.nhanKl(!khongDat(o))];
      });
      return loiHtml(k) + kl + cacThe + U.the('Biểu đồ', hinh) + U.the('Kết quả theo cao độ (' + ds.length + ' / ' + k.dong.length + ' nút)', U.bang(
        ['Cao độ', 'M<sub>ngoài</sub>', 'M<sub>Rd</sub>', 'M/ M<sub>Rd</sub>', 'M<sub>trong</sub>', 'M<sub>Rd</sub>', 'M/ M<sub>Rd</sub>', 'Q', 'Q<sub>Rd</sub>', 'Q/ Q<sub>Rd</sub>', 'N', 'Mặt ngoài', 'a<sub>crc</sub> ngắn', 'a<sub>crc</sub> dài', 'Mặt trong', 'a<sub>crc</sub> ngắn', 'a<sub>crc</sub> dài', 'KL'],
        hang, { lop: 'tbl-kq', donVi: ['(m)', 'kN.m/m', 'kN.m/m', '', 'kN.m/m', 'kN.m/m', '', 'kN/m', 'kN/m', '', 'kN/m', '', '(mm)', '(mm)', '', '(mm)', '(mm)', ''], canhTrai: [11, 14] }) +
        '<p class="hint">Thanh màu trong ô a<sub>crc</sub>: độ dài tỷ lệ với a<sub>crc</sub> / giới hạn (ngắn hạn ' + so(gh, 2) + ' mm, dài hạn ' + so(gd, 2) + ' mm) (cam: mặt ngoài, xanh: mặt trong; thanh đầy và chữ đỏ khi vượt giới hạn).</p>');
    }
  };

  // ---------------- Chi tiết mặt cắt bất lợi ----------------
  TRANG['chi-tiet'] = {
    tieuDe: 'Chi tiết mặt cắt',
    moTa: 'Các bước kiểm tra nứt tại cao độ chọn (mặc định: cao độ có bề rộng vết nứt lớn nhất).',
    nhap: function (app) {
      var k = R(app); if (!k.dong || !k.dong.length) return '';
      return '<div class="params">' + app.oChon('chiTiet.mat', [{ v: 'ngoai', t: 'Mặt ngoài chịu kéo' }, { v: 'trong', t: 'Mặt trong chịu kéo' }], 'Mặt kiểm tra') +
        app.oChon('chiTiet.i', [{ v: -1, t: 'Cao độ bất lợi nhất (acrc lớn nhất)' }].concat(k.dong.map(function (o, i) { return { v: i, t: so(o.z, 3) + ' m' }; })), 'Cao độ', '', '', true) + '</div>';
    },
    ketQua: function (app) {
      var k = R(app); if (!k.dong || !k.dong.length) return loiHtml(k);
      var cd = app.state.chiTiet || { mat: 'ngoai', i: -1 }, f = cd.mat === 'trong' ? 'nutTrong' : 'nutNgoai', idx = Number(cd.i);
      if (!(idx >= 0)) { var m = -1; k.dong.forEach(function (o, i) { var n = o[f]; if (n && !n.khongNut && n.aNgan > m) { m = n.aNgan; idx = i; } }); if (!(idx >= 0)) idx = 0; }
      var o = k.dong[idx], n = o[f]; if (!n) return U.canhBao('warn', 'Không có kết quả nứt tại cao độ này.');
      var t = app.state.tinh;
      var dong = function (a, b, c, d) { return [a, b, c, d]; };
      return U.the('Cao độ ' + so(o.z, 3) + ' m – ' + (f === 'nutTrong' ? 'mặt trong' : 'mặt ngoài') + ' chịu kéo', U.bang(['Đại lượng', 'Ký hiệu', 'Giá trị', 'Đơn vị'], [
        dong('Mô men tiêu chuẩn toàn phần', 'M', so(n.M, 1), 'kN.m/m'), dong('Mô men dài hạn', 'M_{dh}', so(n.Mdh, 1), 'kN.m/m'), dong('Lực dọc (nén dương)', 'N', so(n.N, 1), 'kN/m'),
        dong('Cốt kéo / cốt nén', 'A_{s} / A\'_{s}', so(n.As, 0) + ' / ' + so(n.Asn, 0), 'mm²/m'), dong('Mô men hình thành vết nứt', 'M_{crc}', so(n.Mcrc, 1) + ' (' + n.trangThai + ')', 'kN.m/m'),
        dong('Khoảng cách vết nứt cơ sở', 'L_{s}', so(n.Ls, 0), 'mm'), dong('Hệ số quy đổi cốt thép', 'α_{s1}', so(n.alphaS, 3), ''), dong('Chiều cao vùng nén (chỉ M)', 'x_{M}', so(n.xM, 1), 'mm'),
        dong('Ứng suất cốt thép toàn tải', 'σ_{s}', so(n.sigma, 1), 'MPa'), dong('Hệ số ψ_{s} toàn tải', 'ψ_{s}', so(n.psi, 3), ''),
        dong('Ứng suất cốt thép tải dài hạn', 'σ_{s,dh}', so(n.sigmaDh, 1), 'MPa'), dong('Hệ số ψ_{s} dài hạn', 'ψ_{s,dh}', so(n.psiDh, 3), ''),
        dong('Bề rộng vết nứt', 'a_{crc,1}', so(n.a1, 4), 'mm (dài hạn, φ1 = ' + t.phi1Dai + ')'), dong('', 'a_{crc,2}', so(n.a2, 4), 'mm (toàn tải, ngắn hạn)'), dong('', 'a_{crc,3}', so(n.a3, 4), 'mm (tải dài hạn, ngắn hạn)'),
        dong('Bề rộng vết nứt ngắn hạn', 'a_{crc,1}+a_{crc,2}−a_{crc,3}', so(n.aNgan, 4) + ' / ' + so(t.aNgan, 2), 'mm'), dong('Bề rộng vết nứt dài hạn', 'a_{crc,1}', so(n.aDai, 4) + ' / ' + so(t.aDai, 2), 'mm'),
        dong('Kết luận', '', n.ketLuan, '')].map(function (r) { return [esc(r[0]), r[1].replace(/[_]\{([^}]*)\}/g, '<sub>$1</sub>'), r[2], esc(r[3])]; }), { canhTrai: [0, 3] }) +
        '<p class="hint">Công thức: Mcrc = γ·Wred·Rbt,ser ± N·ex (158–159); σs theo (172); ψs = 1 − 0,8·σs,crc/σs (175); acrc,i = φ1·φ2·φ3·ψs·σs/Es·Ls (166); acrc = acrc,1 + acrc,2 − acrc,3 (157).</p>');
    }
  };

  // ---------------- Đối chiếu Excel ↔ TCVN 2018 ----------------
  var DS_LOI = [
    ['Lực cắt', 'Qb,min dùng 0,6·Rbt·b·h0; TCVN 5574:2018 (90), (94) dùng 0,5·Rbt·b·h0.', 'quan-trong'],
    ['Lực cắt', 'Qb + Qsw = √(2·Rbt·b·h0·qsw) + 0,6·Rbt·b·h0 – không phải (89)–(92), sai thứ nguyên (h0 chỉ bậc 1, đúng khi h0 = 1 m). Với T28 mặt ngoài cho 1892 kN, theo (89)–(92) với cùng Rbt: 1693 kN.', 'quan-trong'],
    ['Hệ số 0,7', 'Mô men dùng Rb×0,7, nhưng lực cắt dùng Rbt chưa giảm; sheet nứt giảm Rb,ser, Rbt,ser; ξR tính với Rb chưa giảm.', 'quan-trong'],
    ['ξR', 'Công thức TCVN 5574:2012 (ω = 0,85 − 0,008·Rb, σsc,u = 400); 2018 dùng (31): ξR = 0,8/(1 + εs,el/εb2) = 0,4934 (Excel 0,4952).', 'nho'],
    ['Eb', 'Sheet nứt dùng Ebtn nội suy theo Rb×0,7 (29150 MPa); 8.2.2.2.5 dùng Eb của cấp bền (34500 MPa).', 'trung-binh'],
    ['Bảng vật liệu', 'Sheet Data có Rbt, Rbt,ser, Eb khác Bảng 6, 7, 10 của 2018 ở B15, B20…B60 (vd Rbt B45 = 1,45 thay vì 1,50); B35 đúng.', 'trung-binh'],
    ['Cột "Lực cắt"', 'Cột I trong sheet thép lệch một dòng (I25 chỉ có Qsw, I26 = Qb+Qsw của dòng 25…); chart helper cột AB dùng cố định att của dòng 12.', 'trung-binh'],
    ['Sheet nứt', 'Từ dòng 99 trở xuống (z ≤ −19,85 m) công thức cũ: ψs = 1 − 0,8·Mcrc/M, σs ≤ Rs (435), αs dài hạn = Es/(Rb,ser/0,0024) – không thống nhất với 65 dòng trên.', 'quan-trong'],
    ['Lực dọc', 'Cột N_min của sheet nứt là số dán cứng (dòng đầu 0 trong khi Plaxis −49,5 kN/m); cập nhật Plaxis mà quên dán lại sẽ dùng N cũ.', 'trung-binh'],
    ['Thiếu kiểm tra', 'Chưa có dải nén giữa các tiết diện nghiêng (88): Q ≤ 0,3·Rb·b·h0 và hàm lượng thép tối thiểu 0,1 % (10.3.3.1).', 'nho'],
    ['Ghi chú', 'Tiêu đề thép "D800", nứt "D1000" nhưng tính b = h = 1 m; ô "Hạng mục" ghi "Móng cọc cẩu tháp CT1"; macro Timdientich tham chiếu sheet "DW" không còn.', 'nho']
  ];
  TRANG['doi-chieu'] = {
    tieuDe: 'Đối chiếu Excel ↔ TCVN 5574:2018',
    moTa: 'So kết quả hai chế độ trên cùng số liệu và liệt kê các chỗ bảng tính Excel gốc chưa đúng tiêu chuẩn mới (đã đối chiếu bản TCVN 5574:2018 gốc).',
    nhap: function () { return ''; },
    ketQua: function (app) {
      var s2 = sao(app.state), nhap = { rows: app.state.soLieu.rows, etabsN: app.state.soLieu.etabsN };
      var a, b;
      s2.cheDo = 'excel'; try { s2.vatLieu.macBT = TV.data.betongExcel[s2.vatLieu.macBT] ? s2.vatLieu.macBT : 'B35'; a = C.tinhTatCa(s2, nhap); } catch (e) { a = { loi: [e.message] }; }
      s2.cheDo = 'tcvn'; try { b = C.tinhTatCa(s2, nhap); } catch (e) { b = { loi: [e.message] }; }
      var html = '';
      if (a.vung && b.vung) {
        var hang = [];
        ['ngoai', 'trong'].forEach(function (mat) {
          a.vung[mat].forEach(function (v, i) {
            var w = b.vung[mat][i];
            hang.push([(mat === 'ngoai' ? 'Ngoài ' : 'Trong ') + (i + 1) + ' (' + esc(v.l1 + (v.l2 ? '+' + v.l2 : '')) + ')', so(v.M, 1), so(w.M, 1), so(v.cat && v.cat.Qb, 0) + ' + ' + so(v.cat && v.cat.Qsw, 0), so(v.Q, 0), so(w.cat && w.cat.Qb, 0) + ' + ' + so(w.cat && w.cat.Qsw, 0), so(w.Q, 0)]);
          });
        });
        html += U.the('Khả năng chịu lực từng vùng thép', U.bang(['Vùng', 'M<sub>Rd</sub> Excel', 'M<sub>Rd</sub> 2018', 'Qb + Qsw Excel', 'Q<sub>Rd</sub> Excel', 'Qb + Qsw 2018', 'Q<sub>Rd</sub> 2018'], hang, { canhTrai: [0], donVi: ['', 'kN.m/m', 'kN.m/m', 'kN/m', 'kN/m', 'kN/m', 'kN/m'] }) +
          '<p class="hint">ξR: Excel ' + so(a.vl.xiR, 4) + ' – 2018 ' + so(b.vl.xiR, 4) + '. Excel ghi Rbt chưa giảm khi tính cắt.</p>');
        if (a.tom && b.tom && a.dong.length) {
          html += U.the('Số cao độ không đạt', U.bang(['Chế độ', 'Uốn', 'Cắt', 'Nứt'], [['Như Excel', a.tom.khongDatUon, a.tom.khongDatCat, a.tom.khongDatNut], ['TCVN 5574:2018', b.tom.khongDatUon, b.tom.khongDatCat, b.tom.khongDatNut]], { canhTrai: [0] }));
        }
      } else html += loiHtml({ loi: (a.loi || []).concat(b.loi || []) });
      var mau = { 'quan-trong': 'Quan trọng', 'trung-binh': 'Trung bình', 'nho': 'Nhỏ' };
      return html + U.the('Các chỗ chưa đúng / cần lưu ý trong bảng tính Excel gốc', U.bang(['Mục', 'Nội dung', 'Mức'], DS_LOI.map(function (x) { return [esc(x[0]), esc(x[1]), mau[x[2]]]; }), { canhTrai: [0, 1, 2] }));
    }
  };

  // ---------------- Hành động ----------------
  function themDong(a, ds) { var m = a.state.thep[ds.split('.')[1]], c = m[m.length - 1]; return { z: Math.round(((Number(c.z) || 0) - 5) * 100) / 100, l1: c.l1, l2: c.l2 }; }
  function docTang(chuoi) {
    return String(chuoi || '').split(/\r?\n/).map(function (l) { return l.trim().split(/[\t;,]+|\s{2,}/); }).filter(function (p) { return p.length >= 2 && !isNaN(U.docSo(p[1])); })
      .map(function (p) { return { ten: p[0], cote: U.docSo(p[1]) }; });
  }
  var HANH_DONG = {
    'nut-bang17': function (el, app) { var b = C.bang17[el.getAttribute('data-dk')]; app.state.tinh.aNgan = b.ngan; app.state.tinh.aDai = b.dai; app.capNhat(true); },
    'plaxis-doc': function (el, app) {
      chayPlaxis(app, 'plaxis-doc', [], function (r) { app.state.plaxis.tuFile = false; app.state.plaxis.ketQua = r; app.state.plaxis.chon = r.giaiDoan.slice(1).map(function (g) { return g.ma; }); app.state.plaxis.tam = 0; app.luu(); });
    },
    'plaxis-chon': function (el, app) {
      var ma = el.getAttribute('data-ma'), ds = app.state.plaxis.chon, i = ds.indexOf(ma);
      if (el.checked && i < 0) ds.push(ma); else if (!el.checked && i >= 0) ds.splice(i, 1);
      app.luu();
    },
    'plaxis-chon-het': function (el, app) { app.state.plaxis.chon = app.state.plaxis.ketQua.giaiDoan.map(function (g) { return g.ma; }); app.luu(); app.ve(); },
    'plaxis-tai-script': function (el, app) { U.taiXuong(new Blob([TV.data.scriptPlaxis], { type: 'text/x-python' }), 'lay-noi-luc-plaxis.py'); app.datTrangThai('Đã tải script: chạy trong PLAXIS Output (Expert → Run Python script)'); },
    'plaxis-mo-json': function (el, app) {
      U.chonFile('.json,application/json').then(function (f) {
        var d; try { d = JSON.parse(f.chuoi); } catch (e) { window.alert('File không đọc được: ' + e.message); return; }
        if (!d || !d.giaiDoan || !d.tam || !d.luc) { window.alert('File ' + f.ten + ' không phải kết quả của script PLAXIS.'); return; }
        var s = app.state.plaxis; s.ketQua = d; s.tuFile = true; s.tam = 0; s.chon = d.giaiDoan.map(function (g) { return g.ma; }).filter(function (ma) { return d.luc.some(function (l) { return d.giaiDoan[l.gd].ma === ma; }); });
        P.loi = null; app.datTrangThai('Đã mở ' + f.ten + ': ' + d.giaiDoan.length + ' giai đoạn, ' + d.tam.length + ' tấm'); app.luu(); app.ve();
      });
    },
    'plaxis-lay-hien-tai': function (el, app) {
      var s = app.state.plaxis;
      chayPlaxis(app, 'plaxis-lay-hien-tai', ['@hien-tai'], function (r) {
        try {
          s.ketQua = r; s.tuFile = false; s.tam = Number(s.tam) || 0; s.chon = [r.hienTai]; s.layLuc = new Date().toISOString();
          ketNapPlaxis(app, C.baoPlaxis(r, [r.hienTai], s.tam), 'PLAXIS – tấm ' + r.tam[s.tam].ten + ' – giai đoạn đang chọn ' + r.hienTai + ' (bao min / max)');
        } catch (e) { P.loi = { ok: false, loi: e.message }; }
      });
    },
    'plaxis-chon-hien-tai': function (el, app) {
      var s = app.state.plaxis;
      if (!s.ketQua || !s.ketQua.hienTai) { window.alert('Không biết giai đoạn đang chọn (file / PLAXIS không báo).'); return; }
      s.chon = [s.ketQua.hienTai]; app.luu(); HANH_DONG['plaxis-lay'](el, app);
    },
    'plaxis-lay': function (el, app) {
      var s = app.state.plaxis;
      if (!s.chon.length) { window.alert('Chọn ít nhất một giai đoạn.'); return; }
      if (s.tuFile && s.ketQua && s.ketQua.luc) {   // dữ liệu từ file: tính tại chỗ
        try { ketNapPlaxis(app, C.baoPlaxis(s.ketQua, s.chon, Number(s.tam) || 0), 'file PLAXIS – tấm ' + s.ketQua.tam[Number(s.tam) || 0].ten + ' – ' + s.chon.length + ' giai đoạn'); } catch (e) { window.alert(e.message); }
        return;
      }
      chayPlaxis(app, 'plaxis-lay', s.chon.slice(), function (r) {
        try {
          var rows = C.baoPlaxis(r, s.chon, Number(s.tam) || 0);
          s.ketQua = Object.assign({}, s.ketQua, { luc: r.luc, tam: r.tam }); s.layLuc = new Date().toISOString();
          ketNapPlaxis(app, rows, 'PLAXIS – tấm ' + r.tam[Number(s.tam) || 0].ten + ' – ' + s.chon.length + ' giai đoạn');
        } catch (e) { P.loi = { ok: false, loi: e.message }; }
      });
    },
    'plaxis-ap-dung-bang': function (el, app) {
      try { ketNapPlaxis(app, C.docBangPlaxis(app.state.plaxis.bangDan), 'bảng dán'); } catch (e) { window.alert(e.message); }
    },
    'plaxis-mo-file': function (el, app) {
      U.chonFile('.txt,.csv,.tsv,text/plain').then(function (f) { try { ketNapPlaxis(app, C.docBangPlaxis(f.chuoi), f.ten); } catch (e) { window.alert(e.message); } });
    },
    'plaxis-mau': function (el, app) {
      ketNapPlaxis(app, TV.data.mauMd31.map(function (r) { return { z: r[0], Nmin: r[1], Nmax: r[2], Qmin: r[3], Qmax: r[4], Mmin: r[5], Mmax: r[6] }; }), 'số liệu mẫu MD3-1 (Excel)');
    },
    'etabs-kiem-tra': function (el, app) { chayEtabs(app, 'etabs-kiem-tra', 'kiem-tra', null, 90000, function (kq) { E.kiemTra = kq; app.datTrangThai(kq.ok ? 'Đã kết nối ETABS' : 'Chưa kết nối được ETABS'); }); },
    'etabs-dang-ky': function (el, app) { chayEtabs(app, 'etabs-dang-ky', 'dang-ky-giao-dien', null, 90000, function (kq) { E.kiemTra = kq; }); },
    'etabs-go-dang-ky': function (el, app) { chayEtabs(app, 'etabs-go-dang-ky', 'go-dang-ky-giao-dien', null, 90000, function (kq) { E.kiemTra = kq; }); },
    'etabs-doc': function (el, app) {
      chayEtabs(app, 'etabs-doc', 'tuong-vay-doc', { toHop: [] }, 3 * 60 * 1000, function (kq) {
        E.lay = kq.ok ? null : kq;
        var d = kq.ok ? kq.ketQua : kq.danhSach;
        if (d) { app.state.etabs.danhSach = Object.assign({}, app.state.etabs.danhSach || {}, d); app.luu(); }
        app.datTrangThai(kq.ok ? 'Đã đọc danh sách pier, tổ hợp' : 'Chưa đọc được từ ETABS');
      });
    },
    'etabs-chon-pier': function (el, app) {
      var ten = el.getAttribute('data-ten'), ds = app.state.etabs.chonPier, i = ds.indexOf(ten);
      if (el.checked && i < 0) ds.push(ten); else if (!el.checked && i >= 0) ds.splice(i, 1);
      tinhLaiN(app); app.capNhat(false);
    },
    'etabs-chon-th': function (el, app) {
      var ten = el.getAttribute('data-ten'), ds = app.state.etabs.chonToHop, i = ds.indexOf(ten);
      if (el.checked && i < 0) ds.push(ten); else if (!el.checked && i >= 0) ds.splice(i, 1);
      tinhLaiN(app); app.capNhat(false);
    },
    'etabs-lay': function (el, app) {
      var s = app.state.etabs, th = s.cachToHop === 'chon' ? s.chonToHop.slice() : ['*'];
      if (!th.length) { window.alert('Chọn ít nhất một tổ hợp.'); return; }
      chayEtabs(app, 'etabs-lay', 'tuong-vay-doc', { toHop: th, chayPhanTich: !!s.chayPhanTich }, 20 * 60 * 1000, function (kq) {
        E.lay = kq;
        if (!kq.ok) { if (kq.danhSach) { s.danhSach = Object.assign({}, s.danhSach || {}, kq.danhSach); app.luu(); } app.datTrangThai('Chưa lấy được lực dọc từ ETABS'); return; }
        E.lay = null; s.ketQua = kq.ketQua; s.layLuc = new Date().toISOString(); s.danhSach = Object.assign({}, s.danhSach || {}, { pier: kq.ketQua.pier, toHopCo: kq.ketQua.toHopCo, loadCase: kq.ketQua.loadCase });
        tinhLaiN(app); app.capNhat(false); app.datTrangThai('Đã lấy ' + kq.ketQua.luc.length + ' dòng lực pier từ ETABS');
      });
    },
    'etabs-ap-dung-bang': function (el, app) {
      var s = app.state.etabs, tang = docTang(s.tangDan);
      try {
        var r = C.docBangEtabs(s.bangDan, { tang: tang, rong: Number(s.rongPier) || 1, cotDay: (function () { var m = String(s.tangDan).match(/base[^\d\-+]*([-+]?\d+[.,]?\d*)/i); return m ? U.docSo(m[1]) : undefined; })() });
        app.state.soLieu.etabsN = r.N; app.state.soLieu.nguonEtabs = 'bảng dán Pier Forces'; app.capNhat(true); app.datTrangThai('Đã nhận lực dọc tại ' + r.N.length + ' cao độ');
      } catch (e) { window.alert(e.message); }
    },
    'chi-khong-dat': function (el, app) { hienKhongDat = !!el.checked; app.veKetQua(); },
    'xuat-excel': function (el, app) {
      var k = R(app);
      if (!k.dong || !k.dong.length) { window.alert('Chưa có kết quả tính toán.'); return; }
      if (CC1.giayPhep && CC1.giayPhep.khoaTinhToan) { app.datTrangThai('Giấy phép đã hết hạn: chỉ xem dự án, không xuất file.'); return; }
      app.datTrangThai('Đang tạo file Excel…');
      (globalThis.ExcelJS ? Promise.resolve() : U.napScript('../nen-tang/vendor/exceljs-4.4.0.min.js')).then(function () { return globalThis.JSZip ? null : U.napScript('../nen-tang/vendor/jszip-3.10.1.min.js'); }).then(function () { return taoHinh(app.state, k).catch(function () { return []; }); }).then(function (hinh) { return TV.xuat.excel(app.state, k, hinh); }).then(function (b) {
        U.taiXuong(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), TV.xuat.tenFile(app.state));
        app.datTrangThai('Đã xuất ' + TV.xuat.tenFile(app.state));
      }).catch(function (e) { app.datTrangThai('Lỗi xuất Excel: ' + e.message); window.alert('Không xuất được Excel: ' + e.message); });
    }
  };

  // Ảnh PNG các biểu đồ (dùng cho thuyết minh Word và sheet "Biểu đồ" của Excel)
  function taoHinh(state, k) {
    var bd = TV.hinh.boBieuDo(k, state.tuong.cotDay, state.tinh.aNgan, state.tinh.aDai);
    return Promise.all(bd.map(function (b) { var W = 560, H = 600; return TV.hinh.svgSangPng(TV.hinh.bieuDo(Object.assign({ rong: W, cao: H }, b)), W, H).then(function (d) { return { id: b.id, tieuDe: b.tieuDe, data: d, w: W, h: H }; }); }));
  }

  // ---------------- Khởi động ----------------
  CC1.word.datCauHinh({ tenPhanMem: 'Tường vây CC1', loaiBia: 'TÍNH TOÁN', tienToTen: '', nguoiTao: 'Phần mềm Tường vây CC1' });
  var app = CC1.taoUngDung({
    module: 'tuong-vay', ten: 'Tường vây', phienBan: TV.macDinh.phienBan, khoaLuu: 'tuong-vay.du-lieu.v1', duoiFile: '.tv.json',
    macDinh: function () { return sao(TV.macDinh); }, muc: MUC, trang: TRANG, trangDau: 'plaxis', hanhDong: HANH_DONG,
    dongMoi: { 'thep.ngoai': function (a) { return themDong(a, 'thep.ngoai'); }, 'thep.trong': function (a) { return themDong(a, 'thep.trong'); } },
    tinh: function (s) { return C.tinhTatCa(s, { rows: s.soLieu.rows, etabsN: s.soLieu.etabsN }); },
    sauNhap: function (path, a) { if (/^etabs\.(rongPier|cachToHop)$/.test(path)) tinhLaiN(a); },
    phuDe: function (s) { return [s.duAn.ten, s.tuong.ten].filter(Boolean).join(' · '); },
    tenDuAn: function (s) { return 'TuongVay_' + (s.duAn.ten || 'du-an'); },
    trangThaiMuc: function (id, a) {
      var k = a.kq || {};
      switch (id) {
        case 'vat-lieu': return k.vl ? true : k.loi && k.loi.length ? false : null;
        case 'thep': return k.vung ? !(k.loi && k.loi.length) : null;
        case 'plaxis': return a.state.soLieu.rows.length ? true : null;
        case 'etabs': return a.state.soLieu.etabsN.length ? true : null;
        case 'ket-qua': case 'chi-tiet': return k.tom && k.tom.soDong ? k.tom.dat : null;
        default: return undefined;
      }
    },
    xuatThuyetMinh: function (a) {
      var k = a.kq || {};
      if (!k.dong || !k.dong.length) return Promise.reject(new Error((k.loi || ['Chưa có kết quả tính toán']).join('; ') || 'Chưa có nội lực'));
      return (globalThis.docx ? Promise.resolve() : U.napScript('../nen-tang/vendor/docx-9.15.3.umd.js')).then(function () {
        return taoHinh(a.state, k);
      }).then(function (hinh) {
        var map = {}; hinh.forEach(function (h) { map[h.id] = h; });
        return globalThis.docx.Packer.toBlob(TV.baoCao.taoThuyetMinh(a.state, k, { hinh: map })).then(function (blob) { return { blob: blob, ten: TV.baoCao.tenFile(a.state) }; });
      });
    }
  });
  if (CC1.hinh3d && TV.canh3d) CC1.hinh3d.gan(app, function (loai) { return loai === 'tv' ? TV.canh3d(app.state, app.kq, app.state.hien3d && app.state.hien3d.cheDo) : null; });
  TV.app = app.khoiDong();
})(globalThis.TV, globalThis.CC1);
