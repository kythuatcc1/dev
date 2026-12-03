// Sơ đồ mặt cắt hố đào (SVG) cho màn hình và thuyết minh Word (đổi SVG → PNG).
//   OD.hinh.matCat(mc, opt)      → chuỗi SVG  (opt = { rong, cao })
//   OD.hinh.svgSangPng(svg,w,h)  → Promise<{ data: Uint8Array, w, h } | null>  (chỉ chạy trong trình duyệt)
(function (OD) {
  'use strict';
  OD.hinh = OD.hinh || {};
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ok = function (v) { return typeof v === 'number' && isFinite(v); };
  var f1 = function (v) { return (Math.round(v * 100) / 100).toString().replace('.', ','); };
  var MAU_LOP = ['#e8dcc4', '#cfe3ee', '#d8e8c2', '#b7d3df', '#f2e6b0', '#e3cfd8'];

  function matCat(mc, opt) {
    opt = opt || {};
    var W = opt.rong || 560, H = opt.cao || 420, h = mc.hinhHoc, bn = mc.bungNen || {};
    var zs = [0, h.chanTuong, h.daiHo, h.mnnNgoai, h.mnnTrong, h.bienKhongTham];
    if (mc.bat && mc.bat.bungNen) zs.push(bn.dayLop);
    zs = zs.filter(ok);
    if (!ok(h.chanTuong) || !ok(h.daiHo)) return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="60"><text x="10" y="34" font-size="14">(chưa đủ số liệu để vẽ sơ đồ)</text></svg>';
    var zTop = Math.max.apply(null, zs), zBot = Math.min.apply(null, zs);
    var kd = zTop - zBot || 1; zTop += kd * 0.04; zBot -= kd * 0.04;
    var xT = 70, xP = W - 150, tren = 14, duoi = H - 14, xTuong = xT + (xP - xT) * 0.42, tt = 6;
    var Z = function (v) { return tren + (zTop - v) / (zTop - zBot) * (duoi - tren); };
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" font-family="Segoe UI, Arial, sans-serif" font-size="12">' +
      '<rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    var zg = Math.min(0, zTop);
    // đất: ngoài tường (từ mặt đất) và trong hố (từ đáy hố)
    s += '<rect x="' + xT + '" y="' + Z(0) + '" width="' + (xTuong - xT) + '" height="' + (Z(zBot) - Z(0)) + '" fill="#f1ebdd"/>';
    var zCa = h.daiHo;
    if (mc.bat && mc.bat.bungNen && (bn.lop || []).length && ok(bn.dayLop)) {
      var top = h.daiHo;
      bn.lop.forEach(function (l, i) {
        var day = Math.max(l.cotDay, bn.dayLop);
        if (top - day > 1e-9) {
          s += '<rect x="' + xTuong + '" y="' + Z(top) + '" width="' + (xP - xTuong) + '" height="' + (Z(day) - Z(top)) + '" fill="' + MAU_LOP[i % MAU_LOP.length] + '" stroke="#fff"/>' +
            '<text x="' + (xTuong + 8) + '" y="' + ((Z(top) + Z(day)) / 2 + 4) + '" fill="#333">' + esc(l.ten || 'Lớp ' + (i + 1)) + (ok(l.gamma) ? ' (γ = ' + f1(l.gamma) + ')' : '') + '</text>';
          top = day;
        }
      });
      s += '<rect x="' + xTuong + '" y="' + Z(top) + '" width="' + (xP - xTuong) + '" height="' + Math.max(0, Z(zBot) - Z(top)) + '" fill="#f7f3df"/>';
    } else {
      s += '<rect x="' + xTuong + '" y="' + Z(zCa) + '" width="' + (xP - xTuong) + '" height="' + (Z(zBot) - Z(zCa)) + '" fill="#e8dcc4"/>' +
        '<text x="' + (xTuong + 8) + '" y="' + (Z(zCa) + 16) + '" fill="#333">' + esc(mc.dat && mc.dat.ten || 'Đất đáy hố') + '</text>';
    }
    // mặt đất ngoài tường, đáy hố
    s += '<line x1="' + xT + '" y1="' + Z(0) + '" x2="' + xTuong + '" y2="' + Z(0) + '" stroke="#5a4a2a" stroke-width="2"/>' +
      '<line x1="' + xTuong + '" y1="' + Z(zCa) + '" x2="' + xP + '" y2="' + Z(zCa) + '" stroke="#5a4a2a" stroke-width="2"/>';
    // tường
    s += '<rect x="' + (xTuong - tt / 2) + '" y="' + Z(0) + '" width="' + tt + '" height="' + (Z(h.chanTuong) - Z(0)) + '" fill="#222"/>';
    // biên không thấm
    if (ok(h.bienKhongTham)) s += '<line x1="' + xT + '" y1="' + Z(h.bienKhongTham) + '" x2="' + xP + '" y2="' + Z(h.bienKhongTham) + '" stroke="#555" stroke-width="3"/>' +
      '<text x="' + (xP - 6) + '" y="' + (Z(h.bienKhongTham) - 5) + '" text-anchor="end" fill="#444">Biên không thấm</text>';
    if (mc.bat && mc.bat.bungNen && ok(bn.dayLop)) s += '<line x1="' + xTuong + '" y1="' + Z(bn.dayLop) + '" x2="' + xP + '" y2="' + Z(bn.dayLop) + '" stroke="#8a3b3b" stroke-width="2" stroke-dasharray="6 3"/>' +
      '<text x="' + (xP - 6) + '" y="' + (Z(bn.dayLop) - 5) + '" text-anchor="end" fill="#8a3b3b">Đáy lớp cách nước</text>';
    // mực nước
    var nuoc = function (x1, x2, z, nhan, anhPhai) {
      return '<line x1="' + x1 + '" y1="' + Z(z) + '" x2="' + x2 + '" y2="' + Z(z) + '" stroke="#1f6fb5" stroke-width="2" stroke-dasharray="7 4"/>' +
        '<text x="' + (x2 - 6) + '" y="' + (anhPhai ? Z(z) + 15 : Z(z) - 4) + '" text-anchor="end"' + ' fill="#1f6fb5" font-weight="600">' + nhan + '</text>';
    };
    if (ok(h.mnnNgoai)) s += nuoc(xT, xTuong - 4, h.mnnNgoai, 'MNN');
    if (ok(h.mnnTrong)) s += nuoc(xTuong + 4, xP, h.mnnTrong, 'MNN trong hố', true);
    // nhãn cao độ bên phải
    var rows = [['Đáy hố đào', h.daiHo, '#5a4a2a'], ['Chân tường', h.chanTuong, '#222'], ['MNN ngoài', h.mnnNgoai, '#1f6fb5'], ['MNN trong', h.mnnTrong, '#1f6fb5'], ['Biên không thấm', h.bienKhongTham, '#555']];
    if (mc.bat && mc.bat.bungNen) rows.push(['Đáy lớp cách nước', bn.dayLop, '#8a3b3b']);
    var dd = rows.filter(function (r) { return ok(r[1]); }).sort(function (a, b) { return b[1] - a[1]; }), yPre = -99;
    dd.forEach(function (r) {
      var y = Math.max(Z(r[1]) + 4, yPre + 14); yPre = y;
      s += '<line x1="' + xP + '" y1="' + Z(r[1]) + '" x2="' + (xP + 8) + '" y2="' + Z(r[1]) + '" stroke="' + r[2] + '"/>' +
        '<text x="' + (xP + 12) + '" y="' + y + '" fill="' + r[2] + '">' + r[0] + ' ' + f1(r[1]) + '</text>';
    });
    s += '<text x="' + (xT + 4) + '" y="' + (Z(0) - 4) + '" fill="#5a4a2a">Mặt đất ±0,00</text>';
    // chú thích Δh
    if (ok(h.mnnNgoai) && ok(h.mnnTrong) && h.mnnNgoai > h.mnnTrong) {
      var xd = xTuong - 28;
      s += '<line x1="' + xd + '" y1="' + Z(h.mnnNgoai) + '" x2="' + xd + '" y2="' + Z(h.mnnTrong) + '" stroke="#1f6fb5"/>' +
        '<text x="' + (xd - 5) + '" y="' + ((Z(h.mnnNgoai) + Z(h.mnnTrong)) / 2) + '" text-anchor="end" fill="#1f6fb5">Δh = ' + f1(h.mnnNgoai - h.mnnTrong) + ' m</text>';
    }
    return s + '</svg>';
  }

  function svgSangPng(svg, w, h) {
    return new Promise(function (xong) {
      var img = new Image();
      img.onload = function () {
        try {
          var tiLe = 2, cv = document.createElement('canvas');
          cv.width = w * tiLe; cv.height = h * tiLe;
          var ctx = cv.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          cv.toBlob(function (b) { if (!b) return xong(null); b.arrayBuffer().then(function (ab) { xong({ data: new Uint8Array(ab), w: w, h: h }); }, function () { xong(null); }); }, 'image/png');
        } catch (e) { xong(null); }
      };
      img.onerror = function () { xong(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  OD.hinh.matCat = matCat; OD.hinh.svgSangPng = svgSangPng;
})(globalThis.OD = globalThis.OD || {});
