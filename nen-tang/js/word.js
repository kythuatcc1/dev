// Bộ dựng thuyết minh Word (.docx) dùng chung cho các module phần mềm CC1 (thư viện docx, biến toàn cục `docx`).
// Mã các hàm lấy NGUYÊN từ mong-cau-thap/js/bao-cao/thuyet-minh.js (khuôn thuyết minh CC1: Times New Roman 13 pt, A4,
// khung tiêu đề dự án / gói thầu / hạng mục, trang bìa, trang ký, mục lục, bảng thông số kiểu Excel, công thức phân số…)
// để khi móng cẩu tháp chuyển sang dùng file này thì thuyết minh giữ giống hệt từng byte.
// Các chỗ trước đây ghi cứng "móng cẩu tháp" nay lấy từ CAU_HINH (đặt bằng CC1.word.datCauHinh).
(function (CC1) {
  'use strict';

  var CAU_HINH = { tenPhanMem: 'CC1', loaiBia: 'THUYẾT MINH TÍNH TOÁN', tienToTen: '', nguoiTao: 'Phần mềm tính toán CC1' };
  function datCauHinh(c) { Object.keys(c || {}).forEach(function (k) { CAU_HINH[k] = c[k]; }); }

  var FONT = 'Times New Roman';
  var CO = 26;            // 13 pt (đơn vị nửa point)
  var MAU = { nhap: 'FF0000', ok: '7030A0', fail: 'FF0000', xanh: '1F4E79', xam: '7F7F7F' };
  var TRANG = { rong: 11906, cao: 16838, tren: 2040, duoi: 1134, trai: 1418, phai: 850, header: 454, footer: 567 };
  var RONG = TRANG.rong - TRANG.trai - TRANG.phai;   // bề rộng vùng chữ (twip)

  function D() {
    if (!globalThis.docx) throw new Error('Chưa nạp thư viện docx.');
    return globalThis.docx;
  }

  // ---------------- Định dạng số (dấu chấm thập phân như thuyết minh mẫu) ----------------
  function f(v, d) {
    if (typeof v !== 'number' || !isFinite(v)) return '-';
    var s = v.toFixed(d);
    return s === '-0' || /^-0\.0*$/.test(s) ? s.slice(1) : s;
  }
  // Giống định dạng General của Excel: tối đa 4 chữ số thập phân, bỏ số 0 thừa
  function g(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '-';
    return String(Math.round(v * 1e4) / 1e4);
  }

  // ---------------- Chữ: "N_{qđ}", "x^{2}" → các TextRun có chỉ số dưới/trên ----------------
  function chay(text, o) {
    o = o || {};
    var runs = [];
    var re = /([_^])\{([^}]*)\}/g, m, last = 0;
    function them(t, them2) {
      if (!t) return;
      var cfg = { text: t, font: FONT, size: o.size || CO, bold: o.bold, italics: o.italics, color: o.color, underline: o.underline };
      if (them2 === '_') cfg.subScript = true;
      if (them2 === '^') cfg.superScript = true;
      runs.push(new (D().TextRun)(cfg));
    }
    text = String(text == null ? '' : text);
    while ((m = re.exec(text))) {
      them(text.slice(last, m.index));
      them(m[2], m[1]);
      last = re.lastIndex;
    }
    them(text.slice(last));
    return runs;
  }

  function p(noiDung, o) {
    o = o || {};
    var children = Array.isArray(noiDung) ? noiDung : chay(noiDung, o);
    var cfg = {
      children: children,
      alignment: o.align,
      spacing: Object.assign({ before: 0, after: 80, line: 300 }, o.spacing || {}),
      indent: o.indent,
      keepNext: o.keepNext,
      keepLines: o.keepLines,
      pageBreakBefore: o.pageBreakBefore,
      style: o.style,
      shading: o.shading
    };
    if (o.heading) cfg.heading = o.heading;
    return new (D().Paragraph)(cfg);
  }

  function ngatTrang() { return new (D().Paragraph)({ children: [new (D().PageBreak)()] }); }

  // Dòng trống cao cố định: đẩy nội dung xuống giữa trang (khoảng cách "before" bị bỏ qua ở đầu trang)
  function khoangTrong(twip, moiTrang) {
    return new (D().Paragraph)({
      children: [], pageBreakBefore: !!moiTrang,
      spacing: { before: 0, after: 0, line: twip, lineRule: 'exact' }
    });
  }

  var KHONG_VIEN = { style: 'none', size: 0, color: 'FFFFFF' };
  var VIEN = { style: 'single', size: 4, color: '000000' };
  function vien(co) {
    var b = co ? VIEN : KHONG_VIEN;
    return { top: b, bottom: b, left: b, right: b };
  }

  function o(children, w, opt) {
    opt = opt || {};
    var x = D();
    return new x.TableCell({
      children: Array.isArray(children) ? children : [children],
      width: { size: w, type: x.WidthType.DXA },
      borders: opt.borders || vien(opt.vien !== false),
      verticalAlign: opt.vAlign || x.VerticalAlign.CENTER,
      columnSpan: opt.span,
      rowSpan: opt.rowSpan,
      shading: opt.fill ? { type: x.ShadingType.CLEAR, color: 'auto', fill: opt.fill } : undefined,
      margins: opt.margins || { top: 20, bottom: 20, left: 80, right: 80 }
    });
  }

  function bang(hang, cot, opt) {
    opt = opt || {};
    var x = D();
    var tong = cot.reduce(function (a, b) { return a + b; }, 0);
    return new x.Table({
      rows: hang,
      width: { size: tong, type: x.WidthType.DXA },
      columnWidths: cot,
      layout: x.TableLayoutType.FIXED,
      alignment: opt.align,
      indent: opt.indent ? { size: opt.indent, type: x.WidthType.DXA } : undefined,
      borders: opt.borders
    });
  }

  function hangBang(cells, opt) {
    var x = D();
    opt = opt || {};
    return new x.TableRow({
      children: cells,
      cantSplit: true,
      tableHeader: opt.header,
      height: opt.cao ? { value: opt.cao, rule: x.HeightRule.ATLEAST } : undefined
    });
  }

  // ---------------- Dòng thông số kiểu Excel: nhãn | ký hiệu | giá trị | đơn vị | OK ----------------
  // Bảng không viền. r = { nhan, ky, gt, dv, nhap (tô đỏ), kl ('OK'|'FAIL'), dam (nhãn đậm), thut (thụt lề nhãn) }
  // Không dùng thụt lề cấp bảng (LibreOffice co hẹp bảng có tblInd) – thụt lề nằm trong ô nhãn.
  var COT_TS = [0, 1100, 1300, 1000, 650];
  function bangThongSo(dsDong, opt) {
    opt = opt || {};
    var thut = opt.thut === undefined ? 360 : opt.thut;
    var cot = COT_TS.slice();
    cot[0] = RONG - COT_TS.slice(1).reduce(function (a, b) { return a + b; }, 0);
    var x = D();
    var hang = dsDong.map(function (r) {
      var ok = r.kl ? [p(r.kl, { bold: true, color: r.kl === 'OK' ? MAU.ok : MAU.fail, align: x.AlignmentType.CENTER, spacing: { after: 0 } })] : [p('', { spacing: { after: 0 } })];
      // dòng chỉ có nhãn (đề mục cho bảng phía sau) thì dính với nội dung sau
      var lien = { spacing: { after: 0, line: 276 }, keepNext: r.keepNext || (!r.ky && (r.gt == null || r.gt === '')) };
      var oNhan = o(p(r.nhan || '', Object.assign({ bold: r.dam, italics: r.nghieng, indent: { left: r.thut === undefined ? thut : r.thut } }, lien)), cot[0], { vien: false, vAlign: x.VerticalAlign.TOP });
      if (r.gtRong) {
        // giá trị dài (chữ) chiếm cả 3 cột giá trị – đơn vị – kết luận
        return hangBang([oNhan, o(p(r.ky || '', lien), cot[1], { vien: false, vAlign: x.VerticalAlign.TOP }),
          o(p(r.gt == null ? '' : r.gt, Object.assign({ color: r.nhap ? MAU.nhap : undefined }, lien)), cot[2] + cot[3] + cot[4], { vien: false, span: 3, vAlign: x.VerticalAlign.TOP })]);
      }
      var cells = [
        oNhan,
        o(p(r.ky || '', lien), cot[1], { vien: false, vAlign: x.VerticalAlign.TOP }),
        o(p(r.gt == null ? '' : r.gt, Object.assign({ align: x.AlignmentType.CENTER, color: r.nhap ? MAU.nhap : undefined, bold: r.gtDam }, lien)), cot[2], { vien: false, vAlign: x.VerticalAlign.TOP })
      ];
      if (r.dv && String(r.dv).replace(/[_^]\{|\}/g, '').length > 7 && !r.kl) {
        // ghi chú dài trong cột đơn vị: gộp với cột kết luận cho đỡ bẻ dòng
        cells.push(o(p(r.dv, Object.assign({}, lien, { size: 22 })), cot[3] + cot[4], { vien: false, span: 2, vAlign: x.VerticalAlign.TOP }));
      } else {
        cells.push(o(p(r.dv || '', lien), cot[3], { vien: false, vAlign: x.VerticalAlign.TOP }));
        cells.push(o(ok, cot[4], { vien: false, vAlign: x.VerticalAlign.TOP }));
      }
      return hangBang(cells);
    });
    return bang(hang, cot, { borders: { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN, insideHorizontal: KHONG_VIEN, insideVertical: KHONG_VIEN } });
  }

  // ---------------- Bảng số: cột nhãn bên trái không viền + các cột số có viền ----------------
  // cfg = { tieuDe: ['N', ...], donVi: ['kN', ...], hang: [{ nhan, gt: [..] }], rongNhan, rongCot }
  function bangSo(cfg) {
    var x = D();
    var rongNhan = cfg.rongNhan || 3600, rongCot = cfg.rongCot || 1250;
    var soCot = cfg.tieuDe.length;
    var cot = [rongNhan].concat(new Array(soCot).fill(rongCot));
    // giữ cả bảng trên một trang, dính với đoạn ngay sau
    var giua = { align: x.AlignmentType.CENTER, spacing: { after: 0, line: 260 }, keepNext: true };
    var trong = { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: VIEN };
    var hang = [];
    hang.push(hangBang([o(p('', { spacing: { after: 0 } }), rongNhan, { borders: trong })].concat(
      cfg.tieuDe.map(function (t) { return o(p(t, Object.assign({ bold: true }, giua)), rongCot); })), { header: true }));
    if (cfg.donVi) {
      hang.push(hangBang([o(p('', { spacing: { after: 0 } }), rongNhan, { borders: trong })].concat(
        cfg.donVi.map(function (t) { return o(p(t, Object.assign({ bold: true }, giua)), rongCot); })), { header: true }));
    }
    cfg.hang.forEach(function (h) {
      hang.push(hangBang([o(p(h.nhan, { spacing: { after: 0, line: 260 }, indent: { left: 360 }, keepNext: true }), rongNhan, { borders: trong })].concat(
        h.gt.map(function (v) { return o(p(v, giua), rongCot); }))));
    });
    return bang(hang, cot);
  }

  // Bảng có viền đầy đủ, hàng đầu là tiêu đề
  function bangDayDu(tieuDe, dsHang, cot, opt) {
    var x = D();
    opt = opt || {};
    var giuChung = opt.giuChung !== undefined ? opt.giuChung : dsHang.length <= 12;
    var giua = { align: x.AlignmentType.CENTER, spacing: { after: 0, line: 260 }, keepNext: giuChung, size: opt.co };   // opt.co: cỡ chữ (nửa pt)
    var hang = [hangBang(tieuDe.map(function (t, i) {
      return o(p(t, Object.assign({ bold: true }, giua)), cot[i], { fill: opt.fillTieuDe });
    }), { header: true })];
    dsHang.forEach(function (r, ri) {
      hang.push(hangBang(r.map(function (t, i) {
        var canh = opt.canhTrai && opt.canhTrai.indexOf(i) >= 0
          ? { align: x.AlignmentType.LEFT, spacing: { after: 0, line: 260 }, keepNext: giuChung, size: opt.co } : giua;
        return o(p(t, Object.assign({ bold: opt.dongDam && opt.dongDam(ri) }, canh)), cot[i]);
      })));
    });
    return bang(hang, cot, { align: opt.align || x.AlignmentType.CENTER });
  }

  function chuThich(text) {
    (DOI_CHU_THICH || []).forEach(function (r) { text = text.replace(r[0], r[1]); });
    return p(text, { bold: true, italics: true, align: D().AlignmentType.CENTER, spacing: { before: 60, after: 160 } });
  }

  // Ô chèn hình (người dùng dán hình vào Word)
  function oHinh(goiY, caoTwip) {
    var x = D();
    return bang([hangBang([o(p(goiY, { italics: true, color: MAU.xam, align: x.AlignmentType.CENTER, spacing: { after: 0 }, keepNext: true }), RONG,
      { borders: { top: { style: 'dashed', size: 4, color: '7F7F7F' }, bottom: { style: 'dashed', size: 4, color: '7F7F7F' },
        left: { style: 'dashed', size: 4, color: '7F7F7F' }, right: { style: 'dashed', size: 4, color: '7F7F7F' } } })], { cao: caoTwip || 3400 })], [RONG]);
  }

  function gachDau(dong) {
    return String(dong || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
      return p('-\t' + s, { indent: { left: 720, hanging: 360 }, spacing: { after: 60, line: 312 } });
    });
  }

  // ---------------- Đầu trang / chân trang ----------------
  function dauTrang(s, tieuDeHangMuc, rongVung) {
    var x = D();
    rongVung = rongVung || RONG;
    var nho = 20;
    var c = { align: x.AlignmentType.CENTER, spacing: { after: 20, line: 260 }, size: nho, bold: true };
    var trai = [
      p('Dự án: ' + s.duAn.ten, c),
      p('Gói thầu: ' + s.duAn.goiThau, c),
      p('Hạng mục: ' + tieuDeHangMuc, Object.assign({}, c, { italics: true }))
    ];
    var w1 = Math.round(rongVung * 0.705), w2 = rongVung - w1;
    var t = bang([hangBang([
      o(trai, w1, { margins: { top: 80, bottom: 80, left: 80, right: 80 } }),
      o(p(s.duAn.trangThai, c), w2)
    ])], [w1, w2]);
    return new x.Header({ children: [t, p('', { spacing: { after: 0 }, size: 8 })] });
  }

  // Dấu tên người lập / đơn vị (giấy phép khách ngoài hoặc dùng thử, chỉ trong chương trình .exe): chèn vào chân trang
  function dongDauTen() {
    var gp = CC1.giayPhep || (globalThis.MCT && globalThis.MCT.giayPhep);
    if (!gp || !(gp.dauTen || gp.dungThu)) return null;
    return (gp.dungThu ? 'BẢN DÙNG THỬ – ' : '') + 'Lập bằng phần mềm ' + CAU_HINH.tenPhanMem + ' – ' + (gp.ten || gp.email || '') + (gp.donVi ? ' – ' + gp.donVi : '');
  }
  function chanTrang() {
    var x = D(), dau = dongDauTen();
    var ds = [];
    if (dau) ds.push(new x.Paragraph({ alignment: x.AlignmentType.LEFT, spacing: { after: 0 },
      children: [new x.TextRun({ text: dau, font: FONT, size: 16, color: '808080' })] }));
    ds.push(new x.Paragraph({
      alignment: x.AlignmentType.RIGHT,
      children: [new x.TextRun({ children: [x.PageNumber.CURRENT], font: FONT, size: 24 })]
    }));
    return new x.Footer({ children: ds });
  }

  // ---------------- Các trang đầu ----------------
  function trangBia(tenTM) {
    var x = D();
    var mau = { bold: true, color: MAU.xanh, size: 44, align: x.AlignmentType.RIGHT };
    return [
      khoangTrong(6200),
      p('THUYẾT MINH', Object.assign({}, mau, { spacing: { before: 0, after: 120 }, size: 48 })),
      // dải màu xanh chạy từ mép trái trang tới lề phải
      p([new x.TextRun({ text: ' ', size: 2 })], {
        shading: { type: x.ShadingType.CLEAR, color: 'auto', fill: MAU.xanh },
        indent: { left: -TRANG.trai, right: 150 },
        spacing: { before: 0, after: 160, line: 420, lineRule: 'exact' }
      }),
      p(CAU_HINH.loaiBia, Object.assign({}, mau, { spacing: { after: 60 } })),
      p(tenTM, Object.assign({}, mau, { spacing: { after: 0 } }))
    ];
  }

  function khoiTen(s, tenTM, cachTren, moTa) {
    var x = D();
    var lon = { bold: true, size: 40, align: x.AlignmentType.CENTER };
    return [
      khoangTrong(Math.max(cachTren, 20)),
      p('THUYẾT MINH TÍNH TOÁN', Object.assign({}, lon, { spacing: { before: 0, after: 240 } })),
      p(CAU_HINH.tienToTen + tenTM, Object.assign({}, lon, { spacing: { after: moTa ? 120 : 360 } }))]
    .concat(moTa ? [p('(' + moTa + ')', { bold: true, italics: true, size: 30, align: x.AlignmentType.CENTER, spacing: { after: 360 } })] : [])
    .concat([
      p(chay('Dự án : ', { bold: true }).concat(chay(s.duAn.ten)), { spacing: { after: 200 } }),
      p(chay('Gói thầu: ', { bold: true }).concat(chay(s.duAn.goiThau)), { spacing: { after: 300 } })
    ]);
  }

  function oKy(chucDanh, ten, w) {
    var x = D();
    return o([
      p(chucDanh, { underline: {}, spacing: { after: 0 } }),
      p(ten, { bold: true, align: x.AlignmentType.CENTER, spacing: { after: 0 } })
    ], w, { vAlign: x.VerticalAlign.TOP });
  }

  function trangKy(s) {
    var w = Math.round((RONG - 900) / 2);
    var x = D();
    function bangKy(a, b) {
      return bang([hangBang([oKy(a[0], a[1], w), oKy(b[0], b[1], w)], { cao: 4300 })], [w, w], { align: x.AlignmentType.CENTER });
    }
    return [
      bangKy(['CHỦ ĐẦU TƯ:', s.duAn.chuDauTu], ['TƯ VẤN GIÁM SÁT:', s.duAn.tuVanGiamSat]),
      p('', { spacing: { after: 400 } }),
      bangKy(['NHÀ THẦU:', s.duAn.nhaThau], ['ĐƠN VỊ THẨM TRA:', s.duAn.donViThamTra])
    ];
  }

  function mucLuc() {
    var x = D();
    return [
      p('MỤC LỤC', { bold: true, align: x.AlignmentType.CENTER, spacing: { after: 240 } }),
      new x.TableOfContents('Mục lục', { hyperlink: true, headingStyleRange: '1-3' }),
      p('(Mục lục tự cập nhật khi mở file trong Word – chọn "Yes" khi được hỏi cập nhật trường dữ liệu.)',
        { italics: true, size: 20, color: MAU.xam, spacing: { before: 200 } })
    ];
  }

  // ---------------- Tiêu đề chương / phần / mục ----------------
  function chuong(text) {
    var x = D();
    return [
      khoangTrong(6000, true),
      p(text, { heading: x.HeadingLevel.HEADING_1, align: x.AlignmentType.CENTER, spacing: { before: 0, after: 0 } })
    ];
  }
  // Thuyết minh theo phương pháp ETABS dùng lại các phần sẵn có (sức chịu tải cọc, xuyên thủng, bulong, ổn định – lún)
  // nhưng đặt đầu mục theo báo cáo thẩm tra: DOI_TEN đổi chữ/cấp của đầu mục (null = bỏ), DOI_CHU_THICH đổi số hình/bảng.
  var DOI_TEN = null, DOI_CHU_THICH = null;
  var ANH = {};   // hình của lần xuất hiện tại (ảnh chụp ETABS / ảnh tải lên / hình app vẽ) – đặt trong taoThuyetMinh
  function voiTen(tenMoi, chuThichMoi, fn) {
    var a = DOI_TEN, b = DOI_CHU_THICH;
    DOI_TEN = tenMoi; DOI_CHU_THICH = chuThichMoi;
    try { return fn(); } finally { DOI_TEN = a; DOI_CHU_THICH = b; }
  }
  function doiTen(text, cap, moiTrang) {
    var v = DOI_TEN && Object.prototype.hasOwnProperty.call(DOI_TEN, text) ? DOI_TEN[text] : text;
    if (v === null) return [];
    if (typeof v === 'string') return tieuDe(v, cap, moiTrang);
    return tieuDe(v.t, v.cap || cap, v.moi !== undefined ? v.moi : moiTrang);
  }
  // cap 2: Heading 2 (có trong mục lục), 3: Heading 3, 'tm': tiểu mục in đậm
  function tieuDe(text, cap, moiTrang) {
    var x = D();
    if (cap === 2) return p(text, { heading: x.HeadingLevel.HEADING_2, pageBreakBefore: !!moiTrang, keepNext: true });
    if (cap === 3) return p(text, { heading: x.HeadingLevel.HEADING_3, pageBreakBefore: !!moiTrang, keepNext: true });
    return p(text, { bold: true, keepNext: true, pageBreakBefore: !!moiTrang, spacing: { before: 120, after: 80 } });
  }
  // cap 1: Heading 1 căn trái in đậm (có trong mục lục); cap 2, 3 như phan / muc nhưng chữ đậm 13 pt
  function tieuDeSo(text, cap, moiTrang) {
    var x = D();
    var kieu = { 1: x.HeadingLevel.HEADING_1, 2: x.HeadingLevel.HEADING_2, 3: x.HeadingLevel.HEADING_3 }[cap] || x.HeadingLevel.HEADING_2;
    return p(text, { heading: kieu, bold: true, size: CO, align: x.AlignmentType.LEFT, pageBreakBefore: !!moiTrang, keepNext: true,
      spacing: { before: cap === 1 ? 240 : 160, after: 100 } });
  }
  function phan(text, moiTrang) { return doiTen(text, 2, moiTrang); }
  function muc(text) { return doiTen(text, 3); }
  function tieuMuc(text) { return doiTen(text, 'tm'); }
  function doan(text, o2) {
    return p(text, Object.assign({ align: D().AlignmentType.JUSTIFIED, indent: { firstLine: 567 }, spacing: { after: 100, line: 340 } }, o2 || {}));
  }

  function congThuc(items, opt) {
    var x = D();
    opt = opt || {};
    var giua = { align: x.AlignmentType.CENTER, spacing: { after: 0, line: 260 } };
    var cot = items.map(function (it) {
      var dai = typeof it === 'string' ? it.replace(/[_^]\{|\}/g, '').length : Math.max(String(it.tu).length, String(it.mau).length);
      return Math.max(360, dai * 140 + 260);
    });
    var tong = cot.reduce(function (a, b) { return a + b; }, 0);
    var thut = opt.thut || 0;
    if (thut) { cot.unshift(thut); }
    var vienTu = { top: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN, bottom: VIEN };
    var h1 = [], h2 = [];
    if (thut) {
      h1.push(o(p('', giua), thut, { vien: false, rowSpan: 2 }));
    }
    items.forEach(function (it, i) {
      var w = cot[thut ? i + 1 : i];
      if (typeof it === 'string') {
        h1.push(o(p(it, Object.assign({ bold: opt.dam }, giua)), w, { vien: false, rowSpan: 2 }));
      } else {
        h1.push(o(p(it.tu, Object.assign({ bold: opt.dam }, giua)), w, { borders: vienTu, margins: { top: 0, bottom: 0, left: 40, right: 40 } }));
        h2.push(o(p(it.mau, Object.assign({ bold: opt.dam }, giua)), w, { vien: false, margins: { top: 0, bottom: 0, left: 40, right: 40 } }));
      }
    });
    if (!h2.length) h2.push(o(p('', giua), cot[cot.length - 1], { vien: false }));
    return bang([hangBang(h1), hangBang(h2)], cot, {
      align: opt.giua ? x.AlignmentType.CENTER : undefined,
      borders: { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN, insideHorizontal: KHONG_VIEN, insideVertical: KHONG_VIEN }
    });
  }

  // Dòng kiểm tra: "Pmax = 3199 (kN) < 4243 (kN) OK" – bảng không viền
  function dongKiemTra(ds) {
    var x = D();
    var cot = [1300, 500, 1300, 900, 500, 1300, 900, 900];
    var tong = cot.reduce(function (a, b) { return a + b; }, 0);
    cot.unshift(RONG - tong);
    var hang = ds.map(function (r) {
      var c = { spacing: { after: 0, line: 276 } };
      var giua = Object.assign({ align: x.AlignmentType.CENTER }, c);
      return hangBang([
        o(p('', c), cot[0], { vien: false }),
        o(p(r.ky, c), cot[1], { vien: false }),
        o(p('=', giua), cot[2], { vien: false }),
        o(p(r.trai, Object.assign({ bold: true }, giua)), cot[3], { vien: false }),
        o(p('(' + r.dv + ')', c), cot[4], { vien: false }),
        o(p(r.dau, giua), cot[5], { vien: false }),
        o(p(r.phai, giua), cot[6], { vien: false }),
        o(p('(' + r.dv + ')', c), cot[7], { vien: false }),
        o(p(r.ok ? 'OK' : 'FAIL', Object.assign({ bold: true, color: r.ok ? MAU.ok : MAU.fail }, giua)), cot[8], { vien: false })
      ]);
    });
    return bang(hang, cot, { borders: { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN, insideHorizontal: KHONG_VIEN, insideVertical: KHONG_VIEN } });
  }


  function gach(text) { return p('-\t' + text, { indent: { left: 720, hanging: 360 }, spacing: { after: 60, line: 312 }, align: D().AlignmentType.JUSTIFIED }); }
  function cham(text) { return p('•\t' + text, { indent: { left: 720, hanging: 360 }, spacing: { after: 60, line: 312 }, align: D().AlignmentType.JUSTIFIED }); }
  function okKl(ok) { return ok ? 'OK' : 'FAIL'; }

  function kieuChu() {
    var hd = function (id, ten, co, giua) {
      return {
        id: id, name: ten, basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: co, bold: true, color: '000000' },
        paragraph: { spacing: { before: 200, after: 120 }, alignment: giua ? 'center' : undefined }
      };
    };
    return {
      default: { document: { run: { font: FONT, size: CO }, paragraph: { spacing: { after: 80 } } } },
      paragraphStyles: [hd('Heading1', 'Heading 1', 32, true), hd('Heading2', 'Heading 2', 28), hd('Heading3', 'Heading 3', 27)]
    };
  }


  // Ghép tài liệu: trang bìa → tên → trang ký → mục lục → nội dung (như taoThuyetMinh của móng cẩu tháp)
  //   s.duAn = { ten, goiThau, trangThai, chuDauTu, tuVanGiamSat, nhaThau, donViThamTra }
  // Hai bảng liền nhau sẽ bị Word/LibreOffice gộp → chèn một đoạn trống rất mỏng giữa chúng
  function phangHoa(noiDung) {
    var x = D();
    var phang = [];
    (function don(ds) { ds.forEach(function (c) { if (Array.isArray(c)) don(c); else phang.push(c); }); })(noiDung);
    var dayDu = [];
    phang.forEach(function (c, i) {
      dayDu.push(c);
      if (c instanceof x.Table && phang[i + 1] instanceof x.Table) {
        dayDu.push(new x.Paragraph({ children: [], spacing: { before: 0, after: 0, line: 100, lineRule: 'exact' } }));
      }
    });
    return dayDu;
  }
  // o2.noiDung: mảng nội dung (một phần dọc) – HOẶC (nhiều phần) o2.cacPhan = [{ noiDung: [...], ngang: true|false }, ...]
  // (các phần nối tiếp nhau, phần đầu nằm sau trang bìa / tên / ký / mục lục). o2.moTa: dòng phụ đề in nghiêng dưới tên thuyết minh.
  function taoTaiLieu(s, o2) {
    var x = D();
    var dau = []
      .concat(trangBia(o2.tenTM))
      .concat([ngatTrang()])
      .concat(khoiTen(s, o2.tenTM, 4600, o2.moTa))
      .concat([ngatTrang()])
      .concat(khoiTen(s, o2.tenTM, 0, o2.moTa))
      .concat(trangKy(s))
      .concat([ngatTrang()])
      .concat(mucLuc());
    var cacPhan = o2.cacPhan || [{ noiDung: o2.noiDung, ngang: false }];
    var nhoTrang = function (ds) { return ds.concat([]); };
    var chanDau = function () {
      return new x.Footer({ children: dongDauTen() ? [new x.Paragraph({ spacing: { after: 0 },
        children: [new x.TextRun({ text: dongDauTen(), font: FONT, size: 16, color: '808080' })] })] : [p('', { spacing: { after: 0 } })] });
    };
    var sections = cacPhan.map(function (ph, i) {
      var ngang = !!ph.ngang;
      var rongTrang = ngang ? TRANG.cao : TRANG.rong, caoTrang = ngang ? TRANG.rong : TRANG.cao;
      var le = ngang ? { trai: 1021, phai: 1021 } : { trai: TRANG.trai, phai: TRANG.phai };
      var props = {
        page: {
          size: ngang ? { width: TRANG.rong, height: TRANG.cao, orientation: x.PageOrientation.LANDSCAPE } : { width: TRANG.rong, height: TRANG.cao },
          margin: { top: TRANG.tren, bottom: TRANG.duoi, left: le.trai, right: le.phai, header: TRANG.header, footer: TRANG.footer }
        }
      };
      if (i === 0) props.titlePage = true;
      return {
        properties: props,
        headers: i === 0 ? { default: dauTrang(s, o2.hangMuc, rongTrang - le.trai - le.phai), first: new x.Header({ children: [p('', { spacing: { after: 0 } })] }) }
          : { default: dauTrang(s, o2.hangMuc, rongTrang - le.trai - le.phai) },
        footers: i === 0 ? { default: chanTrang(), first: chanDau() } : { default: chanTrang() },
        children: phangHoa(i === 0 ? dau.concat(ph.noiDung) : nhoTrang(ph.noiDung))
      };
    });
    return new x.Document({
      creator: CAU_HINH.nguoiTao,
      title: o2.tieuDe,
      features: { updateFields: true },
      styles: kieuChu(),
      sections: sections
    });
  }

  function tenFileAn(ten) {
    return String(ten).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9._-]+/g, '_');
  }

  CC1.word = {
    datCauHinh: datCauHinh, D: D, f: f, g: g, chay: chay, p: p, ngatTrang: ngatTrang, khoangTrong: khoangTrong,
    KHONG_VIEN: KHONG_VIEN, VIEN: VIEN, vien: vien, o: o, bang: bang, hangBang: hangBang, bangThongSo: bangThongSo, bangSo: bangSo,
    bangDayDu: bangDayDu, chuThich: chuThich, oHinh: oHinh, gachDau: gachDau, chuong: chuong, tieuDe: tieuDe, tieuDeSo: tieuDeSo, phan: phan, muc: muc,
    tieuMuc: tieuMuc, doan: doan, congThuc: congThuc, dongKiemTra: dongKiemTra, gach: gach, cham: cham, okKl: okKl,
    taoTaiLieu: taoTaiLieu, tenFileAn: tenFileAn, MAU: MAU, TRANG: TRANG, RONG: RONG, FONT: FONT, CO: CO
  };
})(globalThis.CC1 = globalThis.CC1 || {});
