// Thuyết minh Word kiểm tra kingpost – cấu trúc và cách trình bày theo thuyết minh mẫu của dự án (hồ sơ thẩm tra), dựng bằng khung CC1 dùng chung
// (nen-tang/js/word.js: bìa, khung tiêu đề, trang ký, mục lục, đầu / chân trang):
//   1. TỔNG QUAN                – 1.1 tổng quan, 1.2 trình tự thi công, 1.3 cơ sở tính toán, 1.4 tiêu chuẩn, phần mềm
//   2. THÔNG SỐ TÍNH TOÁN       – địa chất, thép kingpost + tiết diện, phụ tải, tải trọng, tổ hợp, chiều dài tính toán, phương pháp kiểm tra
//   3. TÍNH TOÁN KINGPOST       – 3.1 mô hình (hình ETABS), 3.2 nội lực (hình + bảng tóm tắt), 3.3 kết quả tính toán (khổ ngang: khối thông số "Thép" +
//                                 bảng Story / Label / P, M2, M3 / bền / ổn định như mẫu), 3.4 kiểm tra chi tiết cây bất lợi nhất
//   4. KẾT LUẬN                 – PHỤ LỤC TÍNH TOÁN (khổ ngang): bảng đủ mọi cây theo từng giai đoạn
// Nội dung văn bản do người dùng nhập (state.thuyetMinh: để trống thì tự điền hoặc bỏ qua), hình lấy từ KP.hinh (tuyChon.hinh).
(function (KP, CC1) {
  'use strict';
  KP.baoCao = KP.baoCao || {};
  function W() { return CC1.word; }

  var XANH = '2E75B6', XANH_NHAT = 'BDD7EE', CO_BANG = 14;
  function tenLechTam(th) { return { M2: 'lệch tâm theo M2', M3: 'lệch tâm theo M3', 'ca-hai': 'lệch tâm cả hai phương', khong: 'không xét lệch tâm', bao: 'bao 2 trường hợp M2 / M3' }[th] || th; }
  function dong(txt) { return String(txt == null ? '' : txt).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function tenFileMoHinh(k) { return String((k.nhap && k.nhap.fileMoHinh) || '').split(/[\\/]/).pop(); }

  // Bộ đếm bảng / hình theo chương: "Bảng 2.1", "Hình 3.2"
  function boDem() {
    var d = {};
    return function (loai, chuong) { var k = loai + chuong; d[k] = (d[k] || 0) + 1; return loai + ' ' + chuong + '.' + d[k]; };
  }
  function capBang(text) {   // chú thích bảng nằm phía trên bảng (như mẫu)
    return W().p(text, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, keepNext: true, spacing: { before: 140, after: 60 } });
  }
  function capHinh(text) {   // chú thích hình nằm phía dưới hình
    return W().p(text, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, spacing: { before: 40, after: 160 } });
  }

  // ---------------- Hình minh hoạ ----------------
  function dsHinh(s, muc, hinh, so) {
    var w = W(), x = w.D(), tm = s.thuyetMinh || {}, ra = [];
    (tm.hinh || []).filter(function (h) { return h.muc === muc && hinh[h.id]; }).forEach(function (h) {
      var a = hinh[h.id], rongMax = 620, caoMax = 640;
      var tl = Math.min(1, rongMax / a.w, caoMax / a.h), rong = Math.max(40, Math.round(a.w * tl)), cao = Math.max(30, Math.round(a.h * tl));
      ra.push(new x.Paragraph({
        alignment: x.AlignmentType.CENTER, keepNext: true, spacing: { before: 100, after: 40 },
        children: [new x.ImageRun({ type: a.dinhDang === 'jpg' ? 'jpg' : 'png', data: a.data, transformation: { width: rong, height: cao },
          altText: { title: h.chuThich || 'Hình', description: h.chuThich || 'Hình minh hoạ', name: h.id } })]
      }));
      ra.push(capHinh(so('Hình', 3) + (h.chuThich ? ' ' + h.chuThich : '')));
    });
    return ra;
  }

  // ---------------- Bảng kiểu mẫu (khối thông số "Thép" và bảng kết quả xanh) ----------------
  function oBang(text, wd, o2) {
    var w = W(), x = w.D(); o2 = o2 || {};
    return w.o(w.p(text, { size: CO_BANG, bold: o2.dam, italics: o2.nghieng, color: o2.mau, align: o2.trai ? x.AlignmentType.LEFT : x.AlignmentType.CENTER, spacing: { before: 0, after: 0, line: 230 } }),
      wd, { span: o2.span, rowSpan: o2.rowSpan, fill: o2.fill, margins: { top: 15, bottom: 15, left: 30, right: 30 } });
  }
  function oTieuDe(text, wd, o2) { return oBang(text, wd, Object.assign({ dam: true, mau: 'FFFFFF', fill: XANH }, o2 || {})); }
  function oPhu(text, wd, o2) { return oBang(text, wd, Object.assign({ dam: true, fill: XANH_NHAT }, o2 || {})); }

  // Khối "Thép": ba cụm nhãn (nền xanh, chữ trắng) | ký hiệu | giá trị (đậm) | đơn vị
  function khoiThongSo(s, k) {
    var w = W(), f = w.f, x = w.D();
    var td = Object.keys(k.r.vatLieuTheoTD)[0], vl = k.r.vatLieuTheoTD[td] || {};
    var lamC = vl.f && s.vatLieu.E ? Math.PI * Math.sqrt(s.vatLieu.E / vl.f) : null;
    var cum = [
      [['Mô đun đàn hồi', 'E', f(s.vatLieu.E, 0), 'MPa'], ['Giới hạn chảy', 'f_{y}', f(vl.fy, 0), 'MPa'], ['Hệ số độ tin cậy vật liệu', 'γ_{M}', f(vl.gammaM, 2), ''], ['Cường độ tính toán', 'f', f(vl.f, 1), 'MPa']],
      [['Hệ số điều kiện làm việc', 'γ_{c}', f(s.vatLieu.gammaC, 2), ''], ['Độ lệch tâm do thi công', 'm', f((s.vatLieu.mLechTam || 0) * 100, 1) + '%', ''],
        ['Hệ số vượt tải', 'n', f(s.vatLieu.n, 2), ''], ['Cường độ chịu cắt', 'f_{v}', f(vl.fv, 1), 'MPa']],
      [['Mác thép', '', s.vatLieu.mac, ''], ['Độ mảnh giới hạn π√(E/f)', 'λ_{c}', f(lamC, 1), ''], ['Mô men lệch tâm', '', tenLechTam(s.tinhToan.lechTam), ''], ['Cách tính', '', s.tinhToan.cheDo === 'excel' ? 'như Excel' : 'TCVN 5575:2024', '']]
    ];
    var wn = [2350, 520, 880, 640], gap = 260;
    var cot = [];
    cum.forEach(function (c, i) { cot = cot.concat(wn); if (i < cum.length - 1) cot.push(gap); });
    var hang;
    // hàng tiêu đề "Thép" chỉ chiếm cụm 1: thêm ô trống cho phần còn lại để bảng đủ cột
    var rong1 = cot.reduce(function (a, b) { return a + b; }, 0) - (wn[0] + wn[1] + wn[2] + wn[3]);
    hang = [w.hangBang([oBang('Thép', wn[0] + wn[1] + wn[2] + wn[3], { span: 4, dam: true, nghieng: true, mau: 'FF0000', fill: XANH_NHAT }),
      w.o(w.p('', { size: 8, spacing: { after: 0 } }), rong1, { vien: false, span: cot.length - 4 })])];
    for (var i = 0; i < 4; i++) {
      var cells = [];
      cum.forEach(function (c, j) {
        var r = c[i];
        cells.push(oTieuDe(r[0], wn[0], { trai: true }));
        cells.push(oBang(r[1], wn[1], { dam: false }));
        cells.push(oBang(r[2], wn[2], { dam: true }));
        cells.push(oBang(r[3], wn[3], { nghieng: true }));
        if (j < cum.length - 1) cells.push(w.o(w.p('', { size: 8, spacing: { after: 0 } }), gap, { vien: false }));
      });
      hang.push(w.hangBang(cells));
    }
    return w.bang(hang, cot, { align: x.AlignmentType.CENTER });
  }

  // Một dòng kết quả cho (cây, giai đoạn) – lấy từ dòng nội lực bất lợi nhất của cây trong giai đoạn đó
  function dongKetQua(k, t) {
    var d = t.dongXau, th = d.theoTH.filter(function (a) { return a.th === d.thXauNhat; })[0], q = th.kq;
    var nl = k.nhap.noiLuc[d.iNoiLuc] || {}, sx = k.nhap.tietDien[t.tietDien] || {};
    return { story: t.story, label: t.label, P: nl.P, M2: Math.abs(nl.M2 || 0), M3: Math.abs(nl.M3 || 0), ten: t.tietDien,
      A: sx.A, Jx: sx.Jx, Jy: sx.Jy, ktBen: q.ktBen, Lx: d.Lx, Ly: d.Ly, lx: q.lx, ly: q.ly, phiX: q.phiX, phiY: q.phiY,
      mex: q.etaX * q.mx, mey: q.etaY * q.my, phiEx: q.phiEx, phiEy: q.phiEy, phiExy: q.phiExy, ktOd: q.ktOd, ktCat: q.ktCat, ktDoManh: q.ktDoManh, dat: t.dat };
  }
  var COT_KQ = [500, 560, 640, 540, 540, 1150, 520, 600, 600, 480, 520, 500, 500, 460, 460, 470, 470, 440, 440, 470, 470, 500, 480, 520, 460, 520, 560];
  function bangKetQua(ds) {
    var w = W(), f = w.f, x = w.D();
    var kl = function (ok) { return w.p(ok ? 'OK' : 'FAIL', { size: CO_BANG, bold: true, color: ok ? '000080' : 'FF0000', align: x.AlignmentType.CENTER, spacing: { before: 0, after: 0, line: 230 } }); };
    var c = COT_KQ, i = 0;
    var hang = [
      w.hangBang([oTieuDe('Story', c[0], { rowSpan: 2 }), oTieuDe('Label', c[1], { rowSpan: 2 }), oTieuDe('P', c[2]), oTieuDe('M2', c[3]), oTieuDe('M3', c[4]), oTieuDe('Tên', c[5], { rowSpan: 2 }),
        oTieuDe('Kiểm tra về bền', c[6] + c[7] + c[8] + c[9] + c[10], { span: 5 }),
        oTieuDe('Kiểm tra về ổn định', c.slice(11, 24).reduce(function (a, b) { return a + b; }, 0), { span: 13 }),
        oTieuDe('Cắt, độ mảnh', c[24] + c[25] + c[26], { span: 3 })], { header: true }),
      w.hangBang([oPhu('kN', c[2], { nghieng: true, dam: false }), oPhu('kNm', c[3], { nghieng: true, dam: false }), oPhu('kNm', c[4], { nghieng: true, dam: false }),
        oPhu('A', c[6]), oPhu('J_{x}', c[7]), oPhu('J_{y}', c[8]), oPhu('KT', c[9]), oPhu('Check', c[10]),
        oPhu('L_{x} (m)', c[11]), oPhu('L_{y} (m)', c[12]), oPhu('λ_{x}', c[13]), oPhu('λ_{y}', c[14]), oPhu('φ_{x}', c[15]), oPhu('φ_{y}', c[16]),
        oPhu('m_{e.x}', c[17]), oPhu('m_{e.y}', c[18]), oPhu('φ_{e.x}', c[19]), oPhu('φ_{e.y}', c[20]), oPhu('φ_{e.xy}', c[21]), oPhu('KT', c[22]), oPhu('Check', c[23]),
        oPhu('KT cắt', c[24]), oPhu('λ/[λ]', c[25]), oPhu('Kết luận', c[26])], { header: true })
    ];
    ds.forEach(function (r) {
      hang.push(w.hangBang([
        oBang(r.story, c[0]), oBang(r.label, c[1]), oBang(f(r.P, 1), c[2]), oBang(f(r.M2, 1), c[3]), oBang(f(r.M3, 1), c[4]), oBang(r.ten, c[5], { mau: 'FF0000' }),
        oBang(f(r.A, 1), c[6]), oBang(f(r.Jx, 0), c[7]), oBang(f(r.Jy, 0), c[8]), oBang(f(r.ktBen, 2), c[9], { dam: true }), w.o(kl(r.ktBen < 1), c[10], { margins: { top: 15, bottom: 15, left: 30, right: 30 } }),
        oBang(f(r.Lx, 2), c[11], { mau: 'FF0000' }), oBang(f(r.Ly, 2), c[12], { mau: 'FF0000' }), oBang(f(r.lx, 1), c[13]), oBang(f(r.ly, 1), c[14]), oBang(f(r.phiX, 2), c[15]), oBang(f(r.phiY, 2), c[16]),
        oBang(f(r.mex, 1), c[17]), oBang(f(r.mey, 1), c[18]), oBang(f(r.phiEx, 2), c[19]), oBang(f(r.phiEy, 2), c[20]), oBang(f(r.phiExy, 2), c[21]),
        oBang(f(r.ktOd, 2), c[22], { dam: true }), w.o(kl(r.ktOd < 1), c[23], { margins: { top: 15, bottom: 15, left: 30, right: 30 } }),
        oBang(f(r.ktCat, 2), c[24]), oBang(f(r.ktDoManh, 2), c[25]), w.o(kl(r.dat), c[26], { margins: { top: 15, bottom: 15, left: 30, right: 30 } })
      ]));
    });
    return w.bang(hang, c, { align: x.AlignmentType.CENTER });
  }

  // ---------------- 1. TỔNG QUAN ----------------
  function trinhTuTuDong(s, k) {
    var f = W().f, r = k.r, ds = [];
    var gd = r.hinhHoc.giaiDoan, doan = r.hinhHoc.doan;
    ds.push('Thi công tường vây, cọc khoan nhồi, kingpost và dầm đỉnh tường vây.');
    var matDat = s.diaChat && typeof s.diaChat.cotMatDat === 'number' ? s.diaChat.cotMatDat : null;
    var cotSan = s.hinhHoc.tang;
    gd.forEach(function (g, i) {
      var d = doan.filter(function (x) { return x.giaiDoan === g.giaiDoan; });
      var truoc = d[0], sauCung = d[d.length - 1];
      if (i === 0 && matDat != null && cotSan.length) ds.push('Đào đất đợt 1 từ cao độ mặt đất tự nhiên (' + f(matDat, 2) + ' m) tới cao độ ' + f(truoc.dinh - (s.hinhHoc.hDam || 0), 2) + ' m (đáy dầm sàn ' + g.tenTren + ').');
      ds.push('Thi công dầm sàn ' + g.tenTren + ' (cao độ ' + f(truoc.dinh, 2) + ' m).');
      if (g.cuoi) {
        ds.push('Đào đất đợt ' + (i + 1) + ' tới đáy bê tông lót móng: cao độ ' + d.map(function (x) { return f(x.day, 2); }).join(' / ') + ' m (ứng với chiều dày đài ' +
          d.map(function (x) { return f(x.dai, 1); }).join(' / ') + ' m).');
      } else {
        ds.push('Đào đất đợt ' + (i + 2) + ' tới cao độ ' + f(truoc.day, 2) + ' m so với cote ±0.000.');
      }
    });
    ds.push('Thi công đài móng, kết cấu cột vách các tầng hầm; kingpost được cắt bỏ khi kết cấu chính đủ khả năng chịu lực.');
    return ds;
  }

  function phan1(s, k) {
    var w = W(), tm = s.thuyetMinh || {};
    var ra = [].concat(w.tieuDeSo('1. TỔNG QUAN', 1))
      .concat(w.tieuDeSo('1.1. Tổng quan', 2));
    var tq = dong(tm.tongQuan);
    ra = ra.concat((tq.length ? tq : ['Kingpost là cột chống tạm bằng thép hình đỡ các sàn tầng hầm trong quá trình thi công đào đất. Thuyết minh này kiểm tra khả năng chịu lực ' +
      'của kingpost trong từng giai đoạn đào, với nội lực lấy từ mô hình ETABS và chiều dài tính toán xét đoạn ngàm tương đương trong đất bên dưới đáy hố đào.']).map(function (t) { return w.doan(t); }));
    ra = ra.concat(w.tieuDeSo('1.2. Trình tự thi công', 2));
    var tt = dong(tm.trinhTu);
    if (!tt.length) tt = trinhTuTuDong(s, k);
    ra.push(w.doan('Trình tự các bước thi công tầng hầm được mô tả như sau:'));
    tt.forEach(function (t, i) { ra.push(w.gach('Bước ' + ('0' + (i + 1)).slice(-2) + ': ' + t.replace(/^Bước\s*\d+\s*[:.-]\s*/i, ''))); });
    ra = ra.concat(w.tieuDeSo('1.3. Cơ sở tính toán', 2));
    var cs = dong(tm.coSo).concat(['Mô hình ETABS: ' + tenFileMoHinh(k) + '; tổ hợp kiểm tra: ' + (k.nhap.toHop || []).join(', ') + '.',
      'Hồ sơ địa chất: hố khoan ' + (s.diaChat.hoKhoan || '') + '.']);
    ra.push(w.doan('Thuyết minh tính toán này dựa trên các tài liệu và yêu cầu như sau:'));
    cs.forEach(function (t) { ra.push(w.gach(t)); });
    ra = ra.concat(w.tieuDeSo('1.4. Tiêu chuẩn và tài liệu tham khảo, phần mềm áp dụng', 2));
    var tc = dong(tm.tieuChuan);
    if (!tc.length) tc = ['TCVN 5575:2024 Tiêu chuẩn thiết kế - Kết cấu thép', 'TCVN 10304:2025 Móng cọc. Tiêu chuẩn thiết kế (Phụ lục A – hệ số tỷ lệ k, hệ số biến dạng αε)'];
    ra.push(w.doan('Tiêu chuẩn tham khảo:', { indent: undefined }));
    tc.forEach(function (t) { ra.push(w.gach(t)); });
    var pm = dong(tm.phanMem);
    if (!pm.length) pm = ['ETABS v23', 'Phần mềm Kingpost CC1 (kiểm tra kingpost theo TCVN 5575:2024, TCVN 10304:2025)'];
    ra.push(w.doan('Phần mềm áp dụng:', { indent: undefined }));
    pm.forEach(function (t) { ra.push(w.gach(t)); });
    return ra;
  }

  // ---------------- 2. THÔNG SỐ TÍNH TOÁN ----------------
  function phanChieuDai(s, k, soMuc, dem) {
    var w = W(), f = w.f, r = k.r;
    var ds = Object.keys(r.hinhHocTheoTD).length ? Object.keys(r.hinhHocTheoTD).map(function (t) { return [t, r.hinhHocTheoTD[t]]; }) : [['', r.hinhHoc]];
    var noi = [].concat(w.tieuDeSo(soMuc + '. Chiều dài tính toán của kingpost', 2))
      .concat(w.doan('Đoạn kingpost bên dưới đáy đào được xem như ngàm trong đất tại độ sâu l_{ε} = 2/α_{ε} (TCVN 10304:2025, Phụ lục A), với hệ số biến dạng:'))
      .concat(w.congThuc(['α_{ε} = (', { tu: 'k·b_{p}', mau: 'E·I' }, ')^{1/5}'], { giua: true }))
      .concat([w.gach('b_{p} = 1,5d + 0,5 (m) khi d < 0,8 m; b_{p} = d + 1 (m) khi d ≥ 0,8 m; d là bề rộng cản đất: uốn quanh x–x lấy bề rộng cánh B, uốn quanh y–y lấy chiều cao H.'),
        w.gach('k lấy trung bình theo chiều dày các lớp đất trong vùng h_{k} = max(l_{ε,x}, l_{ε,y}) dưới đáy đào (lượt 1 lấy k của lớp tại đáy đào).'),
        w.gach('Chiều dài tính toán L_{ef} = μ·L_{0} (công thức (139) TCVN 5575:2024), L_{0} = L + l_{ε}; μ theo Bảng 31 – ' + s.hinhHoc.lienKet.toLowerCase() + '.'),
        w.gach(s.hinhHoc.giaiDoanCuoi === 'ngam-coc' ? 'Giai đoạn cuối: chân kingpost ngàm vào cọc nhồi, l_{ε} = 0.' : 'Giai đoạn cuối: vẫn cộng đoạn ngàm trong đất l_{ε}.')]);
    ds.forEach(function (x, i) {
      var hh = x[1];
      noi = noi.concat(w.tieuDeSo(soMuc + '.' + (i + 1) + '. Tiết diện ' + (x[0] || 'kingpost'), 3))
        .concat(capBang(dem('Bảng', 2) + ' Đoạn ngàm tương đương trong đất – ' + (x[0] || 'kingpost')))
        .concat(w.bangDayDu(['Trường hợp', 'Đáy đào (m)', 'k (kN/m^{4})', 'α_{ε,x} (1/m)', 'α_{ε,y} (1/m)', 'l_{ε,x} (m)', 'l_{ε,y} (m)'], hh.truongHopDao.map(function (d) {
          return [d.ten, f(d.caoDoDao, 2), f(d.k, 0), f(d.aX, 3), f(d.aY, 3), f(d.leX, 2), f(d.leY, 2)];
        }), [1900, 1300, 1300, 1300, 1300, 1200, 1200]))
        .concat(capBang(dem('Bảng', 2) + ' Chiều dài tính toán đoạn hở – ' + (x[0] || 'kingpost')))
        .concat(w.bangDayDu(['Giai đoạn', 'Story', 'L (m)', 'L_{0,x} (m)', 'L_{0,y} (m)', 'μ', 'L_{ef,x} (m)', 'L_{ef,y} (m)'], hh.doan.map(function (d) {
          return ['GĐ' + d.giaiDoan + (d.dai != null ? ' (đài ' + f(d.dai, 1) + ' m)' : ''), d.story, f(d.L, 2), f(d.L0X, 2), f(d.L0Y, 2), f(d.mu, 2), f(d.LttX, 2), f(d.LttY, 2)];
        }), [2100, 1000, 1000, 1150, 1150, 800, 1200, 1200]));
    });
    return noi;
  }

  function phanPhuongPhap(s, soMuc) {
    var w = W();
    return [].concat(w.tieuDeSo(soMuc + '. Phương pháp kiểm tra (TCVN 5575:2024)', 2))
      .concat(w.doan('Mô men do lệch tâm thi công cộng thêm vào nội lực ETABS: M = |M_{ETABS}| + m·L_{0}·|N| với m = ' + w.f(s.vatLieu.mLechTam, 3) +
        ', ' + tenLechTam(s.tinhToan.lechTam) + '.'))
      .concat(['Độ bền (công thức (105), dạng đàn hồi): (N/A + M_{2}·x/J_{y} + M_{3}·y/J_{x})/(f_{yd}·γ_{c}) ≤ 1.',
        'Ổn định khi nén đúng tâm (công thức (6)): N/(φ·A·f_{yd}·γ_{c}) ≤ 1; φ theo công thức (7), (8), loại tiết diện theo Bảng 7 (chữ I: quanh trục khỏe loại b, quanh trục yếu loại c).',
        'Ổn định trong mặt phẳng uốn (công thức (108), (109)): N/(φ_{e}·A·f_{yd}·γ_{c}) ≤ 1, φ_{e} theo Bảng D.3 với m_{ef} = η·m, η theo Bảng D.2.',
        'Ổn định ngoài mặt phẳng uốn (công thức (110) – (113)): N/(c·φ_{y}·A·f_{yd}·γ_{c}) ≤ 1, c theo 9.2.5 và Bảng 22, không lớn hơn c_{max} (Phụ lục D) và không nhỏ hơn 0,3; φ_{b} theo Phụ lục F.',
        'Uốn trong mặt phẳng độ cứng nhỏ nhất (9.2.8, công thức (114)): N/(φ_{x}·A·f_{yd}·γ_{c}) ≤ 1.',
        'Nén lệch tâm xiên (công thức (115), (116)): N/(φ_{exy}·A·f_{yd}·γ_{c}) ≤ 1, φ_{exy} = φ_{ey}(0,6∛c + 0,4∜c).',
        'Chịu cắt (công thức (41)): V·S/(J·t·f_{v}) ≤ 1.',
        'Độ mảnh giới hạn cột chính (Bảng 33): λ ≤ 180 − 60α, α = N/(φ_{e}·A·f_{yd}·γ_{c}) ≥ 0,5.'].map(W().gach));
  }

  function phan2(s, k, dem) {
    var w = W(), f = w.f, n = k.nhap, tm = s.thuyetMinh || {};
    var td = Object.keys(n.tietDien), vlTD = k.r.vatLieuTheoTD, v1 = vlTD[td[0]] || {};
    var mac = KP.calc.vatLieu.timMac(s.vatLieu.mac) || {};
    var dem1 = {}; n.ganTietDien.forEach(function (g) { dem1[g.tietDien] = (dem1[g.tietDien] || 0) + 1; });
    var so = 0, ra = [].concat(w.tieuDeSo('2. THÔNG SỐ TÍNH TOÁN', 1));
    // 2.1 địa chất
    so++;
    ra = ra.concat(w.tieuDeSo('2.' + so + '. Thông số về địa chất', 2))
      .concat(w.doan('Số liệu địa chất theo hố khoan ' + (s.diaChat.hoKhoan || '') + '. Cao độ lớp quy về hệ cao độ của mô hình với cao độ mặt đất tự nhiên ' +
        f(s.diaChat.cotMatDat, 2) + ' m. Hệ số tỷ lệ k theo Bảng A.1 TCVN 10304:2025.'))
      .concat(capBang(dem('Bảng', 2) + ' Thông số về địa chất'))
      .concat(w.bangDayDu(['Lớp', 'Loại đất', 'Đỉnh (m)', 'Đáy (m)', 'I_{L}', 'e', 'k (kN/m^{4})'], k.lop.map(function (l) {
        return [l.ten, l.loai, f(l.dinh, 2), f(l.day, 2), f(l.IL, 2), f(l.e, 2), f(l.k, 0)];
      }), [900, 1500, 1200, 1200, 1000, 1000, 1500]));
    // 2.2 thép kingpost
    so++;
    ra = ra.concat(w.tieuDeSo('2.' + so + '. Thép kingpost', 2))
      .concat(w.doan('Sử dụng thép cho kingpost với các thông số như sau:'))
      .concat([
        'Mác thép: ' + s.vatLieu.mac + (mac.tieuChuan ? ' (' + mac.tieuChuan + ')' : ''),
        'Cường độ tiêu chuẩn: f_{y} = ' + f(v1.fy, 0) + ' MPa' + (v1.tDay ? ' (chiều dày t = ' + f(v1.tDay, 0) + ' mm, Phụ lục ' + (mac.bang ? mac.bang.charAt(0) : 'B') + ')' : ''),
        'Cường độ tính toán: f_{yd} = f_{y}/γ_{m} = ' + f(v1.f, 1) + ' MPa; cường độ chịu cắt f_{v} = 0,58f_{y}/γ_{m} = ' + f(v1.fv, 1) + ' MPa',
        'Mô đun đàn hồi: E = ' + f(s.vatLieu.E, 0) + ' MPa (Bảng B.1)',
        'Hệ số độ tin cậy về vật liệu: γ_{m} = ' + f(v1.gammaM, 2) + (s.vatLieu.gammaM === 'tam' ? ' (công trình tạm, Bảng 3)' : ' (Bảng 3)'),
        'Hệ số điều kiện làm việc: γ_{c} = ' + f(s.vatLieu.gammaC, 2) + ' (Bảng 1)'].map(w.gach))
      .concat(capBang(dem('Bảng', 2) + ' Đặc trưng tiết diện kingpost' + (td.some(function (t) { return n.tietDien[t].nguon === 'bang-tay'; }) ? ' (* tiết diện Section Designer: đặc trưng lấy từ ETABS)' : '')))
      .concat(w.bangDayDu(['Tiết diện', 'H×B×t_{w}×t_{f} (mm)', 'A (cm^{2})', 'J_{x} (cm^{4})', 'J_{y} (cm^{4})', 'i_{x} (cm)', 'i_{y} (cm)', 'f_{y} (MPa)', 'Số đoạn'], td.map(function (t) {
        var x = n.tietDien[t], v = vlTD[t] || {};
        return [t + (x.nguon === 'bang-tay' ? ' *' : ''), [x.H, x.B, x.tw, x.tf].map(function (a) { return f(a, 0); }).join('×'), f(x.A, 1), f(x.Jx, 0), f(x.Jy, 0), f(x.ix, 2), f(x.iy, 2), f(v.fy, 0), String(dem1[t] || 0)];
      }), [1700, 1800, 800, 1050, 1050, 750, 750, 750, 700], { co: 22 }));
    // 2.x phụ tải ngoài (nếu có)
    if (dong(tm.phuTai).length) {
      so++;
      ra = ra.concat(w.tieuDeSo('2.' + so + '. Phụ tải ngoài của công trình lân cận', 2)).concat(dong(tm.phuTai).map(function (t) { return w.doan(t); }));
    }
    // tải trọng tính toán
    so++;
    var tt = dong(tm.taiTrong);
    ra = ra.concat(w.tieuDeSo('2.' + so + '. Tải trọng tính toán', 2));
    if (tt.length) ra = ra.concat(tt.map(w.gach));
    else ra = ra.concat(w.doan('Tải trọng và hệ số vượt tải được khai báo trong mô hình ETABS; nội lực kingpost lấy từ các tổ hợp tải trọng bên dưới. ' +
      'Hệ số vượt tải bổ sung khi kiểm tra n = ' + f(s.vatLieu.n, 2) + '.'));
    // tổ hợp
    so++;
    var th = dong(tm.toHopTai).map(function (l) { var i = l.indexOf(':'); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, '']; });
    if (!th.length) th = (n.toHop || []).map(function (t) { return [t, 'Tổ hợp tải trọng trong mô hình ETABS']; });
    ra = ra.concat(w.tieuDeSo('2.' + so + '. Tổ hợp tải trọng', 2))
      .concat(capBang(dem('Bảng', 2) + ' Tổ hợp tải trọng'))
      .concat(w.bangDayDu(['Tổ hợp tải trọng', 'Các trường hợp tải'], th, [3200, 6400], { canhTrai: [0, 1], giuChung: false }));
    // chiều dài tính toán + phương pháp
    so++;
    ra = ra.concat(phanChieuDai(s, k, '2.' + so, dem));
    so++;
    ra = ra.concat(phanPhuongPhap(s, '2.' + so));
    return ra;
  }

  // ---------------- 3. TÍNH TOÁN KINGPOST ----------------
  function phan3a(s, k, hinh, dem, soHinh) {
    var w = W(), f = w.f, r = k.r, tang = s.hinhHoc.tang;
    var ra = [].concat(w.tieuDeSo('3. TÍNH TOÁN KINGPOST', 1))
      .concat(w.tieuDeSo('3.1. Mô hình tính toán', 2))
      .concat(w.doan('Mô hình để tính toán kingpost được thực hiện bằng phần mềm ETABS (' + tenFileMoHinh(k) + '), một mô hình cuối dùng cho mọi giai đoạn: ' +
        'Story tương ứng từng giai đoạn thi công. Cao độ các cốt sàn và độ đào sâu thêm như bảng dưới.'))
      .concat(capBang(dem('Bảng', 3) + ' Cao độ các cốt sàn'))
      .concat(w.bangDayDu(['Cốt', 'Story ETABS', 'Cao độ (m)', 'h dầm (m)', 'Đào sâu thêm (m)'], tang.map(function (t, i) {
        return [t.ten + (i === tang.length - 1 ? ' (đáy sàn)' : ''), t.story, f(t.cote, 2), i === tang.length - 1 ? '-' : f(t.hDam, 2), t.daoThem == null ? '-' : f(t.daoThem, 2)];
      }), [2000, 1700, 1700, 1700, 2000]))
      .concat(dsHinh(s, 'mo-hinh', hinh, soHinh));
    // 3.2 nội lực
    var ds = r.hinhHoc.giaiDoan.map(function (g) {
      var t = r.tongHop.filter(function (x) { return x.giaiDoan === g.giaiDoan; });
      if (!t.length) return null;
      var m = function (key) { return t.reduce(function (a, b) { return Math.abs(b[key]) > Math.abs(a[key]) ? b : a; }); };
      var p = m('P'), m2 = m('M2'), m3 = m('M3');
      return ['GĐ' + g.giaiDoan, g.story, String(t.length), f(Math.abs(p.P), 1) + ' (' + p.label + ')', f(m2.M2, 1) + ' (' + m2.label + ')', f(m3.M3, 1) + ' (' + m3.label + ')'];
    }).filter(Boolean);
    ra = ra.concat(w.tieuDeSo('3.2. Kết quả nội lực kingpost', 2))
      .concat(w.doan('Nội lực lấy từ mô hình ETABS: ' + k.nhap.cot.length + ' đoạn cột kingpost, ' + k.nhap.noiLuc.length + ' dòng nội lực (các mặt cắt) của tổ hợp ' +
        (k.nhap.toHop || []).join(', ') + '. Đoạn hở của giai đoạn đào lấy nội lực của Story tương ứng; mỗi mặt cắt kiểm tra với P, M2, M3, V2, V3 của cùng một tổ hợp. ' +
        'Giá trị lớn nhất theo từng giai đoạn như bảng dưới (mô men chưa kể lệch tâm thi công).'))
      .concat(capBang(dem('Bảng', 3) + ' Nội lực lớn nhất theo giai đoạn'))
      .concat(w.bangDayDu(['Giai đoạn', 'Story', 'Số cây', '|P|max (kN)', 'M_{2,max} (kNm)', 'M_{3,max} (kNm)'], ds, [1300, 1100, 1000, 2000, 2100, 2100], { canhTrai: [] }))
      .concat(dsHinh(s, 'noi-luc', hinh, soHinh));
    return ra;
  }

  function cayChinh(k, soCay) {
    var r = k.r, theoCay = {};
    r.tongHop.forEach(function (t) { var c = theoCay[t.label] = theoCay[t.label] || { label: t.label, ktMax: 0, ds: [] }; c.ktMax = Math.max(c.ktMax, t.ktMax); c.ds.push(t); });
    var ds = Object.keys(theoCay).map(function (a) { return theoCay[a]; }).sort(function (a, b) { return b.ktMax - a.ktMax; });
    if (soCay > 0 && soCay < ds.length) ds = ds.slice(0, soCay);
    var ra = [];
    ds.forEach(function (c) { c.ds.sort(function (a, b) { return a.giaiDoan - b.giaiDoan; }).forEach(function (t) { ra.push(dongKetQua(k, t)); }); });
    return ra;
  }

  function daiCauChu(s, w) {   // câu nêu đài áp dụng ở giai đoạn cuối
    var hh = s.hinhHoc, dai = (hh.dayDai || []).filter(function (v) { return typeof v === 'number' && v >= 0; });
    if (dai.length < 2) return [];
    var md = hh.daiMacDinh === '' || hh.daiMacDinh == null ? Math.min.apply(null, dai) : Number(hh.daiMacDinh);
    var rieng = (hh.daiCay || []).filter(function (x) { return x.dai !== '' && x.dai != null && Math.abs(Number(x.dai) - md) > 1e-9; });
    return [w.doan('Giai đoạn cuối: mỗi kingpost ứng với một chiều dày đài; mặc định đài ' + w.f(md, 2) + ' m' + (rieng.length ? ', riêng ' + rieng.map(function (x) { return x.label + ' đài ' + w.f(Number(x.dai), 2) + ' m'; }).join('; ') : '') + '.')];
  }

  function phan3b(s, k, dem) {
    var w = W(), r = k.r, tm = s.thuyetMinh || {};
    var soCay = Number(tm.soCayChinh) || 0;
    var cay = cayChinh(k, soCay);
    var tongCay = {}; r.tongHop.forEach(function (t) { tongCay[t.label] = 1; });
    return [].concat(w.tieuDeSo('3.3. Kết quả tính toán kingpost', 2))
      .concat(daiCauChu(s, w))
      .concat(w.doan('Kết quả tính toán kiểm tra kingpost theo TCVN 5575:2024. Mỗi dòng là mặt cắt bất lợi nhất của một cây kingpost trong một giai đoạn (nội lực P, M2, M3 lấy ' +
        'từ ETABS, chưa kể lệch tâm thi công). ' + (soCay > 0 && soCay < Object.keys(tongCay).length
        ? 'Bảng chỉ nêu ' + soCay + ' cây bất lợi nhất trong ' + Object.keys(tongCay).length + ' cây; kết quả đầy đủ xem phụ lục.' : 'Bảng nêu toàn bộ các cây.')))
      .concat([khoiThongSo(s, k)])
      .concat([W().p('', { spacing: { after: 120 } })])
      .concat(capBang(dem('Bảng', 3) + ' Kết quả kiểm tra kingpost'))
      .concat([bangKetQua(cay)]);
  }

  function phan3c(s, k, dem) {
    var w = W(), f = w.f, r = k.r;
    var noi = [].concat(w.tieuDeSo('3.4. Kiểm tra chi tiết cây bất lợi nhất mỗi giai đoạn', 2));
    void dem;
    r.hinhHoc.giaiDoan.forEach(function (g, i) {
      var ds = r.tongHop.filter(function (t) { return t.giaiDoan === g.giaiDoan; });
      if (!ds.length) return;
      var t = ds.reduce(function (a, b) { return b.ktMax > a.ktMax ? b : a; });
      var d = t.dongXau, th = d.theoTH.filter(function (x) { return x.th === d.thXauNhat; })[0], q = th.kq, sx = k.nhap.tietDien[t.tietDien];
      var kl = function (v) { return v < 1 ? 'OK' : 'FAIL'; };
      noi = noi.concat(w.tieuDeSo('3.4.' + (i + 1) + '. Giai đoạn ' + g.giaiDoan + ' – cây ' + t.label + ' (' + t.tietDien + ')', 3))
        .concat(w.bangThongSo([
          { nhan: 'Tổ hợp, mặt cắt', ky: '', gt: d.combo + ', trạm ' + f(d.station, 2) + ' m, ' + tenLechTam(th.th), gtRong: true },
          { nhan: 'Lực dọc', ky: 'N =', gt: f(Math.abs(th.d.P), 1), dv: 'kN' },
          { nhan: 'Mô men quanh trục yếu (kể lệch tâm)', ky: 'M_{2} =', gt: f(th.d.M2, 2), dv: 'kNm' },
          { nhan: 'Mô men quanh trục khỏe (kể lệch tâm)', ky: 'M_{3} =', gt: f(th.d.M3, 2), dv: 'kNm' },
          { nhan: 'Lực cắt', ky: 'V_{2} =', gt: f(Math.abs(th.d.V2 || 0), 1), dv: 'kN' },
          { nhan: '', ky: 'V_{3} =', gt: f(Math.abs(th.d.V3 || 0), 1), dv: 'kN' },
          { nhan: 'Đặc trưng tiết diện', ky: 'A =', gt: f(sx.A, 1), dv: 'cm^{2}' },
          { nhan: '', ky: 'J_{x} =', gt: f(sx.Jx, 0), dv: 'cm^{4}' },
          { nhan: '', ky: 'J_{y} =', gt: f(sx.Jy, 0), dv: 'cm^{4}' },
          { nhan: 'Chiều dài tính toán', ky: 'L_{ef,x} =', gt: f(th.d.Lx, 2), dv: 'm' },
          { nhan: '', ky: 'L_{ef,y} =', gt: f(th.d.Ly, 2), dv: 'm' },
          { nhan: 'Độ mảnh', ky: 'λ_{x} =', gt: f(q.lx, 1), dv: '' },
          { nhan: '', ky: 'λ_{y} =', gt: f(q.ly, 1), dv: '' },
          { nhan: 'Độ lệch tâm tương đối', ky: 'm_{x} =', gt: f(q.mx, 3), dv: '' },
          { nhan: '', ky: 'm_{y} =', gt: f(q.my, 3), dv: '' },
          { nhan: 'Hệ số ổn định nén đúng tâm (loại ' + q.loaiX + ')', ky: 'φ_{x} =', gt: f(q.phiX, 3), dv: '' },
          { nhan: 'Hệ số ổn định nén đúng tâm (loại ' + q.loaiY + ')', ky: 'φ_{y} =', gt: f(q.phiY, 3), dv: '' },
          { nhan: 'Hệ số ổn định khi uốn (Phụ lục F)', ky: 'φ_{b} =', gt: f(q.phiB, 3), dv: '' },
          { nhan: 'Hệ số c (9.2.5)', ky: 'c =', gt: f(q.c, 3), dv: '' },
          { nhan: 'Hệ số ảnh hưởng hình dạng (Bảng D.2)', ky: 'η_{x} =', gt: f(q.etaX, 3), dv: '' },
          { nhan: '', ky: 'η_{y} =', gt: f(q.etaY, 3), dv: '' },
          { nhan: 'Hệ số ổn định nén lệch tâm (Bảng D.3)', ky: 'φ_{e,x} =', gt: f(q.phiEx, 3), dv: '' },
          { nhan: '', ky: 'φ_{e,y} =', gt: f(q.phiEy, 3), dv: '' },
          { nhan: 'Nén lệch tâm xiên (116)', ky: 'φ_{exy} =', gt: f(q.phiExy, 3), dv: '' },
          { nhan: 'Kiểm tra bền (105)', ky: '', gt: f(q.ktBen, 3), dv: '≤ 1', kl: kl(q.ktBen) },
          { nhan: 'Kiểm tra ổn định – lớn nhất của (6), (108), (110), (114), (115)', ky: '', gt: f(q.ktOd, 3), dv: '≤ 1', kl: kl(q.ktOd) },
          { nhan: 'Kiểm tra cắt (41)', ky: '', gt: f(q.ktCat, 3), dv: '≤ 1', kl: kl(q.ktCat) },
          { nhan: 'Độ mảnh lớn nhất (Bảng 33)', ky: 'λ_{max} =', gt: f(q.lamMax, 1), dv: '' },
          { nhan: 'Độ mảnh giới hạn 180 − 60α', ky: '[λ] =', gt: f(q.lamGH, 1), dv: '', kl: kl(q.ktDoManh) }
        ]));
    });
    return noi;
  }

  function phanKetLuan(s, k) {
    var w = W(), f = w.f, r = k.r;
    var ten = { ktBen: 'độ bền', ktOd: 'ổn định', ktCat: 'chịu cắt', ktDoManh: 'độ mảnh' };
    return [].concat(w.tieuDeSo('4. KẾT LUẬN', 1))
      .concat(['ktBen', 'ktOd', 'ktCat', 'ktDoManh'].map(function (x) {
        var m = r.max[x];
        return w.gach('Tỷ số kiểm tra ' + ten[x] + ' lớn nhất: ' + f(m.giaTri, 3) + ' (giai đoạn ' + m.giaiDoan + ', cây ' + m.label + ').');
      }))
      .concat(w.doan(r.soKhongDat === 0
        ? 'Kingpost đảm bảo khả năng chịu lực trong tất cả các giai đoạn thi công đã xét (' + r.tongHop.length + ' đoạn kiểm tra).'
        : 'Có ' + r.soKhongDat + '/' + r.tongHop.length + ' đoạn kiểm tra KHÔNG ĐẠT – cần tăng tiết diện, bổ sung giằng hoặc điều chỉnh trình tự đào cho các cây này.',
        { bold: true }));
  }

  // ---------------- Phụ lục: bảng đủ mọi cây từng giai đoạn ----------------
  function phuLuc(s, k, dem) {
    var w = W(), r = k.r;
    var ra = [].concat(w.tieuDeSo('PHỤ LỤC TÍNH TOÁN', 1))
      .concat(w.doan('Kết quả kiểm tra đầy đủ các cây kingpost theo từng giai đoạn (mặt cắt bất lợi nhất của mỗi cây, sắp xếp theo tỷ số lớn nhất).'));
    r.hinhHoc.giaiDoan.forEach(function (g, i) {
      var ds = r.tongHop.filter(function (t) { return t.giaiDoan === g.giaiDoan; }).sort(function (a, b) { return b.ktMax - a.ktMax; });
      if (!ds.length) return;
      ra = ra.concat(w.tieuDeSo('Giai đoạn ' + g.giaiDoan + ' – đoạn hở Story ' + g.story, 2))
        .concat(capBang(dem('Bảng', 'PL') + ' Kết quả kiểm tra giai đoạn ' + g.giaiDoan))
        .concat([bangKetQua(ds.map(function (t) { return dongKetQua(k, t); }))]);
      void i;
    });
    return ra;
  }

  function taoThuyetMinh(s, k, tuyChon) {
    if (!k || !k.r) throw new Error('Chưa có kết quả tính toán.');
    var w = W(), tm = s.thuyetMinh || {};
    var hinh = (tuyChon && tuyChon.hinh) || {};
    var dem = boDem();
    var soHinh = function (loai, chuong) { return dem(loai, chuong); };
    var tenTM = s.duAn.tenTM || 'BIỆN PHÁP THI CÔNG PHẦN HẦM';
    var cacPhan = [
      { noiDung: [].concat(phan1(s, k)).concat(phan2(s, k, dem)).concat(phan3a(s, k, hinh, dem, soHinh)), ngang: false },
      { noiDung: phan3b(s, k, dem), ngang: true },
      { noiDung: [].concat(phan3c(s, k, dem)).concat(phanKetLuan(s, k)), ngang: false }
    ];
    if (tm.phuLuc !== false) cacPhan.push({ noiDung: phuLuc(s, k, dem), ngang: true });
    void w;
    return W().taoTaiLieu(s, { tenTM: tenTM, moTa: s.duAn.moTa, tieuDe: 'Thuyết minh kiểm tra kingpost', hangMuc: s.duAn.hangMuc || 'Thuyết minh tính toán kingpost', cacPhan: cacPhan });
  }

  function tenFile(s) { return CC1.word.tenFileAn(['Thuyet_minh_kingpost', s.duAn.ten].filter(Boolean).join('_')) + '.docx'; }

  KP.baoCao.taoThuyetMinh = taoThuyetMinh;
  KP.baoCao.tenFile = tenFile;
})(globalThis.KP = globalThis.KP || {}, globalThis.CC1 = globalThis.CC1 || {});
