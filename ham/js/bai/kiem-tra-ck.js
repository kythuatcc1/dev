// Hai bài dùng chung lõi HAM.calc.ktCk (TCVN 5574:2018):
//   'kt-dam' – kiểm tra dầm: cốt thép (uốn), cắt (đai), nứt (dài / ngắn hạn), độ cong và độ võng nhịp
//   'kt-san' – kiểm tra sàn (dải b = 1 000 mm): cốt thép, nứt, độ võng
// Mỗi dòng là một tiết diện (gối trái / giữa nhịp / gối phải) của một cấu kiện; bảng "nhịp" cho L để tính độ võng từ độ cong 3 tiết diện.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var VTRI = [{ v: 'goiT', t: 'Gối trái' }, { v: 'nhip', t: 'Giữa nhịp' }, { v: 'goiP', t: 'Gối phải' }];
  var DO_AM = ['Lớn hơn 75', 'Từ 40 đến 75', 'Dưới 40'];

  function tao(cfg) {
    var dam = cfg.loai === 'dam';
    var bai = {
      id: cfg.id, ten: cfg.ten, chuong: cfg.chuong, macDinh: cfg.macDinh,
      tinh: function (st) { return C().ktCk.tinh(st); },
      trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
      tomTat: function (st, kq) {
        if (kq.loi.length) return [];
        var r = [], mc = cfg.mc;
        if (kq.mxUon) r.push({ gh: true, mc: mc, ma: 'Uốn', ten: cfg.ngan + ' – M/Mu lớn nhất (' + kq.mxUon.ten + ')', fs: kq.mxUon.uon.heSoSd, fsYc: 1, dat: kq.datUon });
        if (kq.mxCat) r.push({ gh: true, mc: mc, ma: 'Cắt', ten: cfg.ngan + ' – Q/Qu lớn nhất (' + kq.mxCat.ten + ')', fs: kq.mxCat.cat.heSoSd, fsYc: 1, dat: kq.datCat });
        if (kq.mxDai) r.push({ gh: false, mc: mc, ma: 'acrc,dài', ten: cfg.ngan + ' – bề rộng nứt dài hạn lớn nhất, mm (' + kq.mxDai.ten + ')', fs: kq.mxDai.nut.aDai, fsYc: kq.o.acrcDai, dat: kq.mxDai.nut.aDai <= kq.o.acrcDai });
        if (kq.mxNgan) r.push({ gh: false, mc: mc, ma: 'acrc,ngắn', ten: cfg.ngan + ' – bề rộng nứt ngắn hạn lớn nhất, mm (' + kq.mxNgan.ten + ')', fs: kq.mxNgan.nut.aNgan, fsYc: kq.o.acrcNgan, dat: kq.mxNgan.nut.aNgan <= kq.o.acrcNgan });
        if (kq.mxVong) r.push({ gh: false, mc: mc, ma: 'f', ten: cfg.ngan + ' – f/[f] lớn nhất (' + kq.mxVong.ten + ')', fs: kq.mxVong.heSoSd, fsYc: 1, dat: kq.datVong });
        return r;
      },
      trang: {
        nhap: function (a, ctx) {
          var P = ctx.P, st = ctx.st, V = C().vatLieu;
          var xoa = function (ds, i, n) { return n > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + ds + '" data-i="' + i + '">Xoá</button>' : ''; };
          var hang = st.dong.map(function (r, i) {
            var p = P + 'dong.' + i + '.', o = function (k, n, w) { return '<td>' + a.oSoBang(p + k, n, w) + '</td>'; };
            return '<tr><td>' + a.oChuBang(p + 'ten', 'Cấu kiện', 80) + '</td><td>' + a.oChonBang(p + 'viTri', VTRI, 'Vị trí') + '</td>' + o('b', 'b', 55) + o('h', 'h', 50) + o('a0', 'a0', 45) + o('a0p', "a'0", 45) +
              '<td>' + a.oChuBang(p + 'keo', 'Thép kéo', 100) + '</td><td>' + a.oChuBang(p + 'nen', 'Thép nén', 90) + '</td>' + o('M', 'M', 60) +
              (dam ? o('Q', 'Q', 55) + '<td>' + a.oChuBang(p + 'dai', 'Đai', 75) + '</td>' : '') + o('Mtc', 'Mtc', 60) + o('Mdh', 'Mdh', 60) + '<td>' + xoa('dong', i, st.dong.length) + '</td></tr>';
          }).join('');
          var hn = st.nhip.map(function (p, i) {
            var q = P + 'nhip.' + i + '.';
            return '<tr><td>' + a.oChuBang(q + 'ten', 'Cấu kiện', 90) + '</td><td>' + a.oSoBang(q + 'L', 'L', 60) + (p.ghiL && p.L === p.Letabs ? '<div class="hint" style="margin:2px 0 0;font-size:11px" title="Nhịp tự lấy từ hình học ETABS">ETABS: ' + U().esc(p.ghiL) + '</div>' : '') + '</td><td>' + a.oSoBang(q + 'n', 'n', 60) + '</td><td>' + a.oSoBang(q + 'fEtabs', 'f ETABS', 70) + '</td><td>' + xoa('nhip', i, st.nhip.length) + '</td></tr>';
          }).join('');
          return U().the('Vật liệu và tham số TTGH2', '<div class="params">' + a.oChon(P + 'betong', Object.keys(V.beTong), 'Bê tông', '', '') + a.oChon(P + 'thep', Object.keys(V.cotThep), 'Cốt thép', '', '') +
              a.oNhapSo(P + 'kRb', 'Hệ số giảm Rb, Rbt (TTGH1)', 'k', '', 'bê tông chưa đủ tuổi; thường 1') + a.oNhapSo(P + 'kSer', 'Hệ số giảm Rb,ser, Rbt,ser (TTGH2)', 'k', '', 'TM MD3-1 sàn: 0,8') +
              a.oNhapSo(P + 'psi', 'Tỷ lệ hoạt tải dài hạn (tách Mtt, Mht)', 'ψ', '', '') + a.oChon(P + 'doAm', DO_AM, 'Độ ẩm môi trường (%)', '', '') +
              a.oNhapSo(P + 'acrcDai', 'Giới hạn nứt dài hạn', '[acrc]', 'mm', 'Bảng 17: 0,3') + a.oNhapSo(P + 'acrcNgan', 'Giới hạn nứt ngắn hạn', '[acrc]', 'mm', 'Bảng 17: 0,4') + '</div>' + V.nutBang17(P, 'acrcNgan', 'acrcDai') +
              '<p>' + a.oTick(P + 'psi176', 'Luôn tính ψs = 1 − 0,8·Mcrc/M (công thức 176) – như TM; bỏ chọn: lấy ψs = 1 trước, chỉ tính lại khi vượt giới hạn') + '</p>') +
            U().the(cfg.tieuDeBang, '<p class="hint">Đơn vị: b, h, a₀ (mm); M, Mtc, Mdh (kN·m' + (dam ? '' : '/m') + ') – dấu dương căng thớ dưới (gối âm); ' + (dam ? 'Q (kN); đai dạng <b>2d10a150</b>; ' : '') +
              'thép dạng <b>3d18+2d16</b> hoặc <b>d12a200</b> (theo 1 m). Thép kéo là thép phía chịu kéo tại tiết diện đó (gối: thép trên). M: tổ hợp tính toán (TTGH1); Mtc, Mdh: tổ hợp tiêu chuẩn toàn phần và dài hạn (TTGH2).</p>' +
              '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Cấu kiện</th><th>Vị trí</th><th>b</th><th>h</th><th>a₀</th><th>a′₀</th><th>Thép kéo</th><th>Thép nén</th><th>M</th>' + (dam ? '<th>Q</th><th>Đai</th>' : '') + '<th>Mtc</th><th>Mdh</th><th></th></tr></thead><tbody>' + hang +
              '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'dong">+ Thêm tiết diện</button></p>') +
            U().the('Độ võng nhịp', '<p class="hint">f = L²·[(1/r)<sub>gối trái</sub> + 10·(1/r)<sub>giữa nhịp</sub> + (1/r)<sub>gối phải</sub>]/96 (độ cong TCVN 5574:2018 8.2.3; thiếu tiết diện gối → coi như gối khớp). [f] = L/n; để trống n → Bảng M.1. f ETABS (tuỳ chọn) được so cùng, lấy giá trị lớn hơn.</p>' +
              '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Cấu kiện</th><th>L (m)</th><th>n</th><th>f ETABS (mm)</th><th></th></tr></thead><tbody>' + hn + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'nhip">+ Thêm nhịp</button></p>');
        },
        ketQua: function (a, ctx) {
          var kq = ctx.kq, f = U().so, e = U().esc, h = '', KL = U().nhanKl;
          if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.slice(0, 8).map(e).join('; ') + '.');
          var u = kq.ds.filter(function (x) { return x.uon || x.cat; });
          if (u.length) h += U().the('TTGH1 – cốt thép' + (dam ? ' và cắt' : ''), U().bang(['Tiết diện', 'M', 'As cần (mm²)', 'As (mm²)', 'μ (%)', 'Mu', 'M/Mu'].concat(dam ? ['Q', 'Qu', 'Q/Qu'] : []).concat(['KL']), u.map(function (x) {
            var row = [e(x.ten), x.uon ? f(x.in.M, 1) : '–', x.uon ? (num(x.AsCan) ? f(x.AsCan, 0) : 'αm > 0,5') : '–', f(x.As, 0), x.uon ? f(x.mu * 100, 2) + (x.mu > x.muMax ? ' > μmax' : '') : '–', x.uon ? f(x.uon.Mu, 1) : '–', x.uon ? f(x.uon.heSoSd, 3) : '–'];
            if (dam) row = row.concat(x.cat ? [f(x.in.Q, 1), f(x.cat.Qu, 1), f(x.cat.heSoSd, 3) + (x.cat.datNen ? '' : ' (Q > Qmax)') + (x.cat.datBuoc ? '' : ' (s > smax)')] : ['–', '–', '–']);
            return row.concat([KL((x.uon ? x.uon.dat : true) && (x.cat ? x.cat.dat : true))]);
          }), { lop: 'tbl-kq', canhTrai: [0] }));
          var n = kq.ds.filter(function (x) { return x.nut; });
          if (n.length) h += U().the('TTGH2 – nứt ([acrc] = ' + f(kq.o.acrcDai, 2) + ' / ' + f(kq.o.acrcNgan, 2) + ' mm)' + (kq.o.kSer !== 1 ? ', Rb,ser × ' + f(kq.o.kSer, 2) : ''), U().bang(['Tiết diện', 'Mtc', 'Mdh', 'Mcrc', 'ψs', 'acrc,dài (mm)', 'acrc,ngắn (mm)', '1/r (1/m)', 'KL'], n.map(function (x) {
            var t = x.nut;
            return [e(x.ten), f(x.in.Mtc, 1), f(x.Mdh, 1), f(t.Mcrc, 1), t.khongNut ? '–' : f(t.acrc1.psis, 2), t.khongNut ? 'không nứt' : f(t.aDai, 3), t.khongNut ? 'không nứt' : f(t.aNgan, 3), x.cong ? x.cong.r.toExponential(3) : '–', KL(t.dat)];
          }), { lop: 'tbl-kq', canhTrai: [0] }));
          if (kq.nhip.length) h += U().the('Độ võng', U().bang(['Cấu kiện', 'L (m)', '(1/r) T / N / P (1/m)', 'f tính (mm)', 'f ETABS (mm)', '[f] = L/n (mm)', 'f/[f]', 'KL'], kq.nhip.map(function (p) {
            return [e(p.ten), f(p.L, 2), [p.rT, p.rN, p.rP].map(function (v) { return v ? v.toExponential(2) : '0'; }).join(' / '), num(p.f) ? f(p.f, 2) : '–', num(p.fEtabs) ? f(p.fEtabs, 2) : '–', f(p.gh, 1) + ' (n = ' + f(p.n, 0) + ')', num(p.heSoSd) ? f(p.heSoSd, 3) : '–', p.dat === null ? 'chưa kiểm tra' : KL(p.dat)];
          }), { lop: 'tbl-kq', canhTrai: [0, 2] }));
          if (kq.thieuVong.length) h = U().canhBao('warn', 'Độ võng: ' + kq.thieuVong.map(e).join('; ') + '.') + h;
          return h;
        }
      },
      hanhDong: { 'nut-bang17': function (el, a) { HAM.calc.vatLieu.hdBang17(el, a); } },
      chuongWord: function (st, kq, o) { return HAM.xuat.wordKtCk(st, kq, o, this.chuong, cfg); },
      hinhPng: function () { return Promise.resolve({}); },
      excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetKtCk(wb, st, kq, cfg); }
    };
    HAM.bai[cfg.id] = bai;
  }

  var chung = { betong: 'B22.5', thep: 'CB400-V', kRb: 1, kSer: 1, psi: 0.3, doAm: 'Lớn hơn 75', acrcDai: 0.3, acrcNgan: 0.4, psi176: false };
  tao({ id: 'kt-dam', loai: 'dam', mc: 'Dầm', ngan: 'Dầm', sheet: 'KT dam', ten: 'Kiểm tra dầm: cốt thép, cắt, nứt và võng', chuong: 'KIỂM TRA DẦM: CỐT THÉP, LỰC CẮT, VẾT NỨT VÀ ĐỘ VÕNG',
    tieuDeBang: 'Tiết diện dầm (nội lực từ ETABS / SAP)',
    macDinh: function () {
      // Capping beam CB01 – TTTM Ven sông Tân Phong mục 6.1 (B22.5, CB400-V, 400×450, 4Ø16 trên + 4Ø16 dưới, lớp bảo vệ 25 mm)
      var td = function (vt, M, Mtc, Mdh, Q) { return { ten: 'CB01', viTri: vt, b: 400, h: 450, a0: 33, a0p: 33, keo: '4d16', nen: '4d16', M: M, Q: Q, dai: '2d8a150', Mtc: Mtc, Mdh: Mdh }; };
      return Object.assign({}, chung, { dong: [td('goiT', -82, -73.8, -59, ''), td('nhip', 41, 36.9, 29.5, '')], nhip: [{ ten: 'CB01', L: '', n: '', fEtabs: '' }] });
    } });
  tao({ id: 'kt-san', loai: 'san', mc: 'Sàn', ngan: 'Sàn', sheet: 'KT san', ten: 'Kiểm tra sàn: cốt thép, nứt và võng', chuong: 'KIỂM TRA SÀN: CỐT THÉP, VẾT NỨT VÀ ĐỘ VÕNG',
    tieuDeBang: 'Dải sàn b = 1 000 mm (nội lực từ ETABS / SAFE)',
    macDinh: function () {
      // Dải sàn ví dụ TM MD3-1 (B35, h = 180, a = 30; 11Ø10 + 6Ø10 kéo, 6Ø10 nén; Mtp = 46, Mdh = 22 kN·m/m; Rb,ser × 0,8; ψs theo (176)) → acrc 0,084 / 0,201 mm
      return Object.assign({}, chung, { betong: 'B35', thep: 'CB500-V', kSer: 0.8, psi176: true,
        // M tính toán để trống (TM không nêu cho ô sàn này); độ võng sàn tầng 1 theo TM: f = 18,3 mm, L = 10,5 m, [f] = L/250
        dong: [{ ten: 'Ô sàn 180 E2-G2', viTri: 'nhip', b: 1000, h: 180, a0: 30, a0p: 30, keo: '17d10', nen: '6d10', M: '', Mtc: 46, Mdh: 22 }],
        nhip: [{ ten: 'Sàn tầng 1', L: 10.5, n: 250, fEtabs: 18.3 }] });
    } });
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
