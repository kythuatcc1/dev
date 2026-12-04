// Word và Excel (công thức sống) của các bài: Liên kết kingpost · Chọc thủng theo bảng PMH.
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function dat(c, v, o) {
    o = o || {};
    if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined || (typeof v === 'number' && !isFinite(v)) ? null : v;
    c.font = { color: { argb: o.nhap ? CHU_NHAP : 'FF000000' }, bold: !!o.dam }; c.numFmt = o.fmt || '0.000';
  }
  function dau(ws, tieuDe, ghiChu, rong) { rong.forEach(function (w, j) { ws.getColumn(j + 1).width = w; }); ws.getCell('A1').value = tieuDe; ws.getCell('A1').font = { bold: true, size: 13 }; ws.getCell('A2').value = ghiChu; ws.getCell('A2').font = { italic: true }; }
  function khoi(ws, r, txt, n) { ws.getCell(r, 1).value = txt; for (var j = 1; j <= n; j++) { var c = ws.getCell(r, j); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; } }

  // ---------- Excel: liên kết kingpost ----------
  function sheetLienKet(wb, st, kq) {
    var ws = wb.addWorksheet('Lien ket KP'), L = HAM.calc.lienKet, r = 4, R = {};
    dau(ws, 'KIỂM TRA LIÊN KẾT KINGPOST', 'Công thức theo các bảng tính CC1 (liên kết với sàn T1, nối bu lông H350, kingpost – cọc nhồi). Chữ xanh: số liệu nhập.', [58, 12, 16, 12, 4, 10, 10, 10, 10, 10, 10, 10]);
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu để lập bảng tính.'; return []; }
    // bảng tra (cột F..L)
    ws.getCell('F3').value = 'Cấp'; ws.getCell('F4').value = 'fvb'; ws.getCell('F5').value = 'ftb';
    L.CAP.forEach(function (c, j) { ws.getCell(3, 7 + j).value = c; ws.getCell(4, 7 + j).value = L.FVB[c]; ws.getCell(5, 7 + j).value = L.FTB[c]; });
    ws.getCell('F7').value = 'd'; ws.getCell('F8').value = 'Abn (cm²)'; Object.keys(L.ABN).forEach(function (d, j) { ws.getCell(7, 7 + j).value = Number(d); ws.getCell(8, 7 + j).value = L.ABN[d]; });
    ws.getCell('F10').value = 'Que hàn'; ws.getCell('F11').value = 'fw (daN/cm²)'; Object.keys(L.QUE_HAN).forEach(function (q, j) { ws.getCell(10, 7 + j).value = q; ws.getCell(11, 7 + j).value = L.QUE_HAN[q]; });
    var capR = '$G$3:$M$3', fvR = '$G$4:$M$4', ftR = '$G$5:$M$5', dR = '$G$7:$M$7', abR = '$G$8:$M$8', qR = '$G$10:$I$10', fwR = '$G$11:$I$11';
    var g = function (k, nhan, v, dv, nhap, fmt) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 3), v, { nhap: nhap, fmt: fmt || '0.00' }); ws.getCell(r, 4).value = dv || ''; R[k] = '$C$' + r; r++; };
    var kl = function (k, nhan, f) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 3), f, { fmt: '@', dam: true }); R[k] = '$C$' + r; r++; };
    var sub = function (t) { r++; khoi(ws, r++, t, 4); };
    var X = function (s, p) { return s.replace(/\{(\w+)\}/g, function (m, k) { return R[p ? p + k : k]; }); };
    var ip = function (p, o, ks, nhanMap) { ks.forEach(function (k) { g(p + k, nhanMap[k][0], o[k], nhanMap[k][1], true, nhanMap[k][2]); }); };
    var bulong = function (p, o, kieu) {
      var cap = ws.getCell(r, 3); g(p + 'cap', 'Cấp độ bền bu lông', String(o.cap), '', true, '@'); g(p + 'd', 'Đường kính d', o.d, 'mm', true, '0');
      g(p + 'gb', 'Hệ số điều kiện làm việc γb', o.gb, '', true); g(p + 'nv', 'Số mặt cắt nv', o.nv == null ? 1 : o.nv, '', true, '0');
      g(p + 'fvb', 'fvb', '=INDEX(' + fvR + ',MATCH(' + R[p + 'cap'] + ',' + capR + ',0))', 'MPa', false, '0'); g(p + 'ftb', 'ftb', '=INDEX(' + ftR + ',MATCH(' + R[p + 'cap'] + ',' + capR + ',0))', 'MPa', false, '0');
      g(p + 'Abn', 'Abn', '=INDEX(' + abR + ',MATCH(' + R[p + 'd'] + ',' + dR + ',0))*100', 'mm²', false, '0');
      g(p + 'Nvb', '[N]vb = fvb·γb·A·nv', '=' + R[p + 'fvb'] + '*' + R[p + 'gb'] + '*PI()*' + R[p + 'd'] + '^2/4*' + R[p + 'nv'] + '/1000', 'kN', false);
      if (kieu === 'keo') { g(p + 'Ntb', '[N]tb = ftb·Abn', '=' + R[p + 'ftb'] + '*' + R[p + 'Abn'] + '/1000', 'kN', false); g(p + 'Nmin', '[N]min = min([N]vb, [N]tb)', '=MIN(' + R[p + 'Nvb'] + ',' + R[p + 'Ntb'] + ')', 'kN', false); }
      else { g(p + 'fcb', 'Cường độ ép mặt fcb', o.fcb, 'MPa', true, '0'); g(p + 'tmin', 'Bề dày nhỏ nhất ép mặt (Σt)min', o.tmin, 'mm', true, '0'); g(p + 'Ncb', '[N]cb = fcb·d·(Σt)min·γb', '=' + R[p + 'fcb'] + '*' + R[p + 'd'] + '*' + R[p + 'tmin'] + '*' + R[p + 'gb'] + '/1000', 'kN', false); g(p + 'Nmin', '[N]min = min([N]vb, [N]cb)', '=MIN(' + R[p + 'Nvb'] + ',' + R[p + 'Ncb'] + ')', 'kN', false); }
    };
    khoi(ws, 3, 'A. LIÊN KẾT KINGPOST VỚI SÀN T1', 4);
    g('Nmax', 'Lực dọc lớn nhất Nmax', st.Nmax, 'kN', true, '0');
    sub('Bu lông'); bulong('s_', st.bl, 'keo'); g('s_n', 'Số bu lông n', st.bl.n, 'con', true, '0'); g('s_Nbl', '[N]bl = n·[N]min', '=' + R.s_n + '*' + R.s_Nmin, 'kN', false, '0.0');
    sub('Đinh chống cắt (Eurocode 4 tham khảo; TCVN dùng để cộng)'); var D = st.dinh;
    g('d_d', 'Đường kính đinh d', D.d, 'mm', true, '0'); g('d_h', 'Chiều cao đinh hsc', D.hsc, 'mm', true, '0'); g('d_fu', 'fu', D.fu, 'MPa', true, '0'); g('d_fck', 'fck bê tông', D.fck, 'MPa', true, '0'); g('d_Ecm', 'Ecm', D.Ecm, 'MPa', true, '0'); g('d_gv', 'γv', D.gv, '', true); g('d_gb', 'γb', D.gb, '', true); g('d_nv', 'nv', D.nv, '', true, '0'); g('d_n', 'Số đinh', D.n, 'con', true, '0');
    g('d_A', 'A = π·d²/4', '=PI()*' + R.d_d + '^2/4', 'mm²', false);
    g('d_al', 'α (hiệu chỉnh theo bảng Excel: 0,2·hsc/d + 1 khi 3 ≤ hsc/d ≤ 4)', '=IF(AND(' + R.d_h + '/' + R.d_d + '>=3,' + R.d_h + '/' + R.d_d + '<=4),0.2*' + R.d_h + '/' + R.d_d + '+1,1)', '', false);
    g('d_P1', 'PRd(1) = 0,8·fu·A/γv', '=0.8*' + R.d_fu + '*' + R.d_A + '/' + R.d_gv + '/1000', 'kN', false); g('d_P2', 'PRd(2) = 0,29·α·d²·√(fck·Ecm)/γv', '=0.29*' + R.d_al + '*' + R.d_d + '^2*SQRT(' + R.d_fck + '*' + R.d_Ecm + ')/' + R.d_gv + '/1000', 'kN', false);
    g('d_PRd', 'PRd = min (tham khảo EC4)', '=MIN(' + R.d_P1 + ',' + R.d_P2 + ')', 'kN', false);
    g('d_fvb', 'fvb = 0,38·fu', '=0.38*' + R.d_fu, 'MPa', false, '0.0'); g('d_ftb', 'ftb = 0,42·fu', '=0.42*' + R.d_fu, 'MPa', false, '0.0');
    g('d_Nvb', '[N]vb = fvb·γb·A·nv', '=' + R.d_fvb + '*' + R.d_gb + '*' + R.d_A + '*' + R.d_nv + '/1000', 'kN', false); g('d_Ntb', '[N]tb = ftb·A', '=' + R.d_ftb + '*' + R.d_A + '/1000', 'kN', false);
    g('d_Nmin', '[N]min = min([N]vb, [N]tb)', '=MIN(' + R.d_Nvb + ',' + R.d_Ntb + ')', 'kN', false); g('d_Nss', '[N]ss = n·[N]min', '=' + R.d_n + '*' + R.d_Nmin, 'kN', false, '0.0');
    sub('Tổng hợp liên kết sàn'); g('tong', '[N]bl + [N]ss', '=' + R.s_Nbl + '+' + R.d_Nss, 'kN', false, '0.0'); g('hsT', 'Hệ số sử dụng Nmax/([N]bl + [N]ss)', '=' + R.Nmax + '/' + R.tong, '', false); kl('klT', 'Kết luận', '=IF(' + R.tong + '>' + R.Nmax + ',"ĐẠT","KHÔNG ĐẠT")');
    sub('Đường hàn đinh vào kingpost'); var H = st.han;
    g('h_q', 'Loại que hàn', H.que, '', true, '@'); g('h_hf', 'hf', H.hf, 'mm', true, '0'); g('h_fu', 'fu thép kingpost', H.fu, 'MPa', true, '0'); g('h_bf', 'βf', H.bf, '', true); g('h_bs', 'βs', H.bs, '', true); g('h_gc', 'γc', H.gc, '', true);
    g('h_fwf', 'fwf', '=INDEX(' + fwR + ',MATCH(' + R.h_q + ',' + qR + ',0))/10', 'MPa', false, '0'); g('h_fws', 'fws = 0,45·fu', '=0.45*' + R.h_fu, 'MPa', false, '0.0'); g('h_lw', 'lw = π·d', '=PI()*' + R.d_d, 'mm', false, '0.0');
    g('h_Awf', 'Awf = βf·hf·lw', '=' + R.h_bf + '*' + R.h_hf + '*' + R.h_lw, 'mm²', false, '0.0'); g('h_Aws', 'Aws = βs·hf·lw', '=' + R.h_bs + '*' + R.h_hf + '*' + R.h_lw, 'mm²', false, '0.0');
    g('h_twf', 'τwf = [N]min,đinh/Awf', '=' + R.d_Nmin + '/' + R.h_Awf + '*1000', 'MPa', false, '0.0'); g('h_tws', 'τws = [N]min,đinh/Aws', '=' + R.d_Nmin + '/' + R.h_Aws + '*1000', 'MPa', false, '0.0');
    g('h_gf', 'γc·fwf', '=' + R.h_gc + '*' + R.h_fwf, 'MPa', false, '0.0'); g('h_gs', 'γc·fws', '=' + R.h_gc + '*' + R.h_fws, 'MPa', false, '0.0');
    g('hsH', 'Hệ số sử dụng lớn nhất τ/(γc·fw)', '=MAX(' + R.h_twf + '/' + R.h_gf + ',' + R.h_tws + '/' + R.h_gs + ')', '', false); kl('klH', 'Kết luận', '=IF(AND(' + R.h_twf + '<=' + R.h_gf + ',' + R.h_tws + '<=' + R.h_gs + '),"ĐẠT","KHÔNG ĐẠT")');
    r++; khoi(ws, r++, 'B. NỐI KINGPOST BẰNG BU LÔNG', 4); ws.getCell(r++, 1).value = 'B1. Chịu cắt do lực cắt V'; bulong('c_', st.cat, 'ep');
    g('c_V', 'Lực cắt V', st.cat.V, 'kN', true, '0.0'); g('c_n', 'Số bu lông n', st.cat.n, 'con', true, '0'); g('c_gc', 'γc', st.cat.gc, '', true);
    g('c_V1', 'V1bl = V/n/γc', '=' + R.c_V + '/' + R.c_n + '/' + R.c_gc, 'kN', false); g('hsC', 'Hệ số sử dụng V1bl/[N]min', '=' + R.c_V1 + '/' + R.c_Nmin, '', false); kl('klC', 'Kết luận', '=IF(' + R.c_V1 + '<=' + R.c_Nmin + ',"ĐẠT","KHÔNG ĐẠT")');
    r++; ws.getCell(r++, 1).value = 'B2. Chịu cắt do mô men M'; bulong('m_', st.mom, 'ep');
    g('m_M', 'Mô men M', st.mom.M, 'kN·m', true, '0.0'); g('m_h', 'Khoảng cách hai bản cánh h', st.mom.h, 'mm', true, '0'); g('m_n', 'Số bu lông n', st.mom.n, 'con', true, '0'); g('m_gc', 'γc', st.mom.gc, '', true);
    g('m_V', 'Ngẫu lực V = M/h', '=' + R.m_M + '/' + R.m_h + '*1000', 'kN', false, '0.0'); g('m_V1', 'V1bl = V/n/γc', '=' + R.m_V + '/' + R.m_n + '/' + R.m_gc, 'kN', false); g('hsM', 'Hệ số sử dụng V1bl/[N]min', '=' + R.m_V1 + '/' + R.m_Nmin, '', false); kl('klM', 'Kết luận', '=IF(' + R.m_V1 + '<=' + R.m_Nmin + ',"ĐẠT","KHÔNG ĐẠT")');
    r++; khoi(ws, r++, 'C. LIÊN KẾT KINGPOST VỚI CỌC NHỒI', 4); var K = st.coc;
    g('k_P', 'Lực dọc lớn nhất P', K.P, 'kN', true, '0'); g('k_L', 'Chiều dài kingpost trong cọc L', K.L, 'm', true); g('k_CV', 'Chu vi kingpost', K.CV, 'mm', true, '0'); g('k_nd', 'Số đinh', K.nd, 'con', true, '0'); g('k_dd', 'Đường kính đinh', K.dd, 'mm', true, '0'); g('k_ld', 'Chiều dài đinh', K.ld, 'mm', true, '0');
    g('k_Rbt', 'Rbt bê tông cọc (' + K.betong + ')', kq.Rbt, 'MPa', true); g('k_b', 'β', K.beta, '', true); g('k_g', 'γ', K.gamma, '', true); g('k_k', 'Hệ số an toàn k', K.k, '', true);
    g('k_Pt', 'Chu vi quy đổi của đinh = π·d·l·n·20/(L·1000)', '=PI()*' + R.k_dd + '*' + R.k_ld + '*' + R.k_nd + '*20/(' + R.k_L + '*1000)', 'mm', false, '0.0'); g('k_Pk', 'Chu vi tính toán P = CV + chu vi đinh', '=' + R.k_CV + '+' + R.k_Pt, 'mm', false, '0.0');
    g('k_tau', 'τ = Rbt·β·γ', '=' + R.k_Rbt + '*' + R.k_b + '*' + R.k_g, 'MPa', false); g('k_F', 'F = τ·P·L·k', '=' + R.k_tau + '*' + R.k_Pk + '*' + R.k_L + '*1000*' + R.k_k + '/1000', 'kN', false, '0.0'); g('hsK', 'Hệ số sử dụng P/F', '=' + R.k_P + '/' + R.k_F, '', false); kl('klK', 'Kết luận', '=IF(' + R.k_P + '<=' + R.k_F + ',"ĐẠT","KHÔNG ĐẠT")');
    r++; g('un', 'Giới hạn hệ số sử dụng', 1, '', false, '0');
    var S = "'Lien ket KP'!", t = function (ma, ten, hs, k) { return { gh: true, mc: 'Kingpost', ma: ma, ten: ten, fs: S + R[hs], fsYc: S + R.un, dat: S + R[k] }; };
    return [t('LK sàn', 'Liên kết với sàn T1 – Nmax / ([N]bl + [N]ss)', 'hsT', 'klT'), t('Hàn đinh', 'Đường hàn đinh chống cắt – ứng suất / khả năng', 'hsH', 'klH'), t('Nối cắt', 'Nối bu lông chịu cắt – V1bl / [N]min', 'hsC', 'klC'), t('Nối mô men', 'Nối bu lông chịu mô men – V1bl / [N]min', 'hsM', 'klM'), t('LK cọc', 'Liên kết kingpost – cọc nhồi – P / F', 'hsK', 'klK')];
  }

  // ---------- Excel: PMH ----------
  function sheetPmh(wb, st, kq) {
    var ws = wb.addWorksheet('Choc thung PMH'); dau(ws, 'KIỂM TRA CHỌC THỦNG SÀN THEO LỰC DỌC (BẢNG PMH)', 'Fb = Rbt·um·h0; h0 = h − a0; đơn vị cm; um: Case 1 = 2Cx+2Cy+4h0, Case 2 = +2h0, Case 3, 4 = +3h0. Chữ xanh: số liệu nhập.', [10, 10, 10, 10, 10, 10, 10, 10, 12, 12, 12, 12, 14]);
    var TH = HAM.xuat._toHopRef; if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    khoi(ws, 3, 'VẬT LIỆU', 13); ws.getCell(4, 1).value = 'k (tuổi)'; dat(ws.getCell(4, 4), TH ? '=' + TH.k : 1, { fmt: '0.00' }); ws.getCell(5, 1).value = 'Rbt (' + st.betong + ') × k (MPa)'; dat(ws.getCell(5, 4), '=' + HAM.calc.vatLieu.layBeTong(st.betong).Rbt + '*D4', { fmt: '0.000' });
    var r = 7; khoi(ws, r++, 'TỪNG CỘT', 13); ['Cột', 'Vị trí', 'h (cm)', 'a0 (cm)', 'h0 (cm)', 'Cx (cm)', 'Cy (cm)', 'Case', 'um (cm)', 'P (kN)', 'Fb (kN)', 'P/Fb', 'Kết luận'].forEach(function (t, j) { ws.getCell(r, j + 1).value = t; ws.getCell(r, j + 1).font = { bold: true }; }); r++;
    var a = r; kq.cot.forEach(function (x) {
      var i = x.in; ws.getCell(r, 1).value = x.ten; ws.getCell(r, 2).value = x.vt || '';
      dat(ws.getCell(r, 3), i.h, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 4), i.a0, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 5), '=C' + r + '-D' + r, { fmt: '0.0' }); dat(ws.getCell(r, 6), i.cx, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 7), i.cy, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 8), Number(i.ca), { nhap: true, fmt: '0' });
      dat(ws.getCell(r, 9), '=2*F' + r + '+2*G' + r + '+IF(H' + r + '=1,4,IF(H' + r + '=2,2,3))*E' + r, { fmt: '0' }); dat(ws.getCell(r, 10), i.P, { nhap: true, fmt: '0.0' });
      dat(ws.getCell(r, 11), '=$D$5*I' + r + '*10*E' + r + '*10/1000', { fmt: '0.00' }); dat(ws.getCell(r, 12), '=J' + r + '/K' + r, { dam: true }); dat(ws.getCell(r, 13), '=IF(K' + r + '>J' + r + ',"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); r++;
    });
    var b = r - 1; r++; ws.getCell(r, 1).value = 'Hệ số sử dụng lớn nhất'; dat(ws.getCell(r, 6), '=MAX(L' + a + ':L' + b + ')', { dam: true }); var mx = '$F$' + r; r++;
    ws.getCell(r, 1).value = 'Kết luận'; dat(ws.getCell(r, 6), '=IF(COUNTIF(M' + a + ':M' + b + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); var klc = '$F$' + r; r++;
    ws.getCell(r, 1).value = 'Giới hạn'; dat(ws.getCell(r, 6), 1, { fmt: '0' }); var gh = '$F$' + r, S = "'Choc thung PMH'!";
    return [{ gh: true, mc: 'Sàn', ma: 'PMH', ten: 'Chọc thủng (bảng PMH) – P / Fb lớn nhất', fs: S + mx, fsYc: S + gh, dat: S + klc }];
  }

  // ---------- Word ----------
  function bangRong(w, tieuDe, hang, rong) { return w.bangDayDu(tieuDe, hang, rong, { canhTrai: [0], co: 20 }); }
  function wordLienKet(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1)), kl = function (d) { return d ? 'ĐẠT' : 'KHÔNG ĐẠT'; };
    ra.push(w.doan('Kiểm tra các liên kết của cột kingpost: (A) liên kết với sàn T1 bằng bu lông và đinh chống cắt hàn vào kingpost; (B) nối kingpost bằng bu lông; (C) lực dính bám giữa kingpost và cọc nhồi. Công thức và hệ số theo bảng tính của CC1 (TCVN 5575, TCVN 5574, Eurocode 4 để tham khảo).'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    var s = kq.san, d = st.dinh;
    ra = ra.concat(w.tieuDeSo(o.so + '.1. Liên kết kingpost với sàn T1', 2));
    ra.push(w.doan('Lực dọc lớn nhất Nmax = ' + f(st.Nmax, 0) + ' kN. Khả năng của bu lông [N]bl = n·min([N]vb, [N]tb); đinh chống cắt [N]ss = n·min([N]vb, [N]tb) với fvb = 0,38fu, ftb = 0,42fu (TCVN).'));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Khả năng bu lông và đinh chống cắt'));
    ra.push(bangRong(w, ['Thành phần', '[N]vb (kN)', '[N]tb (kN)', '[N]min (kN)', 'Số lượng', 'Khả năng (kN)'], [
      ['Bu lông Ø' + st.bl.d + ' cấp ' + st.bl.cap, f(s.bl.Nvb, 2), f(s.bl.Ntb, 2), f(s.bl.Nmin, 2), String(st.bl.n), f(s.Nbl, 1)],
      ['Đinh chống cắt Ø' + d.d + ', hsc = ' + d.hsc, f(s.dinh.Nvb, 2), f(s.dinh.Ntb, 2), f(s.dinh.Nmin, 2), String(d.n), f(s.dinh.Nss, 1)]], [2600, 1200, 1200, 1200, 1100, 1338]));
    ra.push(w.doan('Tham khảo Eurocode 4: PRd(1) = 0,8fu·A/γv = ' + f(s.dinh.PRd1, 2) + ' kN; PRd(2) = 0,29αd²√(fck·Ecm)/γv = ' + f(s.dinh.PRd2, 2) + ' kN; PRd = ' + f(s.dinh.PRd, 2) + ' kN/đinh.'));
    ra.push(w.doan('[N]bl + [N]ss = ' + f(s.tong, 1) + ' kN ' + (s.datTong ? '>' : '≤') + ' Nmax = ' + f(st.Nmax, 0) + ' kN: ' + kl(s.datTong) + '.', { bold: true }));
    ra.push(w.doan('Đường hàn đinh vào kingpost (que ' + st.han.que + ', hf = ' + st.han.hf + ' mm, lw = πd = ' + f(s.han.lw, 1) + ' mm): τwf = ' + f(s.han.twf, 1) + ' MPa ' + (s.han.datF ? '≤' : '>') + ' γc·fwf = ' + f(s.han.gfwf, 1) + ' MPa; τws = ' + f(s.han.tws, 1) + ' MPa ' + (s.han.datS ? '≤' : '>') + ' γc·fws = ' + f(s.han.gfws, 1) + ' MPa: ' + kl(s.han.datF && s.han.datS) + '.', { bold: true }));
    ra = ra.concat(w.tieuDeSo(o.so + '.2. Nối kingpost bằng bu lông', 2));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kiểm tra mối nối bu lông'));
    ra.push(bangRong(w, ['Trường hợp', 'Bu lông', '[N]vb (kN)', '[N]cb (kN)', '[N]min (kN)', 'V1bl (kN)', 'Kết luận'], [
      ['Lực cắt V = ' + f(st.cat.V, 1) + ' kN, n = ' + st.cat.n, 'Ø' + st.cat.d + ' ' + st.cat.cap, f(kq.cat.bl.Nvb, 2), f(kq.cat.bl.Ncb, 2), f(kq.cat.bl.Nmin, 2), f(kq.cat.V1, 2), kl(kq.cat.dat)],
      ['Mô men M = ' + f(st.mom.M, 1) + ' kN·m, h = ' + st.mom.h + ' mm, n = ' + st.mom.n, 'Ø' + st.mom.d + ' ' + st.mom.cap, f(kq.mom.bl.Nvb, 2), f(kq.mom.bl.Ncb, 2), f(kq.mom.bl.Nmin, 2), f(kq.mom.V1, 2), kl(kq.mom.dat)]], [2400, 1100, 1000, 1000, 1000, 1000, 1138]));
    ra = ra.concat(w.tieuDeSo(o.so + '.3. Liên kết kingpost với cọc nhồi', 2));
    ra.push(w.doan('Lực dính bám F = τ·P·L·k với τ = β·γ·Rbt = ' + f(kq.coc.tau, 3) + ' MPa (bê tông ' + st.coc.betong + '), chu vi tính toán P = ' + f(kq.coc.Pk, 1) + ' mm, L = ' + st.coc.L + ' m, k = ' + st.coc.k + '. F = ' + f(kq.coc.F, 1) + ' kN ' + (kq.coc.dat ? '≥' : '<') + ' P = ' + f(st.coc.P, 0) + ' kN: ' + kl(kq.coc.dat) + '.', { bold: true }));
    return ra;
  }
  function wordPmh(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    ra.push(w.doan('Kiểm tra chọc thủng sàn theo lực dọc: Fb = Rbt·um·h0 > P, h0 = h − a0, um là chu vi tháp chọc thủng tính theo trường hợp 1–4 của vị trí cột (giữa, biên, góc). Rbt = ' + (kq.loi.length ? '' : f(kq.Rbt, 3)) + ' MPa (bê tông ' + st.betong + ').'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kết quả kiểm tra chọc thủng'));
    ra.push(bangRong(w, ['Cột', 'Vị trí', 'Case', 'h0 (cm)', 'um (cm)', 'P (kN)', 'Fb (kN)', 'P/Fb', 'Kết luận'], kq.cot.map(function (x) { return [x.ten, x.vt || '', String(x.in.ca), f(x.h0, 1), f(x.um, 0), f(x.in.P, 1), f(x.Fb, 2), f(x.heSoSd, 3), x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']; }), [900, 900, 700, 1000, 1000, 1000, 1100, 900, 1138]));
    ra.push(w.doan('Hệ số sử dụng lớn nhất ' + f(kq.nguy.heSoSd, 3) + ' tại cột ' + kq.nguy.ten + ': ' + (kq.dat ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
    return ra;
  }
  HAM.xuat.sheetLienKet = sheetLienKet; HAM.xuat.sheetPmh = sheetPmh; HAM.xuat.wordLienKet = wordLienKet; HAM.xuat.wordPmh = wordPmh;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
