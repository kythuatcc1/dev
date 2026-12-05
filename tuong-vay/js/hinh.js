// Biểu đồ SVG của module Tường vây (nội lực – khả năng chịu lực theo cao độ). Dùng cho màn hình và thuyết minh Word (đổi SVG → PNG).
//   TV.hinh.bieuDo(cfg)  cfg = { tieuDe, nhanX, rong, cao, duong: [{ ten, mau, net: 'dut', diem: [[x, z]], bac: true }], gioiHanX: [min, max]? }
//   → chuỗi SVG (cao độ z giảm dần xuống dưới, trục X là giá trị)
//   TV.hinh.svgSangPng(svg, w, h) → Promise<Uint8Array>
(function (TV) {
  'use strict';
  TV.hinh = TV.hinh || {};
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function dep(min, max, n) {   // các vạch "đẹp"
    var kb = (max - min) / Math.max(1, n), mu = Math.pow(10, Math.floor(Math.log10(kb || 1))), b = kb / mu;
    var b2 = b <= 1 ? 1 : b <= 2 ? 2 : b <= 5 ? 5 : 10, buoc = b2 * mu, r = [];
    for (var v = Math.ceil(min / buoc) * buoc; v <= max + 1e-9; v += buoc) r.push(Math.abs(v) < 1e-9 ? 0 : Math.round(v / buoc) * buoc);
    return r;
  }
  function so(v) { return Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 1000) / 1000); }

  function hopLe(p) { return typeof p[0] === 'number' && typeof p[1] === 'number' && isFinite(p[0]) && isFinite(p[1]); }

  function bieuDo(cfg) {
    var W = cfg.rong || 560, H = cfg.cao || 640, le = { t: 46, p: 16, d: 54, tr: 58 };
    var xs = [], zs = [];
    cfg.duong.forEach(function (d) { d.diem.forEach(function (p) { if (hopLe(p)) { xs.push(p[0]); zs.push(p[1]); } }); });
    if (!xs.length) return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="60"><text x="10" y="30" font-size="14">(chưa có số liệu)</text></svg>';
    var x0 = Math.min.apply(null, xs.concat([0])), x1 = Math.max.apply(null, xs.concat([0]));
    if (cfg.gioiHanX) { x0 = Math.min(x0, cfg.gioiHanX[0]); x1 = Math.max(x1, cfg.gioiHanX[1]); }
    if (x1 - x0 < 1e-9) { x1 = x0 + 1; }
    var pad = (x1 - x0) * 0.05; x0 -= pad; x1 += pad;
    var z1 = Math.max.apply(null, zs), z0 = Math.min.apply(null, zs);
    var pw = W - le.tr - le.p, ph = H - le.t - le.d;
    var X = function (v) { return le.tr + (v - x0) / (x1 - x0) * pw; }, Z = function (v) { return le.t + (z1 - v) / (z1 - z0 || 1) * ph; };
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" font-family="Segoe UI, Arial, sans-serif">' +
      '<rect width="' + W + '" height="' + H + '" fill="#fff"/><text x="' + W / 2 + '" y="22" text-anchor="middle" font-size="15" font-weight="600" fill="#106B3C">' + esc(cfg.tieuDe) + '</text>';
    dep(x0, x1, 6).forEach(function (v) {
      s += '<line x1="' + X(v) + '" y1="' + le.t + '" x2="' + X(v) + '" y2="' + (le.t + ph) + '" stroke="' + (v === 0 ? '#555' : '#e2e6e3') + '"/>' +
        '<text x="' + X(v) + '" y="' + (le.t + ph + 16) + '" text-anchor="middle" font-size="11" fill="#444">' + so(v) + '</text>';
    });
    dep(z0, z1, 8).forEach(function (v) {
      s += '<line x1="' + le.tr + '" y1="' + Z(v) + '" x2="' + (le.tr + pw) + '" y2="' + Z(v) + '" stroke="#eef0ee"/>' +
        '<text x="' + (le.tr - 6) + '" y="' + (Z(v) + 4) + '" text-anchor="end" font-size="11" fill="#444">' + so(v) + '</text>';
    });
    s += '<rect x="' + le.tr + '" y="' + le.t + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="#777"/>' +
      '<text x="' + (le.tr + pw / 2) + '" y="' + (le.t + ph + 34) + '" text-anchor="middle" font-size="12" fill="#222">' + esc(cfg.nhanX || '') + '</text>' +
      '<text transform="translate(14 ' + (le.t + ph / 2) + ') rotate(-90)" text-anchor="middle" font-size="12" fill="#222">Cao độ (m)</text>';
    cfg.duong.forEach(function (d) {
      var pts = d.diem.filter(hopLe).map(function (p) { return X(p[0]).toFixed(1) + ',' + Z(p[1]).toFixed(1); }).join(' ');
      if (pts) s += '<polyline points="' + pts + '" fill="none" stroke="' + (d.mau || '#106B3C') + '" stroke-width="' + (d.day || 1.8) + '"' + (d.net === 'dut' ? ' stroke-dasharray="6 4"' : '') + '/>';
    });
    var lx = le.tr + 6, ly = le.t + 12;
    cfg.duong.forEach(function (d, i) {
      s += '<line x1="' + lx + '" y1="' + (ly + i * 15 - 4) + '" x2="' + (lx + 22) + '" y2="' + (ly + i * 15 - 4) + '" stroke="' + (d.mau || '#106B3C') + '" stroke-width="2"' + (d.net === 'dut' ? ' stroke-dasharray="6 4"' : '') + '/>' +
        '<text x="' + (lx + 28) + '" y="' + (ly + i * 15) + '" font-size="11" fill="#222">' + esc(d.ten) + '</text>';
    });
    return s + '</svg>';
  }

  // Khả năng chịu lực theo vùng thép: đường bậc thang từ cao độ đỉnh vùng tới đỉnh vùng kế (vùng cuối tới đáy tường)
  function bacThang(vung, giaTri, cotDay) {
    var d = [];
    vung.forEach(function (v, i) {
      var val = giaTri(v); if (typeof val !== 'number' || !isFinite(val)) return;
      var z2 = i + 1 < vung.length ? vung[i + 1].z : cotDay;
      d.push([val, v.z], [val, z2]);
    });
    return d;
  }

  function svgSangPng(svg, w, h) {
    return new Promise(function (ok, loi) {
      var img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = function () {
        var cv = document.createElement('canvas'), k = 2; cv.width = w * k; cv.height = h * k;
        var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b.arrayBuffer().then(function (a) { ok(new Uint8Array(a)); }, loi); }, 'image/png');
      };
      img.onerror = function () { URL.revokeObjectURL(url); loi(new Error('Không vẽ được biểu đồ.')); };
      img.src = url;
    });
  }

  // Bộ biểu đồ chuẩn từ kết quả tinhTatCa: mô men, lực cắt, lực dọc, bề rộng vết nứt
  function boBieuDo(kq, cotDay, gh, ghDai) {
    var d = kq.dong;
    var cap = function (f) { return d.map(function (o) { return [f(o), o.z]; }); };
    var cd = cotDay === undefined ? Math.min.apply(null, d.map(function (o) { return o.z; })) : cotDay;
    return [
      { id: 'mo-men', tieuDe: 'Mô men uốn và khả năng chịu lực', nhanX: 'M (kN.m/m)  –  (+) kéo mặt ngoài, (−) kéo mặt trong', duong: [
        { ten: 'M thiết kế mặt ngoài', mau: '#c0392b', diem: cap(function (o) { return o.MuNgoai; }) },
        { ten: 'M thiết kế mặt trong', mau: '#2471a3', diem: cap(function (o) { return -o.MuTrong; }) },
        { ten: 'Khả năng mặt ngoài', mau: '#c0392b', net: 'dut', diem: bacThang(kq.vung.ngoai, function (v) { return v.M; }, cd) },
        { ten: 'Khả năng mặt trong', mau: '#2471a3', net: 'dut', diem: bacThang(kq.vung.trong, function (v) { return -v.M; }, cd) }] },
      { id: 'luc-cat', tieuDe: 'Lực cắt và khả năng chịu cắt', nhanX: 'Q (kN/m)', duong: [
        { ten: 'Q thiết kế (+)', mau: '#c0392b', diem: cap(function (o) { return o.Qu; }) },
        { ten: 'Q thiết kế (−)', mau: '#c0392b', diem: cap(function (o) { return -o.Qu; }) },
        { ten: 'Khả năng chịu cắt', mau: '#106B3C', net: 'dut', diem: cap(function (o) { return o.QR; }) },
        { ten: 'Khả năng chịu cắt (−)', mau: '#106B3C', net: 'dut', diem: cap(function (o) { return o.QR === null ? null : -o.QR; }) }] },
      { id: 'luc-doc', tieuDe: 'Lực dọc trong tường', nhanX: 'N (kN/m), nén âm', duong: [
        { ten: 'N nhỏ nhất', mau: '#2471a3', diem: cap(function (o) { return o.Nmin; }) },
        { ten: 'N lớn nhất', mau: '#c0392b', diem: cap(function (o) { return o.Nmax; }) }] },
      { id: 'vet-nut', tieuDe: 'Bề rộng vết nứt ngắn hạn', nhanX: 'acrc (mm)', gioiHanX: [0, gh], duong: [
        { ten: 'Mặt ngoài', mau: '#c0392b', diem: cap(function (o) { return o.nutNgoai ? o.nutNgoai.aNgan : 0; }) },
        { ten: 'Mặt trong', mau: '#2471a3', diem: cap(function (o) { return o.nutTrong ? o.nutTrong.aNgan : 0; }) },
        { ten: 'Giới hạn [acrc]', mau: '#555', net: 'dut', diem: [[gh, Math.max.apply(null, d.map(function (o) { return o.z; }))], [gh, Math.min.apply(null, d.map(function (o) { return o.z; }))]] }] }
    ].concat(typeof ghDai === 'number' && isFinite(ghDai) ? [
      { id: 'vet-nut-dai', tieuDe: 'Bề rộng vết nứt dài hạn', nhanX: 'acrc (mm)', gioiHanX: [0, ghDai], duong: [
        { ten: 'Mặt ngoài', mau: '#c0392b', diem: cap(function (o) { return o.nutNgoai ? o.nutNgoai.aDai : 0; }) },
        { ten: 'Mặt trong', mau: '#2471a3', diem: cap(function (o) { return o.nutTrong ? o.nutTrong.aDai : 0; }) },
        { ten: 'Giới hạn [acrc]', mau: '#555', net: 'dut', diem: [[ghDai, Math.max.apply(null, d.map(function (o) { return o.z; }))], [ghDai, Math.min.apply(null, d.map(function (o) { return o.z; }))]] }] }] : []);
  }

  TV.hinh.bieuDo = bieuDo; TV.hinh.bacThang = bacThang; TV.hinh.svgSangPng = svgSangPng; TV.hinh.boBieuDo = boBieuDo;
})(globalThis.TV = globalThis.TV || {});
