// Kiểm tra cấu kiện dầm / dải sàn tích hợp theo TCVN 5574:2018: TTGH1 (uốn 8.1.2, cắt 8.1.3) + TTGH2 (nứt 8.2.2, độ cong 8.2.3) + độ võng nhịp.
// Mỗi tiết diện: b, h, a0, a'0 (mm), thép kéo / nén dạng chữ ("3d18+2d16", "d10a200"), M tính toán, Q, đai ("2d10a150"),
// Mtc (tiêu chuẩn toàn phần) và Mdh (tiêu chuẩn dài hạn) – dấu dương: căng thớ dưới.
// Độ võng một nhịp từ độ cong 3 tiết diện (gối trái, giữa nhịp, gối phải), biểu đồ mô men parabol:
//   f = L²·[(1/r)T + 10·(1/r)N + (1/r)P] / 96   (gối khớp: (1/r) = 0 → f = 5/48·(1/r)N·L²)
(function (HAM) {
  'use strict';
  var calc = (HAM.calc = HAM.calc || {});
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var RE_DAI = /^(\d+)[dDΦφØø](\d+(?:\.\d+)?)[aA@](\d+(?:\.\d+)?)$/;

  function docDai(txt) {
    var s = String(txt || '').replace(/\s+/g, '');
    if (!s || s === '-') return { co: false, ok: true };
    var m = s.match(RE_DAI);
    return m ? { co: true, ok: true, n: Number(m[1]), d: Number(m[2]), s: Number(m[3]) } : { co: false, ok: false };
  }
  // tách Mtc, Mdh thành Mtt (thường xuyên) + Mht (tạm thời) sao cho Mtt + ψ·Mht = Mdh và Mtt + Mht = Mtc (đúng với mọi ψ < 1)
  function tachM(Mtc, Mdh, psi) { var Mht = (Mtc - Mdh) / (1 - psi); return { Mtt: Mtc - Mht, Mht: Mht }; }

  // o: { betong, thep, kRb, kSer, psi, doAm, acrcDai, acrcNgan, psi176 }
  function tietDien(r, o) {
    var loi = [], ten = (r.ten || '') + (r.vt ? ' ' + r.vt : '');
    ['b', 'h', 'a0'].forEach(function (k) { if (!num(r[k]) || r[k] <= 0) loi.push(ten + ': nhập ' + k); });
    var B = calc.boSung, k = B.dienTich(r.keo), n = B.dienTich(r.nen), dai = docDai(r.dai);
    if (!k.ok || !n.ok) loi.push(ten + ': viết thép dạng 3d18+2d16 hoặc d10a200');
    if (!dai.ok) loi.push(ten + ': viết đai dạng 2d10a150');
    if (k.ok && k.A <= 0) loi.push(ten + ': nhập thép kéo');
    if (loi.length) return { loi: loi, ten: ten };
    var a0p = num(r.a0p) && r.a0p > 0 ? r.a0p : r.a0, base = { b: r.b, h: r.h, a0: r.a0, a0p: a0p, betong: o.betong, thep: o.thep, heSo: o.kRb };
    var x = { loi: [], ten: ten, dam: r.ten, vt: r.vt, in: r, As: k.A, Asp: n.A, dS: k.dMax, dSp: n.dMax, dai: dai, a0p: a0p };
    // ---- TTGH1 ----
    if (num(r.M) && r.M !== 0) {
      x.uon = calc.ttgh1.uon(Object.assign({}, base, { As: k.A, Asp: n.A, M: r.M }));
      var c = x.uon.c, h0 = r.h - r.a0, am = Math.abs(r.M) * 1e6 / (c.Rb * r.b * h0 * h0);
      x.am = am; x.AsCan = am < 0.5 ? (1 - Math.sqrt(1 - 2 * am)) * c.Rb * r.b * h0 / c.Rs : NaN;
      x.mu = k.A / (r.b * h0); x.muMax = x.uon.xiR * c.Rb / c.Rs;
    }
    if (num(r.Q) && r.Q !== 0) x.cat = calc.ttgh1.cat(Object.assign({}, base, { Q: r.Q, n: dai.n, d: dai.d, s: dai.s, thep: o.thep }));
    // ---- TTGH2 ----
    if (num(r.Mtc) && r.Mtc !== 0) {
      var Mdh = num(r.Mdh) ? r.Mdh : r.Mtc, dau = r.Mtc < 0 ? -1 : 1;
      if (Mdh * dau < 0 || Math.abs(Mdh) > Math.abs(r.Mtc) + 1e-9) { x.loi.push(ten + ': Mdh phải cùng dấu và không lớn hơn Mtc'); return x; }
      var t = tachM(Math.abs(r.Mtc), Math.abs(Mdh), o.psi), ds = Math.max(k.dMax, n.dMax);
      var As = { n: k.A / (Math.PI * ds * ds / 4), d: ds }, Asp = n.A > 0 ? { n: n.A / (Math.PI * ds * ds / 4), d: ds } : { n: 0, d: 0 };   // thanh tương đương: đúng diện tích, ds = Ø lớn nhất
      x.nut = calc.ttgh2.nut({ b: r.b, h: r.h, a0: r.a0, a0p: a0p, As: As, Asp: Asp, Mtt: t.Mtt, Mht: t.Mht, betong: o.betong, thep: o.thep, psi: o.psi,
        acrcDai: o.acrcDai, acrcNgan: o.acrcNgan, kSer: o.kSer, psi176: o.psi176 });
      x.Mdh = Mdh;
      var V = calc.vatLieu, bt = V.layBeTong(o.betong), st = V.layCotThep(o.thep);
      if (num(o.kSer) && o.kSer > 0 && o.kSer !== 1) bt = Object.assign({}, bt, { Rbser: bt.Rbser * o.kSer, Rbtser: bt.Rbtser * o.kSer });
      var g = { bt: bt, st: st, b: r.b, h: r.h, alpha: st.Es / bt.Eb, psi: o.psi, epsDai: V.epsNen(o.doAm, 'hieu-chinh'), phiCr: V.phiCr(o.doAm, o.betong) };
      var ts = tachM(r.Mtc, Mdh, o.psi);   // có dấu
      x.cong = calc.ttgh2.curvTietDien({ ten: ten, Mtt: ts.Mtt, Mht: ts.Mht, a0: r.a0, a0p: a0p, As: { n: As.n, d: ds }, Asp: Asp }, g, 'hieu-chinh');
    }
    var hs = [];
    if (x.uon) hs.push(x.uon.heSoSd); if (x.cat) hs.push(x.cat.heSoSd);
    if (x.nut) hs.push(x.nut.aDai / x.nut.gioiHanDai, x.nut.aNgan / x.nut.gioiHanNgan);
    x.heSoSd = hs.length ? Math.max.apply(null, hs) : NaN;
    x.dat = (x.uon ? x.uon.dat : true) && (x.cat ? x.cat.dat : true) && (x.nut ? x.nut.dat : true);
    x.coKiemTra = !!(x.uon || x.cat || x.nut);
    return x;
  }

  var VT = { goiT: 'Gối trái', nhip: 'Giữa nhịp', goiP: 'Gối phải' };
  // nhịp: { ten (tên dầm/dải, trùng cột "Cấu kiện"), L (m), n ([f] = L/n; trống → Bảng M.1 TCVN 5574:2018), fEtabs (mm, tuỳ chọn) }
  function vongNhip(p, ds) {
    var cua = ds.filter(function (x) { return x.dam === p.ten && x.cong; }), lay = function (vt) { var t = cua.filter(function (x) { return x.in.viTri === vt; })[0]; return t ? t.cong.r : 0; };
    var co = cua.some(function (x) { return x.in.viTri === 'nhip'; });
    var rT = lay('goiT'), rN = lay('nhip'), rP = lay('goiP'), f = co ? p.L * p.L * 1000 * (rT + 10 * rN + rP) / 96 : NaN;
    var V = calc.vatLieu, x = num(p.n) && p.n > 0 ? p.n : V.fuTheoNhip(p.L), gh = p.L * 1000 / x;
    var fE = num(p.fEtabs) ? Math.abs(p.fEtabs) : NaN, fMax = Math.max(num(f) ? Math.abs(f) : 0, num(fE) ? fE : 0);
    var coSo = num(f) || num(fE);
    return { ten: p.ten, L: p.L, rT: rT, rN: rN, rP: rP, f: f, fEtabs: fE, n: x, gh: gh, fMax: fMax, coSo: coSo, heSoSd: coSo ? fMax / gh : NaN, dat: coSo ? fMax <= gh : null,
      thieu: co || num(fE) ? null : 'chưa có tiết diện "Giữa nhịp" có Mtc của ' + p.ten };
  }

  function tinh(st) {
    var o = { betong: st.betong, thep: st.thep, kRb: num(st.kRb) && st.kRb > 0 ? st.kRb : 1, kSer: num(st.kSer) && st.kSer > 0 ? st.kSer : 1, psi: num(st.psi) ? st.psi : 0.3,
      doAm: st.doAm || 'Lớn hơn 75', acrcDai: num(st.acrcDai) ? st.acrcDai : 0.3, acrcNgan: num(st.acrcNgan) ? st.acrcNgan : 0.4, psi176: !!st.psi176 };
    var loi = [], ds = [];
    (st.dong || []).forEach(function (r) {
      if (!num(r.M) && !num(r.Mtc) && !num(r.Q)) return;
      var x = tietDien(Object.assign({}, r, { vt: VT[r.viTri] || r.viTri || '' }), o);
      if (x.loi.length) loi = loi.concat(x.loi); else ds.push(x);
    });
    var nhip = (st.nhip || []).filter(function (p) { return p.ten && num(p.L) && p.L > 0; }).map(function (p) { return vongNhip(p, ds); });
    if (!ds.length) loi.push('nhập ít nhất một tiết diện có M, Q hoặc Mtc');
    if (loi.length) return { loi: loi };
    var max = function (arr, f) { var a = arr.filter(function (x) { return num(f(x)); }); return a.length ? a.reduce(function (p, q) { return f(q) > f(p) ? q : p; }) : null; };
    var uon = ds.filter(function (x) { return x.uon; }), cat = ds.filter(function (x) { return x.cat; }), nut = ds.filter(function (x) { return x.nut; }), vg = nhip.filter(function (p) { return p.coSo; });
    var all = function (a, f) { return a.length ? a.every(f) : null; };
    var r = { loi: [], o: o, ds: ds, nhip: nhip,
      mxUon: max(uon, function (x) { return x.uon.heSoSd; }), mxCat: max(cat, function (x) { return x.cat.heSoSd; }),
      mxDai: max(nut, function (x) { return x.nut.aDai; }), mxNgan: max(nut, function (x) { return x.nut.aNgan; }), mxVong: max(vg, function (p) { return p.heSoSd; }),
      datUon: all(uon, function (x) { return x.uon.dat; }), datCat: all(cat, function (x) { return x.cat.dat; }), datNut: all(nut, function (x) { return x.nut.dat; }), datVong: all(vg, function (p) { return p.dat; }) };
    r.dat = [r.datUon, r.datCat, r.datNut, r.datVong].every(function (d) { return d !== false; });
    r.thieuVong = nhip.filter(function (p) { return p.thieu; }).map(function (p) { return p.thieu; });
    return r;
  }

  calc.ktCk = { tietDien: tietDien, vongNhip: vongNhip, tinh: tinh, docDai: docDai, tachM: tachM, VT: VT };
})(globalThis.HAM = globalThis.HAM || {});
