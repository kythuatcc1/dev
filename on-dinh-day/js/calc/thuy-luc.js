// Ổn định đáy hố đào do nước ngầm – chuyển từ file Excel "SAND BOILING" của CC1 (các sheet SAND BOILING 1-1 / 2-2 / 2-3,
// UPHEAVAL, Kt day troi ho dao). Hàm thuần, không đụng giao diện.
//
// Quy ước: cao độ (m) tăng lên trên, mặt đất = 0 nên cao độ dưới đất âm (đúng như Excel). γ, γ' (kN/m³). FS = hệ số an toàn.
//   dongTham      : Δh, đường thấm L, gradient i = Δh / L                      (Excel: "Tính toán Gradient")
//   catSoiEC7     : EN 1997-1 (Eurocode 7) – HYD: γG,dst·γw·i·d ≤ γG,stb·(γ'·d + γ·d')   (Excel ghi nhầm "Eurocode 2")
//   gradientToiHan: i_cr = (Gs − 1)/(1 + e), FS = i_cr / i
//   terzaghi      : FS = 2·γ'·Ld / (γw·hw)  (khối đất rộng D/2 sát tường)
//   bungNen       : đẩy trồi do nước có áp dưới lớp cách nước: F = Σ(γi·hi) / (γw·hw)
//   xoiNgam       : lưới thấm → lưu lượng, áp lực nước lỗ rỗng tại chân tường, F = γ'·D / uD ; Ks = 2γ'D/(γw·hw)
//   heSoDongDeu   : Cu = D60 / D10
// Chế độ 'excel' tái hiện đúng file (ô D45: γ phần đất trên mực nước hạ lấy bằng γ'); chế độ 'hieu-chinh' (mặc định)
// dùng γ tự nhiên cho phần đất đó – người dùng đã đồng ý sửa (03/12/2026).
(function (OD) {
  'use strict';
  OD.calc = OD.calc || {};

  var GAMMA_W = 10;
  function so(v) { return typeof v === 'number' && isFinite(v); }

  // ---------- Dòng thấm ----------
  // h: { chanTuong, daiHo, mnnNgoai, mnnTrong, bienThamNgoai (mặc định = mnnNgoai) }
  function dongTham(h) {
    var loi = [];
    var bt = so(h.bienThamNgoai) ? h.bienThamNgoai : h.mnnNgoai;
    ['chanTuong', 'daiHo', 'mnnNgoai', 'mnnTrong'].forEach(function (k) { if (!so(h[k])) loi.push('Thiếu ' + k); });
    if (loi.length) return { loi: loi };
    var dh = h.mnnNgoai - h.mnnTrong;
    var L = (bt - h.chanTuong) + (h.mnnTrong - h.chanTuong);
    if (dh <= 0) loi.push('MNN ngoài tường phải cao hơn MNN trong hố đào.');
    if (L <= 0) loi.push('Chiều dài đường thấm ≤ 0: kiểm tra cao độ chân tường.');
    var kq = { dh: dh, L: L, i: L > 0 ? dh / L : NaN, ld: h.daiHo - h.chanTuong, loi: loi };
    if (h.chanTuong >= h.daiHo) kq.loi.push('Chân tường phải thấp hơn đáy hố đào.');
    return kq;
  }

  // ---------- Cát sôi – Eurocode 7 (HYD) ----------
  // dat: { gamma, gammaTren (tuỳ chọn) } ; heSo: { dst, stb } ; cheDo
  function catSoiEC7(h, dt, dat, heSo, cheDo, gammaW) {
    var gw = so(gammaW) ? gammaW : GAMMA_W, canhBao = [];
    var d = h.mnnTrong - h.chanTuong;                // chiều cao khối đất từ chân tường lên MNN trong hố
    var dp = h.daiHo - h.mnnTrong;                    // d': từ MNN trong hố lên đáy hố
    if (dp < 0) { canhBao.push('MNN trong hố cao hơn đáy hố đào: coi d\' = 0 và d lấy đến đáy hố.'); d = h.daiHo - h.chanTuong; dp = 0; }
    var gP = dat.gamma - gw;                          // γ'
    var gTren = cheDo === 'excel' ? gP : dat.gamma;   // Excel ô D45: = γ'
    var dstF = heSo.dst * gw * dt.i * d, stbF = heSo.stb * (gP * d + gTren * dp);
    var fs = (gP * d + gTren * dp) / (gw * dt.i * d);
    return { d: d, dp: dp, gammaP: gP, gammaTren: gTren, dstF: dstF, stbF: stbF, fs: fs, fsYc: heSo.dst / heSo.stb,
      dat: stbF >= dstF, canhBao: canhBao };
  }

  // ---------- Gradient thủy lực tới hạn ----------
  function gradientToiHan(dt, dat, fsYc) {
    var icr = (dat.Gs - 1) / (1 + dat.e), fs = icr / dt.i;
    return { icr: icr, fs: fs, fsYc: fsYc, dat: fs > fsYc };
  }

  // ---------- Terzaghi ----------
  function terzaghi(h, dt, dat, fsYc, gammaW) {
    var gw = so(gammaW) ? gammaW : GAMMA_W;
    var fs = 2 * (dat.gamma - gw) * dt.ld / (gw * dt.dh);
    return { ld: dt.ld, hw: dt.dh, fs: fs, fsYc: fsYc, dat: fs > fsYc };
  }

  // ---------- Bùng nền (đẩy trồi do nước có áp) ----------
  // b: { dayLop, lop: [{ ten, cotDay, gamma }] } ; lớp xếp từ trên xuống DƯỚI ĐÁY HỐ (đỉnh lớp 1 = đáy hố)
  function bungNen(h, b, fsYc, gammaW) {
    var gw = so(gammaW) ? gammaW : GAMMA_W, loi = [], lop = [], top = h.daiHo, tong = 0;
    (b.lop || []).forEach(function (l) {
      var day = Math.max(l.cotDay, b.dayLop), hi = top - day;
      if (hi > 0) { lop.push({ ten: l.ten, h: hi, gamma: l.gamma, w: hi * l.gamma, top: top, day: day }); tong += hi * l.gamma; top = day; }
      else if (l.cotDay < top) top = Math.min(top, l.cotDay);
    });
    if (top > b.dayLop + 1e-9) loi.push('Các lớp đất chưa phủ tới đáy lớp cách nước (' + b.dayLop + ' m): còn thiếu ' + (top - b.dayLop).toFixed(2) + ' m.');
    var hw = h.mnnNgoai - b.dayLop;
    if (hw <= 0) loi.push('Cột nước hw ≤ 0.');
    var F = tong / (gw * hw);
    return { lop: lop, hw: hw, tong: tong, F: F, fs: F, fsYc: fsYc, dat: F >= fsYc, loi: loi };
  }

  // ---------- Xói ngầm tại chân tường (lưới thấm) ----------
  // x: { Nf, Ne, n, k (m/s), gammaP, haMNN, bienKhongTham }
  function xoiNgam(h, x, fsYc, gammaW) {
    var gw = so(gammaW) ? gammaW : GAMMA_W, loi = [];
    var dh = h.mnnNgoai - x.haMNN;
    var q = x.k * dh * x.Nf / x.Ne;
    var HAB = h.mnnNgoai - x.bienKhongTham;
    var dH0 = dh / x.Ne, dHD = x.n * dH0;
    var zD = h.chanTuong - x.bienKhongTham;
    var hD = HAB - dHD - zD;
    var D = x.haMNN - h.chanTuong;
    var dhD = hD - D;
    var uD = gw * dhD, W = x.gammaP * D;
    if (D <= 0) loi.push('Chân tường phải thấp hơn MNN hạ trong hố.');
    if (x.n > x.Ne) loi.push('Số đường đẳng thế đi qua n lớn hơn Ne.');
    var F = W / uD, Ks = 2 * x.gammaP * D / (dh * gw);
    return { dh: dh, q: q, qGio: q * 3600, HAB: HAB, dH0: dH0, dHD: dHD, hD: hD, dhD: dhD, uD: uD, D: D, W: W, F: F, Ks: Ks,
      fsYc: fsYc, dat: F > fsYc, datKs: Ks > fsYc, loi: loi };
  }

  function heSoDongDeu(d60, d10) { return d10 > 0 ? d60 / d10 : NaN; }

  OD.calc.thuyLuc = { GAMMA_W: GAMMA_W, dongTham: dongTham, catSoiEC7: catSoiEC7, gradientToiHan: gradientToiHan,
    terzaghi: terzaghi, bungNen: bungNen, xoiNgam: xoiNgam, heSoDongDeu: heSoDongDeu };
})(globalThis.OD = globalThis.OD || {});
