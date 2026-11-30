// Kiểm tra một mặt cắt kingpost (một dòng nội lực) – sheet "Kiem tra" cột L..CI của Excel CC1
// TCVN 5575:2024: bền (nén + uốn hai phương, đàn hồi), ổn định trong / ngoài mặt phẳng uốn, nén lệch tâm xiên,
// độ mảnh giới hạn (Bảng 33). Bổ sung so với Excel: kiểm tra cắt bản bụng / bản cánh (chế độ 'tcvn').
//
// Hai chế độ (o.cheDo):
//   'excel' – giống hệt file Excel (để đối chiếu, test ghim số liệu):
//             β = φc/φy; xmax, ymax gán theo tên; α độ mảnh giới hạn dùng φ nén đúng tâm; không kiểm tra cắt.
//   'tcvn'  – mặc định của phần mềm, sửa theo rà soát (đã tra SP 16.13330.2017):
//             β = √(φc/φy) (Bảng 21); xmax, ymax từ W; α = N/(φe·A·f·γc) (ghi chú Bảng 32: thay φ bằng φe);
//             thêm kiểm tra cắt τ = V·S/(I·t) ≤ fv·γc.
// Đơn vị vào: P, V (kN), M (kNm), L (m); tiết diện như tiet-dien.js; vật liệu E, f, fv (MPa).
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};
  var OD = function () { return KP.calc.onDinh; };

  function dangTai(P, M2, M3, mx, my) {
    if (mx > 20 || my > 20) return 'Uốn xiên';
    if (P !== 0 && M2 !== 0 && M3 !== 0) return 'Nén uốn xiên';
    if (P !== 0 && M2 === 0 && M3 !== 0) return 'Nén uốn trong mặt phẳng chính';
    if (P !== 0 && M2 !== 0 && M3 === 0) return 'Nén uốn trong mặt phẳng phụ';
    if (P !== 0 && M2 === 0 && M3 === 0) return 'Nén đúng tâm';
    return 'Uốn xiên';
  }

  function kiemTra(d, s, vl, o) {
    o = o || {};
    var excel = o.cheDo === 'excel';
    var od = OD();
    var E = vl.E, f = vl.f, FS = vl.n / vl.gammaC;
    var lamC = 3.14 * Math.sqrt(E / f), phiC = od.phi(E, f, lamC);
    var P = d.P, M2 = Math.abs(d.M2), M3 = Math.abs(d.M3), Pa = Math.abs(P), Pd = P === 0 ? 0.01 : Pa;
    var xy = excel ? KP.calc.tietDien.xyTheoTen(s) : { xmax: s.xmax, ymax: s.ymax };

    // 1. Bền (cột L)
    var ktBen = (Pa * 1000 / s.A / 100 + M2 * 1e6 / s.Jy / 1e4 * xy.xmax + M3 * 1e6 / s.Jx / 1e4 * xy.ymax) / f * FS;

    // 2. Ổn định
    var lx = d.Lx * 100 / s.ix, ly = d.Ly * 100 / s.iy;
    var mx = M3 * 100 / Pd * s.A / s.Wx, my = M2 * 100 / Pd * s.A / s.Wy;
    var phiX = od.phi(E, f, lx), phiY = od.phi(E, f, ly);
    var b = od.phiB({ lef: Math.min(d.Lx, d.Ly) * 1000, H: s.H, B: s.B, tw: s.tw, tf: s.tf, Jx: s.Jx, Jy: s.Jy, E: E, f: f });
    var cm = od.cMax({ H: s.H, B: s.B, tw: s.tw, tf: s.tf, A: s.A, Jx: s.Jx, Jy: s.Jy, lamY: ly, P: P === 0 ? 0.01 : P, M3: M3 });
    var c = od.heSoC({ lamY: ly, lamC: lamC, mx: mx, phiY: phiY, phiC: phiC, phiB: b.phiB, betaCan: !excel });
    if (ly > lamC) c = Math.min(c, cm.cmax);
    var k = Math.sqrt(f / E), lqx = lx * k, lqy = ly * k;
    var etaX = od.etaX(lqx, mx, s.AfAw), etaY = od.etaY(lqy, my, s.AfAw);
    var phiEx = od.phiE(lqx, etaX * mx), phiEy = od.phiE(lqy, etaY * my);
    var phiExy = phiEy * (0.6 * Math.pow(c, 1 / 3) + 0.4 * Math.pow(c, 0.25));
    var N = Pd * 1000 / (s.A * 100 * f) * FS;
    var kt = [N / Math.min(phiX, phiY), N / phiEx, N / (c * phiY), N / phiEy, N / phiX, N / phiExy];
    var ktUon = M3 * 1e6 / (b.phiB * s.Jx / (xy.ymax / 10) * 1000 * f) * FS + M2 * 1e6 / (s.Jy / (xy.xmax / 10) * 1000 * f) * FS;
    var dang = dangTai(P, d.M2, d.M3, mx, my);
    var ktOd = dang === 'Uốn xiên' ? ktUon : Math.max.apply(null, kt);

    // 3. Độ mảnh giới hạn cột chính [λ] = 180 − 60α (Bảng 33), α ≥ 0,5
    var lamMax = Math.max(lx, ly);
    var alpha = Math.max(0.5, Math.min(1, excel ? kt[0] : (dang === 'Uốn xiên' ? kt[0] : ktOd)));
    var lamGH = 180 - 60 * alpha;

    var r = {
      dang: dang, ktBen: ktBen, lx: lx, ly: ly, mx: mx, my: my, phiX: phiX, phiY: phiY, phiB: b.phiB, c: c, cmax: cm.cmax,
      lqx: lqx, lqy: lqy, etaX: etaX, etaY: etaY, phiEx: phiEx, phiEy: phiEy, phiExy: phiExy, kt: kt, ktUon: ktUon,
      ktOd: ktOd, lamMax: lamMax, alphaLam: alpha, lamGH: lamGH, ktDoManh: lamMax / lamGH, xmax: xy.xmax, ymax: xy.ymax
    };

    // 4. Cắt (chỉ chế độ tcvn): bản bụng chịu V2 (cùng M3), hai bản cánh chịu V3 (cùng M2)
    if (!excel) {
      var fv = vl.fv || 0.58 * f;
      var Sx = (s.B * s.tf * (s.H - s.tf) / 2 + s.tw * Math.pow(s.H / 2 - s.tf, 2) / 2) / 1000;   // cm³ (một chữ H)
      var Sy = s.tf * s.B * s.B / 4 / 1000;                                                   // cm³ (hai nửa cánh)
      var tau2 = Math.abs(d.V2 || 0) * 10 * Sx / (s.Jx * s.tw / 10);                         // MPa
      var tau3 = Math.abs(d.V3 || 0) * 10 * Sy / (s.Jy * 2 * s.tf / 10);
      r.tau2 = tau2; r.tau3 = tau3;
      r.ktCat = Math.max(tau2, tau3) / fv * FS;
    } else {
      r.ktCat = 0;
    }
    r.kt_max = Math.max(r.ktBen, r.ktOd, r.ktCat, r.ktDoManh);
    return r;
  }

  KP.calc.kiemTra = kiemTra;
})(globalThis.KP = globalThis.KP || {});
