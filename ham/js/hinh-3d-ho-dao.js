// CC1 Hầm – dựng cảnh 3D (số liệu thuần, vẽ bằng nen-tang/js/hinh-3d.js):
//   HAM.hinh3d.canhHoDao(state, kq)  → sơ đồ hố đào từ số liệu nhập: mặt đất, tường vây, mực nước, tầng chống / sàn, kingpost, cọc
//   HAM.hinh3d.canhEtabs(state, kq)  → mô hình thật lấy qua cầu nối ETABS (thanh + vỏ) của các bài, tô màu theo hệ số sử dụng
//   HAM.hinh3d.nhomKiemTra(state, kq)→ gom kết quả kiểm tra theo bộ phận (tường, hệ chống, kingpost, sàn, đáy hố) cho trang tổng quan
//   HAM.hinh3d.rutGonHinh(kq)        → hình học gọn của kết quả cầu nối "thanh-doc" để lưu trong st.etabsTD.hinh
// Quy ước: toạ độ m; z = cao độ (mặt đất 0, âm xuống); hố đào chữ nhật dài L theo x, rộng B theo y, tâm tại gốc.
// Phần sơ đồ chỉ để hình dung: vị trí thanh chống, kingpost là bố trí minh hoạ theo bước lưới nhập – không thay bản vẽ.
(function (HAM) {
  'use strict';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };

  // bài → bộ phận trên hình
  var NHOM = [
    { id: 'tuong', ten: 'Tường vây', bai: ['tuong-vay', 'cu-larsen', 'coc-vay', 'plaxis-tuong', 'chuyen-vi-tuong'] },
    { id: 'chong', ten: 'Hệ chống / shoring', bai: ['he-chong-thep', 'he-chong-semi', 'lien-ket-chong', 'lien-ket-semi', 'san-thao-tac', 'nen-coppha'] },
    { id: 'kp', ten: 'Kingpost và cọc', bai: ['kingpost', 'coc-kingpost', 'dau-coc', 'lien-ket-kingpost', 'lien-ket-bctt'] },
    { id: 'san', ten: 'Sàn, dầm làm chống', bai: ['kt-dam', 'kt-san', 'ttgh1-dam', 'ttgh2-dam', 'gia-cuong-dam', 'xuyen-thung', 'pmh-san', 'ea-san', 'to-hop-tai'] },
    { id: 'day', ten: 'Đáy hố đào', bai: ['on-dinh-day'] }
  ];
  var NHOM_CUA = {};
  NHOM.forEach(function (n) { n.bai.forEach(function (b) { NHOM_CUA[b] = n.id; }); });

  function so(v, k) {
    if (!num(v)) return '–';
    var s = Math.abs(v).toFixed(k == null ? 2 : k).replace('.', ',');
    return (v < 0 ? '−' : '') + s;
  }
  function caoDo(v) { return v === 0 ? '±0,00' : (v > 0 ? '+' : '') + so(v); }

  /** Hệ số sử dụng của một dòng tomTat: ≤ 1 là đạt (giá trị / giới hạn, hoặc FS yêu cầu / FS tính với kiểm tra kiểu ≥). */
  function heSoTomTat(x) {
    if (!x || !num(x.fs) || !num(x.fsYc) || x.fsYc === 0 || x.fs === 0) return null;
    var r = x.fs / x.fsYc, nghich = 1 / r;
    // chiều so sánh (≤ hay ≥) không ghi trong tomTat → chọn tỷ số khớp kết luận; chưa có kết luận: gh → giá trị / giới hạn
    if (x.dat === true) return r <= 1 + 1e-9 ? r : nghich;
    if (x.dat === false) return r > 1 + 1e-9 ? r : nghich;
    return x.gh || x.fsYc === 1 ? r : nghich;
  }

  function buocCua(state, baiId) {
    var bp = HAM.bienPhap && HAM.bienPhap[state.bienPhap];
    var b = bp && bp.buoc.filter(function (x) { return x.bai === baiId; })[0];
    return b ? 'b-' + b.id : null;
  }
  function baiTrongBp(state) {
    var bp = HAM.bienPhap && HAM.bienPhap[state.bienPhap];
    return bp ? bp.buoc.filter(function (b) { return b.bai; }).map(function (b) { return b.bai; }) : [];
  }

  function nhomKiemTra(state, kq) {
    var ra = {}, ds = [];
    NHOM.forEach(function (n) { ra[n.id] = { id: n.id, ten: n.ten, heSo: null, dat: null, muc: [], coBai: false }; });
    baiTrongBp(state).forEach(function (id) {
      var nid = NHOM_CUA[id] || 'san', g = ra[nid], bai = HAM.bai && HAM.bai[id], k = kq && kq.bai && kq.bai[id];
      g.coBai = true;
      if (!bai || !k) return;
      var tt = [];
      try { tt = bai.tomTat(state.bai[id], k) || []; } catch (e) { tt = []; }
      tt.forEach(function (x) {
        var u = heSoTomTat(x), m = { bai: id, nhom: nid, mc: x.mc, ten: x.ten, heSo: u, dat: x.dat, trang: buocCua(state, id) };
        g.muc.push(m); ds.push(m);
        if (num(u)) g.heSo = num(g.heSo) ? Math.max(g.heSo, u) : u;
        g.dat = g.dat === false || x.dat === false ? false : (x.dat === true ? true : g.dat);
      });
    });
    return { nhom: ra, ds: ds, thuTu: NHOM.map(function (n) { return n.id; }) };
  }

  // hệ số theo tên dòng trong kết quả một bài (dòng có heSoSd và in.ten / ten)
  function heSoTheoTen(kqBai) {
    var m = {};
    if (!kqBai || typeof kqBai !== 'object') return m;
    Object.keys(kqBai).forEach(function (k) {
      var v = kqBai[k];
      if (!Array.isArray(v)) return;
      v.forEach(function (x) {
        if (!x || !num(x.heSoSd)) return;
        var ten = (x.in && x.in.ten) || x.ten;
        if (ten) m[ten] = Math.max(m[ten] || 0, x.heSoSd);
      });
    });
    return m;
  }

  // ---------- kích thước mặt bằng (mặc định minh hoạ khi chưa nhập) ----------
  function soDs(t) { return String(t == null ? '' : t).split(/[;,\s]+/).map(function (x) { return Number(String(x).replace('−', '-')); }).filter(num); }
  function thongSo(state) {
    var c = state.chung || {}, h = c.hinhHoc || {}, mb = c.mb || {}, thieu = [];
    var lay = function (v, md, ten) { if (num(v) && v > 0) return v; thieu.push(ten); return md; };
    var L = lay(mb.dai, 40, 'chiều dài hố'), B = lay(mb.rong, 24, 'chiều rộng hố');
    var t = lay(mb.dayTuong, 0.8, 'chiều dày tường'), kp = lay(mb.luoiKP, 8, 'bước lưới kingpost');
    var day = num(h.daiHo) ? h.daiHo : (thieu.push('cao độ đáy hố'), -8);
    var chan = num(h.chanTuong) && h.chanTuong < day ? h.chanTuong : (num(h.chanTuong) ? day - 4 : (thieu.push('cao độ chân tường'), day - 8));
    var muc = soDs(mb.caoDoChong).filter(function (z) { return z < 0 && z > day; }).sort(function (a, b) { return b - a; });
    var semi = state.bienPhap === 'semi-top-down' || state.bienPhap === 'top-down';
    if (!muc.length) { thieu.push(semi ? 'cao độ các sàn' : 'cao độ các tầng chống'); muc = semi ? [-0.2].concat(day < -7 ? [Math.round(day / 2 * 10) / 10] : []) : [-1.5].concat(day < -7 ? [Math.round((day + 2.5) * 10) / 10] : []); }
    return { L: L, B: B, t: t, kp: kp, day: day, chan: chan, muc: muc, semi: semi, loaiTuong: mb.loaiTuong || (state.bienPhap === 'bottom-up' ? 'cu' : 'tuong'),
      mnnNg: num(h.mnnNgoai) ? h.mnnNgoai : null, mnnTr: num(h.mnnTrong) ? h.mnnTrong : null, thieu: thieu };
  }

  function dongInfo(g) {
    if (!g) return [];
    var r = g.muc.slice(0, 6).map(function (m) { return (m.dat === false ? '✗ ' : m.dat === true ? '✓ ' : '· ') + m.ten + (num(m.heSo) ? ': ' + so(m.heSo, 3) : ''); });
    if (g.muc.length > 6) r.push('… và ' + (g.muc.length - 6) + ' kiểm tra khác');
    if (!g.muc.length) r.push(g.coBai ? 'Chưa đủ số liệu để kiểm tra' : 'Biện pháp này không có bài kiểm tra bộ phận này');
    return r;
  }
  function moBuoc(g) { var m = g && g.muc.filter(function (x) { return x.trang; })[0]; return m ? { trang: m.trang, nhan: 'Mở bước kiểm tra' } : null; }

  // thanh thép H theo loại trong bài hệ chống
  function tietTheoLoai(state, kq, loai) {
    var id = state.bienPhap === 'bottom-up' ? 'he-chong-thep' : 'he-chong-semi';
    var st = state.bai && state.bai[id], k = kq && kq.bai && kq.bai[id];
    var dong = (st && st.dong || []).filter(function (r) { return loai.indexOf(r.loai) >= 0 && num(r.H) && num(r.B); });
    if (!dong.length) return null;
    var hs = heSoTheoTen(k), max = null, ten = [];
    dong.forEach(function (r) { if (num(hs[r.ten])) max = Math.max(max || 0, hs[r.ten]); ten.push(r.ten + ' H' + r.H + '×' + r.B + (num(hs[r.ten]) ? ' – ' + so(hs[r.ten], 3) : '')); });
    var r0 = dong[0];
    return { tiet: { kieu: 'H', H: r0.H / 1000, B: r0.B / 1000, tw: (r0.tw || 10) / 1000, tf: (r0.tf || 15) / 1000 }, heSo: max, ten: ten, trang: buocCua(state, id) };
  }

  function canhHoDao(state, kq) {
    var p = thongSo(state), nk = nhomKiemTra(state, kq), N = nk.nhom;
    var L = p.L, B = p.B, t = p.t, khoi = [];
    var x0 = -L / 2, x1 = L / 2, y0 = -B / 2, y1 = B / 2;
    var le = Math.max(L, B) * 0.3;
    var hsNhom = function (id) { return N[id] && num(N[id].heSo) ? N[id].heSo : undefined; };

    // đất: mặt đất quanh hố + khối đất dưới đáy hố
    [[x0 - t - le, x1 + t + le, y1 + t, y1 + t + le], [x0 - t - le, x1 + t + le, y0 - t - le, y0 - t], [x0 - t - le, x0 - t, y0 - t, y1 + t], [x1 + t, x1 + t + le, y0 - t, y1 + t]].forEach(function (r) {
      khoi.push({ loai: 'hop', lop: 'dat', tam: [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2, -0.05], kt: [r[1] - r[0], r[3] - r[2], 0.1], mau: '#cdbb8f', trongSuot: 0.75, chon: false, vien: false });
    });
    var gDay = N.day;
    khoi.push({ id: 'day', loai: 'tam', lop: 'dat', diem: [[x0, y0, p.day], [x1, y0, p.day], [x1, y1, p.day], [x0, y1, p.day]],
      giaTri: hsNhom('day'), trongSuot: 0.9, ten: 'Đáy hố đào ' + caoDo(p.day) + ' m', info: ['Ổn định đáy hố (bùng nền, đẩy trồi)'].concat(dongInfo(gDay)), mo: moBuoc(gDay) });
    khoi.push({ loai: 'hop', lop: 'dat', tam: [0, 0, (p.day + p.chan - 2) / 2], kt: [L, B, p.day - p.chan + 2], mau: '#b59f6b', trongSuot: 0.22, chon: false, vien: false });

    // mực nước
    if (num(p.mnnNg)) {
      var z = p.mnnNg;
      [[x0 - t - le, x1 + t + le, y1 + t, y1 + t + le], [x0 - t - le, x1 + t + le, y0 - t - le, y0 - t], [x0 - t - le, x0 - t, y0 - t, y1 + t], [x1 + t, x1 + t + le, y0 - t, y1 + t]].forEach(function (r, i) {
        khoi.push({ loai: 'tam', lop: 'nuoc', diem: [[r[0], r[2], z], [r[1], r[2], z], [r[1], r[3], z], [r[0], r[3], z]], mau: '#3d8fd6', trongSuot: 0.35, vien: false,
          ten: i ? '' : 'MNN ngoài tường ' + caoDo(z) + ' m', info: i ? '' : 'Mực nước ngầm ngoài hố đào' });
      });
    }
    if (num(p.mnnTr)) khoi.push({ loai: 'tam', lop: 'nuoc', diem: [[x0, y0, p.mnnTr], [x1, y0, p.mnnTr], [x1, y1, p.mnnTr], [x0, y1, p.mnnTr]], mau: '#3d8fd6', trongSuot: 0.3, vien: false,
      ten: 'MNN trong hố ' + caoDo(p.mnnTr) + ' m', info: 'Mực nước sau hạ nước trong hố' });

    // tường vây
    var gT = N.tuong, hsT = hsNhom('tuong'), tenT = p.loaiTuong === 'cu' ? 'Cừ larsen' : p.loaiTuong === 'coc' ? 'Cọc vây' : 'Tường vây BTCT';
    var infoT = [tenT + ' từ ±0,00 tới ' + caoDo(p.chan) + ' m' + (p.loaiTuong === 'tuong' ? ', dày ' + so(t) + ' m' : '')].concat(dongInfo(gT));
    var canhT = [[0, y1 + t / 2, L + 2 * t, t, 'Bắc'], [0, y0 - t / 2, L + 2 * t, t, 'Nam'], [x0 - t / 2, 0, t, B, 'Tây'], [x1 + t / 2, 0, t, B, 'Đông']];
    canhT.forEach(function (c, i) {
      khoi.push({ id: 'tuong-' + i, loai: 'hop', lop: 'tuong', tam: [c[0], c[1], p.chan / 2], kt: [c[2], c[3], -p.chan], giaTri: hsT,
        mau: hsT === undefined ? (p.loaiTuong === 'cu' ? '#6f7f8f' : '#a9b0b4') : undefined, trongSuot: i === 1 ? 0.35 : 0.92, ten: tenT + ' – cạnh ' + c[4], info: infoT, mo: moBuoc(gT) });
    });

    // tầng chống / sàn
    var gC = N.chong, gS = N.san;
    var wale = tietTheoLoai(state, kq, ['Wale']) || null, sho = tietTheoLoai(state, kq, ['Shoring']) || null, xien = tietTheoLoai(state, kq, ['Giằng góc', 'Chống xiên']) || null;
    var tietMd = { kieu: 'H', H: 0.35, B: 0.35, tw: 0.012, tf: 0.019 };
    var a = Math.min(6, B / 4, L / 4), s = p.kp;
    p.muc.forEach(function (z, j) {
      var tenM = (p.semi ? 'Sàn ' : 'Tầng chống ') + (j + 1) + ' (' + caoDo(z) + ' m)';
      if (p.semi) {
        var oL = L * 0.3, oB = B * 0.4, ox0 = -oL / 2, ox1 = oL / 2, oy0 = -oB / 2, oy1 = oB / 2, hs = hsNhom('san');
        var info = ['Sàn làm chống tại ' + caoDo(z) + ' m (lỗ mở thi công minh hoạ ở giữa)'].concat(dongInfo(gS));
        [[x0, x1, oy1, y1], [x0, x1, y0, oy0], [x0, ox0, oy0, oy1], [ox1, x1, oy0, oy1]].forEach(function (r, i) {
          khoi.push({ id: 'san-' + j + '-' + i, loai: 'hop', lop: 'chong', tam: [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2, z - 0.15], kt: [r[1] - r[0], r[3] - r[2], 0.3],
            giaTri: hs, mau: hs === undefined ? '#b9c2bd' : undefined, trongSuot: j ? 0.8 : 0.6, ten: tenM, info: info, mo: moBuoc(gS) });
        });
        return;
      }
      var tw = (wale && wale.tiet) || tietMd, ts = (sho && sho.tiet) || tietMd, tx = (xien && xien.tiet) || ts;
      var hw = tw.H, zW = z;
      var thanh = function (id, A, Bm, ti, ttin, ten, goc) {
        khoi.push({ id: id, loai: 'thanh', lop: 'chong', a: A, b: Bm, tiet: ti, goc: goc || 0, giaTri: ttin && num(ttin.heSo) ? ttin.heSo : (num(hsNhom('chong')) ? hsNhom('chong') : undefined),
          ten: ten + ' – ' + tenM, info: (ttin ? ttin.ten.slice(0, 5) : ['Tiết diện minh hoạ H350 (chưa nhập ở bài hệ chống)']).concat(['Vị trí minh hoạ theo bước lưới ' + so(s, 1) + ' m']),
          mo: ttin && ttin.trang ? { trang: ttin.trang, nhan: 'Mở bước hệ chống' } : moBuoc(gC) });
      };
      // wale sát mặt trong tường: cánh áp tường, bụng nằm ngang (goc 90); shoring, giằng góc bụng đứng (goc 0)
      var e = hw / 2;
      thanh('wale-' + j + '-b', [x0, y1 - e, zW], [x1, y1 - e, zW], tw, wale, 'Wale cạnh Bắc', 90);
      thanh('wale-' + j + '-n', [x0, y0 + e, zW], [x1, y0 + e, zW], tw, wale, 'Wale cạnh Nam', 90);
      thanh('wale-' + j + '-t', [x0 + e, y0, zW], [x0 + e, y1, zW], tw, wale, 'Wale cạnh Tây', 90);
      thanh('wale-' + j + '-d', [x1 - e, y0, zW], [x1 - e, y1, zW], tw, wale, 'Wale cạnh Đông', 90);
      // shoring ngang qua bề rộng hố, bước s, chừa góc cho giằng góc
      for (var x = x0 + a + s / 2, k = 1; x < x1 - a; x += s, k++) thanh('sho-' + j + '-' + k, [x, y0 + hw, z], [x, y1 - hw, z], ts, sho, 'Shoring S' + k);
      // giằng góc 4 góc
      [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]].forEach(function (g, i) {
        thanh('goc-' + j + '-' + i, [g[0] + g[2] * (hw + a), g[1] + g[3] * hw, z], [g[0] + g[2] * hw, g[1] + g[3] * (hw + a), z], tx, xien, 'Giằng góc G' + (i + 1));
      });
    });

    // kingpost + cọc nhồi
    var gK = N.kp, hsK = hsNhom('kp'), ck = state.bai && state.bai['coc-kingpost'];
    var Dc = ck && num(ck.d) ? ck.d / 1000 : 0.8, dauC = ck && num(ck.dau) ? -Math.abs(ck.dau) : p.day - 1, Lc = ck && num(ck.L) ? ck.L : 15;
    if (dauC > p.day) dauC = p.day - 1;
    var zTren = p.muc.length ? p.muc[0] + 0.5 : 0, nKp = 0;
    for (var ix = 1; x0 + ix * s < x1 - s * 0.3; ix++) {
      for (var iy = 1; y0 + iy * s < y1 - s * 0.3; iy++) {
        var xk = x0 + ix * s, yk = y0 + iy * s; nKp++;
        khoi.push({ id: 'kp-' + ix + '-' + iy, loai: 'thanh', lop: 'kp', a: [xk, yk, dauC - 3], b: [xk, yk, zTren], tiet: { kieu: 'H', H: 0.4, B: 0.4, tw: 0.013, tf: 0.021 },
          giaTri: hsK, mau: hsK === undefined ? '#56606a' : undefined, ten: 'Kingpost K' + ix + '.' + iy, info: ['Kingpost từ ' + caoDo(zTren) + ' m, cắm vào cọc nhồi tới ' + caoDo(dauC - 3) + ' m'].concat(dongInfo(gK)), mo: moBuoc(gK) });
        khoi.push({ id: 'coc-' + ix + '-' + iy, loai: 'tru', lop: 'kp', a: [xk, yk, dauC - Lc], b: [xk, yk, dauC], D: Dc, mau: '#8e979d', trongSuot: 0.75,
          ten: 'Cọc nhồi D' + Math.round(Dc * 1000) + ' dưới K' + ix + '.' + iy, info: ['Đầu cọc ' + caoDo(dauC) + ' m, dài ' + so(Lc, 1) + ' m' + (ck && num(ck.L) ? '' : ' (minh hoạ)')].concat(dongInfo(gK)), mo: moBuoc(gK) });
      }
    }

    // nhãn cao độ (góc Tây-Nam, ngoài tường)
    var xn = x0 - t - 1.2, yn = y0 - t - 1.2, co = Math.max(0.8, Math.max(L, B) / 20);
    var nhan = [[0, '±0,00 mặt đất'], [p.day, 'Đáy hố ' + caoDo(p.day)], [p.chan, 'Chân tường ' + caoDo(p.chan)]];
    if (num(p.mnnNg)) nhan.push([p.mnnNg, 'MNN ngoài ' + caoDo(p.mnnNg)]);
    p.muc.forEach(function (z, j) { nhan.push([z, (p.semi ? 'Sàn ' : 'Tầng chống ') + (j + 1) + ' ' + caoDo(z)]); });
    nhan.sort(function (u, v) { return v[0] - u[0]; });
    var zTruoc = Infinity;
    nhan.forEach(function (n) { var zz = Math.min(n[0], zTruoc - co * 1.3); zTruoc = zz; khoi.push({ loai: 'chu', lop: 'nhan', vt: [xn, yn, zz], text: n[1], co: co }); });
    khoi.push({ loai: 'chu', lop: 'nhan', vt: [0, y1 + t + le * 0.6, 0.3], text: 'L × B = ' + so(L, 1) + ' × ' + so(B, 1) + ' m', co: co * 1.1 });

    return {
      tieuDe: 'SƠ ĐỒ MINH HOẠ (chưa có mô hình ETABS – không phải hình dự án)',
      ghiChu: 'Sơ đồ dựng từ số liệu nhập (kích thước hố, cao độ, bước lưới) chỉ để hình dung; vị trí thanh chống, kingpost là giả định. Lấy mô hình ETABS ở trang Tổng quan 3D để thấy hình thật của dự án.' + (p.thieu.length ? ' Chưa nhập: ' + p.thieu.join(', ') + ' – dùng kích thước minh hoạ.' : ''),
      khoa: [L, B, t, p.day, p.chan, p.muc.join('/'), p.semi, s].join('|'),
      thang: { ten: 'Hệ số sử dụng (≤ 1 đạt)', max: 1.2 },
      lop: [{ id: 'dat', ten: 'Đất' }, { id: 'nuoc', ten: 'Mực nước' }, { id: 'tuong', ten: 'Tường vây' }, { id: 'chong', ten: p.semi ? 'Sàn chống' : 'Hệ chống' },
        { id: 'kp', ten: 'Kingpost, cọc' }, { id: 'nhan', ten: 'Nhãn' }],
      khoi: khoi, thieu: p.thieu, soKingpost: nKp, thongSo: p
    };
  }

  // ---------- hình học thật từ cầu nối ETABS ----------
  function rutGonHinh(kq) {
    var td = (kq && kq.tietDien) || {};
    var thanh = ((kq && (kq.thanh || kq.cot)) || []).filter(function (t) { return num(t.xI) && num(t.zJ); }).slice(0, 4000).map(function (t) {
      var s = td[t.tietDien] || {}, laI = s.loai === 'I' || s.loai === '1', laCN = s.loai === 'Rectangular' || s.loai === '8';
      var tiet = laI ? { kieu: 'H', H: s.T3, B: s.T2, tw: s.Tw, tf: s.Tf } : laCN ? { kieu: 'chuNhat', H: s.T3, B: s.T2 } : num(s.T3) ? { kieu: 'tron', D: s.T3 } : null;
      return { ten: (t.label || t.ten) + (t.story ? ' ' + t.story : ''), td: t.tietDien, a: [t.xI, t.yI, t.zI], b: [t.xJ, t.yJ, t.zJ], goc: t.goc || 0, tiet: tiet };
    });
    var vo = ((kq && kq.vo) || []).slice(0, 4000).filter(function (v) { return v.diem && v.diem.length >= 3; }).map(function (v) { return { ten: v.ten, td: v.tietDien, day: v.day, diem: v.diem }; });
    return thanh.length || vo.length ? { thanh: thanh, vo: vo, fileMoHinh: (kq && kq.fileMoHinh) || '' } : null;
  }

  function canhEtabs(state, kq, chiBai) {
    var thanh = {}, vo = {}, nguon = [], tong = !chiBai && state.hinh3dEtabs && state.hinh3dEtabs.hinh;
    // mô hình toàn bộ (lấy riêng cho 3D) làm nền: mọi thanh, vỏ thật của dự án; kết quả các bài gắn vào theo tên thanh
    if (tong) {
      nguon.push('mô hình ETABS (' + (state.hinh3dEtabs.nguon || '') + ')');
      (tong.thanh || []).forEach(function (t) { if (!thanh[t.ten]) thanh[t.ten] = { t: t, hs: null, bai: [], nhom: null }; });
      (tong.vo || []).forEach(function (v) { if (!vo[v.ten]) vo[v.ten] = { v: v, trang: null, tenBai: 'Mô hình ETABS' }; });
    }
    Object.keys(state.bai || {}).forEach(function (id) {
      var st = state.bai[id], h = st && st.etabsTD && st.etabsTD.hinh;
      if (!h || baiTrongBp(state).indexOf(id) < 0 || (chiBai && id !== chiBai)) return;
      var hs = heSoTheoTen(kq && kq.bai && kq.bai[id]), trang = buocCua(state, id), tenBai = (HAM.bai && HAM.bai[id] && HAM.bai[id].ten) || id;
      nguon.push(tenBai);
      (h.thanh || []).forEach(function (t) {
        var o = thanh[t.ten] || (thanh[t.ten] = { t: t, hs: null, bai: [], nhom: null });
        if (num(hs[t.ten])) { o.hs = Math.max(o.hs || 0, hs[t.ten]); o.nhom = o.nhom || NHOM_CUA[id] || null; }
        if (num(hs[t.ten]) || !o.bai.length) o.bai.push({ ten: tenBai, hs: hs[t.ten], trang: trang });
      });
      (h.vo || []).forEach(function (v) { if (!vo[v.ten]) vo[v.ten] = { v: v, trang: trang, tenBai: tenBai }; });
    });
    var khoi = [];
    Object.keys(thanh).forEach(function (k) {
      var o = thanh[k], t = o.t, coTiet = t.tiet && num(t.tiet.H || t.tiet.D);
      var bai = o.bai.filter(function (b) { return num(b.hs); })[0] || o.bai[0];
      khoi.push({ id: 'etabs:' + t.ten, loai: 'thanh', lop: 'thanh', a: t.a, b: t.b, goc: t.goc, tiet: coTiet ? t.tiet : { kieu: 'tron', D: 0.15 },
        giaTri: num(o.hs) ? o.hs : undefined, ten: t.ten + ' (' + (t.td || '') + ')', nhom: o.nhom || undefined,
        info: o.bai.length ? o.bai.map(function (b) { return b.ten + (num(b.hs) ? ': hệ số ' + so(b.hs, 3) : ': chưa có kết quả'); }) : ['Mô hình ETABS – chưa có bài kiểm tra gắn với thanh này'], mo: bai && bai.trang ? { trang: bai.trang, nhan: 'Mở bước kiểm tra' } : null });
    });
    Object.keys(vo).forEach(function (k) {
      var o = vo[k];
      khoi.push({ id: 'etabs-vo:' + k, loai: 'tam', lop: 'vo', diem: o.v.diem, mau: '#b9c2bd', trongSuot: 0.55, ten: 'Vỏ ' + k + ' (' + (o.v.td || '') + (num(o.v.day) ? ', dày ' + so(o.v.day * 1000, 0) + ' mm' : '') + ')',
        info: [o.tenBai], mo: o.trang ? { trang: o.trang, nhan: 'Mở bước kiểm tra' } : null });
    });
    if (!khoi.length) return null;
    var soMau = Object.keys(thanh).filter(function (k) { return num(thanh[k].hs); }).length;
    return { tieuDe: 'Mô hình ETABS' + (chiBai ? ' – thanh / vỏ của bài này' : ' của dự án'), khoa: 'etabs|' + (tong ? 'tong|' : '') + Object.keys(thanh).length + '|' + Object.keys(vo).length, thang: { ten: 'Hệ số sử dụng (≤ 1 đạt)', max: 1.2 },
      lop: [{ id: 'thanh', ten: 'Thanh' }, { id: 'vo', ten: 'Vỏ (sàn, vách)' }], khoi: khoi, nguon: nguon,
      ghiChu: 'Hình học thật từ ETABS (toạ độ, tiết diện, góc xoay): ' + Object.keys(thanh).length + ' thanh, ' + Object.keys(vo).length + ' vỏ – nguồn: ' + nguon.join('; ') + '. ' +
        soMau + ' thanh tô màu theo hệ số sử dụng (khớp tên thanh + tầng với bài kiểm tra); thanh xám: chưa có bài kiểm tra.' };
  }

  HAM.hinh3d = { canhHoDao: canhHoDao, canhEtabs: canhEtabs, nhomKiemTra: nhomKiemTra, heSoTomTat: heSoTomTat, rutGonHinh: rutGonHinh, heSoTheoTen: heSoTheoTen, thongSo: thongSo, NHOM: NHOM };
})(globalThis.HAM = globalThis.HAM || {});
