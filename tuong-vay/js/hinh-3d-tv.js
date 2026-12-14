// Tường vây – cảnh 3D (số liệu thuần, vẽ bằng nen-tang/js/hinh-3d.js): một đoạn tường dài minh hoạ, chia dải theo các nút PLAXIS;
// mặt ngoài / mặt trong tô màu theo tỷ số kiểm tra tại nút (mô men M/M_gh, bề rộng vết nứt a_crc/[a_crc] hoặc lớn nhất của hai);
// bên cạnh là biểu đồ bao mô men M_max, M_min dọc chiều sâu và nhãn vùng bố trí thép.
//   TV.canh3d(state, kq, cheDo) → canh | null (chưa có nội lực)     cheDo: 'max' | 'uon' | 'nut'
(function (TV) {
  'use strict';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var so = function (v, k) { return num(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(k == null ? 2 : k).replace('.', ',') : '–'; };

  // tỷ số nứt: lớn hơn của a_crc ngắn hạn / [a_crc,ngắn] và a_crc dài hạn / [a_crc,dài]; không nứt (M ≤ M_crc) → 0
  function tyNut(n, gh, ghDai) {
    if (!n) return null;
    if (n.khongNut) return 0;
    var r = [num(n.aNgan) && gh > 0 ? n.aNgan / gh : null, num(n.aDai) && ghDai > 0 ? n.aDai / ghDai : null].filter(num);
    return r.length ? Math.max.apply(null, r) : null;
  }

  function canh3d(state, kq, cheDo) {
    var d = (kq && kq.dong) || [];
    if (!d.length) return null;
    cheDo = cheDo || 'max';
    var tg = state.tuong || {}, h = (Number(tg.h) || 1000) / 1000, gh = Number(state.tinh && state.tinh.aNgan) || 0.3, ghDai = Number(state.tinh && state.tinh.aDai) || 0.2;
    var ds = d.slice().sort(function (a, b) { return b.z - a.z; });
    var zDinh = num(tg.cotDinh) ? tg.cotDinh : ds[0].z, zDay = num(tg.cotDay) ? tg.cotDay : ds[ds.length - 1].z;
    var DAI = Math.max(6, Math.round((zDinh - zDay) * 0.35));   // chiều dài đoạn tường vẽ minh hoạ (m)
    var khoi = [], x0 = -DAI / 2, x1 = DAI / 2, y0 = -h / 2, y1 = h / 2, e = 0.004;
    // thân tường
    khoi.push({ loai: 'hop', lop: 'tuong', tam: [0, 0, (zDinh + zDay) / 2], kt: [DAI, h, zDinh - zDay], mau: '#c9ced0', trongSuot: 0.35, chon: false });
    var tyMat = function (o, mat) {
      var u = mat === 'ngoai' ? o.tyUonNgoai : o.tyUonTrong, n = tyNut(mat === 'ngoai' ? o.nutNgoai : o.nutTrong, gh, ghDai);
      if (cheDo === 'uon') return u; if (cheDo === 'nut') return n;
      var c = [u, n, o.tyCat].filter(num); return c.length ? Math.max.apply(null, c) : null;
    };
    ds.forEach(function (o, i) {
      // dải từ giữa nút trên tới giữa nút dưới
      var zt = i === 0 ? zDinh : (ds[i - 1].z + o.z) / 2, zd = i === ds.length - 1 ? zDay : (o.z + ds[i + 1].z) / 2;
      if (!(zt - zd > 1e-4)) return;
      [['ngoai', y1 + e, 'Mặt ngoài (phía đất)'], ['trong', y0 - e, 'Mặt trong (phía hố đào)']].forEach(function (m) {
        var v = tyMat(o, m[0]), nut = m[0] === 'ngoai' ? o.nutNgoai : o.nutTrong;
        khoi.push({ id: 'nut-' + i + '-' + m[0], loai: 'tam', lop: m[0], diem: [[x0, m[1], zd], [x1, m[1], zd], [x1, m[1], zt], [x0, m[1], zt]], vien: false,
          giaTri: num(v) ? v : undefined, ten: m[2] + ' – nút z = ' + so(o.z) + ' m',
          info: ['M_max / M_min = ' + so(o.Mmax, 1) + ' / ' + so(o.Mmin, 1) + ' kNm/m; Q = ' + so(o.Qu, 1) + ' kN/m',
            'Mô men: M_u / M_gh = ' + so(m[0] === 'ngoai' ? o.tyUonNgoai : o.tyUonTrong, 3),
            nut ? (nut.khongNut ? 'Không nứt' : 'Nứt: a_crc ngắn hạn ' + so(nut.aNgan, 3) + ' / [' + so(gh, 2) + '] mm; dài hạn ' + so(nut.aDai, 3) + ' / [' + so(ghDai, 2) + '] mm') : 'Nứt: chưa tính',
            'Cắt: Q / Q_gh = ' + so(o.tyCat, 3)],
          mo: { trang: 'chi-tiet', nhan: 'Mở chi tiết mặt cắt' } });
      });
    });
    // biểu đồ bao mô men bên phải tường (mặt phẳng x = x1 + 0,6): trục y theo M (dương về phía đất)
    var mMax = Math.max.apply(null, ds.map(function (o) { return Math.max(Math.abs(o.Mmax || 0), Math.abs(o.Mmin || 0)); })) || 1;
    var tl = 2.5 / mMax, xb = x1 + 0.6;
    khoi.push({ loai: 'duong', lop: 'bieuDo', diem: [[xb, 0, zDinh], [xb, 0, zDay]], mau: '#5e6a63' });
    khoi.push({ loai: 'duong', lop: 'bieuDo', diem: ds.map(function (o) { return [xb, (o.Mmax || 0) * tl, o.z]; }), mau: '#c4300b' });
    khoi.push({ loai: 'duong', lop: 'bieuDo', diem: ds.map(function (o) { return [xb, (o.Mmin || 0) * tl, o.z]; }), mau: '#1f5fbf' });
    var co = Math.max(0.35, (zDinh - zDay) / 40);
    var iMax = ds.reduce(function (m, o, i) { return Math.abs(o.Mmax || 0) > Math.abs(ds[m].Mmax || 0) ? i : m; }, 0);
    var iMin = ds.reduce(function (m, o, i) { return Math.abs(o.Mmin || 0) > Math.abs(ds[m].Mmin || 0) ? i : m; }, 0);
    khoi.push({ loai: 'chu', lop: 'bieuDo', vt: [xb, (ds[iMax].Mmax || 0) * tl, ds[iMax].z], text: 'M_max ' + so(ds[iMax].Mmax, 0), co: co, mau: '#a82a0a' });
    khoi.push({ loai: 'chu', lop: 'bieuDo', vt: [xb, (ds[iMin].Mmin || 0) * tl, ds[iMin].z], text: 'M_min ' + so(ds[iMin].Mmin, 0), co: co, mau: '#1f5fbf' });
    // nhãn cao độ và vùng thép
    khoi.push({ loai: 'chu', lop: 'nhan', vt: [x0, y1 + 0.3, zDinh + co], text: 'Đỉnh ' + so(zDinh), co: co });
    khoi.push({ loai: 'chu', lop: 'nhan', vt: [x0, y1 + 0.3, zDay - co], text: 'Chân ' + so(zDay), co: co });
    [['ngoai', y1 + 0.35, 'Ngoài'], ['trong', y0 - 0.35, 'Trong']].forEach(function (m) {
      ((state.thep && state.thep[m[0]]) || []).forEach(function (t) {
        if (!num(t.z)) return;
        khoi.push({ loai: 'duong', lop: 'nhan', diem: [[x0 - 0.3, m[1] * 0.75, t.z], [x0, m[1] * 0.75, t.z]], mau: '#1f2623' });
        khoi.push({ loai: 'chu', lop: 'nhan', vt: [x0 - 0.4, m[1], t.z - co * 0.6], text: m[2] + ': ' + [t.l1, t.l2].filter(Boolean).join(' + '), co: co * 0.85 });
      });
    });
    var ten = { max: 'Tỷ số lớn nhất (uốn, nứt, cắt)', uon: 'Mô men M_u / M_gh', nut: 'Vết nứt a_crc / [a_crc]' }[cheDo];
    return {
      tieuDe: 'Tường vây – SƠ ĐỒ dải tính từ PLAXIS 2D – ' + (tg.ten || 'dải 1 m'), khoa: 'tv|' + ds.length + '|' + zDinh + '|' + zDay + '|' + h,
      thang: { ten: ten + ' (≤ 1 đạt)', max: 1.2 },
      lop: [{ id: 'tuong', ten: 'Thân tường' }, { id: 'ngoai', ten: 'Mặt ngoài' }, { id: 'trong', ten: 'Mặt trong' }, { id: 'bieuDo', ten: 'Biểu đồ M' }, { id: 'nhan', ten: 'Nhãn, vùng thép' }],
      khoi: khoi,
      ghiChu: 'Đoạn tường dài ' + DAI + ' m vẽ minh hoạ (tính theo dải 1 m); mỗi dải màu ứng với một nút PLAXIS. Biểu đồ: đỏ M_max, xanh M_min.'
    };
  }

  TV.canh3d = canh3d;
})(globalThis.TV = globalThis.TV || {});
