// Liên kết kingpost: bu lông, đinh chống cắt, đường hàn, mối nối bu lông, lực dính bám kingpost–cọc nhồi, chọc thủng theo bảng PMH.
// Công thức và số liệu bảng tra lấy đúng theo các bảng tính Excel của CC1 (1. Liên kết kingpost với sàn T1; 3. Nối kingpost bằng bu lông H350;
// 7. Kiểm tra liên kết kingpost – cọc nhồi; PMH Kiểm tra chọc thủng sàn).
(function (HAM) {
  'use strict';
  var calc = HAM.calc = HAM.calc || {};
  var CAP = ['4.6', '4.8', '5.6', '5.8', '6.6', '8.8', '10.9'];
  var FVB = { '4.6': 150, '4.8': 160, '5.6': 190, '5.8': 200, '6.6': 230, '8.8': 320, '10.9': 400 };      // MPa, TCVN 5575 bảng bu lông thường
  var FTB = { '4.6': 170, '4.8': 160, '5.6': 210, '5.8': 200, '6.6': 250, '8.8': 400, '10.9': 500 };
  var ABN = { 16: 1.57, 18: 1.92, 20: 2.45, 22: 3.03, 24: 3.52, 27: 4.59, 30: 3.6 };                     // cm², diện tích thực (theo bảng Excel)
  var QUE_HAN = { 'N 42': 1800, 'N 46': 2000, 'N 50': 2150 };                                               // daN/cm² → /10 = MPa
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var A = function (d) { return Math.PI * d * d / 4; };

  // Bu lông: nvb theo cắt, ncb theo ép mặt (nếu có fcb, tmin), ntb theo kéo; Nmin = min(cắt, ép mặt) – bảng nối; hoặc min(cắt, kéo) – bảng liên kết sàn (kieu 'kéo').
  function buLong(o) {
    var fvb = FVB[o.cap], ftb = FTB[o.cap], abn = ABN[o.d], gb = o.gb == null ? 0.9 : o.gb, nv = o.nv == null ? 1 : o.nv, A1 = A(o.d);
    if (!fvb || !abn) return { loi: 'chưa có cấp độ bền / đường kính ' + o.cap + ' / ' + o.d + ' trong bảng tra' };
    var Nvb = fvb * gb * A1 * nv * 1e-3, Ntb = ftb * abn * 100 * 1e-3, Ncb = num(o.fcb) && num(o.tmin) ? o.fcb * o.d * o.tmin * gb * 1e-3 : NaN;
    var Nmin = o.kieu === 'keo' ? Math.min(Nvb, Ntb) : Math.min(Nvb, num(Ncb) ? Ncb : Infinity);
    return { fvb: fvb, ftb: ftb, A: A1, Abn: abn * 100, Nvb: Nvb, Ntb: Ntb, Ncb: Ncb, Nmin: Nmin };
  }
  // Đinh chống cắt: EC4 (tham khảo) và TCVN (dùng để cộng với bu lông)
  function dinh(o) {
    var A1 = A(o.d), ratio = o.hsc / o.d, alpha = ratio >= 3 && ratio <= 4 ? 0.2 * ratio + 1 : 1;      // đúng như bảng Excel
    var P1 = 0.8 * o.fu * A1 / o.gv * 1e-3, P2 = 0.29 * alpha * o.d * o.d * Math.sqrt(o.fck * o.Ecm) / o.gv * 1e-3;
    var fvb = 0.38 * o.fu, ftb = 0.42 * o.fu, gb = o.gb == null ? 0.9 : o.gb, nv = o.nv == null ? 1 : o.nv;
    var Nvb = fvb * gb * A1 * nv * 1e-3, Ntb = ftb * A1 * 1e-3, Nmin = Math.min(Nvb, Ntb);
    return { A: A1, alpha: alpha, PRd1: P1, PRd2: P2, PRd: Math.min(P1, P2), fvb: fvb, ftb: ftb, Nvb: Nvb, Ntb: Ntb, Nmin: Nmin, Nss: o.n * Nmin };
  }
  // Đường hàn chu vi đinh vào kingpost
  function hanDinh(o, Nd) {
    var fwf = QUE_HAN[o.que] / 10, fws = 0.45 * o.fu, lw = Math.PI * o.d, gc = o.gc == null ? 0.9 : o.gc;
    var Awf = o.bf * o.hf * lw, Aws = o.bs * o.hf * lw, twf = Nd / Awf * 1e3, tws = Nd / Aws * 1e3;
    return { fwf: fwf, fws: fws, lw: lw, Awf: Awf, Aws: Aws, twf: twf, tws: tws, gfwf: gc * fwf, gfws: gc * fws, datF: twf <= gc * fwf, datS: tws <= gc * fws };
  }
  function lienKetSan(st) {
    var bl = buLong(Object.assign({ kieu: 'keo' }, st.bl)); if (bl.loi) return { loi: bl.loi };
    var ds = dinh(st.dinh), han = hanDinh(st.han, ds.Nmin), Nbl = st.bl.n * bl.Nmin, tong = Nbl + ds.Nss;
    return { bl: bl, Nbl: Nbl, dinh: ds, han: han, tong: tong, Nmax: st.Nmax, datTong: tong > st.Nmax, heSoSd: st.Nmax / tong, dat: tong > st.Nmax && han.datF && han.datS };
  }
  function noiCat(o) { var b = buLong(o); if (b.loi) return { loi: b.loi }; var V1 = o.V / o.n / o.gc; return { bl: b, V1: V1, dat: V1 <= b.Nmin, heSoSd: V1 / b.Nmin }; }
  function noiMomen(o) { var b = buLong(o); if (b.loi) return { loi: b.loi }; var V = o.M / o.h * 1000, V1 = V / o.n / o.gc; return { bl: b, V: V, V1: V1, dat: V1 <= b.Nmin, heSoSd: V1 / b.Nmin }; }
  // Lực dính bám kingpost – cọc nhồi: F = τ·P·L·k, τ = β·γ·Rbt; P = chu vi kingpost + chu vi quy đổi của đinh (đúng như bảng Excel)
  function dinhCoc(o) {
    var Ptong = Math.PI * o.dd * o.ld * o.nd * 20 / (o.L * 1000), Pk = o.CV + Ptong, tau = o.Rbt * o.beta * o.gamma, F = tau * Pk * o.L * 1000 * o.k / 1000;
    return { Ptong: Ptong, Pk: Pk, tau: tau, F: F, dat: o.P <= F, heSoSd: o.P / F };
  }
  // Chọc thủng theo bảng PMH: chỉ lực dọc, Fb = Rbt·um·h0 (cm → mm), um theo trường hợp 1–4
  function umPmh(ca, cx, cy, h0) { var b = 2 * cx + 2 * cy; return ca === 1 ? b + 4 * h0 : ca === 2 ? b + 2 * h0 : b + 3 * h0; }
  function chocThungPmh(o) {
    var h0 = o.h - o.a0, um = umPmh(o.ca, o.cx, o.cy, h0), Fb = o.Rbt * um * 10 * h0 * 10 / 1000;
    return { h0: h0, um: um, Fb: Fb, dat: Fb > o.P, heSoSd: o.P / Fb };
  }
  calc.lienKet = { CAP: CAP, FVB: FVB, FTB: FTB, ABN: ABN, QUE_HAN: QUE_HAN, buLong: buLong, dinh: dinh, hanDinh: hanDinh, lienKetSan: lienKetSan, noiCat: noiCat, noiMomen: noiMomen, dinhCoc: dinhCoc, umPmh: umPmh, chocThungPmh: chocThungPmh };
})(globalThis.HAM = globalThis.HAM || {});
