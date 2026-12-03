// Thuyết minh Word ổn định đáy hố đào – dựng bằng khung CC1 dùng chung (nen-tang/js/word.js):
//   1. TỔNG QUAN               – tổng quan, trình tự thi công, cơ sở và phương pháp (văn bản người dùng nhập; để trống thì tự điền)
//   2. THÔNG SỐ TÍNH TOÁN      – mỗi mặt cắt: sơ đồ, cao độ, đất, hệ số an toàn yêu cầu
//   3. KIỂM TRA ỔN ĐỊNH ĐÁY    – mỗi mặt cắt: dòng thấm; cát sôi (EC7, gradient tới hạn, Terzaghi); bùng nền; xói ngầm chân tường
//   4. KẾT LUẬN                – bảng tổng hợp hệ số an toàn đạt / không đạt
(function (OD, CC1) {
  'use strict';
  OD.baoCao = OD.baoCao || {};
  function W() { return CC1.word; }
  function dong(txt) { return String(txt == null ? '' : txt).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function capBang(text) { return W().p(text, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, keepNext: true, spacing: { before: 140, after: 60 } }); }
  function capHinh(text) { return W().p(text, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, spacing: { before: 40, after: 160 } }); }
  function boDem() { var d = {}; return function (loai, c) { var k = loai + c; d[k] = (d[k] || 0) + 1; return loai + ' ' + c + '.' + d[k]; }; }
  // Cột kết luận của bảng thông số hẹp (chữ FAIL bị bẻ dòng): đạt → "OK"; không đạt → giá trị tô đỏ + "KHÔNG ĐẠT" ghi cùng cột ngưỡng
  function ketLuan(ok, nguong) { return ok ? { dv: nguong, kl: 'OK' } : { dv: nguong + ' KHÔNG ĐẠT', nhap: true }; }

  function phan1(s) {
    var w = W(), tm = s.thuyetMinh || {}, ra = [].concat(w.tieuDeSo('1. TỔNG QUAN', 1));
    ra = ra.concat(w.tieuDeSo('1.1. Tổng quan', 2));
    var tq = dong(tm.tongQuan);
    (tq.length ? tq : ['Thuyết minh này kiểm tra ổn định đáy hố đào dưới tác dụng của nước ngầm cho ' + (s.matCat || []).length + ' mặt cắt: hiện tượng cát sôi (dòng thấm đi lên qua đáy hố), bùng nền (đẩy trồi do áp lực nước có áp dưới lớp cách nước) và xói ngầm tại chân tường vây.'])
      .forEach(function (t) { ra.push(w.doan(t)); });
    var tt = dong(tm.trinhTu);
    if (tt.length) ra = ra.concat(w.tieuDeSo('1.2. Trình tự thi công', 2)).concat(w.gachDau(tm.trinhTu));
    ra = ra.concat(w.tieuDeSo('1.' + (tt.length ? 3 : 2) + '. Cơ sở và phương pháp tính toán', 2));
    dong(tm.coSo).forEach(function (t) { ra.push(w.gach(t)); });
    [ 'Cát sôi: Eurocode 7 – EN 1997-1 (trạng thái giới hạn thủy lực HYD), gradient thủy lực tới hạn, phương pháp Terzaghi (khối đất rộng D/2 sát tường).',
      'Bùng nền: cân bằng trọng lượng các lớp đất phía trên lớp cách nước với áp lực nước có áp dưới lớp đó.',
      'Xói ngầm tại chân tường: lưới thấm (số đường dòng / đường đẳng thế), áp lực nước lỗ rỗng tại chân tường và công thức Ks.',
      'Phương pháp lấy theo bảng tính ổn định đáy hố đào của CC1; hệ số an toàn yêu cầu theo yêu cầu của dự án (mục 2).'
    ].forEach(function (t) { ra.push(w.gach(t)); });
    if (s.cheDo === 'excel') ra.push(w.doan('Lưu ý: phần đất giữa đáy hố và MNN hạ trong hố được lấy γ = γ\' như bảng tính Excel gốc.', { italics: true }));
    return ra;
  }

  // Thân mục thông số của mặt cắt i (không gồm đầu mục): ghi chú, sơ đồ, bảng cao độ – đất – FS yêu cầu
  function thongSoMc(s, k, i, hinh, dem, chuong) {
    var w = W(), f = w.f, x = w.D(), ra = [];
    {
      var mc = k.matCat[i].mc, h = mc.hinhHoc, d = mc.dat, fs = mc.fs;
      if (mc.ghiChu) ra.push(w.doan(mc.ghiChu));
      var a = hinh && hinh[i];
      if (a) {
        var tl = Math.min(1, 600 / a.w), rong = Math.round(a.w * tl), cao = Math.round(a.h * tl);
        ra.push(new x.Paragraph({ alignment: x.AlignmentType.CENTER, keepNext: true, spacing: { before: 100, after: 40 },
          children: [new x.ImageRun({ type: 'png', data: a.data, transformation: { width: rong, height: cao }, altText: { title: mc.ten, description: 'Sơ đồ mặt cắt ' + mc.ten, name: 'matcat' + i } })] }));
        ra.push(capHinh(dem('Hình', chuong) + ' Sơ đồ mặt cắt ' + mc.ten));
      }
      var dg = [{ nhan: 'Hình học (cao độ, âm dưới mặt đất)', dam: true, thut: 0 },
        { nhan: 'Cao độ chân tường vây', ky: 'z_{chân}', gt: f(h.chanTuong, 2), dv: 'm' },
        { nhan: 'Cao độ đáy hố đào', ky: 'z_{đáy}', gt: f(h.daiHo, 2), dv: 'm' },
        { nhan: 'Cao độ MNN ngoài tường vây', ky: 'z_{MNN,ng}', gt: f(h.mnnNgoai, 2), dv: 'm' }];
      if (typeof h.mnnTrong === 'number') dg.push({ nhan: 'Cao độ MNN trong hố đào (sau hạ)', ky: 'z_{MNN,tr}', gt: f(h.mnnTrong, 2), dv: 'm' });
      if (typeof h.bienKhongTham === 'number') dg.push({ nhan: 'Cao độ biên không thấm', ky: 'z_{KT}', gt: f(h.bienKhongTham, 2), dv: 'm' });
      if (mc.bat.catSoi) dg = dg.concat([{ nhan: 'Đất đáy hố đào' + (d.ten ? ' (' + d.ten + ')' : ''), dam: true, thut: 0 },
        { nhan: 'Dung trọng tự nhiên', ky: 'γ', gt: f(d.gamma, 2), dv: 'kN/m^{3}' },
        { nhan: 'Tỷ trọng hạt', ky: 'G_{s}', gt: f(d.Gs, 2), dv: '' },
        { nhan: 'Hệ số rỗng', ky: 'e', gt: f(d.e, 2), dv: '' }]);
      dg = dg.concat([{ nhan: 'Hệ số an toàn yêu cầu', dam: true, thut: 0 }]);
      if (mc.bat.catSoi) dg = dg.concat([
        { nhan: 'Cát sôi – Eurocode 7: γ_{G,dst} / γ_{G,stb}', ky: '', gt: f(s.thongSo.heSoDst, 2) + ' / ' + f(s.thongSo.heSoStb, 2), dv: '= ' + f(s.thongSo.heSoDst / s.thongSo.heSoStb, 2) },
        { nhan: 'Cát sôi – gradient tới hạn', ky: '[FS]', gt: f(fs.gradient, 2), dv: '' },
        { nhan: 'Cát sôi – Terzaghi', ky: '[FS]', gt: f(fs.terzaghi, 2), dv: '' }]);
      if (mc.bat.bungNen) dg.push({ nhan: 'Bùng nền', ky: '[F]', gt: f(fs.bungNen, 2), dv: '' });
      if (mc.bat.xoiNgam) dg.push({ nhan: 'Xói ngầm chân tường', ky: '[F]', gt: f(fs.xoiNgam, 2), dv: '' });
      ra.push(w.bangThongSo(dg, { thut: 360 }));
    }
    return ra;
  }

  function phan2(s, k, hinh, dem) {
    var w = W(), ra = [].concat(w.tieuDeSo('2. THÔNG SỐ TÍNH TOÁN', 1));
    k.matCat.forEach(function (m, i) {
      ra = ra.concat(w.tieuDeSo('2.' + (i + 1) + '. ' + m.mc.ten + (m.mc.giaiDoan ? ' – ' + m.mc.giaiDoan : ''), 2)).concat(thongSoMc(s, k, i, hinh, dem, 2));
    });
    return ra;
  }

  // Thân mục kiểm tra của mặt cắt i: n = số hiệu mục cha ("3.1"), bd = số đã dùng (các tiểu mục đánh số từ bd + 1), chuong cho số bảng
  function kiemTraMc(s, k, i, dem, n, bd, chuong) {
    var w = W(), f = w.f, ra = [], m = k.matCat[i], mc = m.mc, sh = function (j) { return n + '.' + (bd + j) + '. '; };
    {
      if (m.loi.length) { m.loi.forEach(function (t) { ra.push(w.doan('Chưa tính được: ' + t, { bold: true, color: 'FF0000' })); }); }
      var dt = m.dongTham;
      if (dt && !dt.loi.length) {
        ra = ra.concat(w.tieuDeSo(sh(1) + 'Dòng thấm quanh chân tường', 3))
          .concat(w.doan('Nước thấm từ ngoài vào hố theo đường đi xuống dọc mặt ngoài tường rồi lên dọc mặt trong. Chênh cột nước Δh = MNN ngoài − MNN trong; chiều dài đường thấm L = (z_{MNN,ng} − z_{chân}) + (z_{MNN,tr} − z_{chân}).'))
          .concat(w.bangThongSo([
            { nhan: 'Chênh cột nước', ky: 'Δh', gt: f(dt.dh, 2), dv: 'm' },
            { nhan: 'Chiều dài đường thấm', ky: 'L', gt: f(dt.L, 2), dv: 'm' },
            { nhan: 'Gradient thủy lực', ky: 'i = Δh/L', gt: f(dt.i, 4), dv: '' }]));
      }
      if (m.catSoiEC7) {
        var e = m.catSoiEC7;
        ra = ra.concat(w.tieuDeSo(sh(2) + 'Cát sôi – Eurocode 7 (EN 1997-1, HYD)', 3))
          .concat(w.doan('Điều kiện: S_{dst,d} = γ_{G,dst}·γ_{w}·i·d ≤ G\'_{stb,d} = γ_{G,stb}·(γ\'·d + γ·d\'), trong đó d là chiều cao khối đất từ chân tường đến MNN trong hố, d\' là từ MNN trong hố đến đáy hố.'))
          .concat(w.congThuc(['FS = ', { tu: 'γ\'·d + γ·d\'', mau: 'γ_{w}·i·d' }, ' ≥ ', { tu: 'γ_{G,dst}', mau: 'γ_{G,stb}' }], { giua: true }))
          .concat(w.bangThongSo([
            { nhan: 'Chiều cao khối đất đến MNN trong', ky: 'd', gt: f(e.d, 2), dv: 'm' },
            { nhan: 'Từ MNN trong đến đáy hố', ky: 'd\'', gt: f(e.dp, 2), dv: 'm' },
            { nhan: 'Dung trọng đẩy nổi', ky: 'γ\'', gt: f(e.gammaP, 2), dv: 'kN/m^{3}' },
            { nhan: 'Dung trọng phần đất trên MNN trong', ky: 'γ', gt: f(e.gammaTren, 2), dv: 'kN/m^{3}' },
            { nhan: 'Tác động gây mất ổn định', ky: 'S_{dst,d}', gt: f(e.dstF, 2), dv: 'kN/m^{2}' },
            { nhan: 'Tác động chống lại', ky: 'G\'_{stb,d}', gt: f(e.stbF, 2), dv: 'kN/m^{2}' },
            Object.assign({ nhan: 'Hệ số an toàn', ky: 'FS', gt: f(e.fs, 2) }, ketLuan(e.dat, '≥ ' + f(e.fsYc, 2)))]));
      }
      if (m.gradient) {
        var g = m.gradient;
        ra = ra.concat(w.tieuDeSo(sh(3) + 'Cát sôi – gradient thủy lực tới hạn', 3))
          .concat(w.congThuc(['i_{cr} = ', { tu: 'G_{s} − 1', mau: '1 + e' }, ',   FS = ', { tu: 'i_{cr}', mau: 'i' }], { giua: true }))
          .concat(w.bangThongSo([
            { nhan: 'Gradient tới hạn', ky: 'i_{cr}', gt: f(g.icr, 4), dv: '' },
            { nhan: 'Gradient thực tế', ky: 'i', gt: f(m.dongTham.i, 4), dv: '' },
            Object.assign({ nhan: 'Hệ số an toàn', ky: 'FS', gt: f(g.fs, 2) }, ketLuan(g.dat, '> ' + f(g.fsYc, 2)))]));
      }
      if (m.terzaghi) {
        var t = m.terzaghi;
        ra = ra.concat(w.tieuDeSo(sh(4) + 'Cát sôi – Terzaghi', 3))
          .concat(w.doan('Khối đất chống trồi có chiều cao L_{d} (từ đáy hố xuống chân tường) và chiều rộng L_{d}/2 sát tường.'))
          .concat(w.congThuc(['FS = ', { tu: '2·γ\'·L_{d}', mau: 'γ_{w}·h_{w}' }], { giua: true }))
          .concat(w.bangThongSo([
            { nhan: 'Chiều sâu ngàm dưới đáy hố', ky: 'L_{d}', gt: f(t.ld, 2), dv: 'm' },
            { nhan: 'Chênh cột nước', ky: 'h_{w}', gt: f(t.hw, 2), dv: 'm' },
            Object.assign({ nhan: 'Hệ số an toàn', ky: 'FS', gt: f(t.fs, 2) }, ketLuan(t.dat, '> ' + f(t.fsYc, 2)))]));
      }
      if (m.bungNen) {
        var b = m.bungNen;
        ra = ra.concat(w.tieuDeSo(sh(5) + 'Bùng nền – đẩy trồi do áp lực nước có áp', 3))
          .concat(w.doan('Áp lực nước có áp dưới lớp cách nước được lấy theo MNN ngoài tường; so với trọng lượng các lớp đất từ đáy hố đến đáy lớp cách nước.'))
          .concat(w.congThuc(['F = ', { tu: 'Σ γ_{i}·h_{i}', mau: 'γ_{w}·h_{w}' }], { giua: true }))
          .concat(capBang(dem('Bảng', chuong) + ' Các lớp đất phía trên lớp cách nước – ' + mc.ten))
          .concat(w.bangDayDu(['Lớp', 'h_{i} (m)', 'γ_{i} (kN/m^{3})', 'γ_{i}·h_{i} (kN/m^{2})'],
            b.lop.map(function (l) { return [l.ten || '', f(l.h, 2), f(l.gamma, 2), f(l.w, 2)]; }).concat([['Tổng', '', '', f(b.tong, 2)]]),
            [2800, 1900, 2400, 2500], { canhTrai: [0] }))
          .concat(w.bangThongSo([
            { nhan: 'Cột nước tại đáy lớp cách nước', ky: 'h_{w}', gt: f(b.hw, 2), dv: 'm' },
            { nhan: 'Áp lực nước', ky: 'γ_{w}·h_{w}', gt: f(b.hw * s.thongSo.gammaW, 2), dv: 'kN/m^{2}' },
            Object.assign({ nhan: 'Hệ số an toàn chống bùng nền', ky: 'F', gt: f(b.F, 3) }, ketLuan(b.dat, '≥ ' + f(b.fsYc, 2)))]));
        if (!b.dat) ra.push(w.doan('Kết luận: không đảm bảo ổn định chống bùng nền – cần hạ nước / giảm áp tầng chứa nước, hoặc tăng chiều sâu ngàm, hoặc tăng trọng lượng lớp đất phía trên.', { bold: true }));
      }
      if (m.xoiNgam) {
        var q = m.xoiNgam, v = q.vao;
        ra = ra.concat(w.tieuDeSo(sh(6) + 'Xói ngầm tại chân tường vây (lưới thấm)', 3))
          .concat(w.doan('Lưu lượng thấm vào hố q = k·Δh·N_{f}/N_{e}; cột nước tại chân tường h_{D} = H_{AB} − n·Δh/N_{e} − z_{D}; áp lực nước lỗ rỗng u_{D} = γ_{w}·(h_{D} − D); trọng lượng khối đất chống trồi W = γ\'·D.'))
          .concat(w.bangThongSo([
            { nhan: 'Hệ số thấm / số đường dòng N_{f} / đường thế N_{e} / số đường thế đi qua n', ky: 'k', gt: v.k.toExponential(2) + ' m/s; ' + v.Nf + ' / ' + v.Ne + ' / ' + v.n, dv: '', gtRong: true },
            { nhan: 'Chênh cột nước', ky: 'Δh', gt: f(q.dh, 2), dv: 'm' },
            { nhan: 'Lưu lượng thấm vào hố (1 m dài)', ky: 'q', gt: f(q.qGio, 4), dv: 'm^{3}/h' },
            { nhan: 'Cột nước tại chân tường', ky: 'h_{D}', gt: f(q.hD, 2), dv: 'm' },
            { nhan: 'Chiều cao khối đất đến MNN hạ', ky: 'D', gt: f(q.D, 2), dv: 'm' },
            { nhan: 'Áp lực nước có áp tại chân tường', ky: 'u_{D}', gt: f(q.uD, 2), dv: 'kN/m^{2}' },
            { nhan: 'Trọng lượng khối đất', ky: 'W', gt: f(q.W, 2), dv: 'kN/m^{2}' },
            Object.assign({ nhan: 'Hệ số an toàn F = W / u_{D}', ky: 'F', gt: f(q.F, 3) }, ketLuan(q.dat, '> ' + f(q.fsYc, 2))),
            Object.assign({ nhan: 'Công thức khác: K_{s} = 2γ\'D/(γ_{w}·Δh)', ky: 'K_{s}', gt: f(q.Ks, 3) }, ketLuan(q.datKs, '> ' + f(q.fsYc, 2)))]));
      }
    }
    return ra;
  }

  function phan3(s, k, dem) {
    var w = W(), ra = [].concat(w.tieuDeSo('3. KIỂM TRA ỔN ĐỊNH ĐÁY HỐ ĐÀO', 1));
    k.matCat.forEach(function (m, i) { ra = ra.concat(w.tieuDeSo('3.' + (i + 1) + '. ' + m.mc.ten, 2)).concat(kiemTraMc(s, k, i, dem, '3.' + (i + 1), 0, 3)); });
    return ra;
  }

  // Bảng tổng hợp + kết luận (dùng cho phần 4 độc lập và cho chương trong thuyết minh CC1 Hầm)
  function ketLuanBang(s, k, dem, chuong) {
    var w = W(), f = w.f, ra = [], hang = [];
    k.matCat.forEach(function (m) { m.bang.forEach(function (b) { hang.push([m.mc.ten, b.ten, f(b.fs, 3), f(b.fsYc, 2), b.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']); }); });
    if (hang.length) ra = ra.concat(capBang(dem('Bảng', chuong) + ' Tổng hợp hệ số an toàn ổn định đáy hố đào'))
      .concat(w.bangDayDu(['Mặt cắt', 'Kiểm tra', 'FS tính', 'FS yêu cầu', 'Kết luận'], hang, [1600, 3638, 1200, 1500, 1700], { canhTrai: [0, 1], co: 22 }));
    var chuaTinh = k.matCat.filter(function (m) { return m.loi.length; });
    ra.push(w.doan(chuaTinh.length ? 'Có ' + chuaTinh.length + ' mặt cắt chưa đủ số liệu để kết luận – xem phần kiểm tra.' :
      k.soKhongDat === 0 ? 'Đáy hố đào đảm bảo ổn định trong tất cả ' + k.soKiemTra + ' kiểm tra đã thực hiện.'
        : 'Có ' + k.soKhongDat + '/' + k.soKiemTra + ' kiểm tra KHÔNG ĐẠT – cần có biện pháp (hạ nước, giảm áp, tăng ngàm tường…) trước khi đào tới cao độ này.', { bold: true }));
    return ra;
  }

  // Chương trọn vẹn cho thuyết minh chung của phần mềm CC1 Hầm: so = số chương, hinh = { chỉ số mặt cắt: png }
  function chuong(s, k, o) {
    var w = W(), so = String(o.so), dem = o.dem || boDem(), ra = [].concat(w.tieuDeSo(so + '. ' + (o.tieuDe || 'KIỂM TRA ỔN ĐỊNH ĐÁY HỐ ĐÀO'), 1));
    ra.push(w.doan('Kiểm tra ổn định đáy hố đào do nước ngầm: cát sôi (Eurocode 7, gradient thủy lực tới hạn, Terzaghi), bùng nền do nước có áp và xói ngầm tại chân tường vây, cho ' + k.matCat.length + ' mặt cắt.'));
    k.matCat.forEach(function (m, i) {
      var n = so + '.' + (i + 1);
      ra = ra.concat(w.tieuDeSo(n + '. ' + m.mc.ten + (m.mc.giaiDoan ? ' – ' + m.mc.giaiDoan : ''), 2))
        .concat(w.tieuDeSo(n + '.1. Thông số tính toán', 3)).concat(thongSoMc(s, k, i, o.hinh || {}, dem, so))
        .concat(kiemTraMc(s, k, i, dem, n, 1, so));
    });
    return ra.concat(w.tieuDeSo(so + '.' + (k.matCat.length + 1) + '. Kết luận', 2)).concat(ketLuanBang(s, k, dem, so));
  }

  function phan4(s, k, dem) {
    var w = W(), tm = s.thuyetMinh || {}, ra = [].concat(w.tieuDeSo('4. KẾT LUẬN', 1)).concat(ketLuanBang(s, k, dem, 4));
    dong(tm.nhanXet).forEach(function (t) { ra.push(w.gach(t)); });
    return ra;
  }

  function taoThuyetMinh(s, k, tuyChon) {
    if (!k || !k.matCat || !k.matCat.length) throw new Error('Chưa có kết quả tính toán.');
    var dem = boDem(), hinh = (tuyChon && tuyChon.hinh) || {};
    var noiDung = [].concat(phan1(s)).concat(phan2(s, k, hinh, dem)).concat(phan3(s, k, dem)).concat(phan4(s, k, dem));
    return W().taoTaiLieu(s, { tenTM: s.duAn.tenTM || 'BIỆN PHÁP THI CÔNG PHẦN HẦM', moTa: s.duAn.moTa, tieuDe: 'Thuyết minh kiểm tra ổn định đáy hố đào',
      hangMuc: s.duAn.hangMuc || 'Thuyết minh tính toán ổn định đáy hố đào', noiDung: noiDung });
  }
  function tenFile(s) { return CC1.word.tenFileAn(['Thuyet_minh_on_dinh_day_ho_dao', s.duAn.ten].filter(Boolean).join('_')) + '.docx'; }

  OD.baoCao.taoThuyetMinh = taoThuyetMinh; OD.baoCao.tenFile = tenFile; OD.baoCao.chuong = chuong; OD.baoCao.boDem = boDem;
})(globalThis.OD = globalThis.OD || {}, globalThis.CC1 = globalThis.CC1 || {});
