// Mác thép và giới hạn chảy fy theo chiều dày – TCVN 5575:2024 Phụ lục B (thép theo TCVN) và Phụ lục M (thép nước ngoài).
// dai: [[t_max (mm), fy (MPa)], …] – lấy dải đầu tiên có t ≤ t_max. nguon quyết định γm theo Bảng 3:
//   'tcvn'       → 1,05 (điểm 2: thép cán phù hợp tiêu chuẩn này)
//   'nuoc-ngoai' → 1,10 (điểm 3: thép cung cấp theo tiêu chuẩn nước ngoài)
//   công trình tạm (tường cừ hố đào, trụ tạm…) → 1,00 (điểm 4) – tuỳ chọn của người dùng.
(function (KP) {
  'use strict';
  KP.data = KP.data || {};
  KP.data.thep = [
    // Bảng M.1 – JIS G 3101:2015
    { mac: 'SS400', tieuChuan: 'JIS G 3101:2015', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 400, dai: [[16, 245], [40, 235]] },
    { mac: 'SS490', tieuChuan: 'JIS G 3101:2015', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 490, dai: [[16, 285], [40, 275]] },
    { mac: 'SS540', tieuChuan: 'JIS G 3101:2015', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 540, dai: [[16, 400], [40, 390]] },
    // Bảng M.1 – JIS G 3106:2008
    { mac: 'SM400', tieuChuan: 'JIS G 3106:2008', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 400, dai: [[40, 245]] },
    { mac: 'SM490', tieuChuan: 'JIS G 3106:2008', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 490, dai: [[16, 325], [40, 315]] },
    { mac: 'SM490Y', tieuChuan: 'JIS G 3106:2008', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 490, dai: [[16, 365], [40, 355]] },
    { mac: 'SM520', tieuChuan: 'JIS G 3106:2008', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 520, dai: [[16, 365], [40, 355]] },
    // Bảng M.1 – JIS G 3136:2012
    { mac: 'SN400B', tieuChuan: 'JIS G 3136:2012', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 400, dai: [[40, 235]] },
    { mac: 'SN490B', tieuChuan: 'JIS G 3136:2012', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 490, dai: [[40, 325]] },
    // Bảng M.1 – GB 700-2006 ; Bảng M.2 – GB/T 1591-2008
    { mac: 'Q235B', tieuChuan: 'GB 700-2006', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 375, dai: [[16, 235], [40, 225]] },
    { mac: 'Q345B', tieuChuan: 'GB/T 1591-2008', bang: 'M.2', nguon: 'nuoc-ngoai', fu: 470, dai: [[16, 345], [35, 325], [50, 295]] },
    { mac: 'Q345C', tieuChuan: 'GB/T 1591-2008', bang: 'M.2', nguon: 'nuoc-ngoai', fu: 470, dai: [[16, 345], [35, 325], [50, 295]] },
    // Bảng M.1 / M.2 – ASTM, EN
    { mac: 'A36', tieuChuan: 'ASTM A36/A36M-19', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 400, dai: [[40, 250]] },
    { mac: 'A572 Gr.345 (Gr.50)', tieuChuan: 'ASTM A572/A572M-15', bang: 'M.2', nguon: 'nuoc-ngoai', fu: 450, dai: [[1000, 345]] },
    { mac: 'S275JR', tieuChuan: 'EN 10025-2:2004', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 410, dai: [[16, 275], [40, 265]] },
    { mac: 'S355JR', tieuChuan: 'EN 10025-2:2004', bang: 'M.1', nguon: 'nuoc-ngoai', fu: 470, dai: [[16, 355], [40, 345]] },
    // Bảng B.2 – TCVN 9986-2:2013 (ISO 630-2)
    { mac: 'S235 (TCVN 9986-2)', tieuChuan: 'TCVN 9986-2:2013', bang: 'B.2', nguon: 'tcvn', fu: 360, dai: [[16, 235], [40, 225], [63, 215], [100, 215]] },
    { mac: 'S275 (TCVN 9986-2)', tieuChuan: 'TCVN 9986-2:2013', bang: 'B.2', nguon: 'tcvn', fu: 410, dai: [[16, 275], [40, 265], [63, 255], [80, 245], [100, 235]] },
    { mac: 'S355 (TCVN 9986-2)', tieuChuan: 'TCVN 9986-2:2013', bang: 'B.2', nguon: 'tcvn', fu: 470, dai: [[16, 355], [40, 345], [63, 335], [80, 325], [100, 315]] },
    // Bảng B.8, B.9 – TCVN 7571-16:2017 (thép chữ H)
    { mac: 'HSGS 400', tieuChuan: 'TCVN 7571-16:2017', bang: 'B.8', nguon: 'tcvn', fu: 400, dai: [[16, 245], [40, 235]] },
    { mac: 'HSGS 490', tieuChuan: 'TCVN 7571-16:2017', bang: 'B.8', nguon: 'tcvn', fu: 490, dai: [[16, 285], [40, 275]] },
    { mac: 'HSWS 400', tieuChuan: 'TCVN 7571-16:2017', bang: 'B.9', nguon: 'tcvn', fu: 400, dai: [[16, 245], [40, 235]] },
    { mac: 'HSWS 490', tieuChuan: 'TCVN 7571-16:2017', bang: 'B.9', nguon: 'tcvn', fu: 490, dai: [[16, 325], [40, 315]] },
    { mac: 'HSWS 520', tieuChuan: 'TCVN 7571-16:2017', bang: 'B.9', nguon: 'tcvn', fu: 520, dai: [[16, 365], [40, 355]] }
  ];
  KP.data.gammaM = { tcvn: 1.05, 'nuoc-ngoai': 1.10, tam: 1.00 };
})(globalThis.KP = globalThis.KP || {});
