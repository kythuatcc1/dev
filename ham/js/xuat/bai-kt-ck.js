// Word và Excel (công thức sống) của bài "Kiểm tra dầm" / "Kiểm tra sàn" (HAM.calc.ktCk): mỗi tiết diện là một cột, mỗi đại lượng là một hàng.
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var COT = function (i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

  function dat(c, v, o) {
    o = o || {};
    if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined || v === null || (typeof v === 'number' && !isFinite(v)) ? null : v;
    c.font = { color: { argb: o.nhap ? CHU_NHAP : 'FF000000' }, bold: !!o.dam }; c.numFmt = o.fmt || '0.000';
  }
  function khoi(ws, r, txt, n) { ws.getCell(r, 1).value = txt; for (var j = 1; j <= n; j++) { var c = ws.getCell(r, j); c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; } }

  function sheetKtCk(wb, st, kq, cfg) {
    var ws = wb.addWorksheet(cfg.sheet, { views: [{ state: 'frozen', xSplit: 2 }] }), S = "'" + cfg.sheet + "'!";
    ws.getColumn(1).width = 50; ws.getColumn(2).width = 11;
    ws.getCell('A1').value = cfg.chuong + ' – TCVN 5574:2018'; ws.getCell('A1').font = { bold: true, size: 13 };
    ws.getCell('A2').value = 'Chữ xanh: số liệu nhập. Uốn 8.1.2.2; cắt 8.1.3 (93)–(98); nứt 8.2.2 (Mcrc, acrc = φ1φ2φ3ψs·σs·Ls/Es); độ cong 8.2.3; võng nhịp f = L²[(1/r)T + 10(1/r)N + (1/r)P]/96. Dấu M: dương căng thớ dưới.';
    ws.getCell('A2').font = { italic: true };
    if (!kq || kq.loi.length) { ws.getCell('A4').value = 'Chưa đủ số liệu: ' + (kq ? kq.loi.slice(0, 5).join('; ') : ''); return []; }
    var V = HAM.calc.vatLieu, bt = V.layBeTong(st.betong), tp = V.layCotThep(st.thep), o = kq.o, ds = kq.ds, n = ds.length, dam = cfg.loai === 'dam';
    var P = {}, r = 4;
    khoi(ws, 3, 'SỐ LIỆU CHUNG', 4);
    var g = function (ten, nhan, ky, v, dv, nhap, fmt) { ws.getCell(r, 1).value = nhan; ws.getCell(r, 2).value = ky; dat(ws.getCell(r, 3), v, { nhap: nhap, fmt: fmt || '0.0000' }); ws.getCell(r, 4).value = dv || ''; P[ten] = '$C$' + r; r++; };
    g('Rb0', 'Rb (' + st.betong + ')', 'Rb', bt.Rb, 'MPa', true, '0.00'); g('Rbt0', 'Rbt', 'Rbt', bt.Rbt, 'MPa', true, '0.00'); g('kRb', 'Hệ số giảm Rb, Rbt (TTGH1)', 'k', o.kRb, '', true, '0.00');
    g('Rb', 'Rb tính toán', 'Rb', '=' + P.Rb0 + '*' + P.kRb, 'MPa', false, '0.00'); g('Rbt', 'Rbt tính toán', 'Rbt', '=' + P.Rbt0 + '*' + P.kRb, 'MPa', false, '0.000');
    g('Rs', 'Rs (' + st.thep + ')', 'Rs', tp.Rs, 'MPa', true, '0'); g('Rsc', 'Rsc', 'Rsc', tp.Rsc, 'MPa', true, '0'); g('Rsw', 'Rsw', 'Rsw', tp.Rsw, 'MPa', true, '0'); g('Es', 'Es', 'Es', tp.Es, 'MPa', true, '0');
    g('xR', 'ξR = 0,8/(1 + Rs/Es/0,0035)', 'ξR', '=0.8/(1+' + P.Rs + '/' + P.Es + '/0.0035)', '', false, '0.000');
    g('Rbs0', 'Rb,ser', 'Rb,ser', bt.Rbser, 'MPa', true, '0.00'); g('Rbts0', 'Rbt,ser', 'Rbt,ser', bt.Rbtser, 'MPa', true, '0.00'); g('kSer', 'Hệ số giảm Rb,ser, Rbt,ser (TTGH2)', 'k', o.kSer, '', true, '0.00');
    g('Rbser', 'Rb,ser tính', '', '=' + P.Rbs0 + '*' + P.kSer, 'MPa', false, '0.00'); g('Rbtser', 'Rbt,ser tính', '', '=' + P.Rbts0 + '*' + P.kSer, 'MPa', false, '0.000');
    g('Eb', 'Eb', 'Eb', bt.Eb, 'MPa', true, '0'); g('psi', 'Tỷ lệ hoạt tải dài hạn', 'ψ', o.psi, '', true, '0.00');
    g('eps', 'εb1,red (độ ẩm ' + o.doAm + ')', 'εb1,red', V.epsNen(o.doAm, 'hieu-chinh'), '', true, '0.0000'); g('phiCr', 'φb,cr', 'φb,cr', V.phiCr(o.doAm, st.betong), '', true, '0.00');
    g('alpha', 'α = Es/Eb', 'α', '=' + P.Es + '/' + P.Eb, '', false); g('aN', 'αs1 = 0,0015·Es/Rb,ser', 'αs1', '=0.0015*' + P.Es + '/' + P.Rbser, '', false);
    g('aD', 'αs1,dài = Es·εb1,red/Rb,ser', '', '=' + P.Es + '*' + P.eps + '/' + P.Rbser, '', false);
    g('gDai', 'Giới hạn nứt dài hạn', '[acrc]', o.acrcDai, 'mm', true, '0.00'); g('gNgan', 'Giới hạn nứt ngắn hạn', '[acrc]', o.acrcNgan, 'mm', true, '0.00');
    g('p176', 'Luôn dùng ψs theo (176): 1 = có, 0 = chỉ khi vượt', '', o.psi176 ? 1 : 0, '', true, '0');
    r++;
    var cG = 3 + n;   // cột ghi chú
    khoi(ws, r, 'TÍNH THEO TỪNG TIẾT DIỆN', cG); ds.forEach(function (x, i) { ws.getCell(r, 3 + i).value = x.ten; ws.getColumn(3 + i).width = 14; }); ws.getCell(r, cG).value = 'Ghi chú'; ws.getColumn(cG).width = 40; r++;
    var R = {}, cot = function (i) { return COT(2 + i); };
    var nh = function (ten, nhan, ky, lay, fmt, dv) { R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky; ds.forEach(function (x, i) { var v = lay(x); dat(ws.getCell(r, 3 + i), num(v) ? v : (typeof v === 'string' ? v : 0), { nhap: true, fmt: fmt }); }); r++; };
    var ct = function (ten, nhan, ky, mau, fmt, ghi, dv) {
      R[ten] = r; ws.getCell(r, 1).value = nhan + (dv ? ' (' + dv + ')' : ''); ws.getCell(r, 2).value = ky;
      ds.forEach(function (x, i) { var c = cot(i); dat(ws.getCell(r, 3 + i), '=' + mau.replace(/\[(\w+)\]/g, function (m, k) { return c + R[k]; }).replace(/\$(\w+)/g, function (m, k) { return P[k]; }), { fmt: fmt || '0.0000' }); });
      if (ghi) ws.getCell(r, cG).value = ghi; r++;
    };
    var sub = function (t) { khoi(ws, r++, t, cG); };
    sub('SỐ LIỆU TIẾT DIỆN');
    nh('b', 'Bề rộng', 'b', function (x) { return x.in.b; }, '0', 'mm'); nh('h', 'Chiều cao', 'h', function (x) { return x.in.h; }, '0', 'mm');
    nh('a0', 'Trọng tâm thép kéo tới mép kéo', 'a0', function (x) { return x.in.a0; }, '0', 'mm'); nh('a0p', 'Trọng tâm thép nén tới mép nén', "a'0", function (x) { return x.a0p; }, '0', 'mm');
    nh('As', 'Thép kéo (' + ds.map(function (x) { return x.in.keo; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('; ') + ')', 'As', function (x) { return x.As; }, '0.0', 'mm²');
    nh('Ap', 'Thép nén', "A's", function (x) { return x.Asp; }, '0.0', 'mm²');
    nh('ds', 'Đường kính thép lớn nhất', 'ds', function (x) { return Math.max(x.dS, x.dSp); }, '0', 'mm');
    nh('M', 'Mô men tính toán', 'M', function (x) { return x.in.M; }, '0.0', 'kN·m');
    if (dam) {
      nh('Q', 'Lực cắt tính toán', 'Q', function (x) { return x.in.Q; }, '0.0', 'kN');
      nh('nd', 'Số nhánh đai', 'nw', function (x) { return x.dai.co ? x.dai.n : 0; }, '0'); nh('dd', 'Đường kính đai', 'dw', function (x) { return x.dai.co ? x.dai.d : 0; }, '0', 'mm'); nh('sd', 'Bước đai', 's', function (x) { return x.dai.co ? x.dai.s : 0; }, '0', 'mm');
    }
    nh('Mtc', 'Mô men tiêu chuẩn toàn phần', 'Mtc', function (x) { return x.in.Mtc; }, '0.0', 'kN·m'); nh('Mdh', 'Mô men tiêu chuẩn dài hạn', 'Mdh', function (x) { return num(x.in.Mtc) ? x.Mdh : 0; }, '0.0', 'kN·m');
    ct('h0', 'Chiều cao làm việc h0 = h − a0', 'h0', '[h]-[a0]', '0.0', '', 'mm');
    sub('TTGH1 – UỐN');
    ct('x', 'Chiều cao vùng nén x = min[(RsAs − RscA\'s)/(Rb·b); ξR·h0]', 'x', 'MIN(($Rs*[As]-$Rsc*[Ap])/($Rb*[b]),$xR*[h0])', '0.0', '', 'mm');
    ct('Mu', 'Khả năng chịu uốn Mu', 'Mu', 'IF(AND([Ap]>0,[x]<2*[a0p]),$Rs*[As]*([h0]-[a0p]),$Rb*[b]*[x]*([h0]-[x]/2)+$Rsc*[Ap]*([h0]-[a0p]))/1000000', '0.0', 'x < 2a\' và có thép nén → Mu = Rs·As·(h0 − a\')', 'kN·m');
    ct('am', 'αm = M/(Rb·b·h0²)', 'αm', 'ABS([M])*1000000/($Rb*[b]*[h0]^2)', '0.0000');
    ct('AsC', 'As cần = ξ·Rb·b·h0/Rs', '', 'IF([am]<0.5,(1-SQRT(1-2*[am]))*$Rb*[b]*[h0]/$Rs,"αm > 0,5")', '0.0', '', 'mm²');
    ct('mu', 'μ = As/(b·h0)', 'μ', '[As]/([b]*[h0])', '0.00%', 'μmax = ξR·Rb/Rs'); ct('kU', 'M/Mu', '', 'IF([M]=0,"–",ABS([M])/[Mu])', '0.000');
    ct('klU', 'Kết luận uốn', '', 'IF([M]=0,"–",IF(ABS([M])<=[Mu]+0.000001,"ĐẠT","KHÔNG ĐẠT"))', '@');
    if (dam) {
      sub('TTGH1 – CẮT');
      ct('Asw', 'Asw = nw·π·dw²/4', 'Asw', '[nd]*PI()*[dd]^2/4', '0.0', '', 'mm²'); ct('qsw', 'qsw = Rsw·Asw/s', 'qsw', 'IF([nd]*[dd]*[sd]>0,$Rsw*[Asw]/[sd],0)', '0.00', '', 'N/mm');
      ct('Qmax', 'Qmax = 0,3·Rb·b·h0', '', '0.3*$Rb*[b]*[h0]/1000', '0.0', '(88)', 'kN'); ct('cx', 'qsw ≥ 0,25·Rbt·b (đai được kể)', '', 'IF(AND([qsw]>0,[qsw]>=0.25*$Rbt*[b]),1,0)', '0', '(96)');
      ct('Qb1', 'Qb1 = 0,5·Rbt·b·h0', '', '0.5*$Rbt*[b]*[h0]/1000', '0.0', '(94)', 'kN'); ct('Qsw1', 'Qsw1 = qsw·h0', '', 'IF([cx]=1,[qsw]*[h0]/1000,0)', '0.0', '(95)', 'kN');
      ct('Qu', 'Qu = Qb1 + Qsw1', 'Qu', '[Qb1]+[Qsw1]', '0.0', '(93)', 'kN'); ct('sMax', 'smax = Rbt·b·h0²/Q', '', 'IF([Q]=0,"–",$Rbt*[b]*[h0]^2/(ABS([Q])*1000))', '0', '(98)', 'mm');
      ct('kC', 'Q/Qu', '', 'IF([Q]=0,"–",ABS([Q])/[Qu])', '0.000');
      ct('klC', 'Kết luận cắt', '', 'IF([Q]=0,"–",IF(AND(ABS([Q])<=[Qmax],ABS([Q])<=[Qu],OR([cx]=0,[sd]<=[sMax],ABS([Q])<=[Qb1])),"ĐẠT","KHÔNG ĐẠT"))', '@');
    }
    sub('TTGH2 – HÌNH THÀNH VÀ BỀ RỘNG VẾT NỨT (theo độ lớn mô men)');
    ct('Asc', 'As', '', '[As]/100', '0.000', '', 'cm²'); ct('Apc', "A's", '', '[Ap]/100', '0.000', '', 'cm²');
    ct('num', 'Mô men tĩnh S đối với mép kéo', '', '[b]*[h]^2/2+$alpha*[Asc]*[a0]*100+$alpha*[Apc]*([h]-[a0p])*100', '#,##0');
    ct('yt', 'yt (tới mép kéo)', 'yt', '[num]/([b]*[h]+$alpha*100*([Asc]+[Apc]))', '0.00', '', 'mm');
    ct('Ired', 'Ired (chưa nứt)', 'Ired', '([b]*[h]^3/12+[b]*[h]*([h]/2-[yt])^2+$alpha*[Asc]*100*([yt]-[a0])^2+$alpha*[Apc]*100*([h]-[a0p]-[yt])^2)/1E12', '0.00000000', '', 'm⁴');
    ct('Ared', 'Ared', '', '([b]*[h]+$alpha*([Asc]+[Apc])*100)/1E6', '0.00000', '', 'm²'); ct('Sred', 'St,red', '', '[num]/1E9', '0.0000000', '', 'm³');
    ct('Mcrc', 'Mcrc = 1,3·Ired·Ared·Rbt,ser/St,red', 'Mcrc', '1.3*[Ired]*[Ared]*$Rbtser*1000/[Sred]', '0.00', 'γ = 1,3', 'kN·m');
    ct('M1', 'M1 = |Mdh|', '', 'ABS([Mdh])', '0.00', '', 'kN·m'); ct('M2', 'M2 = |Mtc|', '', 'ABS([Mtc])', '0.00', '', 'kN·m');
    ct('mus', 'μs', '', '[Asc]/([h0]*[b]/100)', '0.000000'); ct('mup', "μ's", '', '[Apc]/(([h]-[a0p])*[b]/100)', '0.000000');
    ct('yc', 'yc (ngắn hạn)', 'yc', '[h0]*(SQRT(([mus]*$aN+[mup]*$aN)^2+2*([mus]*$aN+[mup]*$aN*[a0p]/[h0]))-([mus]*$aN+[mup]*$aN))', '0.00', '', 'mm');
    ct('Inut', 'Ired tiết diện nứt', '', '([b]*[yc]^3/3+[Asc]*100*$aN*([h0]-[yc])^2+[Apc]*100*$aN*([yc]-[a0p])^2)/1E12', '0.00000000', '', 'm⁴');
    ct('hbt', 'hbt = min(max(h − yc; 2a0); 0,5h)', '', 'MIN(MAX([h]-[yc],2*[a0]),0.5*[h])', '0.0', '', 'mm');
    ct('Ls', 'Ls = 0,5·Abt·ds/As (10ds–40ds; 100–400 mm)', 'Ls', 'MIN(MIN(40*[ds],400),MAX(MAX(10*[ds],100),[b]*[hbt]*[ds]*0.5/([Asc]*100)))/1000', '0.000', '', 'm');
    ct('khong', 'Không nứt (Mcrc ≥ M2)', '', 'IF([Mcrc]>=[M2],1,0)', '0');
    ct('s1', 'σs do M1', '', '[M1]*([h0]-[yc])/1000*$aN/[Inut]', '#,##0', '', 'kPa'); ct('s2', 'σs do M2', '', '[M2]*([h0]-[yc])/1000*$aN/[Inut]', '#,##0', '', 'kPa');
    ct('p1a', 'acrc1 (ψs = 1, φ1 = 1,4)', '', '1.4*0.5*[Ls]*[s1]/($Es*1000)*1000', '0.0000', 'φ2 = 0,5; φ3 = 1', 'mm'); ct('p1b', 'acrc2 (ψs = 1)', '', '0.5*[Ls]*[s2]/($Es*1000)*1000', '0.0000', '', 'mm');
    ct('p1c', 'acrc3 (ψs = 1)', '', '0.5*[Ls]*[s1]/($Es*1000)*1000', '0.0000', '', 'mm');
    ct('ps1', 'ψs = 1 − 0,8·Mcrc/M1', 'ψs', 'IF([Mcrc]<[M1],1-0.8*[Mcrc]/[M1],1)', '0.000', '(176)'); ct('ps2', 'ψs = 1 − 0,8·Mcrc/M2', 'ψs', 'IF([Mcrc]<[M2],1-0.8*[Mcrc]/[M2],1)', '0.000');
    ct('rD', 'Dùng ψs (176) cho dài hạn', '', 'IF(AND([khong]=0,OR($p176=1,[p1a]>$gDai)),1,0)', '0'); ct('rN', 'Dùng ψs (176) cho ngắn hạn', '', 'IF(AND([khong]=0,OR($p176=1,[p1a]+[p1b]-[p1c]>$gNgan)),1,0)', '0');
    ct('aDai', 'acrc,dài = acrc1', '', 'IF([M2]=0,0,IF([khong]=1,0,IF([rD]=1,[ps1],1)*[p1a]))', '0.000', '', 'mm');
    ct('aNgan', 'acrc,ngắn = acrc1 + acrc2 − acrc3', '', 'IF([M2]=0,0,IF([khong]=1,0,IF([rN]=1,[ps1]*[p1a]+[ps2]*[p1b]-[ps1]*[p1c],[p1a]+[p1b]-[p1c])))', '0.000', '', 'mm');
    ct('klN', 'Kết luận nứt', '', 'IF([M2]=0,"–",IF(AND([aDai]<=$gDai,[aNgan]<=$gNgan),"ĐẠT","KHÔNG ĐẠT"))', '@');
    sub('TTGH2 – ĐỘ CONG (có dấu)');
    ct('nut', 'Nứt (|Mcrc| ≤ |Mtc|)', '', 'IF([Mcrc]<=[M2],1,0)', '0');
    ct('D1', 'B1 = (Rb,ser/0,0015)·Ired,nứt', '', '($Rbser/0.0015)*[Inut]*1000', '#,##0', '', 'kN·m²');
    ct('r1', '(1/r)1 = Mtc/B1', '', '[Mtc]/[D1]', '0.0000000', '', '1/m'); ct('r2', '(1/r)2 = Mdh/B1', '', '[Mdh]/[D1]', '0.0000000', '', '1/m');
    ct('yc3', 'yc dài hạn', '', '[h0]*(SQRT(([mus]*$aD+[mup]*$aD)^2+2*([mus]*$aD+[mup]*$aD*[a0p]/[h0]))-([mus]*$aD+[mup]*$aD))', '0.00', '', 'mm');
    ct('I3', 'Ired,nứt dài hạn', '', '([b]*[yc3]^3/3+[Asc]*100*$aD*([h0]-[yc3])^2+[Apc]*100*$aD*([yc3]-[a0p])^2)/1E12', '0.00000000', '', 'm⁴');
    ct('r3', '(1/r)3 = Mdh/B3', '', '[Mdh]/(($Rbser/$eps)*[I3]*1000)', '0.0000000', '', '1/m');
    ct('r81', '(1/r) ngắn hạn không nứt', '', '([Mtc]-[Mdh])/(0.85*$Eb*[Ired]*1000)', '0.0000000', '', '1/m'); ct('r85', '(1/r) dài hạn không nứt', '', '[Mdh]/($Eb/(1+$phiCr)*[Ired]*1000)', '0.0000000', '', '1/m');
    ct('r', 'Độ cong toàn phần 1/r', '1/r', 'IF([M2]=0,0,IF([nut]=1,[r1]-[r2]+[r3],[r81]+[r85]))', '0.0000000', 'Nứt: (1/r)1 − (1/r)2 + (1/r)3', '1/m');
    var out = [], rg = function (k) { return 'C' + R[k] + ':' + COT(2 + n - 1) + R[k]; };
    var kqo = function (nhan, f, fmt, dam_) { ws.getCell(r, 1).value = nhan; dat(ws.getCell(r, 3), f, { fmt: fmt, dam: dam_ }); return '$C$' + (r++); };
    var gh1;
    r++; khoi(ws, r++, 'KẾT QUẢ', 4); gh1 = kqo('Giới hạn hệ số sử dụng', 1, '0');
    if (kq.mxUon) {
      var hu = kqo('M/Mu lớn nhất', '=SUMPRODUCT(MAX(ABS(' + rg('M') + ')/' + rg('Mu') + '))', '0.000', true), ku = kqo('Kết luận uốn', '=IF(COUNTIF(' + rg('klU') + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', '@', true);
      out.push({ gh: true, mc: cfg.mc, ma: 'Uốn', ten: cfg.ngan + ' – M/Mu lớn nhất (' + kq.mxUon.ten + ')', fs: S + hu, fsYc: S + gh1, dat: S + ku });
    }
    if (kq.mxCat) {
      var hc = kqo('Q/Qu lớn nhất', '=SUMPRODUCT(MAX(ABS(' + rg('Q') + ')/' + rg('Qu') + '))', '0.000', true), kc = kqo('Kết luận cắt', '=IF(COUNTIF(' + rg('klC') + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', '@', true);
      out.push({ gh: true, mc: cfg.mc, ma: 'Cắt', ten: cfg.ngan + ' – Q/Qu lớn nhất (' + kq.mxCat.ten + ')', fs: S + hc, fsYc: S + gh1, dat: S + kc });
    }
    if (kq.mxDai) {
      var mD = kqo('acrc,dài lớn nhất (mm)', '=MAX(' + rg('aDai') + ')', '0.000', true), kD = kqo('Kết luận nứt dài hạn', '=IF(' + mD + '<=' + P.gDai + ',"ĐẠT","KHÔNG ĐẠT")', '@', true);
      var mN = kqo('acrc,ngắn lớn nhất (mm)', '=MAX(' + rg('aNgan') + ')', '0.000', true), kN = kqo('Kết luận nứt ngắn hạn', '=IF(' + mN + '<=' + P.gNgan + ',"ĐẠT","KHÔNG ĐẠT")', '@', true);
      out.push({ gh: false, mc: cfg.mc, ma: 'acrc,dài', ten: cfg.ngan + ' – bề rộng nứt dài hạn lớn nhất, mm (' + kq.mxDai.ten + ')', fs: S + mD, fsYc: S + P.gDai, dat: S + kD });
      out.push({ gh: false, mc: cfg.mc, ma: 'acrc,ngắn', ten: cfg.ngan + ' – bề rộng nứt ngắn hạn lớn nhất, mm (' + kq.mxNgan.ten + ')', fs: S + mN, fsYc: S + P.gNgan, dat: S + kN });
    }
    // ---- độ võng nhịp ----
    if (kq.nhip.length) {
      r++; khoi(ws, r++, 'ĐỘ VÕNG NHỊP f = L²·[(1/r)T + 10·(1/r)N + (1/r)P]/96', 11);
      ['Cấu kiện', 'L (m)', 'n ([f] = L/n)', '(1/r) gối trái', '(1/r) giữa nhịp', '(1/r) gối phải', 'f tính (mm)', 'f ETABS (mm)', '[f] (mm)', 'f/[f]', 'Kết luận'].forEach(function (t, j) { var c = ws.getCell(r, j + 1); c.value = t; c.font = { bold: true }; c.alignment = { wrapText: true }; });
      r++; var a = r;
      kq.nhip.forEach(function (p) {
        var tim = function (vt) { for (var i = 0; i < n; i++) if (ds[i].dam === p.ten && ds[i].in.viTri === vt && ds[i].cong) return cot(i) + R.r; return null; };
        var cT = tim('goiT'), cN = tim('nhip'), cP = tim('goiP');
        ws.getCell(r, 1).value = p.ten; dat(ws.getCell(r, 2), p.L, { nhap: true, fmt: '0.00' });
        var nIn = (st.nhip || []).filter(function (q) { return q.ten === p.ten; })[0];
        dat(ws.getCell(r, 3), nIn && num(nIn.n) && nIn.n > 0 ? nIn.n : '=IF(B' + r + '<=1,120,IF(B' + r + '>=36,300,IF(B' + r + '<=3,120+(B' + r + '-1)*15,IF(B' + r + '<=6,150+(B' + r + '-3)*50/3,IF(B' + r + '<=24,200+(B' + r + '-6)*50/18,250+(B' + r + '-24)*50/12)))))', { nhap: !!(nIn && num(nIn.n) && nIn.n > 0), fmt: '0' });
        dat(ws.getCell(r, 4), cT ? '=' + cT : 0, { fmt: '0.0000000' }); dat(ws.getCell(r, 5), cN ? '=' + cN : 0, { fmt: '0.0000000' }); dat(ws.getCell(r, 6), cP ? '=' + cP : 0, { fmt: '0.0000000' });
        dat(ws.getCell(r, 7), cN ? '=B' + r + '^2*1000*(D' + r + '+10*E' + r + '+F' + r + ')/96' : '–', { fmt: '0.00' });
        dat(ws.getCell(r, 8), num(p.fEtabs) ? p.fEtabs : '', { nhap: true, fmt: '0.00' });
        dat(ws.getCell(r, 9), '=B' + r + '*1000/C' + r, { fmt: '0.0' });
        dat(ws.getCell(r, 10), p.coSo ? '=MAX(' + (cN ? 'ABS(G' + r + ')' : '0') + ',N(H' + r + '))/I' + r : '–', { fmt: '0.000' });
        dat(ws.getCell(r, 11), p.coSo ? '=IF(J' + r + '<=1,"ĐẠT","KHÔNG ĐẠT")' : 'chưa kiểm tra', { fmt: '@', dam: true }); r++;
      });
      var b = r - 1;
      if (kq.mxVong) {
        r++; var hv = kqo('f/[f] lớn nhất', '=MAX(J' + a + ':J' + b + ')', '0.000', true), kv = kqo('Kết luận võng', '=IF(COUNTIF(K' + a + ':K' + b + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")', '@', true);
        out.push({ gh: false, mc: cfg.mc, ma: 'f', ten: cfg.ngan + ' – f/[f] lớn nhất (' + kq.mxVong.ten + ')', fs: S + hv, fsYc: S + gh1, dat: S + kv });
      }
    }
    return out;
  }

  function wordKtCk(st, kq, o, tieuDe, cfg) {
    var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + tieuDe, 1)), dam = cfg.loai === 'dam', KL = function (d) { return d ? 'ĐẠT' : 'KHÔNG ĐẠT'; };
    ra.push(w.doan('Kiểm tra theo TCVN 5574:2018: khả năng chịu uốn (8.1.2.2)' + (dam ? ', chịu cắt có cốt đai (8.1.3, công thức 88, 93–98)' : '') + ', hình thành và bề rộng vết nứt (8.2.2), độ cong (8.2.3) và độ võng. Nội lực tính toán (TTGH1) và tiêu chuẩn toàn phần Mtc, dài hạn Mdh (TTGH2) lấy từ mô hình. ' +
      'Độ võng nhịp tính từ độ cong tại gối trái, giữa nhịp và gối phải với biểu đồ mô men dạng parabol: f = L²·[(1/r)T + 10·(1/r)N + (1/r)P]/96.'));
    if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
    var oo = kq.o;
    ra.push(w.doan('Vật liệu: bê tông ' + st.betong + (oo.kRb !== 1 ? ' (Rb, Rbt × ' + oo.kRb + ')' : '') + (oo.kSer !== 1 ? ' (Rb,ser, Rbt,ser × ' + oo.kSer + ')' : '') + ', cốt thép ' + st.thep + '; ψ = ' + oo.psi + '; độ ẩm ' + oo.doAm + ' %; [acrc] = ' + oo.acrcDai + ' mm (dài hạn), ' + oo.acrcNgan + ' mm (ngắn hạn) – ' + HAM.calc.vatLieu.tenBang17(oo.acrcNgan, oo.acrcDai) + '; ψs ' + (oo.psi176 ? 'tính theo (176)' : 'lấy bằng 1, tính lại theo (176) khi vượt giới hạn') + '.'));
    var u = kq.ds.filter(function (x) { return x.uon || x.cat; });
    if (u.length) {
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kiểm tra cốt thép' + (dam ? ' và lực cắt' : '')));
      var hd = ['Tiết diện', 'b×h (mm)', 'Thép kéo / nén', 'M (kN·m)', 'As cần (mm²)', 'Mu (kN·m)'].concat(dam ? ['Q (kN)', 'Đai', 'Qu (kN)'] : []).concat(['KL']);
      ra.push(w.bangDayDu(hd, u.map(function (x) {
        var row = [x.ten, f(x.in.b, 0) + '×' + f(x.in.h, 0), x.in.keo + (x.in.nen ? ' / ' + x.in.nen : ''), x.uon ? f(x.in.M, 1) : '–', x.uon && num(x.AsCan) ? f(x.AsCan, 0) : '–', x.uon ? f(x.uon.Mu, 1) : '–'];
        if (dam) row = row.concat(x.cat ? [f(x.in.Q, 1), x.in.dai || '–', f(x.cat.Qu, 1)] : ['–', '–', '–']);
        return row.concat([KL((x.uon ? x.uon.dat : true) && (x.cat ? x.cat.dat : true))]);
      }), dam ? [1500, 900, 1500, 800, 800, 800, 700, 900, 700, 738] : [2000, 1100, 2000, 1000, 1100, 1100, 1038], { canhTrai: [0, 2], co: 18 }));
    }
    var n = kq.ds.filter(function (x) { return x.nut; });
    if (n.length) {
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kiểm tra vết nứt và độ cong'));
      ra.push(w.bangDayDu(['Tiết diện', 'Mtc (kN·m)', 'Mdh (kN·m)', 'Mcrc (kN·m)', 'acrc,dài (mm)', 'acrc,ngắn (mm)', '1/r (1/m)', 'KL'], n.map(function (x) {
        var t = x.nut; return [x.ten, f(x.in.Mtc, 1), f(x.Mdh, 1), f(t.Mcrc, 1), t.khongNut ? 'không nứt' : f(t.aDai, 3), t.khongNut ? 'không nứt' : f(t.aNgan, 3), x.cong ? x.cong.r.toExponential(3) : '–', KL(t.dat)];
      }), [1800, 900, 900, 900, 1000, 1000, 1200, 838], { canhTrai: [0], co: 18 }));
    }
    if (kq.nhip.length) {
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Kiểm tra độ võng'));
      ra.push(w.bangDayDu(['Cấu kiện', 'L (m)', 'f tính (mm)', 'f ETABS (mm)', '[f] (mm)', 'f/[f]', 'KL'], kq.nhip.map(function (p) {
        return [p.ten, f(p.L, 2), num(p.f) ? f(p.f, 2) : '–', num(p.fEtabs) ? f(p.fEtabs, 2) : '–', f(p.gh, 1) + ' (L/' + f(p.n, 0) + ')', num(p.heSoSd) ? f(p.heSoSd, 3) : '–', p.dat === null ? 'chưa kiểm tra' : KL(p.dat)];
      }), [2200, 900, 1200, 1200, 1400, 900, 1238], { canhTrai: [0], co: 18 }));
    }
    var kl = [];
    if (kq.datUon !== null) kl.push('uốn ' + KL(kq.datUon)); if (kq.datCat !== null) kl.push('cắt ' + KL(kq.datCat)); if (kq.datNut !== null) kl.push('nứt ' + KL(kq.datNut)); if (kq.datVong !== null) kl.push('võng ' + KL(kq.datVong));
    ra.push(w.doan('Kết luận: ' + kl.join('; ') + '.', { bold: true }));
    return ra;
  }

  HAM.xuat.sheetKtCk = sheetKtCk; HAM.xuat.wordKtCk = wordKtCk;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
