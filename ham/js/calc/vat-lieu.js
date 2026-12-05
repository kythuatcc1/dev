// Bảng vật liệu và hệ số dùng cho kiểm tra TTGH2 (nứt, võng) theo TCVN 5574:2018.
// Nguồn: sheet DATA của bảng tính "01. Tinh nut theo 5574-2018.xlsx" và "04. Tinh vong cho dam 2 dau ngam.xlsm" (CC1);
// đối chiếu bản scan TCVN 5574:2018: Bảng 11 (φb,cr) khớp; Bảng 17 (acrc,u); Bảng M.1 (độ võng giới hạn) khớp.
(function (HAM) {
  'use strict';
  var calc = (HAM.calc = HAM.calc || {});

  // Rb,ser = Rb,n (MPa); Rbt,ser (MPa); Rb, Rbt (MPa); Eb (MPa)
  var BE_TONG = {
    'B15': { Rbser: 11, Rbtser: 1.1, Rb: 8.5, Rbt: 0.75, Eb: 24000 },
    'B20': { Rbser: 15, Rbtser: 1.35, Rb: 11.5, Rbt: 0.9, Eb: 27500 },
    'B22.5': { Rbser: 16.75, Rbtser: 1.45, Rb: 13, Rbt: 1, Eb: 29000 },
    'B25': { Rbser: 18.5, Rbtser: 1.55, Rb: 14.5, Rbt: 1.05, Eb: 30000 },
    'B30': { Rbser: 22, Rbtser: 1.75, Rb: 17, Rbt: 1.15, Eb: 32500 },
    'B35': { Rbser: 25.5, Rbtser: 1.95, Rb: 19.5, Rbt: 1.3, Eb: 34500 },
    'B40': { Rbser: 29, Rbtser: 2.1, Rb: 22, Rbt: 1.4, Eb: 36000 },
    'B45': { Rbser: 32, Rbtser: 2.25, Rb: 25, Rbt: 1.5, Eb: 37000 },
    'B50': { Rbser: 36, Rbtser: 2.45, Rb: 27.5, Rbt: 1.6, Eb: 38000 },
    'B60': { Rbser: 43, Rbtser: 2.6, Rb: 33, Rbt: 1.8, Eb: 39500 }
  };
  var COT_THEP = {
    'A-I': { Rs: 225, Rsc: 225, Rsw: 175, Es: 200000 }, 'A-II': { Rs: 280, Rsc: 280, Rsw: 225, Es: 200000 },
    'A-III': { Rs: 365, Rsc: 365, Rsw: 290, Es: 200000 }, 'A-IV': { Rs: 510, Rsc: 450, Rsw: 405, Es: 190000 },
    'CB240-T': { Rs: 210, Rsc: 210, Rsw: 170, Es: 200000 }, 'CB300-V': { Rs: 260, Rsc: 260, Rsw: 210, Es: 200000 },
    'CB400-V': { Rs: 350, Rsc: 350, Rsw: 280, Es: 200000 }, 'CB500-V': { Rs: 435, Rsc: 400, Rsw: 300, Es: 200000 }
  };
  var DO_AM = ['Lớn hơn 75', 'Từ 40 đến 75', 'Dưới 40'];
  // Biến dạng tương đối εb1,red khi có tác dụng dài hạn, nén (Bảng 9 TCVN 5574:2018). 'excel': giá trị trong bảng tính (ô 40–75% là 0,0048 = εb2, nghi nhầm cột).
  var EPS_NEN = { 'hieu-chinh': [0.0024, 0.0028, 0.0034], excel: [0.0024, 0.0048, 0.0034] };
  // Hệ số từ biến φb,cr (Bảng 11 TCVN 5574:2018): [độ ẩm][cấp bê tông]
  var CAP = ['B15', 'B20', 'B22.5', 'B25', 'B30', 'B35', 'B40', 'B45', 'B50', 'B60'];
  var PHI_CR = [[2.4, 2, 1.9, 1.8, 1.6, 1.5, 1.4, 1.3, 1.2, 1], [3.4, 2.8, 2.65, 2.5, 2.3, 2.1, 1.9, 1.8, 1.6, 1.4], [4.8, 4, 3.8, 3.6, 3.2, 3, 2.8, 2.6, 2.4, 2]];
  // Độ võng giới hạn fu = L/x theo nhịp (Bảng M.1, dầm sàn): nội suy tuyến tính, chặn hai đầu
  var FU = [[1, 120], [3, 150], [6, 200], [24, 250], [36, 300]];

  function tra(bang, ten, tenBang) { var v = bang[ten]; if (!v) throw new Error('Không có ' + tenBang + ' "' + ten + '"'); return v; }
  function phiCr(doAm, cap) { var i = DO_AM.indexOf(doAm), j = CAP.indexOf(cap); if (i < 0 || j < 0) throw new Error('Độ ẩm / cấp bê tông không hợp lệ'); return PHI_CR[i][j]; }
  function epsNen(doAm, cheDo) { var i = DO_AM.indexOf(doAm); if (i < 0) throw new Error('Độ ẩm không hợp lệ'); return (EPS_NEN[cheDo] || EPS_NEN['hieu-chinh'])[i]; }
  function fuTheoNhip(L) {
    if (L <= FU[0][0]) return FU[0][1];
    if (L >= FU[FU.length - 1][0]) return FU[FU.length - 1][1];
    for (var i = 0; i < FU.length - 1; i++) if (L >= FU[i][0] && L <= FU[i + 1][0]) return FU[i][1] + (L - FU[i][0]) * (FU[i + 1][1] - FU[i][1]) / (FU[i + 1][0] - FU[i][0]);
  }
  calc.vatLieu = {
    beTong: BE_TONG, cotThep: COT_THEP, doAm: DO_AM, capBeTong: CAP,
    layBeTong: function (t) { return tra(BE_TONG, t, 'cấp bê tông'); }, layCotThep: function (t) { return tra(COT_THEP, t, 'loại cốt thép'); },
    phiCr: phiCr, epsNen: epsNen, epsKeo: [0.00019, 0.00022, 0.00026], fuTheoNhip: fuTheoNhip,
    // TCVN 5574:2018 mục 8.2.2.1.3, Bảng 17 – giới hạn bề rộng vết nứt acrc,ult (mm), cốt thép CB240 – CB500
    bang17: { tham: { ngan: 0.3, dai: 0.2, ten: 'hạn chế thấm cho kết cấu' }, thep: { ngan: 0.4, dai: 0.3, ten: 'bảo vệ an toàn cho cốt thép' } },
    // k = R(t)/R28 ≈ lg t / lg 28 (Skramtaev – kinh nghiệm, 7 ≤ t ≤ 300 ngày; không phải điều khoản TCVN 5574:2018), lấy ≤ 1, làm tròn 0,01
    kTheoTuoi: function (t) { return Math.min(1, Math.round(Math.log10(t) / Math.log10(28) * 100) / 100); },
    tenBang17: function (ngan, dai) {
      var B = calc.vatLieu.bang17, k = Object.keys(B).filter(function (x) { return B[x].ngan === Number(ngan) && B[x].dai === Number(dai); })[0];
      return k ? 'TCVN 5574:2018 Bảng 17 – ' + B[k].ten : 'giá trị nhập (khác Bảng 17 TCVN 5574:2018)';
    },
    // nút chọn nhanh giới hạn theo Bảng 17: data-action="nut-bang17" data-dk="tham|thep" data-p="<đường dẫn>" data-ngan, data-dai = tên trường
    nutBang17: function (P, kNgan, kDai) {
      return '<p class="hang-nut"><span class="hint">Giới hạn nứt theo Bảng 17 TCVN 5574:2018:</span> ' + ['tham', 'thep'].map(function (dk) {
        var b = calc.vatLieu.bang17[dk];
        return '<button type="button" class="btn btn-ghost" data-action="nut-bang17" data-dk="' + dk + '" data-p="' + P + '" data-ngan="' + kNgan + '" data-dai="' + kDai + '">' +
          (dk === 'tham' ? 'Hạn chế thấm' : 'Bảo vệ cốt thép') + ' (' + String(b.ngan).replace('.', ',') + ' / ' + String(b.dai).replace('.', ',') + ' mm)</button>';
      }).join(' ') + '</p>';
    },
    hdBang17: function (el, a) {
      var b = calc.vatLieu.bang17[el.getAttribute('data-dk')], p = el.getAttribute('data-p').replace(/\.$/, '');
      var o = p.split('.').reduce(function (x, k) { return x[k]; }, a.state);
      o[el.getAttribute('data-ngan')] = b.ngan; o[el.getAttribute('data-dai')] = b.dai; a.capNhat(true);
    }
  };
})(globalThis.HAM = globalThis.HAM || {});
