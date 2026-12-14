// Giao diện module Kingpost – dựng trên khung dùng chung nen-tang/js/ha-tang.js (CC1.taoUngDung)
(function (KP, CC1) {
  'use strict';
  var U = CC1.ui, esc = U.esc, so = U.so;

  var MUC = [
    { nhom: 'Chung' },
    { id: 'du-an', ma: '', ten: 'Thông tin dự án' },
    { id: 'noi-dung', ma: '', ten: 'Nội dung thuyết minh' },
    { nhom: 'Số liệu' },
    { id: 'etabs', ma: '1', ten: 'Kết nối ETABS' },
    { id: 'tiet-dien', ma: '2', ten: 'Tiết diện & vật liệu' },
    { id: 'giai-doan', ma: '3', ten: 'Cốt sàn & giai đoạn' },
    { id: 'dia-chat', ma: '4', ten: 'Địa chất' },
    { nhom: 'Kết quả' },
    { id: 'ket-qua', ma: '5', ten: 'Kết quả kiểm tra' },
    { id: 'chi-tiet', ma: '6', ten: 'Chi tiết cây bất lợi' }
  ];
  var LOAI_DAT = ['Cát', 'Cát pha', 'Sét', 'Sét pha'];
  var TINH_CHAT = ['', 'Rời', 'Chặt vừa', 'Chặt'];
  var KICH_THUOC = ['', 'Bụi', 'Nhỏ', 'Vừa', 'Thô', 'Sạn'];
  var TEN_KT = { ktBen: 'Bền', ktOd: 'Ổn định', ktCat: 'Cắt', ktDoManh: 'Độ mảnh λ/[λ]' };

  function kqTinh(app) { return app.kq || {}; }
  function r(app) { return kqTinh(app).r; }
  function loiHtml(app) {
    var k = kqTinh(app);
    return (k.loi && k.loi.length ? U.canhBao('fail', k.loi.map(esc).join('<br>')) : '') + (k.canhBao && k.canhBao.length ? U.canhBao('warn', k.canhBao.map(esc).join('<br>')) : '');
  }
  function soO(v, d, nguong) {   // ô tỷ số: tô đỏ khi ≥ 1
    return '<span' + (typeof v === 'number' && v >= (nguong || 1) ? ' style="color:var(--fail-ink);font-weight:600"' : '') + '>' + so(v, d === undefined ? 3 : d) + '</span>';
  }
  // danh sách Story ETABS (theo mô hình đã lấy) để chọn cho từng cốt sàn
  function dsStory(app, hienTai) {
    var kq = app.state.etabs.ketQua || app.state.etabs.danhSach, ds = ((kq && kq.tang) || []).map(function (t) { return t.ten; });
    if (kq && kq.cotDay !== undefined && ds.indexOf('Base') < 0) ds.push('Base');
    if (hienTai && ds.indexOf(hienTai) < 0) ds.push(hienTai);
    return ds.map(function (x) { return { v: x, t: x }; });
  }
  function moTaTH(th) { return { M2: 'lệch tâm theo M2', M3: 'lệch tâm theo M3', 'ca-hai': 'lệch tâm cả hai phương', khong: 'không lệch tâm' }[th] || th; }

  // ---------------- Trang ----------------
  var TRANG = {};

  TRANG['du-an'] = {
    tieuDe: 'Thông tin dự án',
    moTa: 'Thông tin in trên khung tiêu đề, trang bìa và trang ký của thuyết minh.',
    nhap: function (app) {
      return U.the('Thông tin chung', '<div class="grid-2">' + app.oChu('duAn.ten', 'Dự án') + app.oChu('duAn.goiThau', 'Gói thầu') +
        app.oChu('duAn.diaDiem', 'Địa điểm') + app.oChu('duAn.hangMuc', 'Hạng mục') + app.oChu('duAn.tenTM', 'Tên thuyết minh (vd BIỆN PHÁP THI CÔNG PHẦN HẦM)') + app.oChu('duAn.moTa', 'Dòng phụ đề in nghiêng dưới tên (vd THAY ĐỔI KINGPOST, DỜI DẦM VỊ TRÍ CẨU THÁP CT3)') +
        app.oChu('duAn.trangThai', 'Trạng thái hồ sơ (ô phải khung tiêu đề)') + '</div>') +
        U.the('Các đơn vị (trang ký)', '<div class="grid-2">' + app.oChu('duAn.chuDauTu', 'Chủ đầu tư') + app.oChu('duAn.tuVanGiamSat', 'Tư vấn giám sát') +
          app.oChu('duAn.nhaThau', 'Nhà thầu') + app.oChu('duAn.donViThamTra', 'Đơn vị thẩm tra') + '</div>') +
        U.the('Lưu / mở dự án', '<p>Lưu toàn bộ thông số và số liệu ETABS đã lấy ra file <code>.kp.json</code> để mở lại trên máy này hoặc máy khác.</p>' +
          '<p class="hang-nut"><button type="button" class="btn" data-action="du-an-luu">Lưu dự án (.kp.json)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-mo">Mở dự án…</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-moi">Dự án mới</button></p>' +
          '<p class="hint">Phím tắt Ctrl+S: lưu dự án. Số liệu vẫn tự lưu trên máy này sau mỗi lần sửa.</p>') +
        U.the('Xuất thuyết minh', '<p>File Word (.docx) theo khuôn thuyết minh CC1: trang bìa, khung tiêu đề, trang ký, mục lục, chương I (tổng quan), ' +
          'chương II (số liệu, chiều dài tính toán, kiểm tra theo TCVN 5575:2024, kết luận).</p>' +
          '<p class="hang-nut"><button type="button" class="btn" data-action="xuat-tm">Xuất thuyết minh (.docx)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="xuat-excel-mau" title="Điền số liệu ETABS vào file Excel mẫu (.xlsm) của CC1 – giữ nguyên bảng, macro">Xuất Excel theo file mẫu (.xlsm)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="xuat-excel" title="Bảng tính Excel đầy đủ công thức và số liệu để kiểm soát">Xuất Excel có công thức (.xlsx)</button></p>' +
          '<p class="hint">Khi mở file, Word hỏi cập nhật trường dữ liệu: chọn <strong>Yes</strong> để điền mục lục.</p>');
    },
    ketQua: function () { return ''; }
  };

  // Chọn chiều dày đài cho từng kingpost ở giai đoạn cuối (mặc định: đài nhỏ nhất)
  function theDaiCay(app) {
    var hh = app.state.hinhHoc, dai = (hh.dayDai || []).filter(function (v) { return typeof v === 'number' && v >= 0; });
    var kq = app.state.etabs.ketQua;
    if ((!hh.daiCay || !hh.daiCay.length) && kq && kq.cot) { var seen = {}; hh.daiCay = []; kq.cot.forEach(function (c) { if (!seen[c.label]) { seen[c.label] = 1; hh.daiCay.push({ label: c.label, dai: '' }); } }); }
    var min = dai.length ? Math.min.apply(null, dai) : null;
    var opt = function (macDinh) { return [{ v: '', t: macDinh }].concat(dai.map(function (v) { return { v: String(v), t: 'Đài ' + so(v, 2).replace(',', ',') + ' m' }; })); };
    var nTuyChinh = (hh.daiCay || []).filter(function (x) { return x.dai !== '' && x.dai != null; }).length;
    var cay = (hh.daiCay || []).map(function (x, i) {
      var ct = (app.state.etabs.ketQua && app.state.etabs.ketQua.cot || []).filter(function (c) { return c.label === x.label; })[0];
      return [esc(x.label), ct ? esc(ct.tietDien) : '', app.oChonBang('hinhHoc.daiCay.' + i + '.dai', opt('Mặc định'), 'Đài kingpost ' + x.label, true)];
    });
    return '<p>Mỗi kingpost ở giai đoạn cuối ứng với một chiều dày đài. Mặc định lấy đài nhỏ nhất' + (min !== null ? ' (' + so(min, 2) + ' m)' : '') + '; có thể đổi cho tất cả hoặc riêng từng cây.</p>' +
      '<div class="params">' + app.oChon('hinhHoc.daiMacDinh', opt('Đài nhỏ nhất (mặc định)'), 'Đài áp dụng mặc định', '', '', false, true) + '</div>' +
      (cay.length ? '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="dai-dat-lai">Đặt lại mọi cây về mặc định</button> <span class="muted">' + nTuyChinh + ' cây chọn riêng</span></p>' +
        '<details class="more"' + (nTuyChinh ? ' open' : '') + '><summary>Chọn riêng từng cây (' + cay.length + ' cây)</summary>' +
        U.bang(['Cây', 'Tiết diện', 'Đài giai đoạn cuối'], cay, { lop: 'tbl-nhap', canhTrai: [0, 1] }) + '</details>'
        : '<p class="hint">Lấy nội lực từ ETABS để có danh sách kingpost.</p>');
  }

  var MUC_HINH = [{ v: 'mo-hinh', t: '3.1 Mô hình tính toán' }, { v: 'noi-luc', t: '3.2 Nội lực kingpost' }];
  TRANG['noi-dung'] = {
    tieuDe: 'Nội dung thuyết minh',
    moTa: 'Văn bản và hình đưa vào thuyết minh Word. Ô để trống thì tự điền (trình tự thi công, tiêu chuẩn, phần mềm, tổ hợp từ ETABS) hoặc bỏ qua mục đó.',
    nhap: function (app) {
      var tm = app.state.thuyetMinh, hinh = tm.hinh || [];
      var hh = hinh.map(function (h, i) {
        var u = KP.hinh.url(h.id);
        return [i + 1 + '', u ? '<img src="' + u + '" alt="" style="max-width:150px;max-height:90px">' : '<span class="muted">(chưa nạp)</span>',
          app.oChonBang('thuyetMinh.hinh.' + i + '.muc', MUC_HINH, 'Mục'), app.oChuBang('thuyetMinh.hinh.' + i + '.chuThich', 'Chú thích', 300),
          '<button type="button" class="btn-x" data-action="hinh-len" data-i="' + i + '" aria-label="Lên"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
          '<button type="button" class="btn-x" data-action="hinh-xoa" data-i="' + i + '" aria-label="Xoá hình">✕</button>'];
      });
      var coDt = !!(globalThis.mctDesktop && globalThis.mctDesktop.chupEtabs);
      return U.the('1. Tổng quan, trình tự, cơ sở (mục 1)', app.oVan('thuyetMinh.tongQuan', '1.1 Tổng quan (mỗi dòng một đoạn)', 4) +
        app.oVan('thuyetMinh.trinhTu', '1.2 Trình tự thi công (mỗi dòng một bước; để trống = tự lập từ cốt sàn và giai đoạn)', 5) +
        app.oVan('thuyetMinh.coSo', '1.3 Cơ sở tính toán (thêm: báo cáo địa chất, bản vẽ, yêu cầu chủ đầu tư…)', 3) +
        app.oVan('thuyetMinh.tieuChuan', '1.4 Tiêu chuẩn (để trống = TCVN 5575:2024, TCVN 10304:2025)', 3) +
        app.oVan('thuyetMinh.phanMem', '1.4 Phần mềm áp dụng (để trống = ETABS v23, Kingpost CC1)', 2)) +
        U.the('2. Tải trọng (mục 2)', app.oVan('thuyetMinh.phuTai', 'Phụ tải ngoài của công trình lân cận (để trống = bỏ mục)', 2) +
          app.oVan('thuyetMinh.taiTrong', 'Tải trọng tính toán (mỗi dòng một ý: tĩnh tải, hoạt tải thi công, áp lực đất, hệ số vượt tải…)', 4) +
          app.oVan('thuyetMinh.toHopTai', 'Tổ hợp tải trọng – mỗi dòng "Tên: công thức", vd Combo 1: 1.1TT+1.2HT (để trống = liệt kê tổ hợp lấy từ ETABS)', 3)) +
        U.the('Hình minh hoạ (mục 3)', (hh.length ? U.bang(['STT', 'Hình', 'Đưa vào', 'Chú thích', ''], hh, { lop: 'tbl-nhap', canhTrai: [3] }) : '<p class="muted">Chưa có hình.</p>') +
          '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="hinh-file">Thêm hình từ file…</button>' +
          '<button type="button" class="btn btn-ghost" data-action="hinh-dan">Dán hình từ clipboard</button>' +
          (coDt ? '<button type="button" class="btn btn-ghost" data-action="hinh-chup">Chụp cửa sổ ETABS</button>' : '') + '</p>' +
          '<p class="hint">Trong ETABS: File → Capture Picture (hoặc Win+Shift+S) rồi bấm "Dán hình". Hình lưu trên máy này; ảnh quá lớn tự thu nhỏ. Mô hình, tải trọng, biểu đồ nội lực… chụp từ ETABS.</p>') +
        U.the('Tuỳ chọn bảng kết quả', '<div class="params">' + app.oNhapSo('thuyetMinh.soCayChinh', 'Số cây bất lợi nhất nêu ở mục 3.3 (0 = tất cả)', '', 'cây') + '</div>' +
          '<p>' + app.oTick('thuyetMinh.phuLuc', 'Có phụ lục: bảng đủ mọi cây theo từng giai đoạn') + '</p>');
    },
    ketQua: function () { return ''; }
  };

  // Trạng thái chạy cầu nối (chỉ trong phiên, không lưu)
  var E = { dangChay: '', kiemTra: null, dangKy: null, lay: null, nhan: null };
  var TEN_CT = 'chương trình CC1 Tính toán';

  function nutChay(action, nhan, dangLam, lop) {
    var ban = !!E.dangChay;
    return '<button type="button" class="btn' + (lop ? ' ' + lop : '') + '" data-action="' + action + '"' + (ban ? ' disabled' : '') + '>' +
      (E.dangChay === action ? dangLam : nhan) + '</button>';
  }
  function dsChon(ds, gt, nhanKhongCo) {
    var o = (ds || []).map(function (x) { return { v: x, t: x }; });
    if (gt && (ds || []).indexOf(gt) < 0) o.unshift({ v: gt, t: gt + ' ' + nhanKhongCo });
    return o;
  }

  TRANG.etabs = {
    tieuDe: 'Kết nối ETABS',
    moTa: 'Gắn vào ETABS v23 đang mở, lấy cột kingpost (theo group hoặc các cột đang chọn), tiết diện, cao độ Story và nội lực các tổ hợp – tự chạy phân tích nếu mô hình chưa có kết quả. Mô hình không bị sửa.',
    nhap: function (app) {
      var s = app.state.etabs, ds = s.danhSach || s.ketQua;
      var nhapFile = U.the('Nhập file kết quả cầu nối (khi không chạy được .exe)', '<p>File <code>ket-qua-*.json</code> do cầu nối ETABS ghi ra khi chạy tay ' +
        '(<code>chay-thu.bat</code>, lệnh <code>kingpost-doc</code> có <code>--to-hop</code>).</p>' +
        '<p><button type="button" class="btn btn-ghost" data-action="nhap-file-etabs">Nhập file kết quả (.json)…</button></p>');
      if (!CC1.etabs.coChuongTrinh()) {
        return U.the('Kết nối ETABS chỉ có trong chương trình Windows', '<p>Bấm nút lấy thẳng từ ETABS cần mở phần mềm bằng chương trình <strong>.exe</strong> ' +
          'trên máy Windows có cài ETABS v23. Khi mở <code>index.html</code> bằng trình duyệt, dùng cách nhập file kết quả bên dưới.</p>') + nhapFile;
      }
      var ketNoi = U.the('1. Kết nối ETABS', '<ol><li>Mở ETABS v23 và mở mô hình kingpost (file .EDB).</li>' +
        '<li>Bấm <strong>Kiểm tra kết nối</strong>. Lần đầu có thể mất 5–15 giây.</li></ol>' +
        '<p class="hint">Mở ETABS và chương trình này cùng một kiểu (cùng chạy bình thường, hoặc cùng Run as administrator).</p>' +
        '<div class="field field-wide"><label for="in-etabs.duongDan">Thư mục cài ETABS (để trống để tự tìm)</label>' +
        '<input class="in wide" type="text" id="in-etabs.duongDan" data-bind="etabs.duongDan" placeholder="C:\\Program Files\\Computers and Structures\\ETABS 23" value="' +
        esc(s.duongDan || '') + '"></div><p>' + nutChay('etabs-kiem-tra', 'Kiểm tra kết nối', 'Đang kết nối…', 'btn-ghost') + '</p>');
      var dsTH = ds ? (ds.toHopCo || []).concat(ds.loadCase || []) : [];
      var chonTH = s.toHopCach !== 'chon' ? '' : (dsTH.length ? '<div class="ds-tick">' + dsTH.map(function (t) {
        var co = s.toHopChon.indexOf(t) >= 0;
        return '<label class="tick"><input type="checkbox" data-action="chon-to-hop" data-ten="' + esc(t) + '"' + (co ? ' checked' : '') + '> ' + esc(t) +
          ((ds.loadCase || []).indexOf(t) >= 0 ? ' <span class="muted">(load case)</span>' : '') + '</label>';
      }).join('') + '</div>' : '<p class="muted">Chưa có danh sách tổ hợp của mô hình.</p>') +
        '<p>' + nutChay('etabs-doc', 'Đọc danh sách group / tổ hợp từ ETABS', 'Đang đọc…', 'btn-ghost') + '</p>';
      var nhomGroup = s.nguon !== 'group' ? '' : (ds && ds.group && ds.group.length ? app.oChon('etabs.group', dsChon(ds.group, s.group, '(không có trong mô hình)'), 'Tên group', '', '', false, false)
        : '<div class="lbl"><label for="in-etabs.group">Tên group</label></div><div class="val"><span class="sym"></span><input class="in" type="text" id="in-etabs.group" data-bind="etabs.group" value="' + esc(s.group) + '"><span class="unit"></span></div>');
      var lay = U.the('2. Lấy số liệu và nội lực', '<div class="params">' +
        app.oChon('etabs.nguon', [{ v: 'group', t: 'Theo group trong ETABS' }, { v: 'chon', t: 'Các cột đang chọn trên ETABS' }], 'Cách lấy cột kingpost') + nhomGroup +
        app.oChon('etabs.toHopCach', [{ v: 'tat-ca', t: 'Mọi tổ hợp tải trọng của mô hình' }, { v: 'chon', t: 'Chọn tổ hợp / load case' }], 'Tổ hợp kiểm tra') + '</div>' + chonTH +
        '<p>' + app.oTick('etabs.chayPhanTich', 'Mô hình chưa có kết quả thì tự chạy phân tích (Run Analysis) rồi lấy nội lực') + '</p>' +
        '<p class="hang-nut">' + nutChay('etabs-lay-tu-dong', 'Lấy số liệu & nội lực từ ETABS', 'Đang lấy số liệu từ ETABS…') + '</p>' +
        '<p class="hint">Một lần bấm: cột, tiết diện, vật liệu, Story, nội lực (P, V2, V3, T, M2, M3 mọi mặt cắt) → tự tính và cập nhật thuyết minh. ' +
        'Đơn vị ETABS của anh/chị được trả lại như cũ sau khi đọc.</p>');
      return ketNoi + lay + '<details class="more"><summary>Không chạy được trên máy này? Nhập file kết quả cầu nối</summary>' + nhapFile + '</details>';
    },
    ketQua: function (app) {
      var s = app.state.etabs, kq = s.ketQua, html = '';
      if (E.dangKy) html += CC1.etabs.ketQuaDangKy(E.dangKy);
      if (E.kiemTra) html += CC1.etabs.ketQuaKiemTra(E.kiemTra, TEN_CT);
      if (E.lay) {
        var r0 = E.lay;
        html += '<section class="card"><h2>Lấy số liệu từ ETABS</h2><div class="ket-luan-lon ' + (r0.ok ? 'ok' : 'fail') + '">' +
          (r0.ok ? 'Đã lấy ' + (r0.soDong || 0) + ' dòng nội lực của ' + (r0.soCot || 0) + ' cột (' + esc((r0.toHop || []).join(', ')) + ')'
            : 'Chưa lấy được: ' + esc(r0.loi || '')) + '</div>' +
          (r0.ok ? '' : CC1.etabs.goiY(r0, TEN_CT)) + CC1.etabs.bangBuoc(r0) +
          (r0.ok ? '<p class="hang-nut"><button type="button" class="btn" data-trang="ket-qua">Xem kết quả kiểm tra →</button>' +
            '<button type="button" class="btn btn-ghost" data-trang="giai-doan">Kiểm tra cốt sàn & giai đoạn</button></p>' : '') +
          CC1.etabs.chiTietKyThuat(r0) + '</section>';
      }
      if (E.nhan && E.nhan.ghiChu.length) html += U.canhBao('info', '<strong>Đã tự điền (' + esc(E.nhan.nguon) + '):</strong><br>' + E.nhan.ghiChu.map(esc).join('<br>'));
      if (!kq) return html + U.canhBao('warn', 'Chưa có nội lực ETABS.');
      var n = kqTinh(app).nhap || KP.calc.nhapTuEtabs(kq);
      var dem = {};
      n.cot.forEach(function (c) { dem[c.story] = (dem[c.story] || 0) + 1; });
      var tt = '<div class="params">' +
        '<div class="lbl">Mô hình</div><div class="val"><span class="num">' + esc(n.fileMoHinh || '') + '</span></div>' +
        '<div class="lbl">Lấy lúc</div><div class="val"><span class="num">' + esc(s.layLuc ? new Date(s.layLuc).toLocaleString('vi-VN') : '') + '</span></div>' +
        '<div class="lbl">Story (cao → thấp)</div><div class="val"><span class="num">' + n.goiYTang.map(function (t) { return esc(t.ten) + ' ' + so(t.cote, 2); }).join(' · ') + '</span></div>' +
        '<div class="lbl">Số cột kingpost</div><div class="val"><span class="num">' + n.cot.length + ' (' + Object.keys(dem).map(function (k) { return k + ': ' + dem[k]; }).join(', ') + ')</span></div>' +
        '<div class="lbl">Tổ hợp đã lấy</div><div class="val"><span class="num">' + esc((n.toHop || []).join(', ')) + '</span></div>' +
        '<div class="lbl">Số dòng nội lực</div><div class="val"><span class="num">' + n.noiLuc.length + '</span></div></div>';
      return html + (n.canhBao.length ? U.canhBao('warn', n.canhBao.map(esc).join('<br>')) : '') + U.the('Số liệu đang dùng', tt);
    }
  };

  TRANG['tiet-dien'] = {
    tieuDe: 'Tiết diện & vật liệu',
    moTa: 'Tiết diện chữ I đọc kích thước từ ETABS; tiết diện Section Designer dùng đặc trưng ETABS + kích thước chữ H gốc. Cường độ theo TCVN 5575:2024 (Bảng 2, 3, Phụ lục B, M).',
    nhap: function (app) {
      var dsMac = KP.data.thep.map(function (m) { return { v: m.mac, t: m.mac + ' – ' + m.tieuChuan }; });
      var vl = '<div class="params">' + app.oChon('vatLieu.mac', dsMac, 'Mác thép') +
        app.oChon('vatLieu.gammaM', [{ v: 'tam', t: '1,00 – công trình tạm (Bảng 3 điểm 4)' }, { v: 'tu-dong', t: 'Theo nguồn mác (1,05 TCVN / 1,10 nước ngoài)' }], 'Hệ số độ tin cậy γm') +
        app.oNhapSo('vatLieu.E', 'Mô đun đàn hồi', 'E =', 'MPa') + app.oNhapSo('vatLieu.gammaC', 'Hệ số điều kiện làm việc', 'γc =', '') +
        app.oNhapSo('vatLieu.n', 'Hệ số vượt tải (1 nếu ETABS đã có)', 'n =', '') + app.oNhapSo('vatLieu.mLechTam', 'Độ lệch tâm do thi công', 'm =', '× L0') +
        app.oChon('tinhToan.lechTam', [{ v: 'bao', t: 'Bao 2 trường hợp M2 / M3' }, { v: 'M2', t: 'Chỉ theo M2' }, { v: 'M3', t: 'Chỉ theo M3' }, { v: 'ca-hai', t: 'Đồng thời M2 và M3' }, { v: 'khong', t: 'Không xét' }], 'Mô men lệch tâm thi công') +
        app.oChon('tinhToan.cheDo', [{ v: 'tcvn', t: 'Theo TCVN 5575:2024 (khuyến nghị)' }, { v: 'excel', t: 'Như file Excel cũ (để đối chiếu)' }], 'Cách tính') +
        '</div><p>' + app.oTick('tinhToan.macTuEtabs', 'Tự chọn mác theo tên vật liệu ETABS khi lấy số liệu') + '</p>';
      var sd = Object.keys(app.state.tietDien.sd || {});
      var bangSD = sd.length ? U.the('Tiết diện Section Designer – kích thước chữ H gốc', '<p>Đặc trưng (A, I, W) lấy từ ETABS; kích thước dùng cho φb, cmax, η và chiều dày tra fy.</p>' +
        U.bang(['Tiết diện', 'H', 'B', 't<sub>w</sub>', 't<sub>f</sub>'], sd.map(function (t) {
          var p = 'tietDien.sd.' + t + '.';
          return [esc(t), app.oSoBang(p + 'H', 'H', 70), app.oSoBang(p + 'B', 'B', 70), app.oSoBang(p + 'tw', 'tw', 60), app.oSoBang(p + 'tf', 'tf', 60)];
        }), { donVi: ['', 'mm', 'mm', 'mm', 'mm'], lop: 'tbl-nhap', canhTrai: [0] })) : '';
      return U.the('Vật liệu và cách tính', vl) + bangSD;
    },
    ketQua: function (app) {
      var k = kqTinh(app);
      if (!k.nhap) return loiHtml(app);
      var vlTD = k.r ? k.r.vatLieuTheoTD : {};
      var hang = Object.keys(k.nhap.tietDien).map(function (t) {
        var s = k.nhap.tietDien[t], v = vlTD[t] || {};
        return [esc(t) + (s.nguon === 'bang-tay' ? ' <span class="muted">(SD)</span>' : ''), so(s.A, 1), so(s.etabs.A, 1), so(s.Jx, 0), so(s.Jy, 0), so(s.Wx, 0), so(s.Wy, 0),
          so(s.ix, 2), so(s.iy, 2), so(v.tDay, 0), so(v.fy, 0), so(v.gammaM, 2), so(v.f, 1)];
      });
      return loiHtml(app) + U.the('Đặc trưng tiết diện và cường độ', U.bang(['Tiết diện', 'A', 'A (ETABS)', 'J<sub>x</sub>', 'J<sub>y</sub>', 'W<sub>x</sub>', 'W<sub>y</sub>',
        'i<sub>x</sub>', 'i<sub>y</sub>', 't', 'f<sub>y</sub>', 'γ<sub>m</sub>', 'f<sub>yd</sub>'], hang,
        { donVi: ['', 'cm²', 'cm²', 'cm⁴', 'cm⁴', 'cm³', 'cm³', 'cm', 'cm', 'mm', 'MPa', '', 'MPa'], canhTrai: [0] }));
    }
  };

  TRANG['giai-doan'] = {
    tieuDe: 'Cốt sàn & giai đoạn thi công',
    moTa: 'Mỗi giai đoạn: đã có sàn phía trên, đào tới cốt sàn kế tiếp trừ đi độ đào sâu thêm. Đoạn kingpost hở = từ đáy dầm sàn trên tới đáy đào, cộng đoạn ngàm tương đương trong đất lε = 2/αε (TCVN 10304:2025 Phụ lục A). Cốt cuối cùng là đáy sàn cuối: giai đoạn cuối đào tới đáy sàn − (đài + lót).',
    nhap: function (app) {
      var hh = app.state.hinhHoc, n = hh.tang.length;
      var hang = hh.tang.map(function (t, i) {
        var p = 'hinhHoc.tang.' + i + '.';
        var cuoi = i === n - 1;
        return [i + 1 + '', app.oChuBang(p + 'ten', 'Tên cốt', 60) + (cuoi ? ' <span class="muted">(đáy sàn cuối)</span>' : ''), app.oChonBang(p + 'story', dsStory(app, t.story), 'Story ETABS'), app.oSoBang(p + 'cote', 'Cao độ', 80),
          cuoi ? '<span class="muted">–</span>' : app.oSoBang(p + 'hDam', 'h dầm', 60), i === 0 || cuoi ? '<span class="muted">–</span>' : app.oSoBang(p + 'daoThem', 'Đào sâu', 60),
          '<button type="button" class="btn-x" data-action="xoa-dong" data-ds="hinhHoc.tang" data-i="' + i + '"' + (n <= 2 ? ' disabled' : '') + ' aria-label="Xoá cốt ' + (i + 1) + '">✕</button>'];
      });
      var dai = hh.dayDai.map(function (v, i) {
        return [i + 1 + '', app.oSoBang('hinhHoc.dayDai.' + i, 'Chiều dày đài ' + (i + 1), 70),
          '<button type="button" class="btn-x" data-action="xoa-dong" data-ds="hinhHoc.dayDai" data-i="' + i + '"' + (hh.dayDai.length <= 1 ? ' disabled' : '') + '>✕</button>'];
      });
      return U.the('Cốt sàn (cao → thấp)', (n ? U.bang(['STT', 'Cốt', 'Story ETABS', 'Cao độ', 'h dầm', 'Đào sâu thêm'], hang, { donVi: ['', '', '', 'm', 'm', 'm', ''], lop: 'tbl-nhap', canhTrai: [1, 2] })
          : U.canhBao('warn', 'Chưa có cốt sàn – lấy số liệu ETABS trước (cốt lấy theo Story).')) +
        '<div class="params" style="margin-top:12px">' + app.oNhapSo('hinhHoc.hDam', 'h dầm mặc định khi lấy từ ETABS', '', 'm') + app.oNhapSo('hinhHoc.daoThem', 'Đào sâu mặc định', '', 'm') + '</div>' +
        '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="hinhHoc.tang">+ Thêm cốt sàn (thêm giai đoạn)</button>' +
        '<button type="button" class="btn btn-ghost" data-action="tang-ap-dung">Áp h dầm / đào sâu mặc định cho mọi cốt</button></p>' +
        '<p class="hint">Số giai đoạn = số cốt sàn − 1. Thêm / xoá cốt thì thuyết minh và file Excel xuất ra có đúng số giai đoạn đó. Mỗi cốt (trừ cốt cuối) cần một Story ETABS có nội lực; cốt cuối là đáy sàn cuối (Story Base).</p>') +
        U.the('Giai đoạn cuối – đài ứng với từng kingpost', theDaiCay(app)) +
        U.the('Giai đoạn cuối – chiều dày đài (mỗi dòng một trường hợp)', U.bang(['STT', 'Chiều dày đài'], dai, { donVi: ['', 'm', ''], lop: 'tbl-nhap' }) +
          '<p><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="hinhHoc.dayDai">+ Thêm chiều dày đài</button></p>' +
          '<div class="params">' + app.oNhapSo('hinhHoc.betongLot', 'Bê tông lót', '', 'm') +
          app.oChon('hinhHoc.giaiDoanCuoi', [{ v: 'ngam-coc', t: 'Chân kingpost ngàm vào cọc nhồi (lε = 0)' }, { v: 'trong-dat', t: 'Vẫn cộng đoạn ngàm trong đất lε' }], 'Giai đoạn cuối') +
          app.oChon('hinhHoc.lienKet', Object.keys(KP.calc.chieuDai.MU), 'Liên kết hai đầu đoạn hở') +
          app.oChon('hinhHoc.muBo', [{ v: 'Bảng 31', t: 'μ theo Bảng 31 TCVN 5575:2024' }, { v: 'Thực hành', t: 'μ thực hành (thiên an toàn)' }], 'Bộ hệ số μ') + '</div>');
    },
    ketQua: function (app) {
      var k = kqTinh(app);
      if (!k.r) return loiHtml(app);
      var td = Object.keys(k.r.hinhHocTheoTD || {});
      var cb = loiHtml(app);
      var dsHH = td.length ? td.map(function (t) { return [t, k.r.hinhHocTheoTD[t]]; }) : [['', k.r.hinhHoc]];
      return cb + dsHH.map(function (x) {
        var hh = x[1];
        var dao = U.bang(['Trường hợp', 'Đáy đào', 'k', 'α<sub>ε,x</sub>', 'α<sub>ε,y</sub>', 'l<sub>ε,x</sub>', 'l<sub>ε,y</sub>'], hh.truongHopDao.map(function (d) {
          return [esc(d.ten), so(d.caoDoDao, 2), so(d.k, 0), so(d.aX, 3), so(d.aY, 3), so(d.leX, 2), so(d.leY, 2)];
        }), { donVi: ['', 'm', 'kN/m⁴', '1/m', '1/m', 'm', 'm'], canhTrai: [0] });
        var doan = U.bang(['Giai đoạn', 'Story', 'Đỉnh', 'Đáy', 'L', 'L<sub>0,x</sub>', 'L<sub>0,y</sub>', 'μ', 'L<sub>tt,x</sub>', 'L<sub>tt,y</sub>'], hh.doan.map(function (d) {
          return ['GĐ' + d.giaiDoan + (d.dai != null ? ' (đài ' + so(d.dai, 1) + ')' : ''), esc(d.story), so(d.dinh, 2), so(d.day, 2), so(d.L, 2), so(d.L0X, 2), so(d.L0Y, 2),
            so(d.mu, 2), so(d.LttX, 2), so(d.LttY, 2)];
        }), { donVi: ['', '', 'm', 'm', 'm', 'm', 'm', '', 'm', 'm'], canhTrai: [0, 1] });
        return U.the('Chiều dài tính toán' + (x[0] ? ' – ' + esc(x[0]) : ''), '<h3>Đoạn ngàm tương đương trong đất</h3>' + dao + '<h3>Đoạn hở từng giai đoạn</h3>' + doan);
      }).join('');
    }
  };

  TRANG['dia-chat'] = {
    tieuDe: 'Số liệu địa chất',
    moTa: 'Form địa chất dùng chung với móng cẩu tháp; hệ số tỷ lệ k theo Bảng A.1 TCVN 10304:2025. Cao độ lớp tính từ miệng hố khoan (mặt đất tự nhiên).',
    nhap: function (app) {
      var dc = app.state.diaChat;
      var hang = dc.lop.map(function (l, i) {
        var p = 'diaChat.lop.' + i + '.', laCat = l.loai === 'Cát';
        return [i + 1 + '', app.oChuBang(p + 'ten', 'Tên lớp', 54), app.oSoBang(p + 'caoDoDinh', 'Cao độ đỉnh', 70), app.oChonBang(p + 'loai', LOAI_DAT, 'Loại đất', true),
          app.oChonBang(p + 'tinhChat', TINH_CHAT, 'Tính chất hạt', false, !laCat), app.oChonBang(p + 'kichThuoc', KICH_THUOC, 'Kích thước hạt', false, !laCat),
          app.oSoBang(p + 'IL', 'IL', 56), app.oSoBang(p + 'e', 'e', 56),
          '<button type="button" class="btn-x" data-action="xoa-dong" data-ds="diaChat.lop" data-i="' + i + '"' + (dc.lop.length <= 1 ? ' disabled' : '') + '>✕</button>'];
      });
      return U.the('Cao độ', '<div class="params">' +
        app.oNhapSo('diaChat.cotMatDat', 'Cao độ mặt đất tự nhiên (miệng hố khoan) trong hệ cao độ mô hình ETABS', '', 'm',
          'Ví dụ cốt ±0,000 của công trình cao hơn mặt đất tự nhiên 0,48 m thì nhập −0,48. Khác nhau theo từng dự án.') +
        app.oNhapSo('diaChat.caoDoDay', 'Cao độ đáy lớp cuối (từ miệng hố khoan)', '', 'm') + '</div>') +
        U.the('Các lớp đất – hố khoan ' + esc(dc.hoKhoan || ''), U.bang(['STT', 'Tên lớp', 'Cao độ đỉnh', 'Loại đất', 'Tính chất hạt', 'Kích thước hạt', 'I<sub>L</sub>', 'e', ''], hang,
          { donVi: ['', '', 'm', '', '', '', '', '', ''], lop: 'tbl-nhap tbl-dia-chat' }) +
          '<p><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="diaChat.lop">+ Thêm lớp</button></p>' +
          '<p class="hint">Tính chất và kích thước hạt chỉ dùng cho đất cát.</p>');
    },
    ketQua: function (app) {
      var k = kqTinh(app);
      if (!k.dc || !k.dc.hopLe) return U.canhBao('fail', ((k.dc && k.dc.loi) || []).map(esc).join('<br>'));
      return U.the('Lớp đất theo hệ cao độ mô hình', U.bang(['Lớp', 'Loại', 'Đỉnh', 'Đáy', 'I<sub>L</sub>', 'e', 'k'], k.lop.map(function (l) {
        return [esc(l.ten), esc(l.loai), so(l.dinh, 2), so(l.day, 2), so(l.IL, 2), so(l.e, 2), so(l.k, 0)];
      }), { donVi: ['', '', 'm', 'm', '', '', 'kN/m⁴'], canhTrai: [0, 1] }));
    }
  };

  TRANG['ket-qua'] = {
    tieuDe: 'Kết quả kiểm tra',
    moTa: 'Mỗi dòng là một cây kingpost trong một giai đoạn: nội lực bao các mặt cắt và tổ hợp, tỷ số lớn nhất của từng kiểm tra. Tỷ số &lt; 1 là đạt.',
    nhap: function (app) {
      return (app.state.etabs.ketQua ? U.the('Hình 3D các cây kingpost', '<div data-h3d="kp" data-cao="480"></div>') : '') +
        '<div class="params">' + app.oChon('tinhToan.locGiaiDoan', [{ v: '', t: 'Tất cả giai đoạn' }].concat((r(app) ? r(app).hinhHoc.giaiDoan : []).map(function (g) {
        return { v: String(g.giaiDoan), t: 'GĐ' + g.giaiDoan + ' – Story ' + g.story }; })), 'Giai đoạn') +
        app.oChon('tinhToan.locMuc', [{ v: '', t: 'Tất cả cây' }, { v: '0.9', t: 'Tỷ số ≥ 0,9' }, { v: '1', t: 'Không đạt' }], 'Hiển thị') + '</div>';
    },
    ketQua: function (app) {
      var R = r(app);
      if (!R) return loiHtml(app);
      var the = '<div class="the-so">' + ['ktBen', 'ktOd', 'ktCat', 'ktDoManh'].map(function (k) {
        var m = R.max[k];
        return '<div><div class="nhan">' + TEN_KT[k] + ' lớn nhất</div><div class="gt' + (m && m.giaTri >= 1 ? ' fail' : '') + '">' + so(m ? m.giaTri : null, 3) + '</div>' +
          '<div class="nhan">' + (m ? 'GĐ' + m.giaiDoan + ' · ' + esc(m.label) : '') + '</div></div>';
      }).join('') + '<div><div class="nhan">Đoạn không đạt</div><div class="gt' + (R.soKhongDat ? ' fail' : '') + '">' + R.soKhongDat + ' / ' + R.tongHop.length + '</div>' +
        '<div class="nhan">' + U.nhanKl(R.soKhongDat === 0) + '</div></div></div>';
      var loc = app.state.tinhToan.locGiaiDoan, muc = Number(app.state.tinhToan.locMuc || 0);
      var ds = R.tongHop.filter(function (t) { return (!loc || String(t.giaiDoan) === loc) && t.ktMax >= muc; })
        .sort(function (a, b) { return a.giaiDoan - b.giaiDoan || b.ktMax - a.ktMax; });
      var hang = ds.map(function (t) {
        return ['GĐ' + t.giaiDoan + (t.dai != null ? ' · đài ' + so(t.dai, 2) : ''), esc(t.label), esc(t.tietDien), so(t.Lx, 2), so(t.Ly, 2), so(t.P, 0), so(t.M2, 1), so(t.M3, 1), soO(t.ktBen), soO(t.ktOd), soO(t.ktCat), soO(t.ktDoManh),
          '<span title="' + esc(moTaTH(t.dongXau.thXauNhat)) + '">' + esc(t.dongXau.thXauNhat) + '</span> · ' + esc(t.dongXau.combo), U.nhanKl(t.dat)];
      });
      return loiHtml(app) + U.the('Tổng hợp', the + '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="xuat-excel-mau">Xuất Excel theo file mẫu (.xlsm)</button> <button type="button" class="btn btn-ghost" data-action="xuat-excel">Xuất Excel có công thức (.xlsx)</button></p>' +
        '<p class="hint">File Excel gồm số liệu ETABS, tiết diện, địa chất, chiều dài tính toán và toàn bộ bước kiểm tra TCVN 5575:2024 bằng công thức Excel để đối chiếu.</p>') + U.the('Theo cây và giai đoạn (' + ds.length + ' dòng)',
        U.bang(['GĐ', 'Cây', 'Tiết diện', 'L<sub>tt,x</sub>', 'L<sub>tt,y</sub>', '|P|max', 'M2max', 'M3max', 'Bền', 'Ổn định', 'Cắt', 'λ/[λ]', 'TH · tổ hợp', 'Kết luận'], hang,
          { donVi: ['', '', '', 'm', 'm', 'kN', 'kNm', 'kNm', '', '', '', '', '', ''], canhTrai: [0, 1, 2, 12], lop: 'tbl-kq', noiBat: function (i) { return !ds[i].dat; } }));
    }
  };

  TRANG['chi-tiet'] = {
    tieuDe: 'Chi tiết cây bất lợi nhất mỗi giai đoạn',
    moTa: 'Các đại lượng trung gian của mặt cắt bất lợi nhất (như một dòng của sheet Kiem tra trong Excel), theo TCVN 5575:2024.',
    nhap: function () { return ''; },
    ketQua: function (app) {
      var R = r(app);
      if (!R) return loiHtml(app);
      return R.hinhHoc.giaiDoan.map(function (g) {
        var ds = R.tongHop.filter(function (t) { return t.giaiDoan === g.giaiDoan; });
        if (!ds.length) return '';
        var t = ds.reduce(function (a, b) { return b.ktMax > a.ktMax ? b : a; });
        var d = t.dongXau, th = d.theoTH.filter(function (x) { return x.th === d.thXauNhat; })[0], k = th.kq;
        var dong = function (nhan, ky, gt, dv) { return '<div class="lbl">' + nhan + '</div><div class="val"><span class="sym">' + ky + '</span><span class="num">' + gt + '</span><span class="unit">' + (dv || '') + '</span></div>'; };
        return U.the('GĐ' + g.giaiDoan + ' – cây ' + esc(t.label) + ' (' + esc(t.tietDien) + ') ' + U.nhanKl(t.dat),
          '<div class="grid-2"><div class="params">' +
          dong('Tổ hợp / mặt cắt', '', esc(d.combo) + ' · trạm ' + so(d.station, 2) + ' m') + dong('Trường hợp lệch tâm', '', esc(moTaTH(th.th))) +
          dong('Lực dọc', 'N =', so(Math.abs(th.d.P), 1), 'kN') + dong('Mô men (kể lệch tâm)', 'M<sub>2</sub> =', so(th.d.M2, 2), 'kNm') + dong('', 'M<sub>3</sub> =', so(th.d.M3, 2), 'kNm') +
          dong('Chiều dài tính toán', 'L<sub>x</sub> =', so(th.d.Lx, 2), 'm') + dong('', 'L<sub>y</sub> =', so(th.d.Ly, 2), 'm') +
          dong('Độ mảnh', 'λ<sub>x</sub> =', so(k.lx, 1)) + dong('', 'λ<sub>y</sub> =', so(k.ly, 1)) +
          dong('Độ lệch tâm tương đối', 'm<sub>x</sub> =', so(k.mx, 3)) + dong('', 'm<sub>y</sub> =', so(k.my, 3)) +
          '</div><div class="params">' +
          dong('Hệ số ổn định (loại ' + k.loaiX + ' / ' + k.loaiY + ')', 'φ<sub>x</sub> =', so(k.phiX, 3)) + dong('', 'φ<sub>y</sub> =', so(k.phiY, 3)) +
          dong('Ổn định khi uốn', 'φ<sub>b</sub> =', so(k.phiB, 3)) + dong('Hệ số c (9.2.5)', 'c =', so(k.c, 3)) +
          dong('Hệ số hình dạng', 'η<sub>x</sub> =', so(k.etaX, 3)) + dong('', 'η<sub>y</sub> =', so(k.etaY, 3)) +
          dong('Nén lệch tâm (Bảng D.3)', 'φ<sub>e,x</sub> =', so(k.phiEx, 3)) + dong('', 'φ<sub>e,y</sub> =', so(k.phiEy, 3)) + dong('', 'φ<sub>exy</sub> =', so(k.phiExy, 3)) +
          dong('Bền', '', soO(k.ktBen)) + dong('Ổn định', '', soO(k.ktOd)) + dong('Cắt', '', soO(k.ktCat)) + dong('Độ mảnh λ / [λ]', '', so(k.lamMax, 1) + ' / ' + so(k.lamGH, 1)) +
          '</div></div>');
      }).join('');
    }
  };

  // ---------------- Hành động ----------------
  function nhanKetQua(app, kq, nguon) {
    var ghiChu = KP.calc.nhanKetQuaEtabs(app.state, kq);
    if (!kq.noiLuc && app.state.etabs.toHopChon.length === 0 && kq.toHopCo && kq.toHopCo.length) app.state.etabs.toHopChon = [kq.toHopCo[0]];
    if (kq.noiLuc && app.state.etabs.toHopCach === 'chon') app.state.etabs.toHopChon = (kq.toHop || []).slice();
    E.nhan = { nguon: nguon, ghiChu: ghiChu };
    app.capNhat(true);
    app.datTrangThai((kq.noiLuc ? 'Đã lấy ' + kq.noiLuc.length + ' dòng nội lực' : 'Đã đọc danh sách') + ' (' + nguon + ')');
  }
  function veLaiEtabs(app) { if (app.trang === 'etabs') app.ve(); }
  // Gọi cầu nối: lenh kiem-tra / dang-ky / kingpost-doc
  function chayLenh(app, action, lenh, duLieu, thoiGian, xong) {
    if (E.dangChay) return;
    E.dangChay = action;
    veLaiEtabs(app);
    CC1.etabs.chay(lenh, duLieu, { duongDanEtabs: app.state.etabs.duongDan, thoiGianToiDa: thoiGian }).then(function (kq) {
      E.dangChay = '';
      xong(kq);
      veLaiEtabs(app);
    });
  }
  function layTuEtabs(app, coNoiLuc) {
    var s = app.state.etabs;
    var toHop = !coNoiLuc ? [] : s.toHopCach === 'chon' ? s.toHopChon.slice() : ['*'];
    if (coNoiLuc && !toHop.length) { window.alert('Chọn ít nhất một tổ hợp (hoặc chọn "Mọi tổ hợp tải trọng của mô hình").'); return; }
    if (s.nguon === 'group' && !String(s.group || '').trim()) { window.alert('Nhập tên group kingpost trong ETABS.'); return; }
    app.datTrangThai(coNoiLuc ? 'Đang lấy số liệu và nội lực từ ETABS…' : 'Đang đọc danh sách từ ETABS…');
    chayLenh(app, coNoiLuc ? 'etabs-lay-tu-dong' : 'etabs-doc', 'kingpost-doc',
      { nguon: s.nguon, group: String(s.group || '').trim(), toHop: toHop, chayPhanTich: !!s.chayPhanTich }, coNoiLuc ? 20 * 60 * 1000 : 3 * 60 * 1000, function (kq) {
        var k = kq.ketQua;
        E.lay = { ok: kq.ok, loi: kq.loi, goiY: kq.goiY, goiYThem: kq.goiYThem, thongTin: kq.thongTin, buoc: kq.buoc, thuHam: kq.thuHam, cauNoi: kq.cauNoi,
          soCot: k && k.cot ? k.cot.length : 0, soDong: k && k.noiLuc ? k.noiLuc.length : 0, toHop: k && k.toHop };
        if (!kq.ok) {
          if (kq.danhSach) { s.danhSach = Object.assign({}, s.danhSach || {}, kq.danhSach); app.luu(); }
          app.datTrangThai('Chưa lấy được số liệu ETABS');
          return;
        }
        if (!coNoiLuc) E.lay = null;
        nhanKetQua(app, k, 'ETABS');
      });
  }

  function themHinh(app, nguon, kieu) {
    return KP.hinh.them(nguon, kieu).then(function (h) {
      var tm = app.state.thuyetMinh; tm.hinh = tm.hinh || [];
      tm.hinh.push({ id: h.id, muc: tm.hinh.length && tm.hinh[tm.hinh.length - 1].muc === 'noi-luc' ? 'noi-luc' : 'mo-hinh', chuThich: '', w: h.w, h: h.h, dinhDang: h.dinhDang });
      return KP.hinh.nap([h.id]);
    }).then(function () { app.luu(); app.veNhap(); app.datTrangThai('Đã thêm hình'); },
      function (e) { window.alert('Không thêm được hình: ' + e.message); });
  }
  var HANH_DONG = {
    'xuat-excel-mau': function (el, app) {
      var k = app.kq || {};
      if (!k.r) { window.alert((k.loi || ['Chưa có kết quả tính toán']).join('\n')); return; }
      if (CC1.giayPhep && CC1.giayPhep.khoaTinhToan) { app.datTrangThai('Giấy phép đã hết hạn: chỉ xem dự án, không xuất file.'); return; }
      var dt = globalThis.mctDesktop;
      var layMau = dt && dt.docMauExcel ? dt.docMauExcel().then(function (r) { if (!r || !r.ok) throw new Error((r && r.loi) || 'Không đọc được file mẫu'); return r.data; })
        : new Promise(function (ok, loi) {   // trình duyệt: chọn file mẫu .xlsm
          var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsm';
          inp.onchange = function () { if (!inp.files[0]) return loi(new Error('Chưa chọn file mẫu')); var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.onerror = loi; fr.readAsArrayBuffer(inp.files[0]); };
          inp.click();
        });
      app.datTrangThai('Đang điền số liệu vào file Excel mẫu…');
      layMau.then(function (buf) {
        return (globalThis.JSZip ? Promise.resolve() : U.napScript('../nen-tang/vendor/jszip-3.10.1.min.js')).then(function () { return KP.xuat.excelMau(app.state, k, buf); });
      }).then(function (b) {
        U.taiXuong(new Blob([b], { type: 'application/vnd.ms-excel.sheet.macroEnabled.12' }), KP.xuat.tenFileMau(app.state));
        app.datTrangThai('Đã xuất ' + KP.xuat.tenFileMau(app.state) + ' – mở bằng Excel, bấm "Cập nhật bảng kiểm tra" một lần');
      }).catch(function (e) { app.datTrangThai('Lỗi xuất Excel mẫu: ' + e.message); window.alert('Không xuất được Excel theo file mẫu: ' + e.message); });
    },
    'xuat-excel': function (el, app) {
      var k = app.kq || {};
      if (!k.r) { window.alert((k.loi || ['Chưa có kết quả tính toán']).join('\n')); return; }
      if (CC1.giayPhep && CC1.giayPhep.khoaTinhToan) { app.datTrangThai('Giấy phép đã hết hạn: chỉ xem dự án, không xuất file.'); return; }
      app.datTrangThai('Đang tạo file Excel (công thức)… có thể mất vài giây');
      setTimeout(function () {
        (globalThis.ExcelJS ? Promise.resolve() : U.napScript('../nen-tang/vendor/exceljs-4.4.0.min.js')).then(function () {
          return KP.xuat.excel(app.state, k);
        }).then(function (b) {
          U.taiXuong(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), KP.xuat.tenFileExcel(app.state));
          app.datTrangThai('Đã xuất ' + KP.xuat.tenFileExcel(app.state));
        }).catch(function (e) { app.datTrangThai('Lỗi xuất Excel: ' + e.message); window.alert('Không xuất được Excel: ' + e.message); });
      }, 30);
    },
    'hinh-file': function (el, app) {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg'; inp.multiple = true;
      inp.onchange = function () { var fs = Array.prototype.slice.call(inp.files); fs.reduce(function (p, f) { return p.then(function () { return themHinh(app, f, f.type); }); }, Promise.resolve()); };
      inp.click();
    },
    'hinh-dan': function (el, app) {
      var dt = globalThis.mctDesktop;
      if (dt && dt.anhClipboard) { dt.anhClipboard().then(function (r) { if (!r.ok) window.alert(r.loi); else themHinh(app, new Uint8Array(r.png), 'image/png'); }); return; }
      if (!navigator.clipboard || !navigator.clipboard.read) { window.alert('Trình duyệt không cho đọc clipboard – dùng "Thêm hình từ file".'); return; }
      navigator.clipboard.read().then(function (ds) {
        var it = ds.filter(function (d) { return d.types.some(function (t) { return /^image\//.test(t); }); })[0];
        if (!it) { window.alert('Clipboard không có ảnh.'); return; }
        var t = it.types.filter(function (x) { return /^image\//.test(x); })[0];
        return it.getType(t).then(function (b) { return themHinh(app, b, t); });
      }, function (e) { window.alert('Không đọc được clipboard: ' + e.message); });
    },
    'hinh-chup': function (el, app) {
      app.datTrangThai('Đang chụp cửa sổ ETABS…');
      globalThis.mctDesktop.chupEtabs({ cach: 'cua-so' }).then(function (r) { if (!r.ok) window.alert(r.loi); else themHinh(app, new Uint8Array(r.png), 'image/png'); });
    },
    'hinh-xoa': function (el, app) {
      var i = Number(el.getAttribute('data-i')), h = app.state.thuyetMinh.hinh.splice(i, 1)[0];
      if (h) KP.hinh.xoa(h.id);
      app.luu(); app.veNhap();
    },
    'hinh-len': function (el, app) {
      var i = Number(el.getAttribute('data-i')), a = app.state.thuyetMinh.hinh;
      if (i > 0) { var t = a[i]; a[i] = a[i - 1]; a[i - 1] = t; app.luu(); app.veNhap(); }
    },
    'etabs-kiem-tra': function (el, app) {
      app.datTrangThai('Đang kết nối ETABS…');
      chayLenh(app, 'etabs-kiem-tra', 'kiem-tra', null, 90000, function (kq) {
        E.kiemTra = kq; E.dangKy = null;
        app.datTrangThai(kq.ok ? 'Đã kết nối ETABS' : 'Chưa kết nối được ETABS');
      });
    },
    'etabs-dang-ky': function (el, app) { chayLenh(app, 'etabs-dang-ky', 'dang-ky-giao-dien', null, 90000, function (kq) { E.dangKy = kq; }); },
    'etabs-go-dang-ky': function (el, app) { chayLenh(app, 'etabs-go-dang-ky', 'go-dang-ky-giao-dien', null, 90000, function (kq) { E.dangKy = kq; }); },
    'etabs-doc': function (el, app) { layTuEtabs(app, false); },
    'etabs-lay-tu-dong': function (el, app) { layTuEtabs(app, true); },
    'chon-to-hop': function (el, app) {
      var ten = el.getAttribute('data-ten'), ds = app.state.etabs.toHopChon, i = ds.indexOf(ten);
      if (el.checked && i < 0) ds.push(ten); else if (!el.checked && i >= 0) ds.splice(i, 1);
      app.luu(); app.veNhap();
    },
    'nhap-file-etabs': function (el, app) {
      U.chonFile('.json,application/json').then(function (f) {
        var d;
        try { d = JSON.parse(f.chuoi); } catch (e) { window.alert('File không đọc được: ' + e.message); return; }
        var kq = d && d.ketQua ? d.ketQua : d;
        if (!kq || !kq.cot || !kq.tietDien) { window.alert('File ' + f.ten + ' không phải kết quả lệnh kingpost-doc của cầu nối ETABS.'); return; }
        if (d.ok === false) { window.alert('File ghi lỗi: ' + d.loi); return; }
        if (!kq.noiLuc) window.alert('File ' + f.ten + ' chỉ có danh sách (chưa có nội lực). Chạy lại cầu nối với --to-hop để lấy nội lực.');
        E.lay = null;
        nhanKetQua(app, kq, f.ten);
        veLaiEtabs(app);
      });
    },
    'dai-dat-lai': function (el, app) { (app.state.hinhHoc.daiCay || []).forEach(function (x) { x.dai = ''; }); app.capNhat(true); },
    'tang-ap-dung': function (el, app) {
      var hh = app.state.hinhHoc, n = hh.tang.length;
      hh.tang.forEach(function (t, i) { if (i < n - 1) t.hDam = hh.hDam; if (i > 0 && i < n - 1) t.daoThem = hh.daoThem; });
      app.capNhat(true);
    }
  };

  // ---------------- Khởi động ----------------
  CC1.word.datCauHinh({ tenPhanMem: 'Kingpost CC1', loaiBia: 'TÍNH TOÁN', tienToTen: '', nguoiTao: 'Phần mềm Kingpost CC1' });
  var app = CC1.taoUngDung({
    module: 'kingpost', ten: 'Kingpost', phienBan: KP.macDinh.phienBan, khoaLuu: 'kingpost.du-lieu.v1', duoiFile: '.kp.json',
    macDinh: KP.macDinhUngDung, muc: MUC, trang: TRANG, trangDau: 'etabs', hanhDong: HANH_DONG,
    dongMoi: { 'hinhHoc.tang': function (a) {
        // thêm một cốt sàn ngay trước cốt cuối (đáy sàn cuối): Story kế tiếp chưa dùng trong ETABS (nếu có), cao độ thấp hơn cốt trên 3,5 m
        var t = a.state.hinhHoc.tang, cuoi = t[t.length - 1], tren = t.length > 1 ? t[t.length - 2] : cuoi;
        var dung = t.map(function (x) { return x.story; }), ds = dsStory(a, '').map(function (x) { return x.v; });
        var story = ds.filter(function (x) { return dung.indexOf(x) < 0 && x !== 'Base'; })[0] || '';
        var moi = { ten: story || 'B' + t.length, story: story, cote: Math.round(((Number(tren.cote) || 0) - 3.5) * 100) / 100, hDam: a.state.hinhHoc.hDam, daoThem: a.state.hinhHoc.daoThem, ghiChu: '' };
        t.splice(t.length - 1, 0, moi);
        if (Number(cuoi.cote) > moi.cote - 3.5) cuoi.cote = Math.round((moi.cote - 3.5) * 100) / 100;
        return null;
      },
      'hinhHoc.dayDai': function (a) { var d = a.state.hinhHoc.dayDai; return d.length ? d[d.length - 1] + 1 : 1; },
      'diaChat.lop': function (a) { var l = a.state.diaChat.lop; var c = JSON.parse(JSON.stringify(l[l.length - 1])); c.ten = ''; c.caoDoDinh = (Number(c.caoDoDinh) || 0) - 2; return c; } },
    tinh: function (s) { return KP.calc.tinhUngDung(s); },
    phuDe: function (s) { return [s.duAn.ten, s.duAn.hangMuc].filter(Boolean).join(' · '); },
    tenDuAn: function (s) { return 'Kingpost_' + (s.duAn.ten || 'du-an'); },
    trangThaiMuc: function (id, a) {
      var k = a.kq || {};
      switch (id) {
        case 'etabs': return a.state.etabs.ketQua ? true : null;
        case 'tiet-dien': return k.nhap ? k.nhap.hopLe : null;
        case 'dia-chat': return k.dc ? !!k.dc.hopLe : null;
        case 'giai-doan': return k.r ? true : null;
        case 'ket-qua': case 'chi-tiet': return k.r ? k.r.soKhongDat === 0 : null;
        default: return undefined;
      }
    },
    xuatThuyetMinh: function (a) {
      var k = a.kq || {};
      if (!k.r) return Promise.reject(new Error((k.loi || ['Chưa có kết quả tính toán']).join('; ')));
      return (globalThis.docx ? Promise.resolve() : U.napScript('../nen-tang/vendor/docx-9.15.3.umd.js')).then(function () {
        return KP.hinh.duLieu((a.state.thuyetMinh.hinh || []).map(function (h) { return h.id; })).then(function (hinh) {
          var doc = KP.baoCao.taoThuyetMinh(a.state, k, { hinh: hinh });
          return globalThis.docx.Packer.toBlob(doc).then(function (blob) { return { blob: blob, ten: KP.baoCao.tenFile(a.state) }; });
        });
      });
    }
  });
  if (CC1.hinh3d && KP.canh3d) CC1.hinh3d.gan(app, function (loai) { return loai === 'kp' ? KP.canh3d(app.state, app.kq) : null; });
  KP.app = app.khoiDong();
  KP.hinh.nap((KP.app.state.thuyetMinh.hinh || []).map(function (h) { return h.id; })).then(function () { if (KP.app.trang === 'noi-dung') KP.app.veNhap(); });
})(globalThis.KP, globalThis.CC1);
