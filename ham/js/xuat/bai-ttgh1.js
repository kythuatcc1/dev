// Word và Excel (công thức sống) của các bài: Tải và tổ hợp · TTGH1 dầm · Chọc thủng kingpost.
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var COT = function (i) { return String.fromCharCode(65 + i); };

  function dauSheet(ws, tieuDe, ghiChu, rong) { (rong || [48, 10, 14, 14, 14, 14, 14, 14, 14, 40]).forEach(function (w, j) { ws.getColumn(j + 1).width = w; }); ws.getCell('A1').value = tieuDe; ws.getCell('A1').font = { bold: true, size: 13 }; ws.getCell('A2').value = ghiChu; ws.getCell('A2').font = { italic: true }; }
  function khoi(ws, r, txt, n) { ws.getCell(r, 1).value = txt; for (var j = 1; j <= (n || 9); j++) { var c = ws.getCell(r, j); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; } }
  function dat(c, v, o) {
    o = o || {};
    if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined || (typeof v === 'number' && !isFinite(v)) ? null : v;
    c.font = { color: { argb: o.nhap ? CHU_NHAP : 'FF000000' }, bold: !!o.dam }; c.numFmt = o.fmt || '0.000';
  }

  // ---------- tải và tổ hợp ----------
  function sheetToHop(wb, st, kq) {
    var ws = wb.addWorksheet('To hop tai'); dauSheet(ws, 'TẢI THI CÔNG, HỆ SỐ TẢI VÀ TỔ HỢP', 'Chữ xanh: số liệu nhập. Các bài TTGH1, chọc thủng dùng γG, γQ, k ở đây.', [52, 14, 14, 16]);
    khoi(ws, 3, 'HỆ SỐ', 4); var R = {}, r = 4;
    [['gG', 'Hệ số vượt tải tĩnh tải', 'γG', st.gammaG], ['gQ', 'Hệ số vượt tải hoạt tải', 'γQ', st.gammaQ], ['psi', 'Tỷ lệ hoạt tải dài hạn', 'ψ', st.psi], ['k', 'Hệ số cường độ bê tông theo tuổi', 'k', st.heSoTuoi]].forEach(function (x) {
      ws.getCell(r, 1).value = x[1]; ws.getCell(r, 2).value = x[2]; dat(ws.getCell(r, 3), num(x[3]) ? x[3] : '', { nhap: true, fmt: '0.00' }); R[x[0]] = "'To hop tai'!$C$" + r; r++;
    });
    r++; khoi(ws, r++, 'TẢI THI CÔNG', 4); ['Tải', 'q (kN/m²)', 'γ', 'q tính toán (kN/m²)'].forEach(function (t, j) { ws.getCell(r, j + 1).value = t; ws.getCell(r, j + 1).font = { bold: true }; }); r++;
    (kq.hang || []).forEach(function (h) { ws.getCell(r, 1).value = h.ten; dat(ws.getCell(r, 2), h.q, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 3), h.gamma, { nhap: true, fmt: '0.00' }); dat(ws.getCell(r, 4), '=B' + r + '*C' + r, { fmt: '0.00' }); r++; });
    r++; ws.getCell(r++, 1).value = 'Tổ hợp cực hạn: γG·TT + γQ·HT · Tiêu chuẩn ngắn hạn: TT + HT · Tiêu chuẩn dài hạn: TT + ψ·HT';
    HAM.xuat._toHopRef = R; return [];
  }

  // ---------- TTGH1 dầm ----------
  function sheetTtgh1(wb, st, kq) {
    var ws = wb.addWorksheet('TTGH1 dam', { views: [{ state: 'frozen', xSplit: 2 }] });
    dauSheet(ws, 'KIỂM TRA TTGH1 – CHỊU UỐN VÀ CHỊU CẮT CỦA DẦM (TCVN 5574:2018 8.1.2, 8.1.3)', 'Số liệu dầm, mô men, lực cắt, cốt dọc lấy từ sheet "TTGH2 dam"; hệ số tải từ sheet "To hop tai". Chữ xanh: số liệu nhập.');
    var Q2 = HAM.xuat._ttgh2Ref, TH = HAM.xuat._toHopRef;
    if (!kq || kq.loi.length || !Q2 || !TH) { ws.getCell('A4').value = 'Chưa đủ số liệu để lập bảng tính.'; return []; }
    return thuc(ws, st, kq, Q2, TH);
  }
  function thuc(ws, st, kq, Q2, TH) {
    var T = "'TTGH2 dam'!", P = {}, r = 4, c0 = kq.tiet[0].uon.c;
    khoi(ws, 3, 'VẬT LIỆU', 4);
    var g = function (ten, nhan, ky, v, dv, nhap, fmt) { ws.getCell(r, 1).value = nhan; ws.getCell(r, 2).value = ky; dat(ws.getCell(r, 3), v, { nhap: nhap, fmt: fmt || '0.00' }); ws.getCell(r, 4).value = dv || ''; P[ten] = '$C$' + r; r++; };
    var kk = c0.heSo;
    g('k', 'Hệ số cường độ bê tông theo tuổi', 'k', '=' + TH.k, '', false);
    g('Rb', 'Rb (đã nhân k)', 'Rb', '=' + (c0.Rb / kk) + '*' + P.k, 'MPa', false); g('Rbt', 'Rbt (đã nhân k)', 'Rbt', '=' + (c0.Rbt / kk) + '*' + P.k, 'MPa', false);
    g('Rs', 'Rs', 'Rs', c0.Rs, 'MPa', true); g('Rsc', 'Rsc', 'Rsc', c0.Rsc, 'MPa', true); g('Rsw', 'Rsw', 'Rsw', c0.Rsw, 'MPa', true); g('Es', 'Es', 'Es', c0.Es, 'MPa', true, '0');
    g('xR', 'ξR = 0,8/(1 + Rs/(Es·εb2)), εb2 = 0,0035', 'ξR', '=0.8/(1+' + P.Rs + '/' + P.Es + '/0.0035)', '', false, '0.0000');
    g('bf', 'Bề rộng cánh chữ T (nhịp, mô men dương)', 'b′f', num(st.bf) ? st.bf : '', 'mm', true, '0'); g('hf', 'Chiều dày cánh', 'h′f', num(st.hf) ? st.hf : '', 'mm', true, '0');
    g('gG', 'Hệ số vượt tải tĩnh tải', 'γG', '=' + TH.gG, '', false); g('gQ', 'Hệ số vượt tải hoạt tải', 'γQ', '=' + TH.gQ, '', false);
    r++; var hdr = r; khoi(ws, r, 'TÍNH THEO TỪNG TIẾT DIỆN', 10); kq.tiet.forEach(function (t, i) { ws.getCell(r, 3 + i).value = t.ten; }); r++;
    var R = {}, col = function (i) { return COT(2 + i); };
    var lien = function (ten, nhan, ky, kyHang, fmt, hs, dv) {   // liên kết tới sheet TTGH2
      R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky;
      kq.tiet.forEach(function (t, i) { dat(ws.getCell(r, 3 + i), '=' + (hs || '') + T + col(i) + Q2.R[kyHang], { fmt: fmt || '0.0' }); }); r++;
    };
    var nhap = function (ten, nhan, ky, lay, fmt, dv) { R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky; kq.tiet.forEach(function (t, i) { dat(ws.getCell(r, 3 + i), lay(i), { nhap: true, fmt: fmt }); }); r++; };
    var ct = function (ten, nhan, ky, mau, fmt, dv, ghi) {
      R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky;
      kq.tiet.forEach(function (t, i) { var c = col(i); dat(ws.getCell(r, 3 + i), '=' + mau.replace(/\[(\w+)\]/g, function (m, k) { return c + R[k]; }).replace(/\$(\w+)/g, function (m, k) { return P[k]; }), { fmt: fmt || '0.000' }); });
      if (ghi) ws.getCell(r, 10).value = ghi; r++;
    };
    ['b', 'h'].forEach(function (k) { R[k] = r; ws.getCell(r, 1).value = k === 'b' ? 'Bề rộng dầm (mm)' : 'Chiều cao dầm (mm)'; ws.getCell(r, 2).value = k; kq.tiet.forEach(function (t, i) { dat(ws.getCell(r, 3 + i), '=' + T + Q2.P[k], { fmt: '0' }); }); r++; });
    lien('a0', 'a0 (thép kéo)', 'a0', 'a0', '0', '', 'mm'); lien('a0p', "a'0 (thép nén)", "a'0", 'a0p', '0', '', 'mm');
    R.As = r; ws.getCell(r, 1).value = 'Diện tích thép kéo (mm²)'; ws.getCell(r, 2).value = 'As'; kq.tiet.forEach(function (t, i) { dat(ws.getCell(r, 3 + i), '=100*' + T + col(i) + Q2.R.As, { fmt: '0.0' }); }); r++;
    R.Ap = r; ws.getCell(r, 1).value = 'Diện tích thép nén (mm²)'; ws.getCell(r, 2).value = "A's"; kq.tiet.forEach(function (t, i) { dat(ws.getCell(r, 3 + i), '=100*' + T + col(i) + Q2.R.Ap, { fmt: '0.0' }); }); r++;
    lien('Mtt', 'Mô men tĩnh tải', 'Mtt', 'Mtt', '0.0', '', 'kN·m'); lien('Mht', 'Mô men hoạt tải', 'Mht', 'Mht', '0.0', '', 'kN·m'); lien('Vtt', 'Lực cắt tĩnh tải', 'Vtt', 'Vtt', '0.0', '', 'kN'); lien('Vht', 'Lực cắt hoạt tải', 'Vht', 'Vht', '0.0', '', 'kN');
    if (st.nguon === 'etabs') { nhap('Mu0', 'Mô men cực hạn (tổ hợp ETABS)', 'M', function (i) { return num(st.tiet[i].Mu) ? st.tiet[i].Mu : ''; }, '0.0', 'kN·m'); nhap('Vu0', 'Lực cắt cực hạn (tổ hợp ETABS)', 'V', function (i) { return num(st.tiet[i].Vu) ? st.tiet[i].Vu : ''; }, '0.0', 'kN'); ct('Mu', 'Mô men tính toán', 'M', '[Mu0]', '0.0', 'kN·m'); ct('Vu', 'Lực cắt tính toán', 'V', '[Vu0]', '0.0', 'kN'); }
    else { ct('Mu', 'Mô men tính toán = γG·Mtt + γQ·Mht', 'M', '$gG*[Mtt]+$gQ*[Mht]', '0.0', 'kN·m'); ct('Vu', 'Lực cắt tính toán = γG·Vtt + γQ·Vht', 'V', '$gG*[Vtt]+$gQ*[Vht]', '0.0', 'kN'); }
    ct('h0', 'Chiều cao làm việc', 'h0', '[h]-[a0]', '0.0', 'mm'); ct('sag', 'Mô men dương (cánh chịu nén)', '', 'IF([Mu]>0,1,0)', '0');
    ct('Tn', 'Xét cánh chữ T', '', 'IF(AND([sag]=1,$bf>[b],$hf>0),1,0)', '0'); ct('web', 'Biên vùng nén trong sườn (36 không thoả)', '', 'IF(AND([Tn]=1,$Rs*[As]>$Rb*$bf*$hf+$Rsc*[Ap]),1,0)', '0');
    ct('bb', 'Bề rộng vùng nén tính toán', 'b', 'IF(AND([Tn]=1,[web]=0),$bf,[b])', '0', 'mm');
    ct('x0', 'Chiều cao vùng nén x (35)/(38)', 'x', 'IF([web]=1,($Rs*[As]-$Rsc*[Ap]-$Rb*($bf-[b])*$hf)/($Rb*[b]),($Rs*[As]-$Rsc*[Ap])/($Rb*[bb]))', '0.0', 'mm');
    ct('x', 'x ≤ ξR·h0', 'x', 'MIN([x0],$xR*[h0])', '0.0', 'mm');
    ct('Mgh', 'Mô men giới hạn Mu (34)/(37)', 'Mu', 'IF([web]=1,($Rb*[b]*[x]*([h0]-[x]/2)+$Rb*($bf-[b])*$hf*([h0]-$hf/2)+$Rsc*[Ap]*([h0]-[a0p]))/1E6,IF(AND([x]<2*[a0p],[Ap]>0),$Rs*[As]*([h0]-[a0p])/1E6,($Rb*[bb]*[x]*([h0]-[x]/2)+$Rsc*[Ap]*([h0]-[a0p]))/1E6))', '0.0', 'kN·m', 'Mu theo TCVN 5574:2018 (34)–(38); x < 2a′ thì Mu = Rs·As·(h0 − a′)');
    ct('rM', 'Hệ số sử dụng M/Mu', '', 'ABS([Mu])/[Mgh]', '0.000'); ct('kM', 'Kết luận uốn', '', 'IF(ABS([Mu])<=[Mgh]+1E-9,"ĐẠT","KHÔNG ĐẠT")', '@');
    // đai
    ['n', 'd', 's'].forEach(function (k) { nhap(k, k === 'n' ? 'Đai: số nhánh' : k === 'd' ? 'Đai: đường kính' : 'Đai: bước', k, function (i) { return num(st.tiet[i][k]) ? st.tiet[i][k] : 0; }, '0', k === 'n' ? '' : 'mm'); });
    ct('Q', 'Lực cắt tính toán Q', 'Q', 'ABS([Vu])*1000', '0', 'N'); ct('Asw', 'Diện tích đai', 'Asw', '[n]*PI()*[d]^2/4', '0.0', 'mm²'); ct('qsw', 'qsw = Rsw·Asw/s (92)', 'qsw', 'IF([s]>0,$Rsw*[Asw]/[s],0)', '0.00', 'N/mm');
    ct('cx', 'Kể đai: qsw ≥ 0,25Rbt·b (96)', '', 'IF([qsw]>=0.25*$Rbt*[b],1,0)', '0');
    ct('Qb1', 'Qb,1 = 0,5Rbt·b·h0 (94)', '', '0.5*$Rbt*[b]*[h0]/1000', '0.0', 'kN'); ct('Qsw1', 'Qsw,1 = qsw·h0 (95)', '', 'IF([cx]=1,[qsw]*[h0]/1000,0)', '0.0', 'kN'); ct('Qu', 'Qb,1 + Qsw,1 (93)', '', '[Qb1]+[Qsw1]', '0.0', 'kN');
    ct('Qmax', 'Qmax = 0,3Rb·b·h0 (88)', '', '0.3*$Rb*[b]*[h0]/1000', '0.0', 'kN'); ct('sMax', 'sw,max = Rbt·b·h0²/Q (98)', '', 'IF([Q]>0,$Rbt*[b]*[h0]^2/[Q],1E+99)', '0', 'mm');
    ct('rQ', 'Hệ số sử dụng Q/(Qb,1 + Qsw,1)', '', '[Q]/1000/[Qu]', '0.000');
    ct('kQ', 'Kết luận cắt', '', 'IF([Q]=0,"–",IF(AND([Q]/1000<=[Qmax],[Q]/1000<=[Qu],OR([cx]=0,[n]*[d]*[s]=0,[s]<=[sMax],[Q]/1000<=[Qb1])),"ĐẠT","KHÔNG ĐẠT"))', '@');
    r++; khoi(ws, r++, 'KẾT QUẢ', 4);
    var S = "'TTGH1 dam'!", kqo = function (nhan, f, fmt) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 3), f, { fmt: fmt, dam: true }); return '$C$' + (r++); };
    var rg = function (k) { return 'C' + R[k] + ':I' + R[k]; };
    var mM = kqo('Hệ số sử dụng uốn lớn nhất M/Mu', '=MAX(' + rg('rM') + ')', '0.000'), mQ = kqo('Hệ số sử dụng cắt lớn nhất Q/Qu', '=MAX(' + rg('rQ') + ')', '0.000');
    var kM = kqo('Kết luận uốn', '=IF(COUNTIF(' + rg('kM') + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', '@'), kQ = kqo('Kết luận cắt', '=IF(SUMPRODUCT(ABS(' + rg('Q') + '))=0,"CHƯA CÓ LỰC CẮT",IF(COUNTIF(' + rg('kQ') + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT"))', '@');
    var one = kqo('Giới hạn', 1, '0');
    return [{ gh: true, mc: 'Dầm', ma: 'M/Mu', ten: 'Chịu uốn – hệ số sử dụng lớn nhất M/Mu', fs: S + mM, fsYc: S + one, dat: S + kM }].concat(kq.coCat ? [{ gh: true, mc: 'Dầm', ma: 'Q/Qu', ten: 'Chịu cắt – hệ số sử dụng lớn nhất Q/Qu', fs: S + mQ, fsYc: S + one, dat: S + kQ }] : []);
  }

  // ---------- chọc thủng ----------
  function sheetXuyenThung(wb, st, kq) {
    var ws = wb.addWorksheet('Choc thung'); dauSheet(ws, 'KIỂM TRA CHỌC THỦNG SÀN MŨ NẤM TẠI KINGPOST (TCVN 5574:2018 8.1.6.2.1, 8.1.6.3.1)', 'F/Fb,u + γv·Mx/Mbx,u + γv·My/Mby,u ≤ 1; u = 2(cx + cy + 2h0); Fb,u = Rbt·u·h0. Chữ xanh: số liệu nhập.', [16, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 14]);
    var TH = HAM.xuat._toHopRef; if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu.'; return []; }
    var c0 = kq.cot[0].c, P = {}, r = 4; khoi(ws, 3, 'SỐ LIỆU CHUNG', 14);
    var g = function (ten, nhan, v, dv, nhap, fmt) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 6), v, { nhap: nhap, fmt: fmt || '0.00' }); ws.getCell(r, 7).value = dv || ''; P[ten] = '$F$' + r; r++; };
    g('k', 'Hệ số cường độ theo tuổi k', TH ? '=' + TH.k : 1, '', false); g('Rbt', 'Rbt = k·Rbt28 (' + st.betong + ')', '=' + (c0.Rbt / c0.heSo) + '*' + P.k, 'MPa', false);
    g('cx', 'Cột cx', st.cx, 'mm', true, '0'); g('cy', 'Cột cy', st.cy, 'mm', true, '0'); g('h', 'Chiều dày sàn h', st.h, 'mm', true, '0'); g('abv', 'Lớp bảo vệ', st.abv, 'mm', true, '0'); g('D', 'Đường kính thép sàn', st.D, 'mm', true, '0');
    g('h0', 'Chiều cao làm việc h0 = h − abv − D/2', '=' + P.h + '-' + P.abv + '-' + P.D + '/2', 'mm', false, '0.0'); g('gv', 'γv', st.gammaV, '', true);
    g('u', 'Chu vi đường bao u = 2(cx + cy + 2h0)', '=2*(' + P.cx + '+' + P.cy + '+2*' + P.h0 + ')', 'mm', false, '0'); g('Fbu', 'Fb,u = Rbt·u·h0', '=' + P.Rbt + '*' + P.u + '*' + P.h0 + '/1000', 'kN', false, '0.0');
    g('Wx', 'Wbx = Ibx/ymax', '=(2*(' + '(' + P.cx + '+' + P.h0 + ')*(' + P.cy + '+' + P.h0 + ')^2/4)+2*(' + P.cy + '+' + P.h0 + ')^3/12)/((' + P.cy + '+' + P.h0 + ')/2)', 'mm²', false, '0');
    g('Wy', 'Wby = Iby/xmax', '=(2*(' + '(' + P.cy + '+' + P.h0 + ')*(' + P.cx + '+' + P.h0 + ')^2/4)+2*(' + P.cx + '+' + P.h0 + ')^3/12)/((' + P.cx + '+' + P.h0 + ')/2)', 'mm²', false, '0');
    g('Mbx', 'Mbx,u = Rbt·h0·Wbx', '=' + P.Rbt + '*' + P.h0 + '*' + P.Wx + '/1E6', 'kN·m', false, '0.0'); g('Mby', 'Mby,u = Rbt·h0·Wby', '=' + P.Rbt + '*' + P.h0 + '*' + P.Wy + '/1E6', 'kN·m', false, '0.0');
    r++; khoi(ws, r, 'TỪNG CỘT KINGPOST', 14); r++; ['Cột', 'F (kN)', 'Mx (kN·m)', 'My (kN·m)', 'F/Fb,u', 'γv·Mx/Mbx', 'γv·My/Mby', 'Hệ số sử dụng', 'Kết luận'].forEach(function (t, j) { ws.getCell(r, j + 1).value = t; ws.getCell(r, j + 1).font = { bold: true }; }); r++;
    var a = r; kq.cot.forEach(function (x) {
      ws.getCell(r, 1).value = x.ten; dat(ws.getCell(r, 2), x.in.F, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 3), x.in.Mx || 0, { nhap: true, fmt: '0.0' }); dat(ws.getCell(r, 4), x.in.My || 0, { nhap: true, fmt: '0.0' });
      dat(ws.getCell(r, 5), '=B' + r + '/' + P.Fbu); dat(ws.getCell(r, 6), '=' + P.gv + '*C' + r + '/' + P.Mbx); dat(ws.getCell(r, 7), '=' + P.gv + '*D' + r + '/' + P.Mby); dat(ws.getCell(r, 8), '=E' + r + '+F' + r + '+G' + r, { dam: true });
      dat(ws.getCell(r, 9), '=IF(H' + r + '<=1,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); r++;
    });
    var b = r - 1; r++; ws.getCell(r, 1).value = 'Hệ số sử dụng lớn nhất'; dat(ws.getCell(r, 6), '=MAX(H' + a + ':H' + b + ')', { dam: true }); var mx = '$F$' + r; r++;
    ws.getCell(r, 1).value = 'Kết luận'; dat(ws.getCell(r, 6), '=IF(COUNTIF(I' + a + ':I' + b + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', { fmt: '@', dam: true }); var kl = '$F$' + r; r++;
    ws.getCell(r, 1).value = 'Giới hạn'; dat(ws.getCell(r, 6), 1, { fmt: '0' }); var gh = '$F$' + r;
    var S = "'Choc thung'!"; return [{ gh: true, mc: 'Kingpost', ma: 'Punch', ten: 'Chọc thủng sàn mũ – hệ số sử dụng lớn nhất', fs: S + mx, fsYc: S + gh, dat: S + kl }];
  }

  // ---------- Word ----------
  function wordTtgh1(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    ra.push(w.doan('Kiểm tra khả năng chịu lực (TTGH1) của dầm tại 7 tiết diện theo TCVN 5574:2018: chịu uốn (8.1.2.3, công thức 31–38), chịu cắt theo tiết diện nghiêng (8.1.3, công thức 88, 93–98). ' +
      (st.nguon === 'etabs' ? 'Nội lực lấy từ tổ hợp cực hạn trong mô hình ETABS.' : 'Nội lực tổ hợp cực hạn M = γG·Mtt + γQ·Mht, Q = γG·Vtt + γQ·Vht, γG = ' + f(kq.gammaG, 2) + ', γQ = ' + f(kq.gammaQ, 2) + '.') + ' Hệ số cường độ bê tông theo tuổi k = ' + f(kq.heSo || 1, 2) + '.'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    ra = ra.concat(w.tieuDeSo(o.so + '.1. Khả năng chịu uốn', 2));
    ra.push(w.doan('Mu = Rb·b·x·(h0 − 0,5x) + Rsc·A′s·(h0 − a′) với x = (Rs·As − Rsc·A′s)/(Rb·b) ≤ ξR·h0; ξR = 0,8/(1 + Rs/(Es·εb2)), εb2 = 0,0035. Mô men dương có sàn liền khối tính theo tiết diện chữ T khi nhập cánh.'));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kết quả kiểm tra chịu uốn'));
    ra.push(w.bangDayDu(['Tiết diện', 'M (kN·m)', 'Tiết diện tính', 'x/h0', 'Mu (kN·m)', 'M/Mu', 'Kết luận'], kq.tiet.map(function (x) { return [x.ten, f(Math.abs(x.Mu), 1), x.uon.kieu, f(x.uon.xiX, 3), f(x.uon.Mu, 1), f(x.uon.heSoSd, 3), x.uon.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']; }), [1100, 1200, 2200, 900, 1300, 900, 1338], { canhTrai: [0, 2], co: 20 }));
    ra = ra.concat(w.tieuDeSo(o.so + '.2. Khả năng chịu cắt', 2));
    ra.push(w.doan('Điều kiện dải bê tông giữa các tiết diện nghiêng Q ≤ 0,3Rb·b·h0 (88); tiết diện nghiêng Q ≤ Qb,1 + Qsw,1 với Qb,1 = 0,5Rbt·b·h0, Qsw,1 = qsw·h0, qsw = Rsw·Asw/s (93–95); cốt đai chỉ kể khi qsw ≥ 0,25Rbt·b (96); bước đai s ≤ Rbt·b·h0²/Q (98).'));
    if (!kq.coCat) ra.push(w.doan('Chưa có lực cắt (Vtt, Vht hoặc Vu từ ETABS) nên chưa kiểm tra chịu cắt; bước này chưa hoàn tất.', { bold: true, color: 'C00000' }));
    else {
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kết quả kiểm tra chịu cắt'));
      ra.push(w.bangDayDu(['Tiết diện', 'Q (kN)', 'Đai', 'Qmax (kN)', 'Qb,1 (kN)', 'Qsw,1 (kN)', 'Q/Qu', 'Kết luận'], kq.tiet.map(function (x, i) {
        var s = st.tiet[i], c = x.cat; return [x.ten, f(c.Q, 1), c.coDai ? s.n + 'Ø' + s.d + 'a' + s.s : 'không', f(c.Qmax, 1), f(c.Qb1, 1), f(c.Qsw1, 1), f(c.heSoSd, 3), c.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'];
      }), [1000, 900, 1400, 1100, 1100, 1100, 900, 1438], { canhTrai: [0], co: 20 }));
    }
    ra.push(w.doan('Kết luận: chịu uốn ' + (kq.datUon ? 'ĐẠT' : 'KHÔNG ĐẠT') + ' (M/Mu lớn nhất ' + f(kq.mUon.uon.heSoSd, 3) + ' tại ' + kq.mUon.ten + '); chịu cắt ' + (kq.coCat ? (kq.datCat ? 'ĐẠT' : 'KHÔNG ĐẠT') + ' (Q/Qu lớn nhất ' + f(kq.mCat.cat.heSoSd, 3) + ' tại ' + kq.mCat.ten + ').' : 'CHƯA KIỂM TRA (chưa có lực cắt).'), { bold: true }));
    return ra;
  }
  function wordXuyenThung(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    ra.push(w.doan('Kiểm tra chọc thủng sàn mũ nấm tại đầu cột kingpost theo TCVN 5574:2018 mục 8.1.6: lực chọc thủng giới hạn Fb,u = Rbt·u·h0 (124, 125) với u là chu vi đường bao cách mép cột 0,5h0; khi có mô men: F/Fb,u + γv·Mx/Mbx,u + γv·My/Mby,u ≤ 1 (một nửa mô men truyền bằng chọc thủng, γv = ' + f(st.gammaV, 2) + ').'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    var n = kq.nguy;
    ra.push(w.bangThongSo([{ nhan: 'Bê tông sàn', ky: '', gt: st.betong + ' (k = ' + f(kq.heSo, 2) + ')', gtRong: true, nhap: true }, { nhan: 'Rbt', ky: 'Rbt', gt: f(n.c.Rbt, 3), dv: 'MPa' }, { nhan: 'Kích thước cột', ky: 'cx×cy', gt: f(st.cx, 0) + '×' + f(st.cy, 0), dv: 'mm', nhap: true },
      { nhan: 'Chiều dày sàn / lớp bảo vệ / Ø thép', ky: 'h / abv / Ø', gt: f(st.h, 0) + ' / ' + f(st.abv, 0) + ' / ' + f(st.D, 0), dv: 'mm', nhap: true }, { nhan: 'Chiều cao làm việc', ky: 'h0', gt: f(kq.h0, 1), dv: 'mm' }, { nhan: 'Chu vi đường bao', ky: 'u', gt: f(n.u, 0), dv: 'mm' },
      { nhan: 'Lực chọc thủng giới hạn', ky: 'Fb,u', gt: f(n.Fbu, 1), dv: 'kN' }, { nhan: 'Mô men giới hạn', ky: 'Mb,u', gt: f(n.Mbx, 1), dv: 'kN·m' }], { thut: 360 }));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kết quả kiểm tra chọc thủng từng cột kingpost'));
    ra.push(w.bangDayDu(['Cột', 'F (kN)', 'Mx (kN·m)', 'My (kN·m)', 'F/Fb,u', 'Hệ số sử dụng', 'Kết luận'], kq.cot.map(function (x) { return [x.ten, f(x.in.F, 1), f(x.in.Mx || 0, 1), f(x.in.My || 0, 1), f(x.soF, 3), f(x.heSoSd, 3), x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']; }), [1300, 1200, 1300, 1300, 1200, 1500, 1138], { canhTrai: [0], co: 22 }));
    ra.push(w.doan('Hệ số sử dụng lớn nhất ' + f(n.heSoSd, 3) + ' tại cột ' + n.ten + ': ' + (kq.dat ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
    return ra;
  }
  HAM.xuat.sheetToHop = sheetToHop; HAM.xuat.sheetTtgh1 = sheetTtgh1; HAM.xuat.sheetXuyenThung = sheetXuyenThung; HAM.xuat.wordTtgh1 = wordTtgh1; HAM.xuat.wordXuyenThung = wordXuyenThung;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
