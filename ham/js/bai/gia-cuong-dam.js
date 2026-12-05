// Bài "Gia cường dầm, dải sàn và độ võng sàn" – dạng bảng như BCTT MD3-1 mục 2.9.3, 2.9.4 và TM mục 5–10:
// mỗi dòng: M (ETABS), b × h, a0, thép thiết kế + thép gia cường → As cần (TCVN 5574:2018 8.1.2.2), As bố trí, μ ≤ μmax, M ≤ Mu.
// Độ võng sàn lấy từ ETABS (tổ hợp tiêu chuẩn) so với L/[n].
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function tinh(st) {
    var V = C().vatLieu, B = C().boSung, loi = [], bt = V.layBeTong(st.betong), th = V.layCotThep(st.thep);
    var kb = num(st.kRb) && st.kRb > 0 ? st.kRb : 1, ks = num(st.kRs) && st.kRs > 0 ? st.kRs : 1;
    var v = { Rb: bt.Rb * kb, Rs: th.Rs * ks, Rsc: th.Rsc * ks, Es: th.Es };
    var dong = [];
    (st.dong || []).forEach(function (r, i) {
      if (!num(r.M)) return;
      if (!['b', 'h', 'a0'].every(function (k) { return num(r[k]) && r[k] > 0; })) { loi.push('dòng ' + (r.ten || i + 1) + ': nhập b, h, a0'); return; }
      var t = B.dienTich(r.tk), g = B.dienTich(r.gc), n = B.dienTich(r.nen);
      if (!t.ok || !g.ok || !n.ok) { loi.push('dòng ' + (r.ten || i + 1) + ': viết thép dạng 3d18+2d16 hoặc d10a200'); return; }
      var As = t.A + g.A, x = B.uonDong({ M: r.M, b: r.b, h: r.h, a0: r.a0, a0p: num(r.a0p) ? r.a0p : r.a0, As: As, Asp: n.A }, v);
      x.ten = r.ten; x.vt = r.vt; x.in = r; x.Atk = t.A; x.Agc = g.A; x.Asp = n.A; dong.push(x);
    });
    var vong = (st.vong || []).filter(function (r) { return num(r.f) && num(r.L) && r.L > 0; }).map(function (r) { var q = B.doVong(r.f, r.L, num(st.nVong) ? st.nVong : 250); q.ten = r.ten; q.in = r; return q; });
    if (!dong.length && !vong.length) loi.push('nhập ít nhất một dòng dầm / dải sàn hoặc độ võng');
    if (loi.length) return { loi: loi };
    var mx = dong.length ? dong.reduce(function (a, b) { return b.heSoSd > a.heSoSd ? b : a; }) : null, mv = vong.length ? vong.reduce(function (a, b) { return b.heSoSd > a.heSoSd ? b : a; }) : null;
    var datU = dong.every(function (x) { return x.dat; }), datMu = dong.every(function (x) { return x.datMuMax; }), datV = vong.every(function (x) { return x.dat; });
    return { loi: [], v: v, kb: kb, ks: ks, dong: dong, vong: vong, mx: mx, mv: mv, datU: dong.length ? datU : null, datMu: dong.length ? datMu : null, datV: vong.length ? datV : null,
      dat: datU && datV };
  }

  HAM.bai['gia-cuong-dam'] = {
    id: 'gia-cuong-dam', ten: 'Gia cường dầm, dải sàn và độ võng sàn', chuong: 'KIỂM TRA GIA CƯỜNG DẦM, SÀN VÀ ĐỘ VÕNG SÀN',
    macDinh: function () {
      return { betong: 'B25', thep: 'CB500-V', kRb: 1, kRs: 1, nVong: 250,
        dong: [{ ten: 'T1.HB1.1', vt: 'Gối 1', M: -113, b: 0.5, h: 0.6, a0: 0.0755, tk: '3d18+2d16', gc: '', nen: '' },
          { ten: 'T1.HB3.1', vt: 'Gối 1', M: -460, b: 0.8, h: 0.6, a0: 0.0755, tk: '5d18+4d18', gc: '', nen: '' },
          { ten: 'T1.HB7.5', vt: 'Gối 2', M: -700, b: 0.6, h: 0.6, a0: 0.0755, tk: '4d18+3d25', gc: '7d18', nen: '' },
          { ten: 'T1.HB8.1', vt: 'Nhịp', M: 160, b: 0.6, h: 0.6, a0: 0.054, tk: '3d18', gc: '2d16', nen: '' }],
        vong: [{ ten: 'Sàn tầng 1 (L = 11 m)', f: 20.3, L: 11 }, { ten: 'Sàn B1 (L = 8,3 m)', f: 12.6, L: 8.3 }, { ten: 'Sàn B2 (L = 8,3 m)', f: 11.75, L: 8.3 }] };
    },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) {
      if (kq.loi.length) return [];
      var r = [];
      if (kq.mx) r.push({ gh: true, mc: 'Dầm/sàn', ma: 'Uốn', ten: 'Gia cường dầm/sàn – M/Mu lớn nhất (' + kq.mx.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.datU });
      if (kq.mv) r.push({ gh: false, mc: 'Sàn', ma: 'Võng', ten: 'Độ võng sàn – f/[f] lớn nhất (' + kq.mv.ten + ')', fs: kq.mv.heSoSd, fsYc: 1, dat: kq.datV });
      return r;
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st, V = C().vatLieu;
        var hang = st.dong.map(function (r, i) {
          var p = P + 'dong.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Dầm', 90) + '</td><td>' + a.oChuBang(p + 'vt', 'Vị trí', 60) + '</td><td>' + a.oSoBang(p + 'M', 'M', 65) + '</td><td>' + a.oSoBang(p + 'b', 'b', 50) + '</td><td>' + a.oSoBang(p + 'h', 'h', 50) +
            '</td><td>' + a.oSoBang(p + 'a0', 'a0', 60) + '</td><td>' + a.oChuBang(p + 'tk', 'Thiết kế', 110) + '</td><td>' + a.oChuBang(p + 'gc', 'Gia cường', 90) + '</td><td>' + a.oChuBang(p + 'nen', 'Thép nén', 80) +
            '</td><td>' + (st.dong.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'dong" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        var hv = st.vong.map(function (r, i) {
          var p = P + 'vong.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Sàn', 180) + '</td><td>' + a.oSoBang(p + 'f', 'f', 70) + '</td><td>' + a.oSoBang(p + 'L', 'L', 60) + '</td><td>' + (st.vong.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'vong" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        return U().the('Vật liệu', '<div class="params">' + a.oChon(P + 'betong', Object.keys(V.beTong), 'Bê tông', '', '') + a.oChon(P + 'thep', Object.keys(V.cotThep), 'Cốt thép', '', '') +
            a.oNhapSo(P + 'kRb', 'Hệ số giảm Rb (tuổi bê tông)', 'kRb', '', 'BCTT: 1; TM sàn: 0,8') + a.oNhapSo(P + 'kRs', 'Hệ số giảm Rs', 'kRs', '', 'thường 1; TM sàn giảm cả Rs 0,8') + '</div>') +
          U().the('Dầm / dải sàn (M từ ETABS: âm = gối, dương = nhịp; b, h, a0 theo m; dải sàn b = 1 m)', '<p class="hint">Thép viết dạng <b>3d18+2d16</b>, <b>5Ø22</b> hoặc <b>d10a200</b> (theo 1 m). As cần: α<sub>m</sub> = M/(R<sub>b</sub>bh<sub>0</sub>²), ξ = 1 − √(1 − 2α<sub>m</sub>), A<sub>s</sub> = ξR<sub>b</sub>bh<sub>0</sub>/R<sub>s</sub>.</p>' +
            '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Dầm</th><th>Vị trí</th><th>M (kN·m)</th><th>b (m)</th><th>h (m)</th><th>a0 (m)</th><th>Thép thiết kế</th><th>Gia cường</th><th>Thép nén</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'dong">+ Thêm dòng</button></p>') +
          U().the('Độ võng sàn từ ETABS (tổ hợp tiêu chuẩn)', '<div class="params">' + a.oNhapSo(P + 'nVong', 'Giới hạn [f] = L / n', 'n', '') + '</div><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Sàn</th><th>f (mm)</th><th>L (m)</th><th></th></tr></thead><tbody>' + hv + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'vong">+ Thêm sàn</button></p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc, h = '';
        if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
        if (kq.dong.length) h += U().the('Uốn (Rb = ' + f(kq.v.Rb, 2) + ' MPa, Rs = ' + f(kq.v.Rs, 1) + ' MPa, ξR = ' + f(kq.dong[0].xR, 3) + ', μmax = ' + f(kq.dong[0].muMax * 100, 2) + ' %)',
          U().bang(['Dầm', 'Vị trí', 'M', 'h0 (m)', 'As cần (cm²)', 'As bố trí (cm²)', 'μ (%)', 'Mu (kN·m)', 'M/Mu', 'Kết luận'], kq.dong.map(function (x) {
            return [e(x.ten), e(x.vt || ''), f(x.in.M, 1), f(x.h0, 4), x.vuot ? f(x.AsCan / 100, 1) + ' (αm > αR)' : f(x.AsCan / 100, 1), f(x.As / 100, 1), f(x.mu * 100, 2) + (x.datMuMax ? '' : ' > μmax'), f(x.Mu, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)];
          }), { lop: 'tbl-kq', canhTrai: [0, 1] }));
        if (kq.vong.length) h += U().the('Độ võng sàn', U().bang(['Sàn', 'f (mm)', '[f] (mm)', 'f/[f]', 'Kết luận'], kq.vong.map(function (x) { return [e(x.ten), f(x.in.f, 2), f(x.gh, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0] }));
        if (kq.datMu === false) h = U().canhBao('warn', 'Có dòng hàm lượng thép vượt μmax = ξR·Rb/Rs (vẫn tính Mu với ξ = ξR).') + h;
        return h;
      }
    },
    hanhDong: {},
    chuongWord: function (st, kq, o) { return HAM.xuat.wordGiaCuong(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetGiaCuong(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
