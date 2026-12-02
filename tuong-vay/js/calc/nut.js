// Kiểm tra nứt tường vây (dải 1 m) theo TCVN 5574:2018 mục 8.2.2 – dựng lại từng cột của sheet "Kiểm tra nứt TCVN 2018".
//   Mcrc = Wpl·Rbt,ser ± N·ex (158, 159);   σs theo (172);   Ls theo (174);   ψs theo (175);   acrc,i theo (166);
//   acrc ngắn hạn = acrc,1 + acrc,2 − acrc,3 (157), dài hạn = acrc,1 (156).
//   Quy ước dấu: N dương = nén (như cột "N toàn phần TCVN" của Excel), M ≥ 0 là mô men uốn kéo mặt đang xét.
(function (TV) {
  'use strict';
  TV.calc = TV.calc || {};

  // sec: { b, h, abv, asp (mm), Es, Eb, EbNut, RbSer, RbtSer, RsSer, beta, phi2, phi3, phi1Dai, phi1Ngan, epsRed }
  // keo / nen: kết quả lopThep của mặt chịu kéo / mặt chịu nén;   M, Mdh (kN·m/m), N, Ndh (kN/m, nén dương)
  function nutMotMatCat(sec, keo, nen, M, Mdh, N, Ndh) {
    var b = sec.b, h = sec.h, Es = sec.Es;
    var AK = keo.As, AL = nen.As, AM = keo.a, AN = nen.As ? nen.a : 0, AO = keo.ds;
    var r = { M: M, Mdh: Mdh, N: N, Ndh: Ndh, As: AK, Asn: AL, a: AM, an: AN, ds: AO };
    if (!(AK > 0)) { r.loi = 'Mặt chịu kéo chưa có cốt thép'; r.ketLuan = 'THIẾU THÉP'; return r; }
    var AP = h - AM;                                                      // h0
    var AQ = Es / sec.EbNut;                                              // α = Es/Eb (8.2.2.2.5)
    var AR = b * h + AQ * (AK + AL);                                      // Ared
    var AS = (b * h * h / 2 + AQ * (AK * AM + AL * (h - AN))) / AR;       // yt từ thớ chịu kéo
    var AT = b * Math.pow(h, 3) / 12 + b * h * Math.pow(h / 2 - AS, 2) + AQ * (AK * Math.pow(AS - AM, 2) + AL * Math.pow(h - AN - AS, 2));
    var AU = AT / AS, AV = sec.beta * AU, AW = AU / AR;                   // Wred, Wpl = γ·Wred, ex
    var Mcrc = Math.max(0, (sec.RbtSer * AV + N * 1000 * AW) / 1e6);
    var McrcDh = Math.max(0, (sec.RbtSer * AV + Ndh * 1000 * AW) / 1e6);
    r.Mcrc = Mcrc; r.McrcDh = McrcDh; r.Wred = AU; r.Wpl = AV; r.ex = AW; r.trangThai = M <= Mcrc ? 'Không nứt' : 'Nứt';
    var BA = Math.min(Math.max(AS, 2 * AM), 0.5 * h), BB = b * BA;        // Abt (174)
    var Ls = Math.max(10 * AO, 100, Math.min(0.5 * BB / AK * AO, 40 * AO, 400));
    r.Ls = Ls;
    var as = Es / (sec.RbSer / sec.epsRed);                                // αs1 = Es/Eb,red (168, 169)
    var mu = AK / (b * AP), mun = AL / (b * AP);
    var xM = AP * (Math.sqrt(Math.pow(mu * as + mun * as, 2) + 2 * (mu * as + mun * as * AN / AP)) - (mu * as + mun * as));   // (196)
    r.xM = xM; r.alphaS = as;
    function vung(m, n) {                                                 // trạng thái nứt dưới (m, n): xm (199), Ared, Ired, σs (172)
      if (!m) return null;
      var xm = Math.max(1, Math.min(AP - 1, xM + AT * (n * 1000) / (AR * (m * 1e6))));
      var A = b * xm + as * (AK + AL);
      var I = b * Math.pow(xm, 3) / 3 + as * (AK * Math.pow(AP - xm, 2) + AL * Math.pow(xm - AN, 2));
      var sg = (!I || !A) ? 0 : Math.max(0, Math.min(sec.RsSer, (m * 1e6 * (AP - xm) / I - n * 1000 / A) * as));
      return { xm: xm, Ared: A, Ired: I, sigma: sg };
    }
    var tp = vung(M, N);                                                  // toàn phần – ngắn hạn
    var dhNgan = Mdh ? vung(Mdh, Ndh) : null;                             // dài hạn (mô men thường xuyên) – ngắn hạn
    var cr = Mcrc > 0 ? vung(Mcrc, N) : null, crDh = McrcDh > 0 ? vung(McrcDh, Ndh) : null;
    var sigTP = tp ? tp.sigma : 0, sigDH = dhNgan ? dhNgan.sigma : 0;
    var psiTP = (!M || M <= Mcrc || sigTP <= 0) ? 0 : Math.max(0, Math.min(1, 1 - 0.8 * (cr ? cr.sigma : 0) / sigTP));
    var psiDH = (!Mdh || Mdh <= McrcDh || sigDH <= 0) ? 0 : Math.max(0, Math.min(1, 1 - 0.8 * (crDh ? crDh.sigma : 0) / sigDH));
    var k2 = sec.phi2 * sec.phi3;
    var a2 = 1 * k2 * psiTP * sigTP / Es * Ls;                            // acrc,2: toàn tải, ngắn hạn, φ1 = 1
    var a3 = Mdh ? 1 * k2 * psiDH * sigDH / Es * Ls : 0;                   // acrc,3: tải thường xuyên, ngắn hạn, φ1 = 1
    var a1 = Mdh ? sec.phi1Dai * k2 * psiDH * sigDH / Es * Ls : 0;        // acrc,1: tải thường xuyên, dài hạn, φ1 = 1,4
    r.sigma = sigTP; r.psi = psiTP; r.a2 = a2; r.sigmaDh = sigDH; r.psiDh = psiDH; r.a3 = a3; r.a1 = a1;
    r.aNgan = Math.max(0, a1 + a2 - a3); r.aDai = a1;
    r.ketLuan = M <= Mcrc ? 'OK' : (r.aNgan <= sec.aNganCho && r.aDai <= sec.aDaiCho ? 'OK' : 'NOT OK');
    r.khongNut = M <= Mcrc;
    r.xmTP = tp ? tp.xm : null;
    return r;
  }

  TV.calc.nutMotMatCat = nutMotMatCat;
})(globalThis.TV = globalThis.TV || {});
