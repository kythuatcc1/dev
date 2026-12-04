// Bài "Độ cứng sàn làm chống (EA) và tải xe thi công" – bước ETABS 1 của semi top-down.
//   EA = N·L/Δ·γ  (Δ lấy từ mô hình ETABS: chuyển vị ngang của sàn dưới áp lực giả định N)  ·  q = (W1+W2)·γQ/(L·B)
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var C = function () { return HAM.calc; }, U = function () { return CC1.ui; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  var SAN0 = function (ten) { return { ten: ten || '', N: '', L: '', delta1: '', delta2: '', gamma: 1, nguon: '' }; };
  function dauVao(r) {
    var d = [r.delta1, r.delta2].filter(num);
    return { N: r.N, L: r.L, gamma: num(r.gamma) ? r.gamma : 1, delta: d.length ? d : [NaN] };
  }
  function coXe(x) { return ['L', 'B', 'W1', 'W2'].every(function (k) { return num(x[k]) && x[k] > 0; }); }
  var cat = function (t) { return String(t || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); };

  function ketQuaHtml(a, ctx) {
    var kq = ctx.kq, f = U().so, h = '', ok = kq.san.filter(function (r) { return !r.ea.loi.length; });
    kq.san.forEach(function (r, i) { if (r.ea.loi.length && (ctx.st.san[i].N !== '' || ctx.st.san[i].delta1 !== '')) h += U().canhBao('warn', U().esc(ctx.st.san[i].ten || ('Sàn ' + (i + 1))) + ': chưa tính được EA – ' + r.ea.loi.map(U().esc).join('; ') + '.'); });
    if (ok.length) h += U().the('Độ cứng EA tương đương của sàn làm chống', U().bang(['Sàn', 'N (kN/m)', 'L (m)', 'Δ (mm)', 'EA = N·L/Δ (kN/m)', 'γ', 'γ·EA nhập PLAXIS (kN/m)'], kq.san.map(function (r, i) {
      var t = ctx.st.san[i]; if (r.ea.loi.length) return null;
      return [U().esc(t.ten || ('Sàn ' + (i + 1))), f(t.N, 1), f(t.L, 2), f(r.ea.delta, 3), f(r.ea.EA, 0), f(r.ea.gamma, 2), '<strong>' + f(r.ea.gammaEA, 0) + '</strong>'];
    }).filter(Boolean), { lop: 'tbl-kq', canhTrai: [0] }));
    if (kq.xe) h += U().the('Tải xe thi công quy đổi', U().bang(['Đại lượng', 'Giá trị', 'Đơn vị'], [
      ['Diện tích bánh xe L×B', f(kq.xe.S, 2), 'm²'], ['Tải tính toán (W1+W2)·γQ', f(kq.xe.W, 1), 'kN'], ['<strong>q = W/(L·B)</strong>', '<strong>' + f(kq.xe.q, 2) + '</strong>', 'kN/m²']], { lop: 'tbl-kq', canhTrai: [0] }));
    return h || U().canhBao('info', 'Nhập N, L, Δ của từng sàn để tính EA.');
  }

  HAM.bai['ea-san'] = {
    id: 'ea-san', ten: 'Độ cứng sàn làm chống (EA) và tải xe thi công', chuong: 'ĐỘ CỨNG SÀN LÀM CHỐNG VÀ TẢI XE THI CÔNG',
    macDinh: function () { return { san: [SAN0('T1')], xe: { L: '', B: '', W1: '', W2: '', gammaQ: 1.3, ten: '' }, etabs: { group: '', toHop: '', huong: 'U1' } }; },
    tinh: function (st) { return { san: st.san.map(function (r) { return { ea: C().doCungSan(dauVao(r)) }; }), xe: coXe(st.xe) ? C().taiXe(st.xe, st.xe.gammaQ) : null }; },
    trangThai: function (st, kq) { return kq.san.length && kq.san.every(function (r) { return !r.ea.loi.length; }) ? true : null; },
    tomTat: function () { return []; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st;
        var hang = st.san.map(function (r, i) {
          var p = P + 'san.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Tên sàn', 80) + '</td><td>' + a.oSoBang(p + 'N', 'N', 70) + '</td><td>' + a.oSoBang(p + 'L', 'L', 60) + '</td><td>' + a.oSoBang(p + 'delta1', 'Δ1', 70) + '</td><td>' + a.oSoBang(p + 'delta2', 'Δ2', 70) + '</td><td>' + a.oSoBang(p + 'gamma', 'γ', 50) + '</td>' +
            '<td><button type="button" class="btn btn-ghost" data-action="ea-lay-etabs" data-i="' + i + '">Lấy Δ từ ETABS</button> <button type="button" class="btn btn-ghost" data-action="ea-mo-file" data-i="' + i + '">File .json</button> ' +
            (st.san.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'san" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>' + (r.nguon ? '<tr><td colspan="7" class="hint">' + U().esc(r.nguon) + '</td></tr>' : '');
        }).join('');
        return U().the('Độ cứng EA từng tầng sàn (từ mô hình ETABS)', '<p class="hint">Trong mô hình ETABS: gán áp lực giả định N (kN/m) lên mép sàn / tường, đọc chuyển vị ngang Δ của sàn. EA = N·L/Δ; γ là hệ số giảm cứng (bê tông chưa đủ tuổi…).</p>' +
          '<div class="grid-2">' + a.oChu(P + 'etabs.group', 'Group điểm đo (hai mép sàn) trong ETABS') + a.oChu(P + 'etabs.toHop', 'Load case / tổ hợp của áp lực giả định (một tên)') + '</div>' +
          '<div class="params">' + a.oChon(P + 'etabs.huong', ['U1', 'U2', 'U3'], 'Phương chuyển vị', '', '') + '</div>' +
          '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Sàn / tầng</th><th>N (kN/m)</th><th>L (m)</th><th>Δ1 (mm)</th><th>Δ2 (mm)</th><th>γ</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div>' +
          '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'san">+ Thêm sàn / tầng</button></p>' +
          '<p class="hint">Δ = (max − min) chuyển vị của các điểm trong group theo phương chọn (độ co ngắn của sàn giữa hai mép). Δ2 dùng khi có hai đoạn / hai phía.</p>') +
          U().the('Tải xe thi công trên sàn', '<div class="grid-2">' + a.oChu(P + 'xe.ten', 'Loại xe / thiết bị') + '</div><div class="params">' +
            a.oNhapSo(P + 'xe.L', 'Chiều dài vệt bánh xe', 'L', 'm') + a.oNhapSo(P + 'xe.B', 'Chiều rộng vệt bánh xe', 'B', 'm') +
            a.oNhapSo(P + 'xe.W1', 'Tải trục 1', 'W₁', 'kN') + a.oNhapSo(P + 'xe.W2', 'Tải trục 2', 'W₂', 'kN') + a.oNhapSo(P + 'xe.gammaQ', 'Hệ số tải trọng hoạt tải', 'γQ', '') + '</div>');
      },
      ketQua: ketQuaHtml
    },
    hanhDong: {
      'ea-lay-etabs': function (el, a) {
        var e = a.state.bai['ea-san'].etabs, i = Number(el.getAttribute('data-i')), ca = cat(e.toHop);
        if (!String(e.group).trim() || ca.length !== 1) { window.alert('Nhập tên group điểm đo và đúng MỘT load case / tổ hợp.'); return; }
        HAM.cauNoi.etabs(a, { muc: 'chuyen-vi', nguon: 'group', group: e.group.trim(), toHop: ca, chayPhanTich: false }, function (kq) { HAM.bai['ea-san'].nhanChuyenVi(a, kq, 'ETABS', i); });
      },
      'ea-mo-file': function (el, a) { var i = Number(el.getAttribute('data-i')); HAM.cauNoi.moFile(a, function (kq) { HAM.bai['ea-san'].nhanChuyenVi(a, kq, 'file cầu nối', i); }); }
    },
    nhanChuyenVi: function (a, kq, nguon, i) {
      var s = a.state.bai['ea-san'], e = s.etabs, ca = cat(e.toHop)[0];
      var r = HAM.calc.nhapMoHinh.chuyenViTuEtabs(kq, ca || (kq.toHop || [])[0], e.huong);
      if (r.loi.length) { window.alert(r.loi.join('\n')); return; }
      var d = s.san[i]; d.delta1 = Math.round(r.delta * 1e4) / 1e4; d.delta2 = '';
      d.nguon = nguon + ': ' + r.soDiem + ' điểm, ' + r.huong + ' max ' + r.max.toFixed(3) + ' mm (' + r.diemMax + '), min ' + r.min.toFixed(3) + ' mm (' + r.diemMin + ')';
      a.capNhat(true);
    },
    chuongWord: function (st, kq, o) {
      var w = CC1.word, f = w.f, ra = [].concat(w.tieuDeSo(o.so + '. ' + this.chuong, 1));
      ra.push(w.doan('Độ cứng chịu nén dọc trục tương đương của sàn làm chống được xác định từ mô hình ETABS: đặt áp lực giả định N lên sàn, đọc chuyển vị Δ rồi tính EA = N·L/Δ; EA (nhân hệ số giảm cứng γ) nhập vào mô hình PLAXIS làm độ cứng thanh chống / tấm sàn.'));
      var ok = kq.san.map(function (r, i) { return { r: r, t: st.san[i], i: i }; }).filter(function (x) { return !x.r.ea.loi.length; });
      if (!ok.length) ra.push(w.doan('Chưa đủ số liệu để tính EA.', { bold: true, color: 'FF0000' }));
      else {
        ra.push(HAM.capBang(o.dem('Bảng', o.so) + ' Độ cứng EA tương đương của sàn'));
        ra.push(w.bangDayDu(['Sàn', 'N (kN/m)', 'L (m)', 'Δ (mm)', 'EA (kN/m)', 'γ', 'γ·EA (kN/m)'], ok.map(function (x) { return [x.t.ten || ('Sàn ' + (x.i + 1)), f(x.t.N, 1), f(x.t.L, 2), f(x.r.ea.delta, 3), f(x.r.ea.EA, 0), f(x.r.ea.gamma, 2), f(x.r.ea.gammaEA, 0)]; }), [1500, 1200, 1000, 1200, 1500, 800, 1738], { canhTrai: [0], co: 22 }));
        ok.forEach(function (x) { if (x.t.nguon) ra.push(w.doan((x.t.ten || ('Sàn ' + (x.i + 1))) + ' – nguồn Δ: ' + x.t.nguon + '.', { italics: true })); });
      }
      if (kq.xe) {
        ra = ra.concat(w.tieuDeSo(o.so + '.1. Tải xe thi công trên sàn', 2));
        ra.push(w.doan('Tải trọng xe thi công' + (st.xe.ten ? ' (' + st.xe.ten + ')' : '') + ' quy đổi thành tải phân bố đều trên diện tích vệt bánh: q = (W₁ + W₂)·γQ / (L·B).'));
        ra.push(w.bangThongSo([
          { nhan: 'Tải trục 1 + trục 2', ky: 'W₁+W₂', gt: f(st.xe.W1 + st.xe.W2, 1), dv: 'kN', nhap: true }, { nhan: 'Diện tích vệt bánh', ky: 'L×B', gt: f(kq.xe.S, 2), dv: 'm²', nhap: true },
          { nhan: 'Hệ số tải trọng', ky: 'γQ', gt: f(st.xe.gammaQ, 2), dv: '', nhap: true }, { nhan: 'Tải phân bố quy đổi', ky: 'q', gt: f(kq.xe.q, 2), dv: 'kN/m²', gtDam: true }], { thut: 360 }));
      }
      return ra;
    },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetEa(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
