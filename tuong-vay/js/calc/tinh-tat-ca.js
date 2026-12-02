// Tính toán tổng hợp tường vây: nội lực Plaxis (+ lực dọc ETABS) → khả năng chịu lực và kiểm tra theo từng cao độ.
//   tinhTatCa(state, nhap)  nhap = { rows: [{ z, Nmin, Nmax, Qmin, Qmax, Mmin, Mmax }] (Plaxis, kN/m, kNm/m),
//                                    etabsN: [{ z, Nmin, Nmax }] hoặc null }
//   → { loi, canhBao, vl, vung (khả năng theo vùng thép), dong (kết quả từng cao độ), tom (tóm tắt) }
(function (TV) {
  'use strict';
  TV.calc = TV.calc || {};
  var C = TV.calc;

  // Vùng thép tại cao độ z: dòng cuối cùng có z_dòng ≥ z (như LOOKUP của Excel); trước dòng đầu lấy dòng đầu
  function vungTai(ds, z) {
    var k = -1;
    for (var i = 0; i < ds.length; i++) if (ds[i].z >= z - 1e-9) k = i;
    return k < 0 ? 0 : k;
  }

  function noiSuyTuyen(ds, z, kenh) {
    if (!ds || !ds.length) return null;
    var s = ds.slice().sort(function (a, b) { return a.z - b.z; });
    if (z <= s[0].z) return s[0][kenh];
    if (z >= s[s.length - 1].z) return s[s.length - 1][kenh];
    for (var i = 1; i < s.length; i++) if (z <= s[i].z) {
      var t = (z - s[i - 1].z) / (s[i].z - s[i - 1].z);
      return s[i - 1][kenh] + (s[i][kenh] - s[i - 1][kenh]) * t;
    }
    return null;
  }

  function tinhTatCa(state, nhap) {
    nhap = nhap || {};
    var kq = { loi: [], canhBao: [], dong: [], vung: { ngoai: [], trong: [] } };
    var cheDo = state.cheDo === 'excel' ? 'excel' : 'tcvn';
    var tu = state.tuong, t = state.tinh;
    var vl;
    try { vl = C.vatLieu(state.vatLieu, cheDo); } catch (e) { kq.loi.push(e.message); return kq; }
    kq.vl = vl; kq.cheDo = cheDo;
    var b = Number(tu.b), h = Number(tu.h), abv = Number(tu.abv), asp = Number(tu.asp);
    var dai = tu.dai, Asw = (dai.phi > 0 && dai.buocNgang > 0) ? (b / dai.buocNgang) * Math.PI * dai.phi * dai.phi / 4 : 0;
    kq.Asw = Asw;
    if (cheDo === 'excel' && Math.abs(b - 1000) > 1e-9) kq.canhBao.push('Chế độ "như Excel" giả định dải b = 1000 mm.');

    // khả năng theo vùng thép của từng mặt
    ['ngoai', 'trong'].forEach(function (mat) {
      var ds = state.thep[mat];
      ds.forEach(function (d, i) {
        var v = { z: d.z, l1: d.l1, l2: d.l2 };
        try {
          var lop = C.lopThep(d.l1, d.l2, abv, asp);
          v.lop = lop; v.As = lop.As; v.a = lop.a;
          if (lop.As > 0) {
            var u = C.khaNangUon({ As: lop.As, a: lop.a, b: b, h: h, Rb: vl.Rb, Rs: vl.Rs, xiR: vl.xiR });
            v.M = u.M; v.h0 = u.h0; v.x = u.x; v.hanChe = u.hanChe;
            var c = C.khaNangCat({ Rbt: cheDo === 'excel' ? vl.RbtGoc : vl.Rbt, Rb: vl.Rb, Rsw: vl.Rsw, b: b, h0: u.h0, Asw: Asw, s: dai.buoc, cheDo: cheDo,
              phuongPhap: t.phuongPhapCat });
            v.cat = c; v.Q = c.Q;
            v.rho = lop.As / (b * u.h0) * 100;             // % (10.3.3.1: ≥ 0,1 %)
            if (v.rho < 0.1) kq.canhBao.push('Mặt ' + (mat === 'ngoai' ? 'ngoài' : 'trong') + ' dòng ' + (i + 1) + ': hàm lượng cốt thép ' + v.rho.toFixed(3) + ' % < 0,1 % (TCVN 5574:2018 mục 10.3.3.1).');
            if (c.duCotNgang === false) kq.canhBao.push('Dòng ' + (i + 1) + ' mặt ' + (mat === 'ngoai' ? 'ngoài' : 'trong') + ': qsw < 0,25·Rbt·b – tính Qb theo (97).');
          }
        } catch (e) { kq.loi.push('Thép ' + (mat === 'ngoai' ? 'mặt ngoài' : 'mặt trong') + ' dòng ' + (i + 1) + ': ' + e.message); }
        kq.vung[mat].push(v);
      });
    });
    if (kq.loi.length) return kq;

    var rows = (nhap.rows || []).slice();   // giữ nguyên thứ tự nút Plaxis
    if (!rows.length) { kq.canhBao.push('Chưa có nội lực Plaxis.'); }
    var nguon = state.etabs && state.etabs.nguonN || 'plaxis';
    var dz = Number(state.etabs && state.etabs.deltaZ) || 0;
    var coEtabs = nhap.etabsN && nhap.etabsN.length;
    if ((nguon === 'etabs' || nguon === 'bao') && !coEtabs) kq.canhBao.push('Chưa có lực dọc ETABS – dùng lực dọc Plaxis.');
    var cs = { b: b, h: h, abv: abv, asp: asp, Es: vl.Es, Eb: vl.Eb, EbNut: vl.EbNut, RbSer: vl.RbSer, RbtSer: vl.RbtSer, RsSer: vl.RsSer,
      beta: t.beta, phi2: t.phi2, phi3: t.phi3, phi1Dai: t.phi1Dai, epsRed: t.epsRed, aNganCho: t.aNgan, aDaiCho: t.aDai };
    var n = Number(t.nVuotTai) || 1, mdh = Number(t.mDaiHan);
    var dao = t.daoDauM ? -1 : 1;

    rows.forEach(function (r) {
      var o = { z: r.z, Mmax: r.Mmax, Mmin: r.Mmin, Qmin: r.Qmin, Qmax: r.Qmax };
      var nMin = r.Nmin, nMax = r.Nmax;
      if (coEtabs && nguon !== 'plaxis') {
        var eMin = noiSuyTuyen(nhap.etabsN, r.z + dz, 'Nmin'), eMax = noiSuyTuyen(nhap.etabsN, r.z + dz, 'Nmax');
        o.NetabsMin = eMin; o.NetabsMax = eMax;
        if (nguon === 'etabs') { nMin = eMin; nMax = eMax; }
        else { nMin = Math.min(nMin, eMin); nMax = Math.max(nMax, eMax); }
      }
      o.Nmin = nMin; o.Nmax = nMax;
      var V = Math.abs(nMin) >= Math.abs(nMax) ? nMin : nMax;          // N chọn (trị tuyệt đối lớn hơn), âm = nén
      o.N = V; o.Nnen = -V;                                            // N nén dương cho công thức nứt
      o.vungNgoai = vungTai(state.thep.ngoai, r.z); o.vungTrong = vungTai(state.thep.trong, r.z);
      var vn = kq.vung.ngoai[o.vungNgoai], vt = kq.vung.trong[o.vungTrong];
      // nội lực thiết kế (ULS: nhân hệ số vượt tải)
      var mMax = dao * r.Mmax, mMin = dao * r.Mmin;
      o.MuNgoai = Math.max(0, mMax) * n; o.MuTrong = Math.max(0, -mMin) * n;
      o.Qu = Math.max(Math.abs(r.Qmin), Math.abs(r.Qmax)) * n;
      o.MRngoai = vn && vn.M; o.MRtrong = vt && vt.M; o.QR = Math.min(vn && vn.Q || Infinity, vt && vt.Q || Infinity);
      if (!isFinite(o.QR)) o.QR = null;
      o.tyUonNgoai = vn && vn.M ? o.MuNgoai / vn.M : null;
      o.tyUonTrong = vt && vt.M ? o.MuTrong / vt.M : null;
      o.tyCat = o.QR ? o.Qu / o.QR : null;
      var qmax = vn && vn.cat && vn.cat.Qmax;
      o.tyDaiNen = qmax ? o.Qu / qmax : null;                           // (88): Q ≤ 0,3·Rb·b·h0
      // nứt (SLS, không nhân hệ số vượt tải): mặt ngoài chịu kéo dùng M_max, mặt trong dùng |M_min|
      if (vn && vt) {
        var Ne = t.xetN ? o.Nnen : 0;
        o.nutNgoai = C.nutMotMatCat(cs, vn.lop, vt.lop, Math.abs(mMax) * (mMax > 0 ? 1 : 0), Math.abs(mMax) * (mMax > 0 ? 1 : 0) * mdh, Ne, Ne);
        o.nutTrong = C.nutMotMatCat(cs, vt.lop, vn.lop, Math.abs(mMin) * (mMin < 0 ? 1 : 0), Math.abs(mMin) * (mMin < 0 ? 1 : 0) * mdh, Ne, Ne);
      }
      kq.dong.push(o);
    });

    function lonNhat(ds, f) { var m = null; ds.forEach(function (o, i) { var v = f(o); if (typeof v === 'number' && isFinite(v) && (m === null || v > m.v)) m = { v: v, i: i, z: o.z }; }); return m; }
    var d = kq.dong;
    var khongDat = function (f, nguong) { return d.filter(function (o) { var v = f(o); return typeof v === 'number' && v > nguong; }); };
    kq.tom = {
      soDong: d.length,
      uonNgoai: lonNhat(d, function (o) { return o.tyUonNgoai; }), uonTrong: lonNhat(d, function (o) { return o.tyUonTrong; }),
      cat: lonNhat(d, function (o) { return o.tyCat; }), daiNen: lonNhat(d, function (o) { return o.tyDaiNen; }),
      nutNgoai: lonNhat(d, function (o) { return o.nutNgoai && !o.nutNgoai.khongNut ? o.nutNgoai.aNgan / t.aNgan : null; }),
      nutTrong: lonNhat(d, function (o) { return o.nutTrong && !o.nutTrong.khongNut ? o.nutTrong.aNgan / t.aNgan : null; }),
      khongDatUon: khongDat(function (o) { return Math.max(o.tyUonNgoai || 0, o.tyUonTrong || 0); }, 1).length,
      khongDatCat: khongDat(function (o) { return o.tyCat; }, 1).length,
      khongDatNut: d.filter(function (o) { return (o.nutNgoai && o.nutNgoai.ketLuan === 'NOT OK') || (o.nutTrong && o.nutTrong.ketLuan === 'NOT OK'); }).length
    };
    kq.tom.dat = d.length > 0 && !kq.tom.khongDatUon && !kq.tom.khongDatCat && !kq.tom.khongDatNut && !khongDat(function (o) { return o.tyDaiNen; }, 1).length;
    return kq;
  }

  C.tinhTatCa = tinhTatCa;
  C.vungTai = vungTai;
  C.noiSuyTuyen = noiSuyTuyen;
})(globalThis.TV = globalThis.TV || {});
