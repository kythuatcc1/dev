// Tính toàn bộ dự án hầm: kết quả từng bài + trạng thái từng bước + điều kiện xuất hồ sơ đầy đủ.
//   HAM.tinhTatCa(state) → { bienPhap, bai: { id: kq }, buoc: [{ id, ten, so, bai, trangThai: true|false|null, ghi }], soXong, soBuoc, hoanTat, thieu: [tên bước], loi }
//   Trạng thái bước: bài gộp → theo bài (đạt / không đạt / chưa đủ số liệu); bước ngoài → người dùng đánh dấu "đã kiểm tra" (true) hoặc chưa (null);
//   "Dữ liệu chung": đủ số liệu cốt lõi → true; "Tổng hợp": true khi mọi bước trước đó đạt.
(function (HAM) {
  'use strict';

  function coSo(v) { return typeof v === 'number' && isFinite(v); }
  function chungDu(chung) { var h = chung.hinhHoc; return coSo(h.daiHo) && coSo(h.chanTuong) && coSo(h.mnnNgoai); }

  function tinhTatCa(state) {
    var bp = HAM.bienPhap[state.bienPhap], ra = { bienPhap: state.bienPhap, bai: {}, buoc: [], soXong: 0, soBuoc: 0, hoanTat: false, thieu: [], loi: [] };
    if (!bp) return ra;
    Object.keys(HAM.bai).forEach(function (id) { ra.bai[id] = HAM.bai[id].tinh(state.bai[id], state.chung, state); });
    var so = 0;
    bp.buoc.forEach(function (b) {
      var tt, ghi = '', sttSo = '';
      if (b.id === 'tong-hop') tt = null;
      else {
        so++; sttSo = so;
        if (b.id === 'du-lieu') tt = chungDu(state.chung) ? true : null;
        else if (b.bai) { tt = HAM.bai[b.bai].trangThai(state.bai[b.bai], ra.bai[b.bai]); if (tt === null) ghi = 'chưa đủ số liệu'; else if (!tt) ghi = 'có kiểm tra không đạt'; }
        else if (b.huongDan === null) { tt = null; ghi = 'đang soạn'; }
        else { var nn = state.buocNgoai[b.id]; tt = nn && nn.xong ? true : null; ghi = tt ? 'kiểm tra ngoài phần mềm' : 'chưa kiểm tra'; }
      }
      ra.buoc.push({ id: b.id, ten: b.ten, so: sttSo, bai: b.bai, trangThai: tt, ghi: ghi });
    });
    var truoc = ra.buoc.filter(function (b) { return b.id !== 'tong-hop'; });
    ra.soBuoc = truoc.length; ra.soXong = truoc.filter(function (b) { return b.trangThai === true; }).length;
    ra.thieu = truoc.filter(function (b) { return b.trangThai !== true; }).map(function (b) { return b.so + '. ' + b.ten; });
    ra.hoanTat = !ra.thieu.length;
    var th = ra.buoc.filter(function (b) { return b.id === 'tong-hop'; })[0];
    if (th) th.trangThai = ra.hoanTat ? true : null;
    return ra;
  }

  HAM.tinhTatCa = tinhTatCa;
})(globalThis.HAM = globalThis.HAM || {});
