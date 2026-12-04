// Nhập số liệu từ kết quả cầu nối (ETABS lệnh "san-doc", PLAXIS) vào các bài của CC1 Hầm. Hàm thuần, không đụng giao diện.
(function (HAM) {
  'use strict';
  var calc = (HAM.calc = HAM.calc || {});
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var SO_TIET_DIEN = 7, TEN_TIET_DIEN = ['Sup,L', '1-1', '2-2', '3-3', '4-4', '5-5', 'Sup,R'];

  // nội suy tuyến tính theo trạm (mảng [trạm, giá trị] đã sắp xếp tăng)
  function noiSuy(ds, x) {
    if (!ds.length) return NaN;
    for (var j = 0; j < ds.length; j++) if (Math.abs(ds[j][0] - x) < 1e-3) return ds[j][1];   // trạm trùng vị trí (ETABS làm tròn trạm 4 chữ số)
    if (x <= ds[0][0]) return ds[0][1];
    for (var i = 0; i < ds.length - 1; i++)
      if (x <= ds[i + 1][0]) { var a = ds[i], b = ds[i + 1]; return b[0] === a[0] ? a[1] : a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0]); }
    return ds[ds.length - 1][1];
  }
  function chiSoTH(kq, ten) { var ds = kq.toHop || []; for (var i = 0; i < ds.length; i++) if (String(ds[i]).toLowerCase() === String(ten).toLowerCase()) return i; return -1; }

  // Danh sách dầm đọc được: [{chiSo, ten, label, story, L, tietDien}]
  function dsDam(kq) { return (kq.dam || []).map(function (d, i) { return Object.assign({ chiSo: i }, d); }); }

  // Mô men tại 7 tiết diện của một dầm: Mtt = tổng các load case/tổ hợp "tĩnh tải", Mht = tổng các "hoạt tải"
  //   opt = { tt: ['DEAD', 'SDEAD'], ht: ['LIVE'], dauM3: 1 | -1 (đảo dấu M3 nếu cần để mô men dương = căng thớ dưới) }
  function damTuEtabs(kq, tenDam, opt) {
    opt = opt || {};
    var loi = [], dam = dsDam(kq).filter(function (d) { return d.ten === tenDam || d.label === tenDam; })[0];
    if (!dam) return { loi: ['Không có dầm "' + tenDam + '" trong kết quả ETABS.'] };
    if (!kq.noiLuc || !kq.noiLuc.length) return { loi: ['Kết quả ETABS chưa có nội lực – chọn load case / tổ hợp rồi đọc lại.'] };
    var dau = opt.dauM3 === -1 ? -1 : 1;
    function giaTriTai(tenCa, x, cot) {
      var ci = chiSoTH(kq, tenCa);
      if (ci < 0) { loi.push('Kết quả ETABS không có "' + tenCa + '".'); return 0; }
      var ds = kq.noiLuc.filter(function (r) { return r[0] === dam.chiSo && r[1] === ci; }).map(function (r) { return [r[2], r[cot]]; }).sort(function (a, b) { return a[0] - b[0]; });
      if (ds.length < 3) { loi.push('"' + tenCa + '": dầm chỉ có ' + ds.length + ' trạm kết quả (cần ≥ 3).'); return 0; }
      return noiSuy(ds, x) * dau;
    }
    function momenTai(tenCa, x) { return giaTriTai(tenCa, x, 4); }
    function catTai(tenCa, x) { return giaTriTai(tenCa, x, 3); }
    var tt = opt.tt || [], ht = opt.ht || [];
    if (!tt.length && !ht.length) loi.push('Chọn load case / tổ hợp cho tĩnh tải và hoạt tải.');
    var tiet = [];
    for (var i = 0; i < SO_TIET_DIEN; i++) {
      var x = dam.L * i / (SO_TIET_DIEN - 1);
      tiet.push({ ten: TEN_TIET_DIEN[i], x: x, Mtt: tt.reduce(function (s, c) { return s + momenTai(c, x); }, 0), Mht: ht.reduce(function (s, c) { return s + momenTai(c, x); }, 0),
        Vtt: tt.reduce(function (s, c) { return s + catTai(c, x); }, 0), Vht: ht.reduce(function (s, c) { return s + catTai(c, x); }, 0) });
    }
    var td = (kq.tietDien || {})[dam.tietDien] || {}, vl = (kq.vatLieu || {})[td.vatLieu] || {};
    var r = { loi: loi.filter(function (v, i, a) { return a.indexOf(v) === i; }), dam: dam, tietDien: tiet, b: td.b ? td.b * 1000 : null, h: td.h ? td.h * 1000 : null, L: dam.L, fc: vl.fc || null, E: vl.E || null };
    // kiểm tra nhanh dấu: dầm ngàm hai đầu chịu tĩnh tải thường có mô men gối ÂM, giữa nhịp DƯƠNG (dương = căng thớ dưới)
    var gb = (tiet[0].Mtt + tiet[6].Mtt) / 2, nhip = tiet[3].Mtt;
    if (tt.length && Math.abs(gb) > 1 && Math.abs(nhip) > 1 && (gb > 0 || nhip < 0))
      r.canhBao = 'Mô men tĩnh tải: gối ' + gb.toFixed(1) + ', giữa nhịp ' + nhip.toFixed(1) + ' kN·m – dầm ngàm thường có gối âm, nhịp dương. Nếu ngược lại, bấm "Đảo dấu M3".';
    return r;
  }

  // Chuyển vị ngang của nhóm điểm theo một load case/tổ hợp → Δ (mm) = max − min theo phương chọn (độ co ngắn của sàn giữa hai mép)
  function chuyenViTuEtabs(kq, tenCa, huong) {
    var cot = { U1: 2, U2: 3, U3: 4 }[huong || 'U1'];
    if (!cot) return { loi: ['Phương chuyển vị phải là U1, U2 hoặc U3.'] };
    var ci = chiSoTH(kq, tenCa);
    if (!kq.chuyenVi || ci < 0) return { loi: ['Kết quả ETABS chưa có chuyển vị của "' + tenCa + '".'] };
    var ds = kq.chuyenVi.filter(function (r) { return r[1] === ci; });
    if (!ds.length) return { loi: ['Không có điểm nào có chuyển vị trong "' + tenCa + '".'] };
    var vi = ds.map(function (r) { return { diem: kq.diem[r[0]].ten, u: r[cot] }; });
    var mx = vi.reduce(function (a, b) { return b.u > a.u ? b : a; }), mn = vi.reduce(function (a, b) { return b.u < a.u ? b : a; });
    return { loi: [], soDiem: vi.length, max: mx.u * 1000, min: mn.u * 1000, diemMax: mx.diem, diemMin: mn.diem, delta: (mx.u - mn.u) * 1000, huong: huong || 'U1' };
  }

  // PLAXIS lệnh "san": mỗi giai đoạn → chuyển vị ngang lớn nhất của tường (mm, theo trị tuyệt đối), lực anchor (kN/m), ΣMsf
  //   Đơn vị PLAXIS: chuyển vị m → đổi ra mm.
  function plaxisTuSan(kq) {
    if (!kq || !kq.phase) return { loi: ['Kết quả PLAXIS chưa có giai đoạn nào – chọn giai đoạn rồi đọc lại.'], phase: [] };
    var ten = {}; (kq.giaiDoan || []).forEach(function (g) { ten[g.ma] = g.ten; });
    return { loi: [], neo: kq.neo || [], tam: kq.tam || [], phase: kq.phase.map(function (p) {
      var ux = (p.ux || []).reduce(function (a, b) { return Math.abs(b.uxMax) > Math.abs(a) ? b.uxMax : a; }, 0);
      return { ma: p.ma, ten: ten[p.ma] || p.ma, uxMm: ux * 1000, uxAbsMm: Math.abs(ux) * 1000, msf: typeof p.msf === 'number' ? p.msf : null, neo: p.neo || [] };
    }) };
  }
  // chuyển vị tường cho phép [Δ] = H/200 (thuyết minh MD3-1)
  function kiemTraChuyenVi(uxAbsMm, H_mm, mau) { var gh = H_mm / (mau || 200); return { gioiHan: gh, dat: uxAbsMm <= gh }; }


  // ETABS lệnh "kingpost-doc" → lực tại đầu cột kingpost dưới sàn mũ để kiểm tra chọc thủng:
  //   noiLuc [iCột, iTổHợp, trạm, P, V2, V3, T, M2, M3]; P < 0 là nén. Mỗi cột lấy dòng có |P| lớn nhất của Story và tổ hợp chọn (Mx = |M2|, My = |M3|).
  function kingpostTuEtabs(kq, opt) {
    opt = opt || {};
    var cot = kq.cot || [], th = kq.toHop || [], loi = [], canh = [];
    if (!kq.noiLuc || !kq.noiLuc.length) return { loi: ['Kết quả ETABS chưa có nội lực cột – chọn tổ hợp rồi đọc lại.'], cot: [] };
    var ci = opt.combo ? chiSoTH(kq, opt.combo) : -1;
    if (opt.combo && ci < 0) return { loi: ['Kết quả ETABS không có tổ hợp "' + opt.combo + '".'], cot: [] };
    var tot = {};
    kq.noiLuc.forEach(function (r) {
      var c = cot[r[0]]; if (!c) return;
      if (opt.story && c.story !== opt.story) return;
      if (ci >= 0 && r[1] !== ci) return;
      var k = c.label, a = Math.abs(r[3]);
      if (!tot[k] || a > Math.abs(tot[k].P)) tot[k] = { ten: k, story: c.story, P: r[3], Mx: Math.abs(r[7]), My: Math.abs(r[8]), station: r[2], combo: th[r[1]] };
    });
    var ds = Object.keys(tot).map(function (k) { return tot[k]; });
    if (!ds.length) loi.push('Không có cột nào thuộc Story "' + (opt.story || '') + '" trong kết quả.');
    ds.forEach(function (x) { x.F = x.P < 0 ? -x.P : 0; if (x.P >= 0) canh.push('Cột ' + x.ten + ': lực dọc không phải nén (P = ' + x.P + ') – lấy F = 0.'); });
    return { loi: loi, canhBao: canh, cot: ds };
  }

  calc.nhapMoHinh = { kingpostTuEtabs: kingpostTuEtabs, plaxisTuSan: plaxisTuSan, kiemTraChuyenVi: kiemTraChuyenVi, damTuEtabs: damTuEtabs, chuyenViTuEtabs: chuyenViTuEtabs, dsDam: dsDam, noiSuy: noiSuy, TEN_TIET_DIEN: TEN_TIET_DIEN };
})(globalThis.HAM = globalThis.HAM || {});
