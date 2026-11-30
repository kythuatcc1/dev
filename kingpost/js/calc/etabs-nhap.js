// Nhận kết quả lệnh cầu nối "kingpost-doc" (ETABS, đơn vị kN, m) → dữ liệu cho tinh-tat-ca.js.
//   tietDien: chữ I hai trục đối xứng đọc kích thước (T3, T2, Tf, Tw) → kieu 'H', đặc trưng tính từ kích thước như Excel
//             (không kể góc lượn); số liệu ETABS (có góc lượn với thép cán catalogue) giữ ở s.etabs để đối chiếu.
//             Tiết diện khác (Section Designer, General, I không đối xứng…) → kieu 'tay', đánh dấu chuaDu: cần khai
//             H, B, tw, tf trong bảng tay. Bảng tay (tuyChon.bangTay[tên]) ghi đè mọi tiết diện cùng tên.
//   ganTietDien, noiLuc theo Story / Label của ETABS (như bảng Frame Assignments / Element Forces).
//   goiYTang: các Story (cao → thấp) + đáy mô hình – để người dùng đánh dấu cốt sàn và nhập h dầm, đào sâu.
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  function laI(t) { return (t.loai === 'I' || t.loai === '1') && t.T3 > 0 && t.T2 > 0 && t.Tf > 0 && t.Tw > 0; }

  function nhapTuEtabs(kq, tuyChon) {
    tuyChon = tuyChon || {};
    var bangTay = tuyChon.bangTay || {};
    var canhBao = [], loi = [];
    var tietDien = {};
    Object.keys(kq.tietDien || {}).forEach(function (ten) {
      var t = kq.tietDien[ten], vl = (kq.vatLieu || {})[t.vatLieu] || {};
      var etabs = { A: t.A * 1e4, Jx: t.I33 * 1e8, Jy: t.I22 * 1e8, Wx: t.S33 * 1e6, Wy: t.S22 * 1e6, J: t.J * 1e8, loai: t.loai };
      var s;
      if (bangTay[ten]) {
        s = bangTay[ten].kieu === 'tay' || bangTay[ten].A != null
          ? KP.calc.tietDien.hoanThien(Object.assign({ ten: ten, kieu: 'tay' }, bangTay[ten]))
          : KP.calc.tietDien.tinh(Object.assign({ ten: ten }, bangTay[ten]));
        s.nguon = 'bang-tay';
      } else if (laI(t) && Math.abs(t.T2 - t.T2b) < 1e-6 && Math.abs(t.Tf - t.Tfb) < 1e-6) {
        s = KP.calc.tietDien.tinh({ ten: ten, kieu: 'H', H: t.T3 * 1000, B: t.T2 * 1000, tw: t.Tw * 1000, tf: t.Tf * 1000 });
        s.nguon = 'etabs-I';
        s.quyCach = 'H-' + [s.H, s.B, s.tw, s.tf].map(function (v) { return +v.toFixed(1); }).join('x');
        var lech = Math.abs(etabs.A - s.A) / s.A;
        if (lech > 0.05) canhBao.push('Tiết diện ' + ten + ': diện tích ETABS ' + etabs.A.toFixed(1) + ' cm² lệch ' + (lech * 100).toFixed(1) +
          '% so với tính từ kích thước ' + s.A.toFixed(1) + ' cm² – kiểm tra lại (tiết diện ghép / Section Designer?).');
      } else {
        s = { ten: ten, kieu: 'tay', chuaDu: true, A: etabs.A, Jx: etabs.Jx, Jy: etabs.Jy, Wx: etabs.Wx, Wy: etabs.Wy, nguon: 'etabs-chung' };
        loi.push('Tiết diện ' + ten + ' (loại ' + t.loai + ') không phải chữ I đối xứng – khai H, B, tw, tf trong bảng tiết diện tay.');
      }
      s.etabs = etabs;
      s.vatLieuEtabs = t.vatLieu;
      if (vl.E) s.E_etabs = vl.E / 1000;         // kN/m² → MPa
      if (vl.Fy) s.fy_etabs = vl.Fy / 1000;
      tietDien[ten] = s;
    });

    var cot = kq.cot || [];
    var ganTietDien = cot.map(function (c) { return { story: c.story, label: c.label, tietDien: c.tietDien, ten: c.ten }; });
    var toHop = kq.toHop || [];
    var noiLuc = (kq.noiLuc || []).map(function (r) {
      var c = cot[r[0]];
      return { story: c.story, label: c.label, ten: c.ten, combo: toHop[r[1]], station: r[2], P: r[3], V2: r[4], V3: r[5], T: r[6], M2: r[7], M3: r[8], buoc: r[9] || '' };
    });
    // Story có cột kingpost mà không thuộc danh sách tầng – cảnh báo
    var tenTang = {};
    (kq.tang || []).forEach(function (t) { tenTang[t.ten] = t.cote; });
    var storyCot = {};
    cot.forEach(function (c) { storyCot[c.story] = true; });
    Object.keys(storyCot).forEach(function (st) { if (!(st in tenTang)) canhBao.push('Story ' + st + ' của cột kingpost không có trong danh sách tầng ETABS.'); });

    var goiYTang = (kq.tang || []).slice().sort(function (a, b) { return b.cote - a.cote; })
      .map(function (t) { return { ten: t.ten, story: t.ten, cote: t.cote, coKingpost: !!storyCot[t.ten] }; });
    if (kq.cotDay != null) goiYTang.push({ ten: 'Base', story: 'Base', cote: kq.cotDay, coKingpost: false });

    return { hopLe: loi.length === 0, loi: loi, canhBao: canhBao, tietDien: tietDien, ganTietDien: ganTietDien, noiLuc: noiLuc,
      toHop: toHop, cot: cot, goiYTang: goiYTang, fileMoHinh: kq.fileMoHinh, donViGoc: kq.donViGoc };
  }

  KP.calc.nhapTuEtabs = nhapTuEtabs;
})(globalThis.KP = globalThis.KP || {});
