// Bài "TTGH1 – khả năng chịu uốn và cắt của dầm" (TCVN 5574:2018 8.1.2, 8.1.3). Dùng chung hình học, cốt dọc và mô men tĩnh / hoạt tải của bài TTGH2 dầm;
// hệ số tải, hệ số cường độ theo tuổi lấy từ bài "Tải thi công, hệ số tải và tổ hợp". Có thể lấy thẳng nội lực tổ hợp cực hạn từ ETABS.
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var TEN = ['Sup,L', '1-1', '2-2', '3-3', '4-4', '5-5', 'Sup,R'];
  var cat = function (t) { return String(t || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); };

  function tinh(st, chung, tatCa) {
    var d = tatCa && tatCa.bai && tatCa.bai['ttgh2-dam'], th = tatCa && tatCa.bai && tatCa.bai['to-hop-tai'];
    if (!d || !th) return { loi: ['thiếu số liệu dầm / hệ số tải'], tiet: [] };
    var loi = [], gG = th.gammaG, gQ = th.gammaQ, k = th.heSoTuoi;
    ['b', 'h'].forEach(function (x) { if (!num(d[x])) loi.push('nhập ' + x + ' ở bài TTGH2 dầm'); });
    if (!num(gG) || !num(gQ)) loi.push('nhập hệ số tải γG, γQ ở bước tải và tổ hợp');
    if (loi.length) return { loi: loi, tiet: [] };
    var Ct = C().ttgh1, ds = [];
    d.tiet.forEach(function (t, i) {
      var s = st.tiet[i] || {}, hs = d.tiet[i];
      var Mu = st.nguon === 'etabs' ? s.Mu : gG * hs.Mtt + gQ * hs.Mht, Vu = st.nguon === 'etabs' ? s.Vu : gG * (hs.Vtt || 0) + gQ * (hs.Vht || 0);
      var sag = Mu > 0, base = { betong: d.betong, thep: d.thep, heSo: k, b: d.b, h: d.h };
      var As = num(hs.As.n) && num(hs.As.d) ? hs.As.n * Math.PI * hs.As.d * hs.As.d / 4 : NaN, Asp = num(hs.Asp.n) && num(hs.Asp.d) ? hs.Asp.n * Math.PI * hs.Asp.d * hs.Asp.d / 4 : NaN;
      var uon = Ct.uon(Object.assign({}, base, { a0: hs.a0, a0p: hs.a0p, As: As, Asp: Asp, M: Mu, bf: sag ? st.bf : null, hf: sag ? st.hf : null }));
      var cat1 = Ct.cat(Object.assign({}, base, { a0: hs.a0, Q: Vu, n: s.n, d: s.d, s: s.s }));
      ds.push({ ten: hs.ten, Mu: Mu, Vu: Vu, As: As, Asp: Asp, sag: sag, uon: uon, cat: cat1 });
    });
    var loiTiet = []; ds.forEach(function (x) { if (x.uon.loi) loiTiet = loiTiet.concat(x.uon.loi.map(function (m) { return x.ten + ': ' + m; })); if (x.cat.loi) loiTiet = loiTiet.concat(x.cat.loi.map(function (m) { return x.ten + ': ' + m; })); });
    if (loiTiet.length) return { loi: loiTiet.slice(0, 10), tiet: [] };
    var coCat = d.tiet.some(function (hs, i) { return st.nguon === 'etabs' ? num((st.tiet[i] || {}).Vu) : num(hs.Vtt) || num(hs.Vht); });
    var mUon = ds.reduce(function (a, b) { return b.uon.heSoSd > a.uon.heSoSd ? b : a; }), mCat = ds.reduce(function (a, b) { return b.cat.heSoSd > a.cat.heSoSd ? b : a; });
    return { loi: [], tiet: ds, gammaG: gG, gammaQ: gQ, heSo: k, nguon: st.nguon, mUon: mUon, mCat: mCat, coCat: coCat, datUon: ds.every(function (x) { return x.uon.dat; }), datCat: coCat ? ds.every(function (x) { return x.cat.dat; }) : null, dat: ds.every(function (x) { return x.uon.dat; }) && (coCat ? ds.every(function (x) { return x.cat.dat; }) : null) };
  }

  function ketQuaHtml(a, ctx) {
    var kq = ctx.kq, f = U().so, e = U().esc;
    if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
    var h = (kq.coCat ? '' : U().canhBao('warn', 'Chưa có lực cắt (Vtt, Vht ở bài TTGH2 dầm hoặc Vu từ ETABS): chưa kiểm tra chịu cắt – bước này chưa hoàn tất.')) + U().the('Kết luận TTGH1', U().bang(['Kiểm tra', 'Hệ số sử dụng lớn nhất', 'Tại tiết diện', 'Kết luận'], [
      ['Khả năng chịu uốn M ≤ Mu', f(kq.mUon.uon.heSoSd, 3), e(kq.mUon.ten), U().nhanKl(kq.datUon)], ['Khả năng chịu cắt Q ≤ Qb,1 + Qsw,1', kq.coCat ? f(kq.mCat.cat.heSoSd, 3) : '–', kq.coCat ? e(kq.mCat.ten) : 'chưa có lực cắt', kq.coCat ? U().nhanKl(kq.datCat) : '–']], { lop: 'tbl-kq', canhTrai: [0] }));
    h += U().the('Uốn tại 7 tiết diện', U().bang(['Tiết diện', 'M (kN·m)', 'Tiết diện tính', 'x/h0', 'ξR', 'Mu (kN·m)', 'M/Mu', 'Kết luận'], kq.tiet.map(function (x) {
      return [e(x.ten), f(Math.abs(x.Mu), 1), e(x.uon.kieu), f(x.uon.xiX, 3), f(x.uon.xiR, 3), f(x.uon.Mu, 1), f(x.uon.heSoSd, 3), U().nhanKl(x.uon.dat)];
    }), { lop: 'tbl-kq', canhTrai: [0, 2] }));
    if (kq.coCat) h += U().the('Cắt tại 7 tiết diện', U().bang(['Tiết diện', 'Q (kN)', 'Qmax = 0,3Rb·b·h0', 'Qb,1', 'Qsw,1', 'Qb,1 + Qsw,1', 'Q/Qu', 'Kết luận'], kq.tiet.map(function (x) {
      var c = x.cat; return [e(x.ten), f(c.Q, 1), f(c.Qmax, 1), f(c.Qb1, 1), f(c.Qsw1, 1) + (c.kemDai ? '*' : ''), f(c.Qu, 1), f(c.heSoSd, 3), U().nhanKl(c.dat)];
    }), { lop: 'tbl-kq', canhTrai: [0] }) + '<p class="hint">* q<sub>sw</sub> &lt; 0,25R<sub>bt</sub>·b (96): không kể cốt đai. Hệ số cường độ bê tông theo tuổi k = ' + f(kq.heSo, 2) + '.</p>');
    return h;
  }

  HAM.bai['ttgh1-dam'] = {
    id: 'ttgh1-dam', ten: 'TTGH1 – khả năng chịu uốn và cắt của dầm', chuong: 'KIỂM TRA TTGH1 – KHẢ NĂNG CHỊU UỐN VÀ CHỊU CẮT CỦA DẦM',
    macDinh: function () { return { nguon: 'he-so', bf: '', hf: '', tiet: TEN.map(function (t) { return { ten: t, Mu: '', Vu: '', n: '', d: '', s: '' }; }), etabs: { group: '', dam: '', toHop: '', chayPT: false, dauM3: false } }; },
    tinh: tinh,
    trangThai: function (st, kq) { if (kq.loi.length) return null; if (!kq.datUon || kq.datCat === false) return false; return kq.datCat === null ? null : true; },
    tomTat: function (st, kq) {
      if (kq.loi.length) return [];
      return [{ gh: true, mc: 'Dầm', ma: 'M/Mu', ten: 'Chịu uốn – hệ số sử dụng lớn nhất M/Mu', fs: kq.mUon.uon.heSoSd, fsYc: 1, dat: kq.datUon }].concat(kq.coCat ? [{ gh: true, mc: 'Dầm', ma: 'Q/Qu', ten: 'Chịu cắt – hệ số sử dụng lớn nhất Q/(Qb,1+Qsw,1)', fs: kq.mCat.cat.heSoSd, fsYc: 1, dat: kq.datCat }] : []);
    },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st, d = a.state.bai['ttgh2-dam'], et = st.nguon === 'etabs';
        var f = function (i, k, w) { return a.oSoBang(P + 'tiet.' + i + '.' + k, k, w || 66); };
        var hang = st.tiet.map(function (t, i) {
          return '<tr><td>' + U().esc(t.ten) + '</td>' + (et ? '<td>' + f(i, 'Mu', 80) + '</td><td>' + f(i, 'Vu', 80) + '</td>' : '<td class="hint">' + U().so((a.kq && a.kq.bai['ttgh1-dam'] && a.kq.bai['ttgh1-dam'].tiet[i] ? a.kq.bai['ttgh1-dam'].tiet[i].Mu : NaN), 1) + '</td><td class="hint">' +
            U().so((a.kq && a.kq.bai['ttgh1-dam'] && a.kq.bai['ttgh1-dam'].tiet[i] ? a.kq.bai['ttgh1-dam'].tiet[i].Vu : NaN), 1) + '</td>') +
            '<td>' + f(i, 'n', 50) + '</td><td>' + f(i, 'd', 50) + '</td><td>' + f(i, 's', 60) + '</td></tr>';
        }).join('');
        return U().the('Nguồn nội lực cực hạn', '<p class="hint">Hình học, cốt dọc, a0 lấy từ bài <strong>TTGH2 dầm</strong> (nhập một lần). Mô men / lực cắt cực hạn: tổ hợp γG·TT + γQ·HT từ nội lực tĩnh tải, hoạt tải đã lấy ở bài đó; hoặc lấy tổ hợp cực hạn có sẵn trong ETABS.</p>' +
          '<div class="params">' + a.oChon(P + 'nguon', [{ v: 'he-so', t: 'Tổ hợp từ hệ số γG, γQ (mặc định)' }, { v: 'etabs', t: 'Tổ hợp cực hạn lấy từ ETABS / nhập tay' }], 'Nguồn nội lực', '', '') + '</div>' +
          (et ? '<div class="grid-2">' + a.oChu(P + 'etabs.group', 'Group dầm') + a.oChu(P + 'etabs.dam', 'Tên (hoặc label) dầm – trống = dầm đầu tiên') + a.oChu(P + 'etabs.toHop', 'Tổ hợp cực hạn (một tên, vd BAO-ULS)') + '</div>' +
            '<p>' + a.oTick(P + 'etabs.dauM3', 'Đảo dấu M3') + '</p><p class="hang-nut"><button type="button" class="btn" data-action="t1-lay-etabs">Lấy tổ hợp cực hạn từ ETABS</button><button type="button" class="btn btn-ghost" data-action="t1-mo-file">Mở file kết quả cầu nối (.json)</button></p>' : '')) +
          U().the('Cánh chữ T và cốt đai', '<p class="hint">Dầm có sàn liền khối: nhập bề rộng và chiều dày cánh tại tiết diện chịu mô men dương (nhịp); để trống nếu tính tiết diện chữ nhật (an toàn). Gối chịu mô men âm tính tiết diện chữ nhật.</p><div class="params">' +
            a.oNhapSo(P + 'bf', 'Bề rộng cánh tính toán', 'b′f', 'mm') + a.oNhapSo(P + 'hf', 'Chiều dày cánh', 'h′f', 'mm') + '</div>' +
            '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Tiết diện</th><th>Mu (kN·m)</th><th>Vu (kN)</th><th>Đai: số nhánh</th><th>Ø (mm)</th><th>Bước s (mm)</th></tr></thead><tbody>' + hang + '</tbody></table></div>' +
            '<p class="hint">Cột Mu, Vu ở chế độ "hệ số γ" là giá trị tính tự động (dấu: dương căng thớ dưới).</p>');
      },
      ketQua: ketQuaHtml
    },
    hanhDong: {
      't1-lay-etabs': function (el, a) {
        var e = a.state.bai['ttgh1-dam'].etabs, ca = cat(e.toHop);
        if (!String(e.group).trim() || ca.length !== 1) { window.alert('Nhập group dầm và đúng MỘT tổ hợp cực hạn.'); return; }
        HAM.cauNoi.etabs(a, { muc: 'dam', nguon: 'group', group: e.group.trim(), toHop: ca, chayPhanTich: !!e.chayPT }, function (kq) { HAM.bai['ttgh1-dam'].nhan(a, kq, 'ETABS'); });
      },
      't1-mo-file': function (el, a) { HAM.cauNoi.moFile(a, function (kq) { HAM.bai['ttgh1-dam'].nhan(a, kq, 'file cầu nối'); }); }
    },
    nhan: function (a, kq, nguon) {
      var s = a.state.bai['ttgh1-dam'], e = s.etabs, ca = cat(e.toHop), ds = C().nhapMoHinh.dsDam(kq);
      if (!ds.length) { window.alert('Không có dầm nào trong kết quả.'); return; }
      var r = C().nhapMoHinh.damTuEtabs(kq, String(e.dam || '').trim() || ds[0].ten, { tt: ca, ht: [], dauM3: e.dauM3 ? -1 : 1 });
      if (r.loi.length) { window.alert(r.loi.join('\n')); return; }
      r.tietDien.forEach(function (t, i) { s.tiet[i].Mu = Math.round(t.Mtt * 100) / 100; s.tiet[i].Vu = Math.round(t.Vtt * 100) / 100; });
      a.capNhat(true); a.datTrangThai('Đã lấy tổ hợp ' + ca[0] + ' của dầm ' + (r.dam.label || r.dam.ten) + ' (' + nguon + ')');
      if (r.canhBao) window.alert(r.canhBao.replace('Mô men tĩnh tải', 'Mô men tổ hợp'));
    },
    chuongWord: function (st, kq, o) { return HAM.xuat.wordTtgh1(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq, opt) { return HAM.xuat.sheetTtgh1(wb, st, kq, opt); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
