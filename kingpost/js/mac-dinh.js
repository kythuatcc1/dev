// Trạng thái mặc định module Kingpost (hợp đồng module: macDinh, có phienBan) – giá trị người dùng đã chốt 30/11/2026.
//   - Vật liệu: mác mặc định Q345B (theo vật liệu "Q345" của mô hình ETABS), γm = 1,00 (Bảng 3 điểm 4 – trụ tạm),
//     γc = 0,95, E = 2,06·10⁵ MPa (Bảng B.1), lệch tâm thi công 1 %.
//   - Hình học: chiều cao dầm sàn 0,6 m, đào sâu 0,6 m dưới mỗi cốt sàn; cốt cuối cùng (Base của ETABS) là ĐÁY SÀN cuối,
//     giai đoạn đào cuối = đáy sàn − (chiều dày đài + bê tông lót), chiều dày đài cho nhiều trường hợp.
//   - Địa chất: dùng chung form địa chất móng cẩu tháp (MCT.data.mauDiaChat / MCT.calc.tinhDiaChat);
//     cao độ lớp (tính từ miệng hố khoan) + cotMatDat = cao độ trong hệ mô hình (Excel kingpost: −0,48).
(function (KP) {
  'use strict';
  KP.macDinh = {
    phienBan: 1,
    cheDo: 'tcvn',
    lechTam: 'bao',
    vatLieu: { E: 206000, gammaC: 0.95, n: 1, mLechTam: 0.01, mac: 'Q345B', gammaM: 'tam' },
    hinhHoc: {
      hDam: 0.6, daoThem: 0.6, dayDai: [0.8, 1.8, 3.1], betongLot: 0.1,
      muBo: 'Bảng 31', lienKet: 'Một đầu ngàm - một đầu khớp', giaiDoanCuoi: 'ngam-coc', gammaC: 1
    },
    diaChat: { cotMatDat: -0.48 },
    etabs: { nguon: 'group', group: 'KINGPOST', toHop: [], toHopCach: 'tat-ca', chayPhanTich: true },
    bangTay: {},
    nhomKP: []
  };
})(globalThis.KP = globalThis.KP || {});
