// Các bài kiểm tra riêng của biện pháp bottom-up (TTTM Ven sông Tân Phong; thuyết minh BPTC bottom-up):
//   'cu-larsen'      cừ larsen        · 'coc-vay'        cọc vây BTCT tròn (M–N)    · 'he-chong-thep'  shoring, wale, chống xiên, dầm thép
//   'lien-ket-chong' bu lông, ụ bê tông, chọc thủng    · 'dau-coc'        phá hoại đầu cọc cắm kingpost · 'nen-coppha' nền đất dưới coppha (TCVN 9362)
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; }, X = function () { return HAM.xuat; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var dd = function (r, ks) { return ks.every(function (k) { return num(r[k]); }); };

  // bảng nhập dòng: cols = [{ k, n (tiêu đề), w, chu (ô chữ), chon (danh sách) }]
  function bangNhap(a, P, ds, rows, cols, nutThem) {
    var hang = rows.map(function (r, i) {
      var p = P + ds + '.' + i + '.';
      return '<tr>' + cols.map(function (c) {
        return '<td>' + (c.chon ? a.oChonBang(p + c.k, c.chon, c.n) : c.chu ? a.oChuBang(p + c.k, c.n, c.w || 90) : a.oSoBang(p + c.k, c.n, c.w || 60)) + '</td>';
      }).join('') + '<td>' + (rows.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + ds + '" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
    }).join('');
    return '<div class="table-wrap"><table class="tbl compact"><thead><tr>' + cols.map(function (c) { return '<th>' + c.n + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' + hang +
      '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + ds + '">' + (nutThem || '+ Thêm dòng') + '</button></p>';
  }
  var loiHtml = function (kq) { return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.slice(0, 8).map(U().esc).join('; ') + '.'); };
  var maxBy = function (a, f) { return a.length ? a.reduce(function (p, q) { return f(q) > f(p) ? q : p; }) : null; };
  function dangKy(def) {
    def.trangThai = def.trangThai || function (st, kq) { return kq.loi.length ? null : kq.dat; };
    def.hanhDong = def.hanhDong || {}; def.hinhPng = def.hinhPng || function () { return Promise.resolve({}); };
    def.chuongWord = function (st, kq, o) { return X()['word_' + def.id](st, kq, o, this.chuong); };
    def.excel = function (wb, EJ, st, kq) { return X()['sheet_' + def.id](wb, st, kq); };
    HAM.bai[def.id] = def;
  }

  // ================= CỪ LARSEN =================
  dangKy({ id: 'cu-larsen', ten: 'Cừ larsen: ứng suất pháp, tiếp, tương đương', chuong: 'KIỂM TRA KHẢ NĂNG CHỊU LỰC CỪ LARSEN',
    macDinh: function () {
      return { fy: 210, gM: 1.05, gc: 1, theoFy: false, dong: [{ ten: 'MC 1-1 cừ trái (NS-SP-IIIw)', M: 247.33, V: 105.87, W: 1800, A: 173.2 }, { ten: 'MC 1-1 cừ phải (NS-SP-IIIw)', M: 182.22, V: 86.78, W: 1800, A: 173.2 }] };
    },
    tinh: function (st) {
      var loi = [], B = C().bottomUp;
      if (!dd(st, ['fy', 'gM', 'gc'])) loi.push('nhập fy, γM, γc');
      var ds = (st.dong || []).filter(function (r) { return num(r.M); });
      ds.forEach(function (r) { if (!(num(r.W) && r.W > 0 && num(r.A) && r.A > 0)) loi.push((r.ten || 'dòng') + ': nhập W, A'); });
      if (!ds.length) loi.push('nhập ít nhất một dòng M, V');
      if (loi.length) return { loi: loi };
      var dong = ds.map(function (r) { var x = B.cuLarsen({ M: r.M, V: num(r.V) ? r.V : 0, W: r.W, A: r.A }, st); x.in = r; return x; });
      var hs = dong.map(function (x) { return B.cuLarsen({ M: x.in.M, V: num(x.in.V) ? x.in.V : 0, W: x.in.W, A: x.in.A }, Object.assign({}, st, { theoFy: true })); });
      return { loi: [], dong: dong, hoSo: hs, mx: maxBy(dong, function (x) { return x.heSoSd; }), dat: dong.every(function (x) { return x.dat; }) };
    },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Cừ larsen', ma: 'σ, τ', ten: 'Cừ larsen – hệ số sử dụng lớn nhất (' + kq.mx.in.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P;
        return U().the('Vật liệu cừ', '<div class="params">' + a.oNhapSo(P + 'fy', 'Cường độ tiêu chuẩn', 'fy', 'MPa', 'CCT34: 210; SY295: 295') + a.oNhapSo(P + 'gM', 'Hệ số độ tin cậy vật liệu', 'γM', '', '1,05') + a.oNhapSo(P + 'gc', 'Hệ số điều kiện làm việc', 'γc', '', '') + '</div>' +
            '<p>' + a.oTick(P + 'theoFy', 'Lấy f = fy như hồ sơ Tân Phong (không chia γM) – bỏ chọn: f = fy/γM theo TCVN 5575') + '</p>') +
          U().the('Nội lực từ PLAXIS (trên 1 m tường) và đặc trưng cừ', bangNhap(a, P, 'dong', ctx.st.dong, [{ k: 'ten', n: 'Mặt cắt / cừ', chu: true, w: 200 }, { k: 'M', n: 'M (kN·m/m)' }, { k: 'V', n: 'V (kN/m)' }, { k: 'W', n: 'W (cm³/m)' }, { k: 'A', n: 'A (cm²/m)' }]) +
            '<p class="hint">σ = M/W ≤ f·γc; τ = V/A ≤ fv·γc (fv = 0,58f); σtđ = √(σ² + 3τ²) ≤ 1,15·f·γc.</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc; if (kq.loi.length) return loiHtml(kq);
        return U().the('Kết quả (f = ' + f(kq.dong[0].f, 1) + ' MPa)', U().bang(['Mặt cắt', 'σ (MPa)', 'f·γc', 'τ (MPa)', 'fv·γc', 'σtđ (MPa)', '1,15f·γc', 'Hệ số', 'KL'], kq.dong.map(function (x) {
          return [e(x.in.ten), f(x.s, 1), f(x.g1, 1), f(x.t, 1), f(x.g2, 1), f(x.std, 1), f(x.g3, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0] }));
      }
    } });

  // ================= CỌC VÂY TRÒN =================
  var VT_LOP = [{ v: 'tren', t: 'Trên (Top)' }, { v: 'giua', t: 'Giữa (Mid)' }, { v: 'duoi', t: 'Dưới (Bot)' }];
  function lopCoc(st) {
    var R = st.D / 2 - st.a;
    return (st.lop || []).filter(function (l) { return num(l.n) && l.n > 0 && num(l.d) && l.d > 0; }).map(function (l) { return { n: l.n, d: l.d, y: num(l.y) ? l.y : l.vt === 'tren' ? R : l.vt === 'duoi' ? -R : 0, vt: l.vt }; });
  }
  dangKy({ id: 'coc-vay', ten: 'Cọc vây BTCT tròn: biểu đồ tương tác M–N', chuong: 'KIỂM TRA CỌC VÂY BÊ TÔNG CỐT THÉP',
    macDinh: function () {
      return { betong: 'B22.5', thep: 'CB400-V', kRb: 0.595, Rs: 365, D: 350, a: 50,
        lop: [{ vt: 'tren', n: 2, d: 16, y: '' }, { vt: 'giua', n: 2, d: 16, y: '' }, { vt: 'duoi', n: 4, d: 22, y: '' }],
        dong: [{ ten: 'MC 1-1 – M lớn nhất', M: 163.99, N: 34.61, s: 0.6 }, { ten: 'MC 1-1 – M ngược chiều', M: -55.62, N: 34.61, s: 0.6 }] };
    },
    tinh: function (st) {
      var loi = [], V = C().vatLieu;
      if (!dd(st, ['D', 'a', 'kRb', 'Rs']) || st.D <= 2 * st.a) loi.push('nhập D, a (D > 2a), hệ số γb và Rs');
      var lop = lopCoc(st); if (!lop.length) loi.push('nhập cốt thép');
      var ds = (st.dong || []).filter(function (r) { return num(r.M) && num(r.N); }); if (!ds.length) loi.push('nhập M, N');
      if (loi.length) return { loi: loi };
      var bt = V.layBeTong(st.betong), Es = V.layCotThep(st.thep).Es, o = { D: st.D, Rb: bt.Rb * st.kRb, Rs: st.Rs, Rsc: st.Rs, Es: Es, lop: lop };
      var r = C().bottomUp.cocTron(o, ds); r.loi = []; r.o = o;
      r.mx = maxBy(r.dong, function (x) { return x.heSoSd; }); r.dat = r.dong.every(function (x) { return x.dat; });
      return r;
    },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Cọc vây', ma: 'M–N', ten: 'Cọc vây D' + st.D + ' – M/Mu(N) lớn nhất (' + kq.mx.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, V = C().vatLieu;
        return U().the('Tiết diện và vật liệu', '<div class="params">' + a.oNhapSo(P + 'D', 'Đường kính cọc', 'D', 'mm') + a.oNhapSo(P + 'a', 'Khoảng cách tâm thép tới mép', 'a', 'mm') +
            a.oChon(P + 'betong', Object.keys(V.beTong), 'Bê tông', '', '') + a.oNhapSo(P + 'kRb', 'Hệ số điều kiện làm việc bê tông', 'γb', '', 'cọc khoan nhồi đổ trong dung dịch: 0,85 × 0,7 = 0,595') +
            a.oChon(P + 'thep', Object.keys(V.cotThep), 'Cốt thép', '', '') + a.oNhapSo(P + 'Rs', 'Rs = Rsc', 'Rs', 'MPa', 'hồ sơ Tân Phong: 365') + '</div>') +
          U().the('Cốt thép dọc theo hàng (y tính từ tâm, dương về phía thớ trên; để trống → tự lấy ±(D/2 − a) hoặc 0)', bangNhap(a, P, 'lop', ctx.st.lop, [{ k: 'vt', n: 'Hàng', chon: VT_LOP }, { k: 'n', n: 'Số thanh', w: 50 }, { k: 'd', n: 'Ø (mm)', w: 50 }, { k: 'y', n: 'y (mm)', w: 60 }], '+ Thêm hàng')) +
          U().the('Nội lực PLAXIS (trên 1 m tường) × bước cọc s', bangNhap(a, P, 'dong', ctx.st.dong, [{ k: 'ten', n: 'Trường hợp', chu: true, w: 200 }, { k: 'M', n: 'M (kN·m/m)' }, { k: 'N', n: 'N nén (kN/m)' }, { k: 's', n: 's (m)', w: 50 }]) +
            '<p class="hint">M dương: kéo thớ dưới (hàng Bot). Biểu đồ tương tác: tương thích biến dạng, εb2 = 0,0035, khối ứng suất Rb cao 0,8x, σs = Es·εs ≤ Rs.</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc; if (kq.loi.length) return loiHtml(kq);
        return U().the('Kết quả (Rb = ' + f(kq.o.Rb, 3) + ' MPa, As = ' + f(kq.As, 0) + ' mm², N0 = ' + f(kq.N0, 0) + ' kN)', U().bang(['Trường hợp', 'M cọc (kN·m)', 'N cọc (kN)', 'Mu(N) (kN·m)', 'x (mm)', 'M/Mu', 'KL'], kq.dong.map(function (x) {
          return [e(x.ten), f(x.M, 2), f(x.N, 2), f(x.Mu, 2), f(x.c, 0), f(x.heSoSd, 3), U().nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0] }) + X().svgTuongTac(kq));
      }
    } });

  // ================= HỆ CHỐNG THÉP =================
  var LOAI_TH = ['Shoring', 'Wale', 'Chống xiên', 'Giằng góc', 'Dầm sàn thao tác', 'Khác'];
  // Lệch tâm thi công e0 (% chiều dài thanh L, nhập theo từng thanh): ΔM = |N|·e0·L cộng vào M khoẻ HOẶC M yếu (hai trường hợp, lấy trường hợp bất lợi)
  function tinhThanh(r, st) {
    var Pn = num(r.P) ? r.P : 0, e0 = num(r.e0) && r.e0 > 0 ? r.e0 : 0, dM = Pn > 0 && e0 > 0 ? Pn * e0 / 100 * r.L : 0;
    if (!dM) return tinhThanh1(r, st, num(r.M2) ? r.M2 : 0, num(r.M3) ? r.M3 : 0, null, 0);
    var a = tinhThanh1(r, st, num(r.M2) ? r.M2 : 0, Math.abs(num(r.M3) ? r.M3 : 0) + dM, 'M3', dM);
    var b = tinhThanh1(r, st, Math.abs(num(r.M2) ? r.M2 : 0) + dM, num(r.M3) ? r.M3 : 0, 'M2', dM);
    return b.heSoSd > a.heSoSd ? b : a;
  }
  function tinhThanh1(r, st, M2, M3, lechTam, dM) {
    var s = KP.calc.tietDien.tinh({ ten: 'H' + r.H, kieu: 'H', H: r.H, B: r.B, tw: r.tw, tf: r.tf }), f = (num(r.fy) && r.fy > 0 ? r.fy : st.fy) / st.gM;
    var Lx = r.L * (num(r.muX) ? r.muX : 1), Ly = r.L * (num(r.muY) ? r.muY : 1);
    var k = KP.calc.kiemTra({ P: num(r.P) ? r.P : 0, M2: M2, M3: M3, V2: r.V2, V3: r.V3, Lx: Lx, Ly: Ly }, s, { E: st.E, f: f, gammaC: st.gc, n: 1 }, { cheDo: 'tcvn' });
    // M trục yếu = 0: các tỷ số dùng φe,y / φe,xy (lệch tâm ngoài mặt phẳng) không áp dụng → bỏ giá trị không xác định
    if (!isFinite(k.ktOd)) {
      k.ktOd = Math.max.apply(null, k.kt.filter(function (x) { return isFinite(x); }));
      k.alphaLam = Math.max(0.5, Math.min(1, k.ktOd)); k.lamGH = 180 - 60 * k.alphaLam; k.ktDoManh = k.lamMax / k.lamGH;
    }
    var cb = C().bottomUp.cucBo(r, Math.min(k.lqx, k.lqy), st.E, f), nen = num(r.P) && r.P > 0;
    // TCVN 5575 (SP 16.13330 9.1.1): cấu kiện đặc nén lệch tâm, me ≤ 20, không giảm yếu → không bắt buộc kiểm tra bền
    var me = nen ? Math.max(isFinite(k.etaX * k.mx) ? k.etaX * k.mx : 0, isFinite(k.etaY * k.my) ? k.etaY * k.my : 0) : Infinity;
    var benBatBuoc = !nen || me > 20 || !!st.luonBen;
    var hs = [benBatBuoc ? k.ktBen : 0, k.ktOd, k.ktCat || 0, k.ktDoManh].concat(nen ? [cb.heSoSd] : []);
    return { in: r, s: s, f: f, Lx: Lx, Ly: Ly, k: k, me: me, benBatBuoc: benBatBuoc, cb: nen ? cb : null, M2: M2, M3: M3, lechTam: lechTam, dM: dM,
      heSoSd: Math.max.apply(null, hs), dat: Math.max.apply(null, hs) <= 1 + 1e-9 };
  }
  dangKy({ id: 'he-chong-thep', ten: 'Hệ chống thép: shoring, wale, chống xiên, dầm thép', chuong: 'KIỂM TRA HỆ CHỐNG THÉP (SHORING, WALE, CHỐNG XIÊN)',
    macDinh: function () {
      return { fy: 210, gM: 1.05, E: 210000, gc: 0.95,
        dong: [{ ten: 'SR1-A shoring', loai: 'Shoring', H: 350, B: 350, tw: 12, tf: 19, L: 8, muX: 0.7, muY: 0.7, P: 890, M2: 15, M3: 15 },
          { ten: 'SR1-A wale', loai: 'Wale', H: 350, B: 350, tw: 12, tf: 19, L: 3.5, muX: 0.7, muY: 0.7, P: 601, M2: 10, M3: 241 }] };
    },
    tinh: function (st) {
      var loi = [];
      if (!dd(st, ['fy', 'gM', 'E', 'gc'])) loi.push('nhập fy, γM, E, γc');
      if (!globalThis.KP || !KP.calc || !KP.calc.kiemTra) loi.push('chưa nạp lõi tính kingpost (TCVN 5575:2024)');
      var ds = (st.dong || []).filter(function (r) { return num(r.P) || num(r.M3) || num(r.M2); });
      ds.forEach(function (r) { if (!dd(r, ['H', 'B', 'tw', 'tf', 'L']) || r.L <= 0) loi.push((r.ten || 'thanh') + ': nhập tiết diện và chiều dài'); });
      if (!ds.length) loi.push('nhập ít nhất một thanh');
      if (loi.length) return { loi: loi };
      var dong = ds.map(function (r) { return tinhThanh(r, st); });
      return { loi: [], dong: dong, mx: maxBy(dong, function (x) { return x.heSoSd; }), dat: dong.every(function (x) { return x.dat; }) };
    },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Hệ chống', ma: 'Bền, ổn định', ten: 'Hệ chống thép – hệ số sử dụng lớn nhất (' + kq.mx.in.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P;
        return U().the('Vật liệu', '<div class="params">' + a.oNhapSo(P + 'fy', 'Cường độ tiêu chuẩn', 'fy', 'MPa', 'CCT34: 210; SS400 t ≤ 16: 245') + a.oNhapSo(P + 'gM', 'Hệ số vật liệu', 'γM', '', '1,05') +
            a.oNhapSo(P + 'E', 'Mô đun đàn hồi', 'E', 'MPa') + a.oNhapSo(P + 'gc', 'Hệ số điều kiện làm việc', 'γc', '', '0,95') + '</div>' +
            '<p>' + a.oTick(P + 'luonBen', 'Luôn kiểm tra bền (bỏ chọn: theo TCVN 5575 – cấu kiện đặc nén lệch tâm me ≤ 20, không giảm yếu thì không bắt buộc kiểm tra bền)') + '</p>') +
          U().the('Thanh thép hình H (nội lực từ PLAXIS / SAP / ETABS)', bangNhap(a, P, 'dong', ctx.st.dong, [{ k: 'ten', n: 'Thanh', chu: true, w: 120 }, { k: 'loai', n: 'Loại', chon: LOAI_TH },
            { k: 'H', n: 'H', w: 45 }, { k: 'B', n: 'B', w: 45 }, { k: 'tw', n: 'tw', w: 40 }, { k: 'tf', n: 'tf', w: 40 }, { k: 'L', n: 'L (m)', w: 45 }, { k: 'muX', n: 'μ trục khoẻ', w: 45 }, { k: 'muY', n: 'μ trục yếu', w: 45 },
            { k: 'P', n: 'N nén (kN)', w: 60 }, { k: 'M3', n: 'M trục khoẻ', w: 60 }, { k: 'M2', n: 'M trục yếu', w: 60 }, { k: 'V2', n: 'V bụng', w: 50 }, { k: 'e0', n: 'e0 thi công (%L)', w: 50 }, { k: 'fy', n: 'fy riêng', w: 50 }]) +
            '<p class="hint">Kiểm tra theo lõi kingpost (TCVN 5575:2024): bền nén + uốn hai phương, ổn định trong / ngoài mặt phẳng, nén lệch tâm xiên (φe), độ mảnh giới hạn, cắt; thêm ổn định cục bộ bản bụng [hw/tw] = (1,3 + 0,15λ̄²)√(E/f) và bản cánh [b0/tf] = (0,36 + 0,1λ̄)√(E/f) (λ̄ nhỏ hơn của hai phương, như hồ sơ). Dầm sàn thao tác: N = 0, nhập M trục khoẻ. fy riêng: để trống → lấy fy chung. e0 thi công (%L): lệch tâm do thi công (vd cột chống 1 %L) → ΔM = N·e0·L cộng vào M trục khoẻ hoặc trục yếu, phần mềm lấy trường hợp bất lợi.</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc; if (kq.loi.length) return loiHtml(kq);
        return U().the('Kết quả', U().bang(['Thanh', 'f (MPa)', 'λx / λy', 'φx / φy', 'φe,x / φe,y', 'Bền', 'Ổn định', 'Độ mảnh', 'Cục bộ bụng / cánh', 'Max', 'KL'], kq.dong.map(function (x) {
          var k = x.k;
          return [e(x.in.ten), f(x.f, 1), f(k.lx, 1) + ' / ' + f(k.ly, 1), f(k.phiX, 3) + ' / ' + f(k.phiY, 3), f(k.phiEx, 3) + ' / ' + f(k.phiEy, 3), f(k.ktBen, 3) + (x.benBatBuoc ? '' : ' (me = ' + f(x.me, 1) + ' ≤ 20, không bắt buộc)'), f(k.ktOd, 3) + (x.lechTam ? ' (ΔM = ' + f(x.dM, 1) + ' vào ' + (x.lechTam === 'M3' ? 'M khoẻ' : 'M yếu') + ')' : ''), f(k.ktDoManh, 3),
            x.cb ? f(x.cb.rBung, 1) + '≤' + f(x.cb.gBung, 1) + ' / ' + f(x.cb.rCanh, 2) + '≤' + f(x.cb.gCanh, 2) : '–', f(x.heSoSd, 3), U().nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0] }));
      }
    } });

  // ================= LIÊN KẾT HỆ CHỐNG =================
  dangKy({ id: 'lien-ket-chong', ten: 'Liên kết hệ chống: bu lông, ụ bê tông, chọc thủng', chuong: 'KIỂM TRA LIÊN KẾT HỆ CHỐNG',
    macDinh: function () {
      return { bl: { d: 22, fvb: 320, fcb: 395, gb: 0.9, tmin: 12, nv: 1, gc: 0.95 },
        bu: [{ ten: 'SR1-A Zone 1', N: 830, alpha: 45, n: 8 }, { ten: 'SR1-A Zone 2a', N: 400, alpha: 45, n: 6 }, { ten: 'SR1-A Zone 2b', N: 370, alpha: 90, n: 4 }],
        u: [{ ten: 'Ụ bê tông capping beam (D20 CB400-V)', N: 700, alpha: 45, d: 20, fy: 365, gM: 1.1, n: 7 }],
        ct: [{ ten: '', F: '', a: '', b: '', h: '', a0: '', Rbt: '' }] };
    },
    tinh: function (st) {
      var B = C().bottomUp, loi = [], bl = st.bl || {};
      var bu = (st.bu || []).filter(function (r) { return num(r.N); }), u = (st.u || []).filter(function (r) { return num(r.N); }), ct = (st.ct || []).filter(function (r) { return num(r.F); });
      if (bu.length && !dd(bl, ['d', 'fvb', 'fcb', 'gb', 'tmin', 'gc'])) loi.push('nhập thông số bu lông');
      u.forEach(function (r) { if (!dd(r, ['alpha', 'd']) || !(dd(r, ['fy', 'gM']) || (num(r.Rsw) && r.Rsw > 0))) loi.push((r.ten || 'ụ') + ': nhập α, d và fy, γM (hoặc Rsw)'); });
      bu.forEach(function (r) { if (!(num(r.n) && r.n > 0) || !num(r.alpha)) loi.push((r.ten || 'bu lông') + ': nhập α và số bu lông bố trí n'); });
      ct.forEach(function (r) { if (!dd(r, ['a', 'b', 'h', 'a0', 'Rbt'])) loi.push((r.ten || 'chọc thủng') + ': nhập a, b, h, a0, Rbt'); });
      if (!bu.length && !u.length && !ct.length) loi.push('nhập ít nhất một liên kết');
      if (loi.length) return { loi: loi };
      var A = bu.map(function (r) { var x = B.buLong(bl, Object.assign({}, r, { alpha: num(r.alpha) ? r.alpha : 0 })); x.in = r; return x; });
      var Bu = u.map(function (r) { var x = B.uBeTong(r); x.in = r; return x; });
      var Ct = ct.map(function (r) { var x = B.chocThung(r); x.in = r; return x; });
      var all = A.concat(Bu, Ct);
      return { loi: [], bu: A, u: Bu, ct: Ct, mx: maxBy(all, function (x) { return x.heSoSd; }), dat: all.every(function (x) { return x.dat; }) };
    },
    tomTat: function (st, kq) {
      if (kq.loi.length) return [];
      var r = [], m;
      if (kq.bu.length) { m = maxBy(kq.bu, function (x) { return x.heSoSd; }); r.push({ gh: true, mc: 'Liên kết', ma: 'Bu lông', ten: 'Bu lông shoring – wale: n cần / n bố trí (' + m.in.ten + ')', fs: m.heSoSd, fsYc: 1, dat: kq.bu.every(function (x) { return x.dat; }) }); }
      if (kq.u.length) { m = maxBy(kq.u, function (x) { return x.heSoSd; }); r.push({ gh: true, mc: 'Liên kết', ma: 'Ụ BT', ten: 'Thép chống trượt ụ bê tông: n cần / n bố trí (' + m.in.ten + ')', fs: m.heSoSd, fsYc: 1, dat: kq.u.every(function (x) { return x.dat; }) }); }
      if (kq.ct.length) { m = maxBy(kq.ct, function (x) { return x.heSoSd; }); r.push({ gh: true, mc: 'Liên kết', ma: 'Chọc thủng', ten: 'Chọc thủng do thanh chống: F/Fb (' + m.in.ten + ')', fs: m.heSoSd, fsYc: 1, dat: kq.ct.every(function (x) { return x.dat; }) }); }
      return r;
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P;
        return U().the('A. Bu lông liên kết shoring – wale: n ≥ N·cosα / ([N]min·γc)', '<div class="params">' + a.oNhapSo(P + 'bl.d', 'Đường kính bu lông', 'd', 'mm') + a.oNhapSo(P + 'bl.fvb', 'Cường độ chịu cắt', 'fvb', 'MPa', 'cấp 8.8: 320') +
            a.oNhapSo(P + 'bl.fcb', 'Cường độ ép mặt', 'fcb', 'MPa', 'thép fu = 340, bu lông thô: 395') + a.oNhapSo(P + 'bl.gb', 'Hệ số γb', 'γb', '', '0,9') + a.oNhapSo(P + 'bl.tmin', 'Tổng chiều dày nhỏ nhất trượt về một phía', 'Σt', 'mm') +
            a.oNhapSo(P + 'bl.nv', 'Số mặt cắt', 'nv', '') + a.oNhapSo(P + 'bl.gc', 'Hệ số điều kiện làm việc', 'γc', '') + '</div>' +
            bangNhap(a, P, 'bu', ctx.st.bu, [{ k: 'ten', n: 'Vị trí', chu: true, w: 160 }, { k: 'N', n: 'N (kN)' }, { k: 'alpha', n: 'α (độ)', w: 50 }, { k: 'n', n: 'n bố trí', w: 50 },
            { k: 'd', n: 'd riêng', w: 45 }, { k: 'fvb', n: 'fvb riêng', w: 50 }, { k: 'tmin', n: 'Σt riêng', w: 45 }, { k: 'gc', n: 'γc riêng', w: 45 }]) +
            '<p class="hint">Cột "riêng": để trống → lấy thông số chung ở trên (dùng khi một nhóm liên kết dùng bu lông khác, ví dụ chống xiên M20 6.6).</p>') +
          U().the('B. Thép chống trượt ụ bê tông: n ≥ N·cosα / Q1, Q1 = π·d²/4 · 0,58·fy/γM (hoặc · Rsw)', bangNhap(a, P, 'u', ctx.st.u, [{ k: 'ten', n: 'Ụ bê tông', chu: true, w: 200 }, { k: 'N', n: 'N (kN)' }, { k: 'alpha', n: 'α (độ)', w: 50 },
            { k: 'd', n: 'd (mm)', w: 50 }, { k: 'fy', n: 'fy (MPa)', w: 55 }, { k: 'gM', n: 'γM', w: 45 }, { k: 'n', n: 'n mặt cắt', w: 55 }, { k: 'Rsw', n: 'Rsw (MPa)', w: 55 }]) +
            '<p class="hint">Nhập Rsw → Q 1 thanh = As·Rsw (cách tính của hồ sơ semi top-down); để trống → Q = As·0,58fy/γM.</p>') +
          U().the('C. Chọc thủng (vách, sàn, mũ nấm): F ≤ Fb + Fsw, Fb = α·Rbt·um·h0 (TCVN 5574:2018 8.1.6)', bangNhap(a, P, 'ct', ctx.st.ct, [{ k: 'ten', n: 'Vị trí', chu: true, w: 180 }, { k: 'F', n: 'F (kN)' },
            { k: 'a', n: 'a (mm)', w: 50 }, { k: 'b', n: 'b (mm)', w: 50 }, { k: 'h', n: 'h (mm)', w: 50 }, { k: 'a0', n: 'a0 (mm)', w: 50 }, { k: 'Rbt', n: 'Rbt (MPa)', w: 55 },
            { k: 'um', n: 'um nhập (mm)', w: 55 }, { k: 'nsw', n: 'n cốt ngang', w: 50 }, { k: 'dsw', n: 'Øsw', w: 40 }, { k: 'Rsw', n: 'Rsw', w: 45 }]) +
            '<p class="hint">a × b: kích thước vùng truyền lực (bản đế / đầu thanh); um = trung bình chu vi đáy trên 2(a + b) và đáy dưới 2(a + b + 4h0). Bê tông chưa đủ tuổi: nhập Rbt đã giảm (ví dụ 1,2 × 0,595). um nhập: khi chu vi bị giới hạn (mũ nấm hẹp, mép sàn). Cốt thép ngang (TCVN 5574:2018 8.1.6.3): Fsw = 0,8·n·Rsw·Asw (n thanh trong vùng h0/2 hai bên chu vi), Fsw < 0,25Fb → bỏ qua, Fsw lấy ≤ Fb → Fu ≤ 2Fb.</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc, h = ''; if (kq.loi.length) return loiHtml(kq);
        if (kq.bu.length) h += U().the('Bu lông', U().bang(['Vị trí', 'd', '[N]vb', '[N]cb', '[N]min', 'γc', 'N (kN)', 'α', 'N·cosα', 'n cần', 'n bố trí', 'KL'], kq.bu.map(function (x) {
          return [e(x.in.ten), f(x.bl.d, 0), f(x.Nvb, 2), f(x.Ncb, 2), f(x.Nmin, 2), f(x.bl.gc, 2), f(x.in.N, 1), f(x.in.alpha, 0), f(x.T, 1), f(x.nCan, 1), f(x.in.n, 0), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0] }));
        if (kq.u.length) h += U().the('Ụ bê tông', U().bang(['Ụ', 'N·cosα (kN)', 'Q 1 thanh (kN)', 'n cần', 'n bố trí', 'KL'], kq.u.map(function (x) {
          return [e(x.in.ten), f(x.T, 1), f(x.Q1, 2), f(x.nCan, 2), f(x.in.n, 0), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0] }));
        if (kq.ct.length) h += U().the('Chọc thủng', U().bang(['Vị trí', 'h0 (mm)', 'um (mm)', 'Fb (kN)', 'Fsw (kN)', 'Fu (kN)', 'F (kN)', 'F/Fu', 'KL'], kq.ct.map(function (x) {
          return [e(x.in.ten), f(x.h0, 0), f(x.um, 0) + (x.um !== x.umTinh ? ' (tính ' + f(x.umTinh, 0) + ')' : ''), f(x.Fb, 2), x.Fsw0 ? f(x.Fsw0, 2) + (x.gioiHanSw ? ' → ' + f(x.Fsw, 2) + ' (≤ Fb)' : x.boSw ? ' → 0 (< 0,25Fb)' : '') : '–', f(x.Fu, 2), f(x.in.F, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0] }));
        return h;
      }
    } });

  // ================= BẢN SAO CHO SEMI TOP-DOWN (số liệu mẫu riêng, trạng thái riêng) =================
  // Thuyết minh BPTC semi top-down (tường barrette W800): shoring gia cường sàn, chống xiên, bu lông, chọc thủng vách / sàn.
  function banSao(gocId, id, ten, chuong, sheet, macDinh) {
    var g = HAM.bai[gocId], d = Object.assign({}, g, { id: id, ten: ten, chuong: chuong, macDinh: macDinh });
    d.chuongWord = function (st, kq, o) { return X()['word_' + gocId](st, kq, o, this.chuong); };
    d.excel = function (wb, EJ, st, kq) { return X()['sheet_' + gocId](wb, st, kq, sheet); };
    HAM.bai[id] = d;
  }
  banSao('he-chong-thep', 'he-chong-semi', 'Hệ shoring gia cường sàn và chống xiên', 'KIỂM TRA HỆ SHORING GIA CƯỜNG SÀN VÀ CHỐNG XIÊN', 'Shoring semi', function () {
    return { fy: 210, gM: 1.05, E: 210000, gc: 0.95,
      dong: [{ ten: 'Shoring H400 nguy hiểm nhất (mục 3.2.2)', loai: 'Shoring', H: 400, B: 400, tw: 13, tf: 21, L: 9.5, muX: 1, muY: 1, P: 2033, M2: 7, M3: 14 },
        { ten: 'Chống xiên H200 (mục 4.3)', loai: 'Chống xiên', H: 200, B: 200, tw: 8, tf: 12, L: 5, muX: 0.7, muY: 0.7, P: 237.45, M2: 20, M3: 20 },
        { ten: 'Shoring gia cường sàn H1 – H400 (mục 6.6)', loai: 'Shoring', H: 400, B: 400, tw: 13, tf: 21, L: 10, muX: 0.7, muY: 0.7, P: 2283, M2: 0, M3: 25 },
        { ten: 'Shoring gia cường sàn H2 – H400 (mục 7.6)', loai: 'Shoring', H: 400, B: 400, tw: 13, tf: 21, L: 10, muX: 0.7, muY: 0.7, P: 1675, M2: 0, M3: 25 },
        { ten: 'Cột chống sàn thao tác H350 Q345 (mục 15.2)', loai: 'Khác', H: 350, B: 350, tw: 12, tf: 19, L: 5.7, muX: 0.7, muY: 0.7, P: 598.6, M2: 100, M3: 100, fy: 325, e0: 1 }] };
  });
  banSao('lien-ket-chong', 'lien-ket-semi', 'Liên kết shoring, chống xiên; chọc thủng vách, sàn, mũ nấm', 'KIỂM TRA LIÊN KẾT HỆ SHORING, CHỐNG XIÊN VÀ CHỌC THỦNG MŨ NẤM', 'Lien ket semi', function () {
    return { bl: { d: 22, fvb: 320, fcb: 395, gb: 0.9, tmin: 21, nv: 1, gc: 1 },
      bu: [{ ten: 'KV1 (mục 3.3)', N: 1415, alpha: 45, n: 10 }, { ten: 'KV2', N: 2090, alpha: 45, n: 14 }, { ten: 'KV3', N: 2304, alpha: 45, n: 16 }, { ten: 'KV4', N: 1387, alpha: 45, n: 10 },
        { ten: 'KV5 (α = 72°)', N: 1400, alpha: 72, n: 4 }, { ten: 'KV5', N: 1036, alpha: 45, n: 8 }, { ten: 'KV5', N: 1284, alpha: 45, n: 10 }, { ten: 'KV6', N: 676, alpha: 45, n: 6 },
        { ten: 'Shoring sàn T1 (mục 5.7)', N: 154, alpha: 45, n: 4 }, { ten: 'Shoring sàn H1 (mục 6.7)', N: 1634, alpha: 45, n: 12, tmin: 19 }, { ten: 'Shoring sàn H2 (mục 7.7)', N: 1419, alpha: 45, n: 14 },
        { ten: 'Chống xiên vào vách – M20 6.6 (mục 4.4)', N: 237.446, alpha: 45, n: 8, d: 20, fvb: 230, tmin: 12, gc: 0.95 }],
      u: [{ ten: 'Ụ chống xiên vào sàn – 6 nhánh d22 CB500-V (mục 4.5)', N: 237.45, alpha: 45, d: 22, fy: '', gM: '', n: 6, Rsw: 300 }],
      ct: [{ ten: 'Chống xiên vào vách W800 (mục 4.6)', F: 167.9, a: 350, b: 250, h: 800, a0: 75, Rbt: 0.714 },
        { ten: 'Chống xiên vào sàn 200 (mục 4.7)', F: 167.9, a: 600, b: 450, h: 200, a0: 25, Rbt: 1.02 },
        { ten: 'Kingpost lên mũ nấm 600 (mục 14.1)', F: 1192.5, a: 100, b: 400, h: 600, a0: 35, Rbt: 1.08, um: 1600, nsw: 20, dsw: 14, Rsw: 210 },
        { ten: 'Mũ nấm lên sàn thường 200 (mục 14.2)', F: 1192.5, a: 800, b: 300, h: 200, a0: 35, Rbt: 1.08, um: 2650, nsw: 36, dsw: 14, Rsw: 210 }] };
  });

  // ================= DẦM SÀN THAO TÁC =================
  var SO_DO = [{ v: 'don-gian', t: 'Đơn giản (qL²/8; 5qL⁴/384EI)' }, { v: 'lien-tuc', t: 'Liên tục (qL²/10; qL⁴/145EI)' }];
  dangKy({ id: 'san-thao-tac', ten: 'Sàn thao tác: thép tấm, sườn phụ, sườn chính', chuong: 'KIỂM TRA SÀN THAO TÁC',
    macDinh: function () {
      return { f: 210, gc: 0.9, E: 200000,
        dong: [{ ten: 'Thép tấm 16 mm (dải 1 m, nhịp 1,2 m)', so: 'lien-tuc', L: 1.2, qtc: 21.26, qtt: 25.38, W: 42.7, J: 34.1, n: 250 },
          { ten: 'Sườn phụ H350×350×12×19', so: 'don-gian', L: 6.5, qtc: 25.37, qtt: 30.30, W: 2550, J: 40300, n: 250 },
          { ten: 'Sườn chính H400×400×13×21', so: 'don-gian', L: 6.5, qtc: 66.7, qtt: 79.9, W: 3670, J: 66600, n: 250 }] };
    },
    tinh: function (st) {
      var loi = [], ds = (st.dong || []).filter(function (r) { return num(r.qtt); });
      if (!dd(st, ['f', 'gc', 'E'])) loi.push('nhập f, γc, E');
      ds.forEach(function (r) { if (!dd(r, ['L', 'qtc', 'W', 'J']) || r.L <= 0 || r.W <= 0 || r.J <= 0) loi.push((r.ten || 'cấu kiện') + ': nhập L, qtc, W, J'); });
      if (!ds.length) loi.push('nhập ít nhất một cấu kiện');
      if (loi.length) return { loi: loi };
      var dong = ds.map(function (r) { var x = C().bottomUp.damThaoTac(r, st); x.in = r; return x; });
      return { loi: [], dong: dong, mx: maxBy(dong, function (x) { return x.heSoSd; }), dat: dong.every(function (x) { return x.dat; }) };
    },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Sàn thao tác', ma: 'Uốn, võng', ten: 'Sàn thao tác – hệ số sử dụng lớn nhất (' + kq.mx.in.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P;
        return U().the('Vật liệu', '<div class="params">' + a.oNhapSo(P + 'f', 'Cường độ tính toán', 'f', 'MPa', 'hồ sơ CCT34: 210') + a.oNhapSo(P + 'gc', 'Hệ số điều kiện làm việc', 'γc', '', '0,9') + a.oNhapSo(P + 'E', 'Mô đun đàn hồi', 'E', 'MPa') + '</div>') +
          U().the('Cấu kiện (tải phân bố trên cấu kiện, đã gồm trọng lượng bản thân)', bangNhap(a, P, 'dong', ctx.st.dong, [{ k: 'ten', n: 'Cấu kiện', chu: true, w: 200 }, { k: 'so', n: 'Sơ đồ', chon: SO_DO },
            { k: 'L', n: 'L (m)', w: 45 }, { k: 'qtc', n: 'q tc (kN/m)', w: 55 }, { k: 'qtt', n: 'q tt (kN/m)', w: 55 }, { k: 'W', n: 'W (cm³)', w: 55 }, { k: 'J', n: 'J (cm⁴)', w: 60 }, { k: 'n', n: '[f] = L/n', w: 45 }]) +
            '<p class="hint">σ = M/W ≤ f·γc; độ võng f ≤ L/n. Thép tấm: dải 1 m, W = b·t²/6, J = b·t³/12.</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc; if (kq.loi.length) return loiHtml(kq);
        return U().the('Kết quả', U().bang(['Cấu kiện', 'M (kN·m)', 'σ (MPa)', 'f·γc', 'f (mm)', '[f] (mm)', 'Hệ số', 'KL'], kq.dong.map(function (x) {
          return [e(x.in.ten), f(x.M, 2), f(x.sg, 1), f(x.fgh, 0), f(x.fv, 2), f(x.fCp, 1), f(x.heSoSd, 3), U().nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0] }));
      }
    } });

  // ================= ĐẦU CỌC CẮM KINGPOST =================
  dangKy({ id: 'dau-coc', ten: 'Chống phá hoại đầu cọc cắm kingpost', chuong: 'KIỂM TRA CHỐNG PHÁ HOẠI ĐẦU CỌC CẮM KINGPOST',
    macDinh: function () {
      return { dong: [{ ten: 'KP loại 1 – H400×400×13×21', H: 400, B: 400, tw: 13, tf: 21, l: 1.5, Rb: 17, Ap: 1120, cz: 217, czMin: 40, tauRd: 0.3, Ar: 49.01, tauR: 2.19, N: 3466 }] };
    },
    tinh: function (st) {
      var loi = [], ds = (st.dong || []).filter(function (r) { return num(r.N); });
      ds.forEach(function (r) { if (!dd(r, ['H', 'B', 'tw', 'tf', 'l', 'Rb', 'cz', 'czMin', 'tauRd'])) loi.push((r.ten || 'dòng') + ': nhập đủ tiết diện, l, Rb, cz, τRd'); });
      if (!ds.length) loi.push('nhập ít nhất một kingpost');
      if (loi.length) return { loi: loi };
      var dong = ds.map(function (r) { var x = C().bottomUp.dauCoc(r); x.in = r; return x; });
      return { loi: [], dong: dong, mx: maxBy(dong, function (x) { return x.heSoSd; }), dat: dong.every(function (x) { return x.dat; }) };
    },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Đầu cọc', ma: 'Phá hoại', ten: 'Đầu cọc cắm kingpost – N/F (' + kq.mx.in.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        return U().the('Kingpost cắm vào cọc nhồi', bangNhap(a, ctx.P, 'dong', ctx.st.dong, [{ k: 'ten', n: 'Kingpost', chu: true, w: 170 }, { k: 'H', n: 'H', w: 45 }, { k: 'B', n: 'B', w: 45 }, { k: 'tw', n: 'tw', w: 40 }, { k: 'tf', n: 'tf', w: 40 },
          { k: 'l', n: 'l cắm (m)', w: 50 }, { k: 'Rb', n: 'Rb (MPa)', w: 50 }, { k: 'Ap', n: 'Ap (cm²)', w: 55 }, { k: 'cz', n: 'cz (mm)', w: 50 }, { k: 'czMin', n: 'cz,min', w: 45 }, { k: 'tauRd', n: 'τRd (MPa)', w: 50 },
          { k: 'Ar', n: 'Ar (cm²)', w: 50 }, { k: 'tauR', n: 'τr (MPa)', w: 50 }, { k: 'N', n: 'N (kN)', w: 60 }]) +
          '<p class="hint">F = Ap·Rb + As·τ + Ar·τr; As = chu vi tiếp xúc (2H + 4B − 2tw) × l; τ = βc·τRd, βc = 1 + 0,02·cz·(1 − cz,min/cz) ≤ 2,5 (EN 1994-1-1 6.7.4.3, τRd = 0,3 MPa với bản cánh/bụng). Ap: diện tích chịu ép đáy kingpost (để trống → B·H).</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc; if (kq.loi.length) return loiHtml(kq);
        return U().the('Kết quả', U().bang(['Kingpost', 'As (cm²)', 'βc', 'τ (MPa)', 'Fp (kN)', 'Fs (kN)', 'Fr (kN)', 'F (kN)', 'N (kN)', 'N/F', 'KL'], kq.dong.map(function (x) {
          return [e(x.in.ten), f(x.As, 0), f(x.betaC0, 2) + (x.betaC0 > 2.5 ? ' → 2,5' : ''), f(x.tau, 2), f(x.Fp, 1), f(x.Fs, 1), f(x.Fr, 2), f(x.F, 1), f(x.in.N, 0), f(x.heSoSd, 3), U().nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0] }));
      }
    } });

  // ================= NỀN ĐẤT DƯỚI COPPHA =================
  dangKy({ id: 'nen-coppha', ten: 'Nền đất dưới coppha: sức chịu tải và lún (TCVN 9362)', chuong: 'KIỂM TRA NỀN ĐẤT DƯỚI COPPHA ĐẶT TRỰC TIẾP LÊN ĐẤT',
    macDinh: function () {
      return { dong: [
        { ten: 'Coppha dầm DY1A (800 × 12 000) – như hồ sơ', b: 0.8, L: 12, h: 6.8, h0: 0, m1: 1.1, m2: 1, ktc: 1, phi: 3.57, c: 7.2, gII: 5.1, gIIp: 9.98, p: 29.61, pd: 55.48 },
        { ten: 'Coppha sàn (1 220 × 2 440) – như hồ sơ', b: 1.22, L: 2.44, h: 5.9, h0: 0, m1: 1.1, m2: 1, ktc: 1, phi: 3.57, c: 7.2, gII: 5.1, gIIp: 10.73, p: 9.61, pd: 50.89 },
        { ten: 'Coppha dầm DY1A – h tính từ đáy hố đào (0,9 m)', b: 0.8, L: 12, h: 0.9, h0: 0, m1: 1.1, m2: 1, ktc: 1, phi: 3.57, c: 7.2, gII: 5.1, gIIp: 5.1, p: 29.61, pd: 4.59 }],
        lop: [{ ten: 'Lớp 1a – sét (nhập theo địa chất)', day: '', g: '', E: '' }], beta: 0.8, sGh: 20 };
    },
    tinh: function (st) {
      var loi = [], ds = (st.dong || []).filter(function (r) { return num(r.p); });
      ds.forEach(function (r) { if (!dd(r, ['b', 'L', 'h', 'm1', 'm2', 'ktc', 'phi', 'c', 'gII', 'gIIp'])) loi.push((r.ten || 'dòng') + ': nhập đủ thông số'); });
      if (!ds.length) loi.push('nhập ít nhất một trường hợp');
      if (loi.length) return { loi: loi };
      var lop = (st.lop || []).filter(function (l) { return dd(l, ['day', 'g', 'E']) && l.day > 0 && l.E > 0; });
      var dong = ds.map(function (r) { var x = C().bottomUp.nen9362(Object.assign({}, r, { lop: lop, beta: st.beta })); x.in = r; return x; });
      var sMax = num(st.sGh) && st.sGh > 0 ? st.sGh : 20;
      dong.forEach(function (x) { x.chuaLun = !x.khongLun && !lop.length; x.datS = x.khongLun ? true : x.chuaLun ? null : x.s <= sMax; x.dat = x.datR && x.datS !== false; });
      return { loi: [], dong: dong, sGh: sMax, mx: maxBy(dong, function (x) { return x.heSoSd; }), dat: dong.every(function (x) { return x.dat; }),
        canhBao: dong.filter(function (x) { return x.in.h > 3 && x.in.pd > 0; }).map(function (x) { return x.in.ten; }) };
    },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Nền coppha', ma: 'R', ten: 'Nền đất dưới coppha – p/R lớn nhất (' + kq.mx.in.ten + ')', fs: kq.mx.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P;
        return U().the('Trường hợp tính (TCVN 9362:2012 4.6.9: R = m1·m2/ktc·(A·b·γII + B·h·γ\'II + D·cII − γII·h0))', bangNhap(a, P, 'dong', ctx.st.dong, [{ k: 'ten', n: 'Trường hợp', chu: true, w: 200 }, { k: 'b', n: 'b (m)', w: 45 }, { k: 'L', n: 'L (m)', w: 45 },
          { k: 'h', n: 'h (m)', w: 45 }, { k: 'h0', n: 'h0 (m)', w: 40 }, { k: 'm1', n: 'm1', w: 40 }, { k: 'm2', n: 'm2', w: 40 }, { k: 'ktc', n: 'ktc', w: 40 }, { k: 'phi', n: 'φII (°)', w: 45 }, { k: 'c', n: 'cII (kPa)', w: 45 },
          { k: 'gII', n: 'γII', w: 45 }, { k: 'gIIp', n: 'γ\'II', w: 45 }, { k: 'p', n: 'p (kPa)', w: 50 }, { k: 'pd', n: 'σbt đáy (kPa)', w: 55 }]) +
          '<p class="hint">h: chiều sâu đặt móng kể từ cốt đã bạt đi – với coppha trong hố đào là chiều sâu dưới <b>đáy hố đào</b>, không phải dưới mặt đất tự nhiên. σbt đáy: áp lực bản thân đất tại đáy coppha sau khi đào; p0 = p − σbt ≤ 0 → không lún.</p>') +
          U().the('Các lớp đất dưới đáy coppha (tính lún khi p0 > 0)', '<div class="params">' + a.oNhapSo(P + 'beta', 'Hệ số β', 'β', '', '0,8') + a.oNhapSo(P + 'sGh', 'Độ lún cho phép', '[s]', 'mm', 'mặc định 20') + '</div>' +
            bangNhap(a, P, 'lop', ctx.st.lop, [{ k: 'ten', n: 'Lớp', chu: true, w: 150 }, { k: 'day', n: 'Dày (m)', w: 50 }, { k: 'g', n: 'γ (kN/m³)', w: 55 }, { k: 'E', n: 'E (kPa)', w: 65 }], '+ Thêm lớp'));
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc; if (kq.loi.length) return loiHtml(kq);
        var cb = kq.canhBao.length ? U().canhBao('warn', 'Kiểm tra lại chiều sâu h: ' + kq.canhBao.map(e).join('; ') + ' – nền đã bị đào bỏ phía trên nên số hạng B·h·γ\'II chỉ được tính với chiều sâu dưới đáy hố đào.') : '';
        return cb + U().the('Kết quả', U().bang(['Trường hợp', 'A / B / D', 'R (kPa)', 'p (kPa)', 'p/R', 'p0 (kPa)', 's (mm)', 'KL'], kq.dong.map(function (x) {
          return [e(x.in.ten), f(x.k.A, 3) + ' / ' + f(x.k.B, 3) + ' / ' + f(x.k.D, 3), f(x.R, 2), f(x.p, 2), f(x.heSoSd, 3), f(x.p0, 2), x.khongLun ? 'không lún' : x.chuaLun ? 'chưa tính (nhập lớp đất)' : f(x.s, 1), U().nhanKl(x.dat)];
        }), { lop: 'tbl-kq', canhTrai: [0] }));
      }
    } });
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
