// Các phép kiểm tra bổ sung theo thuyết minh (TM) và báo cáo thẩm tra (BCTT) MD3-1:
//   coc        – cọc khoan nhồi đỡ kingpost: vật liệu (TCVN 10304:2025 7.1.5) + đất theo SPT (Phụ lục D)
//   uonBang    – bảng uốn dầm / dải sàn có thép gia cường: As cần, μ, Mu (TCVN 5574:2018 8.1.2.2)
//   doVong     – độ võng sàn từ ETABS ≤ L / [n]
//   chuyenVi   – chuyển vị tường theo giai đoạn, %H, phân loại Rankin (1988), ngưỡng quan trắc
//   lienKetSan2, noiKP – liên kết kingpost – sàn (bu lông + đinh làm việc như bu lông) và mối nối bu lông theo bảng BCTT 2-15 … 2-18
(function (HAM) {
  'use strict';
  HAM.calc = HAM.calc || {};
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var PI = Math.PI;

  // ---------- cọc khoan nhồi ----------
  // o: { d (mm), nThep, dThep (mm), Rb, Rs (MPa), gcb, gcb2, phi, dau (độ sâu đầu cọc, m), L (m), thiCong 'khoan'|'ep',
  //      lop: [{ ten, loai 'dinh'|'roi', day (độ sâu đáy lớp, m), N }], g0, gn, gk, Nd (kN) }
  function coc(o) {
    var loi = [];
    ['d', 'nThep', 'dThep', 'Rb', 'Rs', 'gcb', 'gcb2', 'phi', 'dau', 'L', 'g0', 'gn', 'gk', 'Nd'].forEach(function (k) { if (!num(o[k])) loi.push('thiếu ' + k); });
    if (!(o.lop || []).length) loi.push('thiếu lớp đất');
    if (loi.length) return { loi: loi };
    var khoan = o.thiCong !== 'ep', d = o.d / 1000, Ab = PI * d * d / 4, u = PI * d, As = o.nThep * PI * o.dThep * o.dThep / 4; // m², m, mm²
    var Qn = o.phi * (o.gcb * o.gcb2 * o.Rb * Ab * 1e6 + o.Rs * As) / 1000, Qk = o.Rs * As / 1000;
    var mui = o.dau + o.L, tren = 0, ds = [], Ruf = 0;
    o.lop.forEach(function (l) {
      var a = Math.max(tren, o.dau), b = Math.min(l.day, mui), li = Math.max(0, b - a), cu = 6.25 * l.N, f;
      if (l.loai === 'roi') f = khoan ? Math.min(2.5 * l.N, 125) : Math.min(2 * l.N, 100);
      else f = khoan ? Math.min(cu, 125) : Math.min(0.8 * cu, 100);
      var R = u * f * li; Ruf += R; ds.push({ ten: l.ten, loai: l.loai, tren: tren, day: l.day, N: l.N, cu: cu, f: f, li: li, R: R }); tren = l.day;
    });
    if (tren < mui - 1e-9) loi.push('các lớp đất chưa xuống tới mũi cọc (' + mui.toFixed(2) + ' m)');
    // N tại mũi: trung bình theo chiều dài trong khoảng 1d trên và 1d dưới mũi (cọc khoan); 4d trên, 1d dưới (cọc đóng/ép)
    var z1 = mui - (khoan ? 1 : 4) * d, z2 = mui + d, sN = 0, sL = 0, lopMui = null; tren = 0;
    o.lop.forEach(function (l) { var a = Math.max(tren, z1), b = Math.min(l.day, z2); if (b > a) { sN += l.N * (b - a); sL += b - a; } if (mui > tren - 1e-9 && mui <= l.day + 1e-9 && !lopMui) lopMui = l; tren = l.day; });
    if (!lopMui) lopMui = o.lop[o.lop.length - 1];
    var Nm = Math.min(sL > 0 ? sN / sL : lopMui.N, 100), qb;
    if (lopMui.loai === 'roi') qb = khoan ? Math.min(150 * Nm, 9000) : Math.min(300 * Nm, 18000);
    else qb = khoan ? Math.min(6 * 6.25 * Nm, 9000) : Math.min(6 * 6.25 * Nm, 18000);
    var Rub = qb * Ab, Rcu = Rub + Ruf, Rtu = Ruf;
    var Rcd = Rcu / o.gk, Rtd = Rtu / o.gk, Nd = Math.abs(o.Nd);
    var hsDat = o.gn * Nd / (o.g0 * Rcd), hsVl = Nd / Qn;
    return { loi: loi, Ab: Ab, u: u, As: As, Qn: Qn, Qk: Qk, mui: mui, lop: ds, Ruf: Ruf, Nm: Nm, lopMui: lopMui, qb: qb, Rub: Rub, Rcu: Rcu, Rtu: Rtu, Rcd: Rcd, Rtd: Rtd,
      Nd: Nd, gnNd: o.gn * Nd, hsDat: hsDat, hsVl: hsVl, heSoSd: Math.max(hsDat, hsVl), dat: hsDat <= 1 && hsVl <= 1 };
  }

  // ---------- bố trí thép dạng chữ: "3d18+2d16", "5Ø22", "d10a200" (theo 1 m dải sàn) ----------
  var RE_N = /^(\d+(?:\.\d+)?)[dDΦφØø](\d+(?:\.\d+)?)$/, RE_A = /^[dDΦφØø](\d+(?:\.\d+)?)[aA@](\d+(?:\.\d+)?)$/;
  function dienTich(txt) {
    var s = String(txt || '').replace(/\s+/g, ''), A = 0, ok = true, dMax = 0;
    if (!s || s === '-') return { A: 0, ok: true, dMax: 0 };
    s.split('+').forEach(function (p) {
      var m = p.match(RE_N), n = p.match(RE_A);
      if (m) { A += Number(m[1]) * PI * Number(m[2]) * Number(m[2]) / 4; dMax = Math.max(dMax, Number(m[2])); }
      else if (n) { A += 1000 / Number(n[2]) * PI * Number(n[1]) * Number(n[1]) / 4; dMax = Math.max(dMax, Number(n[1])); }
      else ok = false;
    });
    return { A: A, ok: ok, dMax: dMax };   // mm² (hoặc mm²/m)
  }

  // ---------- uốn một dòng của bảng gia cường ----------
  // r: { M (kN·m), b, h, a0, a0p (m), As, Asp (mm²) } ; v: { Rb, Rs, Rsc, Es }
  function uonDong(r, v) {
    var h0 = r.h - r.a0, M = Math.abs(r.M), Rb = v.Rb * 1000, Rs = v.Rs * 1000, Rsc = v.Rsc * 1000; // kN/m²
    var xR = 0.8 / (1 + (v.Rs / v.Es) / 0.0035), aR = xR * (1 - xR / 2);
    var am = M / (Rb * r.b * h0 * h0), vuot = am > aR;
    var xi = am < 0.5 ? 1 - Math.sqrt(1 - 2 * am) : NaN, AsCan = num(xi) ? xi * Rb * r.b * h0 / Rs * 1e6 : NaN; // mm²
    var As = r.As / 1e6, Asp = (r.Asp || 0) / 1e6, ap = num(r.a0p) ? r.a0p : r.a0;
    var x = (Rs * As - Rsc * Asp) / (Rb * r.b), Mu;
    if (x > xR * h0) x = xR * h0;
    if (Asp > 0 && x < 2 * ap) Mu = Rs * As * (h0 - ap);
    else { x = Math.max(x, 0); Mu = Rb * r.b * x * (h0 - x / 2) + Rsc * Asp * (h0 - ap); }
    var mu = r.As / (r.b * 1000 * h0 * 1000), muMax = xR * v.Rb / v.Rs;
    return { h0: h0, am: am, aR: aR, xR: xR, vuot: vuot, AsCan: AsCan, As: r.As, mu: mu, muMax: muMax, Mu: Mu, heSoSd: M / Mu,
      datAs: num(AsCan) && r.As >= AsCan - 1e-9, datMu: M <= Mu + 1e-9, datMuMax: mu <= muMax, dat: num(AsCan) && r.As >= AsCan - 1e-9 && M <= Mu + 1e-9 };
  }

  function doVong(f, L, n) { var gh = L * 1000 / n; return { gh: gh, heSoSd: f / gh, dat: f <= gh }; }

  // ---------- chuyển vị tường, Rankin ----------
  var RANKIN = [{ cap: 1, ten: 'Không đáng kể (Negligible)', max: 10 }, { cap: 2, ten: 'Nhẹ (Slight)', max: 50 }, { cap: 3, ten: 'Trung bình (Moderate)', max: 75 }, { cap: 4, ten: 'Cao (High)', max: Infinity }];
  function rankin(s) { for (var i = 0; i < RANKIN.length; i++) if (s < RANKIN[i].max) return RANKIN[i]; return RANKIN[3]; }
  // rows: [{ ten, H (m), Ux (mm), canh, dung (mm), Sv (mm – lún mặt đất sau tường, tuỳ chọn) }]; Hmax (m), mau (200); svGh (mm, giới hạn lún mặt đất, mặc định 100)
  // Rankin phân cấp theo Smax: có Sv thì dùng Sv, không thì lấy Ux tường thay thế (thận trọng).
  function chuyenVi(rows, Hmax, mau, svGh) {
    var gh = Hmax * 1000 / mau, sg = num(svGh) && svGh > 0 ? svGh : 100;
    var ds = rows.map(function (r) {
      var coSv = num(r.Sv), pH = r.Ux / (r.H * 1000) * 100, rk = rankin(coSv ? Math.abs(r.Sv) : r.Ux);
      return { ten: r.ten, H: r.H, Ux: r.Ux, Sv: coSv ? Math.abs(r.Sv) : null, pH: pH, rankin: rk, rankinTheo: coSv ? 'Sv' : 'Ux', datGh: r.Ux <= gh, datSv: coSv ? Math.abs(r.Sv) <= sg : null, canh: r.canh, dung: r.dung,
        nguongHop: num(r.dung) ? r.dung <= gh + 1e-9 : null, canhHop: num(r.canh) ? r.canh >= r.Ux - 1e-9 : null, trongDai: pH >= 0.15 && pH <= 1 };
    });
    var mx = ds.reduce(function (a, b) { return b.Ux > a.Ux ? b : a; }), coSv = ds.some(function (x) { return x.Sv !== null; });
    var mxSv = coSv ? ds.filter(function (x) { return x.Sv !== null; }).reduce(function (a, b) { return b.Sv > a.Sv ? b : a; }) : null;
    return { gh: gh, svGh: sg, coSv: coSv, maxSv: mxSv, rows: ds, max: mx, dat: ds.every(function (x) { return x.datGh && x.datSv !== false; }), nguongHop: ds.every(function (x) { return x.nguongHop !== false; }) };
  }

  // ---------- bu lông chịu cắt theo bảng BCTT: [N]vb = fvb·γb·A·nv (A nguyên), [N]cb = fcb·γb·d·Σt ----------
  function blCat(o) {
    var A = PI * o.d * o.d / 4, Nvb = o.fvb * o.gb * A * (o.nv || 1) / 1000, Ncb = o.fcb * o.gb * o.d * o.tmin / 1000;
    return { A: A, Nvb: Nvb, Ncb: Ncb, Nmin: Math.min(Nvb, Ncb) };
  }
  // o: { V, gc, n1, bl:{d,fvb,gb,fcb,tmin}, n2, dinh:{d,fvb,gb,fcb,tmin}, pr:{alpha,d,fck,Ecm,gv} }
  function lienKetSan2(o) {
    var b = blCat(o.bl), s = blCat(o.dinh), T1 = o.gc * o.n1 * b.Nmin, T2 = o.gc * o.n2 * s.Nmin;
    var PRd2 = 0.29 * o.pr.alpha * o.pr.d * o.pr.d * Math.sqrt(o.pr.fck * o.pr.Ecm) / o.pr.gv / 1000, Vbt = (o.n1 + o.n2) * PRd2, V = Math.abs(o.V);
    return { bl: b, dinh: s, T1: T1, T2: T2, T: T1 + T2, PRd2: PRd2, Vbt: Vbt, hsCat: V / (T1 + T2), hsBt: V / Vbt, heSoSd: Math.max(V / (T1 + T2), V / Vbt), dat: V <= T1 + T2 && V <= Vbt };
  }
  // Nối kingpost: N1 = [|M3|/h + |M2|/(b − 2a)] / n2 (bu lông cánh, một nửa liên kết), N2 = √(V2² + V3²)/n1 (bu lông bụng); h, b, a (m)
  function noiKP(r, p, Nc, Nb) {
    var N1 = (Math.abs(r.M3) / p.h + Math.abs(r.M2) / (p.b - 2 * p.a)) / p.n2, N2 = Math.sqrt(r.V2 * r.V2 + r.V3 * r.V3) / p.n1;
    return { N1: N1, N2: N2, k1: N1 / Nc, k2: N2 / Nb, heSoSd: Math.max(N1 / Nc, N2 / Nb), dat: N1 <= Nc && N2 <= Nb };
  }

  HAM.calc.boSung = { coc: coc, dienTich: dienTich, uonDong: uonDong, doVong: doVong, RANKIN: RANKIN, rankin: rankin, chuyenVi: chuyenVi, blCat: blCat, lienKetSan2: lienKetSan2, noiKP: noiKP };
})(globalThis.HAM = globalThis.HAM || {});
