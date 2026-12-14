// Lấy nội lực TỰ ĐỘNG từ ETABS qua API (lệnh cầu nối "thanh-doc": mọi thanh theo group / đang chọn, mọi phương) cho các bài kiểm tra của CC1 Hầm.
// Trong .exe: gọi thẳng ETABS đang mở; trên web: mở file kết quả cầu nối (.json) đã chạy ở máy có ETABS.
//   HAM.etabsTuDong.thongKe(kq, i, tenToHop?)  → bao nội lực thanh i trên các tổ hợp (mặc định: mọi tổ hợp đã lấy)
//   HAM.etabsTuDong.ap[id](st, kq, o)          → điền số liệu vào trạng thái bài id, trả { so, canhBao }
//   HAM.etabsTuDong.the(a, ctx, id)            → thẻ giao diện "Lấy nội lực từ ETABS (API)"; nút data-action "etd-lay" / "etd-file"
// Quy ước: ETABS P < 0 là nén → N nén = −P. Đơn vị cầu nối kN, m → tiết diện đổi ra mm. Bao (envelope) từng thành phần độc lập
// trên mọi tổ hợp / trạm → thiên về an toàn; ô bảng vẫn là ô nhập (sửa tay được), nguồn ghi ở st.etabsTD.nguon.
(function (HAM, CC1) {
  'use strict';
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var tron = function (v, k) { var m = Math.pow(10, k == null ? 2 : k); return Math.round(v * m) / m; };
  var cat = function (t) { return String(t || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); };

  function dsThanh(kq) { return (kq && (kq.thanh || kq.cot)) || []; }
  function tenThanh(t) { return (t.label || t.ten) + (t.story ? ' ' + t.story : ''); }
  function phuong(t) {   // 'dung' | 'ngang' | 'xien'
    if (!num(t.xI)) return 'dung';
    var L = t.L || 1, dz = Math.abs(t.zJ - t.zI) / L;
    return dz > 0.98 ? 'dung' : dz < 0.02 ? 'ngang' : 'xien';
  }
  function tietDienMm(kq, t) {
    var s = (kq.tietDien || {})[t.tietDien] || {}, mm = function (v) { return num(v) ? tron(v * 1000, 1) : ''; };
    var laI = s.loai === 'I' || s.loai === '1';
    return { laI: laI, laChuNhat: s.loai === 'Rectangular' || s.loai === '8', H: mm(s.T3), B: mm(s.T2), tw: laI ? mm(s.Tw) : '', tf: laI ? mm(s.Tf) : '' };
  }
  // Bao nội lực thanh i: N nén / kéo lớn nhất, |M2|, |M3|, |V2|, |V3| lớn nhất; M3 nhỏ / lớn nhất theo trạm (cho dầm)
  function thongKe(kq, i, tenToHop, locTram) {
    var th = kq.toHop || [], chon = tenToHop && tenToHop.length ? tenToHop.map(function (x) { return x.toLowerCase(); }) : null;
    var o = { so: 0, Nnen: 0, Nkeo: 0, M2: 0, M3: 0, V2: 0, V3: 0, thNnen: '', tram: {} };
    (kq.noiLuc || []).forEach(function (r) {
      if (r[0] !== i || (locTram && !locTram(r[2]))) return;
      var ten = th[r[1]] || ''; if (chon && chon.indexOf(ten.toLowerCase()) < 0) return;
      o.so++;
      if (-r[3] > o.Nnen) { o.Nnen = -r[3]; o.thNnen = ten; }
      o.Nkeo = Math.max(o.Nkeo, r[3]); o.V2 = Math.max(o.V2, Math.abs(r[4])); o.V3 = Math.max(o.V3, Math.abs(r[5]));
      o.M2 = Math.max(o.M2, Math.abs(r[7])); o.M3 = Math.max(o.M3, Math.abs(r[8]));
      var k = String(tron(r[2], 3)), t = o.tram[k] || (o.tram[k] = { x: r[2], M3min: Infinity, M3max: -Infinity, V2: 0 });
      t.M3min = Math.min(t.M3min, r[8]); t.M3max = Math.max(t.M3max, r[8]); t.V2 = Math.max(t.V2, Math.abs(r[4]));
    });
    return o;
  }
  function kiemTraKq(kq) {
    var loi = [];
    if (!kq || (!dsThanh(kq).length && !(kq.vo || []).length)) loi.push('Kết quả cầu nối không có thanh / vỏ nào (cần lệnh "thanh-doc" hoặc "kingpost-doc").');
    else if (!(kq.noiLuc || []).length && !(kq.noiLucVo || []).length) loi.push('Kết quả cầu nối chưa có nội lực – nhập tên tổ hợp rồi lấy lại.');
    return loi;
  }
  // giữ các ô người dùng đã nhập (μ, e0, fy riêng, α, n bố trí…) theo tên dòng
  // tổ hợp người dùng ghi ở ô "Tổ hợp" (lọc cả khi mở file .json có nhiều tổ hợp); trống / "*" → mọi tổ hợp trong kết quả
  function thChon(st) { var t = cat(st.etabsTD && st.etabsTD.toHop); return t.length && t.indexOf('*') < 0 ? t : null; }
  function cu(ds, ten) { return (ds || []).filter(function (r) { return r && r.ten === ten; })[0] || {}; }

  var LOAI = { dung: 'Khác', ngang: 'Shoring', xien: 'Chống xiên' };
  var ap = {};
  // Hệ chống thép (bottom-up / semi): mỗi thanh H một dòng
  ap['he-chong-thep'] = function (st, kq) {
    var dong = [], cb = [];
    dsThanh(kq).forEach(function (t, i) {
      var td = tietDienMm(kq, t), s = thongKe(kq, i, thChon(st)); if (!s.so) return;
      if (!td.laI) { cb.push(tenThanh(t) + ': tiết diện ' + t.tietDien + ' không phải chữ I/H – bỏ qua'); return; }
      var ten = tenThanh(t), c = cu(st.dong, ten);
      dong.push({ ten: ten, loai: c.loai || LOAI[phuong(t)], H: td.H, B: td.B, tw: td.tw, tf: td.tf, L: tron(t.L != null ? t.L : (t.zJ - t.zI), 3),
        muX: num(c.muX) ? c.muX : 1, muY: num(c.muY) ? c.muY : 1, P: tron(s.Nnen), M3: tron(s.M3), M2: tron(s.M2), V2: tron(s.V2),
        e0: c.e0 != null ? c.e0 : (phuong(t) === 'dung' ? 1 : ''), fy: c.fy != null ? c.fy : '' });
    });
    if (dong.length) st.dong = dong;
    return { so: dong.length, canhBao: cb };
  };
  ap['he-chong-semi'] = ap['he-chong-thep'];
  // Liên kết hệ chống: lực dọc N từng thanh → bảng bu lông (α, n bố trí giữ theo tên; dòng mới để trống n → "chưa kiểm tra")
  ap['lien-ket-chong'] = function (st, kq) {
    var bu = [];
    dsThanh(kq).forEach(function (t, i) {
      var s = thongKe(kq, i, thChon(st)); if (!s.so || !(s.Nnen > 0)) return;   // chỉ thanh chịu nén (bỏ dầm)
      var ten = tenThanh(t), c = cu(st.bu, ten);
      bu.push(Object.assign({}, c, { ten: ten, N: tron(s.Nnen), alpha: num(c.alpha) ? c.alpha : (phuong(t) === 'xien' ? 45 : 0), n: num(c.n) ? c.n : '' }));
    });
    if (bu.length) st.bu = bu;
    return { so: bu.length, canhBao: bu.some(function (r) { return !num(r.n); }) ? ['Nhập số bu lông bố trí n và góc α cho các dòng mới (đang để trống → chưa kiểm tra).'] : [] };
  };
  ap['lien-ket-semi'] = ap['lien-ket-chong'];
  // Đầu cọc cắm kingpost: tiết diện + N nén lớn nhất (thông số bê tông / cắm lấy theo dòng mẫu đầu tiên)
  ap['dau-coc'] = function (st, kq) {
    var mau = (st.dong || [])[0] || {}, dong = [];
    dsThanh(kq).forEach(function (t, i) {
      var td = tietDienMm(kq, t), s = thongKe(kq, i, thChon(st)); if (!s.so || !td.laI) return;
      var ten = tenThanh(t), c = cu(st.dong, ten);
      dong.push(Object.assign({}, mau, c, { ten: ten, H: td.H, B: td.B, tw: td.tw, tf: td.tf, N: tron(s.Nnen) }));
    });
    if (dong.length) st.dong = dong;
    return { so: dong.length, canhBao: [] };
  };
  // Cọc đỡ kingpost: Nd = N nén lớn nhất trong các kingpost
  ap['coc-kingpost'] = function (st, kq) {
    var mx = null;
    dsThanh(kq).forEach(function (t, i) { var s = thongKe(kq, i, thChon(st)); if (s.so && (!mx || s.Nnen > mx.N)) mx = { N: s.Nnen, ten: tenThanh(t), th: s.thNnen }; });
    if (!mx) return { so: 0, canhBao: [] };
    st.Nd = tron(mx.N, 1);
    return { so: 1, canhBao: [], moTa: 'Nd = ' + st.Nd + ' kN (' + mx.ten + ', ' + mx.th + ')' };
  };
  // Liên kết kingpost (CC1 Excel): Nmax liên kết sàn, P cọc = N nén lớn nhất
  ap['lien-ket-kingpost'] = function (st, kq) {
    var mx = 0; dsThanh(kq).forEach(function (t, i) { mx = Math.max(mx, thongKe(kq, i, thChon(st)).Nnen); });
    if (!mx) return { so: 0, canhBao: [] };
    st.Nmax = tron(mx, 1); if (st.coc) st.coc.P = tron(mx, 1);
    return { so: 1, canhBao: ['Đã gán Nmax = P cọc = ' + tron(mx, 1) + ' kN (N nén lớn nhất). Lực cắt / mô men mối nối kiểm tra lại theo vị trí nối.'] };
  };
  // Liên kết kingpost theo BCTT: mối nối (M2, M3, V2, V3 có dấu theo trị tuyệt đối lớn nhất) và đinh chân cọc (Fp = P nén, âm)
  // Trạm gần cao độ z nhất của thanh đứng t (null nếu thanh không đi qua z)
  function tramTaiZ(kq, i, t, z) {
    var z1 = Math.min(t.zI, t.zJ), z2 = Math.max(t.zI, t.zJ); if (!num(z) || z < z1 - 1e-6 || z > z2 + 1e-6) return null;
    var L = t.L || (z2 - z1) || 1, tot = null, d = Infinity;
    (kq.noiLuc || []).forEach(function (r) {
      if (r[0] !== i) return;
      var zz = num(t.xI) ? t.zI + r[2] / L * (t.zJ - t.zI) : z1 + r[2];   // kingpost-doc: zI = đáy, trạm tính từ đáy (gần đúng)
      if (Math.abs(zz - z) < d - 1e-9) { d = Math.abs(zz - z); tot = r[2]; }
    });
    return tot;
  }
  ap['lien-ket-bctt'] = function (st, kq) {
    var noi = [], coc = [], zN = st.etabsTD && st.etabsTD.zNoi, coZ = num(zN), boQua = 0;
    dsThanh(kq).forEach(function (t, i) {
      var s = thongKe(kq, i, thChon(st)); if (!s.so) return;
      var ten = tenThanh(t);
      coc.push({ ten: ten, Fp: -tron(s.Nnen) });
      var sn = s;
      if (coZ) {
        var tram = tramTaiZ(kq, i, t, zN);
        if (tram == null) { boQua++; return; }
        sn = thongKe(kq, i, thChon(st), function (x) { return Math.abs(x - tram) < 1e-6; });
      }
      var c = cu(st.noi && st.noi.dong, ten + (coZ ? ' @' + zN : ''));
      noi.push(Object.assign({}, c, { ten: ten + (coZ ? ' @' + zN : ''), M2: tron(sn.M2), M3: tron(sn.M3), V2: tron(sn.V2), V3: tron(sn.V3) }));
    });
    if (coc.length) { st.coc = st.coc || {}; st.coc.dong = coc; }
    if (noi.length) { st.noi = st.noi || {}; st.noi.dong = noi; }
    var cb = [];
    if (!coZ && noi.length) cb.push('Mối nối: chưa nhập cao độ mối nối → M, V lấy bao trị tuyệt đối trên cả thanh.');
    if (coZ && boQua) cb.push(boQua + ' thanh không đi qua cao độ mối nối ' + zN + ' m – không đưa vào bảng mối nối.');
    return { so: coc.length, canhBao: cb };
  };
  // Kiểm tra dầm (TCVN 5574:2018): gối trái / nhịp / gối phải của mỗi dầm ngang; M tính toán từ tổ hợp cực hạn,
  // Mtc / Mdh từ tổ hợp tiêu chuẩn toàn phần / dài hạn (để trống → chưa kiểm tra nứt). ETABS: M3 âm ở gối (đảo dấu nếu mô hình ngược).
  ap['kt-dam'] = function (st, kq, o) {
    var e = st.etabsTD || {}, dau = e.dauM3 ? -1 : 1, tt = cat(e.toHop), tc = cat(e.toHopTc), dh = cat(e.toHopDh), dong = [], cb = [];
    dsThanh(kq).forEach(function (t, i) {
      if (phuong(t) !== 'ngang') return;
      var td = tietDienMm(kq, t);
      if (!td.laChuNhat) { cb.push(tenThanh(t) + ': không phải tiết diện chữ nhật – bỏ qua'); return; }
      var u = thongKe(kq, i, tt); if (!u.so) return;
      var c1 = tc.length ? thongKe(kq, i, tc) : null, c2 = dh.length ? thongKe(kq, i, dh) : null, ten = tenThanh(t);
      var x = Object.keys(u.tram).map(function (k) { return u.tram[k]; }).sort(function (p, q) { return p.x - q.x; });
      var lay = function (s, tram, loai) {   // loai: 'goi' → M âm nhất; 'nhip' → M dương lớn nhất (sau đổi dấu)
        if (!s) return '';
        var t0 = s.tram[String(tron(tram.x, 3))]; if (!t0) return '';
        var a = dau * t0.M3min, b = dau * t0.M3max; return tron(loai === 'goi' ? Math.min(a, b) : Math.max(a, b));
      };
      var giua = x.reduce(function (p, q) { return Math.max(dau * q.M3min, dau * q.M3max) > Math.max(dau * p.M3min, dau * p.M3max) ? q : p; }, x[0]);
      [['goiT', x[0], 'goi'], ['nhip', giua, 'nhip'], ['goiP', x[x.length - 1], 'goi']].forEach(function (v) {
        var c = (st.dong || []).filter(function (r) { return r.ten === ten && r.viTri === v[0]; })[0] || {};
        dong.push(Object.assign({ a0: 35, a0p: 35, keo: '', nen: '', dai: '' }, c, { ten: ten, viTri: v[0], b: td.B, h: td.H,
          M: lay(u, v[1], v[2]), Q: tron(v[1].V2), Mtc: lay(c1, v[1], v[2]), Mdh: lay(c2, v[1], v[2]) }));
      });
      var cn = (st.nhip || []).filter(function (r) { return r.ten === ten; })[0];
      if (!cn) (st.nhip = st.nhip || []).push({ ten: ten, L: tron(t.L, 3), n: 250, fEtabs: '' }); else cn.L = tron(t.L, 3);
    });
    if (dong.length) { st.dong = dong; st.nhip = (st.nhip || []).filter(function (r) { return dong.some(function (d) { return d.ten === r.ten; }); }); }
    if (dong.length && !tc.length) cb.push('Chưa nhập tổ hợp tiêu chuẩn → Mtc, Mdh để trống: chưa kiểm tra nứt / võng.');
    if (dong.some(function (d) { return !d.keo; })) cb.push('Nhập cốt thép kéo / nén cho các tiết diện mới.');
    return { so: dong.length, canhBao: cb };
  };

  // Nhịp L của ô sàn (vỏ) theo phương mô men: M11 → phương X tổng thể, M22 → phương Y (trục địa phương mặc định của vỏ nằm ngang trong ETABS).
  // Gối: hai mép ô + dầm (thanh nằm ngang, vuông góc phương nhịp) cắt qua ô + cột / kingpost (thanh đứng) nằm trong ô, cùng cao độ sàn (±0,6 m).
  // L = khoảng cách lớn nhất giữa hai gối liên tiếp (gần đúng – kiểm tra lại với bản vẽ khi ô có lỗ mở, ô không chữ nhật hoặc trục vỏ bị xoay).
  function nhipSan(v, thanh, phuongM) {
    var d = (v && v.diem) || [];
    if (d.length < 3) return null;
    var X = phuongM === 'M22' ? 1 : 0, Y = 1 - X, xs = d.map(function (p) { return p[X]; }), ys = d.map(function (p) { return p[Y]; }), zs = d.map(function (p) { return p[2]; });
    var a = Math.min.apply(null, xs), b = Math.max.apply(null, xs), c = Math.min.apply(null, ys), e = Math.max.apply(null, ys), z = zs.reduce(function (s, x) { return s + x; }, 0) / zs.length;
    if (!(b - a > 1e-6)) return null;
    var goi = [a, b], tol = 1e-3, nguon = [];
    (thanh || []).forEach(function (t) {
      if (![t.xI, t.yI, t.zI, t.xJ, t.yJ, t.zJ].every(num)) return;
      var pI = [t.xI, t.yI], pJ = [t.xJ, t.yJ];
      var dung = Math.abs(pI[0] - pJ[0]) < 0.05 && Math.abs(pI[1] - pJ[1]) < 0.05;
      if (dung) {   // cột / kingpost: đi qua cao độ sàn, nằm trong ô
        if (Math.min(t.zI, t.zJ) - 0.6 > z || Math.max(t.zI, t.zJ) + 0.6 < z) return;
        if (pI[X] > a + tol && pI[X] < b - tol && pI[Y] >= c - tol && pI[Y] <= e + tol) { goi.push(pI[X]); nguon.push('cột ' + (t.label || t.ten)); }
        return;
      }
      if (Math.abs(t.zI - z) > 0.6 || Math.abs(t.zJ - z) > 0.6) return;
      if (Math.abs(pI[X] - pJ[X]) > 0.05) return;   // chỉ dầm vuông góc phương nhịp
      var y1 = Math.min(pI[Y], pJ[Y]), y2 = Math.max(pI[Y], pJ[Y]);
      if (y2 < c + tol || y1 > e - tol) return;
      if (pI[X] > a + tol && pI[X] < b - tol) { goi.push(pI[X]); nguon.push('dầm ' + (t.label || t.ten)); }
    });
    goi.sort(function (p, q) { return p - q; });
    var L = 0;
    for (var i = 1; i < goi.length; i++) L = Math.max(L, goi[i] - goi[i - 1]);
    var chuNhat = d.length === 4 && d.every(function (p) { return (Math.abs(p[X] - a) < 0.01 || Math.abs(p[X] - b) < 0.01) && (Math.abs(p[Y] - c) < 0.01 || Math.abs(p[Y] - e) < 0.01); });
    return { L: L, rong: b - a, ngang: e - c, soGoiTrong: goi.length - 2, goiTrong: nguon, chuNhat: chuNhat, phuong: X === 0 ? 'X' : 'Y' };
  }

  // Kiểm tra sàn (dải b = 1 000 mm): mô men vỏ M11 hoặc M22 (kN·m/m) cực trị trên các nút của từng ô vỏ → dòng gối (M âm) và nhịp (M dương).
  ap['kt-san'] = function (st, kq) {
    var e = st.etabsTD || {}, dau = e.dauM3 ? -1 : 1, k = e.phuongM === 'M22' ? 4 : 3, th = kq.toHop || [], mau = (st.dong || [])[0] || {};
    var tt = cat(e.toHop), tc = cat(e.toHopTc), dh = cat(e.toHopDh), dong = [], cb = [], soL = 0;
    var cuc = function (vi, ds) {   // { goi: M âm nhất, nhip: M dương lớn nhất } trên các nút, theo nhóm tổ hợp
      if (!ds.length) return null;
      var c = ds.map(function (x) { return x.toLowerCase(); }), o = { goi: 0, nhip: 0, so: 0 };
      (kq.noiLucVo || []).forEach(function (r) {
        if (r[0] !== vi || c.indexOf(String(th[r[1]] || '').toLowerCase()) < 0) return;
        var M = dau * r[k]; o.so++; o.goi = Math.min(o.goi, M); o.nhip = Math.max(o.nhip, M);
      });
      return o.so ? o : null;
    };
    (kq.vo || []).forEach(function (v, vi) {
      var u = cuc(vi, tt); if (!u) return;
      var c1 = cuc(vi, tc), c2 = cuc(vi, dh), ten = v.ten + ' (' + (k === 3 ? 'M11' : 'M22') + ')', h = num(v.day) ? tron(v.day * 1000, 0) : mau.h;
      [['goiT', 'goi'], ['nhip', 'nhip']].forEach(function (x) {
        if (!(x[1] === 'goi' ? u.goi < 0 : u.nhip > 0)) return;
        var cc = (st.dong || []).filter(function (r) { return r.ten === ten && r.viTri === x[0]; })[0] || {};
        dong.push(Object.assign({}, mau, { keo: '', nen: '' }, cc, { ten: ten, viTri: x[0], b: 1000, h: h,
          M: tron(u[x[1]]), Mtc: c1 ? tron(c1[x[1]]) : '', Mdh: c2 ? tron(c2[x[1]]) : '' }));
      });
      // nhịp L tự lấy từ hình học ETABS (giữ L người dùng tự nhập: chỉ ghi khi ô trống hoặc L trước đó cũng lấy từ ETABS)
      var ns = nhipSan(v, kq.thanh, e.phuongM), cn = (st.nhip || []).filter(function (r) { return r.ten === ten; })[0];
      if (!cn) { cn = { ten: ten, L: '', n: 250, fEtabs: '' }; (st.nhip = st.nhip || []).push(cn); }
      if (ns && ns.L > 0 && (cn.L === '' || cn.L == null || cn.L === cn.Letabs)) {
        cn.L = cn.Letabs = tron(ns.L, 3);
        cn.ghiL = 'phương ' + ns.phuong + ', ô ' + tron(ns.rong, 2) + ' m' + (ns.soGoiTrong ? ', ' + ns.soGoiTrong + ' gối trong (' + ns.goiTrong.slice(0, 4).join(', ') + ')' : '');
        soL++;
        if (!ns.chuNhat) cb.push(v.ten + ': ô sàn không phải chữ nhật theo trục X, Y – L = ' + tron(ns.L, 2) + ' m lấy theo hình bao, kiểm tra lại.');
        if (ns.L > 12) cb.push(v.ten + ': L = ' + tron(ns.L, 2) + ' m lớn – có thể vỏ là cả mặt sàn (không chia ô theo dầm / cột) hoặc thiếu dầm, cột trong group; kiểm tra rồi nhập L tay.');
      }
    });
    if (soL) cb.push('Đã tự lấy nhịp L cho ' + soL + ' ô sàn từ hình học ETABS (khoảng cách gối lớn nhất theo phương ' + (e.phuongM === 'M22' ? 'Y (M22)' : 'X (M11)') + '; gối = mép ô, dầm, cột trong group). Sửa L tay thì phần mềm giữ số đã sửa.');
    if (dong.length) { st.dong = dong; st.nhip = (st.nhip || []).filter(function (r) { return dong.some(function (d) { return d.ten === r.ten; }); }); }
    if (dong.length) cb.push('Mô men vỏ lấy cực trị tại nút: gần cột / kingpost có đỉnh cục bộ – nên lấy theo group dải sàn (giữa nhịp, mép gối) và xem lại với biểu đồ ETABS.');
    if (dong.length && !tc.length) cb.push('Chưa nhập tổ hợp tiêu chuẩn → Mtc, Mdh để trống: chưa kiểm tra nứt / võng.');
    if (dong.some(function (d) { return !d.keo; })) cb.push('Nhập cốt thép kéo / nén cho các dải mới' + ((st.nhip || []).some(function (r) { return r.L === '' || r.L == null; }) ? '; nhập L nhịp còn trống để tính võng.' : '.'));
    return { so: dong.length, canhBao: cb };
  };

  var BAI_DAM = { 'kt-dam': true, 'kt-san': true }, BAI_NOI = { 'lien-ket-bctt': true };
  function macDinhTD() { return { nguon: 'group', group: '', toHop: '', toHopTc: '', toHopDh: '', chayPT: false, dauM3: false, phuongM: 'M11', zNoi: '', nguonDaLay: '' }; }
  function the(a, ctx, id) {
    var st = ctx.st, P = ctx.P; if (!st.etabsTD) st.etabsTD = macDinhTD();
    var e = st.etabsTD, U = CC1.ui, dam = BAI_DAM[id], san = id === 'kt-san';
    return U.the('Lấy nội lực tự động từ ETABS (API)',
      '<div class="params">' + a.oChon(P + 'etabsTD.nguon', [{ v: 'group', t: 'Theo group' }, { v: 'chon', t: 'Các thanh đang chọn trong ETABS' }], 'Lấy thanh', '', '') + '</div>' +
      '<div class="grid-2">' + (e.nguon === 'chon' ? '' : a.oChu(P + 'etabsTD.group', 'Group trong ETABS')) +
      a.oChu(P + 'etabsTD.toHop', dam ? 'Tổ hợp cực hạn (nhiều tên cách dấu phẩy → bao)' : 'Tổ hợp (nhiều tên cách dấu phẩy → bao; "*" = mọi tổ hợp)') +
      (dam ? a.oChu(P + 'etabsTD.toHopTc', 'Tổ hợp tiêu chuẩn toàn phần (nứt ngắn hạn)') + a.oChu(P + 'etabsTD.toHopDh', 'Tổ hợp tiêu chuẩn dài hạn (nứt dài hạn, võng)') : '') + '</div>' +
      (san || BAI_NOI[id] ? '<div class="params">' + (san ? a.oChon(P + 'etabsTD.phuongM', [{ v: 'M11', t: 'M11 (theo trục 1 của vỏ)' }, { v: 'M22', t: 'M22 (theo trục 2 của vỏ)' }], 'Mô men dải sàn', '', '') : '') +
        (BAI_NOI[id] ? a.oNhapSo(P + 'etabsTD.zNoi', 'Cao độ mối nối kingpost (trống = bao cả thanh)', 'z', 'm') : '') + '</div>' : '') +
      '<p>' + a.oTick(P + 'etabsTD.chayPT', 'Mô hình chưa có kết quả thì tự chạy phân tích') + (dam ? ' ' + a.oTick(P + 'etabsTD.dauM3', san ? 'Đảo dấu M (mô hình cho gối dương)' : 'Đảo dấu M3 (mô hình cho gối dương)') : '') + '</p>' +
      '<p class="hang-nut"><button type="button" class="btn" data-action="etd-lay" data-bai="' + id + '">Lấy nội lực từ ETABS</button>' +
      '<button type="button" class="btn btn-ghost" data-action="etd-file" data-bai="' + id + '">Mở file kết quả cầu nối (.json)</button></p>' +
      (e.nguonDaLay ? '<p class="hint">Đang dùng: ' + U.esc(e.nguonDaLay) + '</p>' : '') +
      '<p class="hint">Phần mềm đọc mô hình (không sửa), bao nội lực trên các tổ hợp đã chọn (N nén = −P), điền vào bảng bên dưới; ô vẫn sửa tay được. Trên web: chạy lệnh cầu nối "thanh-doc" ở máy có ETABS rồi mở file .json.</p>');
  }
  function nhan(a, id, kq, nguon) {
    var st = a.state.bai[id], loi = kiemTraKq(kq);
    if (loi.length) { window.alert(loi.join('\n')); return; }
    var r = ap[id](st, kq);
    if (!r.so) { window.alert('Không có thanh / nội lực phù hợp cho bài này trong kết quả ETABS.' + (r.canhBao.length ? '\n' + r.canhBao.join('\n') : '')); return; }
    st.etabsTD = st.etabsTD || macDinhTD();
    st.etabsTD.nguonDaLay = nguon + (kq.fileMoHinh ? ' – ' + kq.fileMoHinh : '') + ' – tổ hợp ' + (BAI_DAM[id] ? cat(st.etabsTD.toHop).concat(cat(st.etabsTD.toHopTc), cat(st.etabsTD.toHopDh)) : (thChon(st) || kq.toHop || [])).join(', ') + (r.moTa ? ' – ' + r.moTa : '');
    if (HAM.hinh3d) st.etabsTD.hinh = HAM.hinh3d.rutGonHinh(kq);   // hình học thật cho 3D (chỉ hiển thị)
    a.capNhat(true); a.datTrangThai('Đã lấy nội lực ETABS: ' + r.so + ' dòng (' + nguon + ')');
    if (r.canhBao.length) window.alert(r.canhBao.join('\n'));
  }
  var hanhDong = {
    'etd-lay': function (el, a) {
      var id = el.getAttribute('data-bai'), e = a.state.bai[id].etabsTD || macDinhTD();
      var th = cat(e.toHop).concat(cat(e.toHopTc), cat(e.toHopDh)).filter(function (x, i, m) { return m.indexOf(x) === i; });
      if (!th.length) { window.alert('Nhập tên tổ hợp (hoặc "*" để lấy mọi tổ hợp).'); return; }
      if (e.nguon !== 'chon' && !String(e.group || '').trim()) { window.alert('Nhập tên group trong ETABS (hoặc chọn "Các thanh đang chọn").'); return; }
      if (!HAM.cauNoi.coEtabs()) { window.alert('Kết nối ETABS chỉ có trong chương trình .exe trên Windows. Trên web, dùng "Mở file kết quả cầu nối (.json)".'); return; }
      a.datTrangThai('Đang đọc ETABS…');
      CC1.etabs.chay('thanh-doc', { nguon: e.nguon === 'chon' ? 'chon' : 'group', group: String(e.group || '').trim(), toHop: th, chayPhanTich: !!e.chayPT }, { thoiGianToiDa: 20 * 60 * 1000 }).then(function (kq) {
        if (!kq.ok) { window.alert('Chưa lấy được số liệu ETABS:\n' + (kq.loi || '')); a.datTrangThai('Chưa lấy được số liệu ETABS'); return; }
        nhan(a, id, kq.ketQua, 'ETABS');
      });
    },
    'etd-file': function (el, a) { var id = el.getAttribute('data-bai'); HAM.cauNoi.moFile(a, function (kq) { nhan(a, id, kq, 'file cầu nối'); }); }
  };

  HAM.etabsTuDong = { nhipSan: nhipSan, thongKe: thongKe, ap: ap, the: the, nhan: nhan, hanhDong: hanhDong, dsThanh: dsThanh, tenThanh: tenThanh, phuong: phuong };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
