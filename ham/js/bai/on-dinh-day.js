// Bài "Ổn định đáy hố đào" cắm vào CC1 Hầm. Hợp đồng bài (HAM.bai[id]):
//   macDinh() → trạng thái riêng · tinh(st, chung) → kq · trang.nhap/ketQua(app, ctx) · trangThai(st, kq) → true|false|null
//   tomTat(st, kq) → [{ mc, ma, ten, fs, fsYc, dat }] · chuongWord(st, kq, o) → phần tử docx · hinhPng(st, kq) → Promise<{ i: png }>
//   excel(wb, EJ, st, kq, opt) → [{ mc, ma, ten, fs, fsYc, dat }] (tham chiếu ô)
// Bài dùng thư viện của module on-dinh-day (namespace OD).
(function (HAM, OD) {
  'use strict';
  HAM.bai = HAM.bai || {};

  function chungOD(chung) { return chung ? { hinhHoc: chung.hinhHoc, dat: chung.dat } : null; }

  HAM.bai['on-dinh-day'] = {
    id: 'on-dinh-day', ten: 'Ổn định đáy hố đào', chuong: 'KIỂM TRA ỔN ĐỊNH ĐÁY HỐ ĐÀO',
    macDinh: function () { var s = OD.macDinhUngDung(); s.matCat = [OD.matCatMoi('Mặt cắt 1', { dungChung: true })]; return s; },
    tinh: function (st, chung) { return OD.calc.tinhUngDung(st, chungOD(chung)); },
    get trang() { return OD.giaoDien.trangMatCat; },
    trangThai: function (st, kq) {
      if (!kq || kq.loi.length || !kq.matCat.length) return null;
      if (kq.matCat.some(function (m) { return m.loi.length || !m.bang.length; })) return null;
      return kq.soKhongDat === 0;
    },
    tomTat: function (st, kq) {
      var ra = [];
      kq.matCat.forEach(function (m) { m.bang.forEach(function (b) { ra.push({ mc: m.mc.ten, ma: b.ma, ten: b.ten, fs: b.fs, fsYc: b.fsYc, dat: b.dat }); }); });
      return ra;
    },
    chuongWord: function (st, kq, o) { return OD.baoCao.chuong(st, kq, { so: o.so, hinh: o.hinh, dem: o.dem, tieuDe: this.chuong }); },
    hinhPng: function (st, kq) {
      return Promise.all(kq.matCat.map(function (m) { return OD.hinh.svgSangPng(OD.hinh.matCat(m.mc, { rong: 560, cao: 400 }), 560, 400); })).then(function (png) {
        var r = {}; png.forEach(function (p, i) { if (p) r[i] = p; }); return r;
      });
    },
    excel: function (wb, EJ, st, kq, opt) { return OD.xuat.themSheet(wb, EJ, st, kq, { tienTo: 'Day ho', chungRef: opt && opt.chungRef }); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.OD);
