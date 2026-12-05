// Bài "Chuyển vị tường vây theo giai đoạn, ảnh hưởng lân cận (Rankin 1988) và ngưỡng quan trắc" – BCTT MD3-1 mục 2.7.2 (Bảng 2-6, 2-7), TM Bảng 3.1.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function tinh(st) {
    var rows = (st.dong || []).filter(function (r) { return num(r.H) && r.H > 0 && num(r.Ux); }), loi = [];
    if (!rows.length) loi.push('nhập chiều sâu đào H và Ux của ít nhất một giai đoạn');
    if (!num(st.Hmax) || st.Hmax <= 0) loi.push('nhập chiều sâu hố đào H');
    if (loi.length) return { loi: loi };
    var r = C().boSung.chuyenVi(rows.map(function (x) { return { ten: x.ten, H: x.H, Ux: Math.abs(x.Ux), canh: x.canh, dung: x.dung, Sv: x.Sv }; }), st.Hmax, num(st.mau) && st.mau > 0 ? st.mau : 200, st.svGh);
    r.loi = []; r.mau = num(st.mau) && st.mau > 0 ? st.mau : 200;
    return r;
  }

  HAM.bai['chuyen-vi-tuong'] = {
    id: 'chuyen-vi-tuong', ten: 'Chuyển vị tường, ảnh hưởng lân cận và ngưỡng quan trắc', chuong: 'KIỂM TRA CHUYỂN VỊ TƯỜNG VÂY, ẢNH HƯỞNG LÂN CẬN VÀ NGƯỠNG QUAN TRẮC',
    macDinh: function () {
      return { Hmax: 14, mau: 200, dong: [{ ten: 'Đào thi công T1', H: 2, Ux: 25.18, canh: 25, dung: 35 }, { ten: 'Đào thi công hầm B1', H: 5.7, Ux: 31.71, canh: 31, dung: 44 },
        { ten: 'Đào thi công hầm B2', H: 9.2, Ux: 42.45, canh: 46, dung: 65 }, { ten: 'Đào hầm B3 và đáy pit', H: 14, Ux: 58.73, canh: 65, dung: 83 }] };
    },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) {
      return kq.loi.length ? [] : [{ gh: false, mc: 'Tường vây', ma: 'Ux', ten: 'Chuyển vị tường lớn nhất / [δ] = H/' + kq.mau + ' (' + kq.max.ten + ')', fs: kq.max.Ux / kq.gh, fsYc: 1, dat: kq.rows.every(function (x) { return x.datGh; }) }]
        .concat(kq.coSv ? [{ gh: false, mc: 'Lân cận', ma: 'Sv', ten: 'Lún mặt đất lớn nhất / [Sv] = ' + kq.svGh + ' mm (' + kq.maxSv.ten + ')', fs: kq.maxSv.Sv / kq.svGh, fsYc: 1, dat: kq.rows.every(function (x) { return x.datSv !== false; }) }] : []);
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st;
        var hang = st.dong.map(function (r, i) {
          var p = P + 'dong.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Giai đoạn', 170) + '</td><td>' + a.oSoBang(p + 'H', 'H', 60) + '</td><td>' + a.oSoBang(p + 'Ux', 'Ux', 70) + '</td><td>' + a.oSoBang(p + 'canh', 'Cảnh báo', 70) + '</td><td>' + a.oSoBang(p + 'dung', 'Dừng', 70) + '</td><td>' + a.oSoBang(p + 'Sv', 'Lún', 70) +
            '</td><td>' + (st.dong.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'dong" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        return U().the('Chuyển vị tường theo giai đoạn (PLAXIS)', '<div class="params">' + a.oNhapSo(P + 'Hmax', 'Chiều sâu hố đào', 'H', 'm') + a.oNhapSo(P + 'mau', 'Giới hạn [δ] = H / n', 'n', '') + a.oNhapSo(P + 'svGh', 'Giới hạn lún mặt đất xung quanh', '[Sv]', 'mm', 'Tây Hồ: 100 mm (10 cm)') + '</div>' +
          '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Giai đoạn</th><th>H đào (m)</th><th>Ux tính (mm)</th><th>Ngưỡng cảnh báo (mm)</th><th>Ngưỡng dừng (mm)</th><th>Lún mặt đất Sv (mm)</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'dong">+ Thêm giai đoạn</button></p>' +
          '<p class="hint">Phân loại Rankin (1988) theo độ lún lớn nhất S<sub>max</sub>: &lt; 10 mm không đáng kể; 10–50 nhẹ; 50–75 trung bình; &gt; 75 cao. Nhập lún mặt đất Sv (PLAXIS, δy khu vực xung quanh) thì Rankin dùng Sv và kiểm tra Sv ≤ [Sv]; để trống thì lấy Ux tường thay thế (thận trọng). Khoảng 0,15 %H – 1 %H: phạm vi thường gặp với semi top-down (Long 2001; Hung &amp; Phienwej 2015).</p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc;
        if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
        var cb = [];
        kq.rows.forEach(function (x) {
          if (x.nguongHop === false) cb.push(e(x.ten) + ': ngưỡng dừng ' + f(x.dung, 1) + ' mm > [δ] = ' + f(kq.gh, 1) + ' mm');
          if (x.canhHop === false) cb.push(e(x.ten) + ': Ux tính ' + f(x.Ux, 2) + ' mm đã vượt ngưỡng cảnh báo ' + f(x.canh, 1) + ' mm');
        });
        return (cb.length ? U().canhBao('warn', 'Ngưỡng quan trắc cần xem lại: ' + cb.join('; ') + '.') : '') +
          U().the('Kết quả ([δ] = H/' + kq.mau + ' = ' + f(kq.gh, 1) + ' mm)', U().bang(['Giai đoạn', 'H (m)', 'Ux (mm)', '%H', 'Sv (mm)', 'Rankin', 'Cảnh báo / dừng (mm)', 'Ux ≤ [δ]', 'Sv ≤ ' + kq.svGh], kq.rows.map(function (x) {
            return [e(x.ten), f(x.H, 1), f(x.Ux, 2), f(x.pH, 2) + ' %', x.Sv !== null ? f(x.Sv, 1) : '–', x.rankin.cap + ' – ' + x.rankin.ten + ' (' + x.rankinTheo + ')', (num(x.canh) ? f(x.canh, 0) : '–') + ' / ' + (num(x.dung) ? f(x.dung, 0) : '–'), U().nhanKl(x.datGh), x.datSv === null ? '–' : U().nhanKl(x.datSv)];
          }), { lop: 'tbl-kq', canhTrai: [0, 4] }));
      }
    },
    hanhDong: {},
    chuongWord: function (st, kq, o) { return HAM.xuat.wordChuyenVi(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetChuyenVi(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
