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
      ds.push({ nhom: 'Dự án' }, { id: 'du-an', ma: '', ten: 'Thông tin dự án' }, { nhom: 'Các bước – ' + bp.ten });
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
      '<p class="hint">Số liệu này dùng chung cho mọi bài; mỗi mặt cắt của bài vẫn có thể chuyển sang số liệu riêng.</p>');
  }

  function theNgoai(a, b) {
    var nn = a.state.buocNgoai[b.id] || {};
    return U.the('Kết quả kiểm tra bước này', '<p class="alert alert-info">Bài tính của bước này <strong>chưa gộp vào phần mềm</strong>. ' +
      (b.module ? 'Dùng module riêng rồi ghi kết quả vào đây.' : 'Dùng bảng tính Excel của CC1 rồi ghi kết quả vào đây.') + ' Kết luận ghi bên dưới được đưa vào thuyết minh.</p>' +
      (b.module ? '<p class="hang-nut"><a class="btn btn-ghost" href="' + esc(b.module) + '" target="_blank" rel="noopener">Mở module riêng ↗</a></p>' : '') +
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
        if (b.bai) return h + (HAM.etabsTuDong && HAM.etabsTuDong.ap[b.bai] ? HAM.etabsTuDong.the(a, ctxBai(a, b.bai), b.bai) : '') + HAM.bai[b.bai].trang.nhap(a, ctxBai(a, b.bai));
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

  var HANH_DONG = Object.assign({}, OD.giaoDien.hanhDong, HAM.etabsTuDong ? HAM.etabsTuDong.hanhDong : {}, Object.keys(HAM.bai).reduce(function (o, id) { return Object.assign(o, HAM.bai[id].hanhDong || {}); }, {}), {
    'chon-bien-phap': function (el, a) {
      var id = el.getAttribute('data-id');
      if (a.state.bienPhap && a.state.bienPhap !== id && !window.confirm('Đổi sang biện pháp khác? Số liệu chung và các bài đã nhập được giữ lại.')) return;
      a.state.bienPhap = id; a.capNhat(true); a.chuyenTrang('du-an');
    },
    'nap-mau-chung': function (el, a) { a.state.chung = HAM.chungMau(); a.capNhat(true); },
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
  HAM.app = app.khoiDong();
})(globalThis.HAM, globalThis.CC1);
