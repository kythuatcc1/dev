// Gộp toàn bộ tính toán kingpost: hình học giai đoạn → từng dòng nội lực ETABS → tổng hợp theo cây / giai đoạn.
// Tương ứng sheet "Kiem tra" (khối III theo giai đoạn) và sheet "TH giai doan" của Excel CC1.
//
// trangThai = {
//   vatLieu:  { E, f, fv?, gammaC, n, mLechTam },          // MPa; mLechTam = 0,01 (1%)
//   tietDien: { <tên>: đặc trưng (tiet-dien.js) },
//   ganTietDien: [{ story, label, tietDien }],             // bảng Frame Assignments – Sections của ETABS
//   noiLuc:   [{ story, label, combo, station, P, V2, V3, M2, M3 }],   // kN, kNm (P < 0 là nén)
//   hinhHoc:  tham số chieu-dai.js (tang[].story = tên Story ETABS của đoạn cột ngay dưới cốt sàn đó)
//   lechTam:  'bao' (mặc định: bao 2 TH M2 / M3) | 'M2' | 'M3' | 'ca-hai' | 'khong',
//   cheDo:    'tcvn' (mặc định) | 'excel',
//   alphaTheoTietDien: true → αε, lε tính theo tiết diện thật của từng cây (mặc định ở chế độ tcvn);
//                      false → một tiết diện chung hinhHoc.tdAlpha như ô B17 của Excel
//   nhomKP:   [{ label, LttX, LttY }]                       // kingpost hố pit (khối K): Ltt riêng giai đoạn cuối
// }
// Mô men lệch tâm thi công cộng vào: M2 = |M2| + m·L0y·|P| (TH M2), M3 = |M3| + m·L0x·|P| (TH M3),
// L0 = L + lε của đoạn hở trong giai đoạn đang xét (như Excel).
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};

  function timTietDien(st, story, label) {
    var g = null;
    (st.ganTietDien || []).some(function (x) { if (x.story === story && x.label === label) { g = x; return true; } return false; });
    if (!g) (st.ganTietDien || []).some(function (x) { if (x.label === label) { g = x; return true; } return false; });
    return g ? g.tietDien : null;
  }

  function tdAlphaCua(s) {   // tiết diện → tham số αε: Ix, Iy (m⁴), bề rộng cản đất d (m)
    return { Ix: s.Jx * 1e-8, Iy: s.Jy * 1e-8, dX: s.B / 1000, dY: s.H / 1000 };
  }

  function tinhTatCa(st) {
    var cheDo = st.cheDo || 'tcvn';
    var vl = st.vatLieu;
    var lechTam = st.lechTam || 'bao';
    var alphaRieng = st.alphaTheoTietDien != null ? st.alphaTheoTietDien : cheDo !== 'excel';
    var loi = [];

    // Khung giai đoạn chung (Story, số giai đoạn): cần một tiết diện cho αε. Số liệu lấy từ ETABS không có tiết diện chung
    // (ô B17 của Excel) → dùng tiết diện được gán nhiều nhất; Ltt từng cây vẫn tính theo tiết diện của cây (alphaRieng).
    var hhGoc = st.hinhHoc;
    if (!hhGoc.tdAlpha) {
      var dem = {}, nhieu = null;
      (st.ganTietDien || []).forEach(function (g) { if (st.tietDien[g.tietDien]) dem[g.tietDien] = (dem[g.tietDien] || 0) + 1; });
      Object.keys(dem).forEach(function (k) { if (!nhieu || dem[k] > dem[nhieu]) nhieu = k; });
      if (!nhieu) return { hopLe: false, loi: ['Chưa có tiết diện kingpost để tính đoạn ngàm trong đất'] };
      hhGoc = Object.assign({}, hhGoc, { tdAlpha: tdAlphaCua(st.tietDien[nhieu]) });
      if (!alphaRieng) loi.push('Chưa khai tiết diện chung tính αε – tạm dùng ' + nhieu);
    }
    var hhChung = KP.calc.chieuDai.tinh(hhGoc);
    if (!hhChung.hopLe) return { hopLe: false, loi: hhChung.loi };
    var hhTheoTD = {};
    function hinhHocCua(tenTD) {
      if (!alphaRieng) return hhChung;
      if (!hhTheoTD[tenTD]) {
        hhTheoTD[tenTD] = KP.calc.chieuDai.tinh(Object.assign({}, st.hinhHoc, { tdAlpha: tdAlphaCua(st.tietDien[tenTD]) }));
      }
      return hhTheoTD[tenTD];
    }
    var nhom = {};
    (st.nhomKP || []).forEach(function (x) { if (x.label) nhom[x.label] = x; });
    // Vật liệu theo tiết diện: có mác thép (chung hoặc riêng tiết diện) → fy theo chiều dày, γm theo Bảng 3;
    // không có mác → dùng nguyên vl (f nhập sẵn, như Excel)
    var vlCache = {};
    function vatLieuCua(tenTD, s) {
      if (!(vl.mac || s.mac) || !KP.calc.vatLieu) return vl;
      if (!vlCache[tenTD]) {
        vlCache[tenTD] = KP.calc.vatLieu.choTietDien(vl, s);
        vlCache[tenTD].ghiChu.forEach(function (g) { loi.push(tenTD + ': ' + g); });
      }
      return vlCache[tenTD];
    }

    var cacTH = lechTam === 'bao' ? ['M2', 'M3'] : [lechTam];
    // Giai đoạn cuối: mỗi kingpost ứng với MỘT chiều dày đài (st.daiChon = { macDinh, theoCay: {nhãn: giá trị} }); mặc định đài nhỏ nhất.
    // Không có st.daiChon (test đối chiếu Excel) thì lấy bao các chiều dày đài như file Excel gốc.
    function chonDai(gd, label) {
      if (!st.daiChon || !gd.cuoi || !gd.doan || !gd.doan.length) return gd;
      var v = st.daiChon.theoCay && st.daiChon.theoCay[label];
      if (v === undefined || v === null || v === '') v = st.daiChon.macDinh;
      var ds = gd.doan, d = null;
      if (v !== undefined && v !== null && v !== '') ds.forEach(function (x) { if (d === null && Math.abs(x.dai - Number(v)) < 1e-9) d = x; });
      if (!d) d = ds.reduce(function (a, b) { return b.dai < a.dai ? b : a; });
      return { giaiDoan: gd.giaiDoan, cuoi: true, dai: d.dai, LttX: d.LttX, LttY: d.LttY, L0X: d.L0X, L0Y: d.L0Y, doan: gd.doan };
    }
    var dong = [];
    hhChung.giaiDoan.forEach(function (gdChung) {
      st.noiLuc.forEach(function (nl, iNL) {
        if (nl.story !== gdChung.story) return;
        var tenTD = timTietDien(st, nl.story, nl.label);
        var s = tenTD && st.tietDien[tenTD];
        if (!s) { loi.push('Không có tiết diện cho ' + nl.story + '/' + nl.label + ' (' + tenTD + ')'); return; }
        var gd = chonDai(hinhHocCua(tenTD).giaiDoan[gdChung.giaiDoan - 1], nl.label);
        var Lx = gd.LttX, Ly = gd.LttY;
        if (gd.cuoi && nhom[nl.label]) {
          if (nhom[nl.label].LttX !== '' && nhom[nl.label].LttX != null) Lx = Number(nhom[nl.label].LttX);
          if (nhom[nl.label].LttY !== '' && nhom[nl.label].LttY != null) Ly = Number(nhom[nl.label].LttY);
        }
        var m = vl.mLechTam, Pa = Math.abs(nl.P);
        var vlTD = vatLieuCua(tenTD, s);
        var theoTH = cacTH.map(function (th) {
          var M2 = Math.abs(nl.M2) + ((th === 'M2' || th === 'ca-hai') ? m * gd.L0Y * Pa : 0);
          var M3 = Math.abs(nl.M3) + ((th === 'M3' || th === 'ca-hai') ? m * gd.L0X * Pa : 0);
          var d = { P: nl.P, M2: M2, M3: M3, V2: nl.V2, V3: nl.V3, Lx: Lx, Ly: Ly };
          return { th: th, d: d, kq: KP.calc.kiemTra(d, s, vlTD, { cheDo: cheDo }) };
        });
        var xau = theoTH.reduce(function (a, b) { return b.kq.kt_max > a.kq.kt_max ? b : a; });
        dong.push({
          iNoiLuc: iNL, giaiDoan: gd.giaiDoan, story: nl.story, label: nl.label, combo: nl.combo, station: nl.station,
          tietDien: tenTD, dai: gd.dai, Lx: Lx, Ly: Ly, L0X: gd.L0X, L0Y: gd.L0Y, theoTH: theoTH, thXauNhat: xau.th,
          P: nl.P, M2: xau.d.M2, M3: xau.d.M3,
          ktBen: Math.max.apply(null, theoTH.map(function (t) { return t.kq.ktBen; })),
          ktOd: Math.max.apply(null, theoTH.map(function (t) { return t.kq.ktOd; })),
          ktCat: Math.max.apply(null, theoTH.map(function (t) { return t.kq.ktCat; })),
          ktDoManh: Math.max.apply(null, theoTH.map(function (t) { return t.kq.ktDoManh; }))
        });
      });
    });

    // Tổng hợp theo (giai đoạn, cây) – như sheet "TH giai doan"
    var map = {}, tongHop = [];
    dong.forEach(function (r) {
      var key = r.giaiDoan + '|' + r.label;
      var t = map[key];
      if (!t) {
        t = map[key] = { giaiDoan: r.giaiDoan, story: r.story, label: r.label, tietDien: r.tietDien, dai: r.dai, Lx: r.Lx, Ly: r.Ly,
          P: 0, M2: 0, M3: 0, ktBen: 0, ktOd: 0, ktCat: 0, ktDoManh: 0, dongXau: null };
        tongHop.push(t);
      }
      t.P = Math.max(t.P, Math.abs(r.P));
      t.M2 = Math.max(t.M2, r.M2);
      t.M3 = Math.max(t.M3, r.M3);
      ['ktBen', 'ktOd', 'ktCat', 'ktDoManh'].forEach(function (k) { t[k] = Math.max(t[k], r[k]); });
      var kt = Math.max(r.ktBen, r.ktOd, r.ktCat, r.ktDoManh);
      if (!t.dongXau || kt > t.ktMax) { t.dongXau = r; t.ktMax = kt; }
    });
    tongHop.forEach(function (t) { t.dat = t.ktMax < 1; });

    function lonNhat(k) {
      var best = null;
      dong.forEach(function (r) { if (!best || r[k] > best[k]) best = r; });
      return best ? { giaTri: best[k], label: best.label, giaiDoan: best.giaiDoan, story: best.story } : null;
    }
    return {
      hopLe: loi.length === 0, loi: loi, cheDo: cheDo, lechTam: lechTam, hinhHoc: hhChung, hinhHocTheoTD: hhTheoTD,
      vatLieuTheoTD: vlCache,
      dong: dong, tongHop: tongHop,
      max: { ktBen: lonNhat('ktBen'), ktOd: lonNhat('ktOd'), ktCat: lonNhat('ktCat'), ktDoManh: lonNhat('ktDoManh') },
      soKhongDat: tongHop.filter(function (t) { return !t.dat; }).length
    };
  }

  KP.calc.tinhTatCa = tinhTatCa;
})(globalThis.KP = globalThis.KP || {});
