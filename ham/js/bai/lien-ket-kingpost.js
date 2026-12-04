// Bài "Liên kết kingpost": liên kết với sàn T1 (bu lông + đinh chống cắt + đường hàn), nối kingpost bằng bu lông, liên kết kingpost – cọc nhồi.
// Công thức theo các bảng tính Excel của CC1 (xem calc/lien-ket.js).
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function macDinh() {
    return {
      Nmax: 2288, betongSan: 'B25',
      bl: { d: 22, cap: '8.8', n: 30, gb: 0.9, nv: 1 },
      dinh: { d: 19, hsc: 90, fu: 420, fck: 35, Ecm: 34000, gv: 1.25, gb: 0.9, nv: 1, n: 20 },
      han: { que: 'N 42', hf: 12, fu: 510, bf: 0.7, bs: 1, gc: 0.9 },
      cat: { d: 22, cap: '8.8', fcb: 710, tmin: 16, V: 169, n: 4, gc: 0.9, gb: 0.9 },
      mom: { d: 27, cap: '8.8', fcb: 710, tmin: 16, M: 432, h: 350, n: 10, gc: 0.9, gb: 0.9 },
      coc: { betong: 'B35', P: 3834, L: 2, CV: 2068, dd: 19, ld: 90, nd: 4, beta: 1, gamma: 1, k: 0.7 },
      ghiChu: ''
    };
  }
  function du(o, ks) { return ks.every(function (k) { return num(o[k]); }); }

  function tinh(st) {
    var loi = [], L = C().lienKet, ra = { loi: loi };
    if (du(st.bl, ['d', 'n']) && du(st.dinh, ['d', 'hsc', 'fu', 'fck', 'Ecm', 'gv', 'n']) && du(st.han, ['hf', 'fu', 'bf', 'bs', 'gc']) && num(st.Nmax)) {
      ra.san = L.lienKetSan(Object.assign({}, st, { han: Object.assign({ d: st.dinh.d }, st.han) })); if (ra.san.loi) { loi.push(ra.san.loi); ra.san = null; }
    } else loi.push('liên kết sàn: nhập đủ Nmax, bu lông, đinh, đường hàn');
    ra.cat = du(st.cat, ['d', 'fcb', 'tmin', 'V', 'n', 'gc', 'gb']) ? L.noiCat(st.cat) : null; ra.mom = du(st.mom, ['d', 'fcb', 'tmin', 'M', 'h', 'n', 'gc', 'gb']) ? L.noiMomen(st.mom) : null;
    if (!ra.cat || !ra.mom) loi.push('mối nối bu lông: nhập đủ số liệu cắt và mô men'); else if (ra.cat.loi || ra.mom.loi) loi.push(ra.cat.loi || ra.mom.loi);
    var Rbt = C().vatLieu.layBeTong(st.coc.betong).Rbt;
    ra.Rbt = Rbt; ra.coc = du(st.coc, ['P', 'L', 'CV', 'dd', 'ld', 'nd', 'beta', 'gamma', 'k']) ? L.dinhCoc(Object.assign({ Rbt: Rbt }, st.coc)) : null; if (!ra.coc) loi.push('liên kết cọc nhồi: nhập đủ số liệu');
    ra.dat = !loi.length && ra.san.dat && ra.cat.dat && ra.mom.dat && ra.coc.dat;
    return ra;
  }

  var CAPS = function () { return C().lienKet.CAP; }, DS = function () { return Object.keys(C().lienKet.ABN).map(Number); };
  function ketQuaHtml(a, ctx) {
    var kq = ctx.kq, f = U().so, e = U().esc, h = '';
    if (kq.loi.length) h += U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
    var rows = [];
    if (kq.san) rows.push(['Liên kết sàn T1: [N]bl + [N]ss ≥ Nmax', f(kq.san.Nmax, 0), f(kq.san.tong, 1), f(kq.san.heSoSd, 3), U().nhanKl(kq.san.datTong)], ['Đường hàn đinh: τwf ≤ γc·fwf; τws ≤ γc·fws', f(kq.san.han.twf, 1) + ' / ' + f(kq.san.han.tws, 1), f(kq.san.han.gfwf, 1) + ' / ' + f(kq.san.han.gfws, 1), f(Math.max(kq.san.han.twf / kq.san.han.gfwf, kq.san.han.tws / kq.san.han.gfws), 3), U().nhanKl(kq.san.han.datF && kq.san.han.datS)]);
    if (kq.cat && !kq.cat.loi) rows.push(['Nối bu lông chịu cắt: V1bl ≤ [N]min (kN)', f(kq.cat.V1, 2), f(kq.cat.bl.Nmin, 2), f(kq.cat.heSoSd, 3), U().nhanKl(kq.cat.dat)]);
    if (kq.mom && !kq.mom.loi) rows.push(['Nối bu lông chịu mô men: V1bl ≤ [N]min (kN)', f(kq.mom.V1, 2), f(kq.mom.bl.Nmin, 2), f(kq.mom.heSoSd, 3), U().nhanKl(kq.mom.dat)]);
    if (kq.coc) rows.push(['Liên kết kingpost – cọc: P ≤ F = τ·P·L·k (kN)', f(ctx.st.coc.P, 0), f(kq.coc.F, 1), f(kq.coc.heSoSd, 3), U().nhanKl(kq.coc.dat)]);
    if (rows.length) h += U().the('Kết luận các liên kết kingpost', U().bang(['Kiểm tra', 'Giá trị tác dụng', 'Khả năng', 'Hệ số sử dụng', 'Kết luận'], rows, { lop: 'tbl-kq', canhTrai: [0] }));
    if (kq.san) h += U().the('Chi tiết liên kết sàn T1', U().bang(['Thành phần', '[N]vb', '[N]tb', '[N]min', 'n', 'Khả năng'], [
      ['Bu lông Ø' + ctx.st.bl.d + ' ' + ctx.st.bl.cap, f(kq.san.bl.Nvb, 2), f(kq.san.bl.Ntb, 2), f(kq.san.bl.Nmin, 2), String(ctx.st.bl.n), f(kq.san.Nbl, 1)],
      ['Đinh chống cắt Ø' + ctx.st.dinh.d + ' (TCVN)', f(kq.san.dinh.Nvb, 2), f(kq.san.dinh.Ntb, 2), f(kq.san.dinh.Nmin, 2), String(ctx.st.dinh.n), f(kq.san.dinh.Nss, 1)]], { lop: 'tbl-kq', canhTrai: [0] }) +
      '<p class="hint">Tham khảo Eurocode 4: P<sub>Rd</sub> = min(' + f(kq.san.dinh.PRd1, 2) + '; ' + f(kq.san.dinh.PRd2, 2) + ') = ' + f(kq.san.dinh.PRd, 2) + ' kN/đinh. Bảng Excel cộng khả năng theo TCVN (như trên).</p>');
    return h;
  }

  HAM.bai['lien-ket-kingpost'] = {
    id: 'lien-ket-kingpost', ten: 'Liên kết kingpost: với sàn, nối bu lông, với cọc nhồi', chuong: 'KIỂM TRA LIÊN KẾT KINGPOST',
    macDinh: macDinh, tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) {
      var r = [], k = function (mc, ma, ten, fs, dat) { r.push({ gh: true, mc: mc, ma: ma, ten: ten, fs: fs, fsYc: 1, dat: dat }); };
      if (kq.san) { k('Kingpost', 'LK sàn', 'Liên kết với sàn T1 – Nmax / ([N]bl + [N]ss)', kq.san.heSoSd, kq.san.datTong); k('Kingpost', 'Hàn đinh', 'Đường hàn đinh chống cắt – ứng suất / khả năng', Math.max(kq.san.han.twf / kq.san.han.gfwf, kq.san.han.tws / kq.san.han.gfws), kq.san.han.datF && kq.san.han.datS); }
      if (kq.cat && !kq.cat.loi) k('Kingpost', 'Nối cắt', 'Nối bu lông chịu cắt – V1bl / [N]min', kq.cat.heSoSd, kq.cat.dat);
      if (kq.mom && !kq.mom.loi) k('Kingpost', 'Nối mô men', 'Nối bu lông chịu mô men – V1bl / [N]min', kq.mom.heSoSd, kq.mom.dat);
      if (kq.coc) k('Kingpost', 'LK cọc', 'Liên kết kingpost – cọc nhồi – P / F', kq.coc.heSoSd, kq.coc.dat);
      return r;
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, c = function (p, t, ky, dv, g) { return a.oNhapSo(P + p, t, ky, dv, g); }, cap = function (p) { return a.oChon(P + p, CAPS().map(function (x) { return { v: x, t: x }; }), 'Cấp độ bền bu lông', '', ''); }, dk = function (p) { return a.oChon(P + p, DS().map(function (x) { return { v: x, t: 'Ø' + x }; }), 'Đường kính bu lông', '', ''); };
        return U().the('A. Liên kết kingpost với sàn T1', '<p class="hint">Mẫu MD3-1: Nmax = 2 288 kN; 30 bu lông Ø22 cấp 8.8 + 20 đinh Ø19 L90; hàn N42 hf = 12 mm. Bê tông sàn ở T1 mới đạt 80%.</p><div class="params">' + c('Nmax', 'Lực dọc lớn nhất truyền qua liên kết', 'Nmax', 'kN') + '</div>' +
          '<h3>Bu lông</h3><div class="params">' + a.oChon(P + 'bl.d', DS().map(function (x) { return { v: x, t: 'Ø' + x }; }), 'Đường kính', '', '', true) + a.oChon(P + 'bl.cap', CAPS().map(function (x) { return { v: x, t: x }; }), 'Cấp độ bền', '', '') + c('bl.n', 'Số bu lông', 'n', 'con') + c('bl.gb', 'Hệ số điều kiện làm việc', 'γb', '') + c('bl.nv', 'Số mặt cắt', 'nv', '') + '</div>' +
          '<h3>Đinh chống cắt</h3><div class="params">' + c('dinh.d', 'Đường kính', 'd', 'mm') + c('dinh.hsc', 'Chiều cao đinh', 'hsc', 'mm') + c('dinh.fu', 'Cường độ kéo đứt', 'fu', 'MPa') + c('dinh.fck', 'fck bê tông (EC4)', 'fck', 'MPa') + c('dinh.Ecm', 'Ecm (EC4)', 'Ecm', 'MPa') + c('dinh.gv', 'Hệ số an toàn γv (EC4)', 'γv', '') + c('dinh.gb', 'γb', 'γb', '') + c('dinh.nv', 'nv', 'nv', '') + c('dinh.n', 'Số đinh', 'n', 'con') + '</div>' +
          '<h3>Đường hàn đinh vào kingpost</h3><div class="params">' + a.oChon(P + 'han.que', Object.keys(C().lienKet.QUE_HAN).map(function (x) { return { v: x, t: x }; }), 'Loại que hàn', '', '') + c('han.hf', 'Chiều cao đường hàn', 'hf', 'mm') + c('han.fu', 'fu thép kingpost', 'fu', 'MPa') + c('han.bf', 'βf (hàn tay 0,7)', 'βf', '') + c('han.bs', 'βs', 'βs', '') + c('han.gc', 'γc', 'γc', '') + '</div>') +
          U().the('B. Nối kingpost bằng bu lông (bản bụng / bản cánh)', '<h3>Chịu cắt do lực cắt V</h3><div class="params">' + a.oChon(P + 'cat.d', DS().map(function (x) { return { v: x, t: 'Ø' + x }; }), 'Đường kính', '', '', true) + a.oChon(P + 'cat.cap', CAPS().map(function (x) { return { v: x, t: x }; }), 'Cấp độ bền', '', '') + c('cat.fcb', 'Cường độ ép mặt', 'fcb', 'MPa') + c('cat.tmin', 'Bề dày nhỏ nhất ép mặt', '(Σt)min', 'mm') + c('cat.V', 'Lực cắt', 'V', 'kN') + c('cat.n', 'Số bu lông', 'n', 'con') + c('cat.gc', 'γc', 'γc', '') + c('cat.gb', 'γb', 'γb', '') + '</div>' +
            '<h3>Chịu cắt do mô men M (ngẫu lực hai bản cánh)</h3><div class="params">' + a.oChon(P + 'mom.d', DS().map(function (x) { return { v: x, t: 'Ø' + x }; }), 'Đường kính', '', '', true) + a.oChon(P + 'mom.cap', CAPS().map(function (x) { return { v: x, t: x }; }), 'Cấp độ bền', '', '') + c('mom.fcb', 'fcb', 'fcb', 'MPa') + c('mom.tmin', '(Σt)min', '(Σt)min', 'mm') + c('mom.M', 'Mô men', 'M', 'kN·m') + c('mom.h', 'Khoảng cách hai bản cánh', 'h', 'mm') + c('mom.n', 'Số bu lông một bên', 'n', 'con') + c('mom.gc', 'γc', 'γc', '') + c('mom.gb', 'γb', 'γb', '') + '</div>') +
          U().the('C. Liên kết kingpost với cọc nhồi (lực dính bám)', '<div class="params">' + a.oChon(P + 'coc.betong', Object.keys(C().vatLieu.beTong), 'Bê tông cọc', '', '') + c('coc.P', 'Lực dọc lớn nhất của kingpost', 'P', 'kN') + c('coc.L', 'Chiều dài kingpost trong cọc', 'L', 'm') + c('coc.CV', 'Chu vi tiết diện kingpost', 'CV', 'mm') + c('coc.nd', 'Số đinh', 'n', 'con') + c('coc.dd', 'Đường kính đinh', 'd', 'mm') + c('coc.ld', 'Chiều dài đinh', 'l', 'mm') + c('coc.beta', 'β (0,6 cốt kéo; 1 cốt nén)', 'β', '') + c('coc.gamma', 'γ (thép trơn 1–1,2; gân 1,8–2,0)', 'γ', '') + c('coc.k', 'Hệ số an toàn', 'k', '') + '</div>' + a.oVan(P + 'ghiChu', 'Ghi chú', 2));
      },
      ketQua: ketQuaHtml
    },
    hanhDong: {},
    chuongWord: function (st, kq, o) { return HAM.xuat.wordLienKet(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq, opt) { return HAM.xuat.sheetLienKet(wb, st, kq, opt); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
