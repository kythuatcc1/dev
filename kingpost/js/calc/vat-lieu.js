// Cường độ tính toán thép kingpost – TCVN 5575:2024 mục 6.1, Bảng 2, Bảng 3, Phụ lục B / M
//   fyd = fy/γm ; fv = 0,58·fy/γm ; fy tra theo mác và chiều dày lớn nhất của tiết diện (max(tf, tw)).
//   γm: 'tu-dong' (theo nguồn tiêu chuẩn của mác: 1,05 TCVN / 1,10 nước ngoài), 'tam' (1,00 – công trình tạm,
//   Bảng 3 điểm 4) hoặc một số nhập tay.
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  function timMac(mac) {
    var ds = KP.data.thep;
    for (var i = 0; i < ds.length; i++) if (ds[i].mac === mac) return ds[i];
    return null;
  }

  function fyTheoDay(mac, t) {
    var m = timMac(mac);
    if (!m) return null;
    for (var i = 0; i < m.dai.length; i++) if (t <= m.dai[i][0]) return m.dai[i][1];
    return null;   // dày quá phạm vi bảng
  }

  function gammaM(mac, cheDo) {
    if (typeof cheDo === 'number' && cheDo > 0) return cheDo;
    if (cheDo === 'tam') return KP.data.gammaM.tam;
    var m = timMac(mac);
    return KP.data.gammaM[m ? m.nguon : 'tcvn'];
  }

  // vl: { E, gammaC, n, mac?, fy?, gammaM? } ; s: tiết diện (tf, tw mm)
  // Trả về vật liệu đầy đủ cho kiem-tra.js: { E, f, fv, fy, gammaM, gammaC, n, tDay, ghiChu }
  function choTietDien(vl, s) {
    var t = Math.max(Number(s.tf) || 0, Number(s.tw) || 0);
    var mac = s.mac || vl.mac;
    var fy = s.fy != null && s.fy !== '' ? Number(s.fy) : (mac ? fyTheoDay(mac, t) : Number(vl.fy));
    var ghiChu = [];
    if (fy == null || isNaN(fy)) { ghiChu.push('Chiều dày ' + t + ' mm vượt phạm vi bảng của mác ' + mac); fy = NaN; }
    var gm = gammaM(mac, vl.gammaM != null ? vl.gammaM : 'tu-dong');
    return Object.assign({}, vl, { mac: mac, tDay: t, fy: fy, gammaM: gm, f: fy / gm, fv: 0.58 * fy / gm, ghiChu: ghiChu });
  }

  KP.calc.vatLieu = { timMac: timMac, fyTheoDay: fyTheoDay, gammaM: gammaM, choTietDien: choTietDien };
})(globalThis.KP = globalThis.KP || {});
