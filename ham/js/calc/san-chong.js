// Bài tính cho bước "sàn làm chống": độ cứng EA tương đương của sàn (từ mô hình ETABS) và tải trọng xe thi công quy đổi.
(function (HAM) {
  'use strict';
  var calc = (HAM.calc = HAM.calc || {});
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  // Độ cứng EA = N·L/Δ  (N kN/m áp lực giả định, L m chiều dài tương đương, Δ m chuyển vị ngang); γ: hệ số giảm cứng do bê tông chưa đủ tuổi.
  // delta: [Δ1, Δ2] (mm) – các thành phần chuyển vị cộng lại (hai phía / hai đoạn); hoặc 1 số.
  function doCungSan(inp) {
    var N = inp.N, L = inp.L, ds = [].concat(inp.delta), gamma = num(inp.gamma) ? inp.gamma : 1;
    var loi = [];
    if (!num(N) || N <= 0) loi.push('Nhập áp lực giả định N > 0');
    if (!num(L) || L <= 0) loi.push('Nhập chiều dài tương đương L > 0');
    if (!ds.length || ds.some(function (d) { return !num(d); })) loi.push('Nhập chuyển vị Δ từ mô hình ETABS');
    var tong = ds.reduce(function (a, b) { return a + b; }, 0);
    if (!loi.length && tong <= 0) loi.push('Tổng chuyển vị Δ phải > 0');
    if (loi.length) return { loi: loi };
    var EA = N * L / (tong / 1000);
    return { loi: [], delta: tong, EA: EA, gamma: gamma, gammaEA: gamma * EA };
  }

  // Quy đổi tải xe thành tải phân bố đều: q = (W1+W2)·γQ / (L·B)
  function taiXe(xe, gammaQ) {
    var g = num(gammaQ) ? gammaQ : 1.3;
    var S = xe.L * xe.B, W = (xe.W1 + xe.W2) * g;
    return { S: S, W: W, q: W / S };
  }
  calc.doCungSan = doCungSan; calc.taiXe = taiXe;
})(globalThis.HAM = globalThis.HAM || {});
