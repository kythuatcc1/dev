// Giao diện module Ổn định đáy hố đào – dựng trên khung dùng chung nen-tang/js/ha-tang.js (CC1.taoUngDung)
(function (OD, CC1) {
  'use strict';
  var U = CC1.ui;

  var MUC = [
    { nhom: 'Chung' },
    { id: 'du-an', ma: '', ten: 'Thông tin dự án' },
    { nhom: 'Số liệu' },
    { id: 'mat-cat', ma: '1', ten: 'Mặt cắt & số liệu' },
    { nhom: 'Kết quả' },
    { id: 'ket-qua', ma: '2', ten: 'Kết quả kiểm tra' }
  ];

  var TRANG = {};

  TRANG['du-an'] = {
    tieuDe: 'Thông tin dự án',
    moTa: 'Thông tin in trên khung tiêu đề, trang bìa, trang ký và nội dung văn bản của thuyết minh.',
    nhap: function (app) {
      return U.the('Thông tin chung', '<div class="grid-2">' + app.oChu('duAn.ten', 'Dự án') + app.oChu('duAn.goiThau', 'Gói thầu') +
        app.oChu('duAn.diaDiem', 'Địa điểm') + app.oChu('duAn.hangMuc', 'Hạng mục') + app.oChu('duAn.tenTM', 'Tên thuyết minh') + app.oChu('duAn.moTa', 'Dòng phụ đề in nghiêng dưới tên') +
        app.oChu('duAn.trangThai', 'Trạng thái hồ sơ (ô phải khung tiêu đề)') + '</div>') +
        U.the('Các đơn vị (trang ký)', '<div class="grid-2">' + app.oChu('duAn.chuDauTu', 'Chủ đầu tư') + app.oChu('duAn.tuVanGiamSat', 'Tư vấn giám sát') +
          app.oChu('duAn.nhaThau', 'Nhà thầu') + app.oChu('duAn.donViThamTra', 'Đơn vị thẩm tra') + '</div>') +
        U.the('Nội dung thuyết minh', app.oVan('thuyetMinh.tongQuan', '1.1 Tổng quan (mỗi dòng một đoạn; để trống = tự điền)', 3) +
          app.oVan('thuyetMinh.trinhTu', '1.2 Trình tự thi công (mỗi dòng một bước; để trống = bỏ mục)', 4) +
          app.oVan('thuyetMinh.coSo', '1.3 Cơ sở tính toán bổ sung (báo cáo địa chất, bản vẽ, yêu cầu chủ đầu tư…)', 3) +
          app.oVan('thuyetMinh.nhanXet', 'Nhận xét / kiến nghị thêm ở phần Kết luận (mỗi dòng một ý)', 3)) +
        U.the('Lưu / mở dự án và xuất thuyết minh', '<p class="hang-nut"><button type="button" class="btn" data-action="du-an-luu">Lưu dự án (.od.json)</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-mo">Mở dự án…</button>' +
          '<button type="button" class="btn btn-ghost" data-action="du-an-moi">Dự án mới</button>' +
          '<button type="button" class="btn" data-action="xuat-tm">Xuất thuyết minh (.docx)</button></p>' +
          '<p class="hint">Khi mở file Word, chọn <strong>Yes</strong> để cập nhật mục lục. Số liệu tự lưu trên máy này sau mỗi lần sửa.</p>');
    },
    ketQua: function () { return ''; }
  };

  var ctx = function (app) { return { P: '', st: app.state, kq: app.kq, chung: null }; };
  TRANG['mat-cat'] = {
    tieuDe: 'Mặt cắt & số liệu',
    moTa: 'Nhập cao độ (m, âm dưới mặt đất), đất đáy hố, mực nước ngầm và các kiểm tra cần làm cho từng mặt cắt hố đào.',
    nhap: function (app) { return OD.giaoDien.trangMatCat.nhap(app, ctx(app)); },
    ketQua: function (app) { return OD.giaoDien.trangMatCat.ketQua(app, ctx(app)); }
  };
  TRANG['ket-qua'] = {
    tieuDe: 'Kết quả kiểm tra',
    moTa: 'Tổng hợp hệ số an toàn của các kiểm tra ổn định đáy hố đào cho từng mặt cắt.',
    nhap: function () { return ''; },
    ketQua: function (app) { return OD.giaoDien.trangTongHop(app.kq, app.state); }
  };
  var HANH_DONG = OD.giaoDien.hanhDong;

  CC1.word.datCauHinh({ tenPhanMem: 'Ổn định đáy hố đào CC1', loaiBia: 'TÍNH TOÁN', tienToTen: '', nguoiTao: 'Phần mềm Ổn định đáy hố đào CC1' });
  var app = CC1.taoUngDung({
    module: 'on-dinh-day', ten: 'Ổn định đáy hố đào', phienBan: OD.macDinh.phienBan, khoaLuu: 'on-dinh-day.du-lieu.v1', duoiFile: '.od.json',
    macDinh: OD.macDinhUngDung, muc: MUC, trang: TRANG, trangDau: 'mat-cat', hanhDong: HANH_DONG,
    dongMoi: {},
    tinh: function (s) { return OD.calc.tinhUngDung(s); },
    phuDe: function (s) { return [s.duAn.ten, s.duAn.hangMuc].filter(Boolean).join(' · '); },
    tenDuAn: function (s) { return 'OnDinhDay_' + (s.duAn.ten || 'du-an'); },
    trangThaiMuc: function (id, a) {
      var k = a.kq; if (!k) return undefined;
      if (id === 'mat-cat') return k.matCat.some(function (m) { return m.loi.length; }) ? false : null;
      if (id === 'ket-qua') return k.matCat.some(function (m) { return m.loi.length || !m.bang.length; }) ? null : k.soKhongDat === 0;
      return undefined;
    },
    xuatThuyetMinh: function (a) {
      var k = a.kq;
      if (!k || !k.matCat || !k.matCat.length) return Promise.reject(new Error('Chưa có kết quả tính toán'));
      return (globalThis.docx ? Promise.resolve() : U.napScript('../nen-tang/vendor/docx-9.15.3.umd.js')).then(function () {
        return Promise.all(a.state.matCat.map(function (mc) { return OD.hinh.svgSangPng(OD.hinh.matCat(mc, { rong: 560, cao: 400 }), 560, 400); })).then(function (png) {
          var hinh = {}; png.forEach(function (p, i) { if (p) hinh[i] = p; });
          var doc = OD.baoCao.taoThuyetMinh(a.state, k, { hinh: hinh });
          return globalThis.docx.Packer.toBlob(doc).then(function (blob) { return { blob: blob, ten: OD.baoCao.tenFile(a.state) }; });
        });
      });
    }
  });
  OD.app = app.khoiDong();
})(globalThis.OD, globalThis.CC1);
