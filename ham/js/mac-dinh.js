// Trạng thái mặc định phần mềm CC1 Hầm (hợp đồng module: có phienBan).
//   bienPhap : '' | 'bottom-up' | 'semi-top-down' | 'top-down'
//   chung    : dữ liệu chung dùng cho nhiều bài (cao độ âm dưới mặt đất, đất đáy hố) – để trống tới khi người dùng nhập;
//              chung.mb = mặt bằng hố đào chỉ dùng cho hình 3D (L, B, dày tường, bước lưới, cao độ tầng chống / sàn)
//   hien3d   : lựa chọn hiển thị 3D (nguon 'etabs' – mặc định, mô hình ETABS khi có | 'so-do-minh-hoa'; group / nguonLay để lấy mô hình)
//   hinh3dEtabs: hình học thật lấy từ ETABS cho 3D { hinh: rutGonHinh(thanh-doc), nguon, layLuc } | null
//   bai      : trạng thái riêng của từng bài kiểm tra (HAM.bai[id].macDinh)
//   buocNgoai: kết quả kiểm tra ngoài phần mềm cho bước chưa có bài tính: { [idBuoc]: { xong, ketQua } }
(function (HAM) {
  'use strict';
  HAM.macDinh = { phienBan: 1 };

  HAM.macDinhUngDung = function () {
    var bai = {};
    Object.keys(HAM.bai || {}).forEach(function (id) { bai[id] = HAM.bai[id].macDinh(); });
    return {
      phienBan: HAM.macDinh.phienBan,
      duAn: { ten: '', goiThau: '', diaDiem: '', hangMuc: 'Thuyết minh tính toán biện pháp thi công phần hầm', tenTM: 'BIỆN PHÁP THI CÔNG PHẦN HẦM',
        moTa: '', trangThai: 'HỒ SƠ THẨM TRA', chuDauTu: '', tuVanGiamSat: '', nhaThau: 'TỔNG CÔNG TY XÂY DỰNG SỐ 1 - CTCP', donViThamTra: '' },
      thuyetMinh: { tongQuan: '', coSo: '', nhanXet: '' },
      bienPhap: '',
      chung: { hinhHoc: { daiHo: '', chanTuong: '', mnnNgoai: '', mnnTrong: '', bienKhongTham: '' }, dat: { ten: '', gamma: '', Gs: '', e: '' },
        mb: { dai: '', rong: '', dayTuong: '', luoiKP: '', loaiTuong: '', caoDoChong: '' } },
      hien3d: { nguon: 'etabs', group: 'ALL', nguonLay: 'group' },
      hinh3dEtabs: null,
      bai: bai,
      buocNgoai: {}
    };
  };

  // Số liệu mẫu (sheet SAND BOILING 1-1 của CC1) để chạy thử
  HAM.chungMau = function () {
    return { hinhHoc: { daiHo: -8.3, chanTuong: -13, mnnNgoai: -4, mnnTrong: -9.3, bienKhongTham: -20 }, dat: { ten: 'Cát xốp', gamma: 20.2, Gs: 2.67, e: 0.57 } };
  };
})(globalThis.HAM = globalThis.HAM || {});
