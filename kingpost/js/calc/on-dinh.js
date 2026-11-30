// Hệ số ổn định cấu kiện thép – TCVN 5575:2024 (biên soạn trên cơ sở SP 16.13330.2017)
//   phi      : φ nén đúng tâm – mục 7.1.2.1, công thức (7)(8), Bảng 7 (loại a/b/c), φ ≤ 7,6/λ̄²
//   heSoC    : c khi kiểm tra ổn định ngoài mặt phẳng uốn – mục 9.2.5, Bảng 22 (SP 16 Bảng 21), c ≥ 0,3
//   etaX/Y   : η hệ số ảnh hưởng hình dạng tiết diện – Bảng D.2 (loại 5 và 8 như Excel CC1)
//   phiE     : φe nén lệch tâm – Bảng D.3, nội suy 2 chiều giống hàm VBA Noi_suy của Excel
//   phiB     : φb ổn định tổng thể khi uốn – Phụ lục (SP 16 Ж), dầm có ≥ 2 điểm cố kết cánh nén
//   cMax     : giới hạn c khi λy > λc (SP 16 Phụ lục Д)
// Hàm thuần, không đụng giao diện. Đơn vị theo đúng Excel: mm, cm, cm², cm⁴, MPa.
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  var LOAI = { a: [0.03, 0.06, 3.8], b: [0.04, 0.09, 4.4], c: [0.04, 0.14, 5.8] };

  // φ theo độ mảnh quy ước λ̄ (CT 7, 8 – Bảng 7). Mặc định loại b như Excel.
  //   quyTac 'tcvn' (mục 7.1.2.1, Bảng D.1): φ = 1 khi λ̄ < 0,6 với loại a, b; loại c luôn tính theo CT (7).
  //   quyTac khác ('excel', hàm VBA phi_TCVN5575_2024): φ = 1 khi λ̄ ≤ 0,4 với mọi loại.
  function phiLamQ(lq, loai, quyTac) {
    var ky = String(loai || 'b').toLowerCase();
    var p = LOAI[ky] || LOAI.b;
    lq = Math.abs(lq);
    if (quyTac === 'tcvn') { if (ky !== 'c' && lq < 0.6) return 1; if (lq === 0) return 1; }
    else if (lq <= 0.4) return 1;
    var de = 9.87 * (1 - p[0] + p[1] * lq) + lq * lq;
    var dd = Math.max(0, de * de - 39.48 * lq * lq);
    var phi = 0.5 * (de - Math.sqrt(dd)) / (lq * lq);
    // giới hạn φ ≤ 7,6/λ̄²: Bảng D.1 áp dụng cả tại λ̄ = 3,8 (loại a: 0,526 = 7,6/3,8²) → '≥' ở chế độ tcvn
    if (quyTac === 'tcvn' ? lq >= p[2] : lq > p[2]) phi = Math.min(phi, 7.6 / (lq * lq));
    return Math.min(Math.max(phi, 0), 1);
  }
  // φ theo độ mảnh λ, E và f (MPa): λ̄ = λ·√(f/E)
  function phi(E, f, lam, loai, quyTac) { return phiLamQ(Math.abs(lam) * Math.sqrt(f / E), loai, quyTac); }

  // Hệ số c (CT 112–114). betaCan = true: β = √(φc/φy) như Bảng 21 SP 16.13330.2017 (đã tra bản gốc);
  // betaCan = false: β = φc/φy như hàm hsc trong Excel bản cập nhật.
  function heSoC(o) {
    var mx = o.mx, alpha = mx < 1 ? 0.7 : 0.65 + 0.05 * mx;
    var beta = o.lamY <= o.lamC ? 1 : (o.betaCan ? Math.sqrt(o.phiC / o.phiY) : o.phiC / o.phiY);
    var c5 = beta / (1 + alpha * 5), c10 = 1 / (1 + 10 * o.phiY / o.phiB), c;
    if (mx <= 5) c = beta / (1 + alpha * mx);
    else if (mx < 10) c = c5 * (2 - 0.2 * mx) + c10 * (0.2 * mx - 1);
    else c = 1 / (1 + mx * o.phiY / o.phiB);
    if (c < 0.3) c = 0.3;                     // SP 16 mục 9.2.5 (Sửa đổi số 3): c không nhỏ hơn 0,3
    return c;
  }

  // η – tiết diện chữ I đối xứng uốn trong mặt phẳng bản bụng (loại 5 Bảng D.2)
  function etaX(lq, m, AfAw) {
    var h1 = (1.45 - 0.05 * m) - 0.01 * (5 - m) * lq, h2 = (1.75 - 0.1 * m) - 0.02 * (5 - m) * lq,
      h3 = (1.9 - 0.1 * m) - 0.02 * (6 - m) * lq, hs = AfAw;
    if (lq > 5) {
      if (hs <= 0.25) return 1.2;
      if (hs < 0.5) return 1.2 + 0.05 * (hs - 0.25) / 0.25;
      if (hs < 1) return 1.25 + 0.05 * (hs - 0.5) / 0.5;
      return 1.3;
    }
    if (m > 5) {
      var v3 = 1.4 - 0.02 * lq;
      if (hs <= 0.25) return 1.2;
      if (hs < 0.5) return 1.2 + 0.05 * (hs - 0.25) / 0.25;
      if (hs < 1) return 1.25 + (v3 - 1.25) * (hs - 0.5) / 0.5;
      return v3;
    }
    if (hs <= 0.25) return h1;
    if (hs < 0.5) return h1 + (h2 - h1) * (hs - 0.25) / 0.25;
    if (hs < 1) return h2 + (h3 - h2) * (hs - 0.5) / 0.5;
    return h3;
  }
  // η – chữ I uốn trong mặt phẳng có độ cứng nhỏ nhất y-y (loại 8 Bảng D.2)
  function etaY(lq, m, AfAw) {
    var h1 = (0.75 + 0.05 * m) + 0.01 * (5 - m) * lq, h2 = (0.5 + 0.1 * m) + 0.02 * (5 - m) * lq,
      h3 = (0.25 + 0.15 * m) + 0.03 * (5 - m) * lq, hs = AfAw;
    if (lq > 5 || m > 5) return 1;
    if (hs <= 0.25) return h1;
    if (hs < 0.5) return h1 + (h2 - h1) * (hs - 0.25) / 0.25;
    if (hs < 1) return h2 + (h3 - h2) * (hs - 0.5) / 0.5;
    return h3;
  }

  // φe – nội suy 2 chiều trên bảng D.3 (KP.data.bangPhiE), cùng thuật toán hàm Noi_suy (VBA)
  function phiE(lq, mef) {
    var T = KP.data.bangPhiE, m = T.length, n = T[0].length;
    function A(i, j) { return (i >= 1 && i <= m && j >= 1 && j <= n) ? (T[i - 1][j - 1] || 0) : 0; }
    var i = 1, j = 1;
    while (i <= m && !(A(i, 1) >= lq)) i++;
    while (j <= n && !(A(1, j) >= mef)) j++;
    var a11 = A(i - 1, j - 1), a21 = A(i - 1, j), a12 = A(i, j - 1), a22 = A(i, j);
    var t = (mef - A(1, j - 1)) / (A(1, j) - A(1, j - 1));
    var b1 = a11 + t * (a21 - a11), b2 = a12 + t * (a22 - a12);
    return (b1 + (lq - A(i - 1, 1)) * (b2 - b1) / (A(i, 1) - A(i - 1, 1))) / 1000;
  }

  // Mô men quán tính xoắn tự do It = (k/3)·Σbi·ti³ (cm⁴) – TCVN 5575:2024 D.6.1: k = 1,29 chữ I hai trục đối xứng.
  // Excel dùng hệ số 0,433 (= 1,3/3, SNiP cũ).
  function It(o, kIt) {
    return (kIt || 0.433) * ((o.H - 2 * o.tf) * Math.pow(o.tw, 3) + o.B * Math.pow(o.tf, 3) * 2) * 1e-4;
  }

  // φb – Phụ lục F TCVN 5575:2024, lef (mm), H, B, tw, tf (mm), Jx, Jy (cm⁴), E, f (MPa).
  //   cheTao 'han' (mặc định, như Excel): α = 8·(lef·tf/(hm·bf))²·(1 + 0,5·hm·tw³/(bf·tf³)), hm = h − tf  (F.5, có liên kết)
  //   cheTao 'can' (chữ I cán):           α = 1,54·It/Iy·(lef/h)², h = chiều cao toàn bộ                 (F.4, có liên kết)
  //   ψ = 2,25 + 0,07α (α ≤ 40) | 3,6 + 0,04α − 3,5·10⁻⁵α²: dầm có từ 2 điểm liên kết cánh nén (mục 9.2.5, Bảng F.1)
  //   φ1 = ψ·Iy/Ix·(h/lef)²·E/fyd (F.3), h = khoảng cách trục cánh (I hàn) hoặc chiều cao toàn bộ (I cán)
  function phiB(o) {
    var can = o.cheTao === 'can';
    var h = can ? o.H : o.H - o.tf, a;
    if (can) a = 1.54 * It(o, o.kIt) / o.Jy * Math.pow(o.lef / o.H, 2);
    else a = 8 * Math.pow((o.lef * o.tf) / (h * o.B), 2) * (1 + (0.5 * h * Math.pow(o.tw, 3)) / (o.B * Math.pow(o.tf, 3)));
    var psi = a <= 40 ? 2.25 + 0.07 * a : 3.6 + 0.04 * a - 3.5e-5 * a * a;
    var p1 = psi * o.Jy / o.Jx * Math.pow(h / o.lef, 2) * o.E / o.f;
    var pb = p1 <= 0.85 ? p1 : Math.min(1, 0.68 + 0.21 * p1);
    return { alpha: a, psi: psi, phi1: p1, phiB: pb };
  }

  // cmax (chữ I hai trục đối xứng) – P (kN, ≠ 0), M3 (kNm), A (cm²), Jx, Jy (cm⁴), mm cho kích thước
  // TCVN 5575:2024 D.6.1, tiết diện loại 1 (ω = 0,25 → 8ω = 2; α = β = 0 → B = 1)
  function cMax(o) {
    var h = o.H - o.tf;
    var it = It(o, o.kIt);
    var rho = (o.Jx + o.Jy) / o.A / (h * h) * 100;
    var mu = 2 + 0.156 * it * o.lamY * o.lamY / (o.A * Math.pow(h * 0.1, 2));
    var dl = 4 * rho / mu;
    var e = Math.abs(o.M3 * 1000 / o.P) / h;
    return { It: it, rho: rho, mu: mu, delta: dl,
      cmax: 2 / (1 + dl + Math.sqrt(Math.pow(1 - dl, 2) + 16 / mu * e * e)) };
  }

  KP.calc.onDinh = { phiLamQ: phiLamQ, phi: phi, heSoC: heSoC, etaX: etaX, etaY: etaY, phiE: phiE, phiB: phiB, cMax: cMax, It: It };
})(globalThis.KP = globalThis.KP || {});
