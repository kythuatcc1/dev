// Word và Excel của các bài: EA sàn · PLAXIS · TTGH2 dầm.  Excel có công thức sống (ô chữ xanh là số liệu nhập).
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF', DO = 'FFC00000';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var COT = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

  function dauSheet(ws, tieuDe, ghiChu, rong) {
    (rong || [46, 12, 16, 16, 16, 16, 16, 16, 16, 40]).forEach(function (w, j) { ws.getColumn(j + 1).width = w; });
    ws.getCell('A1').value = tieuDe; ws.getCell('A1').font = { bold: true, size: 13 };
    ws.getCell('A2').value = ghiChu; ws.getCell('A2').font = { italic: true };
  }
  function tieuDeKhoi(ws, r, txt, soCot) {
    ws.getCell(r, 1).value = txt;
    for (var j = 1; j <= (soCot || 9); j++) { var c = ws.getCell(r, j); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; }
  }
  function dat(c, v, o) {
    if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined || (typeof v === 'number' && !isFinite(v)) ? null : v;
    c.font = { color: { argb: o && o.nhap ? CHU_NHAP : 'FF000000' }, bold: !!(o && o.dam) }; if (o && o.fmt) c.numFmt = o.fmt; else if (typeof v === 'number' || (typeof v === 'string' && v.charAt(0) === '=')) c.numFmt = '0.000';
  }

  // ---------------- EA sàn ----------------
  function sheetEa(wb, st, kq) {
    var ws = wb.addWorksheet('EA san'); dauSheet(ws, 'ĐỘ CỨNG SÀN LÀM CHỐNG (EA) VÀ TẢI XE THI CÔNG', 'EA = N·L/Δ·γ ; q = (W1+W2)·γQ/(L·B). Chữ xanh: số liệu nhập (Δ lấy từ mô hình ETABS).', [34, 14, 14, 14, 14, 14, 16, 18]);
    tieuDeKhoi(ws, 3, 'ĐỘ CỨNG EA TỪNG SÀN', 8);
    ['Sàn / tầng', 'N (kN/m)', 'L (m)', 'Δ1 (mm)', 'Δ2 (mm)', 'γ', 'EA (kN/m)', 'γ·EA (kN/m)'].forEach(function (t, j) { ws.getCell(4, j + 1).value = t; ws.getCell(4, j + 1).font = { bold: true }; });
    var r = 5;
    st.san.forEach(function (t, i) {
      ws.getCell(r, 1).value = t.ten || ('Sàn ' + (i + 1));
      [['N', '0.00'], ['L', '0.00'], ['delta1', '0.000'], ['delta2', '0.000'], ['gamma', '0.00']].forEach(function (k, j) { dat(ws.getCell(r, 2 + j), num(t[k[0]]) ? t[k[0]] : (k[0] === 'gamma' ? 1 : ''), { nhap: true, fmt: k[1] }); });
      dat(ws.getCell(r, 7), '=IF(SUM(D' + r + ':E' + r + ')>0,B' + r + '*C' + r + '/(SUM(D' + r + ':E' + r + ')/1000),"chưa nhập Δ")', { fmt: '#,##0' }); dat(ws.getCell(r, 8), '=IF(ISNUMBER(G' + r + '),F' + r + '*G' + r + ',"chưa kiểm tra")', { fmt: '#,##0', dam: true });
      if (t.nguon) ws.getCell(r, 9).value = t.nguon; r++;
    });
    r++; tieuDeKhoi(ws, r++, 'TẢI XE THI CÔNG', 8);
    var d = function (nhan, ky, v, dv, o) { ws.getCell(r, 1).value = nhan; ws.getCell(r, 2).value = ky; dat(ws.getCell(r, 3), v, o); ws.getCell(r, 4).value = dv || ''; return 'C' + (r++); };
    var x = st.xe, xL = d('Chiều dài vệt bánh', 'L', num(x.L) ? x.L : '', 'm', { nhap: true, fmt: '0.00' }), xB = d('Chiều rộng vệt bánh', 'B', num(x.B) ? x.B : '', 'm', { nhap: true, fmt: '0.00' }),
      w1 = d('Tải trục 1', 'W1', num(x.W1) ? x.W1 : '', 'kN', { nhap: true, fmt: '0.0' }), w2 = d('Tải trục 2', 'W2', num(x.W2) ? x.W2 : '', 'kN', { nhap: true, fmt: '0.0' }), gq = d('Hệ số tải trọng', 'γQ', num(x.gammaQ) ? x.gammaQ : 1.3, '', { nhap: true, fmt: '0.00' });
    var W = d('Tải tính toán', 'W', '=(' + w1 + '+' + w2 + ')*' + gq, 'kN', { fmt: '0.0' });
    d('Tải phân bố quy đổi', 'q', '=IF(' + xL + '*' + xB + '>0,' + W + '/(' + xL + '*' + xB + '),"chưa nhập L, B")', 'kN/m²', { dam: true });
    return [];
  }

  // ---------------- PLAXIS ----------------
  function sheetPlaxis(wb, st, kq) {
    var ws = wb.addWorksheet('PLAXIS'); dauSheet(ws, 'KẾT QUẢ PLAXIS – TƯỜNG VÂY, LỰC VÀO SÀN, ỔN ĐỊNH', 'Số liệu lấy từ PLAXIS Output (chữ xanh). Chuyển vị cho phép = H / mẫu số; ΣMsf so với yêu cầu do thiết kế chọn.', [50, 20, 16, 40]);
    var ra = [];
    if (!kq.rows || !kq.rows.length) { ws.getCell('A4').value = 'Chưa có kết quả PLAXIS trong hồ sơ.'; return ra; }
    tieuDeKhoi(ws, 3, 'CHUYỂN VỊ NGANG TƯỜNG VÀ ΣMsf THEO GIAI ĐOẠN', 4);
    ['Giai đoạn', 'Ux lớn nhất (mm)', 'ΣMsf'].forEach(function (t, j) { ws.getCell(4, j + 1).value = t; ws.getCell(4, j + 1).font = { bold: true }; });
    kq.rows.forEach(function (p, i) { ws.getCell(5 + i, 1).value = p.ten; dat(ws.getCell(5 + i, 2), p.uxAbsMm, { nhap: true, fmt: '0.00' }); if (num(p.msf)) dat(ws.getCell(5 + i, 3), p.msf, { nhap: true, fmt: '0.000' }); });
    var a = 5, b = 4 + kq.rows.length, r = b + 2;
    tieuDeKhoi(ws, r++, 'KIỂM TRA', 4);
    var d = function (nhan, v, dv, o) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 2), v, o); ws.getCell(r, 3).value = dv || ''; return 'B' + (r++); };
    var H = d('Chiều sâu đào H', num(st.H) ? st.H : '', 'm', { nhap: true, fmt: '0.00' }), M = d('Chuyển vị cho phép = H / …', kq.mau, '', { nhap: true, fmt: '0' });
    var ux = d('Ux lớn nhất', '=MAX(B' + a + ':B' + b + ')', 'mm', { fmt: '0.00' }), gh = d('Giới hạn H/mẫu số', '=' + H + '*1000/' + M, 'mm', { fmt: '0.0' });
    var kl = d('Kết luận chuyển vị', '=IF(' + ux + '<=' + gh + ',"ĐẠT","KHÔNG ĐẠT")', '', { dam: true });
    if (num(kq.msfMin && kq.msfMin.msf)) {
      var ms = d('ΣMsf nhỏ nhất', '=MIN(C' + a + ':C' + b + ')', '', { fmt: '0.000' }), yc = d('ΣMsf yêu cầu', kq.msfYc == null ? '' : kq.msfYc, '', { nhap: true, fmt: '0.00' });
      var kl2 = d('Kết luận ổn định', '=IF(' + ms + '>=' + yc + ',"ĐẠT","KHÔNG ĐẠT")', '', { dam: true });
      if (kq.msfYc != null) ra.push({ gh: true, mc: 'Tường vây', ma: 'Msf', ten: 'Hệ số ổn định ΣMsf nhỏ nhất ≥ yêu cầu', fs: "PLAXIS!" + ms, fsYc: "PLAXIS!" + yc, dat: "PLAXIS!" + kl2 });
    }
    if (kq.neo && kq.neo.length) {
      r++; tieuDeKhoi(ws, r++, 'LỰC LỚN NHẤT TRONG ANCHOR / THANH CHỐNG', 4);
      kq.neo.forEach(function (n) { ws.getCell(r, 1).value = n.ten; dat(ws.getCell(r, 2), n.F, { nhap: true, fmt: '0.0' }); ws.getCell(r, 3).value = 'kN/m'; ws.getCell(r, 4).value = n.pha; r++; });
    }
    if (kq.gioiHan != null) ra.unshift({ gh: true, mc: 'Tường vây', ma: 'Ux', ten: 'Chuyển vị ngang tường lớn nhất (mm) ≤ H/' + kq.mau, fs: 'PLAXIS!' + ux, fsYc: 'PLAXIS!' + gh, dat: 'PLAXIS!' + kl });
    return ra;
  }

  // ---------------- TTGH2 dầm ----------------
  function sheetTtgh2(wb, st, kq) {
    var ws = wb.addWorksheet('TTGH2 dam', { views: [{ state: 'frozen', xSplit: 2 }] }); dauSheet(ws, 'KIỂM TRA TTGH2 – NỨT VÀ VÕNG DẦM HAI ĐẦU NGÀM (TCVN 5574:2018 mục 8.2) – ' + (st.tenDam || ''),
      'Chữ xanh: số liệu nhập. Công thức theo chế độ "hiệu chỉnh" của CC1 Hầm. Mô men lấy từ ETABS' + (st.nguon ? ' (' + st.nguon + ')' : '') + '. Dấu M: dương căng thớ dưới.');
    var ra = [];
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu: ' + (kq ? kq.loi.slice(0, 5).join('; ') : ''); return ra; }
    var V = HAM.calc.vatLieu, bt = V.layBeTong(st.betong), tp = V.layCotThep(st.thep), cd = kq.vong.cheDo;
    // ---- tham số chung (cột C) ----
    var P = {}, r = 4;
    tieuDeKhoi(ws, 3, 'SỐ LIỆU CHUNG', 4);
    var g = function (ten, nhan, ky, v, dv, nhap, fmt) { ws.getCell(r, 1).value = nhan; ws.getCell(r, 2).value = ky; dat(ws.getCell(r, 3), v, { nhap: nhap, fmt: fmt || '0.0000' }); ws.getCell(r, 4).value = dv || ''; P[ten] = '$C$' + r; r++; };
    g('Rbser', 'Rb,ser (bê tông ' + st.betong + ')', 'Rb,ser', bt.Rbser, 'MPa', true, '0.00'); g('Rbtser', 'Rbt,ser', 'Rbt,ser', bt.Rbtser, 'MPa', true, '0.00'); g('Eb', 'Eb', 'Eb', bt.Eb, 'MPa', true, '0');
    g('Es', 'Es (' + st.thep + ')', 'Es', tp.Es, 'MPa', true, '0'); g('b', 'Bề rộng', 'b', st.b, 'mm', true, '0'); g('h', 'Chiều cao', 'h', st.h, 'mm', true, '0'); g('L', 'Nhịp', 'L', st.L, 'm', true, '0.00'); g('psi', 'Tỷ lệ hoạt tải dài hạn', 'ψ', kq.vong.psi, '', true, '0.00');
    g('eps', 'εb1,red (độ ẩm ' + kq.vong.doAm + ')', 'εb1,red', kq.vong.epsDai, '', true, '0.0000'); g('phiCr', 'φb,cr', 'φb,cr', kq.vong.phiCr, '', true, '0.00');
    g('alpha', 'Hệ số quy đổi cốt thép', 'α', '=' + P.Es + '/' + P.Eb, '', false); g('aN', 'Hệ số quy đổi ngắn hạn αs1 = 0,0015·Es/Rb,ser', 'αs1', '=0.0015*' + P.Es + '/' + P.Rbser, '', false);
    g('aD', 'Hệ số quy đổi dài hạn = Es·εb1,red/Rb,ser', 'αs1,dài', '=' + P.Es + '*' + P.eps + '/' + P.Rbser, '', false);
    var gh17 = { d: typeof st.acrcDai === 'number' ? st.acrcDai : 0.3, n: typeof st.acrcNgan === 'number' ? st.acrcNgan : 0.4 };
    g('gDai', 'Giới hạn bề rộng nứt dài hạn (' + V.tenBang17(gh17.n, gh17.d) + ')', '[acrc,dài]', gh17.d, 'mm', true, '0.00'); g('gNgan', 'Giới hạn bề rộng nứt ngắn hạn', '[acrc,ngắn]', gh17.n, 'mm', true, '0.00');
    r++;
    // ---- khối 7 cột ----
    var hdr = r; tieuDeKhoi(ws, r, 'TÍNH THEO TỪNG TIẾT DIỆN', 10); st.tiet.forEach(function (t, i) { ws.getCell(r, 3 + i).value = t.ten; }); ws.getCell(r, 10).value = 'Ghi chú'; r++;
    var R = {}, cot = function (i) { return COT(2 + i); };
    var nhapHang = function (ten, nhan, ky, lay, fmt, dv) { R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky; st.tiet.forEach(function (t, i) { dat(ws.getCell(r, 3 + i), lay(t), { nhap: true, fmt: fmt }); }); r++; };
    var ct = function (ten, nhan, ky, mau, fmt, ghi, dv) {   // [x] → ô cùng cột của hàng x ; $x → tham số chung
      R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky;
      st.tiet.forEach(function (t, i) { var c = cot(i); dat(ws.getCell(r, 3 + i), '=' + mau.replace(/\[(\w+)\]/g, function (m, k) { return c + R[k]; }).replace(/\$(\w+)/g, function (m, k) { return P[k]; }), { fmt: fmt || '0.0000' }); });
      if (ghi) ws.getCell(r, 10).value = ghi; r++;
    };
    nhapHang('Mtt', 'Mô men tĩnh tải', 'Mtt', function (t) { return t.Mtt; }, '0.0', 'kN·m'); nhapHang('Mht', 'Mô men hoạt tải', 'Mht', function (t) { return t.Mht; }, '0.0', 'kN·m');
    nhapHang('Vtt', 'Lực cắt tĩnh tải (dùng cho TTGH1)', 'Vtt', function (t) { return num(t.Vtt) ? t.Vtt : 0; }, '0.0', 'kN'); nhapHang('Vht', 'Lực cắt hoạt tải (dùng cho TTGH1)', 'Vht', function (t) { return num(t.Vht) ? t.Vht : 0; }, '0.0', 'kN');
    nhapHang('a0', 'Khoảng cách trọng tâm thép kéo tới mép kéo', 'a0', function (t) { return t.a0; }, '0', 'mm'); nhapHang('a0p', 'Khoảng cách trọng tâm thép nén tới mép nén', "a'0", function (t) { return t.a0p; }, '0', 'mm');
    nhapHang('nAs', 'Số thanh thép kéo', 'n', function (t) { return t.As.n; }, '0'); nhapHang('dAs', 'Đường kính thép kéo', 'Ø', function (t) { return t.As.d; }, '0', 'mm');
    nhapHang('nAp', 'Số thanh thép nén', "n'", function (t) { return t.Asp.n; }, '0'); nhapHang('dAp', 'Đường kính thép nén', "Ø'", function (t) { return t.Asp.d; }, '0', 'mm');
    ct('As', 'Diện tích thép kéo', 'As', '[nAs]*PI()*([dAs]/10)^2/4', '0.00', '', 'cm²'); ct('Ap', 'Diện tích thép nén', "A's", '[nAp]*PI()*([dAp]/10)^2/4', '0.00', '', 'cm²');
    ct('h0', 'Chiều cao làm việc', 'h0', '$h-[a0]', '0.0', '', 'mm'); ct('M', 'Mô men toàn phần', 'M', '[Mtt]+[Mht]', '0.00', '', 'kN·m'); ct('dau', 'Dấu (gối âm → −1)', '', 'IF([M]<0,-1,1)', '0');
    ct('Mt', 'Mô men tĩnh tải theo độ lớn', '', '[dau]*[Mtt]', '0.00', '', 'kN·m'); ct('Mh', 'Mô men hoạt tải theo độ lớn', '', '[dau]*[Mht]', '0.00', '', 'kN·m');
    // tiết diện quy đổi chưa nứt (gốc toạ độ ở mép kéo)
    ct('num', 'Mô men tĩnh S (tử số)', '', '$b*$h^2/2+$alpha*[As]*[a0]*100+$alpha*[Ap]*($h-[a0p])*100', '#,##0');
    ct('yt', 'Khoảng cách trọng tâm quy đổi tới mép kéo', 'yt', '[num]/($b*$h+$alpha*100*([As]+[Ap]))', '0.00', '', 'mm');
    ct('Ired', 'Mô men quán tính quy đổi (chưa nứt)', 'Ired', '($b*$h^3/12+$b*$h*($h/2-[yt])^2+$alpha*[As]*100*([yt]-[a0])^2+$alpha*[Ap]*100*($h-[a0p]-[yt])^2)/1E12', '0.000000', '', 'm⁴');
    ct('Ared', 'Diện tích quy đổi', 'Ared', '($b*$h+$alpha*[As]*100+$alpha*[Ap]*100)/1E6', '0.0000', '', 'm²'); ct('Sred', 'Mô men tĩnh quy đổi', 'St,red', '[num]/1E9', '0.00000', '', 'm³');
    ct('Mcrc', 'Mô men hình thành vết nứt', 'Mcrc', '1.3*[Ired]*[Ared]*$Rbtser*1000/[Sred]', '0.00', 'Mcrc = γ·Ired·Ared·Rbt,ser/St,red, γ = 1,3', 'kN·m');
    // vùng nén, tiết diện nứt
    ct('mu', 'Hàm lượng thép kéo', 'μs', '[As]/([h0]*$b/100)', '0.00000'); ct('mup', 'Hàm lượng thép nén', "μ's", '[Ap]/(($h-[a0p])*$b/100)', '0.00000');
    ct('yc', 'Chiều cao vùng nén (ngắn hạn)', 'yc', '[h0]*(SQRT(([mu]*$aN+[mup]*$aN)^2+2*([mu]*$aN+[mup]*$aN*[a0p]/[h0]))-([mu]*$aN+[mup]*$aN))', '0.00', '', 'mm');
    ct('Inut', 'Mô men quán tính tiết diện nứt', 'Ired,nứt', '($b*[yc]^3/3+[As]*100*$aN*([h0]-[yc])^2+[Ap]*100*$aN*([yc]-[a0p])^2)/1E12', '0.000000', '', 'm⁴');
    // ---- bề rộng nứt ----
    ct('M1', 'M1 = Mtt + ψ·Mht (dài hạn)', 'M1', '[Mt]+$psi*[Mh]', '0.00', '', 'kN·m'); ct('M2', 'M2 = Mtt + Mht', 'M2', '[Mt]+[Mh]', '0.00', '', 'kN·m');
    ct('hbt', 'Chiều cao vùng bê tông chịu kéo', 'hbt', 'MIN(MAX($h-[yc],2*[a0]),0.5*$h)', '0.0', '', 'mm');
    ct('Ls', 'Khoảng cách cơ sở giữa các vết nứt', 'Ls', 'MIN(MIN(40*MAX([dAs],[dAp]),400),MAX(MAX(10*MAX([dAs],[dAp]),100),$b*[hbt]*MAX([dAs],[dAp])*0.5/([As]*100)))/1000', '0.000', 'Ls = 0,5·Abt·ds/As, 10ds–40ds, 100–400 mm', 'm');
    ct('khong', 'Không nứt (Mcrc ≥ M2)', '', 'IF([Mcrc]>=[M2],1,0)', '0');
    ct('s1', 'σs ứng với M1', 'σs1', '[M1]*([h0]-[yc])/1000*$aN/[Inut]', '#,##0', '', 'kPa'); ct('s2', 'σs ứng với M2', 'σs2', '[M2]*([h0]-[yc])/1000*$aN/[Inut]', '#,##0', '', 'kPa');
    ct('p1a', 'acrc1 (ψs = 1)', '', '1.4*0.5*1*1*[Ls]*[s1]/($Es*1000)*1000', '0.0000', 'φ1 = 1,4 (dài hạn) · φ2 = 0,5 · φ3 = 1', 'mm'); ct('p1b', 'acrc2 (ψs = 1)', '', '1*0.5*1*1*[Ls]*[s2]/($Es*1000)*1000', '0.0000', 'φ1 = 1 (ngắn hạn)', 'mm');
    ct('p1c', 'acrc3 (ψs = 1)', '', '1*0.5*1*1*[Ls]*[s1]/($Es*1000)*1000', '0.0000', '', 'mm');
    ct('ps1', 'ψs theo (176) với M1', '', 'IF([Mcrc]<[M1],1-0.8*[Mcrc]/[M1],1)', '0.000', 'ψs = 1 − 0,8·Mcrc/M (TCVN 5574:2018, 8.2.2.3.4)'); ct('ps2', 'ψs theo (176) với M2', '', 'IF([Mcrc]<[M2],1-0.8*[Mcrc]/[M2],1)', '0.000');
    ct('p2a', 'acrc1 (ψs theo 176)', '', '[ps1]*[p1a]', '0.0000', '', 'mm'); ct('p2b', 'acrc2 (ψs theo 176)', '', '[ps2]*[p1b]', '0.0000', '', 'mm'); ct('p2c', 'acrc3 (ψs theo 176)', '', '[ps1]*[p1c]', '0.0000', '', 'mm');
    ct('rD', 'Tính lại ψs (dài hạn)', '', 'IF(AND([khong]=0,[p1a]>$gDai),1,0)', '0', 'Điều kiện (153) không đạt với ψs = 1 thì tính lại theo (176)');
    ct('rN', 'Tính lại ψs (ngắn hạn)', '', 'IF(AND([khong]=0,[p1a]+[p1b]-[p1c]>$gNgan),1,0)', '0');
    ct('aDai', 'Bề rộng nứt dài hạn acrc,dài', '', 'IF([khong]=1,0,IF([rD]=1,[p2a],[p1a]))', '0.000', '', 'mm'); ct('aNgan', 'Bề rộng nứt ngắn hạn acrc,ngắn', '', 'IF([khong]=1,0,IF([rN]=1,[p2a]+[p2b]-[p2c],[p1a]+[p1b]-[p1c]))', '0.000', '', 'mm');
    ct('kNut', 'Kết luận nứt', '', 'IF(AND([aDai]<=$gDai,[aNgan]<=$gNgan),"ĐẠT","KHÔNG ĐẠT")', '@');
    // ---- độ cong và võng ----
    ct('Mdh', 'Mdh = Mtt + ψ·Mht', '', '[Mtt]+$psi*[Mht]', '0.00', '', 'kN·m'); ct('Mnh', 'Mnh = Mht·(1 − ψ)', '', '[Mht]*(1-$psi)', '0.00', '', 'kN·m');
    ct('nut', 'Tiết diện nứt (|Mcrc| ≤ |M|)', '', 'IF(ABS([Mcrc])<=ABS([M]),1,0)', '0');
    ct('D1', 'Độ cứng ngắn hạn B1', '', '($Rbser/0.0015)*[Inut]*1000', '#,##0', '', 'kN·m²');
    ct('r1', '(1/r)1', '', '[M]/[D1]', '0.000000', 'Do toàn bộ tải, ngắn hạn', '1/m'); ct('r2', '(1/r)2', '', '[Mdh]/[D1]', '0.000000', 'Do tải dài hạn, ngắn hạn', '1/m');
    ct('yc3', 'yc dài hạn', '', '[h0]*(SQRT(([mu]*$aD+[mup]*$aD)^2+2*([mu]*$aD+[mup]*$aD*[a0p]/[h0]))-([mu]*$aD+[mup]*$aD))', '0.00', '', 'mm');
    ct('I3', 'Ired,nứt dài hạn', '', '($b*[yc3]^3/3+[As]*100*$aD*([h0]-[yc3])^2+[Ap]*100*$aD*([yc3]-[a0p])^2)/1E12', '0.000000', '', 'm⁴');
    ct('r3', '(1/r)3', '', '[Mdh]/(($Rbser/$eps)*[I3]*1000)', '0.000000', 'Do tải dài hạn, dài hạn', '1/m');
    ct('r81', '(1/r)1 không nứt', '', '[Mnh]/(0.85*$Eb*[Ired]*1000)', '0.000000', '', '1/m'); ct('r85', '(1/r)2 không nứt', '', '[Mdh]/($Eb/(1+$phiCr)*[Ired]*1000)', '0.000000', '', '1/m');
    ct('r', 'Độ cong toàn phần 1/r', '', 'IF([nut]=1,[r1]-[r2]+[r3],[r81]+[r85])', '0.000000', 'Nứt: (1/r)1 − (1/r)2 + (1/r)3', '1/m');
    var rr = R.r, c = function (i) { return COT(2 + i) + rr; };
    r++; tieuDeKhoi(ws, r++, 'KẾT QUẢ', 4);
    var kqo = function (nhan, f, dv, fmt, dam) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 3), f, { fmt: fmt, dam: dam }); ws.getCell(r, 4).value = dv || ''; return '$C$' + (r++); };
    var rg = function (k) { return 'C' + R[k] + ':I' + R[k]; };
    var fv = kqo('Độ võng f = L²·[r0 + r6 + 6(r1 + r5 + 2(r2 + r4)) + 16·r3]/432', '=' + P.L + '^2*1000*(' + c(0) + '+' + c(6) + '+6*(' + c(1) + '+' + c(5) + '+2*(' + c(2) + '+' + c(4) + '))+16*' + c(3) + ')/432', 'mm', '0.000', true);
    var fu = kqo('Độ võng giới hạn fu = L / x (Bảng M.1, nội suy theo nhịp)', '=1000*' + P.L + '/IF(' + P.L + '<=1,120,IF(' + P.L + '>=36,300,IF(' + P.L + '<=3,120+(' + P.L + '-1)*15,IF(' + P.L + '<=6,150+(' + P.L + '-3)*50/3,IF(' + P.L + '<=24,200+(' + P.L + '-6)*50/18,250+(' + P.L + '-24)*50/12)))))', 'mm', '0.00');
    var klv = kqo('Kết luận võng', '=IF(ABS(' + fv + ')<=' + fu + ',"ĐẠT","KHÔNG ĐẠT")', '', '@', true);
    var mD = kqo('Bề rộng nứt dài hạn lớn nhất', '=MAX(' + rg('aDai') + ')', 'mm', '0.000'), mN = kqo('Bề rộng nứt ngắn hạn lớn nhất', '=MAX(' + rg('aNgan') + ')', 'mm', '0.000');
    var klD = kqo('Kết luận nứt dài hạn', '=IF(' + mD + '<=' + P.gDai + ',"ĐẠT","KHÔNG ĐẠT")', '', '@', true), klN = kqo('Kết luận nứt ngắn hạn', '=IF(' + mN + '<=' + P.gNgan + ',"ĐẠT","KHÔNG ĐẠT")', '', '@', true);
    HAM.xuat._ttgh2Ref = { R: R, P: P };
    var S = "'TTGH2 dam'!", mc = st.tenDam || 'Dầm';
    ra.push({ gh: true, mc: mc, ma: 'acrc,dài', ten: 'Bề rộng vết nứt dài hạn lớn nhất (mm)', fs: S + mD, fsYc: S + P.gDai, dat: S + klD });
    ra.push({ gh: true, mc: mc, ma: 'acrc,ngắn', ten: 'Bề rộng vết nứt ngắn hạn lớn nhất (mm)', fs: S + mN, fsYc: S + P.gNgan, dat: S + klN });
    ra.push({ gh: true, mc: mc, ma: 'f', ten: 'Độ võng dầm (mm)', fs: 'ABS(' + S + fv + ')', fsYc: S + fu, dat: S + klv });
    return ra;
  }

  // ---------------- Word TTGH2 ----------------
  function wordTtgh2(st, kq, o, tieuDe) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1));
    ra.push(w.doan('Kiểm tra trạng thái giới hạn thứ hai (TTGH2) cho dầm ' + (st.tenDam || '') + ' hai đầu ngàm theo TCVN 5574:2018 mục 8.2: sự hình thành và bề rộng vết nứt thẳng góc (8.2.2), độ cong và độ võng (8.2.3, Phụ lục M). Mô men tại 7 tiết diện lấy từ mô hình ETABS' + (st.nguon ? ' (' + st.nguon + ')' : '') + '.'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.slice(0, 6).join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    var v = kq.vong;
    ra = ra.concat(w.tieuDeSo(o.so + '.1. Số liệu', 2));
    ra.push(w.bangThongSo([
      { nhan: 'Bê tông / cốt thép', ky: '', gt: st.betong + ' / ' + st.thep, gtRong: true, nhap: true }, { nhan: 'Tiết diện dầm', ky: 'b×h', gt: f(st.b, 0) + '×' + f(st.h, 0), dv: 'mm', nhap: true },
      { nhan: 'Nhịp dầm', ky: 'L', gt: f(st.L, 2), dv: 'm', nhap: true }, { nhan: 'Tỷ lệ hoạt tải dài hạn', ky: 'ψ', gt: f(v.psi, 2), dv: '', nhap: true },
      { nhan: 'Độ ẩm tương đối môi trường', ky: '', gt: v.doAm + ' %', gtRong: true, nhap: true }, { nhan: 'Biến dạng tương đối bê tông dài hạn', ky: 'εb1,red', gt: f(v.epsDai, 4), dv: '' }, { nhan: 'Hệ số từ biến', ky: 'φb,cr', gt: f(v.phiCr, 2), dv: '' }], { thut: 360 }));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Mô men và cốt thép tại 7 tiết diện'));
    ra.push(w.bangDayDu(['Tiết diện', 'Mtt (kN·m)', 'Mht (kN·m)', 'a0 (mm)', "a'0 (mm)", 'Thép kéo', 'Thép nén'], st.tiet.map(function (t) {
      return [t.ten, f(t.Mtt, 1), f(t.Mht, 1), f(t.a0, 0), f(t.a0p, 0), t.As.n + 'Ø' + t.As.d, t.Asp.n + 'Ø' + t.Asp.d];
    }), [1300, 1350, 1350, 1100, 1100, 1350, 1388], { canhTrai: [0], co: 22 }));
    ra = ra.concat(w.tieuDeSo(o.so + '.2. Bề rộng vết nứt', 2));
    ra.push(w.doan('Mô men hình thành vết nứt Mcrc = γ·Ired·Ared·Rbt,ser/St,red (γ = 1,3). Khi M > Mcrc, bề rộng vết nứt acrc = φ1·φ2·φ3·ψs·σs·Ls/Es, với φ1 = 1,4 (tác dụng dài hạn) hoặc 1 (ngắn hạn), φ2 = 0,5 (thép gân), φ3 = 1. Hệ số ψs lấy bằng 1; nếu không đạt giới hạn thì tính lại theo (176): ψs = 1 − 0,8·Mcrc/M (mục 8.2.2.3.4). acrc,dài = acrc1; acrc,ngắn = acrc1 + acrc2 − acrc3. Giới hạn: dài hạn ' + f(kq.aDaiMax.gioiHanDai, 2) + ' mm, ngắn hạn ' + f(kq.aNganMax.gioiHanNgan, 2) + ' mm (' + HAM.calc.vatLieu.tenBang17(kq.aNganMax.gioiHanNgan, kq.aDaiMax.gioiHanDai) + ').'));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kết quả tính bề rộng vết nứt tại 7 tiết diện'));
    ra.push(w.bangDayDu(['Tiết diện', 'Mcrc (kN·m)', 'M (kN·m)', 'acrc,dài (mm)', 'acrc,ngắn (mm)', 'Kết luận'], kq.nut.map(function (n, i) {
      var t = st.tiet[i];
      return [n.ten, f(n.Mcrc, 2), f(t.Mtt + t.Mht, 1), n.khongNut ? 'không nứt' : f(n.aDai, 3), n.khongNut ? 'không nứt' : f(n.aNgan, 3), n.dat ? 'ĐẠT' : 'KHÔNG ĐẠT'];
    }), [1300, 1450, 1300, 1450, 1500, 1938], { canhTrai: [0], co: 22 }));
    var tl = kq.nut.filter(function (n) { return n.tinhLaiPsiDai || n.tinhLaiPsiNgan; });
    if (tl.length) ra.push(w.doan('Tại tiết diện ' + tl.map(function (n) { return n.ten; }).join(', ') + ' vết nứt với ψs = 1 vượt giới hạn nên đã tính lại với ψs theo công thức (176).', { italics: true }));
    ra.push(w.doan('Bề rộng vết nứt lớn nhất: dài hạn ' + f(kq.aDaiMax.aDai, 3) + ' mm (' + kq.aDaiMax.ten + '), giới hạn ' + f(kq.aDaiMax.gioiHanDai, 2) + ' mm; ngắn hạn ' + f(kq.aNganMax.aNgan, 3) + ' mm (' + kq.aNganMax.ten + '), giới hạn ' + f(kq.aNganMax.gioiHanNgan, 2) + ' mm: ' + (kq.datNut ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
    ra = ra.concat(w.tieuDeSo(o.so + '.3. Độ võng', 2));
    ra.push(w.doan('Độ cong (1/r) tại tiết diện có vết nứt: (1/r) = (1/r)1 − (1/r)2 + (1/r)3, trong đó (1/r)1 do toàn bộ tải ngắn hạn, (1/r)2 do tải dài hạn ngắn hạn, (1/r)3 do tải dài hạn dài hạn (mục 8.2.3.2). Độ võng của dầm hai đầu ngàm tính từ độ cong tại 7 tiết diện: f = L²·[(1/r)0 + (1/r)6 + 6((1/r)1 + (1/r)5 + 2((1/r)2 + (1/r)4)) + 16(1/r)3]/432. Độ võng giới hạn fu theo Bảng M.1 (dầm, sàn) nội suy theo nhịp.'));
    ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Độ cong tại 7 tiết diện'));
    ra.push(w.bangDayDu(['Tiết diện', 'Mcrc (kN·m)', 'Nứt', '(1/r)1', '(1/r)2', '(1/r)3', '1/r (1/m)'], v.tietDien.map(function (t) {
      return [t.ten, f(t.Mcrc, 2), t.nut ? 'có' : 'không', t.nut ? f(t.r1, 6) : '–', t.nut ? f(t.r2, 6) : '–', t.nut ? f(t.r3, 6) : '–', f(t.r, 6)];
    }), [1200, 1300, 800, 1400, 1400, 1400, 1438], { canhTrai: [0], co: 20 }));
    ra.push(w.doan('Độ võng f = ' + f(Math.abs(v.f), 2) + ' mm; giới hạn fu = L/' + f(v.xFu, 0) + ' = ' + f(v.fu, 2) + ' mm: ' + (v.dat ? 'ĐẠT' : 'KHÔNG ĐẠT') + '.', { bold: true }));
    if (v.cheDo === 'excel') ra.push(w.doan('Lưu ý: số liệu tính theo chế độ "đúng như bảng tính Excel" (để đối chiếu).', { italics: true }));
    return ra;
  }

  HAM.xuat.sheetEa = sheetEa; HAM.xuat.sheetPlaxis = sheetPlaxis; HAM.xuat.sheetTtgh2 = sheetTtgh2; HAM.xuat.wordTtgh2 = wordTtgh2;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
