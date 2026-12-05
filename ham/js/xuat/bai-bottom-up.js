// Word, Excel (công thức sống) và biểu đồ tương tác của các bài bottom-up (js/bai/bottom-up.js).
(function (HAM, CC1) {
  'use strict';
  var XN = HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var COT = function (j) { var s = ''; while (j > 0) { var m = (j - 1) % 26; s = String.fromCharCode(65 + m) + s; j = Math.floor((j - 1) / 26); } return s; };   // 1 → A

  function dat(c, v, o) {
    o = o || {};
    if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined || v === null || (typeof v === 'number' && !isFinite(v)) ? null : v;
    c.font = { color: { argb: o.nhap ? CHU_NHAP : 'FF000000' }, bold: !!o.dam }; c.numFmt = o.fmt || '0.000';
  }
  function moSheet(wb, ten, tieuDe, ghiChu, rong) {
    var ws = wb.addWorksheet(ten); rong.forEach(function (w, j) { ws.getColumn(j + 1).width = w; });
    ws.getCell('A1').value = tieuDe; ws.getCell('A1').font = { bold: true, size: 13 }; ws.getCell('A2').value = ghiChu + ' Chữ xanh: số liệu nhập.'; ws.getCell('A2').font = { italic: true };
    return ws;
  }
  function khoi(ws, r, txt, n) { ws.getCell(r, 1).value = txt; for (var j = 1; j <= n; j++) { var c = ws.getCell(r, j); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; } }
  function tieuDeCot(ws, r, ds) { ds.forEach(function (t, j) { var c = ws.getCell(r, j + 1); c.value = t; c.font = { bold: true }; c.alignment = { wrapText: true, vertical: 'middle' }; }); }
  function thamSo(ws, r, ten, v, o) { ws.getCell(r, 1).value = ten; dat(ws.getCell(r, 3), v, o); return '$C$' + r; }
  var KL = function (dk) { return '=IF(' + dk + ',"ĐẠT","KHÔNG ĐẠT")'; };
  // bảng dòng: cot = [{ t (tiêu đề), v(x, r) → giá trị/công thức ('[X]' → ô cột X cùng hàng), fmt, nhap }]
  function bangDong(ws, r, cot, ds) {
    tieuDeCot(ws, r++, cot.map(function (c) { return c.t; }));
    var a = r, ma = {}; cot.forEach(function (c, j) { if (c.k) ma[c.k] = COT(j + 1); });
    ds.forEach(function (x) {
      cot.forEach(function (c, j) {
        var v = c.v(x); if (typeof v === 'string' && v.charAt(0) === '=') v = v.replace(/\[(\w+)\]/g, function (m, k) { return ma[k] + r; });
        dat(ws.getCell(r, j + 1), v, { nhap: c.nhap, fmt: c.fmt || (typeof v === 'string' && v.charAt(0) !== '=' ? '@' : '0.000'), dam: c.dam });
      }); r++;
    });
    return { a: a, b: r - 1, r: r, cot: function (k) { return ma[k]; } };
  }
  function ketLuanCot(ws, r, ten, b, k) { return thamSo(ws, r, ten, '=IF(COUNTIF(' + b.cot(k) + b.a + ':' + b.cot(k) + b.b + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); }
  function maxCot(ws, r, ten, b, k) { return thamSo(ws, r, ten, '=MAX(' + b.cot(k) + b.a + ':' + b.cot(k) + b.b + ')', { dam: true }); }
  var W = function () { return CC1.word; };
  function wTieuDe(o, tieuDe) { return [].concat(W().tieuDeSo(o.so + '. ' + tieuDe, 1)); }
  function wBang(ra, o, ten, hd, rows, rong) { ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' ' + ten)); ra.push(W().bangDayDu(hd, rows, rong, { canhTrai: [0], co: 18 })); }
  var KLW = function (d) { return d === null ? 'chưa kiểm tra' : d ? 'ĐẠT' : 'KHÔNG ĐẠT'; };
  function wLoi(ra, kq) { if (kq.loi.length) { ra.push(W().doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return true; } return false; }

  // ===================== CỪ LARSEN =====================
  XN.sheet_cu_larsen = XN['sheet_cu-larsen'] = function (wb, st, kq) {
    var ws = moSheet(wb, 'Cu larsen', 'KIỂM TRA CỪ LARSEN – TCVN 5575', 'σ = M/W ≤ f·γc; τ = V/A ≤ fv·γc; σtđ = √(σ² + 3τ²) ≤ 1,15f·γc.', [34, 12, 12, 12, 12, 11, 11, 11, 11, 11, 11, 12]), S = "'Cu larsen'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, P = {}; khoi(ws, r++, 'VẬT LIỆU', 12);
    P.fy = thamSo(ws, r++, 'fy (MPa)', st.fy, { nhap: true, fmt: '0' }); P.gM = thamSo(ws, r++, 'γM', st.gM, { nhap: true, fmt: '0.00' }); P.gc = thamSo(ws, r++, 'γc', st.gc, { nhap: true, fmt: '0.00' });
    P.t = thamSo(ws, r++, 'Lấy f = fy như hồ sơ (1) / f = fy/γM (0)', st.theoFy ? 1 : 0, { nhap: true, fmt: '0' });
    P.f = thamSo(ws, r++, 'f (MPa)', '=IF(' + P.t + '=1,' + P.fy + ',' + P.fy + '/' + P.gM + ')', { fmt: '0.0' }); P.fv = thamSo(ws, r++, 'fv = 0,58·f (MPa)', '=0.58*IF(' + P.t + '=1,' + P.fy + ',' + P.f + ')', { fmt: '0.0' });
    r++; khoi(ws, r++, 'KIỂM TRA', 12);
    var b = bangDong(ws, r, [{ t: 'Mặt cắt', v: function (x) { return x.in.ten; } }, { k: 'M', t: 'M (kN·m/m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.M; } }, { k: 'V', t: 'V (kN/m)', nhap: true, fmt: '0.00', v: function (x) { return num(x.in.V) ? x.in.V : 0; } },
      { k: 'W', t: 'W (cm³/m)', nhap: true, fmt: '0', v: function (x) { return x.in.W; } }, { k: 'A', t: 'A (cm²/m)', nhap: true, fmt: '0.0', v: function (x) { return x.in.A; } },
      { k: 's', t: 'σ (MPa)', fmt: '0.0', v: function () { return '=ABS([M])*1000/[W]'; } }, { k: 't', t: 'τ (MPa)', fmt: '0.0', v: function () { return '=ABS([V])*10/[A]'; } },
      { k: 'sd', t: 'σtđ (MPa)', fmt: '0.0', v: function () { return '=SQRT([s]^2+3*[t]^2)'; } },
      { k: 'k1', t: 'σ/(fγc)', v: function () { return '=[s]/(' + P.f + '*' + P.gc + ')'; } }, { k: 'k2', t: 'τ/(fvγc)', v: function () { return '=[t]/(' + P.fv + '*' + P.gc + ')'; } },
      { k: 'k3', t: 'σtđ/(1,15fγc)', v: function () { return '=[sd]/(1.15*' + P.f + '*' + P.gc + ')'; } }, { k: 'kl', t: 'Kết luận', dam: true, fmt: '@', v: function () { return KL('MAX([k1],[k2],[k3])<=1'); } }], kq.dong);
    r = b.r + 1;
    var hs = thamSo(ws, r++, 'Hệ số sử dụng lớn nhất', '=MAX(' + b.cot('k1') + b.a + ':' + b.cot('k3') + b.b + ')', { dam: true }), kl = ketLuanCot(ws, r++, 'Kết luận', b, 'kl'), gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    return [{ gh: true, mc: 'Cừ larsen', ma: 'σ, τ', ten: 'Cừ larsen – hệ số sử dụng lớn nhất (' + kq.mx.in.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl }];
  };
  XN['word_cu-larsen'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f; ra.push(W().doan('Cừ thép kiểm tra theo TCVN 5575 với nội lực bao từ PLAXIS (trên 1 m dài tường): σ = M/W ≤ f·γc, τ = V/A ≤ fv·γc (fv = 0,58f), σtđ = √(σ² + 3τ²) ≤ 1,15·f·γc.'));
    if (wLoi(ra, kq)) return ra;
    ra.push(W().doan('Thép fy = ' + st.fy + ' MPa, γM = ' + st.gM + ' → f = ' + f(kq.dong[0].f, 1) + ' MPa' + (st.theoFy ? ' (lấy bằng fy như hồ sơ)' : '') + '; γc = ' + st.gc + '.'));
    wBang(ra, o, 'Kiểm tra cừ larsen', ['Mặt cắt', 'M (kN·m/m)', 'V (kN/m)', 'σ (MPa)', 'τ (MPa)', 'σtđ (MPa)', 'Hệ số', 'KL'], kq.dong.map(function (x) {
      return [x.in.ten, f(x.in.M, 2), f(x.in.V, 2), f(x.s, 1), f(x.t, 1), f(x.std, 1), f(x.heSoSd, 3), KLW(x.dat)]; }), [2600, 1000, 900, 900, 900, 900, 800, 638]);
    if (!st.theoFy) ra.push(W().doan('Ghi chú: hồ sơ Tân Phong so σ với fy = 210 MPa (không chia γM = 1,05) và fv = 0,58·fy; phần mềm dùng f = fy/γM = ' + f(kq.dong[0].f, 1) + ' MPa – hệ số sử dụng tăng 5 %.', { italics: true }));
    return ra;
  };

  // ===================== CỌC VÂY TRÒN =====================
  XN['sheet_coc-vay'] = function (wb, st, kq) {
    var ws = moSheet(wb, 'Coc vay', 'CỌC VÂY BTCT TRÒN – BIỂU ĐỒ TƯƠNG TÁC M–N (TCVN 5574:2018)', 'Tương thích biến dạng: εb2 = 0,0035, khối ứng suất Rb cao 0,8x, σs = Es·εs trong ±Rs. Mu(N) tính đúng tại c (ô nhập, kiểm N(c) = N cọc); sửa N mà không sửa c → nội suy biểu đồ.', [30, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12]), S = "'Coc vay'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, P = {}; khoi(ws, r++, 'TIẾT DIỆN VÀ VẬT LIỆU', 12);
    P.D = thamSo(ws, r++, 'D (mm)', st.D, { nhap: true, fmt: '0' }); P.R = thamSo(ws, r++, 'R = D/2 (mm)', '=' + P.D + '/2', { fmt: '0.0' });
    P.Rb0 = thamSo(ws, r++, 'Rb (' + st.betong + ', MPa)', HAM.calc.vatLieu.layBeTong(st.betong).Rb, { nhap: true, fmt: '0.00' }); P.k = thamSo(ws, r++, 'γb', st.kRb, { nhap: true, fmt: '0.000' });
    P.Rb = thamSo(ws, r++, 'Rb tính toán (MPa)', '=' + P.Rb0 + '*' + P.k, { fmt: '0.000' }); P.Rs = thamSo(ws, r++, 'Rs = Rsc (MPa)', st.Rs, { nhap: true, fmt: '0' }); P.Es = thamSo(ws, r++, 'Es (MPa)', kq.o.Es, { nhap: true, fmt: '0' });
    r++; khoi(ws, r++, 'CỐT THÉP (y từ tâm, dương về thớ trên)', 12);
    var bl = bangDong(ws, r, [{ t: 'Hàng', v: function (l) { return l.vt || ''; } }, { k: 'n', t: 'n', nhap: true, fmt: '0', v: function (l) { return l.n; } }, { k: 'd', t: 'Ø (mm)', nhap: true, fmt: '0', v: function (l) { return l.d; } },
      { k: 'y', t: 'y (mm)', nhap: true, fmt: '0.0', v: function (l) { return l.y; } }, { k: 'As', t: 'As (mm²)', fmt: '0.0', v: function () { return '=[n]*PI()*[d]^2/4'; } }], kq.o.lop);
    var rA = '$E$' + bl.a + ':$E$' + bl.b, rY = '$D$' + bl.a + ':$D$' + bl.b;
    r = bl.r; P.As = thamSo(ws, r++, 'Tổng As (mm²)', '=SUM(' + rA + ')', { fmt: '0' });
    r++; khoi(ws, r++, 'BIỂU ĐỒ TƯƠNG TÁC (c: chiều cao vùng nén)', 12);
    tieuDeCot(ws, r++, ['c (mm)', 'a = min(0,8c; D)', 'θ', 'Ac (mm²)', 'yc (mm)', 'N (+) (kN)', 'M (+) (kN·m)', 'N (−) (kN)', 'M (−) (kN·m)']);
    var a0 = r, n = kq.duongDuong.length;
    kq.duongDuong.forEach(function (p) {
      var c = 'A' + r, h = function (s) { var e = P.Es + '*0.0035*(' + c + '-(' + P.R + '-(' + s + ')*' + rY + '))/' + c; return '(ABS(' + e + '+' + P.Rs + ')-ABS(' + e + '-' + P.Rs + '))/2'; };
      dat(ws.getCell(r, 1), p.c, { fmt: '0.0' }); dat(ws.getCell(r, 2), '=MIN(0.8*' + c + ',' + P.D + ')', { fmt: '0.0' });
      dat(ws.getCell(r, 3), '=ACOS(MAX(-1,MIN(1,(' + P.R + '-B' + r + ')/' + P.R + ')))', { fmt: '0.0000' });
      dat(ws.getCell(r, 4), '=' + P.R + '^2*(C' + r + '-SIN(C' + r + ')*COS(C' + r + '))', { fmt: '0' });
      dat(ws.getCell(r, 5), '=IF(D' + r + '>0,2/3*(' + P.R + '*SIN(C' + r + '))^3/D' + r + ',0)', { fmt: '0.0' });
      dat(ws.getCell(r, 6), '=(' + P.Rb + '*D' + r + '+SUMPRODUCT(' + rA + ',' + h('1') + '))/1000', { fmt: '0.0' });
      dat(ws.getCell(r, 7), '=(' + P.Rb + '*D' + r + '*E' + r + '+SUMPRODUCT(' + rA + ',' + h('1') + ',' + rY + '))/1000000', { fmt: '0.00' });
      dat(ws.getCell(r, 8), '=(' + P.Rb + '*D' + r + '+SUMPRODUCT(' + rA + ',' + h('-1') + '))/1000', { fmt: '0.0' });
      dat(ws.getCell(r, 9), '=(' + P.Rb + '*D' + r + '*E' + r + '-SUMPRODUCT(' + rA + ',' + h('-1') + ',' + rY + '))/1000000', { fmt: '0.00' }); r++;
    });
    var a1 = r - 1;
    r++; khoi(ws, r++, 'KIỂM TRA', 12);
    var ip = function (cN, cM, Nc) {   // nội suy M theo N trong cột N tăng dần
      var rn = cN + a0 + ':' + cN + a1, rm = cM + a0 + ':' + cM + a1, k = 'MATCH(' + Nc + ',' + rn + ',1)';
      return 'IF(' + Nc + '<' + cN + a0 + ',0,IF(' + Nc + '>=' + cN + a1 + ',INDEX(' + rm + ',' + (a1 - a0 + 1) + '),INDEX(' + rm + ',' + k + ')+(' + Nc + '-INDEX(' + rn + ',' + k + '))*(INDEX(' + rm + ',' + k + '+1)-INDEX(' + rm + ',' + k + '))/(INDEX(' + rn + ',' + k + '+1)-INDEX(' + rn + ',' + k + '))))';
    };
    // N, M tại chiều cao vùng nén c (ô tham chiếu) – cùng công thức các cột biểu đồ; Mu lấy đúng tại c khi N(c) = N cọc, nếu không thì nội suy biểu đồ
    var sg = function (c, sv) { var e = P.Es + '*0.0035*(' + c + '-(' + P.R + '-(' + sv + ')*' + rY + '))/' + c; return '(ABS(' + e + '+' + P.Rs + ')-ABS(' + e + '-' + P.Rs + '))/2'; };
    var thC = function (c) { return 'ACOS(MAX(-1,MIN(1,(' + P.R + '-MIN(0.8*' + c + ',' + P.D + '))/' + P.R + ')))'; };
    var acC = function (c) { var t = thC(c); return P.R + '^2*(' + t + '-SIN(' + t + ')*COS(' + t + '))'; };
    var ycAc = function (c) { return '2/3*(' + P.R + '*SIN(' + thC(c) + '))^3'; };   // Ac·yc
    var nTai = function (c, sv) { return '(' + P.Rb + '*' + acC(c) + '+SUMPRODUCT(' + rA + ',' + sg(c, sv) + '))/1000'; };
    var mTai = function (c, sv) { return '(' + P.Rb + '*' + ycAc(c) + (sv === '1' ? '+' : '-') + 'SUMPRODUCT(' + rA + ',' + sg(c, sv) + ',' + rY + '))/1000000'; };
    var b = bangDong(ws, r, [{ t: 'Trường hợp', v: function (x) { return x.ten; } }, { k: 'M', t: 'M (kN·m/m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.M; } }, { k: 'N', t: 'N (kN/m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.N; } },
      { k: 's', t: 's (m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.s; } }, { k: 'Mc', t: 'M cọc (kN·m)', fmt: '0.00', v: function () { return '=[M]*[s]'; } }, { k: 'Nc', t: 'N cọc (kN)', fmt: '0.00', v: function () { return '=[N]*[s]'; } },
      { k: 'c', t: 'c tại N (mm) – phần mềm tìm', nhap: true, fmt: '0.000', v: function (x) { return Math.max(x.c || 0, 0.001); } },
      { k: 'Nk', t: 'N(c) kiểm (kN)', fmt: '0.00', v: function () { return '=IF([Mc]>=0,' + nTai('[c]', '1') + ',' + nTai('[c]', '-1') + ')'; } },
      { k: 'Mu', t: 'Mu(N) (kN·m)', fmt: '0.00', v: function () {
        return '=IF(ABS([Nk]-[Nc])<=MAX(0.01,0.00001*ABS([Nc])),IF([Mc]>=0,' + mTai('[c]', '1') + ',' + mTai('[c]', '-1') + '),IF([Mc]>=0,' + ip('F', 'G', '[Nc]') + ',' + ip('H', 'I', '[Nc]') + '))'; } },
      { k: 'k', t: 'M/Mu', v: function () { return '=IF([Mu]>0,ABS([Mc])/[Mu],99)'; } }, { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[k]<=1'); } }],
      kq.dong.map(function (x, i) { return Object.assign({}, x, { in: (st.dong || []).filter(function (q) { return num(q.M) && num(q.N); })[i] }); }));
    r = b.r + 1;
    var hs = maxCot(ws, r++, 'M/Mu lớn nhất', b, 'k'), kl = ketLuanCot(ws, r++, 'Kết luận', b, 'kl'), gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    void n;
    return [{ gh: true, mc: 'Cọc vây', ma: 'M–N', ten: 'Cọc vây D' + st.D + ' – M/Mu(N) lớn nhất (' + kq.mx.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl }];
  };
  XN['word_coc-vay'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f;
    ra.push(W().doan('Cọc vây BTCT tròn chịu nén uốn được kiểm tra bằng biểu đồ tương tác M–N lập theo giả thiết tương thích biến dạng của TCVN 5574:2018 (εb2 = 0,0035; khối ứng suất Rb cao 0,8x; ứng suất cốt thép σs = Es·εs, |σs| ≤ Rs). Nội lực trên 1 m tường từ PLAXIS nhân với bước cọc s.'));
    if (wLoi(ra, kq)) return ra;
    ra.push(W().doan('Cọc D' + st.D + ', a = ' + st.a + ' mm, bê tông ' + st.betong + ' (Rb = ' + f(kq.o.Rb, 3) + ' MPa sau hệ số γb = ' + st.kRb + '), thép Rs = Rsc = ' + st.Rs + ' MPa; cốt dọc ' + kq.o.lop.map(function (l) { return l.n + 'Ø' + l.d + ' (y = ' + f(l.y, 0) + ')'; }).join(', ') + ', As = ' + f(kq.As, 0) + ' mm².'));
    wBang(ra, o, 'Kiểm tra cọc vây theo biểu đồ tương tác', ['Trường hợp', 'M (kN·m)', 'N (kN)', 'Mu(N) (kN·m)', 'M/Mu', 'KL'], kq.dong.map(function (x) { return [x.ten, f(x.M, 2), f(x.N, 2), f(x.Mu, 2), f(x.heSoSd, 3), KLW(x.dat)]; }), [3200, 1200, 1100, 1300, 1000, 1238]);
    return ra;
  };
  // Biểu đồ tương tác (SVG) cho trang kết quả
  XN.svgTuongTac = function (kq) {
    var W0 = 560, H0 = 360, L = 60, T = 20, Rr = 20, B = 40, pts = [];
    kq.duongDuong.forEach(function (p) { pts.push([p.M, p.N]); }); kq.duongAm.forEach(function (p) { pts.push([-p.M, p.N]); });
    kq.dong.forEach(function (x) { pts.push([x.M, x.N]); });
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs.concat([0])), x1 = Math.max.apply(null, xs.concat([0])), y0 = Math.min.apply(null, ys.concat([0])), y1 = Math.max.apply(null, ys.concat([0]));
    var sx = function (v) { return L + (v - x0) / (x1 - x0 || 1) * (W0 - L - Rr); }, sy = function (v) { return H0 - B - (v - y0) / (y1 - y0 || 1) * (H0 - T - B); };
    var duong = function (ds, dau) { return ds.map(function (p, i) { return (i ? 'L' : 'M') + sx(dau * p.M).toFixed(1) + ' ' + sy(p.N).toFixed(1); }).join(' '); };
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W0 + '" height="' + H0 + '" viewBox="0 0 ' + W0 + ' ' + H0 + '" style="background:#fff;font:11px sans-serif">';
    s += '<line x1="' + sx(x0) + '" y1="' + sy(0) + '" x2="' + sx(x1) + '" y2="' + sy(0) + '" stroke="#999"/><line x1="' + sx(0) + '" y1="' + sy(y0) + '" x2="' + sx(0) + '" y2="' + sy(y1) + '" stroke="#999"/>';
    s += '<path d="' + duong(kq.duongDuong, 1) + '" fill="none" stroke="#c0392b" stroke-width="1.6"/><path d="' + duong(kq.duongAm, -1) + '" fill="none" stroke="#2471a3" stroke-width="1.6"/>';
    kq.dong.forEach(function (x) { s += '<circle cx="' + sx(x.M).toFixed(1) + '" cy="' + sy(x.N).toFixed(1) + '" r="4" fill="' + (x.dat ? '#106B3C' : '#c00') + '"/>'; });
    s += '<text x="' + (W0 / 2) + '" y="' + (H0 - 8) + '" text-anchor="middle">M (kN·m) – đỏ: kéo thớ dưới, xanh: kéo thớ trên; chấm: nội lực</text><text x="12" y="' + (T + 6) + '">N (kN)</text>';
    [x0, 0, x1].forEach(function (v) { s += '<text x="' + sx(v) + '" y="' + (sy(0) + 14) + '" text-anchor="middle">' + Math.round(v) + '</text>'; });
    [y0, y1].forEach(function (v) { s += '<text x="' + (sx(0) - 4) + '" y="' + sy(v) + '" text-anchor="end">' + Math.round(v) + '</text>'; });
    return '<div class="hinh">' + s + '</svg></div>';
  };

  // ===================== HỆ CHỐNG THÉP =====================
  XN['sheet_he-chong-thep'] = function (wb, st, kq, tenSheet) {
    var TEN = tenSheet || 'He chong thep';
    var ws = moSheet(wb, TEN, 'KIỂM TRA HỆ CHỐNG THÉP – TCVN 5575:2024', 'Đặc trưng tiết diện và hệ số φ, φe, c tra bảng do phần mềm (lõi kingpost) điền; các tỷ số ứng suất, độ mảnh, ổn định cục bộ là công thức.',
      [18, 11, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 11]), S = "'" + TEN + "'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, P = {}; khoi(ws, r++, 'VẬT LIỆU', 30);
    P.fy = thamSo(ws, r++, 'fy (MPa)', st.fy, { nhap: true, fmt: '0' }); P.gM = thamSo(ws, r++, 'γM', st.gM, { nhap: true, fmt: '0.00' }); P.E = thamSo(ws, r++, 'E (MPa)', st.E, { nhap: true, fmt: '0' });
    P.gc = thamSo(ws, r++, 'γc', st.gc, { nhap: true, fmt: '0.00' }); P.f = thamSo(ws, r++, 'f = fy/γM (MPa)', '=' + P.fy + '/' + P.gM, { fmt: '0.0' });
    P.lb = thamSo(ws, r++, 'Luôn kiểm tra bền (1 = có; 0 = theo TCVN 5575: me ≤ 20 không bắt buộc)', st.luonBen ? 1 : 0, { nhap: true, fmt: '0' });
    r++; khoi(ws, r++, 'KIỂM TRA TỪNG THANH', 30);
    var fg = '[f]*' + P.gc;
    var b = bangDong(ws, r, [{ t: 'Thanh', v: function (x) { return x.in.ten; } }, { t: 'Loại', v: function (x) { return x.in.loai || ''; } },
      { k: 'f', t: 'f (MPa)', fmt: '0.0', v: function (x) { return num(x.in.fy) && x.in.fy > 0 ? '=' + x.in.fy + '/' + P.gM : '=' + P.f; } },
      { k: 'H', t: 'H', nhap: true, fmt: '0', v: function (x) { return x.in.H; } }, { k: 'B', t: 'B', nhap: true, fmt: '0', v: function (x) { return x.in.B; } }, { k: 'tw', t: 'tw', nhap: true, fmt: '0.0', v: function (x) { return x.in.tw; } }, { k: 'tf', t: 'tf', nhap: true, fmt: '0.0', v: function (x) { return x.in.tf; } },
      { k: 'A', t: 'A (cm²)', fmt: '0.00', v: function (x) { return x.s.A; } }, { k: 'Wx', t: 'Wx (cm³)', fmt: '0', v: function (x) { return x.s.Wx; } }, { k: 'Wy', t: 'Wy (cm³)', fmt: '0', v: function (x) { return x.s.Wy; } },
      { k: 'ix', t: 'ix (cm)', fmt: '0.00', v: function (x) { return x.s.ix; } }, { k: 'iy', t: 'iy (cm)', fmt: '0.00', v: function (x) { return x.s.iy; } },
      { k: 'Lx', t: 'Lx tt (m)', nhap: true, fmt: '0.00', v: function (x) { return x.Lx; } }, { k: 'Ly', t: 'Ly tt (m)', nhap: true, fmt: '0.00', v: function (x) { return x.Ly; } },
      { k: 'P', t: 'N (kN)', nhap: true, fmt: '0.0', v: function (x) { return num(x.in.P) ? x.in.P : 0; } }, { k: 'M3', t: 'M khoẻ', nhap: true, fmt: '0.0', v: function (x) { return num(x.in.M3) ? x.in.M3 : 0; } }, { k: 'M2', t: 'M yếu', nhap: true, fmt: '0.0', v: function (x) { return num(x.in.M2) ? x.in.M2 : 0; } },
      { k: 'L', t: 'L (m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.L; } }, { k: 'e0', t: 'e0 thi công (%L)', nhap: true, fmt: '0.0', v: function (x) { return num(x.in.e0) ? x.in.e0 : 0; } },
      { k: 'dM', t: 'ΔM = N·e0·L', fmt: '0.00', v: function () { return '=IF([P]>0,[P]*[e0]/100*[L],0)'; } },
      { k: 'vt', t: 'ΔM vào (bất lợi)', fmt: '@', v: function (x) { return x.lechTam === 'M2' ? 'M yếu' : x.lechTam === 'M3' ? 'M khoẻ' : '–'; } },
      { k: 'Mx', t: 'M khoẻ tính', fmt: '0.0', v: function () { return '=IF([vt]="M khoẻ",ABS([M3])+[dM],[M3])'; } }, { k: 'My', t: 'M yếu tính', fmt: '0.0', v: function () { return '=IF([vt]="M yếu",ABS([M2])+[dM],[M2])'; } },
      { k: 'ben', t: 'Bền σ/(fγc)', v: function () { return '=(ABS([P])*10/[A]+ABS([Mx])*1000/[Wx]+ABS([My])*1000/[Wy])/(' + fg + ')'; } },
      { k: 'lx', t: 'λx', fmt: '0.0', v: function () { return '=[Lx]*100/[ix]'; } }, { k: 'ly', t: 'λy', fmt: '0.0', v: function () { return '=[Ly]*100/[iy]'; } },
      { k: 'phi', t: 'φmin (tra)', v: function (x) { return Math.min(x.k.phiX, x.k.phiY); } }, { k: 'pex', t: 'φe,x (tra)', v: function (x) { return x.k.phiEx; } }, { k: 'pey', t: 'φe,y (tra)', v: function (x) { return isFinite(x.k.phiEy) ? x.k.phiEy : '–'; } }, { k: 'cpy', t: 'c·φy (tra)', v: function (x) { return x.k.c * x.k.phiY; } },
      { k: 'od', t: 'Ổn định max', v: function (x) { return x.k.dang === 'Uốn xiên' ? x.k.ktOd : '=MAX(ABS([P])*10/([phi]*[A]),ABS([P])*10/([pex]*[A]),ABS([P])*10/([cpy]*[A]),' + (isFinite(x.k.phiEy) ? 'ABS([P])*10/([pey]*[A]),' : '') + (isFinite(x.k.phiExy) && x.k.phiExy ? 'ABS([P])*10/(' + x.k.phiExy + '*[A])' : '0') + ')/(' + fg + ')'; } },
      { k: 'me', t: 'me max (tra)', fmt: '0.00', v: function (x) { return isFinite(x.me) ? x.me : 999; } },
      { k: 'dm', t: 'λ/[λ]', v: function (x) { return '=MAX([lx],[ly])/' + x.k.lamGH; } },
      { k: 'lb', t: 'λ̄ min', fmt: '0.00', v: function () { return '=MIN([lx],[ly])*SQRT([f]/' + P.E + ')'; } },
      { k: 'cb', t: 'Cục bộ max', v: function (x) { return x.cb ? '=MAX(([H]-2*[tf])/[tw]/(IF([lb]<2,1.3+0.15*[lb]^2,MIN(1.2+0.35*[lb],2.3))*SQRT(' + P.E + '/[f])),(([B]-[tw])/2/[tf])/((0.36+0.1*MAX(0.8,MIN(4,[lb])))*SQRT(' + P.E + '/[f])))' : 0; } },
      { k: 'mx', t: 'Hệ số max', dam: true, v: function (x) { return '=MAX(IF(OR([me]>20,' + P.lb + '=1),[ben],0),[od],[dm],[cb],' + (x.k.ktCat || 0) + ')'; } }, { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[mx]<=1'); } }], kq.dong);
    r = b.r + 1;
    var hs = maxCot(ws, r++, 'Hệ số sử dụng lớn nhất', b, 'mx'), kl = ketLuanCot(ws, r++, 'Kết luận', b, 'kl'), gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    return [{ gh: true, mc: 'Hệ chống', ma: 'Bền, ổn định', ten: 'Hệ chống thép – hệ số sử dụng lớn nhất (' + kq.mx.in.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl }];
  };
  XN['word_he-chong-thep'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f;
    ra.push(W().doan('Các thanh chống thép hình (shoring, wale, chống xiên, giằng góc, dầm thép) được kiểm tra theo TCVN 5575:2024: độ bền chịu nén – uốn hai phương, ổn định tổng thể trong và ngoài mặt phẳng uốn (φ, φe, c), nén lệch tâm xiên, độ mảnh giới hạn (Bảng 33), chịu cắt; ổn định cục bộ bản bụng [hw/tw] = (1,3 + 0,15λ̄²)√(E/f) và bản cánh [b0/tf] = (0,36 + 0,1λ̄)√(E/f).'));
    if (wLoi(ra, kq)) return ra;
    ra.push(W().doan('Thép fy = ' + st.fy + ' MPa, γM = ' + st.gM + ' → f = ' + f(st.fy / st.gM, 1) + ' MPa; E = ' + st.E + ' MPa; γc = ' + st.gc + '.'));
    wBang(ra, o, 'Kiểm tra hệ chống thép', ['Thanh', 'Tiết diện', 'Ltt x/y (m)', 'N / Mx / My', 'Bền', 'Ổn định', 'Độ mảnh', 'Cục bộ', 'KL'], kq.dong.map(function (x) {
      return [x.in.ten + (num(x.in.fy) && x.in.fy > 0 ? ' (fy = ' + x.in.fy + ')' : ''), 'H' + x.in.H + '×' + x.in.B + '×' + x.in.tw + '×' + x.in.tf, f(x.Lx, 2) + ' / ' + f(x.Ly, 2), f(x.in.P || 0, 0) + ' / ' + f(x.M3, 1) + ' / ' + f(x.M2, 1), f(x.k.ktBen, 3) + (x.benBatBuoc ? '' : '*'), f(x.k.ktOd, 3), f(x.k.ktDoManh, 3), x.cb ? f(x.cb.heSoSd, 3) : '–', KLW(x.dat)];
    }), [1500, 1500, 1000, 1300, 700, 800, 800, 700, 638]);
    kq.dong.filter(function (x) { return x.lechTam; }).forEach(function (x) {
      ra.push(W().doan(x.in.ten + ': kể lệch tâm thi công e0 = ' + f(x.in.e0, 1) + ' %L = ' + f(x.in.e0 / 100 * x.in.L * 1000, 0) + ' mm → ΔM = N·e0 = ' + f(x.in.P, 1) + ' × ' + f(x.in.e0 / 100 * x.in.L, 3) + ' = ' + f(x.dM, 2) + ' kN·m, cộng vào mô men trục ' + (x.lechTam === 'M3' ? 'khoẻ' : 'yếu') + ' (trường hợp bất lợi hơn); bảng trên ghi mô men đã cộng.'));
    });
    if (kq.dong.some(function (x) { return !x.benBatBuoc; })) ra.push(W().doan('(*) Cấu kiện đặc chịu nén lệch tâm có độ lệch tâm tính đổi me ≤ 20, tiết diện không giảm yếu: theo TCVN 5575 không bắt buộc kiểm tra bền – hệ số bền chỉ để tham khảo, không dùng để kết luận.'));
    return ra;
  };

  // ===================== LIÊN KẾT HỆ CHỐNG =====================
  XN['sheet_lien-ket-chong'] = function (wb, st, kq, tenSheet) {
    var TEN = tenSheet || 'Lien ket chong';
    var ws = moSheet(wb, TEN, 'LIÊN KẾT HỆ CHỐNG: BU LÔNG, Ụ BÊ TÔNG, CHỌC THỦNG', 'Bu lông: [N]vb = fvb·γb·A·nv; [N]cb = fcb·γb·d·Σt; n ≥ N·cosα/([N]min·γc). Ụ bê tông: n ≥ N·cosα/(πd²/4·0,58fy/γM). Chọc thủng: F ≤ α·Rbt·um·h0.', [30, 11, 11, 11, 11, 11, 11, 11, 11, 11, 12]), S = "'" + TEN + "'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, out = [], bl = st.bl;
    if (kq.bu.length) {
      var P = {}; khoi(ws, r++, 'A. BU LÔNG LIÊN KẾT SHORING – WALE', 11);
      P.d = thamSo(ws, r++, 'd (mm)', bl.d, { nhap: true, fmt: '0' }); P.fvb = thamSo(ws, r++, 'fvb (MPa)', bl.fvb, { nhap: true, fmt: '0' }); P.fcb = thamSo(ws, r++, 'fcb (MPa)', bl.fcb, { nhap: true, fmt: '0' });
      P.gb = thamSo(ws, r++, 'γb', bl.gb, { nhap: true, fmt: '0.00' }); P.t = thamSo(ws, r++, 'Σt (mm)', bl.tmin, { nhap: true, fmt: '0' }); P.nv = thamSo(ws, r++, 'nv', bl.nv || 1, { nhap: true, fmt: '0' }); P.gc = thamSo(ws, r++, 'γc', bl.gc, { nhap: true, fmt: '0.00' });
      P.Nvb = thamSo(ws, r++, '[N]vb (kN)', '=' + P.fvb + '*' + P.gb + '*PI()*' + P.d + '^2/4*' + P.nv + '/1000', { fmt: '0.00' }); P.Ncb = thamSo(ws, r++, '[N]cb (kN)', '=' + P.fcb + '*' + P.gb + '*' + P.d + '*' + P.t + '/1000', { fmt: '0.00' });
      P.Nm = thamSo(ws, r++, '[N]min (kN)', '=MIN(' + P.Nvb + ',' + P.Ncb + ')', { fmt: '0.00', dam: true });
      var rieng = function (k, g, fmt) { return { k: k, t: k === 'tmin' ? 'Σt' : k === 'gc' ? 'γc' : k, nhap: true, fmt: fmt, v: function (x) { return num(x.in[k]) && x.in[k] > 0 ? x.in[k] : '=' + g; } }; };
      var b = bangDong(ws, r, [{ t: 'Vị trí', v: function (x) { return x.in.ten; } }, { k: 'N', t: 'N (kN)', nhap: true, fmt: '0.0', v: function (x) { return x.in.N; } }, { k: 'a', t: 'α (độ)', nhap: true, fmt: '0', v: function (x) { return x.in.alpha; } },
        rieng('d', P.d, '0'), rieng('fvb', P.fvb, '0'), rieng('tmin', P.t, '0'), rieng('gc', P.gc, '0.00'),
        { k: 'Nm', t: '[N]min (kN)', fmt: '0.00', v: function () { return '=MIN([fvb]*' + P.gb + '*PI()*[d]^2/4*' + P.nv + '/1000,' + P.fcb + '*' + P.gb + '*[d]*[tmin]/1000)'; } },
        { k: 'T', t: 'N·cosα', fmt: '0.0', v: function () { return '=ABS([N])*COS([a]*PI()/180)'; } }, { k: 'nc', t: 'n cần', fmt: '0.0', v: function () { return '=MAX(0,[T]/([Nm]*[gc]))'; } },
        { k: 'n', t: 'n bố trí', nhap: true, fmt: '0', v: function (x) { return x.in.n; } }, { k: 'k', t: 'n cần/n', v: function () { return '=[nc]/[n]'; } }, { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[n]>=[nc]-0.000001'); } }], kq.bu);
      r = b.r; var h1 = maxCot(ws, r++, 'n cần / n lớn nhất', b, 'k'), k1 = ketLuanCot(ws, r++, 'Kết luận bu lông', b, 'kl'), g1 = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' }); r++;
      out.push({ gh: true, mc: 'Liên kết', ma: 'Bu lông', ten: 'Bu lông shoring – wale: n cần / n bố trí', fs: S + h1, fsYc: S + g1, dat: S + k1 });
    }
    if (kq.u.length) {
      khoi(ws, r++, 'B. THÉP CHỐNG TRƯỢT Ụ BÊ TÔNG', 11);
      var b2 = bangDong(ws, r, [{ t: 'Ụ bê tông', v: function (x) { return x.in.ten; } }, { k: 'N', t: 'N (kN)', nhap: true, fmt: '0.0', v: function (x) { return x.in.N; } }, { k: 'a', t: 'α (độ)', nhap: true, fmt: '0', v: function (x) { return x.in.alpha; } },
        { k: 'd', t: 'd (mm)', nhap: true, fmt: '0', v: function (x) { return x.in.d; } }, { k: 'fy', t: 'fy (MPa)', nhap: true, fmt: '0', v: function (x) { return num(x.in.fy) ? x.in.fy : ''; } }, { k: 'g', t: 'γM', nhap: true, fmt: '0.00', v: function (x) { return num(x.in.gM) ? x.in.gM : ''; } },
        { k: 'Rsw', t: 'Rsw (MPa)', nhap: true, fmt: '0', v: function (x) { return num(x.in.Rsw) ? x.in.Rsw : ''; } },
        { k: 'Q', t: 'Q 1 thanh (kN)', fmt: '0.00', v: function () { return '=IF(N([Rsw])>0,PI()*[d]^2/4*[Rsw],PI()*[d]^2/4*0.58*[fy]/[g])/1000'; } }, { k: 'nc', t: 'n cần', fmt: '0.00', v: function () { return '=ABS([N])*COS([a]*PI()/180)/[Q]'; } },
        { k: 'n', t: 'n bố trí', nhap: true, fmt: '0', v: function (x) { return x.in.n; } }, { k: 'k', t: 'n cần/n', v: function () { return '=[nc]/[n]'; } }, { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[n]>=[nc]-0.000001'); } }], kq.u);
      r = b2.r; var h2 = maxCot(ws, r++, 'n cần / n lớn nhất', b2, 'k'), k2 = ketLuanCot(ws, r++, 'Kết luận ụ bê tông', b2, 'kl'), g2 = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' }); r++;
      out.push({ gh: true, mc: 'Liên kết', ma: 'Ụ BT', ten: 'Thép chống trượt ụ bê tông: n cần / n bố trí', fs: S + h2, fsYc: S + g2, dat: S + k2 });
    }
    if (kq.ct.length) {
      khoi(ws, r++, 'C. CHỌC THỦNG (TCVN 5574:2018 8.1.6): Fu = Fb + Fsw; Fsw = 0,8·n·Rsw·Asw ≤ Fb, bỏ qua khi < 0,25Fb', 11);
      var b3 = bangDong(ws, r, [{ t: 'Vị trí', v: function (x) { return x.in.ten; } }, { k: 'F', t: 'F (kN)', nhap: true, fmt: '0.0', v: function (x) { return x.in.F; } }, { k: 'a', t: 'a (mm)', nhap: true, fmt: '0', v: function (x) { return x.in.a; } },
        { k: 'b', t: 'b (mm)', nhap: true, fmt: '0', v: function (x) { return x.in.b; } }, { k: 'h', t: 'h (mm)', nhap: true, fmt: '0', v: function (x) { return x.in.h; } }, { k: 'a0', t: 'a0 (mm)', nhap: true, fmt: '0', v: function (x) { return x.in.a0; } },
        { k: 'R', t: 'Rbt (MPa)', nhap: true, fmt: '0.000', v: function (x) { return x.in.Rbt; } },
        { k: 'umN', t: 'um nhập', nhap: true, fmt: '0', v: function (x) { return num(x.in.um) && x.in.um > 0 ? x.in.um : ''; } },
        { k: 'um', t: 'um (mm)', fmt: '0', v: function () { return '=IF(N([umN])>0,[umN],2*([a]+[b])+4*([h]-[a0]))'; } },
        { k: 'Fb', t: 'Fb (kN)', fmt: '0.00', v: function (x) { return '=' + (num(x.in.alpha) ? x.in.alpha : 1) + '*[R]*[um]*([h]-[a0])/1000'; } },
        { k: 'ns', t: 'n cốt ngang', nhap: true, fmt: '0', v: function (x) { return num(x.in.nsw) ? x.in.nsw : 0; } }, { k: 'ds', t: 'Øsw', nhap: true, fmt: '0', v: function (x) { return num(x.in.dsw) ? x.in.dsw : 0; } },
        { k: 'Rs', t: 'Rsw', nhap: true, fmt: '0', v: function (x) { return num(x.in.Rsw) ? x.in.Rsw : 0; } },
        { k: 'Fs0', t: '0,8nRswAsw', fmt: '0.00', v: function () { return '=0.8*[ns]*[Rs]*PI()*[ds]^2/4/1000'; } },
        { k: 'Fs', t: 'Fsw (kN)', fmt: '0.00', v: function () { return '=IF([Fs0]<0.25*[Fb],0,MIN([Fs0],[Fb]))'; } },
        { k: 'Fu', t: 'Fu (kN)', fmt: '0.00', v: function () { return '=[Fb]+[Fs]'; } }, { k: 'k', t: 'F/Fu', v: function () { return '=ABS([F])/[Fu]'; } },
        { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[k]<=1'); } }], kq.ct);
      r = b3.r; var h3 = maxCot(ws, r++, 'F/Fu lớn nhất', b3, 'k'), k3 = ketLuanCot(ws, r++, 'Kết luận chọc thủng', b3, 'kl'), g3 = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
      out.push({ gh: true, mc: 'Liên kết', ma: 'Chọc thủng', ten: 'Chọc thủng: F/Fu', fs: S + h3, fsYc: S + g3, dat: S + k3 });
    }
    return out;
  };
  XN['word_lien-ket-chong'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f;
    if (wLoi(ra, kq)) return ra;
    if (kq.bu.length) {
      var x0 = kq.bu[0];
      ra.push(W().doan('a) Bu lông liên kết (TCVN 5575): [N]vb = fvb·γb·A·nv, [N]cb = fcb·γb·d·Σt, [N]min = min; số bu lông n ≥ N·cosα/([N]min·γc). Thông số chung: d = ' + st.bl.d + ' mm, fvb = ' + st.bl.fvb + ', fcb = ' + st.bl.fcb + ' MPa, γb = ' + st.bl.gb + ', Σt = ' + st.bl.tmin + ' mm, γc = ' + st.bl.gc + ' ([N]min = ' + f(x0.Nmin, 2) + ' kN); dòng có thông số riêng ghi trong bảng.'));
      wBang(ra, o, 'Số bu lông liên kết', ['Vị trí', 'd (mm)', '[N]min (kN)', 'N (kN)', 'α (°)', 'n tính', 'n chọn', 'KL'], kq.bu.map(function (x) { return [x.in.ten, f(x.bl.d, 0), f(x.Nmin, 2), f(x.in.N, 1), f(x.in.alpha, 0), f(x.nCan, 1), f(x.in.n, 0), KLW(x.dat)]; }), [2600, 700, 1000, 900, 700, 800, 800, 1138]);
    }
    if (kq.u.length) {
      ra.push(W().doan('b) Thép chống trượt ụ bê tông: n ≥ N·cosα / Q1, Q1 = π·d²/4 · 0,58·fy/γM' + (kq.u.some(function (x) { return num(x.in.Rsw) && x.in.Rsw > 0; }) ? ' (dòng có Rsw: Q1 = π·d²/4 · Rsw như hồ sơ)' : '') + '.'));
      wBang(ra, o, 'Thép chống trượt ụ bê tông', ['Ụ bê tông', 'N·cosα (kN)', 'Q 1 thanh (kN)', 'n tính', 'n chọn', 'KL'], kq.u.map(function (x) { return [x.in.ten, f(x.T, 1), f(x.Q1, 2), f(x.nCan, 2), f(x.in.n, 0), KLW(x.dat)]; }), [3200, 1100, 1100, 1000, 1000, 1638]);
    }
    if (kq.ct.length) {
      ra.push(W().doan('c) Chọc thủng (TCVN 5574:2018 mục 8.1.6): F ≤ Fu = Fb + Fsw; Fb = α·Rbt·um·h0, um là trung bình chu vi đáy trên 2(a + b) và đáy dưới 2(a + b + 4h0) (hoặc chu vi giới hạn nhập tay); cốt thép ngang Fsw = 0,8·n·Rsw·Asw, lấy không lớn hơn Fb và bỏ qua khi nhỏ hơn 0,25Fb.'));
      wBang(ra, o, 'Kiểm tra chọc thủng', ['Vị trí', 'h0 (mm)', 'um (mm)', 'Fb (kN)', 'Fsw (kN)', 'Fu (kN)', 'F (kN)', 'KL'], kq.ct.map(function (x) { return [x.in.ten, f(x.h0, 0), f(x.um, 0), f(x.Fb, 2), x.Fsw0 ? f(x.Fsw, 2) + (x.gioiHanSw ? ' (' + f(x.Fsw0, 2) + ' > Fb)' : '') : '–', f(x.Fu, 2), f(x.in.F, 1), KLW(x.dat)]; }), [2600, 700, 800, 1000, 1300, 1000, 900, 1038]);
    }
    return ra;
  };

  // ===================== SÀN THAO TÁC =====================
  XN['sheet_san-thao-tac'] = function (wb, st, kq) {
    var ws = moSheet(wb, 'San thao tac', 'SÀN THAO TÁC – THÉP TẤM, SƯỜN PHỤ, SƯỜN CHÍNH', 'M = q·L²/8 (đơn giản) hoặc /10 (liên tục); σ = M/W ≤ f·γc; độ võng 5qL⁴/384EI hoặc qL⁴/145EI ≤ L/n.', [34, 10, 10, 10, 10, 10, 10, 8, 8, 10, 10, 10, 10, 10, 10, 11]), S = "'San thao tac'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, P = {}; khoi(ws, r++, 'VẬT LIỆU', 16);
    P.f = thamSo(ws, r++, 'f (MPa)', st.f, { nhap: true, fmt: '0' }); P.gc = thamSo(ws, r++, 'γc', st.gc, { nhap: true, fmt: '0.00' }); P.E = thamSo(ws, r++, 'E (MPa)', st.E, { nhap: true, fmt: '0' });
    r++; khoi(ws, r++, 'CẤU KIỆN', 16);
    var b = bangDong(ws, r, [{ t: 'Cấu kiện', v: function (x) { return x.in.ten; } }, { k: 'L', t: 'L (m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.L; } },
      { k: 'qc', t: 'q tc (kN/m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.qtc; } }, { k: 'qt', t: 'q tt (kN/m)', nhap: true, fmt: '0.00', v: function (x) { return x.in.qtt; } },
      { k: 'W', t: 'W (cm³)', nhap: true, fmt: '0.0', v: function (x) { return x.in.W; } }, { k: 'J', t: 'J (cm⁴)', nhap: true, fmt: '0.0', v: function (x) { return x.in.J; } },
      { k: 'kM', t: 'M = qL²/k', nhap: true, fmt: '0', v: function (x) { return x.kM; } }, { k: 'kF', t: 'hệ số võng', nhap: true, fmt: '0.00000', v: function (x) { return x.kF; } }, { k: 'n', t: '[f] = L/n', nhap: true, fmt: '0', v: function (x) { return num(x.in.n) && x.in.n > 0 ? x.in.n : 250; } },
      { k: 'M', t: 'M (kN·m)', fmt: '0.00', v: function () { return '=[qt]*[L]^2/[kM]'; } }, { k: 's', t: 'σ (MPa)', fmt: '0.0', v: function () { return '=[M]*1000/[W]'; } },
      { k: 'fv', t: 'f (mm)', fmt: '0.00', v: function () { return '=[kF]*[qc]*([L]*1000)^4/(' + P.E + '*[J]*10000)'; } }, { k: 'fc', t: '[f] (mm)', fmt: '0.0', v: function () { return '=[L]*1000/[n]'; } },
      { k: 'k', t: 'Hệ số', dam: true, v: function () { return '=MAX([s]/(' + P.f + '*' + P.gc + '),[fv]/[fc])'; } }, { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[k]<=1'); } }], kq.dong);
    r = b.r + 1;
    var hs = maxCot(ws, r++, 'Hệ số sử dụng lớn nhất', b, 'k'), kl = ketLuanCot(ws, r++, 'Kết luận', b, 'kl'), gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    return [{ gh: true, mc: 'Sàn thao tác', ma: 'Uốn, võng', ten: 'Sàn thao tác – hệ số sử dụng lớn nhất (' + kq.mx.in.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl }];
  };
  XN['word_san-thao-tac'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f;
    ra.push(W().doan('Thép tấm và các sườn sàn thao tác tính như dầm chịu tải phân bố đều: M = q·L²/8 (đơn giản) hoặc q·L²/10 (liên tục), σ = M/W ≤ f·γc; độ võng do tải tiêu chuẩn 5qL⁴/384EI hoặc qL⁴/145EI ≤ L/n. Cột chống sàn thao tác kiểm tra trong bảng hệ chống thép.'));
    if (wLoi(ra, kq)) return ra;
    ra.push(W().doan('f = ' + st.f + ' MPa, γc = ' + st.gc + ', E = ' + st.E + ' MPa.'));
    wBang(ra, o, 'Kiểm tra sàn thao tác', ['Cấu kiện', 'L (m)', 'M (kN·m)', 'σ (MPa)', 'f·γc', 'f (mm)', '[f] (mm)', 'KL'], kq.dong.map(function (x) {
      return [x.in.ten, f(x.in.L, 2), f(x.M, 2), f(x.sg, 1), f(x.fgh, 0), f(x.fv, 2), f(x.fCp, 1), KLW(x.dat)];
    }), [3000, 700, 1000, 900, 800, 900, 900, 938]);
    return ra;
  };

  // ===================== ĐẦU CỌC =====================
  XN['sheet_dau-coc'] = function (wb, st, kq) {
    var ws = moSheet(wb, 'Dau coc KP', 'CHỐNG PHÁ HOẠI ĐẦU CỌC CẮM KINGPOST', 'F = Ap·Rb + As·τ + Ar·τr; As = (2H + 4B − 2tw)·l; τ = βc·τRd, βc = 1 + 0,02·cz·(1 − cz,min/cz) ≤ 2,5 (EN 1994-1-1 6.7.4.3).', [28, 8, 8, 8, 8, 8, 9, 9, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10, 10, 9, 11]), S = "'Dau coc KP'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var b = bangDong(ws, 4, [{ t: 'Kingpost', v: function (x) { return x.in.ten; } }].concat(['H', 'B', 'tw', 'tf', 'l', 'Rb', 'Ap', 'cz', 'czMin', 'tauRd', 'Ar', 'tauR', 'N'].map(function (k) {
      return { k: k, t: { l: 'l (m)', Rb: 'Rb (MPa)', Ap: 'Ap (cm²)', czMin: 'cz,min', tauRd: 'τRd', tauR: 'τr', N: 'N (kN)' }[k] || k, nhap: true, fmt: '0.00', v: function (x) { return k === 'Ap' ? x.Ap : x.in[k]; } };
    })).concat([{ k: 'As', t: 'As (cm²)', fmt: '0', v: function () { return '=(2*[H]+4*[B]-2*[tw])/10*[l]*100'; } }, { k: 'bc', t: 'βc', fmt: '0.00', v: function () { return '=MIN(2.5,1+0.02*[cz]*(1-[czMin]/[cz]))'; } },
      { k: 'F', t: 'F (kN)', fmt: '0.0', v: function () { return '=[Ap]*[Rb]/10+[As]*[bc]*[tauRd]/10+[Ar]*[tauR]/10'; } }, { k: 'k', t: 'N/F', v: function () { return '=ABS([N])/[F]'; } },
      { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function () { return KL('[k]<=1'); } }]), kq.dong);
    var r = b.r + 1, hs = maxCot(ws, r++, 'N/F lớn nhất', b, 'k'), kl = ketLuanCot(ws, r++, 'Kết luận', b, 'kl'), gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    return [{ gh: true, mc: 'Đầu cọc', ma: 'Phá hoại', ten: 'Đầu cọc cắm kingpost – N/F (' + kq.mx.in.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl }];
  };
  XN['word_dau-coc'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f;
    ra.push(W().doan('Lực từ kingpost truyền vào cọc nhồi qua ép mặt đáy kingpost, ma sát thân kingpost và ma sát thép tăng cường: F = Ap·Rb + As·τ + Ar·τr ≥ N. Ứng suất tiếp τ = βc·τRd theo EN 1994-1-1 (2004) mục 6.7.4.3, βc = 1 + 0,02·cz·(1 − cz,min/cz) ≤ 2,5.'));
    if (wLoi(ra, kq)) return ra;
    wBang(ra, o, 'Kiểm tra chống phá hoại đầu cọc', ['Kingpost', 'Fp (kN)', 'As (cm²)', 'τ (MPa)', 'Fs (kN)', 'Fr (kN)', 'F (kN)', 'N (kN)', 'KL'], kq.dong.map(function (x) {
      return [x.in.ten, f(x.Fp, 1), f(x.As, 0), f(x.tau, 2), f(x.Fs, 1), f(x.Fr, 2), f(x.F, 1), f(x.in.N, 0), KLW(x.dat)]; }), [2400, 800, 900, 700, 900, 700, 900, 800, 838]);
    return ra;
  };

  // ===================== NỀN COPPHA =====================
  XN['sheet_nen-coppha'] = function (wb, st, kq) {
    var ws = moSheet(wb, 'Nen coppha', 'NỀN ĐẤT DƯỚI COPPHA – TCVN 9362:2012', 'R = m1·m2/ktc·(A·b·γII + B·h·γ\'II + D·cII − γII·h0); A = 0,25π/(cotφ + φ − π/2), B = 1 + π/(cotφ + φ − π/2), D = π·cotφ/(cotφ + φ − π/2). p0 = p − σbt ≤ 0 → không lún.',
      [36, 7, 7, 7, 7, 6, 6, 6, 7, 7, 7, 7, 8, 9, 8, 8, 8, 9, 8, 8, 9, 11]), S = "'Nen coppha'!";
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var b = bangDong(ws, 4, [{ t: 'Trường hợp', v: function (x) { return x.in.ten; } }].concat(['b', 'L', 'h', 'h0', 'm1', 'm2', 'ktc', 'phi', 'c', 'gII', 'gIIp', 'p', 'pd'].map(function (k) {
      return { k: k, t: { phi: 'φII (°)', c: 'cII', gII: 'γII', gIIp: "γ'II", p: 'p (kPa)', pd: 'σbt (kPa)' }[k] || k, nhap: true, fmt: '0.00', v: function (x) { return num(x.in[k]) ? x.in[k] : 0; } };
    })).concat([{ k: 'm', t: 'cotφ + φ − π/2', fmt: '0.000', v: function () { return '=IF([phi]>0,1/TAN([phi]*PI()/180)+[phi]*PI()/180-PI()/2,"–")'; } },
      { k: 'A', t: 'A', fmt: '0.000', v: function () { return '=IF([phi]>0,0.25*PI()/[m],0)'; } }, { k: 'B', t: 'B', fmt: '0.000', v: function () { return '=IF([phi]>0,1+PI()/[m],1)'; } }, { k: 'D', t: 'D', fmt: '0.000', v: function () { return '=IF([phi]>0,PI()/TAN([phi]*PI()/180)/[m],PI())'; } },
      { k: 'R', t: 'R (kPa)', fmt: '0.00', v: function () { return '=[m1]*[m2]/[ktc]*([A]*[b]*[gII]+[B]*[h]*[gIIp]+[D]*[c]-[gII]*[h0])'; } }, { k: 'k', t: 'p/R', v: function () { return '=[p]/[R]'; } },
      { k: 'p0', t: 'p0 (kPa)', fmt: '0.00', v: function () { return '=[p]-[pd]'; } }, { k: 's', t: 's (mm)', fmt: '0.0', v: function (x) { return x.khongLun ? 0 : x.chuaLun ? 'chưa tính' : x.s; } },
      { k: 'kl', t: 'Kết luận', fmt: '@', dam: true, v: function (x) { return x.chuaLun ? KL('[k]<=1') : '=IF(AND([k]<=1,N([s])<=' + kq.sGh + '),"ĐẠT","KHÔNG ĐẠT")'; } }]), kq.dong);
    var r = b.r + 1, hs = maxCot(ws, r++, 'p/R lớn nhất', b, 'k'), kl = ketLuanCot(ws, r++, 'Kết luận', b, 'kl'), gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    var lun = kq.dong.filter(function (x) { return x.lun.length; });
    if (lun.length) {
      r++; khoi(ws, r++, 'TÍNH LÚN (Phụ lục C, cộng lớp phân tố): si = β·pz·hi/Ei', 8);
      lun.forEach(function (x) {
        ws.getCell(r++, 1).value = x.in.ten;
        var bl = bangDong(ws, r, [{ t: 'Lớp', v: function (l) { return l.ten; } }, { k: 'z', t: 'z (m)', fmt: '0.00', v: function (l) { return l.z; } }, { k: 'h', t: 'hi (m)', fmt: '0.00', v: function (l) { return l.hi; } },
          { k: 'pz', t: 'pz (kPa)', fmt: '0.00', v: function (l) { return l.pz; } }, { k: 'E', t: 'E (kPa)', nhap: true, fmt: '0', v: function (l) { return (st.lop || []).filter(function (q) { return q.ten === l.ten; })[0].E; } },
          { k: 's', t: 'si (mm)', fmt: '0.00', v: function () { return '=' + (num(st.beta) ? st.beta : 0.8) + '*[pz]*[h]/[E]*1000'; } }], x.lun);
        r = bl.r; thamSo(ws, r++, 'Tổng s (mm)', '=SUM(F' + bl.a + ':F' + bl.b + ')', { fmt: '0.0', dam: true }); r++;
      });
    }
    return [{ gh: true, mc: 'Nền coppha', ma: 'R', ten: 'Nền đất dưới coppha – p/R lớn nhất (' + kq.mx.in.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl }];
  };
  XN['word_nen-coppha'] = function (st, kq, o, tieuDe) {
    var ra = wTieuDe(o, tieuDe), f = W().f;
    ra.push(W().doan('Coppha dầm / sàn đặt trực tiếp lên nền được xem như móng nông: áp lực tính toán R theo TCVN 9362:2012 mục 4.6.9, R = m1·m2/ktc·(A·b·γII + B·h·γ\'II + D·cII − γII·h0); độ lún theo Phụ lục C khi áp lực gây lún p0 = p − σbt > 0.'));
    if (wLoi(ra, kq)) return ra;
    wBang(ra, o, 'Sức chịu tải và lún nền dưới coppha', ['Trường hợp', 'A / B / D', 'R (kPa)', 'p (kPa)', 'p0 (kPa)', 's (mm)', 'KL'], kq.dong.map(function (x) {
      return [x.in.ten, f(x.k.A, 3) + ' / ' + f(x.k.B, 3) + ' / ' + f(x.k.D, 3), f(x.R, 2), f(x.p, 2), f(x.p0, 2), x.khongLun ? 'không lún' : x.chuaLun ? 'chưa tính' : f(x.s, 1), KLW(x.dat)]; }), [3000, 1500, 900, 900, 900, 900, 1038]);
    if (kq.canhBao.length) ra.push(W().doan('Lưu ý: ' + kq.canhBao.join('; ') + ' – chiều sâu h lấy từ mặt đất tự nhiên trong khi đất phía trên đã đào bỏ; theo TCVN 9362 h tính từ cốt đã bạt đi (đáy hố đào). Với h tính từ đáy hố đào, R giảm mạnh (xem trường hợp tương ứng).', { italics: true }));
    return ra;
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
