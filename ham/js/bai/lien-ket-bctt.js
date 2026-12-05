// Bài "Liên kết kingpost theo bảng thẩm tra" – BCTT MD3-1 mục 2.8.8, 2.8.9:
//   A. Kingpost – cọc nhồi bằng đinh chống cắt (Bảng 2-14): Fp ≤ n·PRd, PRd = min(0,8fu·πd²/4/γv; 0,29αd²√(fck·Ecm)/γv)
//   B. Kingpost – sàn (Bảng 2-15, 2-16): [T] = γc·n1·[N]bl + γc·n2·[N]đinh ≥ V và phá hoại bê tông (n1 + n2)·PRd(2) ≥ V
//   C. Nối kingpost (Bảng 2-18): N1 = [M3/h + M2/(b − 2a)]/n2 ≤ [N]cánh; N2 = √(V2² + V3²)/n1 ≤ [N]bụng
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var CAP = ['4.6', '4.8', '5.6', '5.8', '6.6', '8.8', '10.9'];
  function fvb(cap) { return C().lienKet.FVB[cap]; }

  function prd(o) {
    var a = o.h / o.d > 4 ? 1 : 0.2 * (o.h / o.d + 1), p1 = 0.8 * o.fu * Math.PI * o.d * o.d / 4 / o.gv / 1000, p2 = 0.29 * a * o.d * o.d * Math.sqrt(o.fck * o.Ecm) / o.gv / 1000;
    return { alpha: a, p1: p1, p2: p2, PRd: Math.min(p1, p2) };
  }

  function tinh(st) {
    var B = C().boSung, loi = [], r = { loi: loi };
    // A
    var ka = st.coc, pa = prd(ka), ca = (ka.dong || []).filter(function (x) { return num(x.Fp); });
    r.coc = { prd: pa, R: ka.n * pa.PRd, dong: ca.map(function (x) { var F = Math.abs(x.Fp); return { ten: x.ten, Fp: F, heSoSd: F / (ka.n * pa.PRd), dat: F <= ka.n * pa.PRd }; }) };
    // B
    var s = st.san, pb = { alpha: 1, d: s.dinh.d, fck: s.fck, Ecm: s.Ecm, gv: s.gv };
    if (!num(fvb(s.bl.cap))) loi.push('cấp bu lông sàn không hợp lệ');
    r.san = (s.dong || []).filter(function (x) { return num(x.V); }).map(function (x) {
      var q = B.lienKetSan2({ V: x.V, gc: s.gc, n1: x.n1, n2: x.n2, bl: { d: s.bl.d, fvb: fvb(s.bl.cap), gb: s.gb, fcb: s.bl.fcb, tmin: s.bl.tmin }, dinh: { d: s.dinh.d, fvb: s.dinh.fvb, gb: s.gb, fcb: s.dinh.fcb, tmin: s.dinh.tmin }, pr: pb });
      q.ten = x.ten; q.in = x; return q;
    });
    // C
    var n = st.noi, bc = B.blCat({ d: n.blC.d, fvb: fvb(n.blC.cap), gb: n.gb, fcb: n.blC.fcb, tmin: n.blC.tmin }), bb = B.blCat({ d: n.blB.d, fvb: fvb(n.blB.cap), gb: n.gb, fcb: n.blB.fcb, tmin: n.blB.tmin });
    if (!(n.b - 2 * n.a > 0)) loi.push('nối: b − 2a phải > 0');
    r.noi = { bc: bc, bb: bb, dong: loi.length ? [] : (n.dong || []).filter(function (x) { return num(x.M2) || num(x.M3) || num(x.V2) || num(x.V3); }).map(function (x) {
      var q = B.noiKP({ M2: x.M2 || 0, M3: x.M3 || 0, V2: x.V2 || 0, V3: x.V3 || 0 }, { h: n.h, b: n.b, a: n.a, n1: n.n1, n2: n.n2 }, bc.Nmin, bb.Nmin); q.ten = x.ten; q.in = x; return q;
    }) };
    if (!r.coc.dong.length && !r.san.length && !r.noi.dong.length) loi.push('nhập ít nhất một lực kiểm tra');
    var all = [].concat(r.coc.dong, r.san, r.noi.dong);
    var mx = function (ds) { return ds.length ? ds.reduce(function (a, b) { return b.heSoSd > a.heSoSd ? b : a; }) : null; };
    r.mxCoc = mx(r.coc.dong); r.mxSan = mx(r.san); r.mxNoi = mx(r.noi.dong);
    r.dat = all.every(function (x) { return x.dat; });
    return r;
  }

  function bangDong(a, P, ds, cot, nut) {
    return '<div class="table-wrap"><table class="tbl compact"><thead><tr>' + cot.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
      ds.map(function (r, i) {
        var p = P + '.' + i + '.';
        return '<tr>' + cot.map(function (c) { return '<td>' + (c[0] === 'ten' ? a.oChuBang(p + c[0], c[1], 80) : a.oSoBang(p + c[0], c[1], 60)) + '</td>'; }).join('') + '<td>' + (ds.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + '" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + '">' + nut + '</button></p>';
  }

  HAM.bai['lien-ket-bctt'] = {
    id: 'lien-ket-bctt', ten: 'Liên kết và nối kingpost (theo bảng thẩm tra)', chuong: 'KIỂM TRA LIÊN KẾT KINGPOST VỚI CỌC, VỚI SÀN VÀ MỐI NỐI (THEO BẢNG THẨM TRA)',
    macDinh: function () {
      return {
        coc: { d: 19, h: 100, fu: 420, fck: 28, Ecm: 32000, gv: 1.25, n: 80, dong: [{ ten: 'C17', Fp: -4113 }, { ten: 'C21', Fp: -3999 }, { ten: 'C9', Fp: -3839 }] },
        san: { gc: 0.9, gb: 0.9, fck: 28, Ecm: 32000, gv: 1.25, bl: { d: 22, cap: '8.8', fcb: 670, tmin: 30 }, dinh: { d: 19, fvb: 160, fcb: 670, tmin: 16 },
          dong: [{ ten: 'Sàn T1', V: 2660, n1: 30, n2: 24 }, { ten: 'Sàn B1, B2', V: 907, n1: 18, n2: 12 }] },
        noi: { h: 0.4, b: 0.4, a: 0.075, n1: 4, n2: 10, gb: 0.9, blC: { d: 27, cap: '8.8', fcb: 710, tmin: 20 }, blB: { d: 22, cap: '8.8', fcb: 710, tmin: 20 },
          dong: [{ ten: 'T1 C6', M2: -40, M3: -93, V2: 31, V3: 16 }, { ten: 'T1 C14', M2: 118, M3: 54, V2: -18, V3: -41 }, { ten: 'T1 C21', M2: -18, M3: 157, V2: 63, V3: -9 }] }
      };
    },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) {
      if (kq.loi.length) return [];
      var r = [];
      if (kq.mxCoc) r.push({ gh: true, mc: 'Liên kết', ma: 'KP-cọc', ten: 'Đinh chống cắt kingpost – cọc: Fp / n·PRd (' + kq.mxCoc.ten + ')', fs: kq.mxCoc.heSoSd, fsYc: 1, dat: kq.coc.dong.every(function (x) { return x.dat; }) });
      if (kq.mxSan) r.push({ gh: true, mc: 'Liên kết', ma: 'KP-sàn', ten: 'Liên kết kingpost – sàn (' + kq.mxSan.ten + ')', fs: kq.mxSan.heSoSd, fsYc: 1, dat: kq.san.every(function (x) { return x.dat; }) });
      if (kq.mxNoi) r.push({ gh: true, mc: 'Liên kết', ma: 'Nối', ten: 'Nối kingpost bu lông (' + kq.mxNoi.ten + ')', fs: kq.mxNoi.heSoSd, fsYc: 1, dat: kq.noi.dong.every(function (x) { return x.dat; }) });
      return r;
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st, cap = CAP.map(function (x) { return { v: x, t: x }; });
        var D = HAM.data && HAM.data.bcttMd31;
        return (D ? '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="bctt-nap-du">Nạp đủ bảng BCTT MD3-1 (' + D.coc.length + ' kingpost Bảng 2-14, ' + D.noi.length + ' tổ hợp Bảng 2-18)</button> <span class="hint">Hiện có ' + st.coc.dong.length + ' / ' + st.noi.dong.length + ' dòng.</span></p>' : '') +
          U().the('A. Kingpost – cọc nhồi bằng đinh chống cắt', '<div class="params">' + a.oNhapSo(P + 'coc.d', 'Đường kính đinh', 'd', 'mm') + a.oNhapSo(P + 'coc.h', 'Chiều cao đinh', 'hsc', 'mm') + a.oNhapSo(P + 'coc.fu', 'Cường độ kéo đứt', 'fu', 'MPa') +
            a.oNhapSo(P + 'coc.fck', 'Bê tông cọc', 'fck', 'MPa') + a.oNhapSo(P + 'coc.Ecm', 'Mô đun bê tông', 'Ecm', 'MPa') + a.oNhapSo(P + 'coc.gv', 'Hệ số riêng', 'γv', '') + a.oNhapSo(P + 'coc.n', 'Số đinh hiện có', 'n', '') + '</div>' +
            bangDong(a, P + 'coc.dong', st.coc.dong, [['ten', 'Kingpost'], ['Fp', 'Fp (kN)']], '+ Thêm kingpost')) +
          U().the('B. Kingpost – sàn (bu lông bản cánh + đinh bản bụng làm việc như bu lông 4.8)', '<div class="params">' + a.oNhapSo(P + 'san.gc', 'Hệ số điều kiện làm việc', 'γc', '') + a.oNhapSo(P + 'san.gb', 'Hệ số liên kết bu lông', 'γb', '') +
            a.oNhapSo(P + 'san.bl.d', 'Bu lông: đường kính', 'd', 'mm') + a.oChon(P + 'san.bl.cap', cap, 'Bu lông: cấp bền', '', '') + a.oNhapSo(P + 'san.bl.fcb', 'Bu lông: cường độ ép mặt', 'fcb', 'MPa') + a.oNhapSo(P + 'san.bl.tmin', 'Bu lông: (Σt)min', 't', 'mm') +
            a.oNhapSo(P + 'san.dinh.d', 'Đinh: đường kính', 'd', 'mm') + a.oNhapSo(P + 'san.dinh.fvb', 'Đinh: fvb (cấp 4.8)', 'fvb', 'MPa') + a.oNhapSo(P + 'san.dinh.fcb', 'Đinh: fcb', 'fcb', 'MPa') + a.oNhapSo(P + 'san.dinh.tmin', 'Đinh: (Σt)min', 't', 'mm') +
            a.oNhapSo(P + 'san.fck', 'Bê tông sàn', 'fck', 'MPa') + a.oNhapSo(P + 'san.Ecm', 'Mô đun bê tông', 'Ecm', 'MPa') + a.oNhapSo(P + 'san.gv', 'Hệ số riêng', 'γv', '') + '</div>' +
            bangDong(a, P + 'san.dong', st.san.dong, [['ten', 'Sàn'], ['V', 'Vmax (kN)'], ['n1', 'Số bu lông'], ['n2', 'Số đinh']], '+ Thêm sàn')) +
          U().the('C. Nối kingpost bằng bu lông', '<div class="params">' + a.oNhapSo(P + 'noi.h', 'Chiều cao tiết diện', 'h', 'm') + a.oNhapSo(P + 'noi.b', 'Bề rộng cánh', 'b', 'm') + a.oNhapSo(P + 'noi.a', 'Tâm cụm bu lông ngoài đến mép', 'a', 'm') +
            a.oNhapSo(P + 'noi.n1', 'Số bu lông bản bụng', 'n1', '') + a.oNhapSo(P + 'noi.n2', 'Số bu lông một bên bản cánh (nửa liên kết)', 'n2', '') + a.oNhapSo(P + 'noi.gb', 'Hệ số γb', 'γb', '') +
            a.oNhapSo(P + 'noi.blC.d', 'Bu lông cánh: d', 'd', 'mm') + a.oChon(P + 'noi.blC.cap', cap, 'Bu lông cánh: cấp', '', '') + a.oNhapSo(P + 'noi.blC.fcb', 'Bu lông cánh: fcb', 'fcb', 'MPa') + a.oNhapSo(P + 'noi.blC.tmin', 'Bu lông cánh: (Σt)min', 't', 'mm') +
            a.oNhapSo(P + 'noi.blB.d', 'Bu lông bụng: d', 'd', 'mm') + a.oChon(P + 'noi.blB.cap', cap, 'Bu lông bụng: cấp', '', '') + a.oNhapSo(P + 'noi.blB.fcb', 'Bu lông bụng: fcb', 'fcb', 'MPa') + a.oNhapSo(P + 'noi.blB.tmin', 'Bu lông bụng: (Σt)min', 't', 'mm') + '</div>' +
            bangDong(a, P + 'noi.dong', st.noi.dong, [['ten', 'Cột / trạm'], ['M2', 'M2 (kN·m)'], ['M3', 'M3 (kN·m)'], ['V2', 'V2 (kN)'], ['V3', 'V3 (kN)']], '+ Thêm dòng'));
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc, h = '';
        if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
        if (kq.coc.dong.length) h += U().the('A. Kingpost – cọc: PRd(1) = ' + f(kq.coc.prd.p1, 2) + ', PRd(2) = ' + f(kq.coc.prd.p2, 2) + ' → PRd = ' + f(kq.coc.prd.PRd, 2) + ' kN; n·PRd = ' + f(kq.coc.R, 1) + ' kN',
          U().bang(['Kingpost', 'Fp (kN)', 'Fp / n·PRd', 'Kết luận'], kq.coc.dong.map(function (x) { return [e(x.ten), f(x.Fp, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0] }));
        if (kq.san.length) h += U().the('B. Kingpost – sàn: [N]bl = ' + f(kq.san[0].bl.Nmin, 2) + ' kN, [N]đinh = ' + f(kq.san[0].dinh.Nmin, 2) + ' kN, PRd(2) = ' + f(kq.san[0].PRd2, 2) + ' kN',
          U().bang(['Sàn', 'Vmax', '[T]1', '[T]2', '[T]1 + [T]2', '(n1+n2)·PRd(2)', 'Hệ số', 'Kết luận'], kq.san.map(function (x) { return [e(x.ten), f(x.in.V, 0), f(x.T1, 1), f(x.T2, 1), f(x.T, 1), f(x.Vbt, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0] }));
        if (kq.noi.dong.length) h += U().the('C. Nối kingpost: [N]cánh = ' + f(kq.noi.bc.Nmin, 2) + ' kN, [N]bụng = ' + f(kq.noi.bb.Nmin, 2) + ' kN',
          U().bang(['Cột / trạm', 'M2', 'M3', 'V2', 'V3', 'N1 (kN)', 'N1/[N]', 'N2 (kN)', 'N2/[N]', 'Kết luận'], kq.noi.dong.map(function (x) {
            return [e(x.ten), f(x.in.M2 || 0, 0), f(x.in.M3 || 0, 0), f(x.in.V2 || 0, 0), f(x.in.V3 || 0, 0), f(x.N1, 1), f(x.k1 * 100, 0) + ' %', f(x.N2, 1), f(x.k2 * 100, 0) + ' %', U().nhanKl(x.dat)];
          }), { lop: 'tbl-kq', canhTrai: [0] }));
        return h;
      }
    },
    hanhDong: {
      'bctt-nap-du': function (el, a) {
        var D = HAM.data.bcttMd31, st = a.state.bai['lien-ket-bctt'];
        if (!window.confirm('Thay bảng kingpost – cọc và bảng nối kingpost bằng đủ số liệu BCTT MD3-1?')) return;
        st.coc.dong = JSON.parse(JSON.stringify(D.coc)); st.noi.dong = JSON.parse(JSON.stringify(D.noi)); a.capNhat(true);
      }
    },
    chuongWord: function (st, kq, o) { return HAM.xuat.wordLienKetBctt(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetLienKetBctt(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
