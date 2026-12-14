// Giao diện CC1 Hầm – dựng trên khung dùng chung nen-tang/js/ha-tang.js (CC1.taoUngDung)
//   Chọn loại hầm → Thông tin dự án → các bước (hướng dẫn + bài kiểm tra) → Tổng hợp và xuất Word / Excel.
(function (HAM, CC1) {
  'use strict';
  var U = CC1.ui, esc = U.esc, so = U.so;
  var app;

  function bienPhap(s) { return HAM.bienPhap[s.bienPhap] || null; }
  function buocTheoTrang(s, idTrang) {
    var bp = bienPhap(s); if (!bp) return null;
    var id = idTrang.replace(/^b-/, '');
    return bp.buoc.filter(function (b) { return b.id === id; })[0] || null;
  }
  function trangCua(b) { return b.id === 'tong-hop' ? 'tong-hop' : 'b-' + b.id; }
  function ttHtml(tt, ghi) { return tt === true ? U.nhanKl(true) : tt === false ? U.nhanKl(false) : '<span class="muted">' + esc(ghi || 'chưa xong') + '</span>'; }
  function ctxBai(a, id) { return { P: 'bai.' + id + '.', st: a.state.bai[id], kq: a.kq && a.kq.bai[id], chung: a.state.chung }; }

  // ---------- danh mục bên trái (dựng theo biện pháp đang chọn) ----------
  var MUC = { map: function (fn) {
    var s = app.state, bp = bienPhap(s), ds = [{ nhom: 'Loại hầm' }, { id: 'chon', ma: '', ten: bp ? bp.ten + ' (đổi loại hầm)' : 'Chọn loại hầm' }];
    if (bp) {
      ds.push({ nhom: 'Dự án' }, { id: 'du-an', ma: '', ten: 'Thông tin dự án' }, { id: 'tong-quan', ma: '', ten: 'Tổng quan 3D' }, { nhom: 'Các bước – ' + bp.ten });
      var n = 0;
      bp.buoc.forEach(function (b) { if (b.id === 'tong-hop') ds.push({ nhom: 'Hoàn tất' }, { id: 'tong-hop', ma: '', ten: b.ten }); else ds.push({ id: trangCua(b), ma: String(++n), ten: b.ten }); });
    }
    return ds.map(fn);
  } };

  var TRANG = {};

  TRANG.chon = {
    tieuDe: 'Chọn loại hầm cần tính',
    moTa: 'Mỗi biện pháp thi công có các bước làm tuần tự: hướng dẫn, số liệu cần chuẩn bị và các bài kiểm tra. Làm xong các bước thì xuất thuyết minh Word và bảng tính Excel.',
    nhap: function (a) {
      var cu = a.state.bienPhap;
      return '<div class="luoi-bp">' + HAM.thuTuBienPhap.map(function (id) {
        var bp = HAM.bienPhap[id], soBuoc = bp.buoc.length - 2, nBai = bp.buoc.filter(function (b) { return b.bai; }).length;
        return '<div class="the-bp' + (cu === id ? ' chon' : '') + '"><h3>' + esc(bp.ten) + (bp.dangSoan ? '<span class="nhan-nhap">đang soạn</span>' : '') + '</h3>' +
          '<p>' + esc(bp.moTa) + '</p><p class="hint">' + soBuoc + ' bước kiểm tra' + (bp.dangSoan ? ' (dự kiến)' : ', ' + nBai + ' bài tính đã gộp trong phần mềm') + '</p>' +
          '<p class="hang-nut"><button type="button" class="btn' + (cu === id ? '' : ' btn-ghost') + '" data-action="chon-bien-phap" data-id="' + id + '">' + (cu === id ? 'Tiếp tục biện pháp này' : 'Chọn biện pháp này') + '</button></p></div>';
      }).join('') + '</div>' +
        '<p class="hint">Nội dung hướng dẫn từng bước là bản nháp do phần mềm soạn sẵn, chờ kỹ sư CC1 duyệt và chỉnh theo quy trình của công ty.</p>';
    },
    ketQua: function () { return ''; }
  };

  TRANG['du-an'] = {
    tieuDe: 'Thông tin dự án',
    moTa: 'Thông tin in trên khung tiêu đề, trang bìa, trang ký và nội dung văn bản của thuyết minh.',
    nhap: function (a) {
      return U.the('Thông tin chung', '<div class="grid-2">' + a.oChu('duAn.ten', 'Dự án') + a.oChu('duAn.goiThau', 'Gói thầu') + a.oChu('duAn.diaDiem', 'Địa điểm') + a.oChu('duAn.hangMuc', 'Hạng mục') +
        a.oChu('duAn.tenTM', 'Tên thuyết minh') + a.oChu('duAn.moTa', 'Dòng phụ đề in nghiêng dưới tên (trống = tên biện pháp)') + a.oChu('duAn.trangThai', 'Trạng thái hồ sơ (ô phải khung tiêu đề)') + '</div>') +
        U.the('Các đơn vị (trang ký)', '<div class="grid-2">' + a.oChu('duAn.chuDauTu', 'Chủ đầu tư') + a.oChu('duAn.tuVanGiamSat', 'Tư vấn giám sát') + a.oChu('duAn.nhaThau', 'Nhà thầu') + a.oChu('duAn.donViThamTra', 'Đơn vị thẩm tra') + '</div>') +
        U.the('Nội dung thuyết minh', a.oVan('thuyetMinh.tongQuan', '1.1 Mô tả thêm về biện pháp (mỗi dòng một đoạn; trống = chỉ dùng mô tả mặc định)', 3) +
          a.oVan('thuyetMinh.coSo', '1.3 Cơ sở tính toán bổ sung (báo cáo địa chất, bản vẽ, yêu cầu chủ đầu tư…)', 3) + a.oVan('thuyetMinh.nhanXet', 'Nhận xét / kiến nghị thêm ở phần Kết luận (mỗi dòng một ý)', 3)) +
        U.the('Lưu / mở dự án', '<p class="hang-nut"><button type="button" class="btn" data-action="du-an-luu">Lưu dự án (.ham.json)</button><button type="button" class="btn btn-ghost" data-action="du-an-mo">Mở dự án…</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-moi">Dự án mới</button></p><p class="hint">Số liệu tự lưu trên máy này sau mỗi lần sửa; file dự án dùng để chuyển sang máy khác.</p>');
    },
    ketQua: function () { return ''; }
  };

  function theHuongDan(b, so) {
    var h = b.huongDan, tieu = (so ? 'Bước ' + so + ' – ' : '') + esc(b.ten);
    if (!h) return U.the('Hướng dẫn – ' + tieu, '<p class="alert alert-info">Bước này đang được soạn: chưa có hướng dẫn và bài kiểm tra trong phần mềm.</p>');
    var ds = function (tieuDe, arr, ol) { return arr && arr.length ? '<h3>' + tieuDe + '</h3><' + (ol ? 'ol' : 'ul') + '>' + arr.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</' + (ol ? 'ol' : 'ul') + '>' : ''; };
    return U.the('Hướng dẫn – ' + tieu + '<span class="nhan-nhap">bản nháp – chờ duyệt</span>', '<div class="huong-dan"><p>' + esc(h.mucDich) + '</p>' +
      ds('Số liệu cần chuẩn bị', h.soLieu, false) + ds('Các bước thực hiện', h.cacBuoc, true) + ds('Tiêu chuẩn / căn cứ', h.tieuChuan, false) + ds('Lưu ý', h.luuY, false) + '</div>');
  }

  function theChung(a) {
    var h = a.state.chung.hinhHoc;
    var thieuCoLoi = !(typeof h.daiHo === 'number' && typeof h.chanTuong === 'number' && typeof h.mnnNgoai === 'number');
    return U.the('Số liệu chung', (thieuCoLoi ? U.canhBao('warn', 'Cần nhập tối thiểu: cao độ đáy hố, chân tường và MNN ngoài tường để các bài kiểm tra tính được.') : '') +
      '<h3>Hình học và mực nước – cao độ (m, âm dưới mặt đất)</h3><div class="params">' +
      a.oNhapSo('chung.hinhHoc.daiHo', 'Cao độ đáy hố đào', 'z_đáy', 'm') + a.oNhapSo('chung.hinhHoc.chanTuong', 'Cao độ chân tường vây', 'z_chân', 'm') +
      a.oNhapSo('chung.hinhHoc.mnnNgoai', 'Cao độ MNN ngoài tường vây', 'z_MNN,ng', 'm') + a.oNhapSo('chung.hinhHoc.mnnTrong', 'Cao độ MNN trong hố đào (sau hạ nước)', 'z_MNN,tr', 'm') +
      a.oNhapSo('chung.hinhHoc.bienKhongTham', 'Cao độ biên không thấm', 'z_KT', 'm') + '</div>' +
      '<h3>Đất đáy hố đào</h3><div class="grid-2">' + a.oChu('chung.dat.ten', 'Tên lớp đất') + '</div><div class="params">' +
      a.oNhapSo('chung.dat.gamma', 'Dung trọng tự nhiên', 'γ', 'kN/m³') + a.oNhapSo('chung.dat.Gs', 'Tỷ trọng hạt', 'G_s', '') + a.oNhapSo('chung.dat.e', 'Hệ số rỗng', 'e', '') + '</div>' +
      '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="nap-mau-chung" title="Nạp số liệu mẫu của sheet SAND BOILING 1-1 để chạy thử">Nạp số liệu mẫu để chạy thử</button></p>' +
      '<p class="hint">Số liệu này dùng chung cho mọi bài; mỗi mặt cắt của bài vẫn có thể chuyển sang số liệu riêng.</p>') + theMatBang(a);
  }
  // Mặt bằng hố đào – chỉ dùng cho hình 3D (không vào bài tính)
  function theMatBang(a) {
    if (!a.state.chung.mb) a.state.chung.mb = HAM.macDinhUngDung().chung.mb;
    var semi = a.state.bienPhap !== 'bottom-up';
    return U.the('Mặt bằng hố đào (cho hình 3D)', '<div class="params">' +
      a.oNhapSo('chung.mb.dai', 'Chiều dài hố đào (trục x)', 'L', 'm') + a.oNhapSo('chung.mb.rong', 'Chiều rộng hố đào (trục y)', 'B', 'm') +
      a.oNhapSo('chung.mb.dayTuong', 'Chiều dày tường vây / cừ', 't', 'm') + a.oNhapSo('chung.mb.luoiKP', 'Bước lưới kingpost / thanh chống', 'a', 'm') +
      a.oChon('chung.mb.loaiTuong', [{ v: '', t: 'Theo biện pháp' }, { v: 'tuong', t: 'Tường vây BTCT' }, { v: 'cu', t: 'Cừ larsen' }, { v: 'coc', t: 'Cọc vây' }], 'Loại tường', '', '') + '</div>' +
      '<div class="grid-2">' + a.oChu('chung.mb.caoDoChong', semi ? 'Cao độ các sàn làm chống (m, cách nhau dấu ;)' : 'Cao độ các tầng chống (m, cách nhau dấu ;)') + '</div>' +
      '<div data-h3d="so-do" data-cao="380"></div>' +
      '<p class="hint">Hình 3D chỉ để hình dung: vị trí thanh chống, kingpost bố trí theo bước lưới nhập, không thay bản vẽ. Ô để trống → phần mềm dùng kích thước minh hoạ và ghi rõ dưới hình. Màu theo hệ số sử dụng lớn nhất của các bài kiểm tra từng bộ phận.</p>');
  }

  function theNgoai(a, b) {
    var nn = a.state.buocNgoai[b.id] || {};
    return U.the('Kết quả kiểm tra bước này', '<p class="alert alert-info">Bài tính của bước này <strong>chưa gộp vào phần mềm</strong>. ' +
      (b.module ? 'Dùng module riêng rồi ghi kết quả vào đây.' : 'Dùng bảng tính Excel của CC1 rồi ghi kết quả vào đây.') + ' Kết luận ghi bên dưới được đưa vào thuyết minh.</p>' +
      (b.module ? '<p class="hang-nut"><a class="btn btn-ghost" href="' + esc(b.module) + 'index.html" target="_blank" rel="noopener" data-action="mo-module-rieng" data-id="' + esc(String(b.module).replace(/^\.\.\/|\/$/g, '')) + '">Mở module riêng ↗</a></p>' : '') +
      '<p>' + a.oTick('buocNgoai.' + b.id + '.xong', 'Đã kiểm tra bước này bằng bảng tính / module riêng') + '</p>' +
      a.oVan('buocNgoai.' + b.id + '.ketQua', 'Kết quả và kết luận (mỗi dòng một ý, đưa vào thuyết minh)', 4, nn.xong ? '' : 'đánh dấu "đã kiểm tra" khi xong'));
  }

  function trangBuoc(idTrang) {
    return {
      get tieuDe() { var b = app && app.state && buocTheoTrang(app.state, idTrang); return b ? b.ten : 'Bước'; },
      moTa: 'Làm theo hướng dẫn, nhập số liệu rồi đọc kết quả kiểm tra của bước này.',
      nhap: function (a) {
        var b = buocTheoTrang(a.state, idTrang);
        if (!b) return U.canhBao('warn', 'Bước này không thuộc biện pháp đang chọn. Chọn lại loại hầm ở mục đầu danh mục.');
        var so = (a.kq.buoc.filter(function (x) { return x.id === b.id; })[0] || {}).so;
        var h = theHuongDan(b, so);
        if (b.id === 'du-lieu') return h + theChung(a);
        if (b.bai) {
          var td = a.state.bai[b.bai] && a.state.bai[b.bai].etabsTD;
          return h + (HAM.etabsTuDong && HAM.etabsTuDong.ap[b.bai] ? HAM.etabsTuDong.the(a, ctxBai(a, b.bai), b.bai) : '') +
            (td && td.hinh ? '<section class="card"><h2>Mô hình ETABS đã lấy (3D)</h2><div data-h3d="etabs-bai" data-bai="' + esc(b.bai) + '" data-cao="380"></div></section>' : '') + HAM.bai[b.bai].trang.nhap(a, ctxBai(a, b.bai));
        }
        return b.huongDan ? h + theNgoai(a, b) : h;
      },
      ketQua: function (a) {
        var b = buocTheoTrang(a.state, idTrang);
        if (b && b.id === 'du-lieu') { var kt = HAM.kiemTraChung(a.state.chung); return kt.loi.map(function (t) { return U.canhBao('fail', esc(t)); }).join('') + kt.canhBao.map(function (t) { return U.canhBao('warn', esc(t)); }).join('') || U.canhBao('info', 'Số liệu chung hợp lý.'); }
        return b && b.bai ? HAM.bai[b.bai].trang.ketQua(a, ctxBai(a, b.bai)) : '';
      }
    };
  }
  Object.keys(HAM.bienPhap).forEach(function (id) { HAM.bienPhap[id].buoc.forEach(function (b) { if (b.id !== 'tong-hop') TRANG['b-' + b.id] = trangBuoc('b-' + b.id); }); });

  // ---------- Tổng quan 3D: hình hố đào + thẻ chỉ số + danh sách kiểm tra (bấm để tới bước) ----------
  function coEtabs3d(a) { return !!(HAM.hinh3d && HAM.hinh3d.canhEtabs(a.state, a.kq)); }
  TRANG['tong-quan'] = {
    tieuDe: 'Tổng quan 3D',
    moTa: 'Hình hố đào tô màu theo hệ số sử dụng của các bài kiểm tra; bấm vào cấu kiện hoặc dòng kiểm tra để xem số liệu và mở bước tương ứng.',
    nhap: function (a) {
      if (!bienPhap(a.state)) return U.canhBao('warn', 'Chưa chọn loại hầm.');
      var co = coEtabs3d(a), m = a.state.hinh3dEtabs;
      if (!a.state.hien3d) a.state.hien3d = { nguon: 'etabs', group: 'ALL' };
      if (!a.state.hien3d.group) a.state.hien3d.group = 'ALL';
      return '<section class="card"><h2>Mô hình 3D của dự án</h2>' +
        '<p>Nguồn hình chính là <strong>mô hình ETABS của dự án</strong> (lệnh cầu nối "thanh-doc": thanh, vỏ, tiết diện, toạ độ thật). Sơ đồ từ số liệu nhập chỉ dùng khi chưa có mô hình ETABS và được ghi rõ là sơ đồ.</p>' +
        '<div class="params">' + a.oChon('hien3d.nguonLay', [{ v: 'group', t: 'Theo group' }, { v: 'chon', t: 'Các đối tượng đang chọn trong ETABS' }], 'Lấy đối tượng', '', '') + '</div>' +
        (a.state.hien3d.nguonLay === 'chon' ? '' : '<div class="grid-2">' + a.oChu('hien3d.group', 'Group trong ETABS (ALL = toàn bộ mô hình)') + '</div>') +
        '<p class="hang-nut"><button type="button" class="btn" data-action="h3d-lay-etabs">Lấy mô hình ETABS cho 3D</button>' +
        '<button type="button" class="btn btn-ghost" data-action="h3d-file-etabs">Mở file cầu nối thanh-doc (.json)</button>' +
        (m ? '<button type="button" class="btn btn-ghost" data-action="h3d-bo-etabs">Bỏ mô hình đã lấy</button>' : '') + '</p>' +
        (m ? '<p class="hint">Mô hình đã lấy: ' + esc(m.nguon || '') + (m.hinh && m.hinh.fileMoHinh ? ' – ' + esc(m.hinh.fileMoHinh) : '') + ' – ' + (m.hinh ? m.hinh.thanh.length + ' thanh, ' + m.hinh.vo.length + ' vỏ' : '') + (m.layLuc ? ', lúc ' + esc(new Date(m.layLuc).toLocaleString('vi-VN')) : '') + '.</p>' : '') +
        (co ? '<div class="params">' + a.oChon('hien3d.nguon', [{ v: 'etabs', t: 'Mô hình ETABS (hình dự án)' }, { v: 'so-do-minh-hoa', t: 'Sơ đồ minh hoạ từ số liệu nhập' }], 'Hiển thị', '', '') + '</div>' :
          U.canhBao('warn', 'Chưa có mô hình ETABS: hình dưới là <strong>SƠ ĐỒ MINH HOẠ</strong> dựng từ số liệu nhập, không phải hình dự án. Lấy mô hình ETABS (nút trên, hoặc nội lực ETABS ở các bước) để thấy hình thật.')) +
        '<div data-h3d="tong-quan" data-cao="560"></div></section>';
    },
    ketQua: function (a) {
      var k = a.kq, bp = bienPhap(a.state);
      if (!bp || !HAM.hinh3d) return '';
      var nk = HAM.hinh3d.nhomKiemTra(a.state, k), ds = nk.ds;
      var soDat = ds.filter(function (x) { return x.dat === true; }).length, soKhong = ds.filter(function (x) { return x.dat === false; }).length;
      var mx = ds.filter(function (x) { return typeof x.heSo === 'number'; }).sort(function (p, q) { return q.heSo - p.heSo; })[0];
      var p = HAM.hinh3d.thongSo(a.state), ce = !(a.state.hien3d && a.state.hien3d.nguon === 'so-do-minh-hoa') && HAM.hinh3d.canhEtabs(a.state, k);
      var kpi = function (nhan, gt, phu, lop) { return '<div class="kpi' + (lop ? ' ' + lop : '') + '"><div class="kpi-nhan">' + nhan + '</div><div class="kpi-so">' + gt + '</div><div class="kpi-phu">' + phu + '</div></div>'; };
      var the = '<div class="kpi-luoi">' +
        kpi('Bước hoàn tất', k.soXong + ' / ' + k.soBuoc, k.hoanTat ? 'đủ để xuất hồ sơ' : 'còn ' + k.thieu.length + ' bước', k.hoanTat ? 'ok' : '') +
        kpi('Kiểm tra đạt', soDat + ' / ' + ds.length, soKhong ? soKhong + ' kiểm tra không đạt' : ds.length ? 'không có kiểm tra trượt' : 'chưa có kết quả', soKhong ? 'fail' : ds.length ? 'ok' : '') +
        kpi('Hệ số sử dụng lớn nhất', mx ? so(mx.heSo, 3) : '–', mx ? esc(mx.ten) : 'chưa có kết quả', mx ? (mx.heSo > 1 + 1e-9 ? 'fail' : mx.heSo > 0.9 ? 'warn' : 'ok') : '') +
        (ce ? kpi('Hình 3D', 'Mô hình ETABS', ce.khoi.filter(function (x) { return x.loai === 'thanh'; }).length + ' thanh, ' + ce.khoi.filter(function (x) { return x.loai === 'tam'; }).length + ' vỏ (hình dự án)', 'ok')
          : kpi('Hình 3D: sơ đồ minh hoạ', so(p.L, 1) + ' × ' + so(p.B, 1) + ' × ' + so(-p.day, 2) + ' m', 'chưa có mô hình ETABS' + (p.thieu.length ? '; chưa nhập ' + esc(p.thieu.join(', ')) : ''), 'warn')) + '</div>';
      var hang = [];
      nk.thuTu.forEach(function (id) {
        var g = nk.nhom[id];
        if (!g.coBai) return;
        if (!g.muc.length) { hang.push(['<strong>' + esc(g.ten) + '</strong>', '<span class="muted">chưa đủ số liệu</span>', '–', '<span class="muted">chưa kiểm tra</span>', '']); return; }
        g.muc.forEach(function (m, i) {
          hang.push([i ? '' : '<strong>' + esc(g.ten) + '</strong>', m.trang ? '<a href="#' + esc(m.trang) + '" data-trang="' + esc(m.trang) + '">' + esc(m.ten) + '</a>' : esc(m.ten),
            '<span style="font-weight:600;color:' + (typeof m.heSo === 'number' ? CC1.hinh3d.mauTheoHeSo(m.heSo) : 'inherit') + '">' + (typeof m.heSo === 'number' ? so(m.heSo, 3) : '–') + '</span>',
            U.nhanKl(m.dat), '<button type="button" class="btn btn-ghost" style="padding:1px 8px;white-space:nowrap" data-action="h3d-xem" data-nhom="' + id + '" title="Đánh dấu bộ phận trên hình 3D">Xem 3D</button>']);
        });
      });
      return the + U.the('Danh sách kiểm tra theo bộ phận', hang.length ? U.bang(['Bộ phận', 'Kiểm tra (bấm để mở bước)', 'Hệ số sử dụng', 'Kết luận', ''], hang, { lop: 'tbl-kq', canhTrai: [0, 1] })
        : '<p class="muted">Chưa có bài kiểm tra nào có kết quả.</p>') +
        '<p class="hint">Hệ số sử dụng = giá trị tính / giới hạn (≤ 1 là đạt); kiểm tra theo hệ số an toàn đổi thành FS yêu cầu / FS tính. Hình chỉ hiện trên màn hình, không đưa vào Word / Excel.</p>';
    }
  };

  // ---------- hình 3D: ô data-h3d trong trang → cảnh (gắn bằng CC1.hinh3d.gan sau khi tạo ứng dụng) ----------
  var VIEW = {};
  function canhCho(loai, el, a) {
    if (!HAM.hinh3d) return null;
    var bai = el.getAttribute('data-bai');
    if (bai) return HAM.hinh3d.canhEtabs(a.state, a.kq, bai);
    // ETABS là nguồn chính: có mô hình (lấy cho 3D hoặc theo bài) thì dùng, trừ khi người dùng chủ động chọn sơ đồ minh hoạ
    if (loai === 'tong-quan' && !(a.state.hien3d && a.state.hien3d.nguon === 'so-do-minh-hoa')) { var c = HAM.hinh3d.canhEtabs(a.state, a.kq); if (c) return c; }
    return HAM.hinh3d.canhHoDao(a.state, a.kq);
  }

  TRANG['tong-hop'] = {
    tieuDe: 'Tổng hợp và xuất hồ sơ',
    moTa: 'Rà soát các bước, rồi xuất thuyết minh Word và bảng tính Excel của biện pháp.',
    nhap: function () { return ''; },
    ketQua: function (a) {
      var k = a.kq, bp = bienPhap(a.state);
      if (!bp) return U.canhBao('warn', 'Chưa chọn loại hầm.');
      var canh = k.hoanTat ? U.canhBao('info', 'Mọi ' + k.soBuoc + ' bước đã hoàn tất – xuất hồ sơ đầy đủ.')
        : U.canhBao('warn', 'Còn <strong>' + k.thieu.length + '</strong> bước chưa hoàn tất: ' + k.thieu.map(esc).join('; ') + '.<br>Hồ sơ xuất ra lúc này được đánh dấu <strong>BẢN NHÁP</strong>.');
      var hang = k.buoc.filter(function (b) { return b.id !== 'tong-hop'; }).map(function (b) {
        return [String(b.so), '<a href="#b-' + esc(b.id) + '" data-trang="b-' + esc(b.id) + '">' + esc(b.ten) + '</a>', ttHtml(b.trangThai, b.ghi)];
      });
      var ds = [];
      Object.keys(HAM.bai).forEach(function (id) { if (bp.buoc.some(function (b) { return b.bai === id; })) ds = ds.concat(HAM.bai[id].tomTat(a.state.bai[id], k.bai[id])); });
      return canh + U.the('Tình trạng các bước', U.bang(['Bước', 'Nội dung', 'Trạng thái'], hang, { lop: 'tbl-kq', canhTrai: [0, 1] })) +
        (ds.length ? U.the('Các kiểm tra của bài tính trong phần mềm', U.bang(['Mặt cắt', 'Kiểm tra'].concat(ds.some(function (x) { return x.gh; }) ? ['Giá trị tính', 'Giới hạn / yêu cầu'] : ['FS tính', 'FS yêu cầu'], ['Kết luận']), ds.map(function (x) {
          return [esc(x.mc), esc(x.ten), '<span' + (x.dat ? '' : ' style="color:var(--fail-ink);font-weight:600"') + '>' + so(x.fs, 3) + '</span>', so(x.fsYc, 2), U.nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0, 1] })) : '') +
        U.the('Xuất hồ sơ', '<p class="hang-nut"><button type="button" class="btn" data-action="xuat-tm">Xuất thuyết minh (.docx)' + (k.hoanTat ? '' : ' – bản nháp') + '</button>' +
          '<button type="button" class="btn btn-ghost" data-action="xuat-excel">Xuất Excel (.xlsx)' + (k.hoanTat ? '' : ' – bản nháp') + '</button></p>' +
          '<p class="hint">Excel có công thức sống: ô chữ xanh là số liệu nhập, sheet "Du lieu chung" nối với các bài. Khi mở Word, chọn <strong>Yes</strong> để cập nhật mục lục.</p>');
    }
  };

  function nhanHinhEtabs(a, kq, nguon) {
    var h = kq && HAM.hinh3d.rutGonHinh(kq);
    if (!h) { window.alert('Kết quả cầu nối không có thanh / vỏ có toạ độ (cần lệnh "thanh-doc").'); return; }
    a.state.hinh3dEtabs = { hinh: h, nguon: nguon, layLuc: new Date().toISOString() };
    if (a.state.hien3d) a.state.hien3d.nguon = 'etabs';
    a.capNhat(true); a.datTrangThai('Đã lấy mô hình ETABS cho 3D: ' + h.thanh.length + ' thanh, ' + h.vo.length + ' vỏ');
  }
  var HANH_DONG = Object.assign({}, OD.giaoDien.hanhDong, HAM.etabsTuDong ? HAM.etabsTuDong.hanhDong : {}, Object.keys(HAM.bai).reduce(function (o, id) { return Object.assign(o, HAM.bai[id].hanhDong || {}); }, {}), {
    'chon-bien-phap': function (el, a) {
      var id = el.getAttribute('data-id');
      if (a.state.bienPhap && a.state.bienPhap !== id && !window.confirm('Đổi sang biện pháp khác? Số liệu chung và các bài đã nhập được giữ lại.')) return;
      a.state.bienPhap = id; a.capNhat(true); a.chuyenTrang('du-an');
    },
    // trong chương trình .exe: mở module ngay trong cửa sổ (số liệu CC1 Hầm đã tự lưu; quay lại bằng Ctrl+M → CC1 Hầm)
    'mo-module-rieng': function (el, a, e) {
      if (e && e.preventDefault) e.preventDefault();
      var dt = globalThis.mctDesktop;
      if (dt && dt.moModule) dt.moModule(el.getAttribute('data-id')); else window.open(el.getAttribute('href'), '_blank', 'noopener');
    },
    'nap-mau-chung': function (el, a) { var mb = a.state.chung.mb; a.state.chung = HAM.chungMau(); if (mb) a.state.chung.mb = mb; a.capNhat(true); },
    'h3d-lay-etabs': function (el, a) {
      var h = a.state.hien3d || {}, chon = h.nguonLay === 'chon', g = String(h.group || 'ALL').trim();
      if (!HAM.cauNoi.coEtabs()) { window.alert('Kết nối ETABS chỉ có trong chương trình .exe trên Windows. Trên web, dùng "Mở file cầu nối thanh-doc (.json)".'); return; }
      a.datTrangThai('Đang đọc hình học mô hình ETABS…');
      CC1.etabs.chay('thanh-doc', { nguon: chon ? 'chon' : 'group', group: g, toHop: [], chayPhanTich: false }, { thoiGianToiDa: 20 * 60 * 1000 }).then(function (kq) {
        if (!kq.ok) { window.alert('Chưa lấy được mô hình ETABS:\n' + (kq.loi || '')); a.datTrangThai('Chưa lấy được mô hình ETABS'); return; }
        nhanHinhEtabs(a, kq.ketQua, 'ETABS (' + (chon ? 'đối tượng đang chọn' : 'group ' + g) + ')');
      });
    },
    'h3d-file-etabs': function (el, a) { HAM.cauNoi.moFile(a, function (kq) { nhanHinhEtabs(a, kq, 'file cầu nối'); }); },
    'h3d-bo-etabs': function (el, a) { a.state.hinh3dEtabs = null; a.capNhat(true); },
    'h3d-xem': function (el, a) {
      var v = VIEW['tong-quan|'], id = el.getAttribute('data-nhom');
      var ce = !(a.state.hien3d && a.state.hien3d.nguon === 'so-do-minh-hoa') && HAM.hinh3d.canhEtabs(a.state, a.kq);
      if (v && ce) {   // mô hình ETABS: thanh đầu tiên thuộc nhóm (theo bài có kết quả)
        var ke = ce.khoi.filter(function (x) { return x.nhom === id; })[0];
        if (ke) { v.v.chon(ke.id); v.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else a.datTrangThai('Mô hình ETABS chưa có thanh nào gắn với kết quả của nhóm này.');
        return;
      }
      var dau = { tuong: 'tuong-', chong: a.state.bienPhap === 'bottom-up' ? 'sho-' : 'san-', kp: 'kp-', san: 'san-', day: 'day' }[id];
      if (!v || !dau) return;
      var c = HAM.hinh3d.canhHoDao(a.state, a.kq), k = c.khoi.filter(function (x) { return x.id && x.id.indexOf(dau) === 0; })[0];
      if (!k && id === 'chong') k = c.khoi.filter(function (x) { return x.id && x.id.indexOf('wale-') === 0; })[0];
      if (k) { v.v.chon(k.id); v.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    },
    'xuat-excel': function (el, a) {
      var k = a.kq;
      if (!k || !bienPhap(a.state)) { window.alert('Chưa chọn biện pháp.'); return; }
      a.datTrangThai('Đang tạo bảng tính…');
      (globalThis.ExcelJS ? Promise.resolve() : U.napScript('../nen-tang/vendor/exceljs-4.4.0.min.js')).then(function () { return HAM.xuat.excel(a.state, k); }).then(function (buf) {
        var ten = HAM.xuat.tenFileExcel(a.state, k);
        U.taiXuong(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), ten); a.datTrangThai('Đã xuất ' + ten);
      }, function (e) { a.datTrangThai('Lỗi xuất Excel: ' + e.message); window.alert('Không xuất được Excel: ' + e.message); });
    }
  });

  CC1.word.datCauHinh({ tenPhanMem: 'CC1 Hầm', loaiBia: 'TÍNH TOÁN', tienToTen: '', nguoiTao: 'Phần mềm CC1 Hầm' });
  app = CC1.taoUngDung({
    module: 'ham', ten: 'CC1 Hầm', phienBan: HAM.macDinh.phienBan, khoaLuu: 'ham.du-lieu.v1', duoiFile: '.ham.json',
    macDinh: HAM.macDinhUngDung, muc: MUC, trang: TRANG, trangDau: 'chon', hanhDong: HANH_DONG, dongMoi: {},
    tinh: function (s) { return HAM.tinhTatCa(s); },
    phuDe: function (s) { var bp = bienPhap(s); return [bp ? 'Biện pháp ' + bp.ten : '', s.duAn.ten].filter(Boolean).join(' · '); },
    tenDuAn: function (s) { return 'Ham_' + (s.bienPhap || '') + '_' + (s.duAn.ten || 'du-an'); },
    trangThaiMuc: function (id, a) {
      var k = a.kq; if (!k || !k.buoc) return undefined;
      var idBuoc = id === 'tong-hop' ? 'tong-hop' : /^b-/.test(id) ? id.slice(2) : null;
      var b = idBuoc && k.buoc.filter(function (x) { return x.id === idBuoc; })[0];
      return b ? b.trangThai : undefined;
    },
    xuatThuyetMinh: function (a) {
      var k = a.kq, bp = bienPhap(a.state);
      if (!bp) return Promise.reject(new Error('Chưa chọn loại hầm'));
      return (globalThis.docx ? Promise.resolve() : U.napScript('../nen-tang/vendor/docx-9.15.3.umd.js')).then(function () {
        var ids = Object.keys(HAM.bai).filter(function (id) { return bp.buoc.some(function (b) { return b.bai === id; }); });
        return Promise.all(ids.map(function (id) { return HAM.bai[id].hinhPng(a.state.bai[id], k.bai[id]); })).then(function (hs) {
          var hinh = {}; ids.forEach(function (id, i) { hinh[id] = hs[i]; });
          var doc = HAM.xuat.thuyetMinh(a.state, k, { hinh: hinh });
          return globalThis.docx.Packer.toBlob(doc).then(function (blob) { return { blob: blob, ten: HAM.xuat.tenFileThuyetMinh(a.state, k) }; });
        });
      });
    },
    sauKhoiDong: function (a) { if (a.state.bienPhap && !/^#/.test(location.hash)) a.chuyenTrang('du-an'); }
  });
  if (CC1.hinh3d) VIEW = HAM.hinh3dXem = CC1.hinh3d.gan(app, function (loai, el) { return canhCho(loai, el, app); });
  HAM.app = app.khoiDong();
})(globalThis.HAM, globalThis.CC1);
