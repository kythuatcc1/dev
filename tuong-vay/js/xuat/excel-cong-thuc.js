// Bảng tính THỦ CÔNG tường vây (công thức Excel sống) nối với số liệu PLAXIS: đổi / dán nội lực PLAXIS mới vào sheet "PLAXIS"
// là toàn bộ khả năng chịu lực, uốn, cắt, nứt và biểu đồ tính lại. Dựng lại đúng thuật toán của TV.calc (thep.js, nut.js, tinh-tat-ca.js).
//   TV.xuat.sheetCongThuc(wb, state, kq) → [mô tả biểu đồ cho CC1.excelBieuDo.chen]
// Sheet: Huong dan TT · Thong so · PLAXIS · Kha nang · Kiem tra · Nut ngoai · Nut trong · Bieu do (biểu đồ Excel thật)
// Ô có tên (Name Manager) tiền tố tv_: tv_b, tv_h, tv_Rb, tv_RbtSer, tv_aNgan…   Chữ xanh = đầu vào, chữ đen = công thức.
(function (TV) {
  'use strict';
  TV.xuat = TV.xuat || {};
  var XANH = 'FF1F4E79', CHU_NHAP = 'FF0000FF', DO_NHAT = 'FFFDE2E2';
  var D0 = 4;   // hàng dữ liệu đầu tiên của các sheet bảng (1 tiêu đề, 2 tên cột, 3 ký hiệu / đơn vị)

  function chuCot(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function q(t) { return "'" + t + "'"; }
  function nhap(o, v, fmt) { o.value = v === undefined || (typeof v === 'number' && !isFinite(v)) ? null : v; o.font = { color: { argb: CHU_NHAP } }; if (fmt) o.numFmt = fmt; return o; }
  function tieuDe(ws, t, ghi) {
    ws.getCell('A1').value = t; ws.getCell('A1').font = { bold: true, size: 13, color: { argb: XANH } };
    if (ghi) { ws.getCell('A2').value = ghi; ws.getCell('A2').font = { italic: true, size: 9, color: { argb: 'FF595959' } }; }
  }
  // Bảng theo cột: cot = [{ k, t (tên), kh (ký hiệu / đơn vị), w, fmt, f: function (c, r) → công thức (không có "=") | v: function (i) → giá trị nhập }]
  function bang(ws, cot, n, hangTen) {
    var vt = {};
    cot.forEach(function (c, j) { vt[c.k] = chuCot(j); });
    var c0 = function (r) { return function (k) { if (!vt[k]) throw new Error('Không có cột ' + k); return vt[k] + r; }; };
    cot.forEach(function (c, j) {
      ws.getColumn(j + 1).width = c.w || 11;
      var h = ws.getCell(hangTen, j + 1); h.value = c.t; h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      var s = ws.getCell(hangTen + 1, j + 1); s.value = c.kh || ''; s.font = { italic: true, size: 9 }; s.alignment = { horizontal: 'center', wrapText: true };
    });
    ws.getRow(hangTen).height = 42;
    for (var i = 0; i < n; i++) {
      var r = hangTen + 2 + i;
      cot.forEach(function (c, j) {
        var o = ws.getCell(r, j + 1);
        if (c.v) nhap(o, c.v(i), c.fmt);
        else if (c.f) { o.value = { formula: c.f(c0(r), r, i) }; if (c.fmt) o.numFmt = c.fmt; }
      });
    }
    ws.views = [{ state: 'frozen', ySplit: hangTen + 1, xSplit: 1 }];
    return vt;
  }

  function sheetCongThuc(wb, state, kq) {
    var C = TV.calc, vl = kq.vl, tu = state.tuong, t = state.tinh;
    state = Object.assign({}, state, { _wb: wb });
    var ten = function (n, ref) { wb.definedNames.add(ref, n); };

    // ---------- Hướng dẫn ----------
    var hd = wb.addWorksheet('Huong dan TT');
    tieuDe(hd, 'BẢNG TÍNH THỦ CÔNG TƯỜNG VÂY – TCVN 5574:2018 (công thức sống, nối số liệu PLAXIS)');
    [['Dự án', [state.duAn.ten, tu.ten].filter(Boolean).join(' – ')], ['Nguồn nội lực', state.soLieu.nguonPlaxis || '(chưa có)'],
      ['Lực dọc ETABS', state.soLieu.nguonEtabs || '(dùng lực dọc PLAXIS)'], ['', ''],
      ['Quy ước màu', 'Chữ XANH DƯƠNG = số liệu đầu vào (sửa được). Chữ ĐEN = công thức (không ghi đè).'],
      ['Nối với PLAXIS', 'Sheet PLAXIS: mỗi hàng một nút tấm tường (bao các giai đoạn đã chọn), từ trên xuống. Dán bảng mới từ PLAXIS Output (Y, N_min, N_max, Q_min, Q_max, M_min, M_max; kN/m, kN·m/m, nén âm) đè lên vùng chữ xanh – mọi sheet và biểu đồ tính lại. Số hàng tối đa = số hàng đã có công thức; cần thêm hàng thì kéo công thức các sheet Kiem tra, Nut ngoai, Nut trong xuống.'],
      ['Thong so', 'Kích thước dải tường, vật liệu (giá trị gốc × hệ số triết giảm), đai, hệ số nứt φ1, φ2, φ3, β, εb1,red, giới hạn acrc,ult.'],
      ['Kha nang', 'Mỗi vùng thép một hàng (nhập từ trên xuống, z = cao độ đỉnh vùng): As, a, h0, x, M_Rd (8.1.2), Q_Rd (8.1.3, tiết diện nghiêng (89)–(92) hoặc (93)).'],
      ['Kiem tra', 'Mỗi nút PLAXIS: vùng thép áp dụng (COUNTIF – vùng kéo tới vùng kế tiếp), Mu = n·M, Qu = n·|Q|, tỷ số uốn, cắt, chịu nén giữa vết nứt nghiêng (88) và kết luận.'],
      ['Nut ngoai / Nut trong', 'Mặt ngoài chịu kéo khi M > 0 (M_max), mặt trong khi M < 0 (|M_min|). Mcrc (158)–(159), σs (172) theo xm (196), (199), Ls (174), ψs (175), acrc,i (166); ngắn hạn (157) = a1 + a2 − a3; dài hạn (156) = a1.'],
      ['Bieu do', 'Biểu đồ Excel (liên kết ô): vết nứt ngắn / dài hạn hai mặt kèm giới hạn, mô men và lực cắt theo cao độ.'],
      ['Lưu ý', 'Khi không sửa đầu vào, kết quả trùng phần mềm Tường vây CC1 (đã kiểm bằng LibreOffice tính lại). Không nứt (M ≤ Mcrc) thì acrc = 0.']
    ].forEach(function (a, i) { var r = 3 + i; hd.getCell(r, 1).value = a[0]; hd.getCell(r, 1).font = { bold: true }; hd.getCell(r, 2).value = a[1]; hd.getCell(r, 2).alignment = { wrapText: true, vertical: 'top' }; });
    hd.getColumn(1).width = 22; hd.getColumn(2).width = 130;

    // ---------- Thông số ----------
    var ts = wb.addWorksheet('Thong so');
    tieuDe(ts, 'THÔNG SỐ TÍNH TOÁN', 'Ô có tên dùng trong công thức (Công thức → Name Manager).');
    var k = vl.heSo;
    var dsTs = [
      ['tv_cheDo', 'Chế độ tính: tcvn (TCVN 5574:2018) | excel (như Excel cũ)', kq.cheDo, '', 1],
      ['tv_b', 'Bề rộng dải tính b', Number(tu.b), 'mm', 1], ['tv_h', 'Chiều dày tường h', Number(tu.h), 'mm', 1],
      ['tv_abv', 'Lớp bê tông bảo vệ (tới mép thép)', Number(tu.abv), 'mm', 1], ['tv_asp', 'Khe hở giữa hai lớp thép', Number(tu.asp), 'mm', 1],
      ['tv_k', 'Hệ số triết giảm bê tông (đổ trong dung dịch)', k, '', 1],
      ['tv_RbGoc', 'Rb gốc – ' + state.vatLieu.macBT, vl.RbGoc, 'MPa', 1], ['tv_RbtGoc', 'Rbt gốc', vl.RbtGoc, 'MPa', 1],
      ['tv_RbSerGoc', 'Rb,ser gốc', vl.RbSer / k, 'MPa', 1], ['tv_RbtSerGoc', 'Rbt,ser gốc', vl.RbtSer / k, 'MPa', 1],
      ['tv_Rb', 'Rb = Rb gốc × k', '=tv_RbGoc*tv_k', 'MPa'], ['tv_Rbt', 'Rbt = Rbt gốc × k', '=tv_RbtGoc*tv_k', 'MPa'],
      ['tv_RbSer', 'Rb,ser', '=tv_RbSerGoc*tv_k', 'MPa'], ['tv_RbtSer', 'Rbt,ser', '=tv_RbtSerGoc*tv_k', 'MPa'],
      ['tv_RbtCat', 'Rbt dùng tính cắt (excel: không giảm)', '=IF(tv_cheDo="excel",tv_RbtGoc,tv_Rbt)', 'MPa'],
      ['tv_EbNut', 'Eb tiết diện chưa nứt' + (kq.cheDo === 'excel' ? ' (nội suy theo Rb đã giảm – như Excel cũ)' : ' (Bảng 10)'), vl.EbNut, 'MPa', 1],
      ['tv_Rs', 'Rs – ' + state.vatLieu.macThep, vl.Rs, 'MPa', 1], ['tv_Rsw', 'Rsw', vl.Rsw, 'MPa', 1], ['tv_RsSer', 'Rs,ser', vl.RsSer, 'MPa', 1], ['tv_Es', 'Es', vl.Es, 'MPa', 1],
      ['tv_xiR', 'ξR: tcvn (31) 0,8/(1+Rs/(Es·0,0035)); excel ω/(1+Rs(1−ω/1,1)/400)', '=IF(tv_cheDo="excel",(0.85-0.008*tv_RbGoc)/(1+tv_Rs*(1-(0.85-0.008*tv_RbGoc)/1.1)/400),0.8/(1+tv_Rs/tv_Es/0.0035))', ''],
      ['tv_dDai', 'Đường kính đai', Number(tu.dai.phi), 'mm', 1], ['tv_sDai', 'Bước đai theo chiều cao', Number(tu.dai.buoc), 'mm', 1],
      ['tv_sNgang', 'Khoảng cách nhánh đai theo bề rộng', Number(tu.dai.buocNgang), 'mm', 1],
      ['tv_Asw', 'Asw = b/s_ngang·π·d²/4 (mọi nhánh một mặt cắt)', '=IF(AND(tv_dDai>0,tv_sNgang>0),tv_b/tv_sNgang*PI()*tv_dDai^2/4,0)', 'mm²'],
      ['tv_cat', 'Cách tính cắt: nghieng (89)–(92) | don-gian (93)', t.phuongPhapCat === 'don-gian' ? 'don-gian' : 'nghieng', '', 1],
      ['tv_n', 'Hệ số vượt tải (nội lực PLAXIS → tính toán)', Number(t.nVuotTai) || 1, '', 1],
      ['tv_mdh', 'Tỷ lệ mô men dài hạn / toàn phần', Number(t.mDaiHan), '', 1],
      ['tv_dao', 'Đảo dấu M PLAXIS (1 = giữ, −1 = đảo)', t.daoDauM ? -1 : 1, '', 1],
      ['tv_xetN', 'Kể lực dọc khi tính nứt (1 = có, 0 = không)', t.xetN ? 1 : 0, '', 1],
      ['tv_nguonN', 'Lực dọc dùng: plaxis | etabs | bao', (state.etabs && state.etabs.nguonN) || 'plaxis', '', 1],
      ['tv_beta', 'γ = Wpl/Wred (β)', Number(t.beta), '', 1], ['tv_phi1', 'φ1 dài hạn (ngắn hạn = 1,0)', Number(t.phi1Dai), '', 1],
      ['tv_phi2', 'φ2 (0,5 thép có gờ)', Number(t.phi2), '', 1], ['tv_phi3', 'φ3 (1,0 uốn / nén lệch tâm)', Number(t.phi3), '', 1],
      ['tv_eps', 'εb1,red', Number(t.epsRed), '', 1],
      ['tv_aNgan', 'acrc,ult ngắn hạn – ' + C.tenBang17(t.aNgan, t.aDai), Number(t.aNgan), 'mm', 1], ['tv_aDai', 'acrc,ult dài hạn (Bảng 17: thấm 0,2 / bảo vệ thép 0,3)', Number(t.aDai), 'mm', 1]
    ];
    ts.getCell('A3').value = 'Đại lượng'; ts.getCell('B3').value = 'Giá trị'; ts.getCell('C3').value = 'Đơn vị'; ts.getCell('D3').value = 'Tên ô';
    ['A3', 'B3', 'C3', 'D3'].forEach(function (c) { ts.getCell(c).font = { bold: true }; });
    dsTs.forEach(function (a, i) {
      var r = 4 + i; ts.getCell(r, 1).value = a[1];
      var o = ts.getCell(r, 2);
      if (typeof a[2] === 'string' && a[2].charAt(0) === '=') { o.value = { formula: a[2].slice(1) }; o.numFmt = '0.0000'; } else nhap(o, a[2]);
      ts.getCell(r, 3).value = a[3]; ts.getCell(r, 4).value = a[0]; ts.getCell(r, 4).font = { size: 9, color: { argb: 'FF7F7F7F' } };
      ten(a[0], q('Thong so') + '!$B$' + r);
    });
    ts.getColumn(1).width = 70; ts.getColumn(2).width = 14; ts.getColumn(3).width = 8; ts.getColumn(4).width = 14;

    // ---------- PLAXIS ----------
    // nút PLAXIS sắp theo cao độ giảm dần (giữ thứ tự nút khi trùng cao độ) để biểu đồ vẽ liền từ đỉnh xuống chân tường
    var thuTu = thuTuCaoDo(state.soLieu.rows || []);
    var rows = thuTu.map(function (i) { return state.soLieu.rows[i]; }), n = rows.length, dong = thuTu.map(function (i) { return (kq.dong || [])[i]; });
    var gd = giaiDoanPlaxis(state, rows);
    var px = wb.addWorksheet('PLAXIS');
    tieuDe(px, 'NỘI LỰC PLAXIS (bao các giai đoạn) – ' + (state.soLieu.nguonPlaxis || ''), gd
      ? 'Bao min / max lấy bằng công thức từ sheet "PLAXIS giai doan" (số liệu từng giai đoạn do cầu nối PLAXIS đọc). Cột ETABS: lực dọc nội suy theo cao độ.'
      : 'Dán số liệu PLAXIS Output đè lên vùng chữ xanh (kN/m, kN·m/m; N nén âm). Cột ETABS: lực dọc nội suy theo cao độ (để trống nếu không dùng).');
    var baoF = function (k2, ham) { return function (c, r) { return ham + '(' + gd.khoi(k2, r) + ')'; }; };
    var cPx = bang(px, [
      gd ? { k: 'z', t: 'Cao độ Y', kh: 'm', fmt: '0.000', f: function (c, r) { return gd.z(r); } } : { k: 'z', t: 'Cao độ Y', kh: 'm', fmt: '0.000', v: function (i) { return rows[i].z; } },
      gd ? { k: 'Nmin', t: 'N_min', kh: 'kN/m', fmt: '0.00', f: baoF('N', 'MIN') } : { k: 'Nmin', t: 'N_min', kh: 'kN/m', fmt: '0.00', v: function (i) { return rows[i].Nmin; } },
      gd ? { k: 'Nmax', t: 'N_max', kh: 'kN/m', fmt: '0.00', f: baoF('N', 'MAX') } : { k: 'Nmax', t: 'N_max', kh: 'kN/m', fmt: '0.00', v: function (i) { return rows[i].Nmax; } },
      gd ? { k: 'Qmin', t: 'Q_min', kh: 'kN/m', fmt: '0.00', f: baoF('Q', 'MIN') } : { k: 'Qmin', t: 'Q_min', kh: 'kN/m', fmt: '0.00', v: function (i) { return rows[i].Qmin; } },
      gd ? { k: 'Qmax', t: 'Q_max', kh: 'kN/m', fmt: '0.00', f: baoF('Q', 'MAX') } : { k: 'Qmax', t: 'Q_max', kh: 'kN/m', fmt: '0.00', v: function (i) { return rows[i].Qmax; } },
      gd ? { k: 'Mmin', t: 'M_min', kh: 'kN·m/m', fmt: '0.00', f: baoF('M', 'MIN') } : { k: 'Mmin', t: 'M_min', kh: 'kN·m/m', fmt: '0.00', v: function (i) { return rows[i].Mmin; } },
      gd ? { k: 'Mmax', t: 'M_max', kh: 'kN·m/m', fmt: '0.00', f: baoF('M', 'MAX') } : { k: 'Mmax', t: 'M_max', kh: 'kN·m/m', fmt: '0.00', v: function (i) { return rows[i].Mmax; } },
      { k: 'EtMin', t: 'N_min ETABS', kh: 'kN/m', fmt: '0.00', w: 13, v: function (i) { return dong[i] && typeof dong[i].NetabsMin === 'number' ? dong[i].NetabsMin : null; } },
      { k: 'EtMax', t: 'N_max ETABS', kh: 'kN/m', fmt: '0.00', w: 13, v: function (i) { return dong[i] && typeof dong[i].NetabsMax === 'number' ? dong[i].NetabsMax : null; } }
    ], n, 2);
    var P = function (k2, r) { return q('PLAXIS') + '!' + cPx[k2] + r; };

    // ---------- Khả năng ----------
    var vung = [];
    ['ngoai', 'trong'].forEach(function (mat) {
      state.thep[mat].forEach(function (d) {
        var a = C.docThep(d.l1), b2 = C.docThep(d.l2);
        if (!a && b2) { a = b2; b2 = null; }
        vung.push({ mat: mat, z: Number(d.z), d1: a ? a.d : 0, s1: a ? a.s : 0, d2: b2 ? b2.d : 0, s2: b2 ? b2.s : 0, chu: [d.l1, d.l2].filter(Boolean).join(' + ') });
      });
    });
    var kn = wb.addWorksheet('Kha nang');
    tieuDe(kn, 'KHẢ NĂNG CHỊU LỰC THEO VÙNG THÉP (dải b)', 'Nhập mỗi mặt các vùng TỪ TRÊN XUỐNG (z giảm dần); vùng kéo dài tới vùng kế tiếp. Thêm vùng: chèn hàng trong khối của mặt đó.');
    var BC = 'IF(tv_cheDo="excel",';
    var cKn = bang(kn, [
      { k: 'mat', t: 'Mặt', w: 8, v: function (i) { return vung[i].mat === 'ngoai' ? 'Ngoài' : 'Trong'; } },
      { k: 'z', t: 'z đỉnh vùng', kh: 'm', fmt: '0.00', v: function (i) { return vung[i].z; } },
      { k: 'thep', t: 'Bố trí', w: 16, v: function (i) { return vung[i].chu; } },
      { k: 'd1', t: 'Ø lớp 1', kh: 'mm', v: function (i) { return vung[i].d1; } }, { k: 's1', t: 'a lớp 1', kh: 'mm', v: function (i) { return vung[i].s1; } },
      { k: 'd2', t: 'Ø lớp 2', kh: 'mm', v: function (i) { return vung[i].d2; } }, { k: 's2', t: 'a lớp 2', kh: 'mm', v: function (i) { return vung[i].s2; } },
      { k: 'As1', t: 'As1', kh: 'mm²/m', fmt: '0.0', f: function (c) { return 'IF(' + c('s1') + '>0,1000/' + c('s1') + '*PI()*' + c('d1') + '^2/4,0)'; } },
      { k: 'As2', t: 'As2', kh: 'mm²/m', fmt: '0.0', f: function (c) { return 'IF(' + c('s2') + '>0,1000/' + c('s2') + '*PI()*' + c('d2') + '^2/4,0)'; } },
      { k: 'As', t: 'As', kh: 'mm²/m', fmt: '0.0', f: function (c) { return c('As1') + '+' + c('As2'); } },
      { k: 'a', t: 'a trọng tâm', kh: 'mm', fmt: '0.0', f: function (c) { return 'IF(' + c('As') + '>0,(' + c('As1') + '*(tv_abv+' + c('d1') + '/2)+' + c('As2') + '*(tv_abv+' + c('d1') + '+tv_asp+' + c('d2') + '/2))/' + c('As') + ',0)'; } },
      { k: 'ds', t: 'ds tương đương', kh: 'mm', fmt: '0.0', f: function (c) { return 'IF(' + c('As') + '>0,(' + c('As1') + '*' + c('d1') + '+' + c('As2') + '*' + c('d2') + ')/' + c('As') + ',0)'; } },
      { k: 'h0', t: 'h0 = h − a', kh: 'mm', fmt: '0.0', f: function (c) { return 'tv_h-' + c('a'); } },
      { k: 'x', t: 'x = Rs·As/(Rb·b)', kh: 'mm', fmt: '0.0', f: function (c) { return 'tv_Rs*' + c('As') + '/(tv_Rb*tv_b)'; } },
      { k: 'x0', t: 'x ≤ ξR·h0', kh: 'mm', fmt: '0.0', f: function (c) { return 'MIN(' + c('x') + ',tv_xiR*' + c('h0') + ')'; } },
      { k: 'MRd', t: 'M_Rd = Rb·b·x(h0 − x/2)', kh: 'kN·m/m', fmt: '0.00', w: 13, f: function (c) { return 'IF(' + c('As') + '>0,tv_Rb*' + c('x0') + '*tv_b*(' + c('h0') + '-' + c('x0') + '/2)/1E6,0)'; } },
      { k: 'mu', t: 'μ = As/(b·h0)', kh: '%', fmt: '0.000', f: function (c) { return c('As') + '/(tv_b*' + c('h0') + ')*100'; } },
      { k: 'qsw', t: 'qsw = Rsw·Asw/s', kh: 'kN/m', fmt: '0.00', f: function () { return 'IF(tv_Asw>0,tv_Rsw*tv_Asw/tv_sDai,0)'; } },
      { k: 'qswMin', t: '0,25·Rbt·b (96)', kh: 'kN/m', fmt: '0.00', f: function () { return '0.25*tv_Rbt*1000*tv_b/1000'; } },
      { k: 'A', t: 'A = 1,5Rbt·b·h0² (90) | 6h0²qsw (97)', kh: 'kN·m', fmt: '0.00', w: 14, f: function (c) { return 'IF(' + c('qsw') + '>=' + c('qswMin') + ',1.5*tv_Rbt*1000*tv_b/1000*(' + c('h0') + '/1000)^2,6*(' + c('h0') + '/1000)^2*' + c('qsw') + ')'; } },
      { k: 'C', t: 'C ∈ [h0, 2h0]', kh: 'm', fmt: '0.000', f: function (c) { var h = '(' + c('h0') + '/1000)'; return 'IF(tv_cat="don-gian",' + h + ',IF(' + c('qsw') + '>0,MIN(2*' + h + ',MAX(' + h + ',SQRT(' + c('A') + '/(0.75*' + c('qsw') + ')))),2*' + h + '))'; } },
      { k: 'Qb', t: 'Qb', kh: 'kN/m', fmt: '0.00', f: function (c) {
        var h = '(' + c('h0') + '/1000)', bt = 'tv_Rbt*1000*tv_b/1000*' + h;
        return BC + 'ROUND(tv_RbtGoc*1000*tv_b/1000*' + h + '*0.6,0),IF(tv_cat="don-gian",0.5*' + bt + ',MIN(2.5*' + bt + ',MAX(' + c('A') + '/' + c('C') + ',IF(' + c('qsw') + '>=' + c('qswMin') + ',0.5*' + bt + ',0)))))'; } },
      { k: 'Qsw', t: 'Qsw', kh: 'kN/m', fmt: '0.00', f: function (c) { var h = '(' + c('h0') + '/1000)'; return BC + 'ROUND(SQRT(2*tv_RbtGoc*1000*tv_b/1000*' + h + '*' + c('qsw') + '),0),IF(tv_cat="don-gian",' + c('qsw') + '*' + h + ',0.75*' + c('qsw') + '*' + c('C') + '))'; } },
      { k: 'QRd', t: 'Q_Rd = Qb + Qsw', kh: 'kN/m', fmt: '0.00', f: function (c) { return 'IF(' + c('As') + '>0,' + c('Qb') + '+' + c('Qsw') + ',0)'; } },
      { k: 'Qmax', t: '0,3·Rb·b·h0 (88)', kh: 'kN/m', fmt: '0.00', f: function (c) { return BC + '"",0.3*tv_Rb*1000*tv_b/1000*' + c('h0') + '/1000)'; } }
    ], vung.length, 2);
    var nN = state.thep.ngoai.length, r1N = D0, r2N = D0 + nN - 1, r1T = D0 + nN, r2T = D0 + vung.length - 1;
    var KN = function (k2) { return q('Kha nang') + '!$' + cKn[k2] + '$1:$' + cKn[k2] + '$1000'; };
    var zN = q('Kha nang') + '!$' + cKn.z + '$' + r1N + ':$' + cKn.z + '$' + r2N, zT = q('Kha nang') + '!$' + cKn.z + '$' + r1T + ':$' + cKn.z + '$' + r2T;

    // ---------- Kiểm tra ----------
    var kt = wb.addWorksheet('Kiem tra');
    tieuDe(kt, 'KIỂM TRA UỐN, CẮT THEO CAO ĐỘ (TTGH 1) – nội lực từ sheet PLAXIS', 'Vùng thép = hàng trong sheet Kha nang (số vùng có z_đỉnh ≥ z). Tỷ số > 1 tô đỏ.');
    var N_ = function (c, mm) {
      var p = P(mm === 'min' ? 'Nmin' : 'Nmax', c.r), e = P(mm === 'min' ? 'EtMin' : 'EtMax', c.r);
      return 'IF(AND(tv_nguonN<>"plaxis",ISNUMBER(' + e + ')),IF(tv_nguonN="etabs",' + e + ',' + (mm === 'min' ? 'MIN(' : 'MAX(') + p + ',' + e + ')),' + p + ')';
    };
    var cKt = bang(kt, [
      { k: 'z', t: 'Cao độ', kh: 'm', fmt: '0.000', f: function (c, r) { return P('z', r); } },
      { k: 'vN', t: 'Hàng vùng ngoài', kh: 'Kha nang', w: 9, f: function (c, r) { return (r1N - 1) + '+MAX(1,COUNTIF(' + zN + ',">="&(' + c('z') + '-1E-9)))'; } },
      { k: 'vT', t: 'Hàng vùng trong', kh: 'Kha nang', w: 9, f: function (c, r) { return (r1T - 1) + '+MAX(1,COUNTIF(' + zT + ',">="&(' + c('z') + '-1E-9)))'; } },
      { k: 'Nmin', t: 'N_min dùng', kh: 'kN/m', fmt: '0.00', f: function (c, r) { return N_({ r: r }, 'min'); } },
      { k: 'Nmax', t: 'N_max dùng', kh: 'kN/m', fmt: '0.00', f: function (c, r) { return N_({ r: r }, 'max'); } },
      { k: 'N', t: 'N chọn (|N| lớn)', kh: 'kN/m, nén −', fmt: '0.00', f: function (c) { return 'IF(ABS(' + c('Nmin') + ')>=ABS(' + c('Nmax') + '),' + c('Nmin') + ',' + c('Nmax') + ')'; } },
      { k: 'Mng', t: 'M kéo mặt ngoài (tc)', kh: 'kN·m/m', fmt: '0.00', f: function (c, r) { return 'MAX(0,tv_dao*' + P('Mmax', r) + ')'; } },
      { k: 'Mtr', t: 'M kéo mặt trong (tc)', kh: 'kN·m/m', fmt: '0.00', f: function (c, r) { return 'MAX(0,-tv_dao*' + P('Mmin', r) + ')'; } },
      { k: 'MuN', t: 'Mu ngoài = n·M', kh: 'kN·m/m', fmt: '0.00', f: function (c) { return c('Mng') + '*tv_n'; } },
      { k: 'MRN', t: 'M_Rd ngoài', kh: 'kN·m/m', fmt: '0.00', f: function (c) { return 'INDEX(' + KN('MRd') + ',' + c('vN') + ')'; } },
      { k: 'tyN', t: 'Mu/M_Rd ngoài', fmt: '0.000', f: function (c) { return 'IF(' + c('MRN') + '>0,' + c('MuN') + '/' + c('MRN') + ',"")'; } },
      { k: 'MuT', t: 'Mu trong = n·|M|', kh: 'kN·m/m', fmt: '0.00', f: function (c) { return c('Mtr') + '*tv_n'; } },
      { k: 'MRT', t: 'M_Rd trong', kh: 'kN·m/m', fmt: '0.00', f: function (c) { return 'INDEX(' + KN('MRd') + ',' + c('vT') + ')'; } },
      { k: 'tyT', t: 'Mu/M_Rd trong', fmt: '0.000', f: function (c) { return 'IF(' + c('MRT') + '>0,' + c('MuT') + '/' + c('MRT') + ',"")'; } },
      { k: 'Qu', t: 'Qu = n·max|Q|', kh: 'kN/m', fmt: '0.00', f: function (c, r) { return 'MAX(ABS(' + P('Qmin', r) + '),ABS(' + P('Qmax', r) + '))*tv_n'; } },
      { k: 'QR', t: 'Q_Rd (nhỏ hơn hai mặt)', kh: 'kN/m', fmt: '0.00', f: function (c) { return 'MIN(IF(INDEX(' + KN('QRd') + ',' + c('vN') + ')>0,INDEX(' + KN('QRd') + ',' + c('vN') + '),1E+99),IF(INDEX(' + KN('QRd') + ',' + c('vT') + ')>0,INDEX(' + KN('QRd') + ',' + c('vT') + '),1E+99))'; } },
      { k: 'tyQ', t: 'Qu/Q_Rd', fmt: '0.000', f: function (c) { return 'IF(' + c('QR') + '<1E+98,' + c('Qu') + '/' + c('QR') + ',"")'; } },
      { k: 'ty88', t: 'Qu/(0,3Rb·b·h0) (88)', fmt: '0.000', w: 12, f: function (c) { return 'IF(ISNUMBER(INDEX(' + KN('Qmax') + ',' + c('vN') + ')),' + c('Qu') + '/INDEX(' + KN('Qmax') + ',' + c('vN') + '),"")'; } },
      { k: 'Ne', t: 'N nén dùng tính nứt', kh: 'kN/m, nén +', fmt: '0.00', f: function (c) { return 'IF(tv_xetN=1,-' + c('N') + ',0)'; } },
      { k: 'aNN', t: 'acrc ngắn hạn ngoài', kh: 'mm', fmt: '0.000', f: function (c, r) { return q('Nut ngoai') + '!$AS' + r; } },
      { k: 'aDN', t: 'acrc dài hạn ngoài', kh: 'mm', fmt: '0.000', f: function (c, r) { return q('Nut ngoai') + '!$AT' + r; } },
      { k: 'aNT', t: 'acrc ngắn hạn trong', kh: 'mm', fmt: '0.000', f: function (c, r) { return q('Nut trong') + '!$AS' + r; } },
      { k: 'aDT', t: 'acrc dài hạn trong', kh: 'mm', fmt: '0.000', f: function (c, r) { return q('Nut trong') + '!$AT' + r; } },
      { k: 'nut', t: 'Kết luận nứt', w: 12, f: function (c, r) { return 'IF(OR(' + q('Nut ngoai') + '!$AR' + r + '="NOT OK",' + q('Nut trong') + '!$AR' + r + '="NOT OK"),"NOT OK","OK")'; } },
      { k: 'kl', t: 'Kết luận', w: 12, f: function (c) { return 'IF(OR(N(' + c('tyN') + ')>1,N(' + c('tyT') + ')>1,N(' + c('tyQ') + ')>1,N(' + c('ty88') + ')>1,' + c('nut') + '="NOT OK"),"KHÔNG ĐẠT","ĐẠT")'; } },
      { k: 'MvN', t: 'M_Rd ngoài (vẽ)', kh: '+', fmt: '0.0', f: function (c) { return c('MRN'); } },
      { k: 'MvT', t: '−M_Rd trong (vẽ)', kh: '−', fmt: '0.0', f: function (c) { return '-' + c('MRT'); } },
      { k: 'Mtt', t: 'n·M_max (vẽ)', fmt: '0.0', f: function (c, r) { return 'tv_n*tv_dao*' + P('Mmax', r); } },
      { k: 'Mtt2', t: 'n·M_min (vẽ)', fmt: '0.0', f: function (c, r) { return 'tv_n*tv_dao*' + P('Mmin', r); } }
    ], n, 2);
    var rCuoi = D0 + n - 1;
    ['tyN', 'tyT', 'tyQ', 'ty88'].forEach(function (k2) {
      kt.addConditionalFormatting({ ref: cKt[k2] + D0 + ':' + cKt[k2] + rCuoi, rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: ['1'], priority: 1, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: DO_NHAT } } } }] });
    });
    ['nut', 'kl'].forEach(function (k2) {
      kt.addConditionalFormatting({ ref: cKt[k2] + D0 + ':' + cKt[k2] + rCuoi, rules: [{ type: 'containsText', operator: 'containsText', text: 'KHÔNG', priority: 2, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: DO_NHAT } } } },
        { type: 'containsText', operator: 'containsText', text: 'NOT', priority: 3, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: DO_NHAT } } } }] });
    });
    // tổng hợp cuối bảng
    var rT = rCuoi + 2, K = function (k2) { return cKt[k2] + D0 + ':' + cKt[k2] + rCuoi; };
    [['Mu/M_Rd lớn nhất – ngoài', 'MAX(' + K('tyN') + ')'], ['Mu/M_Rd lớn nhất – trong', 'MAX(' + K('tyT') + ')'], ['Qu/Q_Rd lớn nhất', 'MAX(' + K('tyQ') + ')'],
      ['Qu/(0,3Rb·b·h0) lớn nhất', 'MAX(' + K('ty88') + ')'], ['acrc ngắn hạn lớn nhất (ngoài / trong)', 'MAX(' + K('aNN') + ',' + K('aNT') + ')'], ['acrc dài hạn lớn nhất', 'MAX(' + K('aDN') + ',' + K('aDT') + ')'],
      ['Số cao độ KHÔNG ĐẠT', 'COUNTIF(' + K('kl') + ',"KHÔNG ĐẠT")'], ['KẾT LUẬN TƯỜNG VÂY', 'IF(COUNTIF(' + K('kl') + ',"KHÔNG ĐẠT")=0,"ĐẠT","KHÔNG ĐẠT")']].forEach(function (a, i) {
      kt.getCell(rT + i, 1).value = a[0]; kt.getCell(rT + i, 1).font = { bold: true };
      var o = kt.getCell(rT + i, 6); o.value = { formula: a[1] }; o.numFmt = '0.000'; o.font = { bold: true };
    });
    kt.mergeCells(rT, 1, rT, 5);

    // ---------- Nứt từng mặt ----------
    function sheetNut(tenSh, keo, nen, Mk) {
      var ws = wb.addWorksheet(tenSh);
      tieuDe(ws, 'KIỂM TRA NỨT – MẶT ' + (keo === 'vN' ? 'NGOÀI' : 'TRONG') + ' CHỊU KÉO (TCVN 5574:2018 mục 8.2.2)', 'Dựng lại từng cột sheet "Kiểm tra nứt TCVN 2018" của Excel CC1; N nén dương. Chữ đỏ ở kết luận khi vượt acrc,ult.');
      var KT = function (k2, r) { return q('Kiem tra') + '!$' + cKt[k2] + r; };
      var I = function (k2, r, ve) { return 'INDEX(' + KN(k2) + ',' + KT(ve, r) + ')'; };
      function vungF(c, m) {   // xm (199), Ared, Ired, σs (172) dưới mô men m (ô) và N
        return {
          xm: 'IF(' + m + '>0,MAX(1,MIN(' + c('h0') + '-1,' + c('xM') + '+' + c('Ired0') + '*(' + c('N') + '*1000)/(' + c('Ared0') + '*(' + m + '*1E6)))),0)',
          A: function (xm) { return 'tv_b*' + xm + '+' + c('as') + '*(' + c('AK') + '+' + c('AL') + ')'; },
          I: function (xm) { return 'tv_b*' + xm + '^3/3+' + c('as') + '*(' + c('AK') + '*(' + c('h0') + '-' + xm + ')^2+' + c('AL') + '*(' + xm + '-' + c('AN') + ')^2)'; },
          s: function (xm, A, Iv) { return 'IF(' + m + '>0,MAX(0,MIN(tv_RsSer,(' + m + '*1E6*(' + c('h0') + '-' + xm + ')/' + Iv + '-' + c('N') + '*1000/' + A + ')*' + c('as') + ')),0)'; }
        };
      }
      var cot = [
        { k: 'z', t: 'Cao độ', kh: 'm', fmt: '0.000', f: function (c, r) { return KT('z', r); } },
        { k: 'M', t: 'M toàn phần', kh: 'kN·m/m', fmt: '0.00', f: function (c, r) { return KT(Mk, r); } },
        { k: 'Mdh', t: 'M dài hạn', kh: 'kN·m/m', fmt: '0.00', f: function (c) { return c('M') + '*tv_mdh'; } },
        { k: 'N', t: 'N (= Ndh)', kh: 'kN/m nén +', fmt: '0.00', f: function (c, r) { return KT('Ne', r); } },
        { k: 'AK', t: 'As kéo', kh: 'mm²', fmt: '0.0', f: function (c, r) { return I('As', r, keo); } },
        { k: 'AL', t: 'As nén', kh: 'mm²', fmt: '0.0', f: function (c, r) { return I('As', r, nen); } },
        { k: 'AM', t: 'a kéo', kh: 'mm', fmt: '0.0', f: function (c, r) { return I('a', r, keo); } },
        { k: 'AN', t: "a' nén", kh: 'mm', fmt: '0.0', f: function (c, r) { return 'IF(' + c('AL') + '>0,' + I('a', r, nen) + ',0)'; } },
        { k: 'AO', t: 'ds', kh: 'mm', fmt: '0.0', f: function (c, r) { return I('ds', r, keo); } },
        { k: 'h0', t: 'h0', kh: 'mm', fmt: '0.0', f: function (c) { return 'tv_h-' + c('AM'); } },
        { k: 'alpha', t: 'α = Es/Eb', fmt: '0.000', f: function () { return 'tv_Es/tv_EbNut'; } },
        { k: 'Ared0', t: 'Ared', kh: 'mm²', fmt: '0', f: function (c) { return 'tv_b*tv_h+' + c('alpha') + '*(' + c('AK') + '+' + c('AL') + ')'; } },
        { k: 'yt', t: 'yt', kh: 'mm', fmt: '0.0', f: function (c) { return '(tv_b*tv_h^2/2+' + c('alpha') + '*(' + c('AK') + '*' + c('AM') + '+' + c('AL') + '*(tv_h-' + c('AN') + ')))/' + c('Ared0'); } },
        { k: 'Ired0', t: 'Ired', kh: 'mm⁴', fmt: '0.000E+00', w: 13, f: function (c) { return 'tv_b*tv_h^3/12+tv_b*tv_h*(tv_h/2-' + c('yt') + ')^2+' + c('alpha') + '*(' + c('AK') + '*(' + c('yt') + '-' + c('AM') + ')^2+' + c('AL') + '*(tv_h-' + c('AN') + '-' + c('yt') + ')^2)'; } },
        { k: 'Wpl', t: 'Wpl = γ·Wred', kh: 'mm³', fmt: '0.000E+00', w: 13, f: function (c) { return 'tv_beta*' + c('Ired0') + '/' + c('yt'); } },
        { k: 'ex', t: 'ex = Wred/Ared', kh: 'mm', fmt: '0.0', f: function (c) { return c('Ired0') + '/' + c('yt') + '/' + c('Ared0'); } },
        { k: 'Mcrc', t: 'Mcrc (158)', kh: 'kN·m/m', fmt: '0.00', f: function (c) { return 'MAX(0,(tv_RbtSer*' + c('Wpl') + '+' + c('N') + '*1000*' + c('ex') + ')/1E6)'; } },
        { k: 'tt', t: 'Trạng thái', w: 10, f: function (c) { return 'IF(' + c('M') + '<=' + c('Mcrc') + ',"Không nứt","Nứt")'; } },
        { k: 'yAbt', t: 'chiều cao vùng kéo (174)', kh: 'mm', fmt: '0.0', f: function (c) { return 'MIN(MAX(' + c('yt') + ',2*' + c('AM') + '),0.5*tv_h)'; } },
        { k: 'Ls', t: 'Ls (174)', kh: 'mm', fmt: '0.0', f: function (c) { return 'IF(' + c('AK') + '>0,MAX(10*' + c('AO') + ',100,MIN(0.5*tv_b*' + c('yAbt') + '/' + c('AK') + '*' + c('AO') + ',40*' + c('AO') + ',400)),0)'; } },
        { k: 'as', t: 'αs1 = Es/(Rb,ser/εb1,red)', fmt: '0.000', w: 12, f: function () { return 'tv_Es/(tv_RbSer/tv_eps)'; } },
        { k: 'mu', t: 'μs', fmt: '0.00000', f: function (c) { return c('AK') + '/(tv_b*' + c('h0') + ')'; } },
        { k: 'mun', t: "μ's", fmt: '0.00000', f: function (c) { return c('AL') + '/(tv_b*' + c('h0') + ')'; } },
        { k: 'xM', t: 'xm (196), N = 0', kh: 'mm', fmt: '0.0', f: function (c) { var s = '(' + c('mu') + '*' + c('as') + '+' + c('mun') + '*' + c('as') + ')'; return c('h0') + '*(SQRT(' + s + '^2+2*(' + c('mu') + '*' + c('as') + '+' + c('mun') + '*' + c('as') + '*' + c('AN') + '/' + c('h0') + '))-' + s + ')'; } }
      ];
      [['tp', 'M', 'toàn phần'], ['dh', 'Mdh', 'dài hạn'], ['cr', 'Mcrc', 'tại Mcrc']].forEach(function (g) {
        cot.push({ k: g[0] + 'x', t: 'xm ' + g[2] + ' (199)', kh: 'mm', fmt: '0.0', f: function (c) { return vungF(c, c(g[1])).xm; } });
        cot.push({ k: g[0] + 'A', t: 'Ared ' + g[2], kh: 'mm²', fmt: '0', f: function (c) { return vungF(c, c(g[1])).A(c(g[0] + 'x')); } });
        cot.push({ k: g[0] + 'I', t: 'Ired ' + g[2], kh: 'mm⁴', fmt: '0.000E+00', w: 13, f: function (c) { return vungF(c, c(g[1])).I(c(g[0] + 'x')); } });
        cot.push({ k: g[0] + 's', t: 'σs ' + g[2] + ' (172)', kh: 'MPa', fmt: '0.00', f: function (c) { return vungF(c, c(g[1])).s(c(g[0] + 'x'), c(g[0] + 'A'), c(g[0] + 'I')); } });
      });
      cot.push(
        { k: 'psi', t: 'ψs toàn phần (175)', fmt: '0.000', f: function (c) { return 'IF(OR(' + c('M') + '=0,' + c('M') + '<=' + c('Mcrc') + ',' + c('tps') + '<=0),0,MAX(0,MIN(1,1-0.8*' + c('crs') + '/' + c('tps') + ')))'; } },
        { k: 'psid', t: 'ψs dài hạn', fmt: '0.000', f: function (c) { return 'IF(OR(' + c('Mdh') + '=0,' + c('Mdh') + '<=' + c('Mcrc') + ',' + c('dhs') + '<=0),0,MAX(0,MIN(1,1-0.8*' + c('crs') + '/' + c('dhs') + ')))'; } },
        { k: 'a2', t: 'acrc,2 toàn phần ngắn hạn φ1=1', kh: 'mm', fmt: '0.0000', w: 13, f: function (c) { return 'tv_phi2*tv_phi3*' + c('psi') + '*' + c('tps') + '/tv_Es*' + c('Ls'); } },
        { k: 'a3', t: 'acrc,3 dài hạn ngắn hạn φ1=1', kh: 'mm', fmt: '0.0000', w: 13, f: function (c) { return 'IF(' + c('Mdh') + '>0,tv_phi2*tv_phi3*' + c('psid') + '*' + c('dhs') + '/tv_Es*' + c('Ls') + ',0)'; } },
        { k: 'a1', t: 'acrc,1 dài hạn φ1', kh: 'mm', fmt: '0.0000', w: 13, f: function (c) { return 'IF(' + c('Mdh') + '>0,tv_phi1*tv_phi2*tv_phi3*' + c('psid') + '*' + c('dhs') + '/tv_Es*' + c('Ls') + ',0)'; } },
        { k: 'aN', t: 'acrc ngắn hạn (157)', kh: 'mm', fmt: '0.0000', f: function (c) { return 'MAX(0,' + c('a1') + '+' + c('a2') + '-' + c('a3') + ')'; } },
        { k: 'aD', t: 'acrc dài hạn (156)', kh: 'mm', fmt: '0.0000', f: function (c) { return c('a1'); } },
        { k: 'kl', t: 'Kết luận', w: 11, f: function (c) { return 'IF(' + c('AK') + '<=0,"THIẾU THÉP",IF(' + c('M') + '<=' + c('Mcrc') + ',"OK",IF(AND(' + c('aN') + '<=tv_aNgan,' + c('aD') + '<=tv_aDai),"OK","NOT OK")))'; } },
        { k: 'vN', t: 'acrc ngắn hạn (vẽ)', kh: 'mm', fmt: '0.000', f: function (c) { return 'IFERROR(IF(' + c('tt') + '="Nứt",' + c('aN') + ',0),0)'; } },
        { k: 'vD', t: 'acrc dài hạn (vẽ)', kh: 'mm', fmt: '0.000', f: function (c) { return 'IFERROR(IF(' + c('tt') + '="Nứt",' + c('aD') + ',0),0)'; } });
      var vt = bang(ws, cot, n, 2);
      if (vt.kl !== 'AR' || vt.vN !== 'AS' || vt.vD !== 'AT') throw new Error('Lệch cột sheet nứt: ' + vt.kl + vt.vN + vt.vD);
      ws.addConditionalFormatting({ ref: 'AR' + D0 + ':AR' + rCuoi, rules: [{ type: 'containsText', operator: 'containsText', text: 'NOT', priority: 1, style: { font: { color: { argb: 'FFC00000' }, bold: true }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: DO_NHAT } } } }] });
      return vt;
    }
    sheetNut('Nut ngoai', 'vN', 'vT', 'Mng');
    sheetNut('Nut trong', 'vT', 'vN', 'Mtr');

    // ---------- Biểu đồ (dữ liệu giới hạn + biểu đồ Excel thật) ----------
    var bd = wb.addWorksheet('Bieu do');
    tieuDe(bd, 'BIỂU ĐỒ THEO CAO ĐỘ – liên kết công thức (đổi số liệu PLAXIS là biểu đồ đổi theo)');
    bd.getCell('A3').value = 'Đường giới hạn'; bd.getCell('A3').font = { bold: true };
    ['z', 'acrc,ult ngắn hạn', 'acrc,ult dài hạn'].forEach(function (x, j) { bd.getCell(4, j + 1).value = x; bd.getCell(4, j + 1).font = { bold: true }; });
    var zMax = q('PLAXIS') + '!$' + cPx.z + '$' + D0 + ':$' + cPx.z + '$' + rCuoi;
    bd.getCell('A5').value = { formula: 'MAX(' + zMax + ')' }; bd.getCell('A6').value = { formula: 'MIN(' + zMax + ')' };
    [5, 6].forEach(function (r) { bd.getCell(r, 2).value = { formula: 'tv_aNgan' }; bd.getCell(r, 3).value = { formula: 'tv_aDai' }; });
    bd.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
    bd.getColumn(1).width = 14; bd.getColumn(2).width = 16; bd.getColumn(3).width = 16;
    var dai = function (sh, cot) { return q(sh) + '!$' + cot + '$' + D0 + ':$' + cot + '$' + rCuoi; };
    var zR = dai('Kiem tra', cKt.z), gh = function (cot) { return q('Bieu do') + '!$' + cot + '$5:$' + cot + '$6'; }, zGh = gh('A');
    var nutBD = function (sh, tenM, cot) {
      return { sheet: 'Bieu do', tieuDe: 'Bề rộng vết nứt – mặt ' + tenM, x: { ten: 'acrc (mm)', min: 0 }, y: { ten: 'Cao độ (m)' }, viTri: cot,
        chuoi: [{ ten: 'Ngắn hạn', x: dai(sh, 'AS'), y: zR, mau: 'C55A11' }, { ten: 'Dài hạn', x: dai(sh, 'AT'), y: zR, mau: '2E75B6' },
          { ten: '[acrc] ngắn hạn', x: gh('B'), y: zGh, mau: 'C00000', net: 'dash', day: 1.25 }, { ten: '[acrc] dài hạn', x: gh('C'), y: zGh, mau: '7030A0', net: 'sysDot', day: 1.25 }] };
    };
    return [
      nutBD('Nut ngoai', 'ngoài', { cot: 4, hang: 2, rong: 8, cao: 30 }),
      nutBD('Nut trong', 'trong', { cot: 12, hang: 2, rong: 8, cao: 30 }),
      { sheet: 'Bieu do', tieuDe: 'Mô men tính toán và khả năng', x: { ten: 'M (kN·m/m)' }, y: { ten: 'Cao độ (m)' }, viTri: { cot: 4, hang: 33, rong: 8, cao: 30 },
        chuoi: [{ ten: 'n·M_max', x: dai('Kiem tra', cKt.Mtt), y: zR, mau: 'C55A11' }, { ten: 'n·M_min', x: dai('Kiem tra', cKt.Mtt2), y: zR, mau: '2E75B6' },
          { ten: 'M_Rd ngoài', x: dai('Kiem tra', cKt.MvN), y: zR, mau: 'C00000', net: 'dash', day: 1.25 }, { ten: '−M_Rd trong', x: dai('Kiem tra', cKt.MvT), y: zR, mau: '7030A0', net: 'dash', day: 1.25 }] },
      { sheet: 'Bieu do', tieuDe: 'Lực cắt tính toán và khả năng', x: { ten: 'Q (kN/m)', min: 0 }, y: { ten: 'Cao độ (m)' }, viTri: { cot: 12, hang: 33, rong: 8, cao: 30 },
        chuoi: [{ ten: 'Qu', x: dai('Kiem tra', cKt.Qu), y: zR, mau: 'C55A11' }, { ten: 'Q_Rd', x: dai('Kiem tra', cKt.QR), y: zR, mau: 'C00000', net: 'dash', day: 1.25 }] }
    ];
  }

  // Sheet "PLAXIS giai doan": số liệu từng giai đoạn của tấm tường (kết quả cầu nối PLAXIS đang lưu trong state.plaxis), nút sắp như sheet PLAXIS.
  // Chỉ dùng khi nội lực đang tính đúng là bao của các giai đoạn đó (cùng số nút, cùng cao độ). Trả null nếu không có.
  function giaiDoanPlaxis(state, rows) {
    var p = state.plaxis || {}, k = p.ketQua, ti = Number(p.tam) || 0;
    if (!k || !k.tam || !k.tam[ti] || !k.luc || !(p.chon || []).length || !/PLAXIS/.test(state.soLieu.nguonPlaxis || '')) return null;
    var t = k.tam[ti], luc = k.luc.filter(function (l) { return l.tam === ti && p.chon.indexOf(k.giaiDoan[l.gd].ma) >= 0; });
    if (!luc.length || t.y.length !== rows.length) return null;
    var nut = t.y.map(function (y, i) { return i; }).sort(function (a, b) { return t.y[b] - t.y[a] || a - b; });
    if (nut.some(function (i, j) { return Math.abs(Math.round(t.y[i] * 1e4) / 1e4 - rows[j].z) > 1e-6; })) return null;
    var cot = [{ k: 'nut', t: 'Nút', v: function (j) { return nut[j] + 1; } }, { k: 'x', t: 'X', kh: 'm', fmt: '0.000', v: function (j) { return t.x ? t.x[nut[j]] : null; } },
      { k: 'z', t: 'Y', kh: 'm', fmt: '0.000', v: function (j) { return t.y[nut[j]]; } }];
    var khoi = { N: [], Q: [], M: [] };
    ['N', 'Q', 'M'].forEach(function (d) {
      luc.forEach(function (l, li) {
        var ma = k.giaiDoan[l.gd].ma;
        [[d, ''], [d + 'mn', ' (bao min)'], [d + 'mx', ' (bao max)']].forEach(function (x) {
          if (!l[x[0]]) return;
          var key = x[0] + '_' + li; khoi[d].push(key);
          cot.push({ k: key, t: d + ' ' + ma + x[1], kh: d === 'M' ? 'kN·m/m' : 'kN/m', fmt: '0.00', w: 12, v: function (j) { return l[x[0]][nut[j]]; } });
        });
      });
    });
    var ws = state._wb.addWorksheet('PLAXIS giai doan');
    tieuDe(ws, 'NỘI LỰC TỪNG GIAI ĐOẠN – tấm ' + t.ten + ' (cầu nối PLAXIS)', 'Giai đoạn: ' + luc.map(function (l) { return k.giaiDoan[l.gd].ma + (k.giaiDoan[l.gd].ten ? ' – ' + k.giaiDoan[l.gd].ten : ''); }).join('; ') + '. Sửa / dán số mới vào đây, sheet PLAXIS lấy bao bằng MIN / MAX.');
    var vt = bang(ws, cot, rows.length, 2);
    var tenQ = q('PLAXIS giai doan');
    return {
      z: function (r) { return tenQ + '!' + vt.z + r; },
      khoi: function (d, r) { return khoi[d].map(function (key) { return tenQ + '!' + vt[key] + r; }).join(','); }
    };
  }

  function thuTuCaoDo(rows) {
    return rows.map(function (r, i) { return i; }).sort(function (a, b) { return rows[b].z - rows[a].z || a - b; });
  }
  TV.xuat.sheetCongThuc = sheetCongThuc;
  TV.xuat.thuTuCaoDo = thuTuCaoDo;
})(globalThis.TV = globalThis.TV || {});
