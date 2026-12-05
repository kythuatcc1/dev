// Lõi tính các bài kiểm tra của biện pháp bottom-up (đối chiếu TTTM Ven sông Tân Phong và thuyết minh BPTC bottom-up):
//   cuLarsen   – cừ thép: σ = M/W ≤ f·γc, τ = V/A ≤ fv·γc, σtđ = √(σ² + 3τ²) ≤ 1,15·f·γc
//   cocTron    – cọc vây BTCT tròn: biểu đồ tương tác M–N (tương thích biến dạng, εb2 = 0,0035, khối ứng suất chữ nhật 0,8x)
//   cucBo      – ổn định cục bộ bản bụng / bản cánh thép hình chữ H chịu nén (như hồ sơ: TCVN 5575:2012 Bảng 33, 35)
//   buLong     – số bu lông liên kết shoring – wale: n ≥ N·cosα / ([N]min·γc)
//   uBeTong    – thép chống trượt ụ bê tông: n ≥ N·cosα / (π·d²/4 · 0,58·fy/γM)
//   chocThung  – chọc thủng bản / tường do đầu thanh chống: F ≤ α·Rbt·um·h0, um = 2(a + b + 2h0)
//   dauCoc     – phá hoại đầu cọc cắm kingpost: F = Ap·Rb + As·τ + Ar·τr, τ = βc·τRd (EN 1994-1-1 6.7.4.3)
//   nen9362    – sức chịu tải nền R (TCVN 9362:2012 4.6.9) và độ lún (Phụ lục C) của coppha đặt trên đất
(function (HAM) {
  'use strict';
  HAM.calc = HAM.calc || {};
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var PI = Math.PI;

  // ---------- cừ larsen ----------
  // r: { M (kN·m/m), V (kN/m), W (cm³/m), A (cm²/m) }; o: { fy, gM, gc, theoFy (true: f = fy như hồ sơ, false: f = fy/γM) }
  function cuLarsen(r, o) {
    var f = o.theoFy ? o.fy : o.fy / o.gM, fv = 0.58 * (o.theoFy ? o.fy : f);
    var s = Math.abs(r.M) * 1000 / r.W, t = Math.abs(r.V) * 10 / r.A, std = Math.sqrt(s * s + 3 * t * t);
    var g1 = f * o.gc, g2 = fv * o.gc, g3 = 1.15 * f * o.gc;
    return { f: f, fv: fv, s: s, t: t, std: std, g1: g1, g2: g2, g3: g3, k1: s / g1, k2: t / g2, k3: std / g3,
      heSoSd: Math.max(s / g1, t / g2, std / g3), dat: s <= g1 && t <= g2 && std <= g3 };
  }

  // ---------- cọc tròn BTCT: tương tác M–N ----------
  // o: { D (mm), Rb, Rs, Rsc, Es (MPa), lop: [{ n, d (mm), y (mm, từ tâm, dương về phía thớ trên)}] }
  // huong = +1: thớ trên chịu nén (M dương kéo thớ dưới); −1: ngược lại.  c: chiều cao vùng nén (mm) tính từ thớ nén.
  function cocDiem(o, c, huong) {
    var R = o.D / 2, a = Math.min(0.8 * c, o.D), N = 0, M = 0;
    if (a > 0) {
      var th = Math.acos(Math.max(-1, Math.min(1, (R - a) / R))), Ac = R * R * (th - Math.sin(th) * Math.cos(th));
      var yc = Ac > 0 ? 2 / 3 * Math.pow(R * Math.sin(th), 3) / Ac : 0;   // trọng tâm vùng nén cách tâm (về phía thớ nén)
      N += o.Rb * Ac; M += o.Rb * Ac * yc;
    }
    o.lop.forEach(function (l) {
      var y = huong * l.y, di = R - y, As = l.n * PI * l.d * l.d / 4;
      var eps = 0.0035 * (c - di) / c, sg = Math.max(-o.Rs, Math.min(o.Rsc, o.Es * eps));
      N += sg * As; M += sg * As * y;
    });
    return { c: c, N: N / 1000, M: M / 1e6 };   // kN, kN·m (M dương: cùng chiều đang xét)
  }
  function cocDuong(o, huong, soDiem) {
    var n = soDiem || 60, ds = [], cMax = 3 * o.D;
    for (var i = 1; i <= n; i++) ds.push(cocDiem(o, cMax * Math.pow(i / n, 2), huong));
    return ds;
  }
  // Mu tại lực dọc N (kN, nén dương): N(c) tăng theo c → chia đôi
  function cocMu(o, N, huong) {
    var lo = 1e-3, hi = 50 * o.D, plo = cocDiem(o, lo, huong), phi = cocDiem(o, hi, huong);
    if (N < plo.N) return { ra: 'keo', M: 0, c: 0 };       // kéo vượt khả năng (cả tiết diện thép chảy)
    if (N > phi.N) return { ra: 'nen', M: 0, c: hi };
    for (var i = 0; i < 100; i++) { var m = (lo + hi) / 2, p = cocDiem(o, m, huong); if (p.N < N) lo = m; else hi = m; }
    var r = cocDiem(o, (lo + hi) / 2, huong); return { ra: null, M: r.M, c: r.c };
  }
  function cocTron(o, ds) {
    var dong = ds.map(function (r) {
      var s = num(r.s) && r.s > 0 ? r.s : 1, M = r.M * s, N = r.N * s, h = M >= 0 ? 1 : -1, mu = cocMu(o, N, h);
      return { ten: r.ten, M: M, N: N, huong: h, Mu: mu.M, c: mu.c, ngoai: mu.ra, heSoSd: mu.M > 0 ? Math.abs(M) / mu.M : Infinity, dat: mu.M > 0 && Math.abs(M) <= mu.M };
    });
    var As = o.lop.reduce(function (t, l) { return t + l.n * PI * l.d * l.d / 4; }, 0);
    return { dong: dong, As: As, duongDuong: cocDuong(o, 1), duongAm: cocDuong(o, -1), N0: (o.Rb * PI * o.D * o.D / 4 + o.Rsc * As) / 1000, Nt: -o.Rs * As / 1000 };
  }

  // ---------- ổn định cục bộ thép hình H chịu nén ----------
  function cucBo(s, lam, E, f) {   // s: { H, B, tw, tf } (mm); lam: độ mảnh quy ước λ̄
    var k = Math.sqrt(E / f), hw = s.H - 2 * s.tf, b0 = (s.B - s.tw) / 2;
    var gBung = (lam < 2 ? 1.3 + 0.15 * lam * lam : Math.min(1.2 + 0.35 * lam, 2.3)) * k;
    var lc = Math.max(0.8, Math.min(4, lam)), gCanh = (0.36 + 0.1 * lc) * k;
    return { hw: hw, b0: b0, rBung: hw / s.tw, gBung: gBung, rCanh: b0 / s.tf, gCanh: gCanh, datBung: hw / s.tw <= gBung, datCanh: b0 / s.tf <= gCanh,
      heSoSd: Math.max(hw / s.tw / gBung, b0 / s.tf / gCanh) };
  }

  // ---------- liên kết ----------
  // bl: { d, fvb, fcb, gb, tmin, nv, gc }; r: { N, alpha (độ), n }
  function buLong(bl0, r) {
    // thông số bu lông riêng từng dòng (d, fvb, fcb, Σt, γc) nếu nhập, không thì lấy chung
    var bl = Object.assign({}, bl0); ['d', 'fvb', 'fcb', 'tmin', 'gc'].forEach(function (k) { if (num(r[k]) && r[k] > 0) bl[k] = r[k]; });
    var A = PI * bl.d * bl.d / 4, Nvb = bl.fvb * bl.gb * A * (bl.nv || 1) / 1000, Ncb = bl.fcb * bl.gb * bl.d * bl.tmin / 1000, Nmin = Math.min(Nvb, Ncb);
    var T = Math.abs(r.N) * Math.cos(r.alpha * PI / 180), nCan = Math.max(0, T / (Nmin * bl.gc));
    return { bl: bl, A: A, Nvb: Nvb, Ncb: Ncb, Nmin: Nmin, T: T, nCan: nCan, heSoSd: num(r.n) && r.n > 0 ? nCan / r.n : Infinity, dat: num(r.n) && r.n >= nCan - 1e-9 };
  }
  // r: { N, alpha, d (mm), fy (MPa), gM, n, Rsw (MPa, tuỳ chọn: Q1 = As·Rsw như hồ sơ) }
  function uBeTong(r) {
    var A = PI * r.d * r.d / 4, Q1 = (num(r.Rsw) && r.Rsw > 0 ? A * r.Rsw : A * 0.58 * r.fy / r.gM) / 1000, T = Math.abs(r.N) * Math.cos(r.alpha * PI / 180), nCan = T / Q1;
    return { A: A, Q1: Q1, T: T, nCan: nCan, heSoSd: num(r.n) && r.n > 0 ? nCan / r.n : Infinity, dat: num(r.n) && r.n >= nCan - 1e-9 };
  }
  // r: { F (kN), a, b (mm – kích thước vùng truyền tải), h, a0 (mm), Rbt (MPa), alpha, um (mm, tuỳ chọn – nhập khi chu vi bị giới hạn),
  //      nsw, dsw (mm), Rsw (MPa) – cốt thép ngang trong vùng h0/2 (tuỳ chọn) }
  // TCVN 5574:2018 8.1.6: Fb = α·Rbt·um·h0; Fsw = 0,8·n·Rsw·Asw; Fsw < 0,25Fb → bỏ qua cốt ngang; Fsw lấy ≤ Fb (Fu ≤ 2Fb)
  function chocThung(r) {
    var h0 = r.h - r.a0, um1 = 2 * (r.a + r.b), um2 = 2 * (r.a + r.b + 4 * h0), umTinh = (um1 + um2) / 2, um = num(r.um) && r.um > 0 ? r.um : umTinh;
    var Fb = (num(r.alpha) ? r.alpha : 1) * r.Rbt * um * h0 / 1000, coSw = num(r.nsw) && r.nsw > 0 && num(r.dsw) && num(r.Rsw);
    var Fsw0 = coSw ? 0.8 * r.nsw * r.Rsw * PI * r.dsw * r.dsw / 4 / 1000 : 0, Fsw = Fsw0 < 0.25 * Fb ? 0 : Math.min(Fsw0, Fb), Fu = Fb + Fsw;
    return { h0: h0, um1: um1, um2: um2, umTinh: umTinh, um: um, Fb: Fb, Fsw0: Fsw0, Fsw: Fsw, Fu: Fu, gioiHanSw: Fsw0 > Fb, boSw: coSw && Fsw0 < 0.25 * Fb,
      heSoSd: Math.abs(r.F) / Fu, dat: Math.abs(r.F) <= Fu };
  }
  // o: { H, B, tw, tf (mm), l (m), Rb (MPa), Ap (cm², trống → B·H), cz, czMin (mm), tauRd (MPa), Ar (cm²), tauR (MPa), N (kN) }
  function dauCoc(o) {
    var Ap = num(o.Ap) && o.Ap > 0 ? o.Ap : o.B * o.H / 100, chuVi = (2 * o.H + 4 * o.B - 2 * o.tw) / 10, As = chuVi * o.l * 100;   // cm
    var betaC = Math.min(2.5, 1 + 0.02 * o.cz * (1 - o.czMin / o.cz)), tau = betaC * o.tauRd;
    var Fp = Ap * o.Rb / 10, Fs = As * tau / 10, Fr = (num(o.Ar) ? o.Ar : 0) * (num(o.tauR) ? o.tauR : 0) / 10, F = Fp + Fs + Fr;
    return { Ap: Ap, chuVi: chuVi, As: As, betaC0: 1 + 0.02 * o.cz * (1 - o.czMin / o.cz), betaC: betaC, tau: tau, Fp: Fp, Fs: Fs, Fr: Fr, F: F, heSoSd: Math.abs(o.N) / F, dat: Math.abs(o.N) <= F };
  }

  // ---------- dầm sàn thao tác (thép tấm, sườn) ----------
  // r: { L (m), qtc, qtt (kN/m), W (cm³), J (cm⁴), so: 'don-gian' (qL²/8, 5qL⁴/384EI) | 'lien-tuc' (qL²/10, qL⁴/145EI), n ([f] = L/n) }; o: { f, gc, E (MPa) }
  function damThaoTac(r, o) {
    var lt = r.so === 'lien-tuc', kM = lt ? 10 : 8, kF = lt ? 1 / 145 : 5 / 384;
    var M = r.qtt * r.L * r.L / kM, sg = M * 1e3 / r.W, fgh = o.f * o.gc, fv = kF * r.qtc * Math.pow(r.L * 1000, 4) / (o.E * r.J * 1e4), fCp = r.L * 1000 / (num(r.n) && r.n > 0 ? r.n : 250);
    return { kM: kM, kF: kF, M: M, sg: sg, fgh: fgh, kUon: sg / fgh, fv: fv, fCp: fCp, kVong: fv / fCp, heSoSd: Math.max(sg / fgh, fv / fCp), dat: sg <= fgh && fv <= fCp };
  }

  // ---------- nền đất dưới coppha (TCVN 9362:2012) ----------
  function heSoABD(phiDo) {
    if (!(phiDo > 1e-6)) return { A: 0, B: 1, D: PI };   // giới hạn φ → 0 (cot φ / m → 1)
    var p = phiDo * PI / 180, cot = 1 / Math.tan(p), m = cot + p - PI / 2;
    return { A: 0.25 * PI / m, B: 1 + PI / m, D: PI * cot / m };
  }
  // Boussinesq: hệ số ứng suất dưới góc móng chữ nhật L × B (m) ở độ sâu z
  function kGoc(L, B, z) {
    if (z <= 0) return 0.25;
    var m = L / z, n = B / z, r = Math.sqrt(1 + m * m + n * n);
    return (m * n / r * (1 / (1 + m * m) + 1 / (1 + n * n)) + Math.atan(m * n / r)) / (2 * PI);
  }
  // o: { b, L (m), h (độ sâu đặt móng tính R, m), h0, m1, m2, ktc, phi, c, gII, gIIp, p (kPa), pd (kPa – áp lực bản thân tại đáy móng sau đào),
  //      lop: [{ ten, day (m, dày), g (kN/m³), E (kPa) }] (từ đáy móng xuống), beta (0,8) }
  function nen9362(o) {
    var k = heSoABD(o.phi), R = o.m1 * o.m2 / o.ktc * (k.A * o.b * o.gII + k.B * o.h * o.gIIp + k.D * o.c - o.gII * (o.h0 || 0));
    var p0 = o.p - (o.pd || 0), lun = [], s = 0, z = 0, sz = o.pd || 0, dung = null;
    if (p0 > 0 && (o.lop || []).length) {
      for (var i = 0; i < o.lop.length && !dung; i++) {
        var l = o.lop[i], soPhan = Math.max(1, Math.ceil(l.day / (0.4 * o.b)));
        for (var j = 0; j < soPhan; j++) {
          var hi = l.day / soPhan, zm = z + hi / 2, kz = 4 * kGoc(o.L / 2, o.b / 2, zm), pz = kz * p0;
          var szm = sz + l.g * hi / 2, gh = (l.E < 5000 ? 0.1 : 0.2) * szm;
          if (pz <= gh) { dung = { z: zm, pz: pz, pdz: szm }; break; }
          var si = (num(o.beta) ? o.beta : 0.8) * pz * hi / l.E; s += si;
          lun.push({ ten: l.ten, z: zm, hi: hi, kz: kz, pz: pz, pdz: szm, si: si }); z += hi; sz += l.g * hi;
        }
      }
    }
    return { k: k, R: R, p: o.p, p0: p0, khongLun: p0 <= 0, lun: lun, s: s * 1000, dung: dung, heSoSd: o.p / R, datR: o.p <= R };
  }

  HAM.calc.bottomUp = { cuLarsen: cuLarsen, cocDiem: cocDiem, cocDuong: cocDuong, cocMu: cocMu, cocTron: cocTron, cucBo: cucBo, buLong: buLong, uBeTong: uBeTong,
    chocThung: chocThung, damThaoTac: damThaoTac, dauCoc: dauCoc, heSoABD: heSoABD, kGoc: kGoc, nen9362: nen9362 };
})(globalThis.HAM = globalThis.HAM || {});
