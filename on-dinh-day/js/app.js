// Giao diện module Ổn định đáy hố đào – dựng trên khung dùng chung nen-tang/js/ha-tang.js (CC1.taoUngDung)
(function (OD, CC1) {
  'use strict';
  var U = CC1.ui, esc = U.esc, so = U.so;

  var MUC = [
    { nhom: 'Chung' },
    { id: 'du-an', ma: '', ten: 'Thông tin dự án' },
    { nhom: 'Số liệu' },
    { id: 'mat-cat', ma: '1', ten: 'Mặt cắt & số liệu' },
    { nhom: 'Kết quả' },
    { id: 'ket-qua', ma: '2', ten: 'Kết quả kiểm tra' }
  ];

  function mcHienTai(app) { return app.state.matCat[app.state.chon] || app.state.matCat[0]; }
  function loiHtml(m) {
    return (m.loi && m.loi.length ? U.canhBao('fail', m.loi.map(esc).join('<br>')) : '') + (m.canhBao && m.canhBao.length ? U.canhBao('warn', m.canhBao.map(esc).join('<br>')) : '');
  }
  function nhanKetLuan(m) { return m.dat === null ? '<span class="muted">chưa đủ số liệu</span>' : U.nhanKl(m.dat); }
  function soO(v, d, tot) { return '<span' + (tot === false ? ' style="color:var(--fail-ink);font-weight:600"' : '') + '>' + so(v, d) + '</span>'; }

  var TRANG = {};

  TRANG['du-an'] = {
    tieuDe: 'Thông tin dự án',
    moTa: 'Thông tin in trên khung tiêu đề, trang bìa, trang ký và nội dung văn bản của thuyết minh.',
    nhap: function (app) {
      return U.the('Thông tin chung', '<div class="grid-2">' + app.oChu('duAn.ten', 'Dự án') + app.oChu('duAn.goiThau', 'Gói thầu') +
        app.oChu('duAn.diaDiem', 'Địa điểm') + app.oChu('duAn.hangMuc', 'Hạng mục') + app.oChu('duAn.tenTM', 'Tên thuyết minh') + app.oChu('duAn.moTa', 'Dòng phụ đề in nghiêng dưới tên') +
        app.oChu('duAn.trangThai', 'Trạng thái hồ sơ (ô phải khung tiêu đề)') + '</div>') +
        U.the('Các đơn vị (trang ký)', '<div class="grid-2">' + app.oChu('duAn.chuDauTu', 'Chủ đầu tư') + app.oChu('duAn.tuVanGiamSat', 'Tư vấn giám sát') +
          app.oChu('duAn.nhaThau', 'Nhà thầu') + app.oChu('duAn.donViThamTra', 'Đơn vị thẩm tra') + '</div>') +
        U.the('Nội dung thuyết minh', app.oVan('thuyetMinh.tongQuan', '1.1 Tổng quan (mỗi dòng một đoạn; để trống = tự điền)', 3) +
          app.oVan('thuyetMinh.trinhTu', '1.2 Trình tự thi công (mỗi dòng một bước; để trống = bỏ mục)', 4) +
          app.oVan('thuyetMinh.coSo', '1.3 Cơ sở tính toán bổ sung (báo cáo địa chất, bản vẽ, yêu cầu chủ đầu tư…)', 3) +
          app.oVan('thuyetMinh.nhanXet', 'Nhận xét / kiến nghị thêm ở phần Kết luận (mỗi dòng một ý)', 3)) +
        U.the('Lưu / mở dự án và xuất thuyết minh', '<p class="hang-nut"><button type="button" class="btn" data-action="du-an-luu">Lưu dự án (.od.json)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-mo">Mở dự án…</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-moi">Dự án mới</button>' +
          '<button type="button" class="btn" data-action="xuat-tm">Xuất thuyết minh (.docx)</button></p>' +
          '<p class="hint">Khi mở file Word, chọn <strong>Yes</strong> để cập nhật mục lục. Số liệu tự lưu trên máy này sau mỗi lần sửa.</p>');
    },
    ketQua: function () { return ''; }
  };

  function theChung(app) {
    return U.the('Thông số chung', '<div class="params">' +
      app.oNhapSo('chung.gammaW', 'Trọng lượng riêng của nước', 'γ_w', 'kN/m³') +
      app.oNhapSo('chung.heSoDst', 'Eurocode 7: hệ số riêng phần tác động gây mất ổn định', 'γG,dst', '') +
      app.oNhapSo('chung.heSoStb', 'Eurocode 7: hệ số riêng phần tác động chống lại', 'γG,stb', '') +
      app.oChon('cheDo', [{ v: 'hieu-chinh', t: 'Hiệu chỉnh (γ tự nhiên cho đất trên MNN hạ)' }, { v: 'excel', t: 'Như Excel gốc (γ\' cho đất trên MNN hạ)' }], 'Cát sôi EC7 – dung trọng phần đất giữa đáy hố và MNN hạ') +
      '</div><p class="hint">FS yêu cầu của Eurocode 7 = γG,dst / γG,stb. Chế độ "Như Excel gốc" chỉ để đối chiếu với file SAND_BOILING (ô D45).</p>');
  }

  TRANG['mat-cat'] = {
    tieuDe: 'Mặt cắt & số liệu',
    moTa: 'Nhập cao độ (m, âm dưới mặt đất), đất đáy hố, mực nước ngầm và các kiểm tra cần làm cho từng mặt cắt hố đào.',
    nhap: function (app) {
      var st = app.state, i = Math.min(st.chon, st.matCat.length - 1), P = 'matCat.' + i + '.', mc = st.matCat[i];
      var ds = st.matCat.map(function (m, j) { return { v: String(j), t: (j + 1) + '. ' + m.ten }; });
      var chonHtml = U.the('Chọn mặt cắt', '<div class="params">' + '<div class="lbl"><label for="chon-mc">Mặt cắt đang nhập</label></div><div class="val"><select class="in" id="chon-mc" data-bind="chon" data-kieu="so-chon" data-ve-lai="1">' +
        ds.map(function (o) { return '<option value="' + o.v + '"' + (Number(o.v) === i ? ' selected' : '') + '>' + esc(o.t) + '</option>'; }).join('') + '</select></div></div>' +
        '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="mc-them">Thêm mặt cắt</button><button type="button" class="btn btn-ghost" data-action="mc-nhan-doi">Nhân đôi mặt cắt này</button>' +
        '<button type="button" class="btn btn-ghost" data-action="mc-xoa"' + (st.matCat.length < 2 ? ' disabled' : '') + '>Xoá mặt cắt này</button></p>');
      var gh = U.the('Số liệu – ' + esc(mc.ten), '<div class="grid-2">' + app.oChu(P + 'ten', 'Tên mặt cắt') + app.oChu(P + 'giaiDoan', 'Giai đoạn đào') + app.oChu(P + 'ghiChu', 'Ghi chú (in trong thuyết minh)') + '</div>' +
        '<h3>Hình học – cao độ (m)</h3><div class="params">' +
        app.oNhapSo(P + 'hinhHoc.daiHo', 'Cao độ đáy hố đào', 'z_đáy', 'm') +
        app.oNhapSo(P + 'hinhHoc.chanTuong', 'Cao độ chân tường vây', 'z_chân', 'm') +
        app.oNhapSo(P + 'hinhHoc.mnnNgoai', 'Cao độ MNN ngoài tường vây', 'z_MNN,ng', 'm') +
        app.oNhapSo(P + 'hinhHoc.mnnTrong', 'Cao độ MNN trong hố đào (sau hạ nước)', 'z_MNN,tr', 'm', 'để trống nếu không kiểm tra cát sôi') +
        app.oNhapSo(P + 'hinhHoc.bienThamNgoai', 'Cao độ biên thấm ngoài tường (trống = MNN ngoài)', 'z_AB', 'm') +
        app.oNhapSo(P + 'hinhHoc.bienKhongTham', 'Cao độ biên không thấm', 'z_KT', 'm') +
        '</div>');
      var kt = U.the('Các kiểm tra cần làm', '<p>' + app.oTick(P + 'bat.catSoi', 'Cát sôi (EC7, gradient tới hạn, Terzaghi)') + app.oTick(P + 'bat.bungNen', 'Bùng nền (nước có áp)') +
        app.oTick(P + 'bat.xoiNgam', 'Xói ngầm chân tường (lưới thấm)') + '</p>');
      var cs = mc.bat.catSoi ? U.the('Đất đáy hố đào – cát sôi', '<div class="grid-2">' + app.oChu(P + 'dat.ten', 'Tên lớp đất') + '</div><div class="params">' +
        app.oNhapSo(P + 'dat.gamma', 'Dung trọng tự nhiên', 'γ', 'kN/m³') + app.oNhapSo(P + 'dat.Gs', 'Tỷ trọng hạt', 'G_s', '') + app.oNhapSo(P + 'dat.e', 'Hệ số rỗng', 'e', '') +
        app.oNhapSo(P + 'fs.gradient', 'FS yêu cầu – gradient tới hạn', '[FS]', '') + app.oNhapSo(P + 'fs.terzaghi', 'FS yêu cầu – Terzaghi', '[FS]', '') + '</div>') : '';
      var bn = '';
      if (mc.bat.bungNen) {
        var lop = mc.bungNen.lop.map(function (l, j) {
          return [(j + 1) + '', app.oChuBang(P + 'bungNen.lop.' + j + '.ten', 'Tên lớp', 160), app.oSoBang(P + 'bungNen.lop.' + j + '.cotDay', 'Cao độ đáy lớp', 90), app.oSoBang(P + 'bungNen.lop.' + j + '.gamma', 'Dung trọng', 90),
            '<button type="button" class="btn-x" data-action="xoa-dong" data-ds="' + P + 'bungNen.lop" data-i="' + j + '" aria-label="Xoá lớp">✕</button>'];
        });
        bn = U.the('Bùng nền – lớp đất trên lớp cách nước', '<div class="params">' + app.oNhapSo(P + 'bungNen.dayLop', 'Cao độ đáy lớp cách nước (đáy lớp cuối bên dưới)', 'z_dayLop', 'm') +
          app.oNhapSo(P + 'fs.bungNen', 'FS yêu cầu chống bùng nền', '[F]', '') + '</div>' +
          '<h3>Các lớp đất từ đáy hố đào xuống (đỉnh lớp 1 = đáy hố)</h3>' + U.bang(['Lớp', 'Tên', 'Cao độ đáy (m)', 'γ (kN/m³)', ''], lop, { lop: 'tbl-nhap', canhTrai: [1] }) +
          '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'bungNen.lop">Thêm lớp</button></p>' +
          '<p class="hint">Cột nước hw = MNN ngoài tường − đáy lớp cách nước (như file Excel). Lớp thấp hơn đáy lớp cách nước bị cắt bỏ.</p>');
      }
      var xn = '';
      if (mc.bat.xoiNgam) xn = U.the('Xói ngầm chân tường – lưới thấm', '<div class="params">' +
        app.oNhapSo(P + 'xoiNgam.k', 'Hệ số thấm của đất', 'k', 'm/s') + app.oNhapSo(P + 'xoiNgam.Nf', 'Số đường dòng', 'N_f', '') + app.oNhapSo(P + 'xoiNgam.Ne', 'Số đường đẳng thế', 'N_e', '') +
        app.oNhapSo(P + 'xoiNgam.n', 'Số đường đẳng thế dòng thấm đi qua đến chân tường', 'n', '') +
        app.oNhapSo(P + 'xoiNgam.haMNN', 'Cao độ MNN hạ trong hố (trống = đáy hố − 0,5 m)', 'z_hạ', 'm') +
        app.oNhapSo(P + 'xoiNgam.gammaP', 'Dung trọng đẩy nổi (trống = γ − γw)', 'γ\'', 'kN/m³') +
        app.oNhapSo(P + 'xoiNgam.bienKhongTham', 'Cao độ biên không thấm (trống = như trên)', 'z_KT', 'm') +
        app.oNhapSo(P + 'fs.xoiNgam', 'FS yêu cầu', '[F]', '') + '</div>' +
        '<p class="hint">Số đường dòng / đường thế lấy từ lưới thấm vẽ tay hoặc phân tích thấm (PLAXIS) – phần mềm không tự dựng lưới thấm.</p>');
      return chonHtml + theChung(app) + gh + kt + cs + bn + xn;
    },
    ketQua: function (app) {
      var m = (app.kq && app.kq.matCat || [])[Math.min(app.state.chon, app.state.matCat.length - 1)];
      var mc = mcHienTai(app);
      return m ? U.the('Sơ đồ mặt cắt – ' + esc(m.ten), '<div>' + OD.hinh.matCat(mc, { rong: 560, cao: 400 }).replace('<svg ', '<svg class="so-do" ') + '</div>') +
        U.the('Kết quả nhanh – ' + esc(m.ten) + ' ' + nhanKetLuan(m), loiHtml(m) + bangTongHop(m)) : '';
    }
  };

  function bangTongHop(m) {
    if (!m.bang.length) return '<p class="muted">Chưa có kiểm tra nào đủ số liệu.</p>';
    return U.bang(['Mã', 'Kiểm tra', 'FS tính', 'FS yêu cầu', 'Kết luận'], m.bang.map(function (b) {
      return [b.ma, esc(b.ten) + (b.ghi ? '<br><span class="hint">' + esc(b.ghi) + '</span>' : ''), soO(b.fs, 3, b.dat), so(b.fsYc, 2), U.nhanKl(b.dat)];
    }), { lop: 'tbl-kq', canhTrai: [0, 1] });
  }

  function chiTiet(m) {
    var r = [];
    var dong = function (nhan, ky, gt, dv) { r.push([esc(nhan), esc(ky), gt, dv || '']); };
    if (m.dongTham && !m.dongTham.loi.length) { dong('Chênh cột nước', 'Δh', so(m.dongTham.dh, 2), 'm'); dong('Chiều dài đường thấm', 'L', so(m.dongTham.L, 2), 'm'); dong('Gradient thủy lực', 'i', so(m.dongTham.i, 4)); }
    if (m.catSoiEC7) { var e = m.catSoiEC7; dong('EC7: d / d\'', 'd, d\'', so(e.d, 2) + ' / ' + so(e.dp, 2), 'm'); dong('EC7: S_dst,d', 'S_dst,d', so(e.dstF, 2), 'kN/m²'); dong('EC7: G\'_stb,d', 'G\'_stb,d', so(e.stbF, 2), 'kN/m²'); }
    if (m.gradient) dong('Gradient tới hạn', 'i_cr', so(m.gradient.icr, 4));
    if (m.terzaghi) { dong('Chiều sâu ngàm dưới đáy hố', 'L_d', so(m.terzaghi.ld, 2), 'm'); }
    if (m.bungNen) { m.bungNen.lop.forEach(function (l) { dong(l.ten || 'Lớp', 'h, γ', so(l.h, 2) + ' m; ' + so(l.gamma, 2) + ' kN/m³'); }); dong('Σ γi·hi', 'Σ', so(m.bungNen.tong, 2), 'kN/m²'); dong('Cột nước', 'hw', so(m.bungNen.hw, 2), 'm'); }
    if (m.xoiNgam) { var q = m.xoiNgam; dong('Lưu lượng thấm vào hố', 'q', so(q.qGio, 4), 'm³/h/m'); dong('Cột nước tại chân tường', 'h_D', so(q.hD, 2), 'm'); dong('Áp lực nước tại chân tường', 'u_D', so(q.uD, 2), 'kN/m²'); dong('Trọng lượng khối đất', 'W', so(q.W, 2), 'kN/m²'); }
    return r.length ? U.bang(['Đại lượng', 'Ký hiệu', 'Giá trị', 'Đơn vị'], r, { lop: 'compact chi-tiet', canhTrai: [0, 1, 3] }) : '';
  }

  TRANG['ket-qua'] = {
    tieuDe: 'Kết quả kiểm tra',
    moTa: 'Tổng hợp hệ số an toàn của các kiểm tra ổn định đáy hố đào cho từng mặt cắt.',
    nhap: function () { return ''; },
    ketQua: function (app) {
      var k = app.kq; if (!k) return '';
      var tong = '<div class="alert alert-' + (k.loi.length ? 'fail' : k.soKhongDat === 0 ? 'info' : 'fail') + '">' +
        (k.loi.length ? esc(k.loi.join('; ')) : k.soKiemTra + ' kiểm tra, ' + (k.soKiemTra - k.soKhongDat) + ' đạt, ' + k.soKhongDat + ' không đạt.') + '</div>';
      return tong + k.matCat.map(function (m, i) {
        var mc = app.state.matCat[i];
        return U.the(esc((i + 1) + '. ' + m.ten) + ' ' + nhanKetLuan(m), loiHtml(m) + bangTongHop(m) +
          '<details class="more"><summary>Chi tiết tính toán và sơ đồ</summary>' + chiTiet(m) + '<div>' + OD.hinh.matCat(mc, { rong: 560, cao: 400 }).replace('<svg ', '<svg class="so-do" ') + '</div></details>');
      }).join('');
    }
  };

  var HANH_DONG = {
    'mc-them': function (el, app) { app.state.matCat.push(OD.matCatMoi('Mặt cắt ' + (app.state.matCat.length + 1))); app.state.chon = app.state.matCat.length - 1; app.capNhat(true); },
    'mc-nhan-doi': function (el, app) {
      var c = JSON.parse(JSON.stringify(mcHienTai(app))); c.ten += ' (bản sao)'; app.state.matCat.push(c); app.state.chon = app.state.matCat.length - 1; app.capNhat(true);
    },
    'mc-xoa': function (el, app) {
      if (app.state.matCat.length < 2 || !window.confirm('Xoá mặt cắt "' + mcHienTai(app).ten + '"?')) return;
      app.state.matCat.splice(app.state.chon, 1); app.state.chon = Math.max(0, app.state.chon - 1); app.capNhat(true);
    }
  };

  CC1.word.datCauHinh({ tenPhanMem: 'Ổn định đáy hố đào CC1', loaiBia: 'TÍNH TOÁN', tienToTen: '', nguoiTao: 'Phần mềm Ổn định đáy hố đào CC1' });
  var app = CC1.taoUngDung({
    module: 'on-dinh-day', ten: 'Ổn định đáy hố đào', phienBan: OD.macDinh.phienBan, khoaLuu: 'on-dinh-day.du-lieu.v1', duoiFile: '.od.json',
    macDinh: OD.macDinhUngDung, muc: MUC, trang: TRANG, trangDau: 'mat-cat', hanhDong: HANH_DONG,
    dongMoi: {},
    tinh: function (s) { return OD.calc.tinhUngDung(s); },
    phuDe: function (s) { return [s.duAn.ten, s.duAn.hangMuc].filter(Boolean).join(' · '); },
    tenDuAn: function (s) { return 'OnDinhDay_' + (s.duAn.ten || 'du-an'); },
    trangThaiMuc: function (id, a) {
      var k = a.kq; if (!k) return undefined;
      if (id === 'mat-cat') return k.matCat.some(function (m) { return m.loi.length; }) ? false : null;
      if (id === 'ket-qua') return k.matCat.some(function (m) { return m.loi.length || !m.bang.length; }) ? null : k.soKhongDat === 0;
      return undefined;
    },
    xuatThuyetMinh: function (a) {
      var k = a.kq;
      if (!k || !k.matCat || !k.matCat.length) return Promise.reject(new Error('Chưa có kết quả tính toán'));
      return (globalThis.docx ? Promise.resolve() : U.napScript('../nen-tang/vendor/docx-9.15.3.umd.js')).then(function () {
        return Promise.all(a.state.matCat.map(function (mc) { return OD.hinh.svgSangPng(OD.hinh.matCat(mc, { rong: 560, cao: 400 }), 560, 400); })).then(function (png) {
          var hinh = {}; png.forEach(function (p, i) { if (p) hinh[i] = p; });
          var doc = OD.baoCao.taoThuyetMinh(a.state, k, { hinh: hinh });
          return globalThis.docx.Packer.toBlob(doc).then(function (blob) { return { blob: blob, ten: OD.baoCao.tenFile(a.state) }; });
        });
      });
    }
  });
  OD.app = app.khoiDong();
})(globalThis.OD, globalThis.CC1);
