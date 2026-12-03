// Xuất Excel CÓ CÔNG THỨC cho bài Ổn định đáy hố đào: mỗi mặt cắt một sheet, ô chữ xanh là số liệu nhập, mọi kết quả là công thức sống.
//   OD.xuat.themSheet(wb, EJ, s, k, opt) → [{ ma, ten, fs, fsYc, dat, mc }]  (tham chiếu ô để sheet tổng hợp dùng)   opt.tienTo: tên sheet (mặc định "Day ho")
//   OD.xuat.excel(s, k, EJ) → Promise<Uint8Array>   (workbook độc lập: Tong hop + các sheet mặt cắt)
(function (OD) {
  'use strict';
  OD.xuat = OD.xuat || {};
  var XANH = 'FF1F4E79', XANH_NHAT = 'FFDDEBF7', CHU_NHAP = 'FF0000FF', DO = 'FFC00000';
  var so = function (v) { return typeof v === 'number' && isFinite(v); };
  function q(ten) { return "'" + ten + "'"; }

  function themSheet(wb, EJ, s, k, opt) {
    opt = opt || {};
    var tt = opt.tienTo || 'Day ho', ra = [];
    k.matCat.forEach(function (m, i) {
      var mc = m.mc, h = mc.hinhHoc, ten = tt + ' ' + (i + 1), ws = wb.addWorksheet(ten, { views: [{ state: 'frozen', ySplit: 2 }] });
      ws.getColumn(1).width = 54; ws.getColumn(2).width = 14; ws.getColumn(3).width = 16; ws.getColumn(4).width = 12; ws.getColumn(5).width = 16; ws.getColumn(6).width = 60;
      var r = 1;
      var tieuDe = function (txt) { r++; var c = ws.getCell(r, 1); c.value = txt; c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        for (var j = 1; j <= 6; j++) ws.getCell(r, j).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } }; r++; };
      // dong(nhan, ky, giaTri | '=công thức', donVi, {nhap, fmt, ghiChu}) → địa chỉ ô giá trị (cột C)
      var dong = function (nhan, ky, v, dv, o2) {
        o2 = o2 || {}; ws.getCell(r, 1).value = nhan; ws.getCell(r, 2).value = ky;
        var c = ws.getCell(r, 3);
        if (typeof v === 'string' && v.charAt(0) === '=') c.value = { formula: v.slice(1) }; else c.value = v === '' || v === undefined ? null : v;
        c.font = { color: { argb: o2.nhap ? CHU_NHAP : 'FF000000' }, bold: !!o2.dam }; c.numFmt = o2.fmt || '0.00'; c.alignment = { horizontal: 'right' };
        ws.getCell(r, 4).value = dv || ''; if (o2.ghiChu) ws.getCell(r, 6).value = o2.ghiChu;
        return 'C' + (r++);
      };
      ws.getCell('A1').value = 'ỔN ĐỊNH ĐÁY HỐ ĐÀO – ' + mc.ten + (mc.giaiDoan ? ' – ' + mc.giaiDoan : ''); ws.getCell('A1').font = { bold: true, size: 13 };
      ws.getCell('A2').value = 'Cao độ (m, âm dưới mặt đất). Ô chữ xanh là số liệu nhập; đổi số thì kết quả đổi theo. ' + (mc.ghiChu || ''); ws.getCell('A2').font = { italic: true, size: 9 };
      r = 3;
      tieuDe('SỐ LIỆU ĐẦU VÀO');
      var lk = function (nhom, key, v) {   // dùng số liệu chung: ô trỏ tới sheet dữ liệu chung (trống → để trống, không thành 0)
        var ref = mc.dungChung && opt.chungRef && opt.chungRef[nhom] && opt.chungRef[nhom][key];
        return ref ? '=IF(' + ref + '="","",' + ref + ')' : (so(v) ? v : null);
      };
      var zDay = dong('Cao độ đáy hố đào', 'z_đáy', lk('hinhHoc', 'daiHo', h.daiHo), 'm', { nhap: 1 });
      var zChan = dong('Cao độ chân tường vây', 'z_chân', lk('hinhHoc', 'chanTuong', h.chanTuong), 'm', { nhap: 1 });
      var zNg = dong('Cao độ MNN ngoài tường vây', 'z_MNN,ng', lk('hinhHoc', 'mnnNgoai', h.mnnNgoai), 'm', { nhap: 1 });
      var zTr = dong('Cao độ MNN trong hố đào (sau hạ nước)', 'z_MNN,tr', lk('hinhHoc', 'mnnTrong', h.mnnTrong), 'm', { nhap: 1 });
      var zAB0 = dong('Cao độ biên thấm ngoài tường (trống = MNN ngoài)', 'z_AB', so(h.bienThamNgoai) ? h.bienThamNgoai : null, 'm', { nhap: 1 });
      var zAB = dong('  → dùng trong tính toán', 'z_AB', '=IF(ISNUMBER(' + zAB0 + '),' + zAB0 + ',' + zNg + ')', 'm');
      var zKT = dong('Cao độ biên không thấm', 'z_KT', lk('hinhHoc', 'bienKhongTham', h.bienKhongTham), 'm', { nhap: 1 });
      var gam = dong('Dung trọng tự nhiên của đất đáy hố', 'γ', lk('dat', 'gamma', mc.dat.gamma), 'kN/m³', { nhap: 1 });
      var Gs = dong('Tỷ trọng hạt', 'G_s', lk('dat', 'Gs', mc.dat.Gs), '', { nhap: 1 });
      var e = dong('Hệ số rỗng', 'e', lk('dat', 'e', mc.dat.e), '', { nhap: 1 });
      var gw = dong('Trọng lượng riêng của nước', 'γ_w', s.thongSo.gammaW, 'kN/m³', { nhap: 1 });
      var gD = dong('Hệ số riêng phần EC7 – tác động gây mất ổn định', 'γG,dst', s.thongSo.heSoDst, '', { nhap: 1 });
      var gS = dong('Hệ số riêng phần EC7 – tác động chống lại', 'γG,stb', s.thongSo.heSoStb, '', { nhap: 1 });
      var che = dong('Chế độ đất trên MNN hạ (1 = γ tự nhiên, 0 = γ\' như Excel gốc)', '', s.cheDo === 'excel' ? 0 : 1, '', { nhap: 1, fmt: '0' });
      var fG = dong('FS yêu cầu – gradient tới hạn', '[FS]', mc.fs.gradient, '', { nhap: 1 });
      var fT = dong('FS yêu cầu – Terzaghi', '[FS]', mc.fs.terzaghi, '', { nhap: 1 });
      var fB = dong('FS yêu cầu – bùng nền', '[F]', mc.fs.bungNen, '', { nhap: 1 });
      var fX = dong('FS yêu cầu – xói ngầm chân tường', '[F]', mc.fs.xoiNgam, '', { nhap: 1 });
      var dat = function (cond) { return '=IF(' + cond + ',"ĐẠT","KHÔNG ĐẠT")'; };
      var tom = function (ma, tenKt, fs, fsYc, d) { ra.push({ ma: ma, ten: tenKt, fs: q(ten) + '!' + fs, fsYc: q(ten) + '!' + fsYc, dat: q(ten) + '!' + d, mc: mc.ten }); };
      m.loi.forEach(function (t) { var c = ws.getCell(r++, 1); c.value = 'Chưa tính được: ' + t; c.font = { bold: true, color: { argb: DO } }; });

      if (m.dongTham && m.catSoiEC7) {
        tieuDe('1. DÒNG THẤM QUANH CHÂN TƯỜNG');
        var dh = dong('Chênh cột nước = MNN ngoài − MNN trong', 'Δh', '=' + zNg + '-' + zTr, 'm');
        var L = dong('Chiều dài đường thấm', 'L', '=(' + zAB + '-' + zChan + ')+(' + zTr + '-' + zChan + ')', 'm', { ghiChu: 'L = (z_AB − z_chân) + (z_MNN,tr − z_chân)' });
        var i_ = dong('Gradient thủy lực', 'i', '=' + dh + '/' + L, '', { fmt: '0.0000', dam: 1 });
        var Ld = dong('Chiều sâu ngàm dưới đáy hố', 'L_d', '=' + zDay + '-' + zChan, 'm');
        tieuDe('2. CÁT SÔI – EUROCODE 7 (EN 1997-1, HYD)');
        var dp0 = dong('MNN trong → đáy hố (thô)', '', '=' + zDay + '-' + zTr, 'm');
        var d = dong('Chiều cao khối đất từ chân tường đến MNN trong', 'd', '=IF(' + dp0 + '<0,' + zDay + '-' + zChan + ',' + zTr + '-' + zChan + ')', 'm');
        var dp = dong('Từ MNN trong đến đáy hố', "d'", '=MAX(0,' + dp0 + ')', 'm');
        var gP = dong('Dung trọng đẩy nổi', "γ'", '=' + gam + '-' + gw, 'kN/m³');
        var gT = dong('Dung trọng phần đất trên MNN trong', 'γ', '=IF(' + che + '=1,' + gam + ',' + gP + ')', 'kN/m³');
        var Sd = dong('Tác động gây mất ổn định', 'S_dst,d', '=' + gD + '*' + gw + '*' + i_ + '*' + d, 'kN/m²', { ghiChu: 'γG,dst·γw·i·d' });
        var Gb = dong('Tác động chống lại', "G'_stb,d", '=' + gS + '*(' + gP + '*' + d + '+' + gT + '*' + dp + ')', 'kN/m²', { ghiChu: "γG,stb·(γ'·d + γ·d')" });
        var fe = dong('Hệ số an toàn', 'FS', '=(' + gP + '*' + d + '+' + gT + '*' + dp + ')/(' + gw + '*' + i_ + '*' + d + ')', '', { dam: 1, fmt: '0.000' });
        var fey = dong('FS yêu cầu = γG,dst / γG,stb', '[FS]', '=' + gD + '/' + gS, '', { fmt: '0.000' });
        var de = dong('Kết luận', '', dat(Gb + '>=' + Sd), '', { fmt: '@', dam: 1 }); tom('3.1', 'Cát sôi – Eurocode 7 (EN 1997-1, HYD)', fe, fey, de);
        tieuDe('3. CÁT SÔI – GRADIENT THỦY LỰC TỚI HẠN');
        var icr = dong('Gradient tới hạn = (Gs − 1)/(1 + e)', 'i_cr', '=(' + Gs + '-1)/(1+' + e + ')', '', { fmt: '0.0000' });
        var fg = dong('Hệ số an toàn = i_cr / i', 'FS', '=' + icr + '/' + i_, '', { dam: 1, fmt: '0.000' });
        var dg = dong('Kết luận (FS > FS yêu cầu)', '', dat(fg + '>' + fG), '', { fmt: '@', dam: 1 }); tom('3.2', 'Cát sôi – gradient thủy lực tới hạn', fg, fG, dg);
        tieuDe('4. CÁT SÔI – TERZAGHI');
        var ft = dong('Hệ số an toàn = 2·γ\'·L_d / (γw·Δh)', 'FS', '=2*' + gP + '*' + Ld + '/(' + gw + '*' + dh + ')', '', { dam: 1, fmt: '0.000' });
        var dt = dong('Kết luận (FS > FS yêu cầu)', '', dat(ft + '>' + fT), '', { fmt: '@', dam: 1 }); tom('3.3', 'Cát sôi – Terzaghi', ft, fT, dt);
      }
      if (m.bungNen) {
        tieuDe('5. BÙNG NỀN – ĐẨY TRỒI DO NƯỚC CÓ ÁP');
        var dayLop = dong('Cao độ đáy lớp cách nước', 'z_dayLop', mc.bungNen.dayLop, 'm', { nhap: 1 });
        ws.getCell(r, 1).value = 'Lớp (từ đáy hố đào xuống)'; ws.getCell(r, 2).value = 'Cao độ đáy'; ws.getCell(r, 3).value = 'γ (kN/m³)'; ws.getCell(r, 4).value = 'Cao độ đỉnh'; ws.getCell(r, 5).value = 'h (m)'; ws.getCell(r, 6).value = 'γ·h (kN/m²)';
        for (var jj = 1; jj <= 6; jj++) { ws.getCell(r, jj).font = { bold: true }; ws.getCell(r, jj).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH_NHAT } }; } r++;
        var r0 = r;
        mc.bungNen.lop.forEach(function (l, j) {
          ws.getCell(r, 1).value = l.ten || 'Lớp ' + (j + 1);
          var cb = ws.getCell(r, 2); cb.value = l.cotDay; cb.font = { color: { argb: CHU_NHAP } }; cb.numFmt = '0.00';
          var cg = ws.getCell(r, 3); cg.value = l.gamma; cg.font = { color: { argb: CHU_NHAP } }; cg.numFmt = '0.00';
          ws.getCell(r, 4).value = { formula: j === 0 ? zDay : 'MIN(D' + (r - 1) + ',MAX(B' + (r - 1) + ',' + dayLop + '))' }; ws.getCell(r, 4).numFmt = '0.00';
          ws.getCell(r, 5).value = { formula: 'MAX(0,D' + r + '-MAX(B' + r + ',' + dayLop + '))' }; ws.getCell(r, 5).numFmt = '0.00';
          ws.getCell(r, 6).value = { formula: 'E' + r + '*C' + r }; ws.getCell(r, 6).numFmt = '0.00'; r++;
        });
        var r1 = r - 1;
        var tong = dong('Tổng trọng lượng các lớp', 'Σγ·h', '=SUM(F' + r0 + ':F' + r1 + ')', 'kN/m²');
        var hw = dong('Cột nước tại đáy lớp cách nước = MNN ngoài − đáy lớp', 'h_w', '=' + zNg + '-' + dayLop, 'm');
        var F = dong('Hệ số an toàn chống bùng nền = Σγ·h / (γw·hw)', 'F', '=' + tong + '/(' + gw + '*' + hw + ')', '', { dam: 1, fmt: '0.000' });
        var dF = dong('Kết luận (F ≥ FS yêu cầu)', '', dat(F + '>=' + fB), '', { fmt: '@', dam: 1 }); tom('2', 'Bùng nền – đẩy trồi do nước có áp', F, fB, dF);
      }
      if (m.xoiNgam) {
        var v = m.xoiNgam.vao;
        tieuDe('6. XÓI NGẦM TẠI CHÂN TƯỜNG VÂY (LƯỚI THẤM)');
        var kk = dong('Hệ số thấm của đất', 'k', v.k, 'm/s', { nhap: 1, fmt: '0.00E+00' });
        var Nf = dong('Số đường dòng', 'N_f', v.Nf, '', { nhap: 1, fmt: '0' });
        var Ne = dong('Số đường đẳng thế', 'N_e', v.Ne, '', { nhap: 1, fmt: '0' });
        var nn = dong('Số đường đẳng thế dòng thấm đi qua đến chân tường', 'n', v.n, '', { nhap: 1, fmt: '0' });
        var zH = dong('Cao độ MNN hạ trong hố', 'z_hạ', v.haMNN, 'm', { nhap: 1 });
        var gP2 = dong("Dung trọng đẩy nổi", "γ'", v.gammaP, 'kN/m³', { nhap: 1 });
        var zK2 = dong('Cao độ biên không thấm', 'z_KT', v.bienKhongTham, 'm', { nhap: 1 });
        var dh2 = dong('Chênh cột nước = MNN ngoài − MNN hạ', 'Δh', '=' + zNg + '-' + zH, 'm');
        dong('Lưu lượng thấm vào hố (1 m dài)', 'q', '=' + kk + '*' + dh2 + '*' + Nf + '/' + Ne, 'm³/s', { fmt: '0.00E+00' });
        dong('', 'q', '=' + kk + '*' + dh2 + '*' + Nf + '/' + Ne + '*3600', 'm³/h', { fmt: '0.0000' });
        var HAB = dong('Cột nước tổng tại biên vào AB', 'H_AB', '=' + zNg + '-' + zK2, 'm');
        var dHD = dong('Tổn thất cột nước đến chân tường = n·Δh/N_e', 'ΔH_D', '=' + nn + '*' + dh2 + '/' + Ne, 'm');
        var zD = dong('Cao độ chân tường so với biên không thấm', 'z_D', '=' + zChan + '-' + zK2, 'm');
        var hD = dong('Cột nước áp lực tại chân tường', 'h_D', '=' + HAB + '-' + dHD + '-' + zD, 'm');
        var D = dong('Chiều cao khối đất từ chân tường đến MNN hạ', 'D', '=' + zH + '-' + zChan, 'm');
        var uD = dong('Áp lực nước có áp tại chân tường = γw·(h_D − D)', 'u_D', '=' + gw + '*(' + hD + '-' + D + ')', 'kN/m²');
        var W = dong("Trọng lượng khối đất = γ'·D", 'W', '=' + gP2 + '*' + D, 'kN/m²');
        var F1 = dong('Hệ số an toàn F = W / u_D', 'F', '=' + W + '/' + uD, '', { dam: 1, fmt: '0.000' });
        var d1 = dong('Kết luận (F > FS yêu cầu)', '', dat(F1 + '>' + fX), '', { fmt: '@', dam: 1 }); tom('4.1', 'Xói ngầm chân tường – cân bằng áp lực nước lỗ rỗng', F1, fX, d1);
        var Ks = dong("Công thức khác Ks = 2·γ'·D / (γw·Δh)", 'K_s', '=2*' + gP2 + '*' + D + '/(' + gw + '*' + dh2 + ')', '', { dam: 1, fmt: '0.000' });
        var d2 = dong('Kết luận (Ks > FS yêu cầu)', '', dat(Ks + '>' + fX), '', { fmt: '@', dam: 1 }); tom('4.2', 'Xói ngầm chân tường – công thức Ks', Ks, fX, d2);
      }
    });
    return ra;
  }

  // Bảng kiểm tra (Mặt cắt | Mã | Kiểm tra | FS tính | FS yêu cầu | Kết luận) từ hàng hangDau; trả địa chỉ ô đếm "KHÔNG ĐẠT"
  function bangKiemTra(ws, hangDau, ds) {
    ['Mặt cắt', 'Mã', 'Kiểm tra', 'FS tính', 'FS yêu cầu', 'Kết luận'].forEach(function (t, j) {
      var c = ws.getCell(hangDau, j + 1); c.value = t; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XANH } };
    });
    ds.forEach(function (x, i) {
      var r = hangDau + 1 + i;
      ws.getCell(r, 1).value = x.mc; ws.getCell(r, 2).value = x.ma; ws.getCell(r, 3).value = x.ten;
      ws.getCell(r, 4).value = { formula: x.fs }; ws.getCell(r, 4).numFmt = '0.000';
      ws.getCell(r, 5).value = { formula: x.fsYc }; ws.getCell(r, 5).numFmt = '0.00';
      ws.getCell(r, 6).value = { formula: x.dat }; ws.getCell(r, 6).font = { bold: true };
    });
    var rc = hangDau + ds.length + 2;
    ws.getCell(rc, 3).value = 'Số kiểm tra KHÔNG ĐẠT'; ws.getCell(rc, 6).value = { formula: 'COUNTIF(F' + (hangDau + 1) + ':F' + (hangDau + ds.length) + ',"KHÔNG ĐẠT")' };
    return 'F' + rc;
  }
  function taoSheetTongHop(wb, opt) {
    opt = opt || {};
    var ws = wb.addWorksheet(opt.tenSheet || 'Tong hop', { views: [{ state: 'frozen', ySplit: 3 }] });
    ws.getCell('A1').value = opt.tieuDe || 'TỔNG HỢP ỔN ĐỊNH ĐÁY HỐ ĐÀO'; ws.getCell('A1').font = { bold: true, size: 13 };
    [18, 8, 54, 12, 12, 16].forEach(function (w, j) { ws.getColumn(j + 1).width = w; });
    return ws;
  }
  function dienTongHop(ws, ds) { return bangKiemTra(ws, 3, ds); }

  function excel(s, k, EJ) {
    EJ = EJ || globalThis.ExcelJS;
    if (!EJ) return Promise.reject(new Error('Chưa nạp thư viện ExcelJS.'));
    if (!k || !k.matCat || !k.matCat.length) return Promise.reject(new Error('Chưa có kết quả tính toán để xuất.'));
    var wb = new EJ.Workbook(); wb.creator = 'Ổn định đáy hố đào CC1';
    var th = taoSheetTongHop(wb, {});
    dienTongHop(th, themSheet(wb, EJ, s, k, {}));
    return wb.xlsx.writeBuffer().then(function (b) { return new Uint8Array(b); });
  }

  OD.xuat.themSheet = themSheet; OD.xuat.taoSheetTongHop = taoSheetTongHop; OD.xuat.dienTongHop = dienTongHop; OD.xuat.bangKiemTra = bangKiemTra; OD.xuat.excel = excel;
})(globalThis.OD = globalThis.OD || {});
