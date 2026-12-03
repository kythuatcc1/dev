// Giao diện dùng lại được của bài "Ổn định đáy hố đào": chạy độc lập (app.js) hoặc cắm vào phần mềm CC1 Hầm (ham/).
//   OD.giaoDien.trangMatCat.nhap(app, ctx) / .ketQua(app, ctx)
//   ctx = { P: tiền tố đường dẫn trạng thái ('' hoặc 'bai.on-dinh-day.'), st: trạng thái của bài, kq: kết quả tinhUngDung, chung: dữ liệu chung | null }
//   OD.giaoDien.hanhDong : các nút (mc-them, mc-nhan-doi, mc-xoa, nap-mau) – nút mang data-p = tiền tố
//   OD.giaoDien.bangTongHop(m), chiTiet(m), nhanKetLuan(m), loiHtml(m)
(function (OD, CC1) {
  'use strict';
  var U = CC1.ui, esc = U.esc, so = U.so;
  OD.giaoDien = {};

  function loiHtml(m) {
    return (m.loi && m.loi.length ? U.canhBao('fail', m.loi.map(esc).join('<br>')) : '') + (m.canhBao && m.canhBao.length ? U.canhBao('warn', m.canhBao.map(esc).join('<br>')) : '');
  }
  function nhanKetLuan(m) { return m.dat === null ? '<span class="muted">chưa đủ số liệu</span>' : U.nhanKl(m.dat); }
  function soO(v, d, tot) { return '<span' + (tot === false ? ' style="color:var(--fail-ink);font-weight:600"' : '') + '>' + so(v, d) + '</span>'; }
  function svgMc(mc) { return OD.hinh.matCat(mc, { rong: 560, cao: 400 }).replace('<svg ', '<svg class="so-do" '); }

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
    if (m.terzaghi) dong('Chiều sâu ngàm dưới đáy hố', 'L_d', so(m.terzaghi.ld, 2), 'm');
    if (m.bungNen) { m.bungNen.lop.forEach(function (l) { dong(l.ten || 'Lớp', 'h, γ', so(l.h, 2) + ' m; ' + so(l.gamma, 2) + ' kN/m³'); }); dong('Σ γi·hi', 'Σ', so(m.bungNen.tong, 2), 'kN/m²'); dong('Cột nước', 'hw', so(m.bungNen.hw, 2), 'm'); }
    if (m.xoiNgam) { var q = m.xoiNgam; dong('Lưu lượng thấm vào hố', 'q', so(q.qGio, 4), 'm³/h/m'); dong('Cột nước tại chân tường', 'h_D', so(q.hD, 2), 'm'); dong('Áp lực nước tại chân tường', 'u_D', so(q.uD, 2), 'kN/m²'); dong('Trọng lượng khối đất', 'W', so(q.W, 2), 'kN/m²'); }
    return r.length ? U.bang(['Đại lượng', 'Ký hiệu', 'Giá trị', 'Đơn vị'], r, { lop: 'compact chi-tiet', canhTrai: [0, 1, 3] }) : '';
  }

  function theThongSo(app, ctx) {
    var P = ctx.P;
    return U.the('Thông số chung của bài', '<div class="params">' +
      app.oNhapSo(P + 'thongSo.gammaW', 'Trọng lượng riêng của nước', 'γ_w', 'kN/m³') +
      app.oNhapSo(P + 'thongSo.heSoDst', 'Eurocode 7: hệ số riêng phần tác động gây mất ổn định', 'γG,dst', '') +
      app.oNhapSo(P + 'thongSo.heSoStb', 'Eurocode 7: hệ số riêng phần tác động chống lại', 'γG,stb', '') +
      app.oChon(P + 'cheDo', [{ v: 'hieu-chinh', t: 'Hiệu chỉnh (γ tự nhiên cho đất trên MNN hạ)' }, { v: 'excel', t: 'Như Excel gốc (γ\' cho đất trên MNN hạ)' }], 'Cát sôi EC7 – dung trọng phần đất giữa đáy hố và MNN hạ') +
      '</div><p class="hint">FS yêu cầu của Eurocode 7 = γG,dst / γG,stb. Chế độ "Như Excel gốc" chỉ để đối chiếu với file SAND_BOILING (ô D45).</p>');
  }

  function nhap(app, ctx) {
    var P = ctx.P, st = ctx.st, i = Math.min(st.chon, st.matCat.length - 1), Q = P + 'matCat.' + i + '.', mc = st.matCat[i], dp = ' data-p="' + P + '"';
    var m = ctx.kq && ctx.kq.matCat && ctx.kq.matCat[i], mcHL = m && m.mc ? m.mc : mc;
    var chung = !!ctx.chung, dungC = chung && mc.dungChung;
    var ds = st.matCat.map(function (x, j) { return { v: String(j), t: (j + 1) + '. ' + x.ten }; });
    var chonHtml = U.the('Chọn mặt cắt', '<div class="params"><div class="lbl"><label for="chon-mc">Mặt cắt đang nhập</label></div><div class="val"><select class="in" id="chon-mc" data-bind="' + P + 'chon" data-kieu="so-chon" data-ve-lai="1">' +
      ds.map(function (o) { return '<option value="' + o.v + '"' + (Number(o.v) === i ? ' selected' : '') + '>' + esc(o.t) + '</option>'; }).join('') + '</select></div></div>' +
      '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="mc-them"' + dp + '>Thêm mặt cắt</button><button type="button" class="btn btn-ghost" data-action="mc-nhan-doi"' + dp + '>Nhân đôi mặt cắt này</button>' +
      '<button type="button" class="btn btn-ghost" data-action="mc-xoa"' + dp + (st.matCat.length < 2 ? ' disabled' : '') + '>Xoá mặt cắt này</button>' +
      (!chung ? '<button type="button" class="btn btn-ghost" data-action="nap-mau"' + dp + ' title="Nạp số liệu mẫu của sheet SAND BOILING 1-1">Nạp số liệu mẫu</button>' : '') + '</p>');
    var o = function (path, nhan, ky, dv, gy) { return dungC ? '' : app.oNhapSo(Q + path, nhan, ky, dv, gy); };
    var hinhHoc = dungC
      ? '<p class="alert alert-info">Mặt cắt này dùng <strong>số liệu chung của dự án</strong> (cao độ, đất đáy hố) – sửa ở bước "Dữ liệu chung". Bỏ chọn bên dưới nếu mặt cắt có số liệu riêng.</p>'
      : '<h3>Hình học – cao độ (m)</h3><div class="params">' +
        o('hinhHoc.daiHo', 'Cao độ đáy hố đào', 'z_đáy', 'm') + o('hinhHoc.chanTuong', 'Cao độ chân tường vây', 'z_chân', 'm') +
        o('hinhHoc.mnnNgoai', 'Cao độ MNN ngoài tường vây', 'z_MNN,ng', 'm') + o('hinhHoc.mnnTrong', 'Cao độ MNN trong hố đào (sau hạ nước)', 'z_MNN,tr', 'm', 'để trống nếu không kiểm tra cát sôi') +
        o('hinhHoc.bienThamNgoai', 'Cao độ biên thấm ngoài tường (trống = MNN ngoài)', 'z_AB', 'm') + o('hinhHoc.bienKhongTham', 'Cao độ biên không thấm', 'z_KT', 'm') + '</div>';
    var gh = U.the('Số liệu – ' + esc(mc.ten), '<div class="grid-2">' + app.oChu(Q + 'ten', 'Tên mặt cắt') + app.oChu(Q + 'giaiDoan', 'Giai đoạn đào') + app.oChu(Q + 'ghiChu', 'Ghi chú (in trong thuyết minh)') + '</div>' +
      (chung ? '<p>' + app.oTick(Q + 'dungChung', 'Dùng số liệu chung của dự án (cao độ, đất đáy hố)') + '</p>' : '') + hinhHoc);
    var kt = U.the('Các kiểm tra cần làm', '<p>' + app.oTick(Q + 'bat.catSoi', 'Cát sôi (EC7, gradient tới hạn, Terzaghi)') + app.oTick(Q + 'bat.bungNen', 'Bùng nền (nước có áp)') +
      app.oTick(Q + 'bat.xoiNgam', 'Xói ngầm chân tường (lưới thấm)') + '</p>');
    var cs = mc.bat.catSoi ? U.the('Đất đáy hố đào – cát sôi', (dungC ? '<p class="hint">γ, Gs, e lấy từ dữ liệu chung: γ = ' + so(mcHL.dat.gamma, 2) + ', Gs = ' + so(mcHL.dat.Gs, 2) + ', e = ' + so(mcHL.dat.e, 2) + '.</p><div class="params">' :
      '<div class="grid-2">' + app.oChu(Q + 'dat.ten', 'Tên lớp đất') + '</div><div class="params">' +
      app.oNhapSo(Q + 'dat.gamma', 'Dung trọng tự nhiên', 'γ', 'kN/m³') + app.oNhapSo(Q + 'dat.Gs', 'Tỷ trọng hạt', 'G_s', '') + app.oNhapSo(Q + 'dat.e', 'Hệ số rỗng', 'e', '')) +
      app.oNhapSo(Q + 'fs.gradient', 'FS yêu cầu – gradient tới hạn', '[FS]', '') + app.oNhapSo(Q + 'fs.terzaghi', 'FS yêu cầu – Terzaghi', '[FS]', '') + '</div>') : '';
    var bn = '';
    if (mc.bat.bungNen) {
      var lop = mc.bungNen.lop.map(function (l, j) {
        return [(j + 1) + '', app.oChuBang(Q + 'bungNen.lop.' + j + '.ten', 'Tên lớp', 160), app.oSoBang(Q + 'bungNen.lop.' + j + '.cotDay', 'Cao độ đáy lớp', 90), app.oSoBang(Q + 'bungNen.lop.' + j + '.gamma', 'Dung trọng', 90),
          '<button type="button" class="btn-x" data-action="xoa-dong" data-ds="' + Q + 'bungNen.lop" data-i="' + j + '" aria-label="Xoá lớp">✕</button>'];
      });
      bn = U.the('Bùng nền – lớp đất trên lớp cách nước', '<div class="params">' + app.oNhapSo(Q + 'bungNen.dayLop', 'Cao độ đáy lớp cách nước (đáy lớp cuối bên dưới)', 'z_dayLop', 'm') +
        app.oNhapSo(Q + 'fs.bungNen', 'FS yêu cầu chống bùng nền', '[F]', '') + '</div>' +
        '<h3>Các lớp đất từ đáy hố đào xuống (đỉnh lớp 1 = đáy hố)</h3>' + U.bang(['Lớp', 'Tên', 'Cao độ đáy (m)', 'γ (kN/m³)', ''], lop, { lop: 'tbl-nhap', canhTrai: [1] }) +
        '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + Q + 'bungNen.lop">Thêm lớp</button></p>' +
        '<p class="hint">Cột nước hw = MNN ngoài tường − đáy lớp cách nước (như file Excel). Lớp thấp hơn đáy lớp cách nước bị cắt bỏ.</p>');
    }
    var xn = '';
    if (mc.bat.xoiNgam) xn = U.the('Xói ngầm chân tường – lưới thấm', '<div class="params">' +
      app.oNhapSo(Q + 'xoiNgam.k', 'Hệ số thấm của đất', 'k', 'm/s') + app.oNhapSo(Q + 'xoiNgam.Nf', 'Số đường dòng', 'N_f', '') + app.oNhapSo(Q + 'xoiNgam.Ne', 'Số đường đẳng thế', 'N_e', '') +
      app.oNhapSo(Q + 'xoiNgam.n', 'Số đường đẳng thế dòng thấm đi qua đến chân tường', 'n', '') +
      app.oNhapSo(Q + 'xoiNgam.haMNN', 'Cao độ MNN hạ trong hố (trống = đáy hố − 0,5 m)', 'z_hạ', 'm') +
      app.oNhapSo(Q + 'xoiNgam.gammaP', 'Dung trọng đẩy nổi (trống = γ − γw)', 'γ\'', 'kN/m³') +
      app.oNhapSo(Q + 'xoiNgam.bienKhongTham', 'Cao độ biên không thấm (trống = như trên)', 'z_KT', 'm') +
      app.oNhapSo(Q + 'fs.xoiNgam', 'FS yêu cầu', '[F]', '') + '</div>' +
      '<p class="hint">Số đường dòng / đường thế lấy từ lưới thấm vẽ tay hoặc phân tích thấm (PLAXIS) – phần mềm không tự dựng lưới thấm.</p>');
    return chonHtml + theThongSo(app, ctx) + gh + kt + cs + bn + xn;
  }

  function ketQua(app, ctx) {
    var st = ctx.st, i = Math.min(st.chon, st.matCat.length - 1), m = ctx.kq && ctx.kq.matCat && ctx.kq.matCat[i];
    if (!m) return '';
    return U.the('Sơ đồ mặt cắt – ' + esc(m.ten), '<div>' + svgMc(m.mc) + '</div>') +
      U.the('Kết quả nhanh – ' + esc(m.ten) + ' ' + nhanKetLuan(m), loiHtml(m) + bangTongHop(m));
  }

  function trangTongHop(kq, st) {
    if (!kq) return '';
    var tong = '<div class="alert alert-' + (kq.loi.length ? 'fail' : kq.soKhongDat === 0 ? 'info' : 'fail') + '">' +
      (kq.loi.length ? esc(kq.loi.join('; ')) : kq.soKiemTra + ' kiểm tra, ' + (kq.soKiemTra - kq.soKhongDat) + ' đạt, ' + kq.soKhongDat + ' không đạt.') + '</div>';
    return tong + kq.matCat.map(function (m, i) {
      return U.the(esc((i + 1) + '. ' + m.ten) + ' ' + nhanKetLuan(m), loiHtml(m) + bangTongHop(m) +
        '<details class="more"><summary>Chi tiết tính toán và sơ đồ</summary>' + chiTiet(m) + '<div>' + svgMc(m.mc) + '</div></details>');
    }).join('');
  }

  // ----- nút -----
  function trangThaiBai(app, el) { var P = el.getAttribute('data-p') || ''; return P ? app.layGiaTri(P.replace(/\.$/, '')) : app.state; }
  var HANH_DONG = {
    'mc-them': function (el, app) { var st = trangThaiBai(app, el); st.matCat.push(OD.matCatMoi('Mặt cắt ' + (st.matCat.length + 1), { dungChung: !!(el.getAttribute('data-p')) })); st.chon = st.matCat.length - 1; app.capNhat(true); },
    'mc-nhan-doi': function (el, app) { var st = trangThaiBai(app, el), c = JSON.parse(JSON.stringify(st.matCat[st.chon])); c.ten += ' (bản sao)'; st.matCat.push(c); st.chon = st.matCat.length - 1; app.capNhat(true); },
    'mc-xoa': function (el, app) {
      var st = trangThaiBai(app, el);
      if (st.matCat.length < 2 || !window.confirm('Xoá mặt cắt "' + st.matCat[st.chon].ten + '"?')) return;
      st.matCat.splice(st.chon, 1); st.chon = Math.max(0, st.chon - 1); app.capNhat(true);
    },
    'nap-mau': function (el, app) { var st = trangThaiBai(app, el); st.matCat[st.chon] = OD.matCatMoi(st.matCat[st.chon].ten); app.capNhat(true); }
  };

  OD.giaoDien = { trangMatCat: { nhap: nhap, ketQua: ketQua }, trangTongHop: trangTongHop, hanhDong: HANH_DONG,
    bangTongHop: bangTongHop, chiTiet: chiTiet, nhanKetLuan: nhanKetLuan, loiHtml: loiHtml, svgMc: svgMc };
})(globalThis.OD = globalThis.OD || {}, globalThis.CC1 = globalThis.CC1 || {});
