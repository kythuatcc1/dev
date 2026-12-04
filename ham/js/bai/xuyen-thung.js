// Bài "Chọc thủng sàn mũ nấm tại kingpost" (TCVN 5574:2018 8.1.6.2.1, 8.1.6.3.1): F/Fb,u + γv·Mx/Mbx,u + γv·My/Mby,u ≤ 1 – giống bảng tính thẩm tra MD3-1.
// Lực dọc, mô men đầu cột lấy từ ETABS (lệnh kingpost-doc) hoặc nhập tay.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  function tinh(st, chung, tatCa) {
    var th = tatCa && tatCa.bai && tatCa.bai['to-hop-tai'], k = th && num(th.heSoTuoi) ? th.heSoTuoi : 1, loi = [];
    ['cx', 'cy', 'h', 'abv', 'D'].forEach(function (x) { if (!num(st[x]) || st[x] <= 0) loi.push('nhập ' + x); });
    var h0 = num(st.h) && num(st.abv) && num(st.D) ? st.h - st.abv - st.D / 2 : NaN;   // MD3-1: 600 − 20 − 10/2 = 575
    var ds = st.cot.filter(function (c) { return num(c.F); });
    if (!ds.length) loi.push('nhập lực dọc F của ít nhất một cột');
    if (loi.length) return { loi: loi, cot: [] };
    var r = ds.map(function (c) { var q = C().ttgh1.chocThung({ F: c.F, Mx: c.Mx || 0, My: c.My || 0, cx: st.cx, cy: st.cy, h0: h0, betong: st.betong, heSo: k, gammaV: st.gammaV }); q.ten = c.ten; q.in = c; return q; });
    var bad = r.reduce(function (a, b) { return b.heSoSd > a.heSoSd ? b : a; });
    return { loi: [], cot: r, h0: h0, heSo: k, nguy: bad, dat: r.every(function (x) { return x.dat; }) };
  }

  function ketQuaHtml(a, ctx) {
    var kq = ctx.kq, f = U().so, e = U().esc;
    if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
    var n = kq.nguy;
    return U().the('Kết luận chọc thủng', U().bang(['Kiểm tra', 'Giá trị', 'Cột nguy hiểm', 'Kết luận'], [['F/Fb,u + γv·Mx/Mbx,u + γv·My/Mby,u ≤ 1', f(n.heSoSd, 3), e(n.ten), U().nhanKl(kq.dat)]], { lop: 'tbl-kq', canhTrai: [0] })) +
      U().the('Chọc thủng từng cột (h0 = ' + f(kq.h0, 1) + ' mm, u = ' + f(n.u, 0) + ' mm, Fb,u = ' + f(n.Fbu, 1) + ' kN)', U().bang(['Cột', 'F (kN)', 'Mx (kN·m)', 'My (kN·m)', 'Fb,u (kN)', 'Mb,u (kN·m)', 'Hệ số sử dụng', 'Kết luận'], kq.cot.map(function (x) {
        return [e(x.ten), f(x.in.F, 1), f(x.in.Mx || 0, 1), f(x.in.My || 0, 1), f(x.Fbu, 1), f(x.Mbx, 1) + (Math.abs(x.Mbx - x.Mby) > 0.05 ? ' / ' + f(x.Mby, 1) : ''), f(x.heSoSd, 3), U().nhanKl(x.dat)];
      }), { lop: 'tbl-kq', canhTrai: [0] }));
  }

  HAM.bai['xuyen-thung'] = {
    id: 'xuyen-thung', ten: 'Chọc thủng sàn mũ nấm tại kingpost', chuong: 'KIỂM TRA CHỌC THỦNG SÀN MŨ NẤM TẠI KINGPOST',
    macDinh: function () { return { betong: 'B35', cx: 400, cy: 400, h: '', abv: 20, D: 10, gammaV: 0.5, cot: [{ ten: '', F: '', Mx: '', My: '' }], etabs: { group: 'KINGPOST', story: '', toHop: '', chayPT: false } }; },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Kingpost', ma: 'Punch', ten: 'Chọc thủng sàn mũ – hệ số sử dụng lớn nhất', fs: kq.nguy.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st, V = C().vatLieu;
        var hang = st.cot.map(function (c, i) {
          var p = P + 'cot.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Cột', 80) + '</td><td>' + a.oSoBang(p + 'F', 'F', 80) + '</td><td>' + a.oSoBang(p + 'Mx', 'Mx', 70) + '</td><td>' + a.oSoBang(p + 'My', 'My', 70) + '</td><td>' +
            (st.cot.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'cot" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        return U().the('Sàn mũ nấm và cột kingpost', '<div class="params">' + a.oChon(P + 'betong', Object.keys(V.beTong), 'Cấp độ bền bê tông sàn', '', '') +
          a.oNhapSo(P + 'cx', 'Kích thước cột theo X', 'cx', 'mm') + a.oNhapSo(P + 'cy', 'Kích thước cột theo Y', 'cy', 'mm') + a.oNhapSo(P + 'h', 'Chiều dày sàn / mũ nấm tại cột', 'h', 'mm') +
          a.oNhapSo(P + 'abv', 'Lớp bê tông bảo vệ', 'a_bv', 'mm') + a.oNhapSo(P + 'D', 'Đường kính thép sàn', 'Ø', 'mm') + a.oNhapSo(P + 'gammaV', 'Hệ số phân phối mô men (8.1.6.1)', 'γv', '', '0,5 = một nửa mô men truyền bằng chọc thủng') + '</div>') +
          U().the('Lực tại đầu cột kingpost (tổ hợp cực hạn)', '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Cột</th><th>F nén (kN)</th><th>Mx (kN·m)</th><th>My (kN·m)</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div>' +
            '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'cot">+ Thêm cột</button></p>' +
            '<h3>Lấy từ ETABS</h3><div class="grid-2">' + a.oChu(P + 'etabs.group', 'Group kingpost') + a.oChu(P + 'etabs.story', 'Story có sàn mũ (vd T1)') + a.oChu(P + 'etabs.toHop', 'Tổ hợp cực hạn (một tên)') + '</div>' +
            '<p>' + a.oTick(P + 'etabs.chayPT', 'Mô hình chưa có kết quả thì tự chạy phân tích') + '</p><p class="hang-nut"><button type="button" class="btn" data-action="xt-lay-etabs">Lấy lực cột từ ETABS</button><button type="button" class="btn btn-ghost" data-action="xt-mo-file">Mở file kết quả cầu nối (.json)</button></p>' +
            '<p class="hint">Mỗi cột lấy dòng có |P| lớn nhất tại Story chọn. Mx = |M2|, My = |M3| (chọc thủng lấy hai phương như nhau nên hoán đổi không đổi kết quả khi cột vuông).</p>');
      },
      ketQua: ketQuaHtml
    },
    hanhDong: {
      'xt-lay-etabs': function (el, a) {
        var e = a.state.bai['xuyen-thung'].etabs, ca = String(e.toHop || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!String(e.group).trim() || ca.length !== 1) { window.alert('Nhập group kingpost và đúng MỘT tổ hợp cực hạn.'); return; }
        if (!HAM.cauNoi.coEtabs()) { window.alert('Kết nối ETABS chỉ có trong chương trình .exe trên Windows. Trên web, dùng "Mở file kết quả cầu nối (.json)".'); return; }
        a.datTrangThai('Đang đọc ETABS…');
        CC1.etabs.chay('kingpost-doc', { nguon: 'group', group: e.group.trim(), toHop: ca, chayPhanTich: !!e.chayPT }, { thoiGianToiDa: 20 * 60 * 1000 }).then(function (kq) {
          if (!kq.ok) { window.alert('Chưa lấy được số liệu ETABS:\n' + (kq.loi || '')); a.datTrangThai('Chưa lấy được số liệu ETABS'); return; }
          HAM.bai['xuyen-thung'].nhan(a, kq.ketQua, 'ETABS');
        });
      },
      'xt-mo-file': function (el, a) { HAM.cauNoi.moFile(a, function (kq) { HAM.bai['xuyen-thung'].nhan(a, kq, 'file cầu nối'); }); }
    },
    nhan: function (a, kq, nguon) {
      var s = a.state.bai['xuyen-thung'], e = s.etabs, r = C().nhapMoHinh.kingpostTuEtabs(kq, { story: String(e.story || '').trim(), combo: String(e.toHop || '').trim() });
      if (r.loi.length) { window.alert(r.loi.join('\n')); return; }
      s.cot = r.cot.map(function (x) { return { ten: x.ten, F: Math.round(x.F * 10) / 10, Mx: Math.round(x.Mx * 10) / 10, My: Math.round(x.My * 10) / 10 }; });
      a.capNhat(true); a.datTrangThai('Đã lấy lực ' + s.cot.length + ' cột kingpost (' + nguon + ')');
      if (r.canhBao.length) window.alert(r.canhBao.join('\n'));
    },
    chuongWord: function (st, kq, o) { return HAM.xuat.wordXuyenThung(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq, opt) { return HAM.xuat.sheetXuyenThung(wb, st, kq, opt); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
