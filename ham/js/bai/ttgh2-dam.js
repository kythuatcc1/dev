// Bài "TTGH2 – nứt và võng dầm" (TCVN 5574:2018 mục 8.2) – bước kiểm tra TTGH của semi top-down.
// Dầm hai đầu ngàm, 7 tiết diện (Sup,L; 1-1…5-5; Sup,R). Mô men lấy từ ETABS (lệnh "san-doc") hoặc nhập tay; cốt thép nhập tại từng tiết diện.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var TEN = ['Sup,L', '1-1', '2-2', '3-3', '4-4', '5-5', 'Sup,R'];
  var MAU_TIET = function (ten) { return { ten: ten, Mtt: '', Mht: '', Vtt: '', Vht: '', a0: '', a0p: '', As: { n: '', d: '' }, Asp: { n: '', d: '' } }; };

  function dauVao(st) {
    return { cheDo: st.cheDo, betong: st.betong, thep: st.thep, b: st.b, h: st.h, L: st.L, psi: st.psi, doAm: st.doAm,
      tietDien: st.tiet.map(function (t) { return { ten: t.ten, Mtt: t.Mtt, Mht: t.Mht, a0: t.a0, a0p: t.a0p, As: t.As, Asp: t.Asp }; }) };
  }
  function tinh(st) {
    var inp = dauVao(st), v = C().ttgh2.vong(inp);
    if (v.loi.length) return { loi: v.loi, vong: null, nut: [] };
    var nut = st.tiet.map(function (t) {
      var dau = t.Mtt + t.Mht < 0 ? -1 : 1;   // mô men gối âm: tính nứt theo độ lớn (thép kéo = thép nhập là As)
      var r = C().ttgh2.nut({ cheDo: st.cheDo, betong: st.betong, thep: st.thep, b: st.b, h: st.h, a0: t.a0, a0p: t.a0p, As: t.As, Asp: t.Asp, Mtt: dau * t.Mtt, Mht: dau * t.Mht, psi: st.psi, acrcDai: st.acrcDai, acrcNgan: st.acrcNgan });
      r.ten = t.ten; return r;
    });
    var ok = nut.filter(function (n) { return !n.loi || !n.loi.length; });
    var aDai = ok.reduce(function (a, b) { return b.aDai > a.aDai ? b : a; }, ok[0]), aNgan = ok.reduce(function (a, b) { return b.aNgan > a.aNgan ? b : a; }, ok[0]);
    return { loi: [], vong: v, nut: nut, aDaiMax: aDai, aNganMax: aNgan, datNut: nut.every(function (n) { return n.dat; }), dat: v.dat && nut.every(function (n) { return n.dat; }) };
  }

  function bangTiet(a, P, st) {
    var f = function (i, k, w) { return a.oSoBang(P + 'tiet.' + i + '.' + k, k, w || 62); };
    var h = '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Tiết diện</th><th>M<sub>tt</sub> (kN·m)</th><th>M<sub>ht</sub> (kN·m)</th><th>a₀ (mm)</th><th>a′₀ (mm)</th><th>Thép kéo: n</th><th>Ø</th><th>Thép nén: n′</th><th>Ø′</th></tr></thead><tbody>';
    st.tiet.forEach(function (t, i) {
      h += '<tr><td>' + U().esc(t.ten) + '</td><td>' + f(i, 'Mtt', 80) + '</td><td>' + f(i, 'Mht', 80) + '</td><td>' + f(i, 'a0') + '</td><td>' + f(i, 'a0p') + '</td><td>' +
        a.oSoBang(P + 'tiet.' + i + '.As.n', 'n', 50) + '</td><td>' + a.oSoBang(P + 'tiet.' + i + '.As.d', 'd', 50) + '</td><td>' + a.oSoBang(P + 'tiet.' + i + '.Asp.n', 'n', 50) + '</td><td>' + a.oSoBang(P + 'tiet.' + i + '.Asp.d', 'd', 50) + '</td></tr>';
    });
    return h + '</tbody></table></div><p class="hint">M<sub>tt</sub>: mô men do tĩnh tải (dài hạn); M<sub>ht</sub>: do hoạt tải. Dấu: dương căng thớ dưới (gối âm). Thép kéo là thép phía chịu kéo tại tiết diện đó (gối: thép trên).</p>';
  }

  function ketQuaHtml(a, ctx) {
    var kq = ctx.kq, f = U().so, e = U().esc;
    if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.slice(0, 8).map(e).join('; ') + (kq.loi.length > 8 ? '…' : '') + '.');
    var v = kq.vong, st = ctx.st;
    var kiem = [['Bề rộng vết nứt dài hạn lớn nhất a<sub>crc,dài</sub> (' + e(kq.aDaiMax.ten) + ')', f(kq.aDaiMax.aDai, 3) + ' mm', '≤ ' + f(kq.aDaiMax.gioiHanDai, 2) + ' mm', U().nhanKl(kq.nut.every(function (n) { return n.datDai; }))],
      ['Bề rộng vết nứt ngắn hạn lớn nhất a<sub>crc,ngắn</sub> (' + e(kq.aNganMax.ten) + ')', f(kq.aNganMax.aNgan, 3) + ' mm', '≤ ' + f(kq.aNganMax.gioiHanNgan, 2) + ' mm', U().nhanKl(kq.nut.every(function (n) { return n.datNgan; }))],
      ['Độ võng f (nhịp ' + f(st.L, 2) + ' m)', f(Math.abs(v.f), 2) + ' mm', '≤ f<sub>u</sub> = L/' + f(v.xFu, 0) + ' = ' + f(v.fu, 2) + ' mm', U().nhanKl(v.dat)]];
    var h = U().the('Kết luận TTGH2', U().bang(['Kiểm tra', 'Tính toán', 'Giới hạn', 'Kết luận'], kiem, { lop: 'tbl-kq', canhTrai: [0] }));
    h += U().the('Bề rộng vết nứt tại 7 tiết diện', U().bang(['Tiết diện', 'M<sub>crc</sub> (kN·m)', 'M = M<sub>tt</sub>+M<sub>ht</sub>', 'a<sub>crc,dài</sub> (mm)', 'a<sub>crc,ngắn</sub> (mm)', 'Kết luận'], kq.nut.map(function (n, i) {
      var t = st.tiet[i];
      return [e(n.ten), f(n.Mcrc, 2), f(t.Mtt + t.Mht, 1), n.khongNut ? 'không nứt' : f(n.aDai, 3), n.khongNut ? 'không nứt' : f(n.aNgan, 3), U().nhanKl(n.dat)];
    }), { lop: 'tbl-kq', canhTrai: [0] }));
    h += U().the('Độ cong và độ võng theo 7 tiết diện', U().bang(['Tiết diện', 'M<sub>crc</sub>', 'Nứt?', '(1/r) (1/m)'], v.tietDien.map(function (t) { return [e(t.ten), f(t.Mcrc, 2), t.nut ? 'có' : 'không', f(t.r, 6)]; }), { lop: 'tbl-kq', canhTrai: [0] }) +
      '<p class="hint">ε<sub>b1,red</sub> = ' + f(v.epsDai, 4) + ' · φ<sub>b,cr</sub> = ' + f(v.phiCr, 2) + ' · chế độ tính: ' + (v.cheDo === 'excel' ? 'đúng như bảng tính Excel' : 'hiệu chỉnh theo TCVN 5574:2018') + '.</p>');
    var ngat = kq.nut.filter(function (n) { return n.tinhLaiPsiDai || n.tinhLaiPsiNgan; });
    if (ngat.length) h += U().canhBao('info', 'Tiết diện ' + ngat.map(function (n) { return e(n.ten); }).join(', ') + ': với ψ<sub>s</sub> = 1 vết nứt vượt giới hạn nên tính lại ψ<sub>s</sub> theo (176) TCVN 5574:2018: ψ<sub>s</sub> = 1 − 0,8·M<sub>crc</sub>/M.');
    return h;
  }

  var HD;
  HD = {
    'nut-bang17': function (el, a) { HAM.calc.vatLieu.hdBang17(el, a); },
    'tt-lay-etabs': function (el, a) {
      var s = a.state.bai['ttgh2-dam'], e = s.etabs, cat = function (t) { return String(t || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); };
      var tt = cat(e.tt), ht = cat(e.ht);
      if (!String(e.group).trim() || (!tt.length && !ht.length)) { window.alert('Nhập group dầm và load case / tổ hợp tĩnh tải, hoạt tải.'); return; }
      HAM.cauNoi.etabs(a, { muc: 'dam', nguon: 'group', group: e.group.trim(), toHop: tt.concat(ht), chayPhanTich: !!e.chayPT }, function (kq) { HAM.bai['ttgh2-dam'].nhan(a, kq, 'ETABS'); });
    },
    'tt-mo-file': function (el, a) { HAM.cauNoi.moFile(a, function (kq) { HAM.bai['ttgh2-dam'].nhan(a, kq, 'file cầu nối'); }); },
    'tt-mau-excel': function (el, a) {
      var s = a.state.bai['ttgh2-dam'], MTT = [-285.7, -46.1, 97.5, 145.4, 97.5, -46.1, -285.7], MHT = [-206.8, -33.2, 70.9, 105, 70.9, -33.2, -206.8], AS = [5, 3, 3, 5, 3, 3, 5];
      s.betong = 'B20'; s.thep = 'CB400-V'; s.b = 220; s.h = 600; s.L = 8; s.psi = 0.3; s.doAm = 'Lớn hơn 75';
      s.tiet = TEN.map(function (t, i) { return { ten: t, Mtt: MTT[i], Mht: MHT[i], Vtt: '', Vht: '', a0: 30, a0p: 30, As: { n: AS[i], d: 22 }, Asp: { n: 3, d: 22 } }; });
      a.capNhat(true);
    }
  };

  HAM.bai['ttgh2-dam'] = {
    id: 'ttgh2-dam', ten: 'TTGH2 – nứt và võng dầm', chuong: 'KIỂM TRA TTGH2 – BỀ RỘNG VẾT NỨT VÀ ĐỘ VÕNG DẦM',
    macDinh: function () {
      return { cheDo: 'hieu-chinh', betong: 'B30', thep: 'CB400-V', b: '', h: '', L: '', psi: 0.3, doAm: 'Lớn hơn 75', tenDam: '', nguon: '', acrcDai: 0.3, acrcNgan: 0.4,
        tiet: TEN.map(MAU_TIET), etabs: { group: '', tt: 'DEAD', ht: 'LIVE', dauM3: false, chayPT: false, dam: '' } };
    },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) {
      if (kq.loi.length) return [];
      return [
        { gh: true, mc: st.tenDam || 'Dầm', ma: 'acrc,dài', ten: 'Bề rộng vết nứt dài hạn lớn nhất (mm)', fs: kq.aDaiMax.aDai, fsYc: kq.aDaiMax.gioiHanDai, dat: kq.nut.every(function (n) { return n.datDai; }) },
        { gh: true, mc: st.tenDam || 'Dầm', ma: 'acrc,ngắn', ten: 'Bề rộng vết nứt ngắn hạn lớn nhất (mm)', fs: kq.aNganMax.aNgan, fsYc: kq.aNganMax.gioiHanNgan, dat: kq.nut.every(function (n) { return n.datNgan; }) },
        { gh: true, mc: st.tenDam || 'Dầm', ma: 'f', ten: 'Độ võng dầm (mm)', fs: Math.abs(kq.vong.f), fsYc: kq.vong.fu, dat: kq.vong.dat }];
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, V = C().vatLieu, st = ctx.st;
        return U().the('Dầm cần kiểm tra', '<div class="grid-2">' + a.oChu(P + 'tenDam', 'Tên dầm (ghi trong thuyết minh)') + '</div><div class="params">' +
          a.oChon(P + 'betong', Object.keys(V.beTong), 'Cấp độ bền bê tông', '', '') + a.oChon(P + 'thep', Object.keys(V.cotThep), 'Cốt thép dọc', '', '') +
          a.oNhapSo(P + 'b', 'Bề rộng tiết diện', 'b', 'mm') + a.oNhapSo(P + 'h', 'Chiều cao tiết diện', 'h', 'mm') + a.oNhapSo(P + 'L', 'Nhịp dầm', 'L', 'm') +
          a.oNhapSo(P + 'psi', 'Tỷ lệ hoạt tải dài hạn', 'ψ', '', 'M dài hạn = M<sub>tt</sub> + ψ·M<sub>ht</sub>') + a.oChon(P + 'doAm', V.doAm, 'Độ ẩm tương đối môi trường (%)', '', '') +
          a.oChon(P + 'cheDo', [{ v: 'hieu-chinh', t: 'Hiệu chỉnh theo TCVN 5574:2018 (mặc định)' }, { v: 'excel', t: 'Đúng như bảng tính Excel (để đối chiếu)' }], 'Chế độ tính', '', '') +
          a.oNhapSo(P + 'acrcDai', 'Giới hạn nứt dài hạn', '[acrc,dài]', 'mm') + a.oNhapSo(P + 'acrcNgan', 'Giới hạn nứt ngắn hạn', '[acrc,ngắn]', 'mm') + '</div>' + V.nutBang17(P, 'acrcNgan', 'acrcDai')) +
          U().the('Nội lực và cốt thép tại 7 tiết diện', bangTiet(a, P, st) +
            '<p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="tt-mau-excel" title="Nạp số liệu mẫu của bảng tính 04 (dầm 220×600, L = 8 m)">Nạp ví dụ của bảng tính Excel</button></p>') +
          U().the('Lấy nội lực từ ETABS', '<p class="hint">Group dầm trong ETABS chỉ gồm dầm (cột / thanh đứng bị bỏ qua). Mô men tại 7 tiết diện cách đều nhau được nội suy từ các trạm kết quả; b, h lấy từ tiết diện gán cho dầm.</p>' +
            '<div class="grid-2">' + a.oChu(P + 'etabs.group', 'Group dầm') + a.oChu(P + 'etabs.dam', 'Tên (hoặc label) dầm – trống = dầm đầu tiên') +
            a.oChu(P + 'etabs.tt', 'Load case / tổ hợp tĩnh tải (nhiều tên cách nhau dấu phẩy; cộng lại)') + a.oChu(P + 'etabs.ht', 'Load case / tổ hợp hoạt tải (cộng lại)') + '</div>' +
            '<p>' + a.oTick(P + 'etabs.chayPT', 'Mô hình chưa có kết quả thì tự chạy phân tích (Run Analysis)') + ' ' + a.oTick(P + 'etabs.dauM3', 'Đảo dấu M3 (dùng khi ETABS cho gối dương, nhịp âm)') + '</p>' +
            '<p class="hang-nut"><button type="button" class="btn" data-action="tt-lay-etabs">Lấy nội lực từ ETABS</button><button type="button" class="btn btn-ghost" data-action="tt-mo-file">Mở file kết quả cầu nối (.json)</button></p>' +
            (st.nguon ? '<p class="hint">Nguồn hiện tại: ' + U().esc(st.nguon) + '</p>' : ''));
      },
      ketQua: ketQuaHtml
    },
    hanhDong: HD,
    nhan: function (a, kq, nguon) {
      var s = a.state.bai['ttgh2-dam'], e = s.etabs, cat = function (t) { return String(t || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); };
      var ds = C().nhapMoHinh.dsDam(kq), ten = String(e.dam || '').trim() || (ds[0] && ds[0].ten);
      if (!ds.length) { window.alert('Không có dầm nào trong kết quả.'); return; }
      var r = C().nhapMoHinh.damTuEtabs(kq, ten, { tt: cat(e.tt), ht: cat(e.ht), dauM3: e.dauM3 ? -1 : 1 });
      if (r.loi.length) { window.alert(r.loi.join('\n')); return; }
      s.tenDam = r.dam.label || r.dam.ten; if (r.b) s.b = Math.round(r.b); if (r.h) s.h = Math.round(r.h); s.L = Math.round(r.L * 1e4) / 1e4;
      r.tietDien.forEach(function (t, i) { s.tiet[i].Mtt = Math.round(t.Mtt * 100) / 100; s.tiet[i].Mht = Math.round(t.Mht * 100) / 100; s.tiet[i].Vtt = Math.round(t.Vtt * 100) / 100; s.tiet[i].Vht = Math.round(t.Vht * 100) / 100; });
      s.nguon = nguon + ': dầm ' + s.tenDam + ' (' + (r.dam.story || '') + '), L = ' + s.L + ' m, tĩnh tải ' + cat(e.tt).join('+') + ', hoạt tải ' + cat(e.ht).join('+');
      a.capNhat(true);
      if (r.canhBao) window.alert(r.canhBao);
    },
    chuongWord: function (st, kq, o) { return HAM.xuat.wordTtgh2(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq) { return HAM.xuat.sheetTtgh2(wb, st, kq); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
