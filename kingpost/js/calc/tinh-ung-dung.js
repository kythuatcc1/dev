// Trạng thái giao diện kingpost ↔ tính toán (hàm thuần, dùng cho app.js và test).
//   macDinhUngDung()            : trạng thái app mới (dự án, ETABS, vật liệu, tiết diện SD, hình học, địa chất)
//   nhanKetQuaEtabs(state, kq)  : nhận kết quả cầu nối kingpost-doc (lượt đọc danh sách hoặc có nội lực) vào trạng thái:
//                                 cốt sàn theo Story, kích thước H gốc cho tiết diện SD, mác thép theo tên vật liệu
//   tinhUngDung(state)          : nhập ETABS → địa chất → tinhTatCa ; trả { coSo, nhap, dc, lop, r, loi }
// Địa chất dùng MCT.calc.tinhDiaChat của module móng cẩu tháp (nạp trước).
(function (KP) {
  'use strict';
  KP.calc = KP.calc || {};
  function sao(o) { return JSON.parse(JSON.stringify(o)); }

  function macDinhUngDung() {
    var md = KP.macDinh;
    var dc = globalThis.MCT && MCT.data && MCT.data.mauDiaChat ? sao(MCT.data.mauDiaChat) : { hoKhoan: '', MNN: 0, lop: [], caoDoDay: -60, sptBuoc: 2, spt: [] };
    dc.cotMatDat = md.diaChat.cotMatDat;
    return {
      phienBan: md.phienBan,
      duAn: { ten: '', goiThau: '', diaDiem: '', hangMuc: 'Thuyết minh tính toán biện pháp thi công phần hầm', tenTM: 'BIỆN PHÁP THI CÔNG PHẦN HẦM',
        moTa: 'KIỂM TRA KINGPOST', trangThai: 'HỒ SƠ THẨM TRA',
        chuDauTu: '', tuVanGiamSat: '', nhaThau: 'TỔNG CÔNG TY XÂY DỰNG SỐ 1 - CTCP', donViThamTra: '' },
      // nội dung thuyết minh do người dùng nhập (để trống = tự điền / bỏ qua), hình minh hoạ (nhị phân trong IndexedDB – KP.hinh)
      thuyetMinh: { tongQuan: '', trinhTu: '', coSo: '', tieuChuan: '', phanMem: '', phuTai: '', taiTrong: '', toHopTai: '',
        soCayChinh: 5, phuLuc: true, hinh: [] },
      etabs: { nguon: md.etabs.nguon, group: md.etabs.group, toHopCach: md.etabs.toHopCach, toHopChon: [], chayPhanTich: md.etabs.chayPhanTich, duongDan: '',
        danhSach: null, ketQua: null, layLuc: '' },
      vatLieu: sao(md.vatLieu),
      tinhToan: { cheDo: md.cheDo, lechTam: md.lechTam, macTuEtabs: true },
      tietDien: { sd: {} },
      hinhHoc: { tang: [], dayDai: sao(md.hinhHoc.dayDai), betongLot: md.hinhHoc.betongLot, muBo: md.hinhHoc.muBo, lienKet: md.hinhHoc.lienKet,
        giaiDoanCuoi: md.hinhHoc.giaiDoanCuoi, gammaC: md.hinhHoc.gammaC, hDam: md.hinhHoc.hDam, daoThem: md.hinhHoc.daoThem,
        daiMacDinh: '', daiCay: [] },
      diaChat: dc
    };
  }

  function nhanKetQuaEtabs(state, kq) {
    var ghiChu = [];
    if (kq.noiLuc) { state.etabs.ketQua = kq; state.etabs.layLuc = new Date().toISOString(); }
    else state.etabs.danhSach = kq;
    var n = KP.calc.nhapTuEtabs(kq);
    var D = KP.calc.dungTrangThai;
    // cốt sàn: dựng lại khi chưa có hoặc danh sách Story khác
    var tangMoi = D.tangTuEtabs(n.goiYTang, { hDam: state.hinhHoc.hDam, daoThem: state.hinhHoc.daoThem });
    var cu = (state.hinhHoc.tang || []).map(function (t) { return t.story + '@' + t.cote; }).join('|');
    if (tangMoi.length && cu !== tangMoi.map(function (t) { return t.story + '@' + t.cote; }).join('|')) {
      state.hinhHoc.tang = tangMoi;
      ghiChu.push('Đã lấy ' + tangMoi.length + ' cốt từ Story ETABS (h dầm ' + state.hinhHoc.hDam + ' m, đào sâu ' + state.hinhHoc.daoThem + ' m) – kiểm tra ở trang Cốt sàn & giai đoạn.');
    }
    // danh sách cây kingpost để chọn đài giai đoạn cuối: giữ lựa chọn cũ theo nhãn, thêm cây mới (mặc định), bỏ cây không còn
    var cu = {}; (state.hinhHoc.daiCay || []).forEach(function (x) { cu[x.label] = x.dai; });
    var nhan = []; n.cot.forEach(function (c) { if (nhan.indexOf(c.label) < 0) nhan.push(c.label); });
    state.hinhHoc.daiCay = nhan.map(function (l) { return { label: l, dai: cu[l] === undefined ? '' : cu[l] }; });
    Object.keys(n.tietDien).forEach(function (ten) {
      var s = n.tietDien[ten];
      if (s.chuaDu && !state.tietDien.sd[ten]) {
        var kt = D.kichThuocTuTen(ten, n.tietDien) || { H: null, B: null, tw: null, tf: null };
        state.tietDien.sd[ten] = { H: kt.H, B: kt.B, tw: kt.tw, tf: kt.tf };
        ghiChu.push('Tiết diện ' + ten + ' (' + (s.etabs.loai || '?') + '): dùng đặc trưng ETABS, kích thước H gốc ' +
          (kt.theo ? 'lấy theo ' + kt.theo : 'cần nhập') + ' – xem trang Tiết diện & vật liệu.');
      }
    });
    if (state.tinhToan.macTuEtabs) {
      var tenVL = Object.keys(kq.vatLieu || {})[0];
      var mac = D.macTuEtabs(tenVL);
      if (mac && mac !== state.vatLieu.mac) { state.vatLieu.mac = mac; ghiChu.push('Mác thép ' + mac + ' theo vật liệu "' + tenVL + '" của ETABS.'); }
    }
    return ghiChu;
  }

  function bangTayTu(state, n0) {
    var bt = {};
    Object.keys(state.tietDien.sd || {}).forEach(function (ten) {
      var kt = state.tietDien.sd[ten], s = n0.tietDien[ten];
      if (!s || !kt || !(kt.H > 0 && kt.B > 0 && kt.tw > 0 && kt.tf > 0)) return;
      bt[ten] = KP.calc.dungTrangThai.tietDienSD(s.etabs, kt);
    });
    return bt;
  }

  function tinhUngDung(state) {
    var kq = state.etabs.ketQua;
    var dc = globalThis.MCT && MCT.calc && MCT.calc.tinhDiaChat ? MCT.calc.tinhDiaChat(state.diaChat) : { hopLe: false, loi: ['Chưa nạp module địa chất'] };
    var lop = dc.hopLe ? KP.calc.dungTrangThai.lopTuDiaChat(dc, state.diaChat.cotMatDat) : [];
    if (!kq) return { coSo: false, dc: dc, lop: lop, loi: ['Chưa có số liệu ETABS – lấy từ ETABS hoặc nhập file kết quả ở trang Số liệu ETABS.'] };
    var n0 = KP.calc.nhapTuEtabs(kq);
    var nhap = KP.calc.nhapTuEtabs(kq, { bangTay: bangTayTu(state, n0) });
    var loi = nhap.loi.slice();
    if (!dc.hopLe) loi = loi.concat(dc.loi.map(function (x) { return 'Địa chất: ' + x; }));
    if (!(state.hinhHoc.tang || []).length) loi.push('Chưa có cốt sàn.');
    if (loi.length) return { coSo: true, nhap: nhap, dc: dc, lop: lop, loi: loi };
    var hh = state.hinhHoc;
    var r = KP.calc.tinhTatCa({
      vatLieu: state.vatLieu, tietDien: nhap.tietDien, ganTietDien: nhap.ganTietDien, noiLuc: nhap.noiLuc,
      hinhHoc: { tang: hh.tang, dayDai: (hh.dayDai || []).filter(function (v) { return typeof v === 'number' && v >= 0; }), betongLot: hh.betongLot,
        lop: lop, E: state.vatLieu.E * 1000, muBo: hh.muBo, lienKet: hh.lienKet, giaiDoanCuoi: hh.giaiDoanCuoi, gammaC: hh.gammaC },
      lechTam: state.tinhToan.lechTam, cheDo: state.tinhToan.cheDo,
      daiChon: { macDinh: hh.daiMacDinh === '' || hh.daiMacDinh == null ? null : Number(hh.daiMacDinh),
        theoCay: (function () { var m = {}; (hh.daiCay || []).forEach(function (x) { if (x.dai !== '' && x.dai != null) m[x.label] = Number(x.dai); }); return m; })() }
    });
    var coNL = {}; nhap.noiLuc.forEach(function (x) { coNL[x.story] = true; });
    var canhBao = [];
    (r.hinhHoc ? r.hinhHoc.giaiDoan : []).forEach(function (g) { if (!coNL[g.story]) canhBao.push('Giai đoạn ' + g.giaiDoan + ' (Story ' + g.story + '): chưa có nội lực của Story này – chọn Story khác cho cốt sàn hoặc lấy lại số liệu từ ETABS.'); });
    return { coSo: true, nhap: nhap, dc: dc, lop: lop, r: r, loi: r.hopLe ? [] : r.loi, canhBao: canhBao };
  }

  KP.macDinhUngDung = macDinhUngDung;
  KP.calc.nhanKetQuaEtabs = nhanKetQuaEtabs;
  KP.calc.tinhUngDung = tinhUngDung;
})(globalThis.KP = globalThis.KP || {});
