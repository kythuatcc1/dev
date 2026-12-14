// Kingpost – cảnh 3D (số liệu thuần, vẽ bằng nen-tang/js/hinh-3d.js): các cây kingpost lấy từ ETABS (lệnh "kingpost-doc"),
// mỗi đoạn (label × story) tô màu theo tỷ số kiểm tra lớn nhất qua mọi giai đoạn; mặt phẳng mờ tại cốt các Story.
//   KP.canh3d(state, kq) → canh | null (chưa lấy ETABS)
// Kết quả cầu nối cũ không có toạ độ x, y → xếp các cây theo lưới minh hoạ (ghi rõ dưới hình).
(function (KP) {
  'use strict';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var so = function (v, k) { return num(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(k == null ? 2 : k).replace('.', ',') : '–'; };
  var TEN_KT = { ktBen: 'Bền', ktOd: 'Ổn định', ktCat: 'Cắt', ktDoManh: 'Độ mảnh' };

  function canh3d(state, kq) {
    var e = state && state.etabs && state.etabs.ketQua;
    var cot = (e && e.cot) || [];
    if (!cot.length) return null;
    var td = e.tietDien || {}, r = kq && kq.r, th = (r && r.tongHop) || [];
    var coToaDo = cot.every(function (c) { return num(c.x) && num(c.y); });
    // vị trí theo label
    var nhan = [], vt = {};
    cot.forEach(function (c) { if (nhan.indexOf(c.label) < 0) nhan.push(c.label); });
    var nCot = Math.max(1, Math.ceil(Math.sqrt(nhan.length)));
    nhan.forEach(function (l, i) {
      var c0 = cot.filter(function (c) { return c.label === l && num(c.x); })[0];
      vt[l] = coToaDo && c0 ? [c0.x, c0.y] : [(i % nCot) * 6, -Math.floor(i / nCot) * 6];
    });
    // tỷ số theo (label, story) và theo label
    var hs = {}, dsGd = {};
    th.forEach(function (t) {
      var k = t.label + '|' + t.story;
      if (num(t.ktMax)) hs[k] = Math.max(hs[k] || 0, t.ktMax);
      (dsGd[k] = dsGd[k] || []).push(t);
    });
    var khoi = [], zMin = Infinity, zMax = -Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    cot.forEach(function (c, i) {
      var p = vt[c.label], zI = Math.min(c.zI, c.zJ), zJ = Math.max(c.zI, c.zJ);
      if (!num(zI) || !num(zJ)) return;
      zMin = Math.min(zMin, zI); zMax = Math.max(zMax, zJ);
      x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
      var s = td[c.tietDien] || {}, laI = (s.loai === 'I' || s.loai === '1') && s.T3 > 0;
      var k = c.label + '|' + c.story, gd = (dsGd[k] || []).slice().sort(function (a, b) { return a.giaiDoan - b.giaiDoan; });
      khoi.push({ id: 'kp:' + k, loai: 'thanh', lop: 'kp', a: [p[0], p[1], zI], b: [p[0], p[1], zJ], goc: c.goc || 0,
        tiet: laI ? { kieu: 'H', H: s.T3, B: s.T2, tw: s.Tw, tf: s.Tf } : { kieu: 'H', H: 0.35, B: 0.35, tw: 0.016, tf: 0.03 },
        giaTri: num(hs[k]) ? hs[k] : undefined, ten: 'Kingpost ' + c.label + ' – Story ' + c.story + ' (' + c.tietDien + ')',
        info: ['Cao độ ' + so(zI) + ' → ' + so(zJ) + ' m' + (laI ? '' : '; tiết diện không phải I – vẽ minh hoạ')].concat(gd.slice(0, 6).map(function (t) {
          var x = ['ktBen', 'ktOd', 'ktCat', 'ktDoManh'].filter(function (q) { return num(t[q]); }).sort(function (a, b) { return t[b] - t[a]; })[0];
          return (t.dat ? '✓ ' : '✗ ') + 'GĐ' + t.giaiDoan + ': tỷ số ' + so(t.ktMax, 3) + (x ? ' (' + TEN_KT[x] + ')' : '');
        })).concat(gd.length ? [] : ['Chưa có kết quả kiểm tra cho đoạn này']),
        mo: { trang: 'ket-qua', nhan: 'Xem bảng kết quả' } });
    });
    if (!khoi.length) return null;
    // mặt phẳng Story
    var le = 3, co = Math.max(0.5, Math.max(x1 - x0, y1 - y0, zMax - zMin) / 25);
    var tang = (e.tang || []).map(function (t) { return { ten: t.ten, z: t.cote }; });
    if (num(e.cotDay)) tang.push({ ten: 'Base', z: e.cotDay });
    tang.forEach(function (t) {
      if (!num(t.z)) return;
      khoi.push({ loai: 'tam', lop: 'san', diem: [[x0 - le, y0 - le, t.z], [x1 + le, y0 - le, t.z], [x1 + le, y1 + le, t.z], [x0 - le, y1 + le, t.z]],
        mau: t.ten === 'Base' ? '#b59f6b' : '#b9c2bd', trongSuot: 0.28, vien: true, chon: false });
      khoi.push({ loai: 'chu', lop: 'nhan', vt: [x0 - le, y0 - le, t.z], text: t.ten + ' ' + so(t.z), co: co });
    });
    nhan.forEach(function (l) { khoi.push({ loai: 'chu', lop: 'nhan', vt: [vt[l][0], vt[l][1], zMax + co * 1.2], text: l, co: co }); });
    return {
      tieuDe: coToaDo ? 'Kingpost – mô hình ETABS' : 'Kingpost – SƠ ĐỒ MINH HOẠ (thiếu toạ độ ETABS)', khoa: 'kp|' + cot.length + '|' + coToaDo + '|' + tang.length,
      thang: { ten: 'Tỷ số kiểm tra lớn nhất (< 1 đạt)', max: 1.2 },
      lop: [{ id: 'kp', ten: 'Kingpost' }, { id: 'san', ten: 'Cốt Story' }, { id: 'nhan', ten: 'Nhãn' }],
      khoi: khoi,
      ghiChu: coToaDo ? '' : 'Kết quả ETABS này không có toạ độ cây (cầu nối bản cũ): các cây xếp theo lưới minh hoạ 6 m. Lấy lại từ ETABS để có vị trí thật.'
    };
  }

  KP.canh3d = canh3d;
})(globalThis.KP = globalThis.KP || {});
