// Trạng thái mặc định module Tường vây (hợp đồng module: macDinh, có phienBan) – số liệu mẫu theo file Excel
// NUT_TUONG_VAY_5574_2018 (dự án MD3-1, tường vây hố khoan HK7). Quyết định đã chốt với người dùng 02/12/2026:
//   - Chế độ tính chọn được: 'tcvn' (TCVN 5574:2018, mặc định) hoặc 'excel' (như Excel cũ để đối chiếu hồ sơ đã nộp).
//   - Hệ số triết giảm 0,7 áp cho Rb, Rbt, Rb,ser, Rbt,ser; Eb giữ theo cấp bền. Dải tính 1 m, h = 1 m.
//   - Chỉ TCVN 5574:2018; hệ số mô men dài hạn (0,7) và hệ số vượt tải (1,0) là ô nhập.
//   - Số liệu Plaxis: cầu nối Plaxis 2D CONNECT V22+ (lấy bao các giai đoạn đã chọn) hoặc nhập file; lực dọc lấy từ ETABS (Pier / Section Cut).
(function (TV) {
  'use strict';
  TV.macDinh = {
    phienBan: 1,
    cheDo: 'tcvn',
    vatLieu: { macBT: 'B35', macThep: 'CB500-V', heSo: 0.7 },
    tuong: { ten: 'Tường vây D1000 hố khoan HK7', b: 1000, h: 1000, abv: 75, asp: 30,
      dai: { phi: 10, buoc: 200, buocNgang: 200 }, cotDinh: 0, cotDay: -25.7 },
    // mỗi dòng: z = cao độ ĐỈNH vùng bố trí thép (m), l1, l2 = lớp 1, lớp 2 (T28a100 = ϕ28 a100); vùng kéo dài tới dòng kế tiếp
    thep: {
      ngoai: [{ z: 0, l1: 'T28a100', l2: '' }, { z: -14.9, l1: 'T20a100', l2: '' }],
      trong: [{ z: 0, l1: 'T18a200', l2: '' }, { z: -6, l1: 'T16a200', l2: '' }, { z: -9.1, l1: 'T16a200', l2: 'T16a200' }, { z: -20.8, l1: 'T16a200', l2: '' }]
    },
    tinh: { nVuotTai: 1, mDaiHan: 0.7, aNgan: 0.3, aDai: 0.2, beta: 1.3, phi2: 0.5, phi3: 1, phi1Dai: 1.4, epsRed: 0.0015,
      xetN: true, phuongPhapCat: 'nghieng', daoDauM: false },
    // số liệu đã nhận (dùng để tính): rows = nội lực Plaxis theo nút, etabsN = lực dọc ETABS theo cao độ (kN/m)
    chiTiet: { mat: 'ngoai', i: -1 },
    soLieu: { rows: [], etabsN: [], nguonPlaxis: '', nguonEtabs: '' },
    plaxis: { host: 'localhost', cong: 10001, matKhau: '', python: '', tam: 0, chon: [], ketQua: null, layLuc: '', bangDan: '' },
    etabs: { duongDan: '', danhSach: null, ketQua: null, layLuc: '', chonPier: [], cachToHop: 'tat-ca', chonToHop: [], rongPier: 1, chayPhanTich: true,
      deltaZ: 0, nguonN: 'bao', bangDan: '', tangDan: '' },
    duAn: { ten: '', diaDiem: '', chuDauTu: '', nhaThau: 'TỔNG CÔNG TY XÂY DỰNG SỐ 1 - CTCP', hangMuc: 'Kiểm tra tường vây',
      tenTM: 'KIỂM TRA TƯỜNG VÂY', moTa: 'KIỂM TRA THÉP VÀ NỨT TƯỜNG VÂY', trangThai: 'HỒ SƠ THẨM TRA', tuVanGiamSat: '', donViThamTra: '', goiThau: '' },
    thuyetMinh: { tongQuan: '', coSo: '', ghiChuTai: '', phuLuc: true },
    hien3d: { cheDo: 'max' }   // hình 3D (chỉ màn hình): tô màu theo 'max' | 'uon' | 'nut'
  };
})(globalThis.TV = globalThis.TV || {});
