// TTGH1 cho dầm sàn và sàn mũ nấm theo TCVN 5574:2018 (đã đối chiếu bản scan):
//   uốn tiết diện chữ nhật / chữ T – 8.1.2.2 (31)(32), 8.1.2.3 (33)–(39);  cắt – 8.1.3 (88), (93)–(98);  chọc thủng – 8.1.6.2.1 (123)–(125) và 8.1.6.3.1 (có mô men).
// Đơn vị: mm, MPa, kN, kN·m; diện tích thép mm². Lõi thuần hàm.
(function (HAM) {
  'use strict';
  var calc = (HAM.calc = HAM.calc || {});
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var EPS_B2 = 0.0035;   // biến dạng tương đối của bê tông nén khi tác dụng ngắn hạn, bê tông nặng (6.1.4.2)

  function cuongDo(betong, thep, heSo) {
    var V = calc.vatLieu, bt = V.layBeTong(betong), st = V.layCotThep(thep), k = num(heSo) && heSo > 0 ? heSo : 1;
    return { Rb: bt.Rb * k, Rbt: bt.Rbt * k, Rs: st.Rs, Rsc: st.Rsc, Rsw: st.Rsw, Es: st.Es, Eb: bt.Eb, heSo: k };
  }
  function xiR(Rs, Es) { return 0.8 / (1 + (Rs / Es) / EPS_B2); }   // (31),(32)

  // Uốn: M (kN·m, theo độ lớn) – As: thép phía kéo, Asp: thép phía nén (mm²); bf, hf: cánh chữ T nằm phía chịu nén (tuỳ chọn)
  function uon(inp) {
    var loi = [];
    ['b', 'h', 'a0', 'a0p', 'As', 'Asp', 'M'].forEach(function (k) { if (!num(inp[k])) loi.push('thiếu ' + k); });
    if (loi.length) return { loi: loi };
    var c = cuongDo(inp.betong, inp.thep, inp.heSo), b = inp.b, h0 = inp.h - inp.a0, xR = xiR(c.Rs, c.Es), M = Math.abs(inp.M);
    var T = num(inp.bf) && num(inp.hf) && inp.bf > b && inp.hf > 0, d = '';
    var Mu, x, kieu = 'chữ nhật', bt = b;
    function chuNhat(bb) {
      var xx = (c.Rs * inp.As - c.Rsc * inp.Asp) / (c.Rb * bb);   // (35)
      var xx1 = xx, hanChe = false;
      if (xx > xR * h0) { xx = xR * h0; hanChe = true; }            // 8.1.2.3.5: x ≤ ξR·h0
      var m;
      if (xx < 2 * inp.a0p && inp.Asp > 0) { m = c.Rs * inp.As * (h0 - inp.a0p); d = 'x < 2a\' → Mu = Rs·As·(h0 − a\')'; }
      else m = c.Rb * bb * xx * (h0 - 0.5 * xx) + c.Rsc * inp.Asp * (h0 - inp.a0p);   // (34)
      return { M: m / 1e6, x: xx, x0: xx1, han: hanChe };
    }
    var r;
    if (T && c.Rs * inp.As > c.Rb * inp.bf * inp.hf + c.Rsc * inp.Asp) {   // (36) không thoả → biên vùng nén nằm trong sườn: (37),(38)
      var x2 = (c.Rs * inp.As - c.Rsc * inp.Asp - c.Rb * (inp.bf - b) * inp.hf) / (c.Rb * b);   // (38)
      var han = false; if (x2 > xR * h0) { x2 = xR * h0; han = true; }
      Mu = (c.Rb * b * x2 * (h0 - 0.5 * x2) + c.Rb * (inp.bf - b) * inp.hf * (h0 - 0.5 * inp.hf) + c.Rsc * inp.Asp * (h0 - inp.a0p)) / 1e6;   // (37)
      r = { M: Mu, x: x2, x0: x2, han: han }; kieu = 'chữ T, biên vùng nén trong sườn';
    } else { bt = T ? inp.bf : b; r = chuNhat(bt); if (T) kieu = 'chữ T, biên vùng nén trong cánh'; }
    return { loi: [], c: c, h0: h0, xiR: xR, x: r.x, xiX: r.x / h0, Mu: r.M, M: M, kieu: kieu, bTinh: bt, hanChe: r.han, ghiChu: d, heSoSd: M / r.M, dat: M <= r.M + 1e-9 };
  }

  // Cắt (Q kN): đai n nhánh Ø d bước s (mm); khi không có đai (n·d·s ≤ 0) thì Qsw = 0
  function cat(inp) {
    var loi = [];
    ['b', 'h', 'a0', 'Q'].forEach(function (k) { if (!num(inp[k])) loi.push('thiếu ' + k); });
    if (loi.length) return { loi: loi };
    var c = cuongDo(inp.betong, inp.thep, inp.heSo), h0 = inp.h - inp.a0, b = inp.b, Q = Math.abs(inp.Q) * 1000;   // N
    var co = num(inp.n) && num(inp.d) && num(inp.s) && inp.n > 0 && inp.d > 0 && inp.s > 0;
    var Asw = co ? inp.n * Math.PI * inp.d * inp.d / 4 : 0, qsw = co ? c.Rsw * Asw / inp.s : 0;   // (92)
    var Qmax = 0.3 * c.Rb * b * h0;                      // (88), φb1 = 0,3
    var cx = qsw >= 0.25 * c.Rbt * b;                    // (96)
    var Qb1 = 0.5 * c.Rbt * b * h0, Qsw1 = cx ? qsw * h0 : 0;   // (94),(95)
    var Qu = Qb1 + Qsw1, sMax = Q > 0 ? c.Rbt * b * h0 * h0 / Q : Infinity;   // (93),(98)
    var datNen = Q <= Qmax, datCat = Q <= Qu, datBuoc = !cx || !co || inp.s <= sMax * (1 + 1e-9) || Q <= Qb1;
    return { loi: [], c: c, h0: h0, Asw: Asw, qsw: qsw, coDai: co, kemDai: co && !cx, Qmax: Qmax / 1000, Qb1: Qb1 / 1000, Qsw1: Qsw1 / 1000, Qu: Qu / 1000, Q: Q / 1000, sMax: sMax,
      datNen: datNen, datCat: datCat, datBuoc: datBuoc, heSoSd: Q / Qu, dat: datNen && datCat && datBuoc };
  }

  // Chọc thủng cột / kingpost trên sàn mũ: đường bao ở 0,5h0 quanh tiết diện cột cx × cy (hình chữ nhật, đường bao khép kín)
  //   F (kN), Mx, My (kN·m); γv = 0,5 (một nửa mô men truyền bằng chọc thủng, 8.1.6.1)
  function chocThung(inp) {
    var loi = [];
    ['F', 'cx', 'cy', 'h0'].forEach(function (k) { if (!num(inp[k])) loi.push('thiếu ' + k); });
    if (loi.length) return { loi: loi };
    var c = cuongDo(inp.betong, 'CB500-V', inp.heSo), h0 = inp.h0, ax = inp.cx + h0, ay = inp.cy + h0, F = Math.abs(inp.F);   // cạnh đường bao
    var u = 2 * (ax + ay);                                              // (125): Ab = u·h0
    var Fbu = c.Rbt * u * h0 / 1000;                                    // (124)
    var Wx, Wy;
    // mô men quán tính của đường bao đối với trục qua trọng tâm (đường bao chữ nhật): Ibx = ay·... theo trục X: hai cạnh dài ax cách trục ay/2, hai cạnh ay quanh trục
    var Ix = 2 * (ax * ay * ay / 4) + 2 * (Math.pow(ay, 3) / 12), Iy = 2 * (ay * ax * ax / 4) + 2 * (Math.pow(ax, 3) / 12);
    Wx = Ix / (ay / 2); Wy = Iy / (ax / 2);
    var Mbx = c.Rbt * h0 * Wx / 1e6, Mby = c.Rbt * h0 * Wy / 1e6;        // kN·m
    var gv = num(inp.gammaV) ? inp.gammaV : 0.5, Mx = Math.abs(inp.Mx || 0), My = Math.abs(inp.My || 0);
    var k1 = F / Fbu, kx = gv * Mx / Mbx, ky = gv * My / Mby, tong = k1 + kx + ky;
    return { loi: [], c: c, u: u, ax: ax, ay: ay, Fbu: Fbu, Wx: Wx, Wy: Wy, Mbx: Mbx, Mby: Mby, gammaV: gv, kF: k1, kMx: kx, kMy: ky, heSoSd: tong, soF: F / Fbu, datF: F <= Fbu, dat: tong <= 1 };
  }

  calc.ttgh1 = { uon: uon, cat: cat, chocThung: chocThung, xiR: xiR, cuongDo: cuongDo, EPS_B2: EPS_B2 };
})(globalThis.HAM = globalThis.HAM || {});
