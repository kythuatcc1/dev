// Nhận số liệu vào module Tường vây (hàm thuần).
//   Plaxis (kN/m, kNm/m, nén âm):
//     baoPlaxis(kq, chon, tam)   kq = kết quả cầu nối plaxis-doc → bao các giai đoạn đã chọn theo từng nút
//     docBangPlaxis(chuoi)       bảng dán / file xuất từ Plaxis Output (cột như sheet "Plaxis" của Excel: X, Y, N, N_min, N_max, Q…, M…)
//   ETABS (kN, m):
//     docBangEtabs(chuoi, o)     bảng "Pier Forces" xuất từ ETABS (Story, Pier, Output Case, Location, P, V2, V3, T, M2, M3)
//     luaChonEtabs(kq, o)        kq = kết quả cầu nối tuong-vay-doc (cùng cấu trúc như bảng) → danh sách { z, Nmin, Nmax } (kN/m)
(function (TV) {
  'use strict';
  TV.calc = TV.calc || {};

  var tron = function (v, d) { var k = Math.pow(10, d === undefined ? 6 : d); return Math.round(v * k) / k; };

  // ----- Plaxis -----
  function baoPlaxis(kq, chon, tam) {
    if (!kq || !kq.tam || !kq.tam.length) throw new Error('Kết quả Plaxis không có tấm (Plate) nào.');
    var ti = tam === undefined ? 0 : tam, t = kq.tam[ti];
    if (!t) throw new Error('Không có tấm số ' + (ti + 1));
    var gd = (chon && chon.length ? chon : kq.giaiDoan.map(function (g) { return g.ma; }));
    var luc = kq.luc.filter(function (l) { return l.tam === ti && gd.indexOf(kq.giaiDoan[l.gd].ma) >= 0; });
    if (!luc.length) throw new Error('Các giai đoạn đã chọn không có kết quả cho tấm "' + t.ten + '".');
    var n = t.y.length, ra = [];
    for (var i = 0; i < n; i++) {
      var o = { z: tron(t.y[i], 4), x: tron(t.x[i], 4), Nmin: Infinity, Nmax: -Infinity, Qmin: Infinity, Qmax: -Infinity, Mmin: Infinity, Mmax: -Infinity };
      luc.forEach(function (l) {
        // có bao min / max do PLAXIS tính (Nx2Dmin…) thì dùng cùng giá trị từng giai đoạn
        var v = function (mang, k) { return mang && mang[k] !== undefined ? mang[k][i] : undefined; };
        var cuc = function (a, b, c) { return [a, b, c].filter(function (x) { return typeof x === 'number'; }); };
        o.Nmin = Math.min.apply(null, [o.Nmin].concat(cuc(l.N[i], v(l, 'Nmn'), undefined))); o.Nmax = Math.max.apply(null, [o.Nmax].concat(cuc(l.N[i], v(l, 'Nmx'), undefined)));
        o.Qmin = Math.min.apply(null, [o.Qmin].concat(cuc(l.Q[i], v(l, 'Qmn'), undefined))); o.Qmax = Math.max.apply(null, [o.Qmax].concat(cuc(l.Q[i], v(l, 'Qmx'), undefined)));
        o.Mmin = Math.min.apply(null, [o.Mmin].concat(cuc(l.M[i], v(l, 'Mmn'), undefined))); o.Mmax = Math.max.apply(null, [o.Mmax].concat(cuc(l.M[i], v(l, 'Mmx'), undefined)));
      });
      ra.push(o);
    }
    // nút trùng cao độ (đầu thanh) giữ nguyên; sắp từ trên xuống dưới (cao độ giảm dần), ổn định theo thứ tự nút
    return ra.map(function (o, i) { return { o: o, i: i }; }).sort(function (a, b) { return b.o.z - a.o.z || a.i - b.i; }).map(function (e) { return e.o; });
  }

  function tachDong(chuoi) {
    var s = String(chuoi || '').replace(/^﻿/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    var dauTab = s.some(function (l) { return l.indexOf('\t') >= 0; }), dauCham = !dauTab && s.some(function (l) { return l.indexOf(';') >= 0; });
    var dauPhay = !dauTab && !dauCham && s.some(function (l) { return /,\s*[A-Za-z\-\d]/.test(l); });
    return s.map(function (l) {
      var t = dauTab ? l.split('\t') : dauCham ? l.split(';') : dauPhay ? l.split(',') : l.trim().split(/\s{2,}|\s+/);
      return t.map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
    });
  }
  function so(x) {
    if (x === undefined || x === null || x === '') return NaN;
    var v = String(x).trim();
    if (/^[-+]?\d+,\d+$/.test(v)) v = v.replace(',', '.');
    return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(v) ? Number(v) : NaN;
  }
  function khoaCot(t) {
    var k = String(t).toLowerCase().replace(/\s+/g, ' ').replace(/\[.*?\]/g, '').trim();
    var m = {
      'y': 'z', 'x': 'x', 'n': 'N', 'n_min': 'Nmin', 'n_max': 'Nmax', 'nx': 'N', 'nx_min': 'Nmin', 'nx_max': 'Nmax', 'nx2d': 'N',
      'q': 'Q', 'q_min': 'Qmin', 'q_max': 'Qmax', 'm': 'M', 'm_min': 'Mmin', 'm_max': 'Mmax', 'node': 'node', 'structural element': 'ten'
    };
    return m[k] || null;
  }

  function docBangPlaxis(chuoi) {
    var dong = tachDong(chuoi);
    if (!dong.length) throw new Error('Không có dữ liệu.');
    var tieuDe = -1;
    for (var i = 0; i < Math.min(dong.length, 12); i++) {
      var khoa = dong[i].map(khoaCot);
      if (khoa.indexOf('z') >= 0 && khoa.indexOf('M') + khoa.indexOf('Mmax') > -2) { tieuDe = i; break; }
    }
    var cot = {};
    var batDau = 0;
    if (tieuDe >= 0) {
      dong[tieuDe].forEach(function (t, j) { var k = khoaCot(t); if (k && cot[k] === undefined) cot[k] = j; });
      batDau = tieuDe + 1;
    } else {   // không tiêu đề: tìm dòng số đầu tiên, suy cột theo số lượng
      var j0 = dong.findIndex(function (r) { return r.filter(function (x) { return !isNaN(so(x)); }).length >= 5; });
      if (j0 < 0) throw new Error('Không nhận ra bảng Plaxis: cần cột Y, N, Q, M (hoặc đủ N_min…M_max).');
      var r0 = dong[j0], so0 = r0.map(so);
      var dau = so0.findIndex(function (v) { return !isNaN(v); });
      var n = so0.length - dau;
      var ten11 = ['x', 'z', 'N', 'Nmin', 'Nmax', 'Q', 'Qmin', 'Qmax', 'M', 'Mmin', 'Mmax'];
      var ten5 = ['z', 'N', 'Q', 'M'];
      var ds = n >= 11 ? ten11 : n >= 5 && n < 11 ? ['x', 'z', 'N', 'Q', 'M'] : ten5;
      // Excel / Plaxis: 3 cột đầu là Structural element, Node, Local number → số cột số thường là 11 (Node và Local là số nguyên)
      if (n >= 13) { ds = ['nut', 'cuc'].concat(ten11); }
      ds.forEach(function (k, j) { cot[k] = dau + j; });
      batDau = j0;
    }
    if (cot.z === undefined) throw new Error('Thiếu cột cao độ Y.');
    var rows = [];
    for (var r = batDau; r < dong.length; r++) {
      var v = function (k) { return cot[k] === undefined ? NaN : so(dong[r][cot[k]]); };
      var z = v('z'); if (isNaN(z)) continue;
      var N = v('N'), Q = v('Q'), M = v('M');
      var lay = function (a, b, c) { return !isNaN(a) ? a : !isNaN(b) ? b : !isNaN(c) ? c : NaN; };
      var o = { z: z, x: isNaN(v('x')) ? 0 : v('x'),
        Nmin: lay(v('Nmin'), N, 0), Nmax: lay(v('Nmax'), N, 0), Qmin: lay(v('Qmin'), Q, 0), Qmax: lay(v('Qmax'), Q, 0), Mmin: lay(v('Mmin'), M, 0), Mmax: lay(v('Mmax'), M, 0) };
      rows.push(o);
    }
    if (!rows.length) throw new Error('Không đọc được dòng số liệu nào.');
    return rows;
  }

  // ----- ETABS -----
  // tang: [{ ten, cote }] (cote = cao độ đỉnh tầng); cotDay: cao độ chân tầng thấp nhất
  function caoDoDiem(story, vt, tang, cotDay) {
    var ds = tang.slice().sort(function (a, b) { return b.cote - a.cote; });
    var i = ds.findIndex(function (t) { return t.ten === story; });
    if (i < 0) return null;
    if (/^top|^t$/i.test(vt) || vt === 'Top') return ds[i].cote;
    return i + 1 < ds.length ? ds[i + 1].cote : (cotDay === undefined ? null : cotDay);
  }

  function gomN(diem, rong) {
    var map = {};
    diem.forEach(function (d) {
      var k = tron(d.z, 3);
      var e = map[k] || (map[k] = { z: k, Nmin: Infinity, Nmax: -Infinity });
      var n = d.P / (d.rong || rong || 1);
      e.Nmin = Math.min(e.Nmin, n); e.Nmax = Math.max(e.Nmax, n);
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.z - a.z; });
  }

  // o: { tang, cotDay, rong (m; hoặc { tênPier: m }), pier: [tên] (rỗng = tất cả), toHop: [tên] (rỗng = tất cả) }
  function luaChonEtabs(kq, o) {
    o = o || {};
    var tang = o.tang || kq.tang || [], cotDay = o.cotDay !== undefined ? o.cotDay : kq.cotDay;
    var pier = o.pier && o.pier.length ? o.pier : null, th = o.toHop && o.toHop.length ? o.toHop : null;
    var diem = [];
    (kq.luc || []).forEach(function (r) {   // r = [chỉ số pier, chỉ số tầng, chỉ số tổ hợp, 'Top'|'Bottom', P, V2, V3, T, M2, M3]
      var tenPier = kq.pier[r[0]], tenTH = kq.toHop[r[2]];
      if (pier && pier.indexOf(tenPier) < 0) return;
      if (th && th.indexOf(tenTH) < 0) return;
      var z = caoDoDiem(kq.tang[r[1]].ten, r[3], tang, cotDay);
      if (z === null) return;
      var rong = typeof o.rong === 'object' && o.rong !== null ? o.rong[tenPier] : o.rong;
      diem.push({ z: z, P: r[4], rong: rong });
    });
    if (!diem.length) throw new Error('Không có lực dọc nào ứng với pier / tổ hợp đã chọn.');
    return gomN(diem, typeof o.rong === 'number' ? o.rong : 1);
  }

  function docBangEtabs(chuoi, o) {
    o = o || {};
    var dong = tachDong(chuoi);
    var t = -1;
    for (var i = 0; i < Math.min(dong.length, 15); i++) {
      var ten = dong[i].map(function (x) { return x.toLowerCase().replace(/\s+/g, ' '); });
      if (ten.indexOf('story') >= 0 && ten.indexOf('p') >= 0 && (ten.indexOf('location') >= 0)) { t = i; break; }
    }
    if (t < 0) throw new Error('Không thấy hàng tiêu đề Story, Pier, Location, P… (xuất bảng Pier Forces từ ETABS: Display → Show Tables → Wall Results → Pier Forces).');
    var h = dong[t].map(function (x) { return x.toLowerCase().replace(/\s+/g, ' '); });
    var c = { story: h.indexOf('story'), pier: h.indexOf('pier'), ca: Math.max(h.indexOf('output case'), h.indexOf('load case/combo'), h.indexOf('load case')),
      vt: h.indexOf('location'), p: h.indexOf('p') };
    var tang = o.tang;
    if (!tang || !tang.length) throw new Error('Cần danh sách tầng (tên, cao độ) để đổi Story ra cao độ.');
    var pier = [], toHop = [], story = [], luc = [];
    var chiSo = function (ds, v) { var i = ds.indexOf(v); if (i < 0) { ds.push(v); i = ds.length - 1; } return i; };
    for (var r = t + 1; r < dong.length; r++) {
      var d = dong[r];
      var P = so(d[c.p]); if (isNaN(P)) continue;
      var vt = /^t/i.test(d[c.vt]) ? 'Top' : 'Bottom';
      luc.push([c.pier >= 0 ? chiSo(pier, d[c.pier]) : chiSo(pier, 'P1'), chiSo(story, d[c.story]), chiSo(toHop, c.ca >= 0 ? d[c.ca] : ''), vt, P, 0, 0, 0, 0, 0]);
    }
    if (!luc.length) throw new Error('Bảng không có dòng lực nào.');
    var kq = { tang: story.map(function (s) { return { ten: s }; }), pier: pier, toHop: toHop, luc: luc };
    return { kq: kq, N: luaChonEtabs(kq, Object.assign({}, o, { tang: tang })) };
  }

  TV.calc.baoPlaxis = baoPlaxis;
  TV.calc.docBangPlaxis = docBangPlaxis;
  TV.calc.luaChonEtabs = luaChonEtabs;
  TV.calc.docBangEtabs = docBangEtabs;
})(globalThis.TV = globalThis.TV || {});
