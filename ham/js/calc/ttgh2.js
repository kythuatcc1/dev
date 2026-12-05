// TTGH2 cho cấu kiện chịu uốn theo TCVN 5574:2018 (mục 8.2): hình thành và bề rộng vết nứt; độ cong và độ võng dầm hai đầu ngàm.
// Lõi thuần hàm. Công thức theo bảng tính CC1 ("Tinh nut theo 5574-2018.xlsx", "Tinh vong cho dam 2 dau ngam.xlsm") và chỉ dẫn của Đào Hà Thiệp.
// cheDo 'excel': lặp lại đúng bảng tính (kể cả các điểm nghi sai, liệt kê ở HAM.calc.ttgh2.ghiChu).
// cheDo 'hieu-chinh' (mặc định): sửa các điểm đó. Đơn vị: mm, MPa, kN, kN·m; (1/r) tính theo 1/m.
(function (HAM) {
  'use strict';
  var calc = (HAM.calc = HAM.calc || {}), VL = function () { return calc.vatLieu; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var dien = function (n, d) { return n * Math.PI * Math.pow(d / 10, 2) / 4; };   // cm²

  var GHI_CHU = [
    'Bảng tính nứt (ô B16): yt dùng As theo cm² nhưng cộng với số hạng theo mm² (thiếu ×100) nên yt, Ired của Mcrc lệch nhẹ.',
    'Bảng tính võng (hàng 47, 53): vị trí thép kéo / nén bị hoán đổi khi tính yt, St,red; Ired (hàng 48) lại dùng vị trí khác – chỉ lộ ra khi a0 ≠ a\'0 hoặc As ≠ A\'s.',
    'Bảng tính võng (DATA!B34): εb1,red của độ ẩm 40–75% ghi 0,0048 (đó là εb2); Bảng 9 TCVN 5574:2018 cho 0,0028.',
    'Bảng tính võng (hàng 86): nhánh "không nứt" lấy (1/r)3 của nhánh nứt (hàng 78) thay vì (1/r)1 của nhánh không nứt (hàng 81) – chỉ ảnh hưởng tiết diện không nứt.',
    'Bảng tính nứt: ψs luôn = 1 khi đã nứt (công thức 1 − 0,8·Mcrc/M viết ngược điều kiện); TCVN 5574:2018 8.2.2.3.4 cho phép ψs = 1 trước, nếu không đạt thì tính lại theo (176) – chế độ hiệu chỉnh làm đúng như vậy.',
    'Bảng tính nứt: nhãn kết luận "ngắn hạn / dài hạn" ở ô A67, A70 bị đảo; phần mềm dùng nhãn đúng (dài hạn: acrc1 ≤ 0,3; ngắn hạn: acrc1 + acrc2 − acrc3 ≤ 0,4).'
  ];

  // ---------- NỨT ----------
  function nut(inp) {
    var excel = inp.cheDo === 'excel', loi = [];
    var need = ['b', 'h', 'a0', 'a0p', 'Mtt', 'Mht'];
    need.forEach(function (k) { if (!num(inp[k])) loi.push('Thiếu ' + k); });
    ['As', 'Asp'].forEach(function (k) { if (!inp[k] || !num(inp[k].n) || !num(inp[k].d) || inp[k].n < 0) loi.push('Thiếu ' + k); });
    if (loi.length) return { loi: loi };
    var bt = VL().layBeTong(inp.betong), st = VL().layCotThep(inp.thep);
    if (num(inp.kSer) && inp.kSer > 0 && inp.kSer !== 1) bt = Object.assign({}, bt, { Rbser: bt.Rbser * inp.kSer, Rbtser: bt.Rbtser * inp.kSer });   // giảm cường độ tiêu chuẩn (bê tông chưa đủ tuổi)
    var b = inp.b, h = inp.h, a01 = inp.a0, a02 = inp.a0p, h01 = h - a01, h02 = h - a02;
    var As1 = dien(inp.As.n, inp.As.d), As2 = dien(inp.Asp.n, inp.Asp.d);   // cm²
    var ds = Math.max(inp.As.d, inp.Asp.d), alpha = st.Es / bt.Eb;
    var psi = num(inp.psi) ? inp.psi : 0.3, gam = num(inp.gamma) ? inp.gamma : 1.3;
    var phi1d = num(inp.phi1Dai) ? inp.phi1Dai : 1.4, phi2 = num(inp.phi2) ? inp.phi2 : 0.5, phi3 = num(inp.phi3) ? inp.phi3 : 1, psis = num(inp.psis) ? inp.psis : 1;
    var lim = { dai: num(inp.acrcDai) ? inp.acrcDai : 0.3, ngan: num(inp.acrcNgan) ? inp.acrcNgan : 0.4 };

    // tiết diện quy đổi chưa nứt
    var k = excel ? 1 : 100;   // 'excel': As (cm²) cộng thẳng với số hạng mm² trong yt
    var yt = (b * h * h / 2 + alpha * As2 * k * a02 + alpha * As1 * k * h01) / (b * h + alpha * As2 * k + As1 * alpha * k);
    var Ired = (b * h * h * h / 12 + b * h * Math.pow(h / 2 - yt, 2) + alpha * As1 * 100 * Math.pow(h01 - yt, 2) + alpha * As2 * 100 * Math.pow(yt - a02, 2)) / 1e12;
    var Ared = (b * h + alpha * As1 * 100 + alpha * As2 * 100) / 1e6;
    var Stred = (b * h * h / 2 + alpha * As1 * 100 * a01 + alpha * As2 * 100 * (h - a02)) / 1e9;
    var Mcrc = gam * Ared * Ired * bt.Rbtser * 1000 / Stred;

    var M1 = inp.Mtt + psi * inp.Mht, M2 = inp.Mtt + inp.Mht, M3 = M1;
    var as1 = 0.0015 * st.Es / bt.Rbser;
    var mus = As1 * 100 / (b * h01), mus2 = As2 * 100 / (b * h02);
    var yc = h01 * (Math.sqrt(Math.pow(mus * as1 + mus2 * as1, 2) + 2 * (mus * as1 + mus2 * as1 * a02 / h01)) - (mus * as1 + mus2 * as1));
    var hbt = Math.min(Math.max(h - yc, 2 * a01), 0.5 * h), Abt = b * hbt;
    var Ls = Math.min(Math.min(40 * ds, 400), Math.max(Math.max(10 * ds, 100), Abt * ds * 0.5 / (As1 * 100))) / 1000;   // m
    var IredNut = (b * Math.pow(yc, 3) / 3 + As1 * 100 * as1 * Math.pow(h01 - yc, 2) + As2 * 100 * as1 * Math.pow(yc - a02, 2)) / 1e12;
    var khongNut = Mcrc >= M2;

    // ψs theo 8.2.2.3.4: bước 1 lấy ψs = 1 (được phép); nếu không đạt giới hạn (điều kiện 153) thì tính lại với ψs theo (176) = 1 − 0,8·Mcrc/M (chịu uốn).
    // 'excel': giữ đúng bảng tính (ψs = 1 khi đã nứt, không bước 2).
    function acr(M, phi1, tinhLai) {
      var psiS = tinhLai && Mcrc < M ? 1 - 0.8 * Mcrc / M : 1;
      var sigma = M * (h01 - yc) / 1000 * as1 / IredNut;   // kPa
      return { M: M, phi1: phi1, psis: psiS, sigma: sigma, a: khongNut ? 0 : phi1 * phi2 * phi3 * psiS * Ls * sigma / (st.Es * 1000) * 1000 };
    }
    function bo(tl) { var c1 = acr(M1, phi1d, tl), c2 = acr(M2, 1, tl), c3 = acr(M3, 1, tl); return { c1: c1, c2: c2, c3: c3, aDai: c1.a, aNgan: c1.a + c2.a - c3.a }; }
    var r1 = bo(false), r = r1, tinhLaiDai = false, tinhLaiNgan = false;
    if (!excel && !khongNut && !num(inp.psis)) {
      var r2 = bo(true);
      tinhLaiDai = inp.psi176 || r1.aDai > lim.dai; tinhLaiNgan = inp.psi176 || r1.aNgan > lim.ngan;   // psi176: luôn dùng ψs theo (176)
      r = { c1: tinhLaiDai || tinhLaiNgan ? r2.c1 : r1.c1, c2: tinhLaiNgan ? r2.c2 : r1.c2, c3: tinhLaiNgan ? r2.c3 : r1.c3,
            aDai: tinhLaiDai ? r2.aDai : r1.aDai, aNgan: tinhLaiNgan ? r2.aNgan : r1.aNgan };
    }
    var c1 = r.c1, c2 = r.c2, c3 = r.c3, aDai = r.aDai, aNgan = r.aNgan;
    return {
      loi: [], cheDo: inp.cheDo || 'hieu-chinh', bt: bt, st: st, alpha: alpha, As1: As1, As2: As2, h01: h01, h02: h02, yt: yt, Ired: Ired, Ared: Ared, Stred: Stred, Mcrc: Mcrc,
      M1: M1, M2: M2, M3: M3, as1: as1, mus: mus, mus2: mus2, yc: yc, hbt: hbt, Abt: Abt, Ls: Ls, IredNut: IredNut, khongNut: khongNut,
      acrc1: c1, acrc2: c2, acrc3: c3, aDai: aDai, aNgan: aNgan, gioiHanDai: lim.dai, gioiHanNgan: lim.ngan,
      aDaiPsi1: r1.aDai, aNganPsi1: r1.aNgan, tinhLaiPsiDai: tinhLaiDai, tinhLaiPsiNgan: tinhLaiNgan,
      datDai: aDai <= lim.dai, datNgan: aNgan <= lim.ngan, dat: aDai <= lim.dai && aNgan <= lim.ngan
    };
  }

  // ---------- VÕNG dầm hai đầu ngàm: 7 tiết diện (Sup,L; 1-1…5-5; Sup,R) ----------
  // tietDien[i] = { ten, Mtt, Mht, a0, a0p, As: {n,d}, Asp: {n,d} }   (As = thép phía chịu kéo ở tiết diện đó)
  function curvTietDien(td, g, cheDo) {
    var excel = cheDo === 'excel', bt = g.bt, st = g.st, b = g.b, h = g.h, alpha = g.alpha;
    var a0 = td.a0, a0p = td.a0p, h0 = h - a0, h0p = h - a0p;   // theo bảng tính: h0 = h − a0
    var As = dien(td.As.n, td.As.d), Asp = dien(td.Asp.n, td.Asp.d);
    var mu = As / (h0 * b / 100), mup = Asp / (h0p * b / 100);
    // yt, Ired, St,red (chưa nứt). 'excel': hoán đổi vị trí thép khi tính yt và St,red (và Ired dùng cách khác)
    var num_, yt, Stred;
    if (excel) { num_ = b * h * h / 2 + alpha * As * a0p * 100 + alpha * Asp * h0 * 100; }
    else { num_ = b * h * h / 2 + alpha * As * a0 * 100 + alpha * Asp * (h - a0p) * 100; }
    var den = b * h + alpha * As * 100 + alpha * Asp * 100;
    yt = num_ / den; Stred = num_ / 1e9;
    var Ired = excel
      ? (b * h * h * h / 12 + b * h * Math.pow(h / 2 - yt, 2) + alpha * (As * 100 * Math.pow(h0 - yt, 2)) + alpha * (Asp * 100 * Math.pow(yt - a0p, 2))) / 1e12
      : (b * h * h * h / 12 + b * h * Math.pow(h / 2 - yt, 2) + alpha * As * 100 * Math.pow(yt - a0, 2) + alpha * Asp * 100 * Math.pow(h - a0p - yt, 2)) / 1e12;
    var Ared = (b * h + alpha * As * 100 + alpha * Asp * 100) / 1e6;
    var Mcrc = 1.3 * Ired * Ared * bt.Rbtser * 1000 / Stred;
    var M = td.Mtt + td.Mht, Mdh = td.Mtt + g.psi * td.Mht, Mnh = td.Mht * (1 - g.psi);
    var nut = Math.abs(Mcrc) <= Math.abs(M);

    function ycOf(a1, a2) { return h0 * (Math.sqrt(Math.pow(mu * a2 + mup * a1, 2) + 2 * (mu * a2 + mup * a1 * a0p / h0)) - (mu * a2 + mup * a1)); }
    function iNut(yc, a1, a2) { return (b * Math.pow(yc, 3) / 3 + As * 100 * a1 * Math.pow(h0 - yc, 2) + Asp * 100 * a2 * Math.pow(yc - a0p, 2)) / 1e12; }
    // (1/r)1, (1/r)2: α = 0,0015Es/Rb,ser; Eb1 = Rb,ser/0,0015
    var aNgan = st.Es * 0.0015 / bt.Rbser, EbNgan = bt.Rbser / 0.0015;
    var yc1 = ycOf(aNgan, aNgan), I1 = iNut(yc1, aNgan, aNgan), D1 = EbNgan * I1 * 1000;
    var r1 = M / D1, r2 = Mdh / D1;
    // (1/r)3: dài hạn: α = Es·εb1,red/Rb,ser; Eb1 = Rb,ser/εb1,red
    var eps = g.epsDai, aDai = st.Es * eps / bt.Rbser, EbDai = bt.Rbser / eps;
    var yc3 = ycOf(aDai, aDai), I3 = iNut(yc3, aDai, aDai), D3 = EbDai * I3 * 1000, r3 = Mdh / D3;
    // nhánh không nứt
    var D81 = 0.85 * bt.Eb * Ired * 1000, r81 = Mnh / D81;
    var D85 = bt.Eb / (1 + g.phiCr) * Ired * 1000, r85 = Mdh / D85;
    var r = nut ? r1 - r2 + r3 : (excel ? r3 + r85 : r81 + r85);
    return { ten: td.ten, Mtt: td.Mtt, Mht: td.Mht, M: M, As: As, Asp: Asp, h0: h0, yt: yt, Ired: Ired, Ared: Ared, Stred: Stred, Mcrc: Mcrc, nut: nut,
      yc1: yc1, yc3: yc3, r1: r1, r2: r2, r3: r3, r81: r81, r85: r85, r: r };
  }

  function vong(inp) {
    var loi = [];
    if (!num(inp.b) || !num(inp.h) || inp.b <= 0 || inp.h <= 0) loi.push('Nhập b, h');
    if (!num(inp.L) || inp.L <= 0) loi.push('Nhập nhịp dầm L');
    if (!inp.tietDien || inp.tietDien.length !== 7) loi.push('Cần đủ 7 tiết diện (gối trái, 1-1…5-5, gối phải)');
    else inp.tietDien.forEach(function (t, i) {
      ['Mtt', 'Mht', 'a0', 'a0p'].forEach(function (k) { if (!num(t[k])) loi.push('Tiết diện ' + (i + 1) + ': thiếu ' + k); });
      ['As', 'Asp'].forEach(function (k) { if (!t[k] || !num(t[k].n) || !num(t[k].d)) loi.push('Tiết diện ' + (i + 1) + ': thiếu ' + k); });
    });
    if (loi.length) return { loi: loi };
    var cheDo = inp.cheDo === 'excel' ? 'excel' : 'hieu-chinh', V = VL();
    var bt = V.layBeTong(inp.betong), st = V.layCotThep(inp.thep);
    var g = { bt: bt, st: st, b: inp.b, h: inp.h, alpha: st.Es / bt.Eb, psi: num(inp.psi) ? inp.psi : 0.3, doAm: inp.doAm || 'Lớn hơn 75' };
    g.epsDai = V.epsNen(g.doAm, cheDo); g.phiCr = V.phiCr(g.doAm, inp.betong);
    var ds = inp.tietDien.map(function (t) { return curvTietDien(t, g, cheDo); });
    var r = ds.map(function (d) { return d.r; });
    var f = inp.L * inp.L * 1000 * (r[0] + r[6] + 6 * (r[1] + r[5] + 2 * (r[2] + r[4])) + 16 * r[3]) / 432;   // mm
    var x = V.fuTheoNhip(inp.L), fu = inp.L / x * 1000;
    return { loi: [], cheDo: cheDo, bt: bt, st: st, psi: g.psi, doAm: g.doAm, epsDai: g.epsDai, phiCr: g.phiCr, tietDien: ds, f: f, fu: fu, xFu: x, dat: Math.abs(f) <= fu };
  }

  calc.ttgh2 = { nut: nut, vong: vong, curvTietDien: curvTietDien, ghiChu: GHI_CHU, dienTich: dien };
})(globalThis.HAM = globalThis.HAM || {});
