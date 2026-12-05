// Thuyết minh Word kiểm tra tường vây – dựng bằng khung CC1 dùng chung (nen-tang/js/word.js: bìa, khung tiêu đề, trang ký, mục lục, đầu / chân trang):
//   1. TỔNG QUAN             – giới thiệu, cơ sở tính toán, phần mềm
//   2. THÔNG SỐ TÍNH TOÁN    – vật liệu, tường và bố trí thép, hệ số, điều kiện nứt
//   3. NỘI LỰC               – nguồn PLAXIS / ETABS, biểu đồ M, Q, N
//   4. KIỂM TRA              – mô men, lực cắt, nứt (công thức, bảng, mặt cắt bất lợi), tổng hợp
//   5. KẾT LUẬN              – PHỤ LỤC (khổ ngang): bảng đủ mọi cao độ
(function (TV, CC1) {
  'use strict';
  TV.baoCao = TV.baoCao || {};
  function W() { return CC1.word; }
  function dong(txt) { return String(txt == null ? '' : txt).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function boDem() { var d = {}; return function (loai, c) { var k = loai + c; d[k] = (d[k] || 0) + 1; return loai + ' ' + c + '.' + d[k]; }; }
  function capBang(t) { return W().p(t, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, keepNext: true, spacing: { before: 140, after: 60 } }); }
  function capHinh(t) { return W().p(t, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, spacing: { before: 40, after: 160 } }); }
  function cotChia(tyLe, tong) { var s = tyLe.reduce(function (a, b) { return a + b; }, 0); return tyLe.map(function (x) { return Math.round(x / s * tong); }); }
  var tenMat = { ngoai: 'mặt ngoài (tiếp xúc với đất)', trong: 'mặt trong' };

  function phan1(s, k) {
    var w = W(), tm = s.thuyetMinh || {}, f = w.f;
    var tq = dong(tm.tongQuan);
    if (!tq.length) tq = ['Thuyết minh này kiểm tra khả năng chịu lực (mô men uốn, lực cắt) và điều kiện bề rộng vết nứt của tường vây' + (s.tuong.ten ? ' ' + s.tuong.ten : '') + (s.duAn.ten ? ' thuộc dự án ' + s.duAn.ten : '') +
      '. Tường được tính theo dải rộng ' + f(s.tuong.b / 1000, 2) + ' m, dày ' + f(s.tuong.h, 0) + ' mm, nội lực lấy từ mô hình PLAXIS 2D' + (s.soLieu.etabsN.length ? ' và lực dọc trong tường lấy từ mô hình ETABS' : '') + '.'];
    var ra = [].concat(w.tieuDeSo('1. TỔNG QUAN', 1)).concat(w.tieuDeSo('1.1 Giới thiệu', 2));
    tq.forEach(function (t) { ra.push(w.doan(t)); });
    ra = ra.concat(w.tieuDeSo('1.2 Cơ sở tính toán', 2));
    ['TCVN 5574:2018 – Thiết kế kết cấu bê tông và bê tông cốt thép', 'TCVN 1651-2:2008 – Thép cốt bê tông: thép thanh vằn'].concat(dong(tm.coSo)).forEach(function (t) { ra.push(w.gach(t)); });
    ra = ra.concat(w.tieuDeSo('1.3 Phần mềm', 2));
    ['PLAXIS 2D – tính nội lực tường vây theo các giai đoạn thi công'].concat(s.soLieu.etabsN.length ? ['ETABS – lực dọc trong tường (Pier Force)'] : []).concat(['Tường vây CC1 – kiểm tra theo TCVN 5574:2018']).forEach(function (t) { ra.push(w.gach(t)); });
    return ra;
  }

  function phan2(s, k, dem) {
    var w = W(), f = w.f, vl = k.vl, t = s.tinh, tu = s.tuong, ra = [];
    ra = ra.concat(w.tieuDeSo('2. THÔNG SỐ TÍNH TOÁN', 1)).concat(w.tieuDeSo('2.1 Vật liệu', 2));
    var hs = Number(vl.heSo);
    ra.push(w.bangThongSo([
      { nhan: 'Bê tông ' + s.vatLieu.macBT, dam: true }, { nhan: 'Cường độ chịu nén tính toán (đã nhân ' + f(hs, 2) + ')', ky: 'R_{b}', gt: f(vl.Rb, 2), dv: 'MPa' },
      { nhan: 'Cường độ chịu kéo tính toán', ky: 'R_{bt}', gt: f(vl.Rbt, 3), dv: 'MPa' }, { nhan: 'Cường độ chịu nén tiêu chuẩn', ky: 'R_{b,ser}', gt: f(vl.RbSer, 2), dv: 'MPa' },
      { nhan: 'Cường độ chịu kéo tiêu chuẩn', ky: 'R_{bt,ser}', gt: f(vl.RbtSer, 3), dv: 'MPa' }, { nhan: 'Mô đun đàn hồi ban đầu', ky: 'E_{b}', gt: f(vl.EbNut, 0), dv: 'MPa' },
      { nhan: 'Thép ' + s.vatLieu.macThep, dam: true }, { nhan: 'Cường độ chịu kéo tính toán', ky: 'R_{s}', gt: f(vl.Rs, 0), dv: 'MPa' },
      { nhan: 'Cường độ cốt ngang', ky: 'R_{sw}', gt: f(vl.Rsw, 0), dv: 'MPa' }, { nhan: 'Cường độ tiêu chuẩn', ky: 'R_{s,ser}', gt: f(vl.RsSer, 0), dv: 'MPa' },
      { nhan: 'Mô đun đàn hồi', ky: 'E_{s}', gt: f(vl.Es, 0), dv: 'MPa' }, { nhan: 'Chiều cao tương đối giới hạn vùng nén', ky: 'ξ_{R}', gt: f(vl.xiR, 4), dv: '' }
    ]));
    ra.push(w.doan('Hệ số triết giảm ' + f(hs, 2) + ' kể đến bê tông đổ trong dung dịch giữ thành, áp dụng cho R_{b}, R_{bt}, R_{b,ser}, R_{bt,ser}; mô đun E_{b} giữ theo cấp độ bền.', { indent: { firstLine: 0 } }));
    ra = ra.concat(w.tieuDeSo('2.2 Tường và bố trí cốt thép', 2));
    ra.push(w.bangThongSo([
      { nhan: 'Dải tính', ky: 'b', gt: f(tu.b, 0), dv: 'mm' }, { nhan: 'Chiều dày tường', ky: 'h', gt: f(tu.h, 0), dv: 'mm' }, { nhan: 'Lớp bảo vệ đến mép thanh dọc', ky: 'a_{bv}', gt: f(tu.abv, 0), dv: 'mm' },
      { nhan: 'Khoảng hở giữa hai lớp thép', ky: 'a_{sp}', gt: f(tu.asp, 0), dv: 'mm' }, { nhan: 'Cốt đai / giằng ngang', ky: 'ϕ', gt: f(tu.dai.phi, 0) + 'a' + f(tu.dai.buoc, 0), dv: 'mm' },
      { nhan: 'Diện tích cốt ngang trong một mặt cắt', ky: 'A_{sw}', gt: f(k.Asw, 1), dv: 'mm²' }
    ]));
    var rong = w.RONG;
    ['ngoai', 'trong'].forEach(function (mat) {
      ra.push(capBang(dem('Bảng', 2) + ' Bố trí thép ' + tenMat[mat] + ' và khả năng chịu lực'));
      ra.push(w.bangDayDu(['Từ cao độ (m)', 'Thép', 'A_{s} (cm²/m)', 'a (mm)', 'h_{0} (mm)', 'M_{Rd} (kN.m/m)', 'Q_{Rd} (kN/m)'], k.vung[mat].map(function (v) {
        return [f(v.z, 2), v.l1 + (v.l2 ? ' + ' + v.l2 : ''), f(v.As / 100, 2), f(v.a, 1), f(v.h0, 1), f(v.M, 1), f(v.Q, 0)];
      }), cotChia([1.3, 2, 1.3, 1, 1.1, 1.5, 1.3], rong)));
    });
    ra = ra.concat(w.tieuDeSo('2.3 Hệ số và điều kiện giới hạn', 2));
    [['Hệ số vượt tải áp dụng cho M, Q thiết kế: n = ' + f(t.nVuotTai, 2) + '; kiểm tra nứt dùng tải tiêu chuẩn.'],
      ['Mô men dài hạn = ' + f(t.mDaiHan, 2) + ' × mô men toàn phần.'],
      ['Giới hạn bề rộng vết nứt: ngắn hạn [a_{crc,1}] = ' + f(t.aNgan, 2) + ' mm, dài hạn [a_{crc,2}] = ' + f(t.aDai, 2) + ' mm (TCVN 5574:2018 Bảng 17, điều kiện hạn chế thấm).'],
      ['Hệ số φ_{1} = 1,0 (ngắn hạn) và ' + f(t.phi1Dai, 1) + ' (dài hạn); φ_{2} = ' + f(t.phi2, 1) + ' (thép có gân); φ_{3} = ' + f(t.phi3, 1) + ' (cấu kiện chịu uốn); γ = ' + f(t.beta, 1) + '; ε_{b1,red} = ' + f(t.epsRed, 4) + '.']].forEach(function (x) { ra.push(w.gach(x[0])); });
    if (k.cheDo === 'excel') ra.push(w.doan('Lưu ý: kết quả tính theo chế độ "như Excel cũ" (ξR theo TCVN 5574:2012, Qb,min = 0,6·Rbt·b·h0) chỉ để đối chiếu hồ sơ đã nộp.', { bold: true, color: 'FF0000' }));
    return ra;
  }

  function dsHinh(hinh, ids, dem, ghiChu) {
    var w = W(), x = w.D(), ra = [];
    ids.forEach(function (id) {
      var a = hinh[id]; if (!a) return;
      var tl = Math.min(1, 520 / a.w, 560 / a.h);
      ra.push(new x.Paragraph({ alignment: x.AlignmentType.CENTER, keepNext: true, spacing: { before: 100, after: 40 },
        children: [new x.ImageRun({ type: 'png', data: a.data, transformation: { width: Math.round(a.w * tl), height: Math.round(a.h * tl) }, altText: { title: ghiChu[id], description: ghiChu[id], name: id } })] }));
      ra.push(capHinh(dem('Hình', 3) + ' ' + ghiChu[id]));
    });
    return ra;
  }

  function phan3(s, k, hinh, dem) {
    var w = W(), f = w.f, ra = [].concat(w.tieuDeSo('3. NỘI LỰC TƯỜNG VÂY', 1)).concat(w.tieuDeSo('3.1 Nguồn số liệu', 2));
    var tm = dong((s.thuyetMinh || {}).ghiChuTai);
    tm.forEach(function (t) { ra.push(w.doan(t)); });
    ra.push(w.gach('Nội lực M, Q, N của tường: ' + (s.soLieu.nguonPlaxis || 'PLAXIS 2D') + ' (' + k.dong.length + ' nút, bao trị tuyệt đối các giai đoạn đã chọn; lực dọc nén âm).'));
    var nguon = s.etabs.nguonN;
    ra.push(w.gach(s.soLieu.etabsN.length ? 'Lực dọc N lấy từ ' + s.soLieu.nguonEtabs + ', độ lệch cao độ ETABS − PLAXIS = ' + f(Number(s.etabs.deltaZ) || 0, 2) + ' m; cách dùng: ' +
      ({ bao: 'bao của ETABS và PLAXIS', etabs: 'chỉ ETABS', plaxis: 'chỉ PLAXIS' }[nguon] || nguon) + '.' : 'Lực dọc N lấy từ mô hình PLAXIS.'));
    ra.push(w.gach('Quy ước dấu: M dương gây kéo mặt ngoài (phía đất)' + (s.tinh.daoDauM ? ' (đã đổi dấu mô men PLAXIS)' : '') + '; M âm gây kéo mặt trong.'));
    var mx = function (g) { return Math.max.apply(null, k.dong.map(g)); };
    ra.push(capBang(dem('Bảng', 3) + ' Giá trị nội lực lớn nhất'));
    ra.push(w.bangDayDu(['Đại lượng', 'Giá trị', 'Cao độ (m)'], [
      ['M ngoài lớn nhất (kN.m/m)', f(mx(function (o) { return o.MuNgoai / (s.tinh.nVuotTai || 1); }), 1), f(k.dong.reduce(function (a, o) { return o.MuNgoai > a.v ? { v: o.MuNgoai, z: o.z } : a; }, { v: -1, z: NaN }).z, 2)],
      ['M trong lớn nhất (kN.m/m)', f(mx(function (o) { return o.MuTrong / (s.tinh.nVuotTai || 1); }), 1), f(k.dong.reduce(function (a, o) { return o.MuTrong > a.v ? { v: o.MuTrong, z: o.z } : a; }, { v: -1, z: NaN }).z, 2)],
      ['Q lớn nhất (kN/m)', f(mx(function (o) { return o.Qu / (s.tinh.nVuotTai || 1); }), 1), f(k.dong.reduce(function (a, o) { return o.Qu > a.v ? { v: o.Qu, z: o.z } : a; }, { v: -1, z: NaN }).z, 2)],
      ['N nén lớn nhất (kN/m)', f(-Math.min.apply(null, k.dong.map(function (o) { return o.Nmin; })), 1), f(k.dong.reduce(function (a, o) { return o.Nmin < a.v ? { v: o.Nmin, z: o.z } : a; }, { v: Infinity, z: NaN }).z, 2)]
    ], cotChia([4, 2, 2], w.RONG), { canhTrai: [0] }));
    ra = ra.concat(w.tieuDeSo('3.2 Biểu đồ nội lực', 2)).concat(dsHinh(hinh, ['mo-men', 'luc-cat', 'luc-doc'], dem, {
      'mo-men': 'Mô men uốn thiết kế và khả năng chịu lực theo cao độ', 'luc-cat': 'Lực cắt thiết kế và khả năng chịu cắt theo cao độ', 'luc-doc': 'Lực dọc trong tường theo cao độ' }));
    return ra;
  }

  function phan4(s, k, hinh, dem) {
    var w = W(), f = w.f, t = k.tom, vl = k.vl, ra = [].concat(w.tieuDeSo('4. KIỂM TRA TƯỜNG VÂY', 1));
    var vn = k.vung.ngoai[0];
    ra = ra.concat(w.tieuDeSo('4.1 Khả năng chịu uốn (TCVN 5574:2018, mục 8.1.2)', 2));
    ra.push(w.doan('Khả năng chịu uốn dải tường chỉ kể cốt thép chịu kéo (bỏ qua cốt nén và lực dọc, thiên về an toàn khi tường chịu nén):'));
    ra.push(w.p('x = R_{s}·A_{s} / (R_{b}·b);   x ≤ ξ_{R}·h_{0};   M_{Rd} = R_{b}·x·b·(h_{0} − x/2)', { align: w.D().AlignmentType.CENTER }));
    ra.push(w.doan('Kết quả: mô men lớn nhất mặt ngoài M/M_{Rd} = ' + (t.uonNgoai ? f(t.uonNgoai.v, 3) + ' tại cao độ ' + f(t.uonNgoai.z, 2) + ' m' : '–') + '; mặt trong M/M_{Rd} = ' +
      (t.uonTrong ? f(t.uonTrong.v, 3) + ' tại ' + f(t.uonTrong.z, 2) + ' m' : '–') + (t.khongDatUon ? ' – CÓ ' + t.khongDatUon + ' cao độ KHÔNG ĐẠT.' : ' – ĐẠT.'), { bold: true }));
    ra = ra.concat(w.tieuDeSo('4.2 Khả năng chịu cắt (TCVN 5574:2018, mục 8.1.3)', 2));
    if (k.cheDo === 'excel') {
      ra.push(w.p('Q_{Rd} = Q_{b} + Q_{sw};   Q_{sw} = √(2·R_{bt}·b·h_{0}·q_{sw});   Q_{b} = 0,6·R_{bt}·b·h_{0};   q_{sw} = R_{sw}·A_{sw}/s   (như Excel cũ)', { align: w.D().AlignmentType.CENTER }));
    } else {
      ra.push(w.p('Q ≤ Q_{b} + Q_{sw};   Q_{b} = 1,5·R_{bt}·b·h_{0}² / C   (0,5·R_{bt}·b·h_{0} ≤ Q_{b} ≤ 2,5·R_{bt}·b·h_{0});   Q_{sw} = 0,75·q_{sw}·C;   q_{sw} = R_{sw}·A_{sw} / s   (90) – (92)', { align: w.D().AlignmentType.CENTER }));
      ra.push(w.p('h_{0} ≤ C ≤ 2h_{0};   dải bê tông giữa các tiết diện nghiêng: Q ≤ 0,3·R_{b}·b·h_{0}   (88)', { align: w.D().AlignmentType.CENTER }));
    }
    ra.push(w.doan('Cách tính đang dùng: ' + (vn && vn.cat ? vn.cat.cach : '') + '. Q_{Rd} nhỏ nhất của hai mặt tại mỗi cao độ được so với lực cắt thiết kế.'));
    ra.push(w.doan('Kết quả: Q/Q_{Rd} lớn nhất = ' + (t.cat ? f(t.cat.v, 3) + ' tại cao độ ' + f(t.cat.z, 2) + ' m' : '–') + (t.khongDatCat ? ' – CÓ ' + t.khongDatCat + ' cao độ KHÔNG ĐẠT.' : ' – ĐẠT.'), { bold: true }));
    ra = ra.concat(w.tieuDeSo('4.3 Bề rộng vết nứt (TCVN 5574:2018, mục 8.2.2)', 2));
    ra.push(w.doan('Mô men hình thành vết nứt M_{crc} = γ·W_{red}·R_{bt,ser} ± N·e_{x} (158, 159); ứng suất cốt thép σ_{s} = α_{s1}·[M·(h_{0} − x_{m})/I_{red} − N/A_{red}] (172); hệ số ψ_{s} = 1 − 0,8·σ_{s,crc}/σ_{s} (175); khoảng cách vết nứt L_{s} theo (174); bề rộng vết nứt a_{crc,i} = φ_{1}·φ_{2}·φ_{3}·ψ_{s}·σ_{s}/E_{s}·L_{s} (166); ngắn hạn a_{crc} = a_{crc,1} + a_{crc,2} − a_{crc,3} (157), dài hạn a_{crc} = a_{crc,1} (156).'));
    var mx = { v: -1 };
    k.dong.forEach(function (o) { ['nutNgoai', 'nutTrong'].forEach(function (m) { var n = o[m]; if (n && !n.khongNut && n.aNgan > mx.v) mx = { v: n.aNgan, o: o, n: n, mat: m === 'nutNgoai' ? 'ngoai' : 'trong' }; }); });
    if (mx.n) {
      var n = mx.n;
      ra.push(capBang(dem('Bảng', 4) + ' Mặt cắt bất lợi nhất về nứt: cao độ ' + f(mx.o.z, 2) + ' m, ' + tenMat[mx.mat]));
      ra.push(w.bangThongSo([
        { nhan: 'Mô men tiêu chuẩn toàn phần / dài hạn', ky: 'M / M_{dh}', gt: f(n.M, 1) + ' / ' + f(n.Mdh, 1), dv: 'kN.m/m' }, { nhan: 'Lực dọc (nén dương)', ky: 'N', gt: f(n.N, 1), dv: 'kN/m' },
        { nhan: 'Mô men hình thành vết nứt', ky: 'M_{crc}', gt: f(n.Mcrc, 1), dv: 'kN.m/m' }, { nhan: 'Diện tích cốt kéo / cốt nén', ky: 'A_{s} / A\'_{s}', gt: f(n.As, 0) + ' / ' + f(n.Asn, 0), dv: 'mm²/m' },
        { nhan: 'Khoảng cách vết nứt', ky: 'L_{s}', gt: f(n.Ls, 0), dv: 'mm' }, { nhan: 'Ứng suất cốt thép toàn tải', ky: 'σ_{s}', gt: f(n.sigma, 1), dv: 'MPa' }, { nhan: 'Hệ số ψ_{s}', ky: 'ψ_{s}', gt: f(n.psi, 3), dv: '' },
        { nhan: 'Bề rộng vết nứt', ky: 'a_{crc,1}', gt: f(n.a1, 4), dv: 'mm' }, { ky: 'a_{crc,2}', gt: f(n.a2, 4), dv: 'mm' }, { ky: 'a_{crc,3}', gt: f(n.a3, 4), dv: 'mm' },
        { nhan: 'Bề rộng vết nứt ngắn hạn', ky: 'a_{crc}', gt: f(n.aNgan, 4), dv: 'mm', kl: n.aNgan <= s.tinh.aNgan ? 'OK' : 'FAIL' },
        { nhan: 'Bề rộng vết nứt dài hạn', ky: 'a_{crc}', gt: f(n.aDai, 4), dv: 'mm', kl: n.aDai <= s.tinh.aDai ? 'OK' : 'FAIL' }
      ]));
    } else ra.push(w.doan('Tại mọi cao độ M ≤ M_{crc}: tường không nứt.'));
    ra = ra.concat(dsHinh(hinh, ['vet-nut', 'vet-nut-dai'], dem, { 'vet-nut': 'Bề rộng vết nứt ngắn hạn theo cao độ', 'vet-nut-dai': 'Bề rộng vết nứt dài hạn theo cao độ' }));
    ra.push(w.doan('Kết quả: acrc lớn nhất / giới hạn = ' + (t.nutNgoai ? f(t.nutNgoai.v, 3) : '0') + ' (mặt ngoài) và ' + (t.nutTrong ? f(t.nutTrong.v, 3) : '0') + ' (mặt trong)' +
      (t.khongDatNut ? ' – CÓ ' + t.khongDatNut + ' cao độ KHÔNG ĐẠT.' : ' – ĐẠT.'), { bold: true }));
    return ra;
  }

  function ketLuan(s, k) {
    var w = W(), t = k.tom, ra = [].concat(w.tieuDeSo('5. KẾT LUẬN', 1));
    ra.push(w.bangThongSo([
      { nhan: 'Khả năng chịu uốn', ky: '', gt: '', dv: '', kl: t.khongDatUon ? 'FAIL' : 'OK' }, { nhan: 'Khả năng chịu cắt', ky: '', gt: '', dv: '', kl: t.khongDatCat ? 'FAIL' : 'OK' },
      { nhan: 'Bề rộng vết nứt', ky: '', gt: '', dv: '', kl: t.khongDatNut ? 'FAIL' : 'OK' }, { nhan: 'Dải bê tông chịu nén giữa các tiết diện nghiêng', ky: '', gt: '', dv: '', kl: t.daiNen && t.daiNen.v > 1 ? 'FAIL' : 'OK' }
    ]));
    ra.push(w.doan(t.dat ? 'Tường vây đảm bảo khả năng chịu lực và điều kiện bề rộng vết nứt tại tất cả các cao độ đã xét (' + t.soDong + ' nút).'
      : 'Có cao độ KHÔNG ĐẠT (uốn ' + t.khongDatUon + ', cắt ' + t.khongDatCat + ', nứt ' + t.khongDatNut + ' / ' + t.soDong + ' nút) – cần tăng cốt thép, bố trí thêm cốt đai hoặc điều chỉnh biện pháp thi công.', { bold: true }));
    if (k.canhBao && k.canhBao.length) k.canhBao.forEach(function (c) { ra.push(w.gach('Lưu ý: ' + c)); });
    return ra;
  }

  function phuLuc(s, k, dem) {
    var w = W(), f = w.f, gh = s.tinh.aNgan;
    var nut = function (n, g) { return !n ? '-' : n.khongNut ? 'Không nứt' : f(g, 3); };
    var hang = k.dong.map(function (o, i) { return [o, i]; }).sort(function (a, b) { return b[0].z - a[0].z || a[1] - b[1]; }).map(function (e) { return e[0]; }).map(function (o) {
      return [f(o.z, 3), f(o.MuNgoai, 1), f(o.MRngoai, 0), f(o.tyUonNgoai, 2), f(o.MuTrong, 1), f(o.MRtrong, 0), f(o.tyUonTrong, 2), f(o.Qu, 0), f(o.QR, 0), f(o.tyCat, 2), f(o.N, 0), nut(o.nutNgoai, o.nutNgoai && o.nutNgoai.aNgan), nut(o.nutNgoai, o.nutNgoai && o.nutNgoai.aDai), nut(o.nutTrong, o.nutTrong && o.nutTrong.aNgan), nut(o.nutTrong, o.nutTrong && o.nutTrong.aDai),
        ((o.tyUonNgoai > 1) || (o.tyUonTrong > 1) || (o.tyCat > 1) || (o.tyDaiNen > 1) || (o.nutNgoai && o.nutNgoai.ketLuan === 'NOT OK') || (o.nutTrong && o.nutTrong.ketLuan === 'NOT OK')) ? 'FAIL' : 'OK'];
    });
    void gh;
    return [].concat(w.tieuDeSo('PHỤ LỤC TÍNH TOÁN', 1)).concat(w.doan('Kết quả kiểm tra tại từng cao độ (acrc ngắn hạn, mm; giới hạn ' + f(s.tinh.aNgan, 2) + ' mm).')).concat(capBang(dem('Bảng', 'PL') + ' Kết quả kiểm tra theo cao độ'))
      .concat([w.bangDayDu(['Cao độ (m)', 'M_{ngoài} (kN.m/m)', 'M_{Rd} (kN.m/m)', 'M/M_{Rd}', 'M_{trong} (kN.m/m)', 'M_{Rd} (kN.m/m)', 'M/M_{Rd}', 'Q (kN/m)', 'Q_{Rd} (kN/m)', 'Q/Q_{Rd}', 'N (kN/m)', 'Ngoài: a_{crc,ngắn} (mm)', 'Ngoài: a_{crc,dài} (mm)', 'Trong: a_{crc,ngắn} (mm)', 'Trong: a_{crc,dài} (mm)', 'KL'],
        hang, cotChia([1, 1.1, 1.1, 0.9, 1.1, 1.1, 0.9, 1, 1, 0.9, 1, 1.1, 1.1, 1.1, 1.1, 0.8], 14796), { co: 18, giuChung: false, dongDam: function (i) { return hang[i][15] === 'FAIL'; } })]);
  }

  function taoThuyetMinh(s, k, tuyChon) {
    if (!k || !k.dong || !k.dong.length) throw new Error('Chưa có kết quả tính toán.');
    var hinh = (tuyChon && tuyChon.hinh) || {}, dem = boDem();
    var cacPhan = [{ noiDung: [].concat(phan1(s, k)).concat(phan2(s, k, dem)).concat(phan3(s, k, hinh, dem)).concat(phan4(s, k, hinh, dem)).concat(ketLuan(s, k)), ngang: false }];
    if ((s.thuyetMinh || {}).phuLuc !== false) cacPhan.push({ noiDung: phuLuc(s, k, dem), ngang: true });
    return W().taoTaiLieu(s, { tenTM: s.duAn.tenTM || 'KIỂM TRA TƯỜNG VÂY', moTa: s.duAn.moTa, tieuDe: 'Thuyết minh kiểm tra tường vây', hangMuc: s.duAn.hangMuc || 'Kiểm tra tường vây', cacPhan: cacPhan });
  }
  function tenFile(s) { return CC1.word.tenFileAn(['Thuyet_minh_tuong_vay', s.duAn.ten].filter(Boolean).join('_')) + '.docx'; }
  TV.baoCao.taoThuyetMinh = taoThuyetMinh; TV.baoCao.tenFile = tenFile;
})(globalThis.TV = globalThis.TV || {}, globalThis.CC1 = globalThis.CC1 || {});
