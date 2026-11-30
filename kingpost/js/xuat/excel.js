// Xuất file Excel (.xlsx) CÓ ĐẦY ĐỦ CÔNG THỨC để kiểm soát kết quả: mọi bước kiểm tra TCVN 5575:2024 (φ, c, η, φe, φb, bền, ổn định, cắt, độ mảnh)
// và chiều dài tính toán (TCVN 10304:2025 Phụ lục A) là công thức Excel sống, tham chiếu số liệu đầu vào (ô chữ xanh) – đổi số là kết quả đổi theo.
//   KP.xuat.excel(s, k, ExcelJS?) → Promise<Uint8Array>   (s = trạng thái app, k = KP.calc.tinhUngDung(s))
// Các sheet: Huong dan | Thong so | Dia chat | Giai doan | Tiet dien | Chieu dai | Gan tiet dien | Kiem tra | Tong hop | Bang phi e
// Luôn xuất theo phương pháp TCVN (chế độ 'tcvn'); kết quả công thức khớp tính toán của phần mềm (test ghim). Cần Excel 2019+ (hàm MAXIFS).
// Đơn vị như Excel kingpost gốc: mm, cm, cm², cm⁴, MPa, kN, kNm, m.
(function (KP) {
  'use strict';
  KP.xuat = KP.xuat || {};

  var XANH = 'FF1F4E79', XANH_NHAT = 'FFDDEBF7', VANG = 'FFFFF2CC', CHU_NHAP = 'FF0000FF', DO = 'FFC00000';

  function chuCot(n) {   // 1 → A
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function q(ten) { return "'" + ten + "'"; }

  // Công thức φ (CT 7, 8; Bảng 7; Bảng D.1) theo λ̄ = lq, hệ số a, b, giới hạn lim của loại tiết diện
  function phiF(lq, a, b, lim, loai) {
    var de = '(9.87*(1-' + a + '+' + b + '*' + lq + ')+' + lq + '^2)';
    var p0 = '0.5*(' + de + '-SQRT(MAX(0,' + de + '^2-39.48*' + lq + '^2)))/' + lq + '^2';
    return 'IF(OR(' + lq + '=0,AND(' + loai + '<>"c",' + lq + '<0.6)),1,MIN(1,MAX(0,IF(' + lq + '>=' + lim + ',MIN(' + p0 + ',7.6/' + lq + '^2),' + p0 + '))))';
  }

  // Bảng cột: mỗi cột { k, t (tiêu đề), nhom, f: function (x, r) → công thức (chuỗi) | giá trị, w, fmt, nhap }; x(key) = ô cùng dòng
  function dungBang(ws, hangDau, cot, soDong, giaTri) {
    var L = {};
    cot.forEach(function (c, i) { L[c.k] = chuCot(i + 1); });
    var x = function (r) { return function (k) { return L[k] + r; }; };
    // tiêu đề: hàng hangDau-1 = nhóm, hangDau = tên cột
    cot.forEach(function (c, i) {
      var o = ws.getCell(hangDau, i + 1);
      o.value = c.t; o.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.nhap ? 'FF2F5597' : XANH } };
      o.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      ws.getColumn(i + 1).width = c.w || 10;
      if (c.nhom) { var g = ws.getCell(hangDau - 1, i + 1); g.value = c.nhom; g.font = { bold: true, italic: true, size: 9 }; }
    });
    ws.getRow(hangDau).height = 32;
    for (var d = 0; d < soDong; d++) {
      var r = hangDau + 1 + d, xr = x(r);
      cot.forEach(function (c, i) {
        var v = c.f ? c.f(xr, r, d) : giaTri(c, d);
        var o = ws.getCell(r, i + 1);
        if (typeof v === 'string' && v.charAt(0) === '=') o.value = { formula: v.slice(1) };
        else o.value = v;
        if (c.nhap) o.font = { color: { argb: CHU_NHAP }, size: 10 }; else o.font = { size: 10 };
        if (c.fmt) o.numFmt = c.fmt;
      });
    }
    return L;
  }

  function xuat(s, k, EJ) {
    EJ = EJ || globalThis.ExcelJS;
    if (!EJ) return Promise.reject(new Error('Chưa nạp thư viện ExcelJS.'));
    if (!k || !k.r) return Promise.reject(new Error('Chưa có kết quả tính toán để xuất.'));
    var wb = new EJ.Workbook();
    wb.creator = 'Kingpost CC1'; wb.created = new Date();
    var r0 = k.r, n = k.nhap, hh = s.hinhHoc, vl = s.vatLieu;
    var tenTD = Object.keys(n.tietDien);
    var tang = hh.tang.filter(function (t) { return t.cote !== '' && t.cote != null && t.hDam !== '' && t.hDam != null; });
    var nT = tang.length, nGD = nT - 1;
    var dai = (hh.dayDai || []).filter(function (v) { return typeof v === 'number' && v >= 0; });
    var lop = k.lop, nLop = lop.length;
    var thuTu = r0.lechTam === 'bao' ? ['M2', 'M3'] : [r0.lechTam];
    var names = function (ten, ref) { wb.definedNames.add(ref, ten); };
    function tieuDeSheet(ws, text, ghiChu) {
      ws.getCell('A1').value = text; ws.getCell('A1').font = { bold: true, size: 14, color: { argb: XANH } };
      if (ghiChu) { ws.getCell('A2').value = ghiChu; ws.getCell('A2').font = { italic: true, size: 9, color: { argb: 'FF595959' } }; }
    }
    function nhapO(o, v, fmt) { o.value = v; o.font = { color: { argb: CHU_NHAP } }; if (fmt) o.numFmt = fmt; return o; }

    // ================= Huong dan =================
    var wsHD = wb.addWorksheet('Huong dan');
    tieuDeSheet(wsHD, 'Bảng tính kiểm tra kingpost – TCVN 5575:2024, TCVN 10304:2025 (xuất từ phần mềm Kingpost CC1)');
    [
      ['Dự án', [s.duAn.ten, s.duAn.goiThau].filter(Boolean).join(' – ')],
      ['Mô hình ETABS', String(n.fileMoHinh || '').split(/[\\/]/).pop()],
      ['Ngày xuất', new Date().toLocaleString('vi-VN')],
      ['', ''],
      ['Quy ước màu', 'Chữ XANH DƯƠNG = số liệu đầu vào (từ ETABS hoặc người dùng nhập, sửa được). Chữ ĐEN = công thức (đừng ghi đè).'],
      ['', ''],
      ['Các sheet', ''],
      ['Thong so', 'Vật liệu, hệ số, liên kết đầu cột (μ), bảng fy theo chiều dày. Ô có tên (Name Manager): E_thep, gamma_c, n_vuot, m_lech, k_It, gamma_dat, mu…'],
      ['Dia chat', 'Các lớp đất theo hệ cao độ mô hình và hệ số tỷ lệ k (kN/m⁴) – k lấy theo Bảng A.1 TCVN 10304:2025 (giá trị đầu vào).'],
      ['Giai doan', 'Cốt sàn, chiều cao dầm, độ đào sâu thêm, chiều dày đài; bảng chiều dài tính toán Ltt từng (tiết diện, giai đoạn) lấy từ sheet Chieu dai.'],
      ['Tiet dien', 'Kích thước, đặc trưng hình học (A, J, W, i), cường độ fy theo chiều dày, các hệ số theo tiết diện (λc, φc, It, ρ, S…).'],
      ['Chieu dai', 'Đoạn ngàm tương đương trong đất lε = 2/αε, αε = (k·bp/(γc·E·I))^(1/5); L0 = L + lε; Ltt = μ·L0 (từng tiết diện × giai đoạn).'],
      ['Gan tiet dien', 'Tiết diện của từng cây kingpost theo Story.'],
      ['Kiem tra', 'Mỗi dòng = một mặt cắt × một trường hợp lệch tâm: nội lực ETABS → λ, m, φ, φb, c, η, φe, các tỷ số bền / ổn định / cắt / độ mảnh. TOÀN BỘ là công thức.'],
      ['Tong hop', 'Tỷ số lớn nhất từng (giai đoạn, cây) và kết luận đạt / không đạt (MAXIFS trên sheet Kiem tra).'],
      ['Bang phi e', 'Bảng D.3 TCVN 5575:2024 (φe, đơn vị ‰) dùng cho nội suy 2 chiều – giống hàm Noi_suy của file Excel gốc.'],
      ['', ''],
      ['Phương pháp', 'Mô men kể thêm lệch tâm thi công: M = |M ETABS| + m·L0·|N| (trường hợp M2 hoặc M3). Bền (105); ổn định (6), (108), (110), (114), (115)/(116); cắt (41); độ mảnh Bảng 33 – xem thuyết minh.'],
      ['Lưu ý', 'Kết quả công thức trùng với phần mềm khi không sửa đầu vào. Cần Excel 2019 trở lên (MAXIFS). Muốn tính lại k theo lớp đất khác: sửa cột k ở sheet Dia chat.']
    ].forEach(function (a, i) {
      var r = 3 + i;
      wsHD.getCell(r, 1).value = a[0]; wsHD.getCell(r, 1).font = { bold: true };
      wsHD.getCell(r, 2).value = a[1]; wsHD.getCell(r, 2).alignment = { wrapText: true, vertical: 'top' };
    });
    wsHD.getColumn(1).width = 18; wsHD.getColumn(2).width = 140;

    // ================= Thong so =================
    var wsTS = wb.addWorksheet('Thong so');
    tieuDeSheet(wsTS, 'Thông số tính toán', 'Chữ xanh = đầu vào. Ô có tên: dùng trong công thức.');
    var vlTD = r0.vatLieuTheoTD, v1 = vlTD[tenTD[0]] || {};
    var ts = [
      ['E_thep', 'Mô đun đàn hồi thép E', vl.E, 'MPa', true], ['gamma_c', 'Hệ số điều kiện làm việc γc (Bảng 1)', vl.gammaC, '', true],
      ['n_vuot', 'Hệ số vượt tải bổ sung n', vl.n, '', true], ['m_lech', 'Độ lệch tâm do thi công m (× L0)', vl.mLechTam, '', true],
      ['k_It', 'Hệ số mô men xoắn It = (k/3)·Σbt³ (D.6.1: 1,29/3 chữ I)', 1.29 / 3, '', true],
      ['gamma_dat', 'Hệ số γc trong αε (TCVN 10304 Phụ lục A, SP 24: = 1)', hh.gammaC || 1, '', true],
      ['E_dat', 'E dùng trong αε (kN/m²) = E·1000', '=E_thep*1000', 'kN/m²', false],
      ['beton_lot', 'Bê tông lót dưới đài', hh.betongLot, 'm', true],
      ['lien_ket', 'Liên kết hai đầu đoạn hở (μ Bảng 31)', hh.lienKet, '', true], ['bo_mu', 'Bộ hệ số μ (Bảng 31 / Thực hành)', hh.muBo, '', true],
      ['mu', 'μ áp dụng', '=INDEX($E$4:$F$7,MATCH(lien_ket,$D$4:$D$7,0),IF(bo_mu="Thực hành",2,1))', '', false],
      ['gd_cuoi', 'Giai đoạn cuối: ngam-coc (lε = 0) | trong-dat', hh.giaiDoanCuoi, '', true],
      ['FS', 'FS = n/γc', '=n_vuot/gamma_c', '', false], ['mac_thep', 'Mác thép', vl.mac, '', true],
      ['ghi_th', 'Trường hợp lệch tâm tính (M2, M3 hoặc bao hai trường hợp)', r0.lechTam, '', false]
    ];
    ts.forEach(function (a, i) {
      var r = 4 + i;
      wsTS.getCell(r, 1).value = a[1];
      var o = wsTS.getCell(r, 2);
      if (typeof a[2] === 'string' && a[2].charAt(0) === '=') o.value = { formula: a[2].slice(1) }; else if (a[4]) nhapO(o, a[2]); else o.value = a[2];
      wsTS.getCell(r, 3).value = a[3];
      names(a[0], q('Thong so') + '!$B$' + r);
    });
    wsTS.getColumn(1).width = 58; wsTS.getColumn(2).width = 18; wsTS.getColumn(3).width = 8; wsTS.getColumn(4).width = 32; wsTS.getColumn(5).width = 12; wsTS.getColumn(6).width = 12;
    wsTS.getCell('D3').value = 'Liên kết'; wsTS.getCell('E3').value = 'μ Bảng 31'; wsTS.getCell('F3').value = 'μ Thực hành';
    ['D3', 'E3', 'F3'].forEach(function (c) { wsTS.getCell(c).font = { bold: true }; });
    Object.keys(KP.calc.chieuDai.MU).forEach(function (ten, i) {
      wsTS.getCell(4 + i, 4).value = ten;
      nhapO(wsTS.getCell(4 + i, 5), KP.calc.chieuDai.MU[ten][0]); nhapO(wsTS.getCell(4 + i, 6), KP.calc.chieuDai.MU[ten][1]);
    });
    // bảng fy theo chiều dày của mác (Phụ lục B / M)
    var mac = KP.calc.vatLieu.timMac(vl.mac) || { dai: [] };
    wsTS.getCell('H3').value = 'Chiều dày t ≤ (mm)'; wsTS.getCell('I3').value = 'fy (MPa) – ' + vl.mac; wsTS.getCell('H3').font = { bold: true }; wsTS.getCell('I3').font = { bold: true };
    mac.dai.forEach(function (d, i) { nhapO(wsTS.getCell(4 + i, 8), d[0]); nhapO(wsTS.getCell(4 + i, 9), d[1]); });
    wsTS.getColumn(8).width = 18; wsTS.getColumn(9).width = 20;
    var nFy = Math.max(1, mac.dai.length);
    names('FY_T', q('Thong so') + '!$H$4:$H$' + (3 + nFy)); names('FY_F', q('Thong so') + '!$I$4:$I$' + (3 + nFy));

    // ================= Dia chat =================
    var wsDC = wb.addWorksheet('Dia chat');
    tieuDeSheet(wsDC, 'Lớp đất theo hệ cao độ mô hình', 'Cao độ mặt đất tự nhiên (trong hệ mô hình): ' + s.diaChat.cotMatDat + ' m. k (kN/m⁴) tra Bảng A.1 TCVN 10304:2025 theo loại đất, IL, e.');
    ['Lớp', 'Loại đất', 'Đỉnh (m)', 'Đáy (m)', 'IL', 'e', 'k (kN/m⁴)'].forEach(function (t, i) {
      var o = wsDC.getCell(4, i + 1); o.value = t; o.font = { bold: true, color: { argb: 'FFFFFFFF' } }; o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } };
      wsDC.getColumn(i + 1).width = 14;
    });
    lop.forEach(function (l, i) {
      var r = 5 + i;
      [l.ten, l.loai, l.dinh, l.day, l.IL, l.e, l.k].forEach(function (v, j) { nhapO(wsDC.getCell(r, j + 1), v, j >= 2 && j < 6 ? '0.00' : (j === 6 ? '0' : undefined)); });
    });
    var rLop2 = 4 + nLop;
    names('DC_dinh', q('Dia chat') + '!$C$5:$C$' + rLop2); names('DC_day', q('Dia chat') + '!$D$5:$D$' + rLop2); names('DC_k', q('Dia chat') + '!$G$5:$G$' + rLop2);

    // ================= Giai doan (tầng, đài, bảng Ltt) =================
    var wsGD = wb.addWorksheet('Giai doan');
    tieuDeSheet(wsGD, 'Cốt sàn và giai đoạn thi công', 'Giai đoạn s: đã có sàn 1…s, đào tới cốt sàn s+1 trừ độ đào sâu thêm; giai đoạn cuối đào tới đáy sàn cuối − (đài + bê tông lót).');
    ['Cốt', 'Story ETABS', 'Cao độ (m)', 'h dầm (m)', 'Đào sâu thêm (m)'].forEach(function (t, i) {
      var o = wsGD.getCell(4, i + 1); o.value = t; o.font = { bold: true, color: { argb: 'FFFFFFFF' } }; o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } };
    });
    tang.forEach(function (t, i) {
      var r = 5 + i;
      nhapO(wsGD.getCell(r, 1), t.ten); nhapO(wsGD.getCell(r, 2), t.story || t.ten); nhapO(wsGD.getCell(r, 3), t.cote, '0.00');
      nhapO(wsGD.getCell(r, 4), t.hDam, '0.00'); nhapO(wsGD.getCell(r, 5), Number(t.daoThem) || 0, '0.00');
    });
    var rT2 = 4 + nT;
    names('T_story', q('Giai doan') + '!$B$5:$B$' + rT2); names('T_cote', q('Giai doan') + '!$C$5:$C$' + rT2);
    names('T_hdam', q('Giai doan') + '!$D$5:$D$' + rT2); names('T_dao', q('Giai doan') + '!$E$5:$E$' + rT2);
    wsGD.getCell('G4').value = 'Chiều dày đài (m)'; wsGD.getCell('G4').font = { bold: true };
    dai.forEach(function (v, i) { nhapO(wsGD.getCell(5 + i, 7), v, '0.00'); });
    wsGD.getCell('I4').value = 'GĐ'; wsGD.getCell('J4').value = 'Story đoạn hở'; wsGD.getCell('I4').font = { bold: true }; wsGD.getCell('J4').font = { bold: true };
    for (var g = 1; g <= nGD; g++) { wsGD.getCell(4 + g, 9).value = g; wsGD.getCell(4 + g, 10).value = { formula: 'INDEX(T_story,I' + (4 + g) + ')' }; }
    names('GD_story', q('Giai doan') + '!$J$5:$J$' + (4 + nGD));
    [14, 14, 12, 12, 16, 4, 18, 4, 8, 16].forEach(function (w, i) { wsGD.getColumn(i + 1).width = w; });

    // ================= Tiet dien =================
    var wsTD = wb.addWorksheet('Tiet dien');
    tieuDeSheet(wsTD, 'Tiết diện kingpost', 'Kích thước mm; A cm²; J cm⁴; W cm³; i cm. Tiết diện chữ I/H: A, J, W là công thức; tiết diện Section Designer (tay): đặc trưng lấy từ ETABS (đầu vào).');
    var colTD = [
      { k: 'ten', t: 'Tiết diện', w: 18, nhap: true }, { k: 'kieu', t: 'Kiểu', w: 7, nhap: true },
      { k: 'H', t: 'H (mm)', w: 8, nhap: true }, { k: 'B', t: 'B (mm)', w: 8, nhap: true }, { k: 'tw', t: 'tw (mm)', w: 8, nhap: true }, { k: 'tf', t: 'tf (mm)', w: 8, nhap: true },
      { k: 'Af', t: 'Af (cm²)', w: 9, f: function (x) { return '=' + x('B') + '*' + x('tf') + '/100'; }, fmt: '0.00' },
      { k: 'Aw', t: 'Aw (cm²)', w: 9, f: function (x) { return '=(' + x('H') + '-2*' + x('tf') + ')*' + x('tw') + '/100'; }, fmt: '0.00' },
      { k: 'A', t: 'A (cm²)', w: 9, fmt: '0.00' }, { k: 'Jx', t: 'Jx (cm⁴)', w: 11, fmt: '0' }, { k: 'Jy', t: 'Jy (cm⁴)', w: 11, fmt: '0' },
      { k: 'Wx', t: 'Wx (cm³)', w: 10, fmt: '0.0' }, { k: 'Wy', t: 'Wy (cm³)', w: 10, fmt: '0.0' },
      { k: 'AfAw', t: 'Af/Aw', w: 8, f: function (x) { return '=' + x('Af') + '/' + x('Aw'); }, fmt: '0.000' },
      { k: 'ix', t: 'ix (cm)', w: 8, f: function (x) { return '=SQRT(' + x('Jx') + '/' + x('A') + ')'; }, fmt: '0.00' },
      { k: 'iy', t: 'iy (cm)', w: 8, f: function (x) { return '=SQRT(' + x('Jy') + '/' + x('A') + ')'; }, fmt: '0.00' },
      { k: 'ymax', t: 'ymax (mm)', w: 9, f: function (x) { return '=10*' + x('Jx') + '/' + x('Wx'); }, fmt: '0.0' },
      { k: 'xmax', t: 'xmax (mm)', w: 9, f: function (x) { return '=10*' + x('Jy') + '/' + x('Wy'); }, fmt: '0.0' },
      { k: 't', t: 't = max(tf,tw)', w: 9, f: function (x) { return '=MAX(' + x('tf') + ',' + x('tw') + ')'; } },
      { k: 'fy', t: 'fy (MPa)', w: 8, f: function (x) { return '=INDEX(FY_F,MATCH(TRUE,INDEX(FY_T>=' + x('t') + ',0),0))'; } },
      { k: 'gm', t: 'γm', w: 6, nhap: true, fmt: '0.00' },
      { k: 'f', t: 'f = fy/γm (MPa)', w: 10, f: function (x) { return '=' + x('fy') + '/' + x('gm'); }, fmt: '0.0' },
      { k: 'fv', t: 'fv = 0,58fy/γm', w: 10, f: function (x) { return '=0.58*' + x('fy') + '/' + x('gm'); }, fmt: '0.0' },
      { k: 'loaiX', t: 'Loại φ trục x (Bảng 7)', w: 9, nhap: true }, { k: 'loaiY', t: 'Loại φ trục y (Bảng 7)', w: 9, nhap: true },
      { k: 'cheTao', t: 'can / han (φb)', w: 8, nhap: true },
      { k: 'It', t: 'It (cm⁴)', w: 9, f: function (x) { return '=k_It*((' + x('H') + '-2*' + x('tf') + ')*' + x('tw') + '^3+' + x('B') + '*' + x('tf') + '^3*2)*0.0001'; }, fmt: '0.0' },
      { k: 'hphi', t: 'h cho φb (mm)', w: 9, f: function (x) { return '=IF(' + x('cheTao') + '="can",' + x('H') + ',' + x('H') + '-' + x('tf') + ')'; } },
      { k: 'hct', t: 'h = H − tf (mm)', w: 9, f: function (x) { return '=' + x('H') + '-' + x('tf'); } },
      { k: 'rho', t: 'ρ (D.6.1)', w: 8, f: function (x) { return '=(' + x('Jx') + '+' + x('Jy') + ')/' + x('A') + '/' + x('hct') + '^2*100'; }, fmt: '0.000' },
      { k: 'Sx', t: 'Sx (cm³)', w: 9, f: function (x) { return '=(' + x('B') + '*' + x('tf') + '*(' + x('H') + '-' + x('tf') + ')/2+' + x('tw') + '*(' + x('H') + '/2-' + x('tf') + ')^2/2)/1000'; }, fmt: '0.0' },
      { k: 'Sy', t: 'Sy (cm³)', w: 9, f: function (x) { return '=' + x('tf') + '*' + x('B') + '^2/4/1000'; }, fmt: '0.0' },
      { k: 'lamC', t: 'λc = 3,14√(E/f)', w: 10, f: function (x) { return '=3.14*SQRT(E_thep/' + x('f') + ')'; }, fmt: '0.0' },
      { k: 'aX', t: 'a (loại x)', w: 7, f: function (x) { return '=IF(' + x('loaiX') + '="a",0.03,0.04)'; } },
      { k: 'bX', t: 'b (loại x)', w: 7, f: function (x) { return '=IF(' + x('loaiX') + '="a",0.06,IF(' + x('loaiX') + '="b",0.09,0.14))'; } },
      { k: 'limX', t: 'λ̄ giới hạn x', w: 8, f: function (x) { return '=IF(' + x('loaiX') + '="a",3.8,IF(' + x('loaiX') + '="b",4.4,5.8))'; } },
      { k: 'aY', t: 'a (loại y)', w: 7, f: function (x) { return '=IF(' + x('loaiY') + '="a",0.03,0.04)'; } },
      { k: 'bY', t: 'b (loại y)', w: 7, f: function (x) { return '=IF(' + x('loaiY') + '="a",0.06,IF(' + x('loaiY') + '="b",0.09,0.14))'; } },
      { k: 'limY', t: 'λ̄ giới hạn y', w: 8, f: function (x) { return '=IF(' + x('loaiY') + '="a",3.8,IF(' + x('loaiY') + '="b",4.4,5.8))'; } },
      { k: 'phiC', t: 'φc (λ = λc, loại y)', w: 10, f: function (x) { return '=' + phiF(x('lamC') + '*SQRT(' + x('f') + '/E_thep)', x('aY'), x('bY'), x('limY'), x('loaiY')); }, fmt: '0.000' }
    ];
    // các ô phụ thuộc kiểu (H: công thức; tay: đầu vào)
    colTD.forEach(function (c) {
      if (['A', 'Jx', 'Jy', 'Wx', 'Wy'].indexOf(c.k) >= 0) {
        c.f = function (x, r, d) {
          var s1 = n.tietDien[tenTD[d]];
          if (s1.kieu === 'H') {
            return {
              A: '=2*' + x('Af') + '+' + x('Aw'),
              Jx: '=((' + x('H') + '-2*' + x('tf') + ')^3*' + x('tw') + '/12+2*(' + x('B') + '*' + x('tf') + '^3/12+' + x('B') + '*' + x('tf') + '*(' + x('H') + '-' + x('tf') + ')^2/4))/10000',
              Jy: '=(' + x('B') + '^3/12*' + x('tf') + '*2+(' + x('H') + '-2*' + x('tf') + ')*' + x('tw') + '^3/12)/10000',
              Wx: '=' + x('Jx') + '/' + x('H') + '*20', Wy: '=' + x('Jy') + '/' + x('B') + '*20'
            }[c.k];
          }
          return s1[c.k];
        };
      }
    });
    var hdTD = 5;
    var gtTD = function (c, d) {
      var s1 = n.tietDien[tenTD[d]], v = vlTD[tenTD[d]] || {};
      return { ten: tenTD[d], kieu: s1.kieu === 'H' ? 'H' : 'tay', H: s1.H, B: s1.B, tw: s1.tw, tf: s1.tf, gm: v.gammaM,
        loaiX: s1.loaiX || 'b', loaiY: s1.loaiY || 'c', cheTao: s1.cheTao || (s1.kieu === 'H' ? 'can' : 'han') }[c.k];
    };
    var LTD = dungBang(wsTD, hdTD, colTD, tenTD.length, gtTD);
    // tiết diện tay: ô đặc trưng là đầu vào → chữ xanh
    tenTD.forEach(function (t, d) { if (n.tietDien[t].kieu !== 'H') ['A', 'Jx', 'Jy', 'Wx', 'Wy'].forEach(function (key) { wsTD.getCell(hdTD + 1 + d, colTD.findIndex(function (c) { return c.k === key; }) + 1).font = { color: { argb: CHU_NHAP }, size: 10 }; }); });
    var rTD2 = hdTD + tenTD.length;
    colTD.forEach(function (c) { names('TD_' + c.k, q('Tiet dien') + '!$' + LTD[c.k] + '$' + (hdTD + 1) + ':$' + LTD[c.k] + '$' + rTD2); });
    wsTD.views = [{ state: 'frozen', xSplit: 1, ySplit: hdTD }];

    // ================= Chieu dai =================
    var wsCD = wb.addWorksheet('Chieu dai');
    tieuDeSheet(wsCD, 'Chiều dài tính toán từng tiết diện × giai đoạn (TCVN 10304:2025 Phụ lục A, TCVN 5575:2024 mục 10.3)',
      'αε = (k·bp/(γc·E·I))^(1/5); lε = 2/αε; k lượt 1 = lớp tại đáy đào, lượt 2 = trung bình trong vùng hk = max(lε,x; lε,y). bp = 1,5d+0,5 (d<0,8) | d+1. Ltt = μ·(L + lε).');
    var cases = [];
    tenTD.forEach(function (t) {
      for (var gd = 1; gd < nGD; gd++) cases.push({ td: t, gd: gd, cuoi: 0, dai: '' });
      dai.forEach(function (hd, i) { cases.push({ td: t, gd: nGD, cuoi: 1, dai: i }); });
    });
    var colCD = [
      { k: 'td', t: 'Tiết diện', w: 18, nhap: true }, { k: 'gd', t: 'GĐ', w: 5, nhap: true }, { k: 'cuoi', t: 'GĐ cuối (1/0)', w: 7, nhap: true },
      { k: 'dai', t: 'Chiều dày đài (m)', w: 9, f: function (x, r, d) { return cases[d].cuoi ? '=INDEX(' + q('Giai doan') + '!$G$5:$G$' + (4 + dai.length) + ',' + (cases[d].dai + 1) + ')' : ''; }, fmt: '0.00' },
      { k: 'ti', t: 'STT tiết diện', w: 7, f: function (x) { return '=MATCH(' + x('td') + ',TD_ten,0)'; } },
      { k: 'cot', t: 'Cao độ đỉnh đoạn hở (m)', w: 10, f: function (x) { return '=INDEX(T_cote,' + x('gd') + ')'; }, fmt: '0.00' },
      { k: 'hd', t: 'h dầm (m)', w: 8, f: function (x) { return '=INDEX(T_hdam,' + x('gd') + ')'; }, fmt: '0.00' },
      { k: 'z', t: 'Cao độ đáy đào (m)', w: 10, f: function (x) { return '=IF(' + x('cuoi') + '=1,INDEX(T_cote,' + nT + ')-(' + x('dai') + '+beton_lot),INDEX(T_cote,' + x('gd') + '+1)-INDEX(T_dao,' + x('gd') + '+1))'; }, fmt: '0.00' },
      { k: 'dX', t: 'dX = B (m)', w: 8, f: function (x) { return '=INDEX(TD_B,' + x('ti') + ')/1000'; }, fmt: '0.000' },
      { k: 'dY', t: 'dY = H (m)', w: 8, f: function (x) { return '=INDEX(TD_H,' + x('ti') + ')/1000'; }, fmt: '0.000' },
      { k: 'Ix', t: 'Ix (m⁴)', w: 11, f: function (x) { return '=INDEX(TD_Jx,' + x('ti') + ')*0.00000001'; }, fmt: '0.000E+00' },
      { k: 'Iy', t: 'Iy (m⁴)', w: 11, f: function (x) { return '=INDEX(TD_Jy,' + x('ti') + ')*0.00000001'; }, fmt: '0.000E+00' },
      { k: 'k1', t: 'k lượt 1 (kN/m⁴)', w: 9, f: function (x) { return '=IFERROR(LOOKUP(2,1/((DC_dinh>=' + x('z') + ')*(DC_day<' + x('z') + ')),DC_k),0)'; }, fmt: '0' },
      { k: 'bpX', t: 'bp,x (m)', w: 8, f: function (x) { return '=IF(' + x('dX') + '>=0.8,' + x('dX') + '+1,1.5*' + x('dX') + '+0.5)'; }, fmt: '0.000' },
      { k: 'bpY', t: 'bp,y (m)', w: 8, f: function (x) { return '=IF(' + x('dY') + '>=0.8,' + x('dY') + '+1,1.5*' + x('dY') + '+0.5)'; }, fmt: '0.000' },
      { k: 'aX1', t: 'αε,x lượt 1', w: 9, f: function (x) { return '=(' + x('k1') + '*' + x('bpX') + '/(gamma_dat*E_dat*' + x('Ix') + '))^(1/5)'; }, fmt: '0.0000' },
      { k: 'aY1', t: 'αε,y lượt 1', w: 9, f: function (x) { return '=(' + x('k1') + '*' + x('bpY') + '/(gamma_dat*E_dat*' + x('Iy') + '))^(1/5)'; }, fmt: '0.0000' },
      { k: 'hk', t: 'hk = max(lε) (m)', w: 9, f: function (x) { return '=MAX(2/' + x('aX1') + ',2/' + x('aY1') + ')'; }, fmt: '0.00' }
    ];
    lop.forEach(function (l, i) {
      colCD.push({ k: 'ov' + i, t: 'Dày lớp ' + l.ten + ' trong hk (m)', w: 9, f: function (x) {
        var rr = 5 + i; return '=MAX(0,MIN(' + q('Dia chat') + '!$C$' + rr + ',' + x('z') + ')-MAX(' + q('Dia chat') + '!$D$' + rr + ',' + x('z') + '-' + x('hk') + '))'; }, fmt: '0.00' });
    });
    var sumOv = function (x) { return lop.map(function (l, i) { return x('ov' + i); }).join('+'); };
    colCD.push(
      { k: 'sov', t: 'Σ dày (m)', w: 8, f: function (x) { return '=' + (nLop ? sumOv(x) : '0'); }, fmt: '0.00' },
      { k: 'kTB', t: 'k lượt 2 – trung bình (kN/m⁴)', w: 11, f: function (x) {
        return '=IF(' + x('sov') + '=0,' + x('k1') + ',(' + lop.map(function (l, i) { return x('ov' + i) + '*' + q('Dia chat') + '!$G$' + (5 + i); }).join('+') + ')/' + x('sov') + ')'; }, fmt: '0' },
      { k: 'aX', t: 'αε,x (1/m)', w: 9, f: function (x) { return '=(' + x('kTB') + '*' + x('bpX') + '/(gamma_dat*E_dat*' + x('Ix') + '))^(1/5)'; }, fmt: '0.0000' },
      { k: 'aY', t: 'αε,y (1/m)', w: 9, f: function (x) { return '=(' + x('kTB') + '*' + x('bpY') + '/(gamma_dat*E_dat*' + x('Iy') + '))^(1/5)'; }, fmt: '0.0000' },
      { k: 'leX', t: 'lε,x (m)', w: 8, f: function (x) { return '=IF(AND(' + x('cuoi') + '=1,gd_cuoi="ngam-coc"),0,2/' + x('aX') + ')'; }, fmt: '0.00' },
      { k: 'leY', t: 'lε,y (m)', w: 8, f: function (x) { return '=IF(AND(' + x('cuoi') + '=1,gd_cuoi="ngam-coc"),0,2/' + x('aY') + ')'; }, fmt: '0.00' },
      { k: 'L', t: 'L đoạn hở (m)', w: 9, f: function (x) { return '=' + x('cot') + '-' + x('z') + '-' + x('hd'); }, fmt: '0.00' },
      { k: 'L0X', t: 'L0,x = L + lε,x', w: 9, f: function (x) { return '=' + x('L') + '+' + x('leX'); }, fmt: '0.00' },
      { k: 'L0Y', t: 'L0,y = L + lε,y', w: 9, f: function (x) { return '=' + x('L') + '+' + x('leY'); }, fmt: '0.00' },
      { k: 'mu', t: 'μ', w: 6, f: function () { return '=mu'; }, fmt: '0.00' },
      { k: 'LttX', t: 'Ltt,x = μ·L0,x (m)', w: 10, f: function (x) { return '=' + x('mu') + '*' + x('L0X'); }, fmt: '0.00' },
      { k: 'LttY', t: 'Ltt,y = μ·L0,y (m)', w: 10, f: function (x) { return '=' + x('mu') + '*' + x('L0Y'); }, fmt: '0.00' }
    );
    var hdCD = 5;
    var LCD = dungBang(wsCD, hdCD, colCD, cases.length, function (c, d) { return { td: cases[d].td, gd: cases[d].gd, cuoi: cases[d].cuoi }[c.k]; });
    var rCD2 = hdCD + cases.length;
    ['td', 'gd', 'LttX', 'LttY', 'L0X', 'L0Y'].forEach(function (key) { names('CD_' + key, q('Chieu dai') + '!$' + LCD[key] + '$' + (hdCD + 1) + ':$' + LCD[key] + '$' + rCD2); });
    wsCD.views = [{ state: 'frozen', xSplit: 3, ySplit: hdCD }];

    // bảng Ltt từng (tiết diện, giai đoạn) – lớn nhất theo các chiều dày đài – nằm ở sheet Giai doan
    var r0GD = rT2 + 4;
    wsGD.getCell(r0GD - 1, 1).value = 'Chiều dài tính toán Ltt từng (tiết diện, giai đoạn) – lớn nhất theo các chiều dày đài (từ sheet Chieu dai)'; wsGD.getCell(r0GD - 1, 1).font = { bold: true, color: { argb: XANH } };
    ['Khoá', 'Tiết diện', 'GĐ', 'Story', 'Ltt,x (m)', 'Ltt,y (m)', 'L0,x (m)', 'L0,y (m)'].forEach(function (t, i) {
      var o = wsGD.getCell(r0GD, i + 1); o.value = t; o.font = { bold: true, color: { argb: 'FFFFFFFF' } }; o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } };
    });
    var dsKhoa = [];
    tenTD.forEach(function (t) { for (var gd = 1; gd <= nGD; gd++) dsKhoa.push([t, gd]); });
    dsKhoa.forEach(function (a, i) {
      var r = r0GD + 1 + i;
      nhapO(wsGD.getCell(r, 2), a[0]); nhapO(wsGD.getCell(r, 3), a[1]);
      wsGD.getCell(r, 1).value = { formula: 'B' + r + '&"|"&C' + r };
      wsGD.getCell(r, 4).value = { formula: 'INDEX(GD_story,C' + r + ')' };
      [['E', 'LttX'], ['F', 'LttY'], ['G', 'L0X'], ['H', 'L0Y']].forEach(function (cc) {
        var o = wsGD.getCell(cc[0] + r); o.value = { formula: '_xlfn.MAXIFS(CD_' + cc[1] + ',CD_td,B' + r + ',CD_gd,C' + r + ')' }; o.numFmt = '0.00';
      });
    });
    var rGD2 = r0GD + dsKhoa.length;
    names('GDS_key', q('Giai doan') + '!$A$' + (r0GD + 1) + ':$A$' + rGD2);
    ['E', 'F', 'G', 'H'].forEach(function (cc, i) { names('GDS_' + ['LttX', 'LttY', 'L0X', 'L0Y'][i], q('Giai doan') + '!$' + cc + '$' + (r0GD + 1) + ':$' + cc + '$' + rGD2); });
    wsGD.getColumn(8).width = 10;

    // ================= Gan tiet dien =================
    var wsGan = wb.addWorksheet('Gan tiet dien');
    tieuDeSheet(wsGan, 'Tiết diện của từng cây kingpost theo Story');
    ['Khoá (Story|Label)', 'Story', 'Label', 'Tiết diện'].forEach(function (t, i) {
      var o = wsGan.getCell(3, i + 1); o.value = t; o.font = { bold: true, color: { argb: 'FFFFFFFF' } }; o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } };
    });
    var cap = {}, dsGan = [];
    r0.dong.forEach(function (d) { var kk = d.story + '|' + d.label; if (!cap[kk]) { cap[kk] = 1; dsGan.push(d); } });
    dsGan.forEach(function (d, i) {
      var r = 4 + i;
      nhapO(wsGan.getCell(r, 2), d.story); nhapO(wsGan.getCell(r, 3), d.label); nhapO(wsGan.getCell(r, 4), d.tietDien);
      wsGan.getCell(r, 1).value = { formula: 'B' + r + '&"|"&C' + r };
    });
    [22, 10, 10, 22].forEach(function (w, i) { wsGan.getColumn(i + 1).width = w; });
    names('GAN_key', q('Gan tiet dien') + '!$A$4:$A$' + (3 + dsGan.length)); names('GAN_td', q('Gan tiet dien') + '!$D$4:$D$' + (3 + dsGan.length));

    // ================= Bang phi e =================
    var wsPE = wb.addWorksheet('Bang phi e');
    var T = KP.data.bangPhiE;
    T.forEach(function (row, i) { row.forEach(function (v, j) { if (v !== null && v !== undefined) { var o = wsPE.getCell(i + 1, j + 1); o.value = v; o.font = { color: { argb: CHU_NHAP }, size: 9 }; } }); });
    wsPE.getCell(T.length + 2, 1).value = 'Bảng D.3 TCVN 5575:2024 – φe (‰). Hàng 1: m_ef; cột A: λ̄ (có giá trị chặn biên 1E-7, 1E+12 như file Excel gốc).'; wsPE.getCell(T.length + 2, 1).font = { italic: true };
    names('PHIE', q('Bang phi e') + '!$A$1:$' + chuCot(T[0].length) + '$' + T.length);
    names('PHIE_L', q('Bang phi e') + '!$A$1:$A$' + T.length); names('PHIE_H', q('Bang phi e') + '!$A$1:$' + chuCot(T[0].length) + '$1');

    // ================= Kiem tra =================
    var wsKT = wb.addWorksheet('Kiem tra');
    tieuDeSheet(wsKT, 'Kiểm tra từng mặt cắt kingpost (công thức) – TCVN 5575:2024',
      'Mỗi dòng: một mặt cắt của ETABS × một trường hợp lệch tâm thi công (' + thuTu.join(', ') + '). Chữ xanh = nội lực ETABS (kN, kNm).');
    var gdStory = {}; r0.hinhHoc.giaiDoan.forEach(function (g) { gdStory[g.story] = true; });
    var dsNL = [];
    r0.dong.forEach(function (d) { thuTu.forEach(function (th) { dsNL.push({ d: d, th: th, nl: n.noiLuc[d.iNoiLuc] }); }); });
    var td = function (x, key) { return 'INDEX(TD_' + key + ',' + x('ti') + ')'; };
    var phiEcot = function (ax, lqKey, etaKey, mKey, phiKey) {
      var s2 = ax;
      return [
        { k: 'i' + s2, t: 'i (hàng φe) ' + s2, f: function (x) { var ia = 'MATCH(' + x(lqKey) + ',PHIE_L,1)'; return '=IF(INDEX(PHIE_L,' + ia + ')>=' + x(lqKey) + ',' + ia + ',' + ia + '+1)'; } },
        { k: 'j' + s2, t: 'j (cột φe) ' + s2, f: function (x) { var ja = 'MATCH(' + x(etaKey) + '*' + x(mKey) + ',PHIE_H,1)'; return '=IF(INDEX(PHIE_H,' + ja + ')>=' + x(etaKey) + '*' + x(mKey) + ',' + ja + ',' + ja + '+1)'; } },
        { k: 't' + s2, t: 't nội suy ' + s2, f: function (x) { var j = x('j' + s2); return '=(' + x(etaKey) + '*' + x(mKey) + '-INDEX(PHIE,1,' + j + '-1))/(INDEX(PHIE,1,' + j + ')-INDEX(PHIE,1,' + j + '-1))'; }, fmt: '0.0000' },
        { k: 'b1' + s2, t: 'b1 ' + s2, f: function (x) { var i = x('i' + s2), j = x('j' + s2); return '=INDEX(PHIE,' + i + '-1,' + j + '-1)+' + x('t' + s2) + '*(INDEX(PHIE,' + i + '-1,' + j + ')-INDEX(PHIE,' + i + '-1,' + j + '-1))'; }, fmt: '0.00' },
        { k: 'b2' + s2, t: 'b2 ' + s2, f: function (x) { var i = x('i' + s2), j = x('j' + s2); return '=INDEX(PHIE,' + i + ',' + j + '-1)+' + x('t' + s2) + '*(INDEX(PHIE,' + i + ',' + j + ')-INDEX(PHIE,' + i + ',' + j + '-1))'; }, fmt: '0.00' },
        { k: 'pe0' + s2, t: 'φe thô ' + s2, f: function (x) { var i = x('i' + s2); return '=(' + x('b1' + s2) + '+(' + x(lqKey) + '-INDEX(PHIE,' + i + '-1,1))*(' + x('b2' + s2) + '-' + x('b1' + s2) + ')/(INDEX(PHIE,' + i + ',1)-INDEX(PHIE,' + i + '-1,1)))/1000'; }, fmt: '0.000' },
        { k: phiKey, t: 'φe,' + s2 + ' = min(φe, φ)', f: function (x) { return '=MIN(' + x('pe0' + s2) + ',' + x(s2 === 'x' ? 'phiX' : 'phiY') + ')'; }, fmt: '0.000' }
      ];
    };
    var colKT = [
      { k: 'story', t: 'Story', w: 7, nhap: true, nhom: 'Nội lực ETABS' }, { k: 'label', t: 'Label', w: 8, nhap: true }, { k: 'combo', t: 'Tổ hợp', w: 9, nhap: true },
      { k: 'station', t: 'Trạm (m)', w: 7, nhap: true }, { k: 'TH', t: 'Lệch tâm theo', w: 7, nhap: true },
      { k: 'P', t: 'P (kN)', w: 9, nhap: true, fmt: '0.0' }, { k: 'V2', t: 'V2 (kN)', w: 8, nhap: true, fmt: '0.0' }, { k: 'V3', t: 'V3 (kN)', w: 8, nhap: true, fmt: '0.0' },
      { k: 'M2r', t: 'M2 (kNm)', w: 8, nhap: true, fmt: '0.0' }, { k: 'M3r', t: 'M3 (kNm)', w: 8, nhap: true, fmt: '0.0' },
      { k: 'gd', t: 'GĐ', w: 4, nhom: 'Tra cứu', f: function (x) { return '=MATCH(' + x('story') + ',GD_story,0)'; } },
      { k: 'td', t: 'Tiết diện', w: 16, f: function (x) { return '=INDEX(GAN_td,MATCH(' + x('story') + '&"|"&' + x('label') + ',GAN_key,0))'; } },
      { k: 'ti', t: 'STT TD', w: 5, f: function (x) { return '=MATCH(' + x('td') + ',TD_ten,0)'; } },
      { k: 'Lx', t: 'Ltt,x (m)', w: 8, f: function (x) { return '=INDEX(GDS_LttX,MATCH(' + x('td') + '&"|"&' + x('gd') + ',GDS_key,0))'; }, fmt: '0.00' },
      { k: 'Ly', t: 'Ltt,y (m)', w: 8, f: function (x) { return '=INDEX(GDS_LttY,MATCH(' + x('td') + '&"|"&' + x('gd') + ',GDS_key,0))'; }, fmt: '0.00' },
      { k: 'L0X', t: 'L0,x (m)', w: 8, f: function (x) { return '=INDEX(GDS_L0X,MATCH(' + x('td') + '&"|"&' + x('gd') + ',GDS_key,0))'; }, fmt: '0.00' },
      { k: 'L0Y', t: 'L0,y (m)', w: 8, f: function (x) { return '=INDEX(GDS_L0Y,MATCH(' + x('td') + '&"|"&' + x('gd') + ',GDS_key,0))'; }, fmt: '0.00' },
      { k: 'Pa', t: '|P| (kN)', w: 8, nhom: 'Mô men kể lệch tâm', f: function (x) { return '=ABS(' + x('P') + ')'; }, fmt: '0.0' },
      { k: 'Pd', t: 'N dùng (kN)', w: 8, f: function (x) { return '=IF(' + x('P') + '=0,0.01,' + x('Pa') + ')'; }, fmt: '0.0' },
      { k: 'M2', t: 'M2 kể lệch tâm (kNm)', w: 10, f: function (x) { return '=ABS(' + x('M2r') + ')+IF(OR(' + x('TH') + '="M2",' + x('TH') + '="ca-hai"),m_lech*' + x('L0Y') + '*' + x('Pa') + ',0)'; }, fmt: '0.0' },
      { k: 'M3', t: 'M3 kể lệch tâm (kNm)', w: 10, f: function (x) { return '=ABS(' + x('M3r') + ')+IF(OR(' + x('TH') + '="M3",' + x('TH') + '="ca-hai"),m_lech*' + x('L0X') + '*' + x('Pa') + ',0)'; }, fmt: '0.0' },
      { k: 'f', t: 'f (MPa)', w: 7, nhom: 'Độ mảnh, m', f: function (x) { return '=' + td(x, 'f'); }, fmt: '0.0' },
      { k: 'lx', t: 'λx', w: 7, f: function (x) { return '=' + x('Lx') + '*100/' + td(x, 'ix'); }, fmt: '0.0' },
      { k: 'ly', t: 'λy', w: 7, f: function (x) { return '=' + x('Ly') + '*100/' + td(x, 'iy'); }, fmt: '0.0' },
      { k: 'mx', t: 'mx = M3/N·A/Wx', w: 8, f: function (x) { return '=' + x('M3') + '*100/' + x('Pd') + '*' + td(x, 'A') + '/' + td(x, 'Wx'); }, fmt: '0.000' },
      { k: 'my', t: 'my = M2/N·A/Wy', w: 8, f: function (x) { return '=' + x('M2') + '*100/' + x('Pd') + '*' + td(x, 'A') + '/' + td(x, 'Wy'); }, fmt: '0.000' },
      { k: 'lqx', t: 'λ̄x', w: 7, f: function (x) { return '=' + x('lx') + '*SQRT(' + x('f') + '/E_thep)'; }, fmt: '0.000' },
      { k: 'lqy', t: 'λ̄y', w: 7, f: function (x) { return '=' + x('ly') + '*SQRT(' + x('f') + '/E_thep)'; }, fmt: '0.000' },
      { k: 'phiX', t: 'φx (CT 7,8)', w: 8, nhom: 'Hệ số ổn định', f: function (x) { return '=' + phiF(x('lqx'), td(x, 'aX'), td(x, 'bX'), td(x, 'limX'), td(x, 'loaiX')); }, fmt: '0.000' },
      { k: 'phiY', t: 'φy', w: 8, f: function (x) { return '=' + phiF(x('lqy'), td(x, 'aY'), td(x, 'bY'), td(x, 'limY'), td(x, 'loaiY')); }, fmt: '0.000' },
      { k: 'lef', t: 'lef φb (mm)', w: 8, f: function (x) { return '=MIN(' + x('Lx') + ',' + x('Ly') + ')*1000'; }, fmt: '0' },
      { k: 'alp', t: 'α (F.4/F.5)', w: 8, f: function (x) { return '=IF(' + td(x, 'cheTao') + '="can",1.54*' + td(x, 'It') + '/' + td(x, 'Jy') + '*(' + x('lef') + '/' + td(x, 'H') + ')^2,8*((' + x('lef') + '*' + td(x, 'tf') + ')/(' + td(x, 'hphi') + '*' + td(x, 'B') + '))^2*(1+0.5*' + td(x, 'hphi') + '*' + td(x, 'tw') + '^3/(' + td(x, 'B') + '*' + td(x, 'tf') + '^3)))'; }, fmt: '0.000' },
      { k: 'psi', t: 'ψ', w: 7, f: function (x) { return '=IF(' + x('alp') + '<=40,2.25+0.07*' + x('alp') + ',3.6+0.04*' + x('alp') + '-0.000035*' + x('alp') + '^2)'; }, fmt: '0.000' },
      { k: 'phi1', t: 'φ1 (F.3)', w: 8, f: function (x) { return '=' + x('psi') + '*' + td(x, 'Jy') + '/' + td(x, 'Jx') + '*(' + td(x, 'hphi') + '/' + x('lef') + ')^2*E_thep/' + x('f'); }, fmt: '0.000' },
      { k: 'phiB', t: 'φb', w: 7, f: function (x) { return '=IF(' + x('phi1') + '<=0.85,' + x('phi1') + ',MIN(1,0.68+0.21*' + x('phi1') + '))'; }, fmt: '0.000' },
      { k: 'muc', t: 'μ (D.6.1)', w: 8, nhom: 'Hệ số c (9.2.5)', f: function (x) { return '=2+0.156*' + td(x, 'It') + '*' + x('ly') + '^2/(' + td(x, 'A') + '*(' + td(x, 'hct') + '*0.1)^2)'; }, fmt: '0.000' },
      { k: 'dl', t: 'δ', w: 7, f: function (x) { return '=4*' + td(x, 'rho') + '/' + x('muc'); }, fmt: '0.000' },
      { k: 'e', t: 'e = |M3/N|/h', w: 8, f: function (x) { return '=ABS(' + x('M3') + '*1000/IF(' + x('P') + '=0,0.01,' + x('P') + '))/' + td(x, 'hct'); }, fmt: '0.000' },
      { k: 'cmax', t: 'cmax', w: 7, f: function (x) { return '=2/(1+' + x('dl') + '+SQRT((1-' + x('dl') + ')^2+16/' + x('muc') + '*' + x('e') + '^2))'; }, fmt: '0.000' },
      { k: 'beta', t: 'β', w: 7, f: function (x) { return '=IF(' + x('ly') + '<=' + td(x, 'lamC') + ',1,SQRT(' + td(x, 'phiC') + '/' + x('phiY') + '))'; }, fmt: '0.000' },
      { k: 'c1', t: 'c (Bảng 22, ≥ 0,3)', w: 8, f: function (x) {
        var al = 'IF(' + x('mx') + '<1,0.7,0.65+0.05*' + x('mx') + ')', be = x('beta');
        return '=MAX(0.3,IF(' + x('mx') + '<=5,' + be + '/(1+' + al + '*' + x('mx') + '),IF(' + x('mx') + '<10,' + be + '/(1+' + al + '*5)*(2-0.2*' + x('mx') + ')+1/(1+10*' + x('phiY') + '/' + x('phiB') + ')*(0.2*' + x('mx') + '-1),1/(1+' + x('mx') + '*' + x('phiY') + '/' + x('phiB') + '))))'; }, fmt: '0.000' },
      { k: 'c', t: 'c dùng', w: 7, f: function (x) { return '=IF(' + x('ly') + '>' + td(x, 'lamC') + ',MIN(' + x('c1') + ',' + x('cmax') + '),' + x('c1') + ')'; }, fmt: '0.000' },
      { k: 'h1x', t: 'η x: h1', w: 7, nhom: 'η (Bảng D.2)', f: function (x) { return '=(1.45-0.05*' + x('mx') + ')-0.01*(5-' + x('mx') + ')*' + x('lqx'); }, fmt: '0.000' },
      { k: 'h2x', t: 'h2', w: 7, f: function (x) { return '=(1.75-0.1*' + x('mx') + ')-0.02*(5-' + x('mx') + ')*' + x('lqx'); }, fmt: '0.000' },
      { k: 'h3x', t: 'h3', w: 7, f: function (x) { return '=(1.9-0.1*' + x('mx') + ')-0.02*(6-' + x('mx') + ')*' + x('lqx'); }, fmt: '0.000' },
      { k: 'etaX', t: 'ηx', w: 7, f: function (x) {
        var hs = td(x, 'AfAw'), g = function (v) { return 'IF(' + hs + '<=0.25,1.2,IF(' + hs + '<0.5,1.2+0.05*(' + hs + '-0.25)/0.25,IF(' + hs + '<1,1.25+' + v + '*(' + hs + '-0.5)/0.5,' + (v === '0.05' ? '1.3' : '1.4-0.02*' + x('lqx')) + ')))'; };
        var h = x('h1x'), h2 = x('h2x'), h3 = x('h3x');
        return '=IF(' + x('lqx') + '>5,' + g('0.05') + ',IF(' + x('mx') + '>5,IF(' + hs + '<=0.25,1.2,IF(' + hs + '<0.5,1.2+0.05*(' + hs + '-0.25)/0.25,IF(' + hs + '<1,1.25+((1.4-0.02*' + x('lqx') + ')-1.25)*(' + hs + '-0.5)/0.5,1.4-0.02*' + x('lqx') + '))),IF(' + hs + '<=0.25,' + h + ',IF(' + hs + '<0.5,' + h + '+(' + h2 + '-' + h + ')*(' + hs + '-0.25)/0.25,IF(' + hs + '<1,' + h2 + '+(' + h3 + '-' + h2 + ')*(' + hs + '-0.5)/0.5,' + h3 + ')))))'; }, fmt: '0.000' },
      { k: 'h1y', t: 'η y: h1', w: 7, f: function (x) { return '=(0.75+0.05*' + x('my') + ')+0.01*(5-' + x('my') + ')*' + x('lqy'); }, fmt: '0.000' },
      { k: 'h2y', t: 'h2', w: 7, f: function (x) { return '=(0.5+0.1*' + x('my') + ')+0.02*(5-' + x('my') + ')*' + x('lqy'); }, fmt: '0.000' },
      { k: 'h3y', t: 'h3', w: 7, f: function (x) { return '=(0.25+0.15*' + x('my') + ')+0.03*(5-' + x('my') + ')*' + x('lqy'); }, fmt: '0.000' },
      { k: 'etaY', t: 'ηy', w: 7, f: function (x) {
        var hs = td(x, 'AfAw'), h = x('h1y'), h2 = x('h2y'), h3 = x('h3y');
        return '=IF(OR(' + x('lqy') + '>5,' + x('my') + '>5),1,IF(' + hs + '<=0.25,' + h + ',IF(' + hs + '<0.5,' + h + '+(' + h2 + '-' + h + ')*(' + hs + '-0.25)/0.25,IF(' + hs + '<1,' + h2 + '+(' + h3 + '-' + h2 + ')*(' + hs + '-0.5)/0.5,' + h3 + '))))'; }, fmt: '0.000' }
    ];
    // φe: nội suy Bảng D.3 (x và y) – các cột cùng nhóm
    var pex = phiEcot('x', 'lqx', 'etaX', 'mx', 'phiEx'); pex[0].nhom = 'φe – nội suy Bảng D.3';
    var pey = phiEcot('y', 'lqy', 'etaY', 'my', 'phiEy');
    colKT = colKT.concat(pex, pey, [
      { k: 'phiExy', t: 'φexy (116)', w: 8, f: function (x) { return '=' + x('phiEy') + '*(0.6*' + x('c') + '^(1/3)+0.4*' + x('c') + '^0.25)'; }, fmt: '0.000' },
      { k: 'N', t: 'N/(A·f)·FS', w: 8, nhom: 'Tỷ số kiểm tra', f: function (x) { return '=' + x('Pd') + '*1000/(' + td(x, 'A') + '*100*' + x('f') + ')*FS'; }, fmt: '0.0000' },
      { k: 'kt1', t: '(6) N/(φmin·A·f)', w: 9, f: function (x) { return '=' + x('N') + '/MIN(' + x('phiX') + ',' + x('phiY') + ')'; }, fmt: '0.000' },
      { k: 'kt2', t: '(108) /φe,x', w: 9, f: function (x) { return '=' + x('N') + '/' + x('phiEx'); }, fmt: '0.000' },
      { k: 'kt3', t: '(110) /(c·φy)', w: 9, f: function (x) { return '=' + x('N') + '/(' + x('c') + '*' + x('phiY') + ')'; }, fmt: '0.000' },
      { k: 'kt4', t: '(109) /φe,y', w: 9, f: function (x) { return '=' + x('N') + '/' + x('phiEy'); }, fmt: '0.000' },
      { k: 'kt5', t: '(114) /φx', w: 9, f: function (x) { return '=' + x('N') + '/' + x('phiX'); }, fmt: '0.000' },
      { k: 'kt6', t: '(115) /φexy', w: 9, f: function (x) { return '=' + x('N') + '/' + x('phiExy'); }, fmt: '0.000' },
      { k: 'ktBen', t: 'Bền (105)', w: 8, f: function (x) { return '=(' + x('Pa') + '*1000/' + td(x, 'A') + '/100+' + x('M2') + '*1000000/' + td(x, 'Jy') + '/10000*' + td(x, 'xmax') + '+' + x('M3') + '*1000000/' + td(x, 'Jx') + '/10000*' + td(x, 'ymax') + ')/' + x('f') + '*FS'; }, fmt: '0.000' },
      { k: 'dang', t: 'Dạng tải', w: 22, f: function (x) { return '=IF(OR(' + x('mx') + '>20,' + x('my') + '>20),"Uốn xiên",IF(AND(' + x('P') + '<>0,' + x('M2') + '<>0,' + x('M3') + '<>0),"Nén uốn xiên",IF(AND(' + x('P') + '<>0,' + x('M2') + '=0,' + x('M3') + '<>0),"Nén uốn trong mặt phẳng chính",IF(AND(' + x('P') + '<>0,' + x('M2') + '<>0,' + x('M3') + '=0),"Nén uốn trong mặt phẳng phụ",IF(AND(' + x('P') + '<>0,' + x('M2') + '=0,' + x('M3') + '=0),"Nén đúng tâm","Uốn xiên")))))'; } },
      { k: 'ktUon', t: 'Uốn xiên', w: 8, f: function (x) { return '=' + x('M3') + '*1000000/(' + x('phiB') + '*' + td(x, 'Jx') + '/(' + td(x, 'ymax') + '/10)*1000*' + x('f') + ')*FS+' + x('M2') + '*1000000/(' + td(x, 'Jy') + '/(' + td(x, 'xmax') + '/10)*1000*' + x('f') + ')*FS'; }, fmt: '0.000' },
      { k: 'ktOd', t: 'Ổn định', w: 8, f: function (x) { return '=IF(' + x('dang') + '="Uốn xiên",' + x('ktUon') + ',MAX(' + x('kt1') + ':' + x('kt6') + '))'; }, fmt: '0.000' },
      { k: 'lamMax', t: 'λmax', w: 7, nhom: 'Độ mảnh giới hạn (Bảng 33)', f: function (x) { return '=MAX(' + x('lx') + ',' + x('ly') + ')'; }, fmt: '0.0' },
      { k: 'alpL', t: 'α', w: 6, f: function (x) { return '=MAX(0.5,MIN(1,IF(' + x('dang') + '="Uốn xiên",' + x('kt1') + ',' + x('ktOd') + ')))'; }, fmt: '0.000' },
      { k: 'lamGH', t: '[λ] = 180 − 60α', w: 8, f: function (x) { return '=180-60*' + x('alpL'); }, fmt: '0.0' },
      { k: 'ktDoManh', t: 'λ/[λ]', w: 7, f: function (x) { return '=' + x('lamMax') + '/' + x('lamGH'); }, fmt: '0.000' },
      { k: 'tau2', t: 'τ bụng (MPa)', w: 8, nhom: 'Cắt (41)', f: function (x) { return '=ABS(' + x('V2') + ')*10*' + td(x, 'Sx') + '/(' + td(x, 'Jx') + '*' + td(x, 'tw') + '/10)'; }, fmt: '0.0' },
      { k: 'tau3', t: 'τ cánh (MPa)', w: 8, f: function (x) { return '=ABS(' + x('V3') + ')*10*' + td(x, 'Sy') + '/(' + td(x, 'Jy') + '*2*' + td(x, 'tf') + '/10)'; }, fmt: '0.0' },
      { k: 'ktCat', t: 'Cắt', w: 7, f: function (x) { return '=MAX(' + x('tau2') + ',' + x('tau3') + ')/' + td(x, 'fv') + '*FS'; }, fmt: '0.000' },
      { k: 'ktMax', t: 'Lớn nhất', w: 8, nhom: 'Kết luận', f: function (x) { return '=MAX(' + x('ktBen') + ',' + x('ktOd') + ',' + x('ktCat') + ',' + x('ktDoManh') + ')'; }, fmt: '0.000' },
      { k: 'kl', t: 'Kết luận', w: 8, f: function (x) { return '=IF(' + x('ktMax') + '<1,"OK","FAIL")'; } }
    ]);
    var hdKT = 5;
    var LKT = dungBang(wsKT, hdKT, colKT, dsNL.length, function (c, d) {
      var e = dsNL[d], nl = e.nl;
      return { story: e.d.story, label: e.d.label, combo: e.d.combo, station: e.d.station, TH: e.th, P: nl.P, V2: nl.V2, V3: nl.V3, M2r: nl.M2, M3r: nl.M3 }[c.k];
    });
    var rKT2 = hdKT + dsNL.length;
    ['gd', 'label', 'story', 'ktBen', 'ktOd', 'ktCat', 'ktDoManh', 'ktMax', 'Pa'].forEach(function (key) {
      names('KT_' + key, q('Kiem tra') + '!$' + LKT[key] + '$' + (hdKT + 1) + ':$' + LKT[key] + '$' + rKT2);
    });
    wsKT.views = [{ state: 'frozen', xSplit: 5, ySplit: hdKT }];
    wsKT.autoFilter = { from: { row: hdKT, column: 1 }, to: { row: hdKT, column: colKT.length } };

    // ================= Tong hop =================
    var wsTH = wb.addWorksheet('Tong hop');
    tieuDeSheet(wsTH, 'Tổng hợp theo (giai đoạn, cây) – tỷ số lớn nhất trên mọi mặt cắt và trường hợp lệch tâm', 'Tỷ số < 1 là đạt.');
    var keys = r0.tongHop.map(function (t) { return [t.giaiDoan, t.label]; });
    var colTH = [
      { k: 'gd', t: 'GĐ', w: 5, nhap: true }, { k: 'label', t: 'Cây', w: 10, nhap: true },
      { k: 'td', t: 'Tiết diện', w: 18, f: function (x) { return '=INDEX(GAN_td,MATCH(INDEX(T_story,' + x('gd') + ')&"|"&' + x('label') + ',GAN_key,0))'; } },
      { k: 'P', t: '|P|max (kN)', w: 10, f: function (x) { return '=_xlfn.MAXIFS(KT_Pa,KT_gd,' + x('gd') + ',KT_label,' + x('label') + ')'; }, fmt: '0.0' },
      { k: 'ben', t: 'Bền', w: 8, f: function (x) { return '=_xlfn.MAXIFS(KT_ktBen,KT_gd,' + x('gd') + ',KT_label,' + x('label') + ')'; }, fmt: '0.000' },
      { k: 'od', t: 'Ổn định', w: 8, f: function (x) { return '=_xlfn.MAXIFS(KT_ktOd,KT_gd,' + x('gd') + ',KT_label,' + x('label') + ')'; }, fmt: '0.000' },
      { k: 'cat', t: 'Cắt', w: 8, f: function (x) { return '=_xlfn.MAXIFS(KT_ktCat,KT_gd,' + x('gd') + ',KT_label,' + x('label') + ')'; }, fmt: '0.000' },
      { k: 'dm', t: 'λ/[λ]', w: 8, f: function (x) { return '=_xlfn.MAXIFS(KT_ktDoManh,KT_gd,' + x('gd') + ',KT_label,' + x('label') + ')'; }, fmt: '0.000' },
      { k: 'max', t: 'Lớn nhất', w: 9, f: function (x) { return '=MAX(' + x('ben') + ':' + x('dm') + ')'; }, fmt: '0.000' },
      { k: 'kl', t: 'Kết luận', w: 9, f: function (x) { return '=IF(' + x('max') + '<1,"ĐẠT","KHÔNG ĐẠT")'; } }
    ];
    var hdTH = 9;
    var LTH = dungBang(wsTH, hdTH, colTH, keys.length, function (c, d) { return { gd: keys[d][0], label: keys[d][1] }[c.k]; });
    var rTH2 = hdTH + keys.length;
    wsTH.getCell('A4').value = 'Tỷ số lớn nhất'; wsTH.getCell('A4').font = { bold: true };
    [['Bền', 'E'], ['Ổn định', 'F'], ['Cắt', 'G'], ['λ/[λ]', 'H']].forEach(function (a, i) {
      wsTH.getCell(4, 2 + i * 2).value = a[0]; wsTH.getCell(4, 3 + i * 2).value = { formula: 'MAX(' + a[1] + (hdTH + 1) + ':' + a[1] + rTH2 + ')' }; wsTH.getCell(4, 3 + i * 2).numFmt = '0.000';
    });
    wsTH.getCell('A5').value = 'Số (giai đoạn, cây) không đạt'; wsTH.getCell('A5').font = { bold: true };
    wsTH.getCell('C5').value = { formula: 'COUNTIF(J' + (hdTH + 1) + ':J' + rTH2 + ',"KHÔNG ĐẠT")' };
    wsTH.getCell('D5').value = { formula: 'IF(C5=0,"ĐẠT – tất cả","CÓ CÂY KHÔNG ĐẠT")' }; wsTH.getCell('D5').font = { bold: true, color: { argb: DO } };
    wsTH.getCell('A6').value = 'Tổng số (giai đoạn, cây)'; wsTH.getCell('C6').value = keys.length;
    wsTH.views = [{ state: 'frozen', ySplit: hdTH }];

    // thứ tự sheet: Huong dan trước, các sheet còn lại như đã tạo
    return wb.xlsx.writeBuffer().then(function (b) { return new Uint8Array(b); });
  }

  KP.xuat.excel = xuat;
  KP.xuat.tenFileExcel = function (s) { return CC1.word.tenFileAn(['Kingpost_cong_thuc', s.duAn.ten].filter(Boolean).join('_')) + '.xlsx'; };
  var CC1 = globalThis.CC1 = globalThis.CC1 || {};
})(globalThis.KP = globalThis.KP || {});
