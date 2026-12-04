// Thuyết minh Word chung của biện pháp hầm, ghép theo luồng bước (khung CC1 nen-tang/js/word.js):
//   1. TỔNG QUAN BIỆN PHÁP  – mô tả, các bước kiểm tra và trạng thái, cơ sở / tiêu chuẩn (+ dòng BẢN NHÁP nếu còn bước chưa xong)
//   2. DỮ LIỆU CHUNG         – cao độ, đất đáy hố
//   3… Mỗi bước một chương   – bài gộp: chương của bài (HAM.bai[id].chuongWord); bước kiểm tra ngoài: kết luận người dùng ghi; chưa làm: nêu rõ chưa thực hiện
//   Cuối: KẾT LUẬN           – bảng tình trạng các bước + bảng mọi kiểm tra của các bài, nhận xét
(function (HAM, CC1) {
  'use strict';
  HAM.xuat = HAM.xuat || {};
  function W() { return CC1.word; }
  function dong(txt) { return String(txt == null ? '' : txt).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function capBang(text) { return W().p(text, { bold: true, italics: true, align: W().D().AlignmentType.CENTER, keepNext: true, spacing: { before: 140, after: 60 } }); }
  function boDem() { var d = {}; return function (loai, c) { var k = loai + c; d[k] = (d[k] || 0) + 1; return loai + ' ' + c + '.' + d[k]; }; }
  var TEN_TT = function (b) { return b.trangThai === true ? 'đạt' : b.trangThai === false ? 'KHÔNG ĐẠT' : (b.ghi || 'chưa hoàn tất'); };

  function buocChuong(bp) { return bp.buoc.filter(function (b) { return b.id !== 'du-lieu' && b.id !== 'tong-hop'; }); }

  function chuong1(s, k, bp) {
    var w = W(), ra = [].concat(w.tieuDeSo('1. TỔNG QUAN BIỆN PHÁP', 1)), tm = s.thuyetMinh || {};
    if (!k.hoanTat) ra.push(w.doan('BẢN NHÁP – chưa hoàn tất các bước: ' + k.thieu.join('; ') + '.', { bold: true, color: 'FF0000' }));
    ra = ra.concat(w.tieuDeSo('1.1. Biện pháp thi công', 2));
    ra.push(w.doan('Biện pháp thi công hầm: ' + bp.ten + '. ' + bp.moTa));
    dong(tm.tongQuan).forEach(function (t) { ra.push(w.doan(t)); });
    ra = ra.concat(w.tieuDeSo('1.2. Các bước kiểm tra', 2));
    k.buoc.filter(function (b) { return b.id !== 'tong-hop'; }).forEach(function (b) { ra.push(w.gach('Bước ' + b.so + ' – ' + b.ten + ': ' + TEN_TT(b) + '.')); });
    ra = ra.concat(w.tieuDeSo('1.3. Cơ sở và tiêu chuẩn tính toán', 2));
    dong(tm.coSo).forEach(function (t) { ra.push(w.gach(t)); });
    var da = {};
    bp.buoc.forEach(function (b) { if (b.huongDan) b.huongDan.tieuChuan.forEach(function (t) { if (!da[t]) { da[t] = 1; ra.push(w.gach(t)); } }); });
    return ra;
  }

  function chuong2(s) {
    var w = W(), f = w.f, h = s.chung.hinhHoc, d = s.chung.dat, ra = [].concat(w.tieuDeSo('2. DỮ LIỆU CHUNG', 1));
    ra.push(w.doan('Các số liệu chung của dự án dùng cho nhiều bài kiểm tra (cao độ theo mốc mặt đất = 0, âm dưới mặt đất).'));
    var so = function (v, dd) { return typeof v === 'number' ? f(v, dd) : '–'; };
    return ra.concat(w.bangThongSo([
      { nhan: 'Hình học và mực nước', dam: true, thut: 0 },
      { nhan: 'Cao độ đáy hố đào', ky: 'z_{đáy}', gt: so(h.daiHo, 2), dv: 'm' },
      { nhan: 'Cao độ chân tường vây', ky: 'z_{chân}', gt: so(h.chanTuong, 2), dv: 'm' },
      { nhan: 'Cao độ MNN ngoài tường vây', ky: 'z_{MNN,ng}', gt: so(h.mnnNgoai, 2), dv: 'm' },
      { nhan: 'Cao độ MNN trong hố đào (sau hạ nước)', ky: 'z_{MNN,tr}', gt: so(h.mnnTrong, 2), dv: 'm' },
      { nhan: 'Cao độ biên không thấm', ky: 'z_{KT}', gt: so(h.bienKhongTham, 2), dv: 'm' },
      { nhan: 'Đất đáy hố đào' + (d.ten ? ' (' + d.ten + ')' : ''), dam: true, thut: 0 },
      { nhan: 'Dung trọng tự nhiên', ky: 'γ', gt: so(d.gamma, 2), dv: 'kN/m^{3}' },
      { nhan: 'Tỷ trọng hạt', ky: 'G_{s}', gt: so(d.Gs, 2), dv: '' },
      { nhan: 'Hệ số rỗng', ky: 'e', gt: so(d.e, 2), dv: '' }
    ], { thut: 360 }));
  }

  function chuongNgoai(s, b, n) {
    var w = W(), nn = s.buocNgoai[b.id] || {}, ra = [].concat(w.tieuDeSo(n + '. ' + b.ten.toUpperCase(), 1));
    if (nn.xong) {
      ra.push(w.doan('Nội dung kiểm tra bước này được thực hiện bằng bảng tính / module riêng ngoài phần mềm CC1 Hầm; kết quả và kết luận như sau.'));
      (dong(nn.ketQua).length ? dong(nn.ketQua) : ['(chưa ghi kết quả)']).forEach(function (t) { ra.push(w.gach(t)); });
    } else ra.push(w.doan('Chưa thực hiện kiểm tra bước này trong hồ sơ.', { bold: true, color: 'FF0000' }));
    return ra;
  }

  function ketLuan(s, k, bp, n, dem) {
    var w = W(), f = w.f, tm = s.thuyetMinh || {}, ra = [].concat(w.tieuDeSo(n + '. KẾT LUẬN', 1));
    var hang = k.buoc.filter(function (b) { return b.id !== 'tong-hop'; }).map(function (b) { return [String(b.so), b.ten, b.trangThai === true ? 'ĐẠT' : b.trangThai === false ? 'KHÔNG ĐẠT' : 'CHƯA XONG']; });
    ra = ra.concat(capBang(dem('Bảng', n) + ' Tình trạng các bước kiểm tra')).concat(w.bangDayDu(['Bước', 'Nội dung', 'Kết luận'], hang, [900, 6038, 2000], { canhTrai: [1], co: 22 }));
    var ds = [];
    Object.keys(HAM.bai).forEach(function (id) { if (bp.buoc.some(function (b) { return b.bai === id; })) ds = ds.concat(HAM.bai[id].tomTat(s.bai[id], k.bai[id])); });
    if (ds.length) ra = ra.concat(capBang(dem('Bảng', n) + ' Tổng hợp các kiểm tra của bài tính trong phần mềm'))
      .concat(w.bangDayDu(['Mặt cắt', 'Kiểm tra'].concat(ds.some(function (x) { return x.gh; }) ? ['Giá trị tính', 'Giới hạn / yêu cầu'] : ['FS tính', 'FS yêu cầu'], ['Kết luận']), ds.map(function (x) { return [x.mc, x.ten, f(x.fs, 3), f(x.fsYc, 2), x.dat ? 'ĐẠT' : 'KHÔNG ĐẠT']; }),
        [1600, 3638, 1200, 1500, 1700], { canhTrai: [0, 1], co: 22 }));
    ra.push(w.doan(k.hoanTat ? 'Tất cả ' + k.soBuoc + ' bước kiểm tra của biện pháp ' + bp.ten + ' đều ĐẠT.'
      : 'Hồ sơ chưa hoàn tất (BẢN NHÁP): còn ' + k.thieu.length + ' bước chưa đạt hoặc chưa kiểm tra – ' + k.thieu.join('; ') + '.', { bold: true }));
    dong(tm.nhanXet).forEach(function (t) { ra.push(w.gach(t)); });
    return ra;
  }

  // tuyChon.hinh = { idBai: { chỉ số mặt cắt: { data, w, h } } }
  function taoThuyetMinh(s, k, tuyChon) {
    var bp = HAM.bienPhap[s.bienPhap];
    if (!bp) throw new Error('Chưa chọn biện pháp thi công.');
    var dem = boDem(), hinh = (tuyChon && tuyChon.hinh) || {};
    var noiDung = [].concat(chuong1(s, k, bp)).concat(chuong2(s)), n = 2;
    buocChuong(bp).forEach(function (b) {
      n++;
      var bai = b.bai && HAM.bai[b.bai];
      if (bai) noiDung = noiDung.concat(bai.chuongWord(s.bai[b.bai], k.bai[b.bai], { so: n, hinh: hinh[b.bai] || {}, dem: dem }));
      else noiDung = noiDung.concat(chuongNgoai(s, b, n));
    });
    noiDung = noiDung.concat(ketLuan(s, k, bp, n + 1, dem));
    return W().taoTaiLieu(s, { tenTM: s.duAn.tenTM || 'BIỆN PHÁP THI CÔNG PHẦN HẦM', moTa: s.duAn.moTa || ('BIỆN PHÁP ' + bp.ten.toUpperCase()), tieuDe: 'Thuyết minh biện pháp thi công hầm ' + bp.ten,
      hangMuc: s.duAn.hangMuc || 'Thuyết minh tính toán biện pháp thi công phần hầm', noiDung: noiDung });
  }
  function tenFile(s, k) { return CC1.word.tenFileAn(['Thuyet_minh_ham', s.bienPhap, s.duAn.ten, k && !k.hoanTat ? 'BAN_NHAP' : ''].filter(Boolean).join('_')) + '.docx'; }

  HAM.xuat.thuyetMinh = taoThuyetMinh; HAM.xuat.tenFileThuyetMinh = tenFile;
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
