// Word và Excel (công thức sống) của các bài bổ sung theo TM / BCTT MD3-1:
// Cọc đỡ kingpost · Gia cường dầm, sàn và độ võng · Chuyển vị tường – Rankin – ngưỡng quan trắc · Liên kết và nối kingpost (bảng thẩm tra).
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function dat(c, v, o) {
    o = o || {};
    if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined || v === null || (typeof v === 'number' && !isFinite(v)) ? null : v;
    c.font = { color: { argb: o.nhap ? CHU_NHAP : 'FF000000' }, bold: !!o.dam }; c.numFmt = o.fmt || '0.000';
  }
  function dau(ws, tieuDe, ghiChu, rong) { rong.forEach(function (w, j) { ws.getColumn(j + 1).width = w; }); ws.getCell('A1').value = tieuDe; ws.getCell('A1').font = { bold: true, size: 13 }; ws.getCell('A2').value = ghiChu; ws.getCell('A2').font = { italic: true }; }
  function khoi(ws, r, txt, n) { ws.getCell(r, 1).value = txt; for (var j = 1; j <= n; j++) { var c = ws.getCell(r, j); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; } }
  function tieuDeCot(ws, r, ds) { ds.forEach(function (t, j) { var c = ws.getCell(r, j + 1); c.value = t; c.font = { bold: true }; c.alignment = { wrapText: true, vertical: 'middle' }; }); }
  function thamSo(ws, r, ten, v, o) { ws.getCell(r, 1).value = ten; dat(ws.getCell(r, 3), v, o); return '$C$' + r; }
  var COL = function (j) { return String.fromCharCode(64 + j); };
  var KL = function (dk) { return '=IF(' + dk + ',"ĐẠT","KHÔNG ĐẠT")'; };

  // ======================= CỌC ĐỠ KINGPOST =======================
  function sheetCoc(wb, st, kq) {
    var ws = wb.addWorksheet('Coc do KP'), S = "'Coc do KP'!";
    dau(ws, 'CỌC KHOAN NHỒI ĐỠ KINGPOST BỔ SUNG – TCVN 10304:2025', 'Vật liệu 7.1.5; SPT Phụ lục D (cọc khoan: fc = min(6,25N; 125), fs = min(2,5N; 125), qb rời = min(150N; 9000), dính = min(6cu; 9000)). Chữ xanh: số liệu nhập.', [34, 14, 12, 12, 12, 12, 12, 12, 12, 12]);
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, R = {}; khoi(ws, r++, 'SỐ LIỆU CỌC', 10);
    var khoan = st.thiCong !== 'ep';
    R.d = thamSo(ws, r++, 'Đường kính d (mm)', st.d, { nhap: true, fmt: '0' }); R.n = thamSo(ws, r++, 'Số thanh thép dọc', st.nThep, { nhap: true, fmt: '0' }); R.ds = thamSo(ws, r++, 'Đường kính thép (mm)', st.dThep, { nhap: true, fmt: '0' });
    R.Rb = thamSo(ws, r++, 'Rb (' + st.betong + ', MPa)', kq.Rb, { nhap: true, fmt: '0.00' }); R.Rs = thamSo(ws, r++, 'Rs (' + st.thep + ', MPa)', kq.Rs, { nhap: true, fmt: '0.00' });
    R.g1 = thamSo(ws, r++, 'γcb', st.gcb, { nhap: true, fmt: '0.00' }); R.g2 = thamSo(ws, r++, "γ'cb", st.gcb2, { nhap: true, fmt: '0.00' }); R.phi = thamSo(ws, r++, 'φ', st.phi, { nhap: true, fmt: '0.000' });
    R.dau = thamSo(ws, r++, 'Độ sâu đầu cọc (m)', st.dau, { nhap: true, fmt: '0.00' }); R.L = thamSo(ws, r++, 'Chiều dài cọc trong đất (m)', st.L, { nhap: true, fmt: '0.00' });
    R.mui = thamSo(ws, r++, 'Độ sâu mũi cọc (m)', '=' + R.dau + '+' + R.L, { fmt: '0.00' });
    R.Ab = thamSo(ws, r++, 'Ab (m²)', '=PI()*(' + R.d + '/1000)^2/4', { fmt: '0.0000' }); R.u = thamSo(ws, r++, 'u (m)', '=PI()*' + R.d + '/1000', { fmt: '0.000' });
    R.As = thamSo(ws, r++, 'As (mm²)', '=' + R.n + '*PI()*' + R.ds + '^2/4', { fmt: '0.0' });
    R.Qn = thamSo(ws, r++, 'Qvl nén = φ(γcb·γ\'cb·Rb·Ab + Rs·As) (kN)', '=' + R.phi + '*(' + R.g1 + '*' + R.g2 + '*' + R.Rb + '*' + R.Ab + '*1000000+' + R.Rs + '*' + R.As + ')/1000', { fmt: '0.0', dam: true });
    R.Qk = thamSo(ws, r++, 'Qvl kéo = Rs·As (kN)', '=' + R.Rs + '*' + R.As + '/1000', { fmt: '0.0', dam: true });
    r++; khoi(ws, r++, 'MA SÁT THÂN CỌC (độ sâu kể từ mặt đất)', 10);
    tieuDeCot(ws, r++, ['Lớp', 'Loại (dinh/roi)', 'Đỉnh (m)', 'Đáy (m)', 'N', 'cu = 6,25N', 'f (kPa)', 'l (m)', 'R (kN)', 'N·l trong 1d mũi']);
    var a = r, z1 = khoan ? '(' + R.mui + '-' + R.d + '/1000)' : '(' + R.mui + '-4*' + R.d + '/1000)', z2 = '(' + R.mui + '+' + R.d + '/1000)';
    st.lop.filter(function (l) { return num(l.day) && num(l.N); }).forEach(function (l, i) {
      ws.getCell(r, 1).value = l.ten; dat(ws.getCell(r, 2), l.loai, { nhap: true, fmt: '@' }); dat(ws.getCell(r, 3), i ? '=D' + (r - 1) : 0, { fmt: '0.00' }); dat(ws.getCell(r, 4), l.day, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 5), l.N, { nhap: true, fmt: '0.0' });
      dat(ws.getCell(r, 6), '=6.25*E' + r, { fmt: '0.0' });
      dat(ws.getCell(r, 7), khoan ? '=IF(B' + r + '="roi",MIN(2.5*E' + r + ',125),MIN(F' + r + ',125))' : '=IF(B' + r + '="roi",MIN(2*E' + r + ',100),MIN(0.8*F' + r + ',100))', { fmt: '0.0' });
      dat(ws.getCell(r, 8), '=MAX(0,MIN(D' + r + ',' + R.mui + ')-MAX(C' + r + ',' + R.dau + '))', { fmt: '0.00' });
      dat(ws.getCell(r, 9), '=' + R.u + '*G' + r + '*H' + r, { fmt: '0.0' });
      dat(ws.getCell(r, 10), '=MAX(0,MIN(D' + r + ',' + z2 + ')-MAX(C' + r + ',' + z1 + '))', { fmt: '0.000' }); r++;
    });
    var b = r - 1; r++;
    R.Ruf = thamSo(ws, r++, 'Ru,f = u·Σf·l (kN)', '=SUM(I' + a + ':I' + b + ')', { fmt: '0.0', dam: true });
    R.Nm = thamSo(ws, r++, 'N trung bình vùng mũi (≤ 100)', '=MIN(100,SUMPRODUCT(E' + a + ':E' + b + ',J' + a + ':J' + b + ')/SUM(J' + a + ':J' + b + '))', { fmt: '0.00' });
    R.lm = thamSo(ws, r++, 'Loại đất tại mũi', '=INDEX(B' + a + ':B' + b + ',MATCH(TRUE,INDEX(D' + a + ':D' + b + '>=' + R.mui + ',0),0))', { fmt: '@' });
    R.qb = thamSo(ws, r++, 'qb (kPa)', khoan ? '=IF(' + R.lm + '="roi",MIN(150*' + R.Nm + ',9000),MIN(6*6.25*' + R.Nm + ',9000))' : '=IF(' + R.lm + '="roi",MIN(300*' + R.Nm + ',18000),MIN(6*6.25*' + R.Nm + ',18000))', { fmt: '0.0' });
    R.Rub = thamSo(ws, r++, 'Ru,b = qb·Ab (kN)', '=' + R.qb + '*' + R.Ab, { fmt: '0.0' });
    R.Rcu = thamSo(ws, r++, 'Rc,u = Ru,b + Ru,f (kN)', '=' + R.Rub + '+' + R.Ruf, { fmt: '0.0', dam: true });
    R.gk = thamSo(ws, r++, 'γk', st.gk, { nhap: true, fmt: '0.00' }); R.g0 = thamSo(ws, r++, 'γ0', st.g0, { nhap: true, fmt: '0.00' }); R.gn = thamSo(ws, r++, 'γn', st.gn, { nhap: true, fmt: '0.00' });
    R.Rcd = thamSo(ws, r++, 'Rc,d = Rc,u/γk (kN)', '=' + R.Rcu + '/' + R.gk, { fmt: '0.0', dam: true }); R.Rtd = thamSo(ws, r++, 'Rt,d = Ru,f/γk (kN)', '=' + R.Ruf + '/' + R.gk, { fmt: '0.0' });
    R.Nd = thamSo(ws, r++, 'Nd (kN)', kq.Nd, { nhap: true, fmt: '0.0' });
    r++; khoi(ws, r++, 'KIỂM TRA', 10);
    var hs1 = thamSo(ws, r++, 'γn·Nd / (γ0·Rc,d)', '=' + R.gn + '*' + R.Nd + '/(' + R.g0 + '*' + R.Rcd + ')', { dam: true }); var kl1 = thamSo(ws, r++, 'Kết luận (đất)', KL(hs1 + '<=1'), { fmt: '@', dam: true });
    var hs2 = thamSo(ws, r++, 'Nd / Qvl', '=' + R.Nd + '/' + R.Qn, { dam: true }); var kl2 = thamSo(ws, r++, 'Kết luận (vật liệu)', KL(hs2 + '<=1'), { fmt: '@', dam: true });
    var gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    return [{ gh: true, mc: 'Cọc KP', ma: 'Đất', ten: 'Cọc đỡ kingpost – γn·Nd / (γ0·Rc,u/γk)', fs: S + hs1, fsYc: S + gh, dat: S + kl1 },
      { gh: true, mc: 'Cọc KP', ma: 'VL', ten: 'Cọc đỡ kingpost – Nd / Qvl', fs: S + hs2, fsYc: S + gh, dat: S + kl2 }];
  }

  function wordCoc(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1)), kl = function (d) { return d ? 'ĐẠT' : 'KHÔNG ĐẠT'; };
    ra.push(w.doan('Cọc khoan nhồi d = ' + st.d + ' mm, ' + st.nThep + 'Ø' + st.dThep + ', bê tông ' + st.betong + ', thép ' + st.thep + '; đầu cọc ở độ sâu ' + st.dau + ' m (đáy hố đào), chiều dài trong đất L = ' + st.L + ' m. Sức chịu tải theo vật liệu (TCVN 10304:2025 mục 7.1.5) và theo SPT (Phụ lục D).'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    ra.push(w.doan('Qvl = φ(γcb·γ\'cb·Rb·Ab + Rs·As) = ' + f(st.phi, 3) + '×(' + st.gcb + '×' + st.gcb2 + '×' + f(kq.Rb, 1) + '×' + f(kq.Ab, 4) + ' m² + ' + f(kq.Rs, 1) + '×' + f(kq.As, 0) + ' mm²) = ' + f(kq.Qn, 1) + ' kN; khả năng kéo Rs·As = ' + f(kq.Qk, 1) + ' kN.'));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Ma sát thân cọc theo SPT'));
    ra.push(w.bangDayDu(['Lớp', 'Loại', 'Đỉnh – đáy (m)', 'N', 'f (kPa)', 'l (m)', 'R (kN)'], kq.lop.map(function (l) { return [l.ten, l.loai === 'roi' ? 'rời' : 'dính', f(l.tren, 1) + ' – ' + f(l.day, 1), f(l.N, 1), f(l.f, 1), f(l.li, 2), f(l.R, 1)]; }), [2600, 900, 1400, 800, 1000, 900, 1100], { canhTrai: [0], co: 20 }));
    ra.push(w.doan('Ru,f = ' + f(kq.Ruf, 1) + ' kN. Mũi cọc ở độ sâu ' + f(kq.mui, 2) + ' m trong lớp ' + kq.lopMui.ten + ' (' + (kq.lopMui.loai === 'roi' ? 'đất rời' : 'đất dính') + '), N = ' + f(kq.Nm, 1) + ' → qb = ' + f(kq.qb, 1) + ' kPa, Ru,b = ' + f(kq.Rub, 1) + ' kN. Rc,u = ' + f(kq.Rcu, 1) + ' kN; Rc,d = Rc,u/γk = ' + f(kq.Rcd, 1) + ' kN (γk = ' + st.gk + ').'));
    ra.push(w.doan('Theo đất nền: γn·Nd = ' + st.gn + '×' + f(kq.Nd, 0) + ' = ' + f(kq.gnNd, 1) + ' kN ' + (kq.hsDat <= 1 ? '≤' : '>') + ' γ0·Rc,d = ' + f(st.g0 * kq.Rcd, 1) + ' kN: ' + kl(kq.hsDat <= 1) + '.', { bold: true }));
    ra.push(w.doan('Theo vật liệu: Nd = ' + f(kq.Nd, 0) + ' kN ' + (kq.hsVl <= 1 ? '≤' : '>') + ' Qvl = ' + f(kq.Qn, 1) + ' kN: ' + kl(kq.hsVl <= 1) + '.', { bold: true }));
    return ra;
  }

  // ======================= GIA CƯỜNG DẦM, SÀN, ĐỘ VÕNG =======================
  function sheetGiaCuong(wb, st, kq) {
    var ws = wb.addWorksheet('Gia cuong dam san'), S = "'Gia cuong dam san'!";
    dau(ws, 'GIA CƯỜNG DẦM, DẢI SÀN VÀ ĐỘ VÕNG SÀN – TCVN 5574:2018', 'αm = M/(Rb·b·h0²); ξ = 1 − √(1 − 2αm); As cần = ξ·Rb·b·h0/Rs; Mu với As bố trí (x ≤ ξR·h0; có thép nén và x < 2a\' thì Mu = Rs·As·(h0 − a\')). Chữ xanh: số liệu nhập.', [14, 9, 9, 7, 7, 8, 8, 10, 10, 10, 9, 10, 10, 8, 10, 12]);
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3, R = {}; khoi(ws, r++, 'VẬT LIỆU', 16);
    R.Rb = thamSo(ws, r++, 'Rb (' + st.betong + ') × kRb (MPa)', kq.v.Rb, { nhap: true, fmt: '0.00' }); R.Rs = thamSo(ws, r++, 'Rs (' + st.thep + ') × kRs (MPa)', kq.v.Rs, { nhap: true, fmt: '0.00' });
    R.Rsc = thamSo(ws, r++, 'Rsc × kRs (MPa)', kq.v.Rsc, { nhap: true, fmt: '0.00' }); R.Es = thamSo(ws, r++, 'Es (MPa)', kq.v.Es, { nhap: true, fmt: '0' });
    R.xR = thamSo(ws, r++, 'ξR = 0,8/(1 + Rs/Es/0,0035)', '=0.8/(1+' + R.Rs + '/' + R.Es + '/0.0035)', { fmt: '0.000' }); R.aR = thamSo(ws, r++, 'αR = ξR(1 − ξR/2)', '=' + R.xR + '*(1-' + R.xR + '/2)', { fmt: '0.000' });
    R.mm = thamSo(ws, r++, 'μmax = ξR·Rb/Rs', '=' + R.xR + '*' + R.Rb + '/' + R.Rs, { fmt: '0.00%' });
    var out = [];
    if (kq.dong.length) {
      r++; khoi(ws, r++, 'UỐN DẦM / DẢI SÀN', 16);
      tieuDeCot(ws, r++, ['Dầm', 'Vị trí', 'M (kN·m)', 'b (m)', 'h (m)', 'a0 (m)', "a' (m)", 'As bố trí (mm²)', "As' (mm²)", 'h0 (m)', 'αm', 'As cần (mm²)', 'x (m)', 'μ', 'Mu (kN·m)', 'Kết luận']);
      var a = r;
      kq.dong.forEach(function (x) {
        var i = x.in, c = function (k) { return k + r; };
        ws.getCell(r, 1).value = x.ten; ws.getCell(r, 2).value = x.vt || '';
        dat(ws.getCell(r, 3), i.M, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 4), i.b, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 5), i.h, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 6), i.a0, { nhap: true, fmt: '0.0000' });
        dat(ws.getCell(r, 7), num(i.a0p) ? i.a0p : i.a0, { nhap: true, fmt: '0.0000' }); dat(ws.getCell(r, 8), x.As, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 9), x.Asp, { nhap: true, fmt: '0.0' });
        dat(ws.getCell(r, 10), '=' + c('E') + '-' + c('F'), { fmt: '0.0000' });
        dat(ws.getCell(r, 11), '=ABS(' + c('C') + ')/(' + R.Rb + '*1000*' + c('D') + '*' + c('J') + '^2)', { fmt: '0.0000' });
        dat(ws.getCell(r, 12), '=IF(' + c('K') + '<0.5,(1-SQRT(1-2*' + c('K') + '))*' + R.Rb + '*' + c('D') + '*' + c('J') + '/' + R.Rs + '*1000000,"vượt")', { fmt: '0.0' });
        dat(ws.getCell(r, 13), '=MAX(0,MIN(' + R.xR + '*' + c('J') + ',(' + R.Rs + '*' + c('H') + '-' + R.Rsc + '*' + c('I') + ')/(' + R.Rb + '*' + c('D') + '*1000000)))', { fmt: '0.0000' });
        dat(ws.getCell(r, 14), '=' + c('H') + '/(' + c('D') + '*' + c('J') + '*1000000)', { fmt: '0.00%' });
        dat(ws.getCell(r, 15), '=IF(AND(' + c('I') + '>0,(' + R.Rs + '*' + c('H') + '-' + R.Rsc + '*' + c('I') + ')/(' + R.Rb + '*' + c('D') + '*1000000)<2*' + c('G') + '),' + R.Rs + '*' + c('H') + '*(' + c('J') + '-' + c('G') + ')/1000,' +
          R.Rb + '*1000*' + c('D') + '*' + c('M') + '*(' + c('J') + '-' + c('M') + '/2)+' + R.Rsc + '*' + c('I') + '*(' + c('J') + '-' + c('G') + ')/1000)', { fmt: '0.0' });
        dat(ws.getCell(r, 16), KL('AND(ISNUMBER(' + c('L') + '),' + c('H') + '>=' + c('L') + '-0.000001,ABS(' + c('C') + ')<=' + c('O') + '+0.000001)'), { fmt: '@', dam: true }); r++;
      });
      var b = r - 1; r++;
      var hs = thamSo(ws, r++, 'M/Mu lớn nhất', '=SUMPRODUCT(MAX(ABS(C' + a + ':C' + b + ')/O' + a + ':O' + b + '))', { dam: true });
      var kl = thamSo(ws, r++, 'Kết luận uốn', '=IF(COUNTIF(P' + a + ':P' + b + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); var gh = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
      out.push({ gh: true, mc: 'Dầm/sàn', ma: 'Uốn', ten: 'Gia cường dầm/sàn – M/Mu lớn nhất (' + kq.mx.ten + ')', fs: S + hs, fsYc: S + gh, dat: S + kl });
    }
    if (kq.vong.length) {
      r++; khoi(ws, r++, 'ĐỘ VÕNG SÀN (ETABS, tổ hợp tiêu chuẩn)', 16);
      var nV = thamSo(ws, r++, '[f] = L / n, n =', num(st.nVong) ? st.nVong : 250, { nhap: true, fmt: '0' });
      tieuDeCot(ws, r++, ['Sàn', '', 'f (mm)', 'L (m)', '[f] (mm)', 'f/[f]', 'Kết luận']); var a2 = r;
      kq.vong.forEach(function (x) {
        ws.getCell(r, 1).value = x.ten; dat(ws.getCell(r, 3), x.in.f, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 4), x.in.L, { nhap: true, fmt: '0.00' });
        dat(ws.getCell(r, 5), '=D' + r + '*1000/' + nV, { fmt: '0.0' }); dat(ws.getCell(r, 6), '=C' + r + '/E' + r); dat(ws.getCell(r, 7), KL('C' + r + '<=E' + r), { fmt: '@', dam: true }); r++;
      });
      var b2 = r - 1; r++;
      var hv = thamSo(ws, r++, 'f/[f] lớn nhất', '=MAX(F' + a2 + ':F' + b2 + ')', { dam: true }); var kv = thamSo(ws, r++, 'Kết luận võng', '=IF(COUNTIF(G' + a2 + ':G' + b2 + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); var g2 = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
      out.push({ gh: false, mc: 'Sàn', ma: 'Võng', ten: 'Độ võng sàn – f/[f] lớn nhất (' + kq.mv.ten + ')', fs: S + hv, fsYc: S + g2, dat: S + kv });
    }
    return out;
  }

  function wordGiaCuong(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    ra.push(w.doan('Nội lực dầm, dải sàn lấy từ mô hình ETABS các giai đoạn thi công. Với mỗi tiết diện: αm = M/(Rb·b·h0²), ξ = 1 − √(1 − 2αm), As cần = ξ·Rb·b·h0/Rs và so với thép thiết kế cộng thép gia cường; đồng thời tính Mu với thép bố trí (TCVN 5574:2018 mục 8.1.2.2).'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    ra.push(w.doan('Vật liệu: bê tông ' + st.betong + ' (Rb = ' + f(kq.v.Rb, 2) + ' MPa' + (kq.kb !== 1 ? ', đã nhân ' + kq.kb : '') + '), cốt thép ' + st.thep + ' (Rs = ' + f(kq.v.Rs, 1) + ' MPa' + (kq.ks !== 1 ? ', đã nhân ' + kq.ks : '') + ').'));
    if (kq.dong.length) {
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kiểm tra uốn dầm / dải sàn có gia cường'));
      ra.push(w.bangDayDu(['Dầm', 'Vị trí', 'M (kN·m)', 'b×h (m)', 'Thép TK + GC', 'As cần (cm²)', 'As (cm²)', 'μ (%)', 'Mu (kN·m)', 'KL'], kq.dong.map(function (x) {
        return [x.ten, x.vt || '', f(x.in.M, 0), f(x.in.b, 2) + '×' + f(x.in.h, 2), (x.in.tk || '') + (x.in.gc ? ' + ' + x.in.gc : ''), f(x.AsCan / 100, 1), f(x.As / 100, 1), f(x.mu * 100, 2), f(x.Mu, 0), x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'];
      }), [1000, 700, 800, 900, 1700, 900, 800, 700, 900, 838], { canhTrai: [0, 4], co: 18 }));
      ra.push(w.doan('M/Mu lớn nhất = ' + f(kq.mx.heSoSd, 3) + ' tại ' + kq.mx.ten + ' ' + (kq.mx.vt || '') + ': ' + (kq.datU ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
    }
    if (kq.vong.length) {
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Độ võng sàn'));
      ra.push(w.bangDayDu(['Sàn', 'f (mm)', '[f] = L/' + (num(st.nVong) ? st.nVong : 250) + ' (mm)', 'f/[f]', 'Kết luận'], kq.vong.map(function (x) { return [x.ten, f(x.in.f, 2), f(x.gh, 1), f(x.heSoSd, 3), x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']; }), [3600, 1200, 1800, 1200, 1438], { canhTrai: [0], co: 20 }));
    }
    return ra;
  }

  // ======================= CHUYỂN VỊ TƯỜNG – RANKIN =======================
  function sheetChuyenVi(wb, st, kq) {
    var ws = wb.addWorksheet('Chuyen vi tuong'), S = "'Chuyen vi tuong'!";
    dau(ws, 'CHUYỂN VỊ TƯỜNG VÂY, ẢNH HƯỞNG LÂN CẬN (RANKIN 1988), NGƯỠNG QUAN TRẮC', 'Rankin theo Smax: < 10 mm (1) không đáng kể; 10–50 (2) nhẹ; 50–75 (3) trung bình; > 75 (4) cao – dùng lún mặt đất Sv nếu có, không thì lấy Ux tường thay Smax. Chữ xanh: số liệu nhập.', [28, 10, 12, 10, 10, 12, 12, 14, 14, 12, 12, 12]);
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var r = 3; khoi(ws, r++, 'THÔNG SỐ', 10);
    var H = thamSo(ws, r++, 'Chiều sâu hố đào H (m)', st.Hmax, { nhap: true, fmt: '0.00' }), n = thamSo(ws, r++, '[δ] = H / n, n =', kq.mau, { nhap: true, fmt: '0' }), gh = thamSo(ws, r++, '[δ] (mm)', '=' + H + '*1000/' + n, { fmt: '0.0', dam: true }), sg = thamSo(ws, r++, '[Sv] lún mặt đất (mm)', kq.svGh, { nhap: true, fmt: '0' });
    r++; tieuDeCot(ws, r++, ['Giai đoạn', 'H đào (m)', 'Ux (mm)', '%H', 'Cấp Rankin', 'Cảnh báo (mm)', 'Dừng (mm)', 'Ux ≤ [δ]', 'Dừng ≤ [δ]', 'Ux ≤ cảnh báo', 'Sv (mm)', 'Sv ≤ [Sv]']);
    var a = r;
    kq.rows.forEach(function (x) {
      ws.getCell(r, 1).value = x.ten; dat(ws.getCell(r, 2), x.H, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 3), x.Ux, { nhap: true, fmt: '0.00' });
      dat(ws.getCell(r, 4), '=C' + r + '/(B' + r + '*1000)', { fmt: '0.00%' }); var Sr = 'IF(ISNUMBER(K' + r + '),K' + r + ',C' + r + ')'; dat(ws.getCell(r, 5), '=IF(' + Sr + '<10,1,IF(' + Sr + '<50,2,IF(' + Sr + '<75,3,4)))', { fmt: '0' });
      dat(ws.getCell(r, 6), x.canh, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 7), x.dung, { nhap: true, fmt: '0.0' });
      dat(ws.getCell(r, 8), KL('C' + r + '<=' + gh), { fmt: '@', dam: true }); dat(ws.getCell(r, 9), '=IF(ISNUMBER(G' + r + '),IF(G' + r + '<=' + gh + ',"hợp lý","vượt [δ]"),"–")', { fmt: '@' });
      dat(ws.getCell(r, 10), '=IF(ISNUMBER(F' + r + '),IF(C' + r + '<=F' + r + ',"hợp lý","đã vượt"),"–")', { fmt: '@' });
      if (x.Sv !== null) dat(ws.getCell(r, 11), x.Sv, { nhap: true, fmt: '0.0' });
      dat(ws.getCell(r, 12), '=IF(ISNUMBER(K' + r + '),IF(K' + r + '<=' + sg + ',"ĐẠT","KHÔNG ĐẠT"),"–")', { fmt: '@', dam: true }); r++;
    });
    var b = r - 1; r++;
    var hs = thamSo(ws, r++, 'Ux lớn nhất / [δ]', '=MAX(C' + a + ':C' + b + ')/' + gh, { dam: true }), kl = thamSo(ws, r++, 'Kết luận', KL('MAX(C' + a + ':C' + b + ')<=' + gh), { fmt: '@', dam: true }), g1 = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
    var ra = [{ gh: false, mc: 'Tường vây', ma: 'Ux', ten: 'Chuyển vị tường lớn nhất / [δ] = H/' + kq.mau + ' (' + kq.max.ten + ')', fs: S + hs, fsYc: S + g1, dat: S + kl }];
    if (kq.coSv) {
      var hs2 = thamSo(ws, r++, 'Sv lớn nhất / [Sv]', '=MAX(K' + a + ':K' + b + ')/' + sg, { dam: true }), kl2 = thamSo(ws, r++, 'Kết luận lún mặt đất', KL('MAX(K' + a + ':K' + b + ')<=' + sg), { fmt: '@', dam: true });
      ra.push({ gh: false, mc: 'Lân cận', ma: 'Sv', ten: 'Lún mặt đất lớn nhất / [Sv] = ' + kq.svGh + ' mm (' + kq.maxSv.ten + ')', fs: S + hs2, fsYc: S + g1, dat: S + kl2 });
    }
    return ra;
  }

  function wordChuyenVi(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    ra.push(w.doan('Chuyển vị ngang tường vây theo từng giai đoạn đào (PLAXIS) so với giới hạn [δ] = H/' + kq.mau + ' = ' + f(kq.gh, 1) + ' mm (H = ' + st.Hmax + ' m). Mức độ ảnh hưởng tới công trình lân cận phân loại theo Rankin (1988) với Smax ' + (kq.coSv ? 'là lún mặt đất Sv từ PLAXIS, giới hạn [Sv] = ' + kq.svGh + ' mm' : 'lấy bằng Ux tường (thận trọng)') + '; phạm vi 0,15 %H – 1 %H là thường gặp với hố đào sâu có tường vây (Long 2001; Hung & Phienwej 2015).'));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Chuyển vị tường và ngưỡng quan trắc'));
    if (kq.coSv) ra.push(w.bangDayDu(['Giai đoạn', 'H (m)', 'Ux (mm)', '%H', 'Sv (mm)', 'Rankin (theo Sv)', 'Cảnh báo / dừng', 'Ux ≤ [δ]', 'Sv ≤ ' + kq.svGh], kq.rows.map(function (x) {
      return [x.ten, f(x.H, 1), f(x.Ux, 2), f(x.pH, 2) + '%', x.Sv !== null ? f(x.Sv, 1) : '–', x.rankin.cap + ' – ' + x.rankin.ten, (num(x.canh) ? f(x.canh, 0) : '–') + ' / ' + (num(x.dung) ? f(x.dung, 0) : '–'), x.datGh ? 'ĐẠT' : 'KHÔNG ĐẠT', x.datSv === null ? '–' : x.datSv ? 'ĐẠT' : 'KHÔNG ĐẠT'];
    }), [2000, 600, 800, 700, 700, 1700, 1000, 800, 938], { canhTrai: [0, 5], co: 18 }));
    else ra.push(w.bangDayDu(['Giai đoạn', 'H (m)', 'Ux (mm)', '%H', 'Rankin', 'Cảnh báo (mm)', 'Dừng (mm)', 'Ux ≤ [δ]'], kq.rows.map(function (x) {
      return [x.ten, f(x.H, 1), f(x.Ux, 2), f(x.pH, 2) + '%', x.rankin.cap + ' – ' + x.rankin.ten, num(x.canh) ? f(x.canh, 0) : '–', num(x.dung) ? f(x.dung, 0) : '–', x.datGh ? 'ĐẠT' : 'KHÔNG ĐẠT'];
    }), [2200, 700, 900, 800, 1900, 1000, 900, 838], { canhTrai: [0, 4], co: 18 }));
    kq.rows.forEach(function (x) {
      if (x.nguongHop === false) ra.push(w.doan('Lưu ý: ngưỡng dừng giai đoạn "' + x.ten + '" = ' + f(x.dung, 1) + ' mm lớn hơn [δ] = ' + f(kq.gh, 1) + ' mm – đề nghị điều chỉnh ngưỡng.', { color: 'C00000' }));
      if (x.canhHop === false) ra.push(w.doan('Lưu ý: Ux tính giai đoạn "' + x.ten + '" = ' + f(x.Ux, 2) + ' mm đã vượt ngưỡng cảnh báo ' + f(x.canh, 1) + ' mm.', { color: 'C00000' }));
    });
    var datUx = kq.rows.every(function (x) { return x.datGh; });
    ra.push(w.doan('Ux lớn nhất = ' + f(kq.max.Ux, 2) + ' mm (' + kq.max.ten + ') ' + (datUx ? '≤' : '>') + ' [δ] = ' + f(kq.gh, 1) + ' mm: ' + (datUx ? 'ĐẠT' : 'KHÔNG ĐẠT') + '; ' + f(kq.max.pH, 2) + ' %H, Rankin cấp ' + kq.max.rankin.cap + ' – ' + kq.max.rankin.ten + '.', { bold: true }));
    if (kq.coSv) ra.push(w.doan('Lún mặt đất xung quanh lớn nhất Sv = ' + f(kq.maxSv.Sv, 1) + ' mm (' + kq.maxSv.ten + ') ' + (kq.maxSv.Sv <= kq.svGh ? '≤' : '>') + ' [Sv] = ' + kq.svGh + ' mm: ' + (kq.rows.every(function (x) { return x.datSv !== false; }) ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
    return ra;
  }

  // ======================= LIÊN KẾT – NỐI KINGPOST (BCTT) =======================
  function sheetLienKetBctt(wb, st, kq) {
    var ws = wb.addWorksheet('Lien ket KP BCTT'), S = "'Lien ket KP BCTT'!", out = [];
    dau(ws, 'LIÊN KẾT KINGPOST VỚI CỌC, VỚI SÀN VÀ MỐI NỐI (THEO BẢNG THẨM TRA)', '[N]vb = fvb·γb·πd²/4; [N]cb = fcb·γb·d·Σt; PRd(1) = 0,8fu·πd²/4/γv; PRd(2) = 0,29αd²√(fck·Ecm)/γv. Chữ xanh: số liệu nhập.', [36, 12, 12, 12, 12, 12, 12, 12, 12, 12]);
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var L = HAM.calc.lienKet, r = 3, c = st.coc, s = st.san, n = st.noi;
    var tong = function (a, b, cot, ten, ma, mc, x) {
      var hs = thamSo(ws, r++, 'Hệ số lớn nhất', '=MAX(' + cot + a + ':' + cot + b + ')', { dam: true }), kl = thamSo(ws, r++, 'Kết luận', '=IF(MAX(' + cot + a + ':' + cot + b + ')<=1,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }), g = thamSo(ws, r++, 'Giới hạn', 1, { fmt: '0' });
      out.push({ gh: true, mc: mc, ma: ma, ten: ten + ' (' + x + ')', fs: S + hs, fsYc: S + g, dat: S + kl }); r++;
    };
    if (kq.coc.dong.length) {
      khoi(ws, r++, 'A. KINGPOST – CỌC NHỒI (ĐINH CHỐNG CẮT)', 10);
      var d = thamSo(ws, r++, 'd (mm)', c.d, { nhap: true, fmt: '0' }), hh = thamSo(ws, r++, 'hsc (mm)', c.h, { nhap: true, fmt: '0' }), fu = thamSo(ws, r++, 'fu (MPa)', c.fu, { nhap: true, fmt: '0' }), fck = thamSo(ws, r++, 'fck (MPa)', c.fck, { nhap: true, fmt: '0' });
      var E = thamSo(ws, r++, 'Ecm (MPa)', c.Ecm, { nhap: true, fmt: '0' }), gv = thamSo(ws, r++, 'γv', c.gv, { nhap: true, fmt: '0.00' }), nn = thamSo(ws, r++, 'Số đinh n', c.n, { nhap: true, fmt: '0' });
      var al = thamSo(ws, r++, 'α', '=IF(' + hh + '/' + d + '>4,1,0.2*(' + hh + '/' + d + '+1))', { fmt: '0.000' });
      var p1 = thamSo(ws, r++, 'PRd(1) (kN)', '=0.8*' + fu + '*PI()*' + d + '^2/4/' + gv + '/1000', { fmt: '0.00' }), p2 = thamSo(ws, r++, 'PRd(2) (kN)', '=0.29*' + al + '*' + d + '^2*SQRT(' + fck + '*' + E + ')/' + gv + '/1000', { fmt: '0.00' });
      var RR = thamSo(ws, r++, 'n·PRd (kN)', '=' + nn + '*MIN(' + p1 + ',' + p2 + ')', { fmt: '0.0', dam: true });
      tieuDeCot(ws, r++, ['Kingpost', 'Fp (kN)', 'Fp/n·PRd', 'Kết luận']); var a = r;
      kq.coc.dong.forEach(function (x) { ws.getCell(r, 1).value = x.ten; dat(ws.getCell(r, 2), x.Fp, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 3), '=ABS(B' + r + ')/' + RR); dat(ws.getCell(r, 4), KL('C' + r + '<=1'), { fmt: '@', dam: true }); r++; });
      var b = r - 1; r++; tong(a, b, 'C', 'Đinh chống cắt kingpost – cọc: Fp / n·PRd', 'KP-cọc', 'Liên kết', kq.mxCoc.ten);
    }
    if (kq.san.length) {
      khoi(ws, r++, 'B. KINGPOST – SÀN', 10);
      var gc = thamSo(ws, r++, 'γc', s.gc, { nhap: true, fmt: '0.00' }), gb = thamSo(ws, r++, 'γb', s.gb, { nhap: true, fmt: '0.00' });
      var bd = thamSo(ws, r++, 'Bu lông d (mm)', s.bl.d, { nhap: true, fmt: '0' }), bf = thamSo(ws, r++, 'Bu lông fvb (cấp ' + s.bl.cap + ', MPa)', L.FVB[s.bl.cap], { nhap: true, fmt: '0' }), bc = thamSo(ws, r++, 'Bu lông fcb (MPa)', s.bl.fcb, { nhap: true, fmt: '0' }), bt = thamSo(ws, r++, 'Bu lông Σt min (mm)', s.bl.tmin, { nhap: true, fmt: '0' });
      var Nb = thamSo(ws, r++, '[N]bl = min(fvb·γb·πd²/4; fcb·γb·d·Σt) (kN)', '=MIN(' + bf + '*' + gb + '*PI()*' + bd + '^2/4,' + bc + '*' + gb + '*' + bd + '*' + bt + ')/1000', { fmt: '0.00' });
      var dd = thamSo(ws, r++, 'Đinh d (mm)', s.dinh.d, { nhap: true, fmt: '0' }), df = thamSo(ws, r++, 'Đinh fvb (MPa)', s.dinh.fvb, { nhap: true, fmt: '0' }), dc = thamSo(ws, r++, 'Đinh fcb (MPa)', s.dinh.fcb, { nhap: true, fmt: '0' }), dt = thamSo(ws, r++, 'Đinh Σt min (mm)', s.dinh.tmin, { nhap: true, fmt: '0' });
      var Nd = thamSo(ws, r++, '[N]đinh (kN)', '=MIN(' + df + '*' + gb + '*PI()*' + dd + '^2/4,' + dc + '*' + gb + '*' + dd + '*' + dt + ')/1000', { fmt: '0.00' });
      var sf = thamSo(ws, r++, 'fck (MPa)', s.fck, { nhap: true, fmt: '0' }), sE = thamSo(ws, r++, 'Ecm (MPa)', s.Ecm, { nhap: true, fmt: '0' }), sg = thamSo(ws, r++, 'γv', s.gv, { nhap: true, fmt: '0.00' });
      var P2 = thamSo(ws, r++, 'PRd(2) (kN)', '=0.29*' + dd + '^2*SQRT(' + sf + '*' + sE + ')/' + sg + '/1000', { fmt: '0.00' });
      tieuDeCot(ws, r++, ['Sàn', 'Vmax (kN)', 'n1 bu lông', 'n2 đinh', '[T]1', '[T]2', '[T]1+[T]2', '(n1+n2)·PRd(2)', 'Hệ số', 'Kết luận']); var a2 = r;
      kq.san.forEach(function (x) {
        ws.getCell(r, 1).value = x.ten; dat(ws.getCell(r, 2), x.in.V, { nhap: true, fmt: '0' }); dat(ws.getCell(r, 3), x.in.n1, { nhap: true, fmt: '0' }); dat(ws.getCell(r, 4), x.in.n2, { nhap: true, fmt: '0' });
        dat(ws.getCell(r, 5), '=' + gc + '*C' + r + '*' + Nb, { fmt: '0.0' }); dat(ws.getCell(r, 6), '=' + gc + '*D' + r + '*' + Nd, { fmt: '0.0' }); dat(ws.getCell(r, 7), '=E' + r + '+F' + r, { fmt: '0.0' });
        dat(ws.getCell(r, 8), '=(C' + r + '+D' + r + ')*' + P2, { fmt: '0.0' }); dat(ws.getCell(r, 9), '=MAX(ABS(B' + r + ')/G' + r + ',ABS(B' + r + ')/H' + r + ')'); dat(ws.getCell(r, 10), KL('I' + r + '<=1'), { fmt: '@', dam: true }); r++;
      });
      var b2 = r - 1; r++; tong(a2, b2, 'I', 'Liên kết kingpost – sàn', 'KP-sàn', 'Liên kết', kq.mxSan.ten);
    }
    if (kq.noi.dong.length) {
      khoi(ws, r++, 'C. NỐI KINGPOST BẰNG BU LÔNG', 10);
      var h = thamSo(ws, r++, 'h (m)', n.h, { nhap: true, fmt: '0.000' }), bb = thamSo(ws, r++, 'b (m)', n.b, { nhap: true, fmt: '0.000' }), aa = thamSo(ws, r++, 'a (m)', n.a, { nhap: true, fmt: '0.000' });
      var n1 = thamSo(ws, r++, 'n1 bu lông bụng', n.n1, { nhap: true, fmt: '0' }), n2 = thamSo(ws, r++, 'n2 bu lông một bên cánh', n.n2, { nhap: true, fmt: '0' }), g = thamSo(ws, r++, 'γb', n.gb, { nhap: true, fmt: '0.00' });
      var blk = function (o, ten) {
        var dd2 = thamSo(ws, r++, ten + ': d (mm)', o.d, { nhap: true, fmt: '0' }), ff = thamSo(ws, r++, ten + ': fvb (cấp ' + o.cap + ')', L.FVB[o.cap], { nhap: true, fmt: '0' }), fc = thamSo(ws, r++, ten + ': fcb', o.fcb, { nhap: true, fmt: '0' }), tt = thamSo(ws, r++, ten + ': Σt min', o.tmin, { nhap: true, fmt: '0' });
        return thamSo(ws, r++, ten + ': [N]min (kN)', '=MIN(' + ff + '*' + g + '*PI()*' + dd2 + '^2/4,' + fc + '*' + g + '*' + dd2 + '*' + tt + ')/1000', { fmt: '0.00', dam: true });
      };
      var NC = blk(n.blC, 'Bu lông cánh'), NB = blk(n.blB, 'Bu lông bụng');
      tieuDeCot(ws, r++, ['Cột / trạm', 'M2', 'M3', 'V2', 'V3', 'N1 = [M3/h + M2/(b−2a)]/n2', 'N1/[N]', 'N2 = √(V2²+V3²)/n1', 'N2/[N]', 'Kết luận']); var a3 = r;
      kq.noi.dong.forEach(function (x) {
        ws.getCell(r, 1).value = x.ten; ['M2', 'M3', 'V2', 'V3'].forEach(function (k, j) { dat(ws.getCell(r, 2 + j), x.in[k] || 0, { nhap: true, fmt: '0.0' }); });
        dat(ws.getCell(r, 6), '=(ABS(C' + r + ')/' + h + '+ABS(B' + r + ')/(' + bb + '-2*' + aa + '))/' + n2, { fmt: '0.0' }); dat(ws.getCell(r, 7), '=F' + r + '/' + NC, { fmt: '0%' });
        dat(ws.getCell(r, 8), '=SQRT(D' + r + '^2+E' + r + '^2)/' + n1, { fmt: '0.0' }); dat(ws.getCell(r, 9), '=H' + r + '/' + NB, { fmt: '0%' });
        dat(ws.getCell(r, 10), KL('AND(G' + r + '<=1,I' + r + '<=1)'), { fmt: '@', dam: true }); dat(ws.getCell(r, 11), '=MAX(G' + r + ',I' + r + ')'); r++;
      });
      var b3 = r - 1; r++; tong(a3, b3, 'K', 'Nối kingpost bu lông', 'Nối', 'Liên kết', kq.mxNoi.ten);
    }
    return out;
  }

  function wordLienKetBctt(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1)), kl = function (d) { return d ? 'ĐẠT' : 'KHÔNG ĐẠT'; }, m = 0;
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    if (kq.coc.dong.length) {
      ra = ra.concat(w.tieuDeSo(o.so + '.' + (++m) + '. Liên kết kingpost với cọc nhồi', 2));
      ra.push(w.doan('Đinh chống cắt Ø' + st.coc.d + ', hsc = ' + st.coc.h + ' mm, fu = ' + st.coc.fu + ' MPa; bê tông fck = ' + st.coc.fck + ' MPa, Ecm = ' + st.coc.Ecm + ' MPa, γv = ' + st.coc.gv + '. PRd(1) = 0,8fu·πd²/4/γv = ' + f(kq.coc.prd.p1, 2) + ' kN; PRd(2) = 0,29αd²√(fck·Ecm)/γv = ' + f(kq.coc.prd.p2, 2) + ' kN; n·PRd = ' + st.coc.n + '×' + f(kq.coc.prd.PRd, 2) + ' = ' + f(kq.coc.R, 1) + ' kN.'));
      ra.push(w.bangDayDu(['Kingpost', 'Fp (kN)', 'n·PRd (kN)', 'Hệ số', 'Kết luận'], kq.coc.dong.map(function (x) { return [x.ten, f(x.Fp, 0), f(kq.coc.R, 0), f(x.heSoSd, 3), kl(x.dat)]; }), [2400, 1600, 1600, 1600, 1838], { canhTrai: [0], co: 20 }));
    }
    if (kq.san.length) {
      ra = ra.concat(w.tieuDeSo(o.so + '.' + (++m) + '. Liên kết kingpost với sàn', 2));
      var s0 = kq.san[0];
      ra.push(w.doan('Bu lông Ø' + st.san.bl.d + ' cấp ' + st.san.bl.cap + ': [N]bl = min(' + f(s0.bl.Nvb, 2) + '; ' + f(s0.bl.Ncb, 2) + ') = ' + f(s0.bl.Nmin, 2) + ' kN. Đinh Ø' + st.san.dinh.d + ' làm việc như bu lông 4.8: [N]đinh = min(' + f(s0.dinh.Nvb, 2) + '; ' + f(s0.dinh.Ncb, 2) + ') = ' + f(s0.dinh.Nmin, 2) + ' kN. Phá hoại bê tông: PRd(2) = ' + f(s0.PRd2, 2) + ' kN/chiếc.'));
      ra.push(w.bangDayDu(['Sàn', 'Vmax (kN)', '[T]1 + [T]2 (kN)', '(n1+n2)·PRd(2) (kN)', 'Hệ số', 'Kết luận'], kq.san.map(function (x) { return [x.ten, f(x.in.V, 0), f(x.T1, 0) + ' + ' + f(x.T2, 0) + ' = ' + f(x.T, 0), f(x.Vbt, 0), f(x.heSoSd, 3), kl(x.dat)]; }), [1800, 1100, 2000, 1800, 1100, 1238], { canhTrai: [0], co: 20 }));
    }
    if (kq.noi.dong.length) {
      ra = ra.concat(w.tieuDeSo(o.so + '.' + (++m) + '. Nối kingpost bằng bu lông', 2));
      ra.push(w.doan('Bu lông cánh: [N] = ' + f(kq.noi.bc.Nmin, 2) + ' kN; bu lông bụng: [N] = ' + f(kq.noi.bb.Nmin, 2) + ' kN. N1 = [M3/h + M2/(b − 2a)]/n2 với h = ' + st.noi.h + ' m, b = ' + st.noi.b + ' m, a = ' + st.noi.a + ' m, n2 = ' + st.noi.n2 + '; N2 = √(V2² + V3²)/n1, n1 = ' + st.noi.n1 + '.'));
      ra.push(w.bangDayDu(['Cột / trạm', 'M2', 'M3', 'V2', 'V3', 'N1 (kN)', 'N1/[N]', 'N2 (kN)', 'N2/[N]', 'KL'], kq.noi.dong.map(function (x) {
        return [x.ten, f(x.in.M2 || 0, 0), f(x.in.M3 || 0, 0), f(x.in.V2 || 0, 0), f(x.in.V3 || 0, 0), f(x.N1, 1), f(x.k1 * 100, 0) + '%', f(x.N2, 1), f(x.k2 * 100, 0) + '%', kl(x.dat)];
      }), [1400, 700, 700, 700, 700, 900, 800, 900, 800, 838], { canhTrai: [0], co: 18 }));
    }
    ra.push(w.doan('Kết luận chung: ' + kl(kq.dat) + '.', { bold: true }));
    return ra;
  }

  HAM.xuat.sheetCoc = sheetCoc; HAM.xuat.wordCoc = wordCoc; HAM.xuat.sheetGiaCuong = sheetGiaCuong; HAM.xuat.wordGiaCuong = wordGiaCuong;
  HAM.xuat.sheetChuyenVi = sheetChuyenVi; HAM.xuat.wordChuyenVi = wordChuyenVi; HAM.xuat.sheetLienKetBctt = sheetLienKetBctt; HAM.xuat.wordLienKetBctt = wordLienKetBctt;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
