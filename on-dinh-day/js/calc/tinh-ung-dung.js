// Trạng thái giao diện ↔ lõi tính (hàm thuần, dùng cho app.js, thuyết minh và test).
//   macDinhUngDung()       : trạng thái app mới
//   mcHieuLuc(mc, chung)   : mặt cắt sau khi lấy số liệu chung (nếu mc.dungChung) – chung = { hinhHoc, dat }
//   tinhMatCat(state, mc, chung) : kết quả một mặt cắt  → { dongTham, cat soi…, bang: [dòng tổng hợp], loi, canhBao, dat }
//   tinhUngDung(state, chung) : mọi mặt cắt          → { matCat: [...], soKiemTra, soKhongDat, loi }
(function (OD) {
  'use strict';
  OD.calc = OD.calc || {};
  var T = function () { return OD.calc.thuyLuc; };
  function sao(o) { return JSON.parse(JSON.stringify(o)); }
  function so(v) { return typeof v === 'number' && isFinite(v); }
  function coGiaTri(v) { return so(v); }

  function macDinhUngDung() {
    var md = OD.macDinh;
    return {
      phienBan: md.phienBan,
      duAn: { ten: '', goiThau: '', diaDiem: '', hangMuc: 'Thuyết minh tính toán biện pháp thi công phần hầm', tenTM: 'BIỆN PHÁP THI CÔNG PHẦN HẦM',
        moTa: 'KIỂM TRA ỔN ĐỊNH ĐÁY HỐ ĐÀO', trangThai: 'HỒ SƠ THẨM TRA',
        chuDauTu: '', tuVanGiamSat: '', nhaThau: 'TỔNG CÔNG TY XÂY DỰNG SỐ 1 - CTCP', donViThamTra: '' },
      thuyetMinh: { tongQuan: '', trinhTu: '', coSo: '', nhanXet: '' },
      cheDo: md.cheDo,
      thongSo: sao(md.thongSo),
      chon: 0,
      matCat: [OD.matCatMoi('Mặt cắt 1')]
    };
  }

  function thieu(obj, ds) { return ds.filter(function (k) { return !coGiaTri(obj[k]); }); }

  // Mặt cắt dùng số liệu chung: ô số của dữ liệu chung (khác rỗng) thay ô của mặt cắt
  function mcHieuLuc(mc, chung) {
    if (!mc.dungChung || !chung) return mc;
    var c = sao(mc);
    Object.keys(chung.hinhHoc || {}).forEach(function (k) { if (coGiaTri(chung.hinhHoc[k])) c.hinhHoc[k] = chung.hinhHoc[k]; else if (k !== 'bienThamNgoai') c.hinhHoc[k] = ''; });
    Object.keys(chung.dat || {}).forEach(function (k) { if (k === 'ten' ? chung.dat.ten : coGiaTri(chung.dat[k])) c.dat[k] = chung.dat[k]; else if (k !== 'ten') c.dat[k] = ''; });
    return c;
  }

  function tinhMatCat(state, mc0, chung) {
    var mc = mcHieuLuc(mc0, chung);
    var t = T(), gw = state.thongSo.gammaW, loi = [], canhBao = [], bang = [];
    var h = mc.hinhHoc, kq = { ten: mc.ten, mc: mc, loi: loi, canhBao: canhBao, bang: bang };
    var hh = { chanTuong: h.chanTuong, daiHo: h.daiHo, mnnNgoai: h.mnnNgoai, mnnTrong: h.mnnTrong, bienThamNgoai: coGiaTri(h.bienThamNgoai) ? h.bienThamNgoai : h.mnnNgoai };
    var tc = thieu(hh, ['chanTuong', 'daiHo', 'mnnNgoai']);
    if (tc.length) { loi.push('Thiếu cao độ chân tường / đáy hố / MNN ngoài tường.'); kq.dat = null; return kq; }
    var coTrong = coGiaTri(hh.mnnTrong);

    // ---- dòng thấm + 3 kiểm tra cát sôi (cần MNN trong hố) ----
    if (mc.bat.catSoi) {
      if (!coTrong) loi.push('Kiểm tra cát sôi: thiếu cao độ MNN trong hố đào.');
      else {
        var dt = kq.dongTham = t.dongTham(hh);
        dt.loi.forEach(function (x) { loi.push(x); });
        var dat = { gamma: mc.dat.gamma, Gs: mc.dat.Gs, e: mc.dat.e };
        if (!dt.loi.length) {
          if (coGiaTri(dat.gamma)) {
            var ec7 = kq.catSoiEC7 = t.catSoiEC7(hh, dt, dat, { dst: state.thongSo.heSoDst, stb: state.thongSo.heSoStb }, state.cheDo, gw);
            ec7.canhBao.forEach(function (x) { canhBao.push(x); });
            bang.push({ ma: '3.1', ten: 'Cát sôi – Eurocode 7 (EN 1997-1, HYD)', fs: ec7.fs, fsYc: ec7.fsYc, dat: ec7.dat });
          } else loi.push('Thiếu dung trọng γ của đất đáy hố.');
          if (coGiaTri(dat.Gs) && coGiaTri(dat.e)) {
            var gr = kq.gradient = t.gradientToiHan(dt, dat, mc.fs.gradient);
            bang.push({ ma: '3.2', ten: 'Cát sôi – gradient thủy lực tới hạn', fs: gr.fs, fsYc: gr.fsYc, dat: gr.dat });
          } else loi.push('Thiếu Gs, e của đất đáy hố (kiểm tra gradient tới hạn).');
          if (coGiaTri(dat.gamma)) {
            var tz = kq.terzaghi = t.terzaghi(hh, dt, dat, mc.fs.terzaghi, gw);
            bang.push({ ma: '3.3', ten: 'Cát sôi – Terzaghi', fs: tz.fs, fsYc: tz.fsYc, dat: tz.dat });
          }
        }
      }
    }

    // ---- bùng nền ----
    if (mc.bat.bungNen) {
      if (!coGiaTri(mc.bungNen.dayLop) || !(mc.bungNen.lop || []).length) loi.push('Bùng nền: thiếu đáy lớp cách nước hoặc danh sách lớp đất.');
      else {
        var bn = kq.bungNen = t.bungNen({ daiHo: hh.daiHo, mnnNgoai: hh.mnnNgoai }, mc.bungNen, mc.fs.bungNen, gw);
        bn.loi.forEach(function (x) { loi.push('Bùng nền: ' + x); });
        if (!bn.loi.length) bang.push({ ma: '2', ten: 'Bùng nền – đẩy trồi do nước có áp', fs: bn.F, fsYc: bn.fsYc, dat: bn.dat,
          ghi: bn.dat ? '' : 'Cần bơm hạ nước / giảm áp hoặc tăng ngàm, tăng trọng lượng lớp đất' });
      }
    }

    // ---- xói ngầm chân tường (lưới thấm) ----
    if (mc.bat.xoiNgam) {
      var xn = mc.xoiNgam, bkt = coGiaTri(xn.bienKhongTham) ? xn.bienKhongTham : h.bienKhongTham;
      var x = { Nf: xn.Nf, Ne: xn.Ne, n: xn.n, k: xn.k, haMNN: coGiaTri(xn.haMNN) ? xn.haMNN : hh.daiHo - 0.5,
        gammaP: coGiaTri(xn.gammaP) ? xn.gammaP : (coGiaTri(mc.dat.gamma) ? mc.dat.gamma - gw : NaN), bienKhongTham: bkt };
      var tx = thieu(x, ['Nf', 'Ne', 'n', 'k', 'gammaP', 'bienKhongTham']);
      if (tx.length) loi.push('Xói ngầm chân tường: thiếu ' + tx.join(', ') + '.');
      else {
        var xg = kq.xoiNgam = t.xoiNgam({ chanTuong: hh.chanTuong, daiHo: hh.daiHo, mnnNgoai: hh.mnnNgoai }, x, mc.fs.xoiNgam, gw);
        xg.loi.forEach(function (m) { loi.push('Xói ngầm: ' + m); });
        if (!xg.loi.length) {
          kq.xoiNgam.vao = x;
          bang.push({ ma: '4.1', ten: 'Xói ngầm tại chân tường – cân bằng áp lực nước lỗ rỗng', fs: xg.F, fsYc: xg.fsYc, dat: xg.dat });
          bang.push({ ma: '4.2', ten: 'Xói ngầm tại chân tường – công thức Ks', fs: xg.Ks, fsYc: xg.fsYc, dat: xg.datKs });
        }
      }
    }
    kq.dat = loi.length || !bang.length ? null : bang.every(function (b) { return b.dat; });
    return kq;
  }

  function tinhUngDung(state, chung) {
    var loi = [];
    if (!state.matCat || !state.matCat.length) loi.push('Chưa có mặt cắt nào.');
    var ds = (state.matCat || []).map(function (mc) { return tinhMatCat(state, mc, chung); });
    var soKT = 0, soKD = 0;
    ds.forEach(function (m) { m.bang.forEach(function (b) { soKT++; if (!b.dat) soKD++; }); });
    return { matCat: ds, soKiemTra: soKT, soKhongDat: soKD, loi: loi };
  }

  OD.macDinhUngDung = macDinhUngDung;
  OD.calc.mcHieuLuc = mcHieuLuc;
  OD.calc.tinhMatCat = tinhMatCat;
  OD.calc.tinhUngDung = tinhUngDung;
})(globalThis.OD = globalThis.OD || {});
