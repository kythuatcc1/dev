// Đặc trưng vật liệu tường vây từ trạng thái (mác bê tông, mác thép, hệ số triết giảm, chế độ tính).
//   cheDo 'tcvn'  : TCVN 5574:2018 – giá trị bảng gốc, ξR theo (31), Eb theo cấp bền (không giảm)
//   cheDo 'excel' : như file Excel gốc – bảng Data của Excel, ξR theo TCVN 5574:2012 (tính với Rb chưa giảm),
//                   Rbt chưa giảm khi tính cắt, Eb nội suy theo Rb đã giảm (ô Ebtn)
//   heSo (0,7): triết giảm Rb, Rbt, Rb,ser, Rbt,ser (bê tông đổ trong dung dịch giữ thành); Eb không giảm.
(function (TV) {
  'use strict';
  TV.calc = TV.calc || {};

  function noiSuy(x, xs, ys) {
    if (x <= xs[0]) return ys[0];
    for (var i = 1; i < xs.length; i++) {
      if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
    }
    return ys[ys.length - 1];
  }

  function vatLieu(vl, cheDo) {
    var excel = cheDo === 'excel';
    var bang = excel ? TV.data.betongExcel : TV.data.betong2018;
    var bt = bang[vl.macBT];
    if (!bt) throw new Error('Không có mác bê tông ' + vl.macBT + (excel ? ' trong bảng Excel.' : ' trong TCVN 5574:2018.'));
    var th = TV.data.thep[vl.macThep];
    if (!th) throw new Error('Không có mác thép ' + vl.macThep);
    var k = vl.heSo === undefined || vl.heSo === '' ? 1 : Number(vl.heSo);
    var Es = TV.data.Es, Rs = th[0];
    var xiR;
    if (excel) {   // TCVN 5574:2012: ω = 0,85 − 0,008·Rb (Rb chưa giảm), σsc,u = 400 MPa
      var w = 0.85 - 0.008 * bt[0];
      xiR = w / (1 + Rs * (1 - w / 1.1) / 400);
    } else {       // TCVN 5574:2018 công thức (31), εb2 = 0,0035 (ngắn hạn, ≤ B60)
      xiR = 0.8 / (1 + Rs / Es / 0.0035);
    }
    var xs = Object.keys(bang).map(function (m) { return bang[m][0]; }), ebs = Object.keys(bang).map(function (m) { return bang[m][2]; });
    return {
      cheDo: cheDo, heSo: k,
      Rb: bt[0] * k, Rbt: bt[1] * k, RbGoc: bt[0], RbtGoc: bt[1], RbSer: bt[3] * k, RbtSer: bt[4] * k,
      Eb: bt[2],                                   // chế độ tcvn: Eb theo cấp bền
      EbNut: excel ? noiSuy(bt[0] * k, xs, ebs) : bt[2],   // Eb dùng cho tiết diện chưa nứt (excel: nội suy theo Rb đã giảm)
      Rs: Rs, Rsw: th[1], RsSer: th[2], Es: Es, xiR: xiR
    };
  }

  // TCVN 5574:2018 mục 8.2.2.1.3, Bảng 17 – giới hạn bề rộng vết nứt (mm), cốt thép CB240 – CB500
  TV.calc.bang17 = { tham: { ngan: 0.3, dai: 0.2, ten: 'hạn chế thấm cho kết cấu' }, thep: { ngan: 0.4, dai: 0.3, ten: 'bảo vệ an toàn cho cốt thép' } };
  TV.calc.tenBang17 = function (ngan, dai) {
    var B = TV.calc.bang17, k = Object.keys(B).filter(function (x) { return B[x].ngan === Number(ngan) && B[x].dai === Number(dai); })[0];
    return k ? 'TCVN 5574:2018 Bảng 17, điều kiện ' + B[k].ten : 'giá trị nhập, khác Bảng 17 TCVN 5574:2018';
  };
  TV.calc.vatLieu = vatLieu;
  TV.calc.noiSuy = noiSuy;
})(globalThis.TV = globalThis.TV || {});
