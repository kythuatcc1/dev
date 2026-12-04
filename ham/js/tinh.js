// Tính toàn bộ dự án hầm: kết quả từng bài + trạng thái từng bước + điều kiện xuất hồ sơ đầy đủ.
//   HAM.tinhTatCa(state) → { bienPhap, bai: { id: kq }, buoc: [{ id, ten, so, bai, trangThai: true|false|null, ghi }], soXong, soBuoc, hoanTat, thieu: [tên bước], loi }
//   Trạng thái bước: bài gộp → theo bài (đạt / không đạt / chưa đủ số liệu); bước ngoài → người dùng đánh dấu "đã kiểm tra" (true) hoặc chưa (null);
//   "Dữ liệu chung": đủ số liệu cốt lõi → true; "Tổng hợp": true khi mọi bước trước đó đạt.
(function (HAM) {
  'use strict';

  function coSo(v) { return typeof v === 'number' && isFinite(v); }
  // Kiểm tra số liệu chung: loi = chặn (bước chưa đạt), canhBao = nghi ngờ (vẫn tính, hiện nhắc người dùng).
  function kiemTraChung(chung) {
    var h = chung.hinhHoc, d = chung.dat, loi = [], cb = [], z = function (x) { return coSo(x); };
    ['daiHo', 'chanTuong', 'mnnNgoai', 'mnnTrong', 'bienKhongTham'].forEach(function (k) { if (z(h[k]) && h[k] > 0) cb.push('Cao độ ' + k + ' = ' + h[k] + ' m dương: quy ước của phần mềm là âm dưới mặt đất (mặt đất = 0).'); });
    if (z(h.daiHo) && z(h.chanTuong) && h.chanTuong >= h.daiHo) loi.push('Chân tường vây (' + h.chanTuong + ' m) phải sâu hơn đáy hố đào (' + h.daiHo + ' m).');
    if (z(h.daiHo) && z(h.mnnTrong) && h.mnnTrong > h.daiHo) cb.push('MNN trong hố (' + h.mnnTrong + ' m) cao hơn đáy hố đào (' + h.daiHo + ' m): thường phải hạ nước xuống dưới đáy hố.');
    if (z(h.mnnNgoai) && z(h.mnnTrong) && h.mnnNgoai < h.mnnTrong) cb.push('MNN ngoài tường thấp hơn MNN trong hố: kiểm tra lại cao độ.');
    if (z(h.chanTuong) && z(h.bienKhongTham) && h.bienKhongTham > h.chanTuong) cb.push('Biên không thấm (' + h.bienKhongTham + ' m) cao hơn chân tường (' + h.chanTuong + ' m): kiểm tra lại.');
    if (z(d.gamma) && (d.gamma < 14 || d.gamma > 23)) cb.push('Dung trọng γ = ' + d.gamma + ' kN/m³ ngoài khoảng thường gặp 14–23.');
    if (z(d.Gs) && (d.Gs < 2.5 || d.Gs > 2.85)) cb.push('Tỷ trọng hạt Gs = ' + d.Gs + ' ngoài khoảng thường gặp 2,5–2,85.');
    if (z(d.e) && (d.e < 0.2 || d.e > 2.5)) cb.push('Hệ số rỗng e = ' + d.e + ' ngoài khoảng thường gặp 0,2–2,5.');
    return { loi: loi, canhBao: cb };
  }
  function chungDu(chung) { var h = chung.hinhHoc; return coSo(h.daiHo) && coSo(h.chanTuong) && coSo(h.mnnNgoai) && !kiemTraChung(chung).loi.length; }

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

  HAM.tinhTatCa = tinhTatCa; HAM.kiemTraChung = kiemTraChung;
})(globalThis.HAM = globalThis.HAM || {});
