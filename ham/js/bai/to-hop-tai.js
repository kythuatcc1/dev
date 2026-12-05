// Bài "Tải thi công, hệ số tải và tổ hợp" – bước ETABS kết cấu của semi top-down.
// Số liệu dùng chung cho TTGH1, TTGH2 và chọc thủng: hệ số vượt tải γG, γQ, ψ, hệ số cường độ bê tông theo tuổi, bảng tải thi công (kể cả tải xe quy đổi ở bước 2).
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function tinh(st, chung, tatCa) {
    var loi = [];
    ['gammaG', 'gammaQ', 'heSoTuoi'].forEach(function (k) { if (!num(st[k]) || st[k] <= 0) loi.push('nhập ' + k); });
    var xe = tatCa && tatCa.bai && tatCa.bai['ea-san'] ? HAM.bai['ea-san'].tinh(tatCa.bai['ea-san']).xe : null;
    var hang = [];
    if (xe) hang.push({ ten: 'Xe thi công' + (tatCa.bai['ea-san'].xe.ten ? ' – ' + tatCa.bai['ea-san'].xe.ten : '') + ' (quy đổi ở bước 2)', q: xe.q, gamma: 1, qtt: xe.q, tuDong: true });
    st.tai.forEach(function (t) { if (num(t.q) && num(t.gamma)) hang.push({ ten: t.ten || 'Tải thi công', q: t.q, gamma: t.gamma, qtt: t.q * t.gamma }); });
    var qMax = hang.reduce(function (a, b) { return b.qtt > a ? b.qtt : a; }, 0);
    return { loi: loi, hang: hang, qMax: qMax, xe: xe, gammaG: st.gammaG, gammaQ: st.gammaQ, psi: st.psi, heSoTuoi: st.heSoTuoi };
  }

  HAM.bai['to-hop-tai'] = {
    id: 'to-hop-tai', ten: 'Tải thi công, hệ số tải và tổ hợp', chuong: 'TẢI THI CÔNG, HỆ SỐ TẢI VÀ TỔ HỢP TẢI TRỌNG',
    macDinh: function () { return { gammaG: 1.1, gammaQ: 1.2, psi: 0.3, heSoTuoi: 1, tuoiNgay: '', tuoiBT: '', tai: [{ ten: 'Hoạt tải người thi công trên sàn hầm', q: '', gamma: '' }, { ten: '', q: '', gamma: '' }], ghiChu: '' }; },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : true; },
    tomTat: function () { return []; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st;
        var hang = st.tai.map(function (t, i) {
          return '<tr><td>' + a.oChuBang(P + 'tai.' + i + '.ten', 'Tên tải', 280) + '</td><td>' + a.oSoBang(P + 'tai.' + i + '.q', 'q', 80) + '</td><td>' + a.oSoBang(P + 'tai.' + i + '.gamma', 'γ', 70) + '</td><td>' +
            (st.tai.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'tai" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        return U().the('Hệ số tải và cường độ bê tông', '<p class="hint">Giá trị mẫu MD3-1: hệ số vượt tải tĩnh tải 1,1; hoạt tải 1,2. Đổi theo quy định của dự án.</p><div class="params">' +
          a.oNhapSo(P + 'gammaG', 'Hệ số vượt tải tĩnh tải', 'γG', '') + a.oNhapSo(P + 'gammaQ', 'Hệ số vượt tải hoạt tải', 'γQ', '') + a.oNhapSo(P + 'psi', 'Tỷ lệ hoạt tải dài hạn (tổ hợp tiêu chuẩn dài hạn)', 'ψ', '') +
          a.oNhapSo(P + 'heSoTuoi', 'Hệ số cường độ bê tông theo tuổi (R(t)/R28)', 'k', '', '1 = đã đủ cường độ; vd 0,8 khi mới đạt 80%') + a.oNhapSo(P + 'tuoiNgay', 'Tuổi bê tông khi chịu tải (để ước tính k)', 't', 'ngày') + '</div>' +
          '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="k-theo-tuoi">Ước tính k = lg t / lg 28</button> <span class="hint">Công thức kinh nghiệm (Skramtaev, t = 7 – 300 ngày), KHÔNG phải điều khoản TCVN 5574:2018. Tiêu chuẩn yêu cầu dùng cấp bền thực tế của bê tông tại thời điểm chịu tải – ưu tiên k từ kết quả nén mẫu (R(t)/R28).</span></p><div><div class="grid-2">' + a.oChu(P + 'tuoiBT', 'Giai đoạn / tuổi bê tông (ghi trong thuyết minh)') + '</div>') +
          U().the('Tải thi công trên sàn', '<p class="hint">Tải xe thi công lấy tự động từ bước 2. Các tải khác nhập bên dưới: q tiêu chuẩn (kN/m²) và hệ số vượt tải γ.</p>' +
            '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Tải</th><th>q (kN/m²)</th><th>γ</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div>' +
            '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'tai">+ Thêm tải</button></p>' + a.oVan(P + 'ghiChu', 'Ghi chú về mô hình ETABS (lỗ mở, gia cường, tải thi công đã gán…)', 3));
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so;
        if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.join('; '));
        return U().the('Tải thi công tính toán', U().bang(['Tải', 'q tiêu chuẩn (kN/m²)', 'γ', 'q tính toán (kN/m²)'], kq.hang.map(function (h) { return [U().esc(h.ten), f(h.q, 2), f(h.gamma, 2), '<strong>' + f(h.qtt, 2) + '</strong>']; }), { lop: 'tbl-kq', canhTrai: [0] })) +
          U().the('Tổ hợp tải trọng dùng trong kiểm tra', U().bang(['Tổ hợp', 'Công thức', 'Dùng cho'], [
            ['Cực hạn', 'γG·TT + γQ·HT = ' + f(kq.gammaG, 2) + '·TT + ' + f(kq.gammaQ, 2) + '·HT', 'TTGH1: uốn, cắt, chọc thủng'],
            ['Tiêu chuẩn – ngắn hạn', 'TT + HT', 'TTGH2: nứt, võng'], ['Tiêu chuẩn – dài hạn', 'TT + ψ·HT, ψ = ' + f(kq.psi, 2), 'TTGH2: nứt, võng'],
            ['Cường độ bê tông', 'k·Rb, k·Rbt, k = ' + f(kq.heSoTuoi, 2), 'Bê tông chưa đủ tuổi']], { lop: 'tbl-kq', canhTrai: [0, 1, 2] }));
      }
    },
    hanhDong: {
      'k-theo-tuoi': function (el, a) {
        var st = a.state.bai['to-hop-tai'], t = Number(st.tuoiNgay);
        if (!(t >= 3)) { window.alert('Nhập tuổi bê tông t ≥ 3 ngày.'); return; }
        st.heSoTuoi = HAM.calc.vatLieu.kTheoTuoi(t);
        if (!st.tuoiBT) st.tuoiBT = 'Bê tông ' + t + ' ngày tuổi, k = lg ' + t + ' / lg 28 = ' + String(st.heSoTuoi).replace('.', ',') + ' (ước tính kinh nghiệm)';
        a.capNhat(true);
      }
    },
    chuongWord: function (st, kq, o) {
      var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + this.chuong, 1));
      ra.push(w.doan('Mô hình ETABS của kết cấu sàn, dầm từng tầng (có lỗ mở thi công) chịu tĩnh tải, hoạt tải thi công và lực ngang của đất lấy từ PLAXIS. Hệ số tải trọng và tổ hợp dùng chung cho các kiểm tra TTGH1, TTGH2 như sau.' + (st.tuoiBT ? ' Giai đoạn bê tông: ' + st.tuoiBT + '.' : '')));
      if (kq.loi.length) { ra.push(w.doan('Chưa đủ số liệu: ' + kq.loi.join('; ') + '.', { bold: true, color: 'FF0000' })); return ra; }
      ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Hệ số tải trọng'));
      ra.push(w.bangThongSo([{ nhan: 'Hệ số vượt tải tĩnh tải', ky: 'γG', gt: f(kq.gammaG, 2), dv: '', nhap: true }, { nhan: 'Hệ số vượt tải hoạt tải', ky: 'γQ', gt: f(kq.gammaQ, 2), dv: '', nhap: true },
        { nhan: 'Tỷ lệ hoạt tải dài hạn', ky: 'ψ', gt: f(kq.psi, 2), dv: '', nhap: true }, { nhan: 'Hệ số cường độ bê tông theo tuổi', ky: 'k', gt: f(kq.heSoTuoi, 2), dv: '', nhap: true }], { thut: 360 }));
      if (kq.hang.length) {
        ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Tải thi công trên sàn'));
        ra.push(w.bangDayDu(['Tải', 'q (kN/m²)', 'γ', 'q tính toán (kN/m²)'], kq.hang.map(function (h) { return [h.ten, f(h.q, 2), f(h.gamma, 2), f(h.qtt, 2)]; }), [4300, 1500, 1200, 1938], { canhTrai: [0], co: 22 }));
      }
      ra.push(w.doan('Tổ hợp cực hạn (TTGH1): γG·TT + γQ·HT. Tổ hợp tiêu chuẩn (TTGH2): ngắn hạn TT + HT; dài hạn TT + ψ·HT.'));
      String(st.ghiChu || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (t) { ra.push(w.gach(t)); });
      return ra;
    },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetToHop(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
