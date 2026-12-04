// Bài "Chọc thủng sàn theo bảng PMH": chỉ lực dọc, Fb = Rbt·um·h0, um theo trường hợp 1–4 của từng cột (đơn vị cm như bảng Excel PMH).
(function (HAM, CC1) {
  'use strict';
  HAM.bai = HAM.bai || {};
  var U = function () { return CC1.ui; }, C = function () { return HAM.calc; };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var CASE = [{ v: 1, t: 'Case 1 (um = 2Cx + 2Cy + 4h0)' }, { v: 2, t: 'Case 2 (um = 2Cx + 2Cy + 2h0)' }, { v: 3, t: 'Case 3 (um = 2Cx + 2Cy + 3h0)' }, { v: 4, t: 'Case 4 (um = 2Cx + 2Cy + 3h0)' }];

  function tinh(st, chung, tatCa) {
    var th = tatCa && tatCa.bai && tatCa.bai['to-hop-tai'], k = th && num(th.heSoTuoi) ? th.heSoTuoi : 1, loi = [];
    var Rbt = C().vatLieu.layBeTong(st.betong).Rbt * k, ds = st.cot.filter(function (c) { return num(c.P); });
    if (!ds.length) loi.push('nhập lực chọc thủng P của ít nhất một cột');
    var r = ds.map(function (c) {
      if (!['h', 'a0', 'cx', 'cy'].every(function (x) { return num(c[x]) && c[x] > 0; })) { loi.push('cột ' + (c.ten || '?') + ': nhập h, a0, Cx, Cy'); return null; }
      var q = C().lienKet.chocThungPmh({ Rbt: Rbt, h: c.h, a0: c.a0, cx: c.cx, cy: c.cy, ca: Number(c.ca) || 1, P: c.P }); q.ten = c.ten; q.vt = c.vt; q.in = c; return q;
    }).filter(Boolean);
    if (loi.length || !r.length) return { loi: loi, cot: [] };
    var bad = r.reduce(function (a, b) { return b.heSoSd > a.heSoSd ? b : a; });
    return { loi: [], cot: r, Rbt: Rbt, heSo: k, nguy: bad, dat: r.every(function (x) { return x.dat; }) };
  }

  HAM.bai['pmh-san'] = {
    id: 'pmh-san', ten: 'Chọc thủng sàn theo bảng PMH (lực dọc)', chuong: 'KIỂM TRA CHỌC THỦNG SÀN THEO LỰC DỌC (BẢNG PMH)',
    macDinh: function () { return { betong: 'B20', cot: [{ ten: '', vt: '', h: '', a0: '', cx: '', cy: '', ca: 2, P: '' }] }; },
    tinh: tinh,
    trangThai: function (st, kq) { return kq.loi.length ? null : kq.dat; },
    tomTat: function (st, kq) { return kq.loi.length ? [] : [{ gh: true, mc: 'Sàn', ma: 'PMH', ten: 'Chọc thủng (bảng PMH) – P / Fb lớn nhất', fs: kq.nguy.heSoSd, fsYc: 1, dat: kq.dat }]; },
    trang: {
      nhap: function (a, ctx) {
        var P = ctx.P, st = ctx.st;
        var hang = st.cot.map(function (c, i) {
          var p = P + 'cot.' + i + '.';
          return '<tr><td>' + a.oChuBang(p + 'ten', 'Cột', 70) + '</td><td>' + a.oChuBang(p + 'vt', 'Vị trí', 60) + '</td>' + ['h', 'a0', 'cx', 'cy'].map(function (k) { return '<td>' + a.oSoBang(p + k, k, 60) + '</td>'; }).join('') +
            '<td>' + a.oChonBang(p + 'ca', CASE, 'Trường hợp', true) + '</td><td>' + a.oSoBang(p + 'P', 'P', 80) + '</td><td>' + (st.cot.length > 1 ? '<button type="button" class="btn btn-ghost" data-action="xoa-dong" data-ds="' + P + 'cot" data-i="' + i + '">Xoá</button>' : '') + '</td></tr>';
        }).join('');
        return U().the('Chọc thủng sàn theo bảng PMH', '<p class="hint">Giữ đúng cách tính của bảng Excel PMH: chỉ xét lực dọc, F<sub>b</sub> = R<sub>bt</sub>·u<sub>m</sub>·h<sub>0</sub>, h<sub>0</sub> = h − a<sub>0</sub>; đơn vị cm. Case chọn theo vị trí cột (giữa, biên, góc). Bài này không xét mô men truyền vào sàn – xem bài chọc thủng kingpost.</p><div class="params">' + a.oChon(P + 'betong', Object.keys(C().vatLieu.beTong), 'Cấp độ bền bê tông sàn (M250 ≈ B20)', '', '') + '</div>' +
          '<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Cột</th><th>Vị trí</th><th>h (cm)</th><th>a0 (cm)</th><th>Cx (cm)</th><th>Cy (cm)</th><th>Trường hợp</th><th>P (kN)</th><th></th></tr></thead><tbody>' + hang + '</tbody></table></div><p class="hang-nut"><button type="button" class="btn btn-ghost" data-action="them-dong" data-ds="' + P + 'cot">+ Thêm cột</button></p>');
      },
      ketQua: function (a, ctx) {
        var kq = ctx.kq, f = U().so, e = U().esc;
        if (kq.loi.length) return U().canhBao('warn', 'Chưa đủ số liệu: ' + kq.loi.map(e).join('; ') + '.');
        return U().the('Kết quả (R_bt = ' + f(kq.Rbt, 3) + ' MPa)', U().bang(['Cột', 'Vị trí', 'Case', 'h0 (cm)', 'um (cm)', 'P (kN)', 'Fb (kN)', 'P/Fb', 'Kết luận'], kq.cot.map(function (x) { return [e(x.ten), e(x.vt || ''), String(x.in.ca), f(x.h0, 1), f(x.um, 0), f(x.in.P, 1), f(x.Fb, 2), f(x.heSoSd, 3), U().nhanKl(x.dat)]; }), { lop: 'tbl-kq', canhTrai: [0, 1] }));
      }
    },
    hanhDong: {},
    chuongWord: function (st, kq, o) { return HAM.xuat.wordPmh(st, kq, o, this.chuong); },
    hinhPng: function () { return Promise.resolve({}); },
    excel: function (wb, EJ, st, kq, opt) { return HAM.xuat.sheetPmh(wb, st, kq, opt); }
  };
})(globalThis.HAM = globalThis.HAM || {}, globalThis.CC1 = globalThis.CC1 || {});
