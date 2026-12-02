// Đặc trưng hình học tiết diện kingpost (sheet "Kiem tra" B21:S41 của Excel CC1)
//   kieu 'H'      : chữ H/I đơn từ H, B, tw, tf (công thức hàng 21)
//   kieu '2H'     : hai chữ H xếp chồng theo phương bản bụng, tổng cao 2H (công thức hàng 26)
//   kieu '2H-canh': hai chữ H đặt cạnh nhau theo phương bản cánh, tổng rộng 2B (công thức hàng 28)
//   kieu 'tay'    : nhập tay A, Jx, Jy, Wx, Wy (tiết diện Section Designer, có bản ghép…);
//                   H, B, tw, tf vẫn cần để tính φb, cmax, η
// Đơn vị: mm (kích thước), cm² (A), cm⁴ (J), cm³ (W), cm (i). Trục x-x = trục khoẻ (M3), y-y = trục yếu (M2).
// xmax, ymax (mm) = khoảng cách thớ biên, suy từ W: ymax = 10·Jx/Wx, xmax = 10·Jy/Wy.
//   Excel gán cứng theo tên ("2H400", "2H350" lấy cả B, H; tên khác lấy B/2, H/2) → sai với 2H400N
//   và hàng "H400" (là 2H). Chế độ 'excel' của hàm xyTheoTen() tái hiện đúng cách cũ để đối chiếu.
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  function tinh(t) {
    var H = Number(t.H), B = Number(t.B), tw = Number(t.tw), tf = Number(t.tf), kieu = t.kieu || 'H';
    var Af, Aw, A, Jx, Jy, Wx, Wy;
    if (kieu === '2H') {
      Af = B * tf / 100;
      Aw = (2 * H - 2 * tf) * tw / 100;
      A = Af * 4 + Aw - tw * 2 * tf / 100;
      var A1 = (2 * B * tf + (H - 2 * tf) * tw) / 100;
      Jx = 2 * (Math.pow(H - 2 * tf, 3) * tw / 12 + 2 * (B * Math.pow(tf, 3) / 12 + B * tf * Math.pow(H - tf, 2) / 4)) / 1e4 +
        2 * A1 * Math.pow(H / 20, 2);
      Jy = 2 * (Math.pow(B, 3) / 12 * tf * 2 + (H - 2 * tf) * Math.pow(tw, 3) / 12) / 1e4;
      Wx = Jx / H * 10;
      Wy = Jy / B * 20;
    } else if (kieu === '2H-canh') {
      Af = 2 * B * tf / 100;
      Aw = 2 * (H - 2 * tf) * tw / 100;
      A = Af * 2 + Aw;
      Jx = 2 * (Math.pow(H - 2 * tf, 3) * tw / 12 + 2 * (B * Math.pow(tf, 3) / 12 + B * tf * Math.pow(H - tf, 2) / 4)) / 1e4;
      Jy = 2 * (Math.pow(B, 3) / 12 * tf * 2 + (H - 2 * tf) * Math.pow(tw, 3) / 12) / 1e4 + A * Math.pow(B / 20, 2);
      Wx = 2 * Jx / H * 10;
      Wy = Jy / B * 10;
    } else {
      Af = B * tf / 100;
      Aw = (H - 2 * tf) * tw / 100;
      A = Af * 2 + Aw;
      Jx = (Math.pow(H - 2 * tf, 3) * tw / 12 + 2 * (B * Math.pow(tf, 3) / 12 + B * tf * Math.pow(H - tf, 2) / 4)) / 1e4;
      Jy = (Math.pow(B, 3) / 12 * tf * 2 + (H - 2 * tf) * Math.pow(tw, 3) / 12) / 1e4;
      Wx = Jx / H * 20;
      Wy = Jy / B * 20;
    }
    if (kieu === 'tay') {
      A = Number(t.A); Jx = Number(t.Jx); Jy = Number(t.Jy);
      Wx = t.Wx != null && t.Wx !== '' ? Number(t.Wx) : Jx / H * 20;
      Wy = t.Wy != null && t.Wy !== '' ? Number(t.Wy) : Jy / B * 20;
      if (t.Af != null && t.Af !== '') Af = Number(t.Af);
      if (t.Aw != null && t.Aw !== '') Aw = Number(t.Aw);
    }
    return hoanThien({ ten: t.ten, kieu: kieu, H: H, B: B, tw: tw, tf: tf, Af: Af, Aw: Aw, A: A, Jx: Jx, Jy: Jy, Wx: Wx, Wy: Wy,
      fy: t.fy, mac: t.mac });
  }

  // Bổ sung i, Af/Aw, xmax, ymax, trọng lượng từ các đặc trưng đã có (dùng cho cả số liệu lấy thẳng từ Excel / ETABS)
  function hoanThien(s) {
    s.AfAw = s.Af / s.Aw;
    s.ix = Math.sqrt(s.Jx / s.A);
    s.iy = Math.sqrt(s.Jy / s.A);
    s.ymax = 10 * s.Jx / s.Wx;
    s.xmax = 10 * s.Jy / s.Wy;
    s.g = s.A * 1e-4 * 7850;          // kg/m
    return s;
  }

  // Cách gán xmax/ymax của Excel (cột J, K): chỉ tên "2H400", "2H350" lấy cả B, H
  function xyTheoTen(s) {
    var ca = s.ten === '2H400' || s.ten === '2H350';
    return { xmax: ca ? s.B : s.B / 2, ymax: ca ? s.H : s.H / 2 };
  }

  KP.calc.tietDien = { tinh: tinh, hoanThien: hoanThien, xyTheoTen: xyTheoTen };
})(globalThis.KP = globalThis.KP || {});
