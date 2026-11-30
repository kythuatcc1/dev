// Thuyết minh Word kiểm tra kingpost – khuôn CC1 dùng chung (nen-tang/js/word.js: bìa, khung tiêu đề, trang ký, mục lục,
// bảng thông số kiểu Excel, công thức phân số), cùng cách trình bày với thuyết minh móng cẩu tháp.
//   CHƯƠNG I. TỔNG QUAN: giới thiệu, cơ sở tính toán, vật liệu, giai đoạn thi công
//   CHƯƠNG II. KIỂM TRA KINGPOST: số liệu (tiết diện, địa chất, nội lực ETABS) → chiều dài tính toán (TCVN 10304:2025 Phụ lục A,
//     TCVN 5575:2024 mục 10.3) → phương pháp kiểm tra (TCVN 5575:2024) → kết quả từng giai đoạn → chi tiết cây bất lợi → kết luận
(function (KP, CC1) {
  'use strict';
  KP.baoCao = KP.baoCao || {};
  function W() { return CC1.word; }

  function tenLechTam(th) { return { M2: 'lệch tâm theo M2', M3: 'lệch tâm theo M3', 'ca-hai': 'lệch tâm cả hai phương', khong: 'không xét lệch tâm', bao: 'bao 2 trường hợp M2 / M3' }[th] || th; }

  function chuongI(s, k) {
    var w = W(), f = w.f, r = k.r, vl = r.vatLieuTheoTD[Object.keys(r.vatLieuTheoTD)[0]] || {};
    var mac = KP.calc.vatLieu.timMac(s.vatLieu.mac) || {};
    var tang = s.hinhHoc.tang;
    return [].concat(w.chuong('CHƯƠNG I. TỔNG QUAN'))
      .concat(w.phan('1. Giới thiệu'))
      .concat(w.doan('Kingpost là cột chống tạm bằng thép hình đỡ các sàn tầng hầm trong quá trình thi công đào đất theo phương pháp từ trên xuống. ' +
        'Thuyết minh này kiểm tra khả năng chịu lực của kingpost trong từng giai đoạn đào, với nội lực lấy từ mô hình ETABS và chiều dài tính toán ' +
        'xét đoạn ngàm tương đương trong đất bên dưới đáy hố đào.'))
      .concat(w.phan('2. Cơ sở tính toán'))
      .concat(['TCVN 5575:2024 – Thiết kế kết cấu thép.', 'TCVN 10304:2025 – Thiết kế móng cọc (Phụ lục A – hệ số tỷ lệ k, hệ số biến dạng αε).',
        'Mô hình ETABS: ' + String(k.nhap.fileMoHinh || '').split(/[\\/]/).pop() + '; tổ hợp kiểm tra: ' + (k.nhap.toHop || []).join(', ') + '.',
        'Hồ sơ địa chất: hố khoan ' + (s.diaChat.hoKhoan || '') + '.'].map(w.gach))
      .concat(w.phan('3. Vật liệu'))
      .concat(w.bangThongSo([
        { nhan: 'Mác thép', ky: '', gt: s.vatLieu.mac + (mac.tieuChuan ? ' (' + mac.tieuChuan + ')' : ''), gtRong: true },
        { nhan: 'Giới hạn chảy theo chiều dày (Phụ lục ' + (mac.bang ? mac.bang.charAt(0) : 'B') + ')', ky: 'f_{y} =', gt: f(vl.fy, 0), dv: 'MPa' },
        { nhan: 'Hệ số độ tin cậy về vật liệu (Bảng 3)', ky: 'γ_{m} =', gt: f(vl.gammaM, 2), dv: '' },
        { nhan: 'Cường độ tính toán f_{yd} = f_{y}/γ_{m} (Bảng 2)', ky: 'f_{yd} =', gt: f(vl.f, 1), dv: 'MPa' },
        { nhan: 'Cường độ chịu cắt f_{v} = 0,58f_{y}/γ_{m}', ky: 'f_{v} =', gt: f(vl.fv, 1), dv: 'MPa' },
        { nhan: 'Mô đun đàn hồi (Bảng B.1)', ky: 'E =', gt: f(s.vatLieu.E, 0), dv: 'MPa' },
        { nhan: 'Hệ số điều kiện làm việc (Bảng 1)', ky: 'γ_{c} =', gt: f(s.vatLieu.gammaC, 2), dv: '' },
        { nhan: 'Hệ số vượt tải bổ sung', ky: 'n =', gt: f(s.vatLieu.n, 2), dv: '' }
      ]))
      .concat(w.phan('4. Giai đoạn thi công'))
      .concat(w.doan('Mỗi giai đoạn đã thi công sàn phía trên và đào tới cốt sàn kế tiếp trừ đi độ đào sâu thêm. Đoạn kingpost kiểm tra là đoạn hở ' +
        'từ đáy dầm sàn phía trên tới đáy đào. Giai đoạn cuối đào tới đáy sàn cuối trừ chiều dày đài và bê tông lót, xét các trường hợp chiều dày đài ' +
        s.hinhHoc.dayDai.map(function (v) { return f(v, 2); }).join('; ') + ' m.'))
      .concat(w.bangDayDu(['Cốt', 'Story ETABS', 'Cao độ (m)', 'h dầm (m)', 'Đào sâu thêm (m)'], tang.map(function (t, i) {
        return [t.ten + (i === tang.length - 1 ? ' (đáy sàn)' : ''), t.story, f(t.cote, 2), i === tang.length - 1 ? '-' : f(t.hDam, 2), t.daoThem == null ? '-' : f(t.daoThem, 2)];
      }), [2000, 1700, 1700, 1700, 2000]))
      .concat(w.chuThich('Bảng 1.1 – Cao độ các cốt sàn'));
  }

  function phanSoLieu(s, k) {
    var w = W(), f = w.f, n = k.nhap;
    var td = Object.keys(n.tietDien);
    var dem = {};
    n.ganTietDien.forEach(function (g) { dem[g.tietDien] = (dem[g.tietDien] || 0) + 1; });
    return [].concat(w.phan('1. Số liệu đầu vào', true))
      .concat(w.muc('1.1. Tiết diện kingpost'))
      .concat(w.bangDayDu(['Tiết diện', 'H×B×t_{w}×t_{f} (mm)', 'A (cm^{2})', 'J_{x} (cm^{4})', 'J_{y} (cm^{4})', 'i_{x} (cm)', 'i_{y} (cm)', 'Số đoạn'], td.map(function (t) {
        var x = n.tietDien[t];
        return [t + (x.nguon === 'bang-tay' ? ' *' : ''), [x.H, x.B, x.tw, x.tf].map(function (v) { return f(v, 0); }).join('×'), f(x.A, 1), f(x.Jx, 0), f(x.Jy, 0), f(x.ix, 2), f(x.iy, 2), String(dem[t] || 0)];
      }), [1900, 1900, 900, 1100, 1100, 800, 800, 800], { co: 22 }))
      .concat(w.chuThich('Bảng 2.1 – Đặc trưng tiết diện' + (td.some(function (t) { return n.tietDien[t].nguon === 'bang-tay'; }) ? ' (* tiết diện Section Designer: đặc trưng lấy từ ETABS)' : '')))
      .concat(w.muc('1.2. Địa chất'))
      .concat(w.doan('Cao độ lớp quy về hệ cao độ của mô hình với cao độ mặt đất tự nhiên ' + f(s.diaChat.cotMatDat, 2) + ' m. Hệ số tỷ lệ k theo Bảng A.1 TCVN 10304:2025.'))
      .concat(w.bangDayDu(['Lớp', 'Loại đất', 'Đỉnh (m)', 'Đáy (m)', 'I_{L}', 'e', 'k (kN/m^{4})'], k.lop.map(function (l) {
        return [l.ten, l.loai, f(l.dinh, 2), f(l.day, 2), f(l.IL, 2), f(l.e, 2), f(l.k, 0)];
      }), [900, 1500, 1200, 1200, 1000, 1000, 1500]))
      .concat(w.chuThich('Bảng 2.2 – Lớp đất và hệ số tỷ lệ k'))
      .concat(w.muc('1.3. Nội lực'))
      .concat(w.doan('Nội lực lấy từ mô hình ETABS (một mô hình cuối dùng cho mọi giai đoạn): ' + n.cot.length + ' đoạn cột kingpost, ' + n.noiLuc.length +
        ' dòng nội lực (các mặt cắt) của tổ hợp ' + (n.toHop || []).join(', ') + '. Đoạn hở của giai đoạn đào lấy nội lực của Story tương ứng. ' +
        'Mỗi mặt cắt kiểm tra với P, M2, M3, V2, V3 của cùng một tổ hợp.'));
  }

  function phanChieuDai(s, k) {
    var w = W(), f = w.f, r = k.r;
    var ds = Object.keys(r.hinhHocTheoTD).length ? Object.keys(r.hinhHocTheoTD).map(function (t) { return [t, r.hinhHocTheoTD[t]]; }) : [['', r.hinhHoc]];
    var noi = [].concat(w.phan('2. Chiều dài tính toán', true))
      .concat(w.doan('Đoạn kingpost bên dưới đáy đào được xem như ngàm trong đất tại độ sâu l_{ε} = 2/α_{ε} (TCVN 10304:2025, Phụ lục A), với hệ số biến dạng:'))
      .concat(w.congThuc(['α_{ε} = (', { tu: 'k·b_{p}', mau: 'E·I' }, ')^{1/5}'], { giua: true }))
      .concat([w.gach('b_{p} = 1,5d + 0,5 (m) khi d < 0,8 m; b_{p} = d + 1 (m) khi d ≥ 0,8 m; d là bề rộng cản đất: uốn quanh x–x lấy bề rộng cánh B, uốn quanh y–y lấy chiều cao H.'),
        w.gach('k lấy trung bình theo chiều dày các lớp đất trong vùng ' + 'h_{k} = max(l_{ε,x}, l_{ε,y}) dưới đáy đào (lượt 1 lấy k của lớp tại đáy đào).'),
        w.gach('Chiều dài tính toán L_{ef} = μ·L_{0} (công thức (139) TCVN 5575:2024), L_{0} = L + l_{ε}; μ theo Bảng 31 – ' + s.hinhHoc.lienKet.toLowerCase() + '.'),
        w.gach(s.hinhHoc.giaiDoanCuoi === 'ngam-coc' ? 'Giai đoạn cuối: chân kingpost ngàm vào cọc nhồi, l_{ε} = 0.' : 'Giai đoạn cuối: vẫn cộng đoạn ngàm trong đất l_{ε}.')]);
    ds.forEach(function (x, i) {
      var hh = x[1];
      noi = noi.concat(w.muc('2.' + (i + 1) + '. Tiết diện ' + x[0]))
        .concat(w.bangDayDu(['Trường hợp', 'Đáy đào (m)', 'k (kN/m^{4})', 'α_{ε,x} (1/m)', 'α_{ε,y} (1/m)', 'l_{ε,x} (m)', 'l_{ε,y} (m)'], hh.truongHopDao.map(function (d) {
          return [d.ten, f(d.caoDoDao, 2), f(d.k, 0), f(d.aX, 3), f(d.aY, 3), f(d.leX, 2), f(d.leY, 2)];
        }), [1900, 1300, 1300, 1300, 1300, 1200, 1200]))
        .concat(w.chuThich('Bảng 2.' + (3 + 2 * i) + ' – Đoạn ngàm tương đương trong đất – ' + x[0]))
        .concat(w.bangDayDu(['Giai đoạn', 'Story', 'L (m)', 'L_{0,x} (m)', 'L_{0,y} (m)', 'μ', 'L_{ef,x} (m)', 'L_{ef,y} (m)'], hh.doan.map(function (d) {
          return ['GĐ' + d.giaiDoan + (d.dai != null ? ' (đài ' + f(d.dai, 1) + ' m)' : ''), d.story, f(d.L, 2), f(d.L0X, 2), f(d.L0Y, 2), f(d.mu, 2), f(d.LttX, 2), f(d.LttY, 2)];
        }), [2100, 1000, 1000, 1150, 1150, 800, 1200, 1200]))
        .concat(w.chuThich('Bảng 2.' + (4 + 2 * i) + ' – Chiều dài tính toán đoạn hở – ' + x[0]));
    });
    return noi;
  }

  function phanPhuongPhap(s) {
    var w = W();
    return [].concat(w.phan('3. Phương pháp kiểm tra (TCVN 5575:2024)', true))
      .concat(w.doan('Mô men do lệch tâm thi công cộng thêm vào nội lực ETABS: M = |M_{ETABS}| + m·L_{0}·|N| với m = ' + w.f(s.vatLieu.mLechTam, 3) +
        ', ' + tenLechTam(s.tinhToan.lechTam) + '.'))
      .concat(['Độ bền (công thức (105), dạng đàn hồi): (N/A + M_{2}·x/J_{y} + M_{3}·y/J_{x})/(f_{yd}·γ_{c}) ≤ 1.',
        'Ổn định khi nén đúng tâm (công thức (6)): N/(φ·A·f_{yd}·γ_{c}) ≤ 1; φ theo công thức (7), (8), loại tiết diện theo Bảng 7 (chữ I: quanh trục khỏe loại b, quanh trục yếu loại c).',
        'Ổn định trong mặt phẳng uốn (công thức (108), (109)): N/(φ_{e}·A·f_{yd}·γ_{c}) ≤ 1, φ_{e} theo Bảng D.3 với m_{ef} = η·m, η theo Bảng D.2.',
        'Ổn định ngoài mặt phẳng uốn (công thức (110) – (113)): N/(c·φ_{y}·A·f_{yd}·γ_{c}) ≤ 1, c theo 9.2.5 và Bảng 22, không lớn hơn c_{max} (Phụ lục D) và không nhỏ hơn 0,3; φ_{b} theo Phụ lục F.',
        'Uốn trong mặt phẳng độ cứng nhỏ nhất (9.2.8, công thức (114)): N/(φ_{x}·A·f_{yd}·γ_{c}) ≤ 1.',
        'Nén lệch tâm xiên (công thức (115), (116)): N/(φ_{exy}·A·f_{yd}·γ_{c}) ≤ 1, φ_{exy} = φ_{ey}(0,6∛c + 0,4∜c).',
        'Chịu cắt (công thức (41)): V·S/(J·t·f_{v}·γ_{c}) ≤ 1.',
        'Độ mảnh giới hạn cột chính (Bảng 33): λ ≤ 180 − 60α, α = N/(φ_{e}·A·f_{yd}·γ_{c}) ≥ 0,5.'].map(W().gach));
  }

  function phanKetQua(s, k) {
    var w = W(), f = w.f, r = k.r;
    var noi = [].concat(w.phan('4. Kết quả kiểm tra', true));
    r.hinhHoc.giaiDoan.forEach(function (g, i) {
      var ds = r.tongHop.filter(function (t) { return t.giaiDoan === g.giaiDoan; }).sort(function (a, b) { return b.ktMax - a.ktMax; });
      noi = noi.concat(w.muc('4.' + (i + 1) + '. Giai đoạn ' + g.giaiDoan + ' – đoạn hở Story ' + g.story))
        .concat(w.bangDayDu(['Cây', 'Tiết diện', 'L_{ef,x} (m)', 'L_{ef,y} (m)', '|P| (kN)', 'M_{2} (kNm)', 'M_{3} (kNm)', 'Bền', 'Ổn định', 'Cắt', 'λ/[λ]', 'KL'],
          ds.map(function (t) {
            return [t.label, t.tietDien, f(t.Lx, 2), f(t.Ly, 2), f(t.P, 0), f(t.M2, 1), f(t.M3, 1), f(t.ktBen, 3), f(t.ktOd, 3), f(t.ktCat, 3), f(t.ktDoManh, 3), w.okKl(t.dat)];
          }), [620, 2080, 700, 700, 760, 760, 760, 680, 700, 640, 660, 580], { co: 18, giuChung: false }))
        .concat(w.chuThich('Bảng 4.' + (i + 1) + ' – Kết quả kiểm tra giai đoạn ' + g.giaiDoan + ' (sắp xếp theo tỷ số lớn nhất)'));
    });
    return noi;
  }

  function phanChiTiet(s, k) {
    var w = W(), f = w.f, r = k.r;
    var noi = [].concat(w.phan('5. Kiểm tra chi tiết cây bất lợi nhất mỗi giai đoạn', true));
    r.hinhHoc.giaiDoan.forEach(function (g, i) {
      var ds = r.tongHop.filter(function (t) { return t.giaiDoan === g.giaiDoan; });
      if (!ds.length) return;
      var t = ds.reduce(function (a, b) { return b.ktMax > a.ktMax ? b : a; });
      var d = t.dongXau, th = d.theoTH.filter(function (x) { return x.th === d.thXauNhat; })[0], q = th.kq, sx = k.nhap.tietDien[t.tietDien];
      var kl = function (v) { return v < 1 ? 'OK' : 'FAIL'; };
      noi = noi.concat(w.muc('5.' + (i + 1) + '. Giai đoạn ' + g.giaiDoan + ' – cây ' + t.label + ' (' + t.tietDien + ')'))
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
    return [].concat(w.phan('6. Kết luận'))
      .concat(['ktBen', 'ktOd', 'ktCat', 'ktDoManh'].map(function (x) {
        var m = r.max[x];
        return w.gach('Tỷ số kiểm tra ' + ten[x] + ' lớn nhất: ' + f(m.giaTri, 3) + ' (giai đoạn ' + m.giaiDoan + ', cây ' + m.label + ').');
      }))
      .concat(w.doan(r.soKhongDat === 0
        ? 'Kingpost đảm bảo khả năng chịu lực trong tất cả các giai đoạn thi công đã xét (' + r.tongHop.length + ' đoạn kiểm tra).'
        : 'Có ' + r.soKhongDat + '/' + r.tongHop.length + ' đoạn kiểm tra KHÔNG ĐẠT – cần tăng tiết diện, bổ sung giằng hoặc điều chỉnh trình tự đào cho các cây này.',
        { bold: true }));
  }

  function taoThuyetMinh(s, k) {
    if (!k || !k.r) throw new Error('Chưa có kết quả tính toán.');
    var w = W();
    var tenTM = s.duAn.tenTM || 'KINGPOST';
    var noiDung = [].concat(chuongI(s, k))
      .concat(w.chuong('CHƯƠNG II. KIỂM TRA KINGPOST'))
      .concat(phanSoLieu(s, k)).concat(phanChieuDai(s, k)).concat(phanPhuongPhap(s)).concat(phanKetQua(s, k)).concat(phanChiTiet(s, k)).concat(phanKetLuan(s, k));
    return w.taoTaiLieu(s, { tenTM: tenTM, tieuDe: 'Thuyết minh kiểm tra ' + tenTM, hangMuc: 'Thuyết minh kiểm tra ' + (s.duAn.hangMuc || 'kingpost'), noiDung: noiDung });
  }

  function tenFile(s) { return CC1.word.tenFileAn(['Thuyet_minh_kingpost', s.duAn.ten].filter(Boolean).join('_')) + '.docx'; }

  KP.baoCao.taoThuyetMinh = taoThuyetMinh;
  KP.baoCao.tenFile = tenFile;
})(globalThis.KP = globalThis.KP || {}, globalThis.CC1 = globalThis.CC1 || {});
