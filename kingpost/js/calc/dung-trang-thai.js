// Dựng trạng thái tính toán từ: số liệu ETABS đã nhập (etabs-nhap.js) + địa chất (form móng cẩu tháp) + tham số người dùng.
//   tangTuEtabs : danh sách cốt sàn từ goiYTang (Story cao → thấp + Base) với h dầm, đào sâu mặc định;
//                 Base = đáy sàn cuối (giai đoạn cuối đào tới Base − (đài + lót)).
//   lopTuDiaChat: lớp đất của MCT.calc.tinhDiaChat (cao độ từ miệng hố khoan) → [{ten, dinh, day, k}] theo hệ cao độ mô hình.
//   macTuEtabs  : gợi ý mác thép theo tên vật liệu ETABS (Q345 → Q345B, SS400, SM490, S355 …).
//   tietDienSD  : tiết diện Section Designer → kiểu 'tay' dùng đặc trưng ETABS + kích thước chữ H gốc (cho φb, cmax, η).
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  function tangTuEtabs(goiYTang, md) {
    md = md || KP.macDinh.hinhHoc;
    var ds = (goiYTang || []).filter(function (t) { return t.coKingpost || t.ten === 'Base'; });
    return ds.map(function (t, i) {
      var cuoi = i === ds.length - 1;
      return { ten: t.ten, story: t.story, cote: t.cote, hDam: md.hDam, daoThem: i === 0 || cuoi ? undefined : md.daoThem,
        ghiChu: cuoi ? 'đáy sàn cuối' : '' };
    });
  }

  function lopTuDiaChat(kqDiaChat, cotMatDat) {
    var dz = Number(cotMatDat) || 0;
    return (kqDiaChat.lop || []).filter(function (l) { return l.k != null; }).map(function (l) {
      return { ten: l.ten, loai: l.loai, IL: l.IL, e: l.e, dinh: l.dinh + dz, day: l.dinh - l.day + dz, k: l.k };
    });
  }

  var MAC = [[/Q\s*345/i, 'Q345B'], [/Q\s*235/i, 'Q235B'], [/SS\s*400/i, 'SS400'], [/SS\s*490/i, 'SS490'], [/SM\s*490\s*Y/i, 'SM490Y'],
    [/SM\s*490/i, 'SM490'], [/SM\s*400/i, 'SM400'], [/S\s*355/i, 'S355JR'], [/S\s*275/i, 'S275JR'], [/A\s*572|Gr\.?\s*50/i, 'A572 Gr.345 (Gr.50)'],
    [/A\s*36/i, 'A36']];
  function macTuEtabs(tenVatLieu) {
    for (var i = 0; i < MAC.length; i++) if (MAC[i][0].test(String(tenVatLieu || ''))) return MAC[i][1];
    return null;
  }

  // etabs: s.etabs của etabs-nhap.js (A, Jx, Jy, Wx, Wy – cm) ; kt: {H, B, tw, tf} (mm) của chữ H gốc
  function tietDienSD(etabs, kt) {
    return { kieu: 'tay', H: kt.H, B: kt.B, tw: kt.tw, tf: kt.tf, A: etabs.A, Jx: etabs.Jx, Jy: etabs.Jy, Wx: etabs.Wx, Wy: etabs.Wy,
      Af: kt.B * kt.tf / 100, Aw: (kt.H - 2 * kt.tf) * kt.tw / 100 };
  }

  // Đoán kích thước chữ H gốc từ tên tiết diện SD (vd "H350X350GC" → 350x350; tw, tf lấy từ tiết diện I cùng H, B trong mô hình)
  function kichThuocTuTen(ten, tietDien) {
    var m = /H\s*(\d+)\s*[xX]\s*(\d+)/.exec(String(ten));
    if (!m) return null;
    var H = Number(m[1]), B = Number(m[2]);
    var cung = Object.keys(tietDien || {}).map(function (k) { return tietDien[k]; })
      .filter(function (s) { return s.nguon === 'etabs-I' && Math.abs(s.H - H) < 0.5 && Math.abs(s.B - B) < 0.5; })[0];
    return cung ? { H: H, B: B, tw: cung.tw, tf: cung.tf, theo: cung.ten } : { H: H, B: B, tw: null, tf: null, theo: null };
  }

  KP.calc.dungTrangThai = { tangTuEtabs: tangTuEtabs, lopTuDiaChat: lopTuDiaChat, macTuEtabs: macTuEtabs, tietDienSD: tietDienSD,
    kichThuocTuTen: kichThuocTuTen };
})(globalThis.KP = globalThis.KP || {});
