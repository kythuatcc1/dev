// Bài "Cọc khoan nhồi đỡ kingpost bổ sung" (TCVN 10304:2025): sức chịu tải theo vật liệu (7.1.5) và theo SPT (Phụ lục D);
// kiểm tra γn·Nd ≤ γ0·Rc,u/γk và Nd ≤ Qvl. Mặc định = số liệu BCTT MD3-1 mục 2.8.10 (hố khoan BH5), lớp 5 là cát → đất rời.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var LOAI = [{ v: 'dinh', t: 'Đất dính' }, { v: 'roi', t: 'Đất rời' }];

  function tinh(st) {
    var V = C().vatLieu, loi = [];
    var lop = (st.lop || []).filter(function (l) { return num(l.day) && num(l.N); });
    if (!lop.length) loi.push('nhập các lớp đất (đáy lớp, N SPT)');
    ['d', 'nThep', 'dThep', 'phi', 'dau', 'L', 'Nd'].forEach(function (k) { if (!num(st[k])) loi.push('nhập ' + k); });
    if (loi.length) return { loi: loi };
    var bt = V.layBeTong(st.betong), th = V.layCotThep(st.thep);
    var r = C().boSung.coc({ d: st.d, nThep: st.nThep, dThep: st.dThep, Rb: bt.Rb, Rs: th.Rs, gcb: st.gcb, gcb2: st.gcb2, phi: st.phi, dau: st.dau, L: st.L, thiCong: st.thiCong,
      lop: lop, g0: st.g0, gn: st.gn, gk: st.gk, Nd: st.Nd });
    r.Rb = bt.Rb; r.Rs = th.Rs;
    return r;
  }

  HAM.bai['coc-kingpost'] = {
    id: 'coc-kingpost', ten: 'Cọc khoan nhồi đỡ kingpost bổ sung', chuong: 'KIỂM TRA CỌC KHOAN NHỒI ĐỠ KINGPOST BỔ SUNG (TCVN 10304:2025)',
    macDinh: function () {
      return { betong: 'B35', thep: 'CB500-V', d: 800, nThep: 16, dThep: 20, gcb: 0.85, gcb2: 0.7, phi: 0.933, thiCong: 'khoan', dau: 12.9, L: 25, g0: 1, gn: 1.2, gk: 1.5, Nd: 3181,
        lop: [{ ten: 'SL – Đất đắp', loai: 'dinh', day: 2.5, N: 5 }, { ten: '1 – Bùn sét', loai: 'dinh', day: 13.4, N: 1.8 }, { ten: '2 – Sét nửa cứng', loai: 'dinh', day: 19.7, N: 21.3 },
          { ten: '3 – Á sét dẻo cứng', loai: 'dinh', day: 23.6, N: 17 }, { ten: '4 – Sét dẻo cứng', loai: 'dinh', day: 30.2, N: 15.3 }, { ten: '5 – Cát chặt vừa', loai: 'roi', day: 50, N: 45.1 }] };
    },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) {
      return kq.loi.length ? [] : [{ gh: true, mc: 'Cọc KP', ma: 'Đất', ten: 'Cọc đỡ kingpost – γn·Nd / (γ0·Rc,u/γk)', fs: kq.hsDat, fsYc: 1, dat: kq.hsDat <= 1 },
        { gh: true, mc: 'Cọc KP', ma: 'VL', ten: 'Cọc đỡ kingpost – Nd / Qvl', fs: kq.hsVl, fsYc: 1, dat: kq.hsVl <= 1 }];
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st, V = C().vatLieu;
        var hang = st.lop.map(function (l, i) {
          var p = P + 'lop.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Lớp', 150) + '</td><td>' + a.oChonBang(p + 'loai', LOAI, 'Loại', true) + '</td><td>' + a.oSoBang(p + 'day', 'Đáy lớp', 70) + '</td><td>' + a.oSoBang(p + 'N', 'N', 60) +
            '</td><td>' + (st.lop.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'lop" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        return U().the('Cọc và vật liệu', '<div class="params">' +
            a.oChon(P + 'betong', Object.keys(V.beTong), 'Bê tông cọc', '', '') + a.oChon(P + 'thep', Object.keys(V.cotThep), 'Cốt thép', '', '') +
            a.oChon(P + 'thiCong', [{ v: 'khoan', t: 'Cọc khoan nhồi' }, { v: 'ep', t: 'Cọc đóng / ép' }], 'Phương pháp thi công', '', '') +
            a.oNhapSo(P + 'd', 'Đường kính cọc', 'd', 'mm') + a.oNhapSo(P + 'nThep', 'Số thanh thép dọc', 'n', '') + a.oNhapSo(P + 'dThep', 'Đường kính thép dọc', 'Ø', 'mm') +
            a.oNhapSo(P + 'gcb', 'Hệ số điều kiện làm việc (7.1.5.3)', 'γcb', '') + a.oNhapSo(P + 'gcb2', 'Hệ số kể đến phương pháp thi công (7.1.5.3)', "γ'cb", '') +
            a.oNhapSo(P + 'phi', 'Hệ số uốn dọc', 'φ', '', 'BCTT MD3-1: 0,933 với đoạn tính toán 7 m') +
            a.oNhapSo(P + 'dau', 'Độ sâu đầu cọc (đáy hố đào) kể từ mặt đất', 'z đầu', 'm') + a.oNhapSo(P + 'L', 'Chiều dài cọc trong đất', 'L', 'm') + '</div>') +
          U().the('Hệ số và tải', '<div class="params">' + a.oNhapSo(P + 'g0', 'Hệ số điều kiện làm việc (1 với cọc đơn, 1,15 móng nhiều cọc)', 'γ0', '') +
            a.oNhapSo(P + 'gn', 'Hệ số tầm quan trọng', 'γn', '') + a.oNhapSo(P + 'gk', 'Hệ số tin cậy theo đất (SPT)', 'γk', '') + a.oNhapSo(P + 'Nd', 'Phản lực kingpost tính toán', 'Nd', 'kN') + '</div>') +
          U().the('Địa chất (độ sâu đáy lớp kể từ mặt đất)', '<p class="hint">Ma sát chỉ tính đoạn cọc nằm dưới đáy hố đào. Đất dính: c<sub>u</sub> = 6,25N, f = min(c<sub>u</sub>; 125) (khoan); đất rời: f = min(2,5N; 125) (khoan). Mũi: rời q<sub>b</sub> = min(150N; 9000), dính q<sub>b</sub> = min(6c<sub>u</sub>; 9000) kPa; N trung bình trong khoảng 1d trên – 1d dưới mũi.</p>' +
            '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Lớp</th><th>Loại</th><th>Đáy lớp (m)</th><th>N SPT</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'lop">+ Thêm lớp</button></p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc;
        if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
        return U().the('Kết luận', U().bang(['Kiểm tra', 'Tác dụng', 'Khả năng', 'Hệ số', 'Kết luận'], [
          ['Theo đất nền: γn·Nd ≤ γ0·Rc,u/γk', f(kq.gnNd, 1) + ' kN', f(ctx.st.g0 * kq.Rcd, 1) + ' kN', f(kq.hsDat, 3), U().nhanKl(kq.hsDat <= 1)],
          ['Theo vật liệu: Nd ≤ Qvl', f(kq.Nd, 1) + ' kN', f(kq.Qn, 1) + ' kN', f(kq.hsVl, 3), U().nhanKl(kq.hsVl <= 1)]], { lop: 'tbl-kq', canhTrai: [0] })) +
          U().the('Sức chịu tải', U().bang(['Đại lượng', 'Giá trị'], [['Qvl nén = φ(γcb·γ\'cb·Rb·Ab + Rs·As)', f(kq.Qn, 1) + ' kN'], ['Qvl kéo = Rs·As', f(kq.Qk, 1) + ' kN'], ['Ru,f = u·Σ f·l', f(kq.Ruf, 1) + ' kN'],
            ['Mũi cọc ở độ sâu ' + f(kq.mui, 2) + ' m, lớp ' + e(kq.lopMui.ten) + ', N = ' + f(kq.Nm, 1), 'qb = ' + f(kq.qb, 1) + ' kPa'], ['Ru,b = qb·Ab', f(kq.Rub, 1) + ' kN'],
            ['Rc,u = Ru,b + Ru,f', f(kq.Rcu, 1) + ' kN'], ['Rt,u = Ru,f', f(kq.Rtu, 1) + ' kN'], ['Rc,d = Rc,u/γk', f(kq.Rcd, 1) + ' kN'], ['Rt,d = Rt,u/γk', f(kq.Rtd, 1) + ' kN']], { lop: 'tbl-kq', canhTrai: [0] })) +
          U().the('Ma sát từng lớp', U().bang(['Lớp', 'Loại', 'Đỉnh – đáy (m)', 'N', 'cu (kPa)', 'f (kPa)', 'l (m)', 'R (kN)'], kq.lop.map(function (l) {
            return [e(l.ten), l.loai === 'roi' ? 'rời' : 'dính', f(l.tren, 1) + ' – ' + f(l.day, 1), f(l.N, 1), l.loai === 'roi' ? '–' : f(l.cu, 1), f(l.f, 1), f(l.li, 2), f(l.R, 1)];
          }), { lop: 'tbl-kq', canhTrai: [0] }));
      }
    },
    hanhDong: {},
    chuongWord: function (st, kq, o) { return HAM.xuat.wordCoc(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetCoc(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
