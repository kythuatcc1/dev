// Trạng thái mặc định module Ổn định đáy hố đào (namespace OD) – hợp đồng module: có phienBan.
// Hệ số an toàn yêu cầu lấy theo file Excel SAND_BOILING của CC1 (người dùng đổi được theo yêu cầu dự án):
//   EC7 γG,dst = 1,35 / γG,stb = 0,9 (FS = 1,5) · gradient tới hạn 2,0 · Terzaghi 1,5 · bùng nền 1,2 · xói ngầm chân tường 1,4.
// Số liệu mặt cắt mẫu = sheet "SAND BOILING 1-1" (chỉ là ví dụ – thay bằng số liệu dự án).
(function (OD) {
  'use strict';
  OD.macDinh = {
    phienBan: 1,
    cheDo: 'hieu-chinh',
    thongSo: { gammaW: 10, heSoDst: 1.35, heSoStb: 0.9 }
  };

  // tuyChon.dungChung = true: lấy cao độ / đất từ dữ liệu chung của dự án hầm (khi chạy trong phần mềm CC1 Hầm)
  OD.matCatMoi = function (ten, tuyChon) {
    return {
      ten: ten || 'Mặt cắt 1', giaiDoan: 'Giai đoạn đào xuống đáy hố', ghiChu: '', dungChung: !!(tuyChon && tuyChon.dungChung),
      hinhHoc: { chanTuong: -13, daiHo: -8.3, mnnNgoai: -4, mnnTrong: -9.3, bienThamNgoai: '', bienKhongTham: -20, beRongDay: 24 },
      dat: { ten: 'Cát xốp', gamma: 20.2, Gs: 2.67, e: 0.57 },
      fs: { gradient: 2, terzaghi: 1.5, bungNen: 1.2, xoiNgam: 1.4 },
      bat: { catSoi: true, bungNen: false, xoiNgam: false },
      bungNen: { dayLop: -29.7, lop: [{ ten: 'Lớp 2', cotDay: -18.9, gamma: 19.3 }, { ten: 'Lớp 3', cotDay: -23.4, gamma: 20 }, { ten: 'Lớp 4', cotDay: -29.7, gamma: 18.8 }] },
      xoiNgam: { Nf: 5, Ne: 9, n: 4, k: 7.2e-6, haMNN: '', gammaP: '', bienKhongTham: '' }
    };
  };
})(globalThis.OD = globalThis.OD || {});
