// Móng cẩu tháp – cảnh 3D (số liệu thuần, vẽ bằng nen-tang/js/hinh-3d.js): đài (lăng trụ theo hình đài thật – chữ nhật hoặc vát 3 cọc),
// cọc tô màu theo phản lực lớn nhất / sức chịu tải (nén P_max/Q_a, kéo P_min/Q_a'), 4 chân cẩu và đoạn thân cẩu đầu tiên.
//   MCT.canh3d(state, tatCa) → canh | null
// Hệ trục như mục B: gốc tại tâm chân cẩu, x phải, y lên; z = cao độ (đáy đài = sct.dayDai, mũi cọc = đáy đài − L).
(function (MCT) {
  'use strict';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var so = function (v, k) { return num(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(k == null ? 2 : k).replace('.', ',') : '–'; };

  function canh3d(s, tc) {
    if (!s || !tc) return null;
    var HD = MCT.calc && MCT.calc.hinhDai ? MCT.calc.hinhDai({ dai: s.dai, toaDo: s.coc.toaDo, D: s.sct.D }) : null;
    var B = tc.B || {}, A = tc.A || {};
    var D = Number(s.sct.D) || 0.8, L = Number(s.sct.L) || 20, H = Number(s.dai.H) || 1.5;
    var zDay = num(Number(s.sct.dayDai)) ? Number(s.sct.dayDai) : -H, zTren = zDay + H;
    var khoi = [], thieu = [];
    // đài
    var day = HD && HD.hopLe && HD.dinh ? HD.dinh : null;
    if (!day) { var X = Number(s.dai.X) || 4, Y = Number(s.dai.Y) || 4; day = [[-X / 2, -Y / 2], [X / 2, -Y / 2], [X / 2, Y / 2], [-X / 2, Y / 2]]; thieu.push('kích thước đài hợp lệ'); }
    khoi.push({ id: 'dai', loai: 'lang', lop: 'dai', day: day, z0: zDay, z1: zTren, mau: '#b9c0c4', trongSuot: 0.55,
      ten: 'Đài cọc ' + (HD && HD.kieu === 'vat' ? 'vát góc' : 'chữ nhật') + (HD && num(HD.X) ? ' ' + so(HD.X) + ' × ' + so(HD.Y) + ' m' : ''),
      info: ['Chiều cao H = ' + so(H) + ' m; đáy đài ' + so(zDay) + ', mặt đài ' + so(zTren), 'Bê tông ' + (s.dai.beTong || '') + ', thép ' + (s.dai.cotThep || ''),
        tc.C && tc.C.hopLe !== false ? 'Xuyên thủng, cốt thép: xem mục C, D' : ''],
      mo: { trang: 'xuyen', nhan: 'Mở mục C – xuyên thủng' } });
    // cọc
    var dsCoc = (B.coc && B.coc.length ? B.coc : (s.coc.toaDo || []).map(function (c, i) { return { stt: i + 1, x: Number(c.x), y: Number(c.y) }; }));
    var Qa = B.Qa, QaK = B.QaKeo;
    dsCoc.forEach(function (c) {
      if (!num(c.x) || !num(c.y)) return;
      var uN = num(c.Pimax) && Qa > 0 ? c.Pimax / Qa : null;
      var uK = num(c.Pimin) && c.Pimin < 0 && num(QaK) && QaK < 0 ? c.Pimin / QaK : (num(c.Pimin) && c.Pimin >= 0 ? 0 : null);
      var u = [uN, uK].filter(num); u = u.length ? Math.max.apply(null, u) : undefined;
      khoi.push({ id: 'coc-' + c.stt, loai: 'tru', lop: 'coc', a: [c.x, c.y, zDay - L], b: [c.x, c.y, zDay + 0.1], D: D, giaTri: u,
        ten: 'Cọc ' + c.stt + ' (x = ' + so(c.x) + ', y = ' + so(c.y) + ' m)',
        info: ['D = ' + so(D) + ' m, dài ' + so(L, 1) + ' m, mũi ' + so(zDay - L),
          'P_max = ' + so(c.Pimax, 1) + ' kN; Q_a = ' + so(Qa, 1) + ' kN → ' + so(uN, 3),
          'P_min = ' + so(c.Pimin, 1) + ' kN; Q_a′ = ' + so(QaK, 1) + ' kN' + (num(uK) && uK > 0 ? ' → ' + so(uK, 3) : ' (không kéo)')],
        mo: { trang: 'coc', nhan: 'Mở mục B – tải trọng lên cọc' } });
      khoi.push({ loai: 'chu', lop: 'nhan', vt: [c.x, c.y, zDay - L - 0.8], text: 'C' + c.stt, co: 0.6 });
    });
    // chân cẩu + đoạn thân cẩu đầu (vẽ tối đa 6 m)
    var Ht = Number(A.Ht) || 0, hThan = Math.min(6, Number(s.cau.chieuCao) || 6);
    if (Ht > 0) {
      var tietChan = { kieu: 'H', H: 0.2, B: 0.2, tw: 0.012, tf: 0.016 };
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (d, i) {
        khoi.push({ id: 'chan-' + i, loai: 'thanh', lop: 'cau', a: [d[0] * Ht / 2, d[1] * Ht / 2, zTren - 0.6], b: [d[0] * Ht / 2, d[1] * Ht / 2, zTren + hThan],
          tiet: tietChan, mau: '#3b5b7a', ten: 'Chân cẩu ' + (i + 1), info: ['Thân cẩu ' + (s.cau.ten || '') + ', bề rộng H_t = ' + so(Ht) + ' m', 'Bulong neo: xem mục E'],
          mo: { trang: 'bulong', nhan: 'Mở mục E – bulong neo' } });
      });
      for (var z = zTren + 1.5; z < zTren + hThan; z += 1.5) {
        [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]].forEach(function (c2) {
          khoi.push({ loai: 'thanh', lop: 'cau', a: [c2[0][0] * Ht / 2, c2[0][1] * Ht / 2, z - 1.5], b: [c2[1][0] * Ht / 2, c2[1][1] * Ht / 2, z], tiet: { kieu: 'tron', D: 0.06 }, mau: '#3b5b7a', chon: false });
          khoi.push({ loai: 'thanh', lop: 'cau', a: [c2[0][0] * Ht / 2, c2[0][1] * Ht / 2, z], b: [c2[1][0] * Ht / 2, c2[1][1] * Ht / 2, z], tiet: { kieu: 'tron', D: 0.06 }, mau: '#3b5b7a', chon: false });
        });
      }
      khoi.push({ loai: 'chu', lop: 'nhan', vt: [0, 0, zTren + hThan + 0.8], text: (s.cau.ten || 'Cẩu tháp') + ' – H = ' + so(Number(s.cau.chieuCao), 1) + ' m (vẽ ' + so(hThan, 1) + ' m đầu)', co: 0.55 });
    } else thieu.push('bề rộng thân cẩu H_t');
    // nhãn cao độ
    var xn = Math.min.apply(null, day.map(function (p) { return p[0]; })) - 1.2;
    [[zTren, 'Mặt đài ' + so(zTren)], [zDay, 'Đáy đài ' + so(zDay)], [zDay - L, 'Mũi cọc ' + so(zDay - L)]].forEach(function (n) {
      khoi.push({ loai: 'chu', lop: 'nhan', vt: [xn, 0, n[0]], text: n[1], co: 0.55 });
    });
    return {
      tieuDe: 'Móng cẩu tháp – ' + dsCoc.length + ' cọc', khoa: 'mct|' + JSON.stringify(day) + '|' + dsCoc.map(function (c) { return c.x + ',' + c.y; }).join(';') + '|' + D + '|' + L + '|' + H + '|' + zDay + '|' + Ht,
      thang: { ten: 'Phản lực cọc / sức chịu tải (≤ 1 đạt)', max: 1.2 },
      lop: [{ id: 'dai', ten: 'Đài' }, { id: 'coc', ten: 'Cọc' }, { id: 'cau', ten: 'Chân cẩu' }, { id: 'nhan', ten: 'Nhãn' }],
      khoi: khoi, thieu: thieu,
      // nhìn ban đầu: đài + 6 m cọc trên cùng + đoạn thân cẩu (cọc dài làm đài quá nhỏ); "Vừa khung" xem cả chiều dài cọc
      vungNhin: (function () {
        var xs = day.map(function (p) { return p[0]; }), ys = day.map(function (p) { return p[1]; }), m = 0.8;
        return { min: [Math.min.apply(null, xs) - m, Math.min.apply(null, ys) - m, zDay - Math.min(L, 6)], max: [Math.max.apply(null, xs) + m, Math.max.apply(null, ys) + m, zTren + (Ht > 0 ? hThan : 1)] };
      })()
    };
  }

  MCT.canh3d = canh3d;
})(globalThis.MCT = globalThis.MCT || {});
