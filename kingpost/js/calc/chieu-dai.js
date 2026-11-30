// Chiều dài tính toán kingpost theo từng giai đoạn đào – sheet "Thong so tinh toan" khối A, C, D, E, F, G
// (macro CapNhatBangKiemTra của Excel CC1).
//   Giai đoạn s (s = 1 … n−1, n = số cốt sàn): đã có sàn 1…s, đào tới cốt sàn s+1 − "đào sâu thêm".
//   Đoạn hở = từ đáy dầm sàn s xuống đáy đào: L = cote_s − đáy đào − hDầm_s.
//   Ngàm tương đương trong đất (TCVN 10304:2025 Phụ lục A): αε = (k·bp/(γc·E·I))^(1/5), lε = 2/αε;
//     bp = 1,5d + 0,5 (d < 0,8 m) | d + 1 (d ≥ 0,8 m); k: lượt 1 lấy lớp tại đáy đào, lượt 2 lấy trung bình
//     theo chiều dày lớp trong vùng hk = max(lε-x, lε-y) lượt 1 (như Excel).
//     γc mặc định 1 (SP 24.13330 bản sửa đổi: γcz = 1 cho cọc đứng riêng; TCVN 10304:2014 cũ ghi γc = 3).
//   Giai đoạn cuối: lặp theo từng chiều dày đài; đáy đào = cote_n − (đài + bê tông lót);
//     tuỳ chọn giaiDoanCuoi = 'ngam-coc' (mặc định, như Excel: chân kingpost ngàm vào cọc nhồi, lε = 0)
//     hoặc 'trong-dat' (vẫn cộng lε theo k tại đáy đào).
//   L0 = L + lε ; Ltt = μ·L0 (μ theo Bảng 31 TCVN 5575:2024 hoặc bộ "Thực hành").
// Đơn vị: m, kN, kN/m², kN/m⁴; I (m⁴), d (m).
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  var MU = {
    'Hai đầu khớp': [1, 1],
    'Một đầu ngàm - một đầu khớp': [0.7, 0.8],
    'Hai đầu ngàm': [0.5, 0.65],
    'Một đầu ngàm - một đầu tự do': [2, 2.1]
  };
  var LK_MAC_DINH = 'Một đầu ngàm - một đầu khớp';

  function bp(d) { return d >= 0.8 ? d + 1 : 1.5 * d + 0.5; }

  // k của lớp chứa cao độ z (đỉnh ≥ z > đáy); nhiều lớp thoả thì lấy lớp sau cùng (như LOOKUP(2,1/…) của Excel)
  function kTaiCaoDo(lop, z) {
    var k = 0;
    lop.forEach(function (l) { if (l.dinh >= z && l.day < z) k = l.k; });
    return k;
  }

  function alphaE(k, d, I, E, gammaC) { return Math.pow(k * bp(d) / ((gammaC || 1) * E * I), 1 / 5); }

  // Một trường hợp đáy đào (một dòng khối D)
  function truongHopDao(ten, z, g, kTay) {
    var td = g.tdAlpha, gc = g.gammaC || 1;
    var k1 = kTaiCaoDo(g.lop, z);
    var aX1 = alphaE(k1, td.dX, td.Ix, g.E, gc), aY1 = alphaE(k1, td.dY, td.Iy, g.E, gc);
    var hk = Math.max(2 / aX1, 2 / aY1);
    var tong = 0, tongKL = 0;
    g.lop.forEach(function (l) {
      var li = Math.max(0, Math.min(l.dinh, z) - Math.max(l.day, z - hk));
      tong += li; tongKL += l.k * li;
    });
    var kTB = tong === 0 ? k1 : tongKL / tong;
    var k = kTay == null || kTay === '' ? kTB : Number(kTay);
    var aX = alphaE(k, td.dX, td.Ix, g.E, gc), aY = alphaE(k, td.dY, td.Iy, g.E, gc);
    return { ten: ten, caoDoDao: z, k1: k1, aX1: aX1, aY1: aY1, leX1: 2 / aX1, leY1: 2 / aY1, hk: hk, kTB: kTB,
      k: k, aX: aX, aY: aY, leX: 2 / aX, leY: 2 / aY };
  }

  function tinh(g) {
    var tang = g.tang.filter(function (t) { return t.cote !== '' && t.cote != null && t.hDam !== '' && t.hDam != null; });
    var n = tang.length;
    if (n < 2) return { hopLe: false, loi: ['Cần ít nhất 2 cốt sàn (có cao độ và chiều cao dầm)'] };
    var nGD = n - 1;
    var dai = (g.dayDai && g.dayDai.length ? g.dayDai : [0]).map(Number);
    var lot = Number(g.betongLot) || 0;
    var muBo = g.muBo === 'Thực hành' ? 1 : 0;
    var muBang = g.muBang || MU;
    var lienKet = g.lienKet || LK_MAC_DINH;
    var mu = muBang[lienKet][muBo];
    var kTay = g.kTay || [];

    var dao = [], doan = [];
    for (var s = 1; s < nGD; s++) {
      var z = tang[s].cote - (Number(tang[s].daoThem) || 0);
      dao.push(Object.assign(truongHopDao('GĐ' + s, z, g, kTay[dao.length]), { giaiDoan: s }));
    }
    dai.forEach(function (hd) {
      var zc = tang[n - 1].cote - (hd + lot);
      dao.push(Object.assign(truongHopDao('GĐ' + nGD + '-đài ' + hd + 'm', zc, g, kTay[dao.length]),
        { giaiDoan: nGD, dai: hd }));
    });

    dao.forEach(function (d) {
      var t = tang[d.giaiDoan - 1];
      var cuoi = d.giaiDoan === nGD;
      var L = t.cote - d.caoDoDao - t.hDam;
      var ngam = cuoi && (g.giaiDoanCuoi || 'ngam-coc') === 'ngam-coc';
      var leX = ngam ? 0 : d.leX, leY = ngam ? 0 : d.leY;
      doan.push({
        giaiDoan: d.giaiDoan, dai: d.dai, story: t.story || t.ten, tenTren: t.ten, tenDuoi: tang[d.giaiDoan].ten,
        dinh: t.cote, day: d.caoDoDao, hDam: t.hDam, L: L, leX: leX, leY: leY, L0X: L + leX, L0Y: L + leY,
        lienKet: lienKet, mu: mu, LttX: mu * (L + leX), LttY: mu * (L + leY)
      });
    });

    // Khối G: mỗi giai đoạn có một đoạn hở (story của sàn phía trên); giai đoạn cuối lấy bao các chiều dày đài
    var giaiDoan = [];
    for (var gd = 1; gd <= nGD; gd++) {
      var ds = doan.filter(function (x) { return x.giaiDoan === gd; });
      var mx = function (k) { return Math.max.apply(null, ds.map(function (x) { return x[k]; })); };
      giaiDoan.push({ giaiDoan: gd, story: ds[0].story, tenTren: ds[0].tenTren, tenDuoi: ds[0].tenDuoi,
        LttX: mx('LttX'), LttY: mx('LttY'), L0X: mx('L0X'), L0Y: mx('L0Y'), cuoi: gd === nGD, doan: ds });
    }
    return { hopLe: true, loi: [], soGiaiDoan: nGD, mu: mu, truongHopDao: dao, doan: doan, giaiDoan: giaiDoan };
  }

  KP.calc.chieuDai = { tinh: tinh, bp: bp, alphaE: alphaE, kTaiCaoDo: kTaiCaoDo, MU: MU };
})(globalThis.KP = globalThis.KP || {});
