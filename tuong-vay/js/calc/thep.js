// Khả năng chịu lực tường vây dải 1 m: mô men (8.1.2) và lực cắt (8.1.3) theo TCVN 5574:2018 hoặc như Excel.
//   docThep('T28a100') → { d: 28, s: 100, As: mm²/m }
//   lopThep(l1, l2, abv, asp) → { As, a (mm, từ mép đến trọng tâm), ds, d1, As1, d2, As2 }
//   khaNangUon(p) → { x, h0, M (kN·m/m), xiR, hanChe }
//   khaNangCat(p) → { Qb, Qsw, Q, qsw, Qmax, ... }
(function (TV) {
  'use strict';
  TV.calc = TV.calc || {};

  function docThep(chuoi) {
    var s = String(chuoi == null ? '' : chuoi).trim();
    if (!s || s === '0') return null;
    var m = /^[A-Za-zΦφ]*\s*(\d+(?:[.,]\d+)?)\s*[aA@]\s*(\d+(?:[.,]\d+)?)$/.exec(s);
    if (!m) throw new Error('Không đọc được bố trí thép "' + s + '" (dạng đúng: T28a100 = ϕ28, khoảng cách 100 mm)');
    var d = Number(m[1].replace(',', '.')), b = Number(m[2].replace(',', '.'));
    return { d: d, s: b, As: 1000 / b * Math.PI * d * d / 4 };
  }

  function lopThep(l1, l2, abv, asp) {
    var a = docThep(l1), b = docThep(l2);
    if (!a && !b) return { As: 0, a: 0, ds: 0, d1: 0, As1: 0, d2: 0, As2: 0 };
    if (!a) { a = b; b = null; }
    var As1 = a.As, As2 = b ? b.As : 0, d2 = b ? b.d : 0, As = As1 + As2;
    var cg = (As1 * (abv + a.d / 2) + (b ? As2 * (abv + a.d + asp + b.d / 2) : 0)) / As;
    return { As: As, a: cg, ds: (As1 * a.d + As2 * d2) / As, d1: a.d, As1: As1, d2: d2, As2: As2 };
  }

  // p: { As (mm²/m), a (mm), b (mm), h (mm), Rb, Rs, xiR }  → mô men kN·m/m, chỉ cốt thép chịu kéo (bỏ qua cốt nén như Excel)
  function khaNangUon(p) {
    var h0 = p.h - p.a;
    var x = p.Rs * p.As / (p.Rb * p.b);                 // mm
    var x0 = Math.min(x, p.xiR * h0);
    return { h0: h0, x: x, x0: x0, M: p.Rb * x0 * p.b * (h0 - x0 / 2) / 1e6, xiR: p.xiR, hanChe: x > p.xiR * h0 };
  }

  // p: { Rbt, Rb, Rsw, b (mm), h0 (mm), Asw (mm², mọi nhánh trong một mặt cắt), s (mm), cheDo, phuongPhap }
  //   cheDo 'excel'  : Qsw = √(2·Rbt·b·h0·qsw), Qb = 0,6·Rbt·b·h0, làm tròn 1 kN (như Excel)
  //   cheDo 'tcvn'   : Qb + Qsw nhỏ nhất theo C ∈ [h0, 2h0] (công thức 90 – 92), hoặc điều kiện đơn giản (93 – 95)
  function khaNangCat(p) {
    var b = p.b / 1000, h0 = p.h0 / 1000;
    var qsw = p.Asw > 0 ? p.Rsw * p.Asw / p.s : 0;            // N/mm = kN/m
    var kq = { qsw: qsw, h0: p.h0 };
    if (p.cheDo === 'excel') {
      kq.Qsw = Math.round(Math.sqrt(2 * p.Rbt * 1000 * b * h0 * qsw));
      kq.Qb = Math.round(p.Rbt * 1000 * b * h0 * 0.6);
      kq.Q = kq.Qsw + kq.Qb;
      kq.cach = 'Như Excel: √(2·Rbt·b·h0·qsw) + 0,6·Rbt·b·h0';
      return kq;
    }
    var Rbt = p.Rbt * 1000;                                     // kN/m²
    kq.qswMin = 0.25 * Rbt * b;                                 // (96)
    kq.duCotNgang = qsw >= kq.qswMin;
    kq.Qmax = 0.3 * p.Rb * 1000 * b * h0;                       // (88)
    if (p.phuongPhap === 'don-gian') {                          // (93) – (95)
      kq.Qb = 0.5 * Rbt * b * h0; kq.Qsw = qsw * h0; kq.C = h0;
      kq.cach = 'Điều kiện (93): 0,5·Rbt·b·h0 + qsw·h0';
    } else {                                                    // (89) – (92)
      var A = kq.duCotNgang ? 1.5 * Rbt * b * h0 * h0 : 4 * 1.5 * h0 * h0 * qsw;   // (90) hoặc (97)
      var B = 0.75 * qsw;
      var C = B > 0 ? Math.min(2 * h0, Math.max(h0, Math.sqrt(A / B))) : 2 * h0;
      kq.C = C;
      kq.Qb = Math.min(2.5 * Rbt * b * h0, Math.max(A / C, kq.duCotNgang ? 0.5 * Rbt * b * h0 : 0));
      kq.Qsw = B * C;
      kq.cach = 'Tiết diện nghiêng (89) – (92): Qb = 1,5·Rbt·b·h0²/C, Qsw = 0,75·qsw·C, C = ' + (C / h0).toFixed(2) + '·h0';
    }
    kq.Q = kq.Qb + kq.Qsw;
    return kq;
  }

  TV.calc.docThep = docThep;
  TV.calc.lopThep = lopThep;
  TV.calc.khaNangUon = khaNangUon;
  TV.calc.khaNangCat = khaNangCat;
})(globalThis.TV = globalThis.TV || {});
