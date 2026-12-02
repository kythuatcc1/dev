// Xuất file Excel THEO FILE MẪU (.xlsm gốc của người dùng, nằm sẵn trong phần mềm): giữ nguyên mọi sheet, định dạng, biểu đồ, macro; tự điền
//   - sheet "Noi luc"  : nội lực cột lấy từ ETABS (Element Forces – Columns)         - sheet "Tiet dien": gán tiết diện (Frame Assignments – Sections)
//   - sheet "Kiem tra" : vật liệu (E, fy, γM, γc, m, n), bảng tiết diện B21:S39         - sheet "Thong so tinh toan": cao độ sàn, đào sâu, chiều dày đài, bê tông lót,
//                         cao độ mặt đất, tiết diện tính αε, địa chất + k, bộ μ, trục mô men
//   - sheet ẩn CFG, hàng mẫu 103 của bảng kiểm tra: công thức đã chỉnh theo các điểm thống nhất (loại tiết diện b / c, φ = 1 khi λ̄ < 0,6, β có căn,
//     φe ≤ φ, φb cho I cán (F.4), It = 1,29/3, xmax / ymax theo W, E…).
// Sau khi mở file trong Excel: bấm nút "Cập nhật bảng kiểm tra" MỘT LẦN – macro của file gốc tự dựng các khối chiều dài, bảng kiểm tra từng giai đoạn
// và sheet tổng hợp từ số liệu đã điền; các bảng tự tính.
// Làm việc trực tiếp trên XML trong gói .xlsm (JSZip) để giữ nguyên toàn bộ phần còn lại của file (VBA, hình, biểu đồ, định dạng có điều kiện).
(function (KP) {
  'use strict';
  KP.xuat = KP.xuat || {};

  var SHEET = { 'Kiem tra': 'sheet1', 'Thong so tinh toan': 'sheet2', 'CFG': 'sheet4', 'Tiet dien': 'sheet9', 'Noi luc': 'sheet10' };

  function xe(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function colNum(c) { var n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n; }
  function tachRef(ref) { var m = /^([A-Z]+)(\d+)$/.exec(ref); return { c: m[1], r: Number(m[2]), n: colNum(m[1]) }; }

  // ---- ô: { n: số } | { s: chuỗi } | { f: công thức } | { e: true } (ô trống, giữ định dạng) ----
  function noiDungO(ref, sAttr, v) {
    var a = '<c r="' + ref + '"' + (sAttr ? ' s="' + sAttr + '"' : '');
    if (v.e) return a + '/>';
    if (v.n !== undefined) return a + '><v>' + (isFinite(v.n) ? v.n : 0) + '</v></c>';
    if (v.f !== undefined) return a + '><f>' + xe(v.f) + '</f></c>';
    return a + ' t="inlineStr"><is><t xml:space="preserve">' + xe(v.s) + '</t></is></c>';
  }
  function datO(xml, ref, v) {
    var p = tachRef(ref);
    var reRow = new RegExp('<row r="' + p.r + '"([^>]*?)(/>|>([\\s\\S]*?)</row>)');
    var m = reRow.exec(xml);
    if (!m) {   // chưa có dòng: chèn đúng thứ tự
      var moi = '<row r="' + p.r + '">' + noiDungO(ref, '', v) + '</row>';
      var re2 = /<row r="(\d+)"/g, x2, vt = -1;
      while ((x2 = re2.exec(xml))) { if (Number(x2[1]) > p.r) { vt = x2.index; break; } }
      if (vt < 0) vt = xml.indexOf('</sheetData>');
      return xml.slice(0, vt) + moi + xml.slice(vt);
    }
    var attrs = m[1].replace(/ spans="[^"]*"/, '');
    var inner = m[3] || '';
    var reO = new RegExp('<c r="' + ref + '"([^>]*?)(/>|>[\\s\\S]*?</c>)');
    var mo = reO.exec(inner), cu = mo && /\ss="(\d+)"/.exec(mo[1]);
    var moiO = noiDungO(ref, cu ? cu[1] : '', v);
    if (mo) inner = inner.slice(0, mo.index) + moiO + inner.slice(mo.index + mo[0].length);
    else {
      var re3 = /<c r="([A-Z]+)\d+"/g, x3, vt2 = -1;
      while ((x3 = re3.exec(inner))) { if (colNum(x3[1]) > p.n) { vt2 = x3.index; break; } }
      if (vt2 < 0) vt2 = inner.length;
      inner = inner.slice(0, vt2) + moiO + inner.slice(vt2);
    }
    return xml.slice(0, m.index) + '<row r="' + p.r + '"' + attrs + '>' + inner + '</row>' + xml.slice(m.index + m[0].length);
  }
  function datNhieu(xml, ds) { ds.forEach(function (a) { xml = datO(xml, a[0], a[1]); }); return xml; }
  var N = function (n) { return { n: n }; }, S = function (s) { return { s: s }; }, F = function (f) { return { f: f }; }, E0 = { e: true };

  // thay toàn bộ các dòng từ dòng r0 trở đi trong sheetData bằng các dòng mới
  function thayTuDong(xml, r0, dongMoi) {
    var a = xml.indexOf('<row r="' + r0 + '"');
    var b = xml.indexOf('</sheetData>');
    if (a < 0) a = b;
    return xml.slice(0, a) + dongMoi.join('') + xml.slice(b);
  }
  function kieuCot(xml, r) {   // style id từng cột của dòng mẫu r
    var m = new RegExp('<row r="' + r + '"[^>]*>([\\s\\S]*?)</row>').exec(xml), kq = {};
    (m ? m[1] : '').replace(/<c r="([A-Z]+)\d+"([^>]*?)(\/>|>)/g, function (_, c, at) { var s = /\ss="(\d+)"/.exec(at); if (s) kq[c] = s[1]; return ''; });
    return kq;
  }
  function tuNhien(a, b) { return String(a).localeCompare(String(b), 'en', { numeric: true }); }

  // ---- công thức φ (CT 7, 8; Bảng D.1) cho độ mảnh quy ước lq, loại tiết diện cố định b | c ----
  function phiNative(lq, loai) {
    var p = loai === 'c' ? [0.04, 0.14, 5.8] : [0.04, 0.09, 4.4];
    var de = '(9.87*(1-' + p[0] + '+' + p[1] + '*' + lq + ')+' + lq + '^2)';
    var p0 = '0.5*(' + de + '-SQRT(MAX(0,' + de + '^2-39.48*' + lq + '^2)))/' + lq + '^2';
    var dk = loai === 'c' ? lq + '=0' : 'OR(' + lq + '=0,' + lq + '<0.6)';
    return 'IF(' + dk + ',1,MIN(1,MAX(0,IF(' + lq + '>=' + p[2] + ',MIN(' + p0 + ',7.6/' + lq + '^2),' + p0 + '))))';
  }

  // công thức hàng mẫu 103 (sheet CFG) đã chỉnh – r = 103
  function congThucMau(r) {
    var R = String(r);
    var G = function (c) { return 'VLOOKUP(F' + R + ',$B$21:$R$41,' + c + ',0)'; };
    var Gp = function (c) { return 'VLOOKUP(F' + R + ',$B$21:$P$41,' + c + ',0)'; };
    var CT = 'IFERROR(VLOOKUP(F' + R + ',CFG!$BK$1:$BL$60,2,0),"han")';
    var H = G(4), B = G(5), TW = G(6), TF = G(7), JX = G(12), JY = G(13);
    var Itx = '(1.29/3)*((' + H + '-2*' + TF + ')*' + TW + '^3+' + B + '*' + TF + '^3*2)*10^-4';
    var lef = 'MIN(N' + R + ':O' + R + ')*1000';
    var hphi = 'IF(' + CT + '="can",' + H + ',' + H + '-' + TF + ')';
    var al = 'IF(R' + R + '<1,0.7,0.65+0.05*R' + R + ')', be = 'IF(Q' + R + '<=$V$11,1,SQRT($V$12/U' + R + '))';
    var c1 = 'MAX(0.3,IF(R' + R + '<=5,' + be + '/(1+' + al + '*R' + R + '),IF(R' + R + '<10,' + be + '/(1+' + al + '*5)*(2-0.2*R' + R + ')+1/(1+10*U' + R + '/Y' + R + ')*(0.2*R' + R + '-1),1/(1+R' + R + '*U' + R + '/Y' + R + '))))';
    return {
      J: '10*' + Gp(13) + '/' + Gp(15),
      K: '10*' + Gp(12) + '/' + Gp(14),
      T: phiNative('AA' + R, 'b'),
      U: phiNative('AB' + R, 'c'),
      V: 'IF(' + CT + '="can",1.54*(' + Itx + ')/' + JY + '*(' + lef + '/' + H + ')^2,' +
        '8*((' + lef + '*' + TF + ')/((' + H + '-' + TF + ')*' + B + '))^2*(1+(0.5*(' + H + '-' + TF + ')*' + TW + '^3)/(' + B + '*' + TF + '^3)))',
      X: 'W' + R + '*' + JY + '/' + JX + '*(' + hphi + '/(' + lef + '))^2*$F$11/$F$14',
      Z: 'IF(Q' + R + '<=$V$11,' + c1 + ',MIN(' + c1 + ',AW' + R + '))',
      AH: 'MIN(Noi_suy(AA' + R + ',AF' + R + ",'Hệ số phi'!$A$4:$AC$26)/1000,T" + R + ')',
      AI: 'MIN(Noi_suy(AB' + R + ',AG' + R + ",'Hệ số phi'!$A$4:$AC$26)/1000,U" + R + ')',
      AV: '(1.29/3)*((' + H + '-2*' + TF + ')*' + TW + '^3+' + B + '*' + TF + '^3*2)*10^-4'
    };
  }

  // hàng của bảng tiết diện (Kiem tra, hàng 21–39): công thức chữ I/H như file gốc; "tay": A, Jx, Jy, Wx, Wy là số nhập
  function hangTietDien(r, t, s) {
    var f = function (x) { return 'IF(E' + r + '="","",' + x + ')'; };
    var o = [['B' + r, S(t)], ['E' + r, N(s.H)], ['F' + r, N(s.B)], ['G' + r, N(s.tw)], ['H' + r, N(s.tf)],
      ['I' + r, F(f('F' + r + '*H' + r + '/100'))], ['J' + r, F(f('(E' + r + '-2*H' + r + ')*G' + r + '/100'))]];
    var tay = s.kieu !== 'H';
    o.push(['K' + r, tay ? N(s.A) : F(f('I' + r + '*2+J' + r))], ['L' + r, F(f('I' + r + '/J' + r))]);
    o.push(['M' + r, tay ? N(s.Jx) : F(f('((E' + r + '-2*H' + r + ')^3*G' + r + '/12+2*(F' + r + '*H' + r + '^3/12+F' + r + '*H' + r + '*(E' + r + '-H' + r + ')^2/4))/10000'))]);
    o.push(['N' + r, tay ? N(s.Jy) : F(f('(F' + r + '^3/12*H' + r + '*2+(E' + r + '-2*H' + r + ')*G' + r + '^3/12)/10000'))]);
    o.push(['O' + r, tay ? N(s.Wx) : F(f('M' + r + '/E' + r + '*2*10'))], ['P' + r, tay ? N(s.Wy) : F(f('N' + r + '/F' + r + '*2*10'))]);
    o.push(['Q' + r, F(f('SQRT(M' + r + '/K' + r + ')'))], ['R' + r, F(f('SQRT(N' + r + '/K' + r + ')'))], ['S' + r, F('K' + r + '*10^-4*7850*1')]);
    return o;
  }
  // hàng chưa dùng: xoá số nhập và trả các ô đặc trưng về công thức chuẩn (hiện trống khi H trống)
  function hangTrong(r) {
    var o = hangTietDien(r, '', { H: 0, B: 0, tw: 0, tf: 0, kieu: 'H' });
    o[0] = ['B' + r, E0];
    for (var i = 1; i <= 4; i++) o[i] = [o[i][0], E0];
    return o;
  }


  // ================= Dựng sẵn các khối theo giai đoạn đào (thay cho macro "Cập nhật bảng kiểm tra") =================
  function giaiXe(t) { return String(t).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); }
  function chuoiChung(ssXml) { return (ssXml.match(/<si>[\s\S]*?<\/si>/g) || []).map(function (x) { return giaiXe((x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').match(/<t[^>]*>[\s\S]*?<\/t>/g) || []).map(function (t) { return t.replace(/<[^>]+>/g, ''); }).join('')); }); }
  function docChuoiO(xml, ref, ds) {
    var m = new RegExp('<c r="' + ref + '"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)').exec(xml);
    if (!m || !m[2]) return null;
    var tt = /t="(\w+)"/.exec(m[1]), v = /<v>([\s\S]*?)<\/v>/.exec(m[2]);
    if (tt && tt[1] === 's' && v) return ds[Number(v[1])];
    var is = /<t[^>]*>([\s\S]*?)<\/t>/.exec(m[2]);
    return is ? giaiXe(is[1]) : (v ? giaiXe(v[1]) : null);
  }
  function docCongThucHang(xml, r) {   // công thức từng cột của một hàng (sheet CFG hàng mẫu 103)
    var m = new RegExp('<row r="' + r + '"[^>]*>([\\s\\S]*?)</row>').exec(xml), kq = {};
    (m ? m[1] : '').replace(/<c r="([A-Z]+)\d+"(?:[^>]*?\/>|[^>]*?>([\s\S]*?)<\/c>)/g, function (_, c, nd) { var f = /<f[^>]*>([\s\S]*?)<\/f>/.exec(nd || ''); if (f) kq[c] = giaiXe(f[1]); return ''; });
    return kq;
  }
  function theoHang(f, r) { return f.replace(/(\$?[A-Z]{1,3})103(?![0-9])/g, '$1' + r); }
  function tenCot(n) { var s2 = ''; while (n > 0) { var m = (n - 1) % 26; s2 = String.fromCharCode(65 + m) + s2; n = Math.floor((n - 1) / 26); } return s2; }
  function so2(d) { return String(Math.round(d * 100) / 100).replace('.', ','); }   // Format(d, "0.##") với dấu phẩy
  function anDong(xml, r) {
    return xml.replace(new RegExp('<row r="' + r + '"([^>]*?)(/?)>'), function (m, a, tu) { return /hidden=/.test(a) ? m : '<row r="' + r + '"' + a + ' hidden="1"' + tu + '>'; });
  }
  function hienDong(xml, r) { return xml.replace(new RegExp('(<row r="' + r + '"[^>]*?) hidden="1"'), '$1'); }
  function xoaDongBoCuoi(xml, a, b) {   // gỡ các dòng a..b (một lượt duyệt)
    return xml.replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, function (m, r) { r = Number(r); return r >= a && r <= b ? '' : m; });
  }
  function hangMoi(r, ds, kieu, thuoc) {   // dòng XML: ds = [[cột, giá trị]]; kieu = {cột: style}; thuoc = thuộc tính dòng
    return '<row r="' + r + '"' + (thuoc || '') + '>' + ds.map(function (a) { return noiDungO(a[0] + r, kieu[a[0]] || '', a[1]); }).join('') + '</row>';
  }
  function chiSo(tc, ten) { return tc.indexOf(ten); }


  // ================= Chèn dòng vào sheet "Thong so tinh toan" (thêm giai đoạn / lớp đất / tầng) và cập nhật mọi tham chiếu =================
  var TEN_TS = "'Thong so tinh toan'!";
  // dịch các tham chiếu ô có dòng >= at lên n dòng trong một công thức. coHauToTs: công thức nằm trong chính sheet TS (ô không ghi tên sheet là của TS)
  function dichCongThuc(f, at, n, trongTs) {
    var parts = f.split('"');
    for (var i = 0; i < parts.length; i += 2) {   // phần ngoài dấu nháy kép
      parts[i] = parts[i].replace(/((?:'[^']+'|[A-Za-z_][A-Za-z0-9_.]*)!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?::(\$?)([A-Z]{1,3})(\$?)(\d+))?(?![A-Za-z0-9_(])/g,
        function (m, pre, d1, c1, d2, r1, d3, c2, d4, r2, off, str) {
          var tr = str.charAt(off - 1);
          if (/[A-Za-z0-9_.]/.test(tr) && !pre) return m;
          if (pre ? pre !== TEN_TS : !trongTs) return m;
          var a = Number(r1) >= at ? Number(r1) + n : Number(r1);
          var out = (pre || '') + d1 + c1 + d2 + a;
          if (r2 !== undefined) out += ':' + d3 + c2 + d4 + (Number(r2) >= at ? Number(r2) + n : Number(r2));
          return out;
        });
    }
    return parts.join('"');
  }
  function dichDoanRef(ref, at, n) {   // "A1:B2 C3" → dịch dòng
    return ref.replace(/([A-Z]{1,3})(\d+)/g, function (m, c, r) { return c + (Number(r) >= at ? Number(r) + n : Number(r)); });
  }
  // áp dụng chèn cho một sheet XML (isTs: chính sheet Thong so tinh toan: thêm dòng vật lý; ngược lại chỉ sửa công thức tham chiếu sang nó)
  function chenDongXml(xml, at, n, isTs) {
    if (n <= 0) return xml;
    xml = xml.replace(/<f(?![^>]*\/>)([^>]*)>([\s\S]*?)<\/f>/g, function (m, at2, ct) {
      var a2 = at2.replace(/ ref="([^"]*)"/, function (_, rf) { return isTs ? ' ref="' + dichDoanRef(rf, at, n) + '"' : ' ref="' + rf + '"'; });
      return '<f' + a2 + '>' + xe(dichCongThuc(giaiXe(ct), at, n, isTs)) + '</f>';
    });
    if (!isTs) return xml;
    // dòng + ô
    var mau = null;
    xml = xml.replace(/<row r="(\d+)"([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g, function (m, r, at3, tail, inner) {
      var rr = Number(r);
      if (rr === at - 1) mau = { at3: at3, inner: inner || '' };
      if (rr < at) return m;
      var moi = m.replace(/<row r="\d+"/, '<row r="' + (rr + n) + '"').replace(/<c r="([A-Z]+)\d+"/g, function (_, c) { return '<c r="' + c + (rr + n) + '"'; });
      return moi;
    });
    // chèn n dòng trống (định dạng như dòng at-1)
    var trong = '';
    for (var i = 0; i < n; i++) {
      var rr2 = at + i, cells = (mau && mau.inner || '').replace(/<c r="([A-Z]+)\d+"([^>]*?)(\/>|>[\s\S]*?<\/c>)/g, function (_, c, a3) { var st = /\ss="(\d+)"/.exec(a3); return '<c r="' + c + rr2 + '"' + (st ? ' s="' + st[1] + '"' : '') + '/>'; });
      trong += '<row r="' + rr2 + '"' + ((mau && mau.at3) || '').replace(/ hidden="1"/, '') + '>' + cells + '</row>';
    }
    var re = new RegExp('<row r="' + (at + n) + '"');
    var vt = xml.search(re); if (vt < 0) vt = xml.indexOf('</sheetData>');
    xml = xml.slice(0, vt) + trong + xml.slice(vt);
    xml = xml.replace(/<mergeCell ref="([^"]+)"\/>/g, function (_, rf) { return '<mergeCell ref="' + dichDoanRef(rf, at, n) + '"/>'; });
    xml = xml.replace(/(<dataValidation [^>]*sqref=")([^"]*)(")/g, function (_, a, rf, b) { return a + dichDoanRef(rf, at, n) + b; });
    xml = xml.replace(/(<conditionalFormatting sqref=")([^"]*)(")/g, function (_, a, rf, b) { return a + dichDoanRef(rf, at, n) + b; });
    xml = xml.replace(/(<dimension ref=")([^"]*)(")/, function (_, a, rf, b) { return a + dichDoanRef(rf, at, n) + b; });
    return xml;
  }

  async function xuat(s, k, mauBuf, JSZip, tuyChon) {
    tuyChon = tuyChon || {};
    JSZip = JSZip || globalThis.JSZip;
    if (!JSZip) throw new Error('Chưa nạp thư viện JSZip.');
    if (!k || !k.r || !k.nhap) throw new Error('Chưa có kết quả tính toán để xuất.');
    var n = k.nhap, r0 = k.r, hh = s.hinhHoc, vl = s.vatLieu;
    var tang = hh.tang.filter(function (t) { return t.cote !== '' && t.cote != null && t.hDam !== '' && t.hDam != null; });
    var tenTD = Object.keys(n.tietDien);
    if (tenTD.length > 19) throw new Error('Bảng tiết diện của file mẫu chứa tối đa 19 tiết diện.');

    var zip = await JSZip.loadAsync(mauBuf);
    var xml = {};
    for (var tenS in SHEET) xml[tenS] = await zip.file('xl/worksheets/' + SHEET[tenS] + '.xml').async('string');

    // ---- Noi luc: nội lực ETABS, nhóm theo Story (đúng thứ tự cốt sàn), mỗi Story liền một khối ----
    var thuTuStory = {}; tang.forEach(function (t, i) { if (thuTuStory[t.story || t.ten] == null) thuTuStory[t.story || t.ten] = i; });
    var dsNL = n.noiLuc.filter(function (x) { return thuTuStory[x.story] != null; }).sort(function (a, b) {
      return thuTuStory[a.story] - thuTuStory[b.story] || tuNhien(a.label, b.label) || tuNhien(a.combo, b.combo) || a.station - b.station;
    });
    var kn = kieuCot(xml['Noi luc'], 4);
    var dongNL = dsNL.map(function (x, i) {
      var r = 4 + i, c = function (col, v) { return noiDungO(col + r, kn[col], v); };
      return '<row r="' + r + '">' + c('A', S(x.story)) + c('B', S(x.label)) + c('C', S(String(x.ten))) + c('D', S(x.combo)) + c('E', N(x.station)) +
        c('F', N(x.P)) + c('G', N(x.V2)) + c('H', N(x.V3)) + c('I', N(x.T)) + c('J', N(x.M2)) + c('K', N(x.M3)) + '</row>';
    });
    xml['Noi luc'] = thayTuDong(xml['Noi luc'], 4, dongNL);
    xml['Noi luc'] = xml['Noi luc'].replace(/(<dimension ref=")[^"]*(")/, '$1A1:O' + (3 + dsNL.length) + '$2');

    // ---- Tiet dien: gán tiết diện cho từng cột ----
    var kt = kieuCot(xml['Tiet dien'], 4);
    var dsCot = n.cot.filter(function (c) { return thuTuStory[c.story] != null; }).sort(function (a, b) { return thuTuStory[a.story] - thuTuStory[b.story] || tuNhien(a.label, b.label); });
    var dongTD = dsCot.map(function (x, i) {
      var r = 4 + i, c = function (col, v) { return noiDungO(col + r, kt[col], v); };
      return '<row r="' + r + '">' + c('A', S(x.story)) + c('B', S(x.label)) + c('C', S(String(x.ten))) + c('D', S('Steel I/Wide Flange')) + c('E', S('N.A.')) +
        c('F', S(x.tietDien)) + c('I', N(3)) + '</row>';
    });
    xml['Tiet dien'] = thayTuDong(xml['Tiet dien'], 4, dongTD);
    xml['Tiet dien'] = xml['Tiet dien'].replace(/(<dimension ref=")[^"]*(")/, '$1A1:I' + (3 + dsCot.length) + '$2');

    // ---- Kiem tra: vật liệu + bảng tiết diện + V12 (φc loại c) ----
    var dem = {}; n.ganTietDien.forEach(function (g) { dem[g.tietDien] = (dem[g.tietDien] || 0) + 1; });
    var chinh = tenTD.slice().sort(function (a, b) { return (dem[b] || 0) - (dem[a] || 0); })[0];
    var vlc = r0.vatLieuTheoTD[chinh] || {};
    var ds = [['F11', N(vl.E)], ['F12', N(vlc.fy)], ['F13', N(vlc.gammaM)], ['N11', N(vl.gammaC)], ['N12', N(vl.mLechTam)], ['N13', N(vl.n)],
      ['V12', F(phiNative('(V11*SQRT(F14/F11))', 'c'))]];
    for (var i = 0; i < 19; i++) {
      var rr = 21 + i;
      if (i < tenTD.length) ds = ds.concat(hangTietDien(rr, tenTD[i], n.tietDien[tenTD[i]])); else ds = ds.concat(hangTrong(rr));
    }
    xml['Kiem tra'] = datNhieu(xml['Kiem tra'], ds);

    // ---- Thong so tinh toan: số giai đoạn tuỳ ý – chèn thêm dòng cho các khối khi cần ----
    var nLv = tang.length, nStage = nLv - 1;
    var dai = (hh.dayDai || []).filter(function (v) { return typeof v === 'number' && v >= 0; });
    if (dai.length > 4) throw new Error('File mẫu chỉ khai tối đa 4 chiều dày đài (ô AJ4:AJ7); dự án có ' + dai.length + '.');
    var nDaiK = Math.max(1, dai.length), nD = (nStage - 1) + nDaiK, nF = nD, nG = nStage, nLop = k.lop.length;
    if (nStage > 9) throw new Error('File mẫu chứa tối đa 9 giai đoạn (bảng tổng hợp Story); dự án có ' + nStage + '.');
    if (nD > 26) throw new Error('Quá nhiều trường hợp đáy đào (' + nD + ' > 26 cột).');
    var CAP0 = { Lv: 6, C: 15, D: 6, F: 6, G: 4 };
    var cacChen = [   // (at = dòng gốc chèn trước, n)
      { at: 85, n: Math.max(0, nG - CAP0.G) }, { at: 78, n: Math.max(0, nF - CAP0.F) }, { at: 58, n: Math.max(0, nD - CAP0.D) },
      { at: 48, n: Math.max(0, nLop - CAP0.C) }, { at: 14, n: Math.max(0, nLv - CAP0.Lv) }
    ].filter(function (c) { return c.n > 0; });
    cacChen.forEach(function (c) {
      xml['Thong so tinh toan'] = chenDongXml(xml['Thong so tinh toan'], c.at, c.n, true);
      ['Kiem tra', 'CFG'].forEach(function (t) { xml[t] = chenDongXml(xml[t], c.at, c.n, false); });
    });
    var R = function (r) { var t = r; cacChen.forEach(function (c) { if (c.at <= r) t += c.n; }); return t; };
    var rowLv = function (i) { return i < CAP0.Lv ? 8 + i : R(14) - Math.max(0, nLv - CAP0.Lv) + (i - CAP0.Lv); };
    var tsd = [['B' + R(14), N(s.diaChat.cotMatDat)], ['B' + R(17), S(chinh)], ['B' + R(68), S(hh.muBo || 'Bảng 31')],
      ['B' + R(100), S(r0.lechTam === 'M3' ? 'M3' : r0.lechTam === 'ca-hai' ? 'Cả hai' : 'M2')], ['AJ8', N(hh.betongLot)]];
    for (var j = 0; j < Math.max(CAP0.Lv, nLv); j++) {
      var r = rowLv(j), t = tang[j];
      if (t) { tsd.push(['A' + r, S(t.ten)], ['B' + r, N(t.cote)], ['C' + r, N(t.hDam)]); tsd.push(['E' + r, j > 0 && j < tang.length - 1 ? N(Number(t.daoThem) || 0) : E0]); }
      else tsd.push(['B' + r, E0], ['C' + r, E0], ['E' + r, E0]);
    }
    for (var d2 = 0; d2 < 4; d2++) tsd.push(['AJ' + (4 + d2), d2 < dai.length ? N(dai[d2]) : E0]);
    var rC0g = R(33);
    for (var l = 0; l < Math.max(CAP0.C, nLop); l++) {
      var rl = rC0g + l, y = k.lop[l];
      if (y) tsd.push(['B' + rl, S(y.ten)], ['C' + rl, S(y.loai)], ['D' + rl, N(y.dinh)], ['E' + rl, N(y.day)], ['F' + rl, N(y.IL)], ['G' + rl, N(y.e)], ['H' + rl, N(y.k)]);
      else tsd.push(['B' + rl, E0], ['C' + rl, E0], ['D' + rl, E0], ['E' + rl, E0], ['F' + rl, E0], ['G' + rl, E0], ['H' + rl, E0]);
    }
    xml['Thong so tinh toan'] = datNhieu(xml['Thong so tinh toan'], tsd);

    // ---- CFG: hàng mẫu 103 đã chỉnh + bảng "kiểu chế tạo" từng tiết diện (can / han) cho φb ----
    var cf = congThucMau(103), dc = [];
    Object.keys(cf).forEach(function (c) { dc.push([c + '103', F(cf[c])]); });
    tenTD.forEach(function (t, i) { var sx = n.tietDien[t]; dc.push(['BK' + (1 + i), S(t)], ['BL' + (1 + i), S(sx.cheTao || (sx.kieu === 'H' ? 'can' : 'han'))]); });
    xml['CFG'] = datNhieu(xml['CFG'], dc);

    // ===== Dựng sẵn mọi khối theo giai đoạn đào (như macro): khối C (li), D (αε), F (chiều dài đoạn), G (tổng hợp), bảng kiểm tra từng giai đoạn, sheet tổng hợp =====
    var ssXml = await zip.file('xl/sharedStrings.xml').async('string'), dsChuoi = chuoiChung(ssXml);
    var Txt = function (key) { for (var rr = 1; rr <= 100; rr++) { if (docChuoiO(xml['CFG'], 'A' + rr, dsChuoi) === key) return String(docChuoiO(xml['CFG'], 'B' + rr, dsChuoi) || '').replace(/\\n/g, '\n'); } return key; };
    var Rep = function (t, kk, v) { return t.split('{' + kk + '}').join(v); };
    var CAP = { D: Math.max(CAP0.D, nD), F: Math.max(CAP0.F, nF), G: Math.max(CAP0.G, nG) };   // số dòng vật lý hiện có của các khối
    var rC0 = R(33), rC1 = R(47), rD = R(52), rF = R(72), rg = R(81);
    var tenTangLv = function (i) { return tang[i - 1].ten; };
    var kC = kieuCot(xml['Thong so tinh toan'], 33);
    var ts2 = xml['Thong so tinh toan'];
    // --- C: cột li theo từng trường hợp đáy đào ---
    var mCells = (ts2.match(/<mergeCell ref="[^"]+"\/>/g) || []).map(function (x) { return /ref="([^"]+)"/.exec(x)[1]; });
    var goiTrai = function (ref) { var p = tachRef(ref); for (var i3 = 0; i3 < mCells.length; i3++) { var q2 = mCells[i3].split(':'); if (q2.length < 2) continue; var a2 = tachRef(q2[0]), b2 = tachRef(q2[1]); if (p.n >= a2.n && p.n <= b2.n && p.r >= a2.r && p.r <= b2.r) return q2[0]; } return ref; };
    var dsC = [], nameD = [], coteD = [];
    for (var j = 1; j <= nD; j++) {
      var nm, ct;
      if (j <= nStage - 1) { nm = Rep(Txt('TPL_STAGE'), 'n', String(j)); ct = tang[j].cote - (Number(tang[j].daoThem) || 0); }
      else { var kd = j - (nStage - 1); nm = Rep(Rep(Txt('TPL_STAGEDAI'), 'n', String(nStage)), 'd', so2(dai[kd - 1] || 0)); ct = tang[nLv - 1].cote - ((dai[kd - 1] || 0) + hh.betongLot); }
      nameD.push(nm); coteD.push(ct);
    }
    for (var jc = 0; jc < 26; jc++) {
      var colL = tenCot(9 + jc);
      var tl = goiTrai(colL + (rC0 - 1));
      if (jc < nD) { dsC.push([tl, S(Rep(Txt('TPL_LI'), 'st', nameD[jc]))]); }
      else dsC.push([tl, E0]);
      for (var ic = rC0; ic <= rC1; ic++) {
        if (jc < nD) dsC.push([colL + ic, F('IF(OR($D' + ic + '="",$E' + ic + '=""),0,MAX(0,MIN($D' + ic + ',$B$' + (rD + jc) + ')-MAX($E' + ic + ',$B$' + (rD + jc) + '-$H$' + (rD + jc) + ')))')]);
        else dsC.push([colL + ic, E0]);
      }
    }
    ts2 = datNhieu(ts2, dsC);
    // --- D: cao độ đáy đào, αε, lε ---
    for (var jd = 0; jd < CAP.D; jd++) {
      var r = rD + jd, o = [];
      if (jd < nD) {
        var licol = '$' + tenCot(9 + jd) + '$' + rC0 + ':$' + tenCot(9 + jd) + '$' + rC1;
        o = [['A' + r, S(nameD[jd])], ['B' + r, N(coteD[jd])],
          ['C' + r, F('IFERROR(LOOKUP(2,1/(ISNUMBER($D$' + rC0 + ':$D$' + rC1 + ')*($D$' + rC0 + ':$D$' + rC1 + '>=$B' + r + ')*($E$' + rC0 + ':$E$' + rC1 + '<$B' + r + ')),$H$' + rC0 + ':$H$' + rC1 + '),0)')],
          ['D' + r, F('(($C' + r + '*KP_BPX)/(KP_E*KP_IX))^(1/5)')], ['E' + r, F('(($C' + r + '*KP_BPY)/(KP_E*KP_IY))^(1/5)')],
          ['F' + r, F('2/D' + r)], ['G' + r, F('2/E' + r)], ['H' + r, F('MAX(F' + r + ',G' + r + ')')],
          ['I' + r, F('IF(SUM(' + licol + ')=0,$C' + r + ',SUMPRODUCT($H$' + rC0 + ':$H$' + rC1 + ',' + licol + ')/SUM(' + licol + '))')], ['J' + r, E0],
          ['K' + r, F('IF($J' + r + '="",$I' + r + ',$J' + r + ')')], ['L' + r, F('(($K' + r + '*KP_BPX)/(KP_E*KP_IX))^(1/5)')], ['M' + r, F('(($K' + r + '*KP_BPY)/(KP_E*KP_IY))^(1/5)')],
          ['N' + r, F('2/L' + r)], ['O' + r, F('2/M' + r)]];
      } else o = 'ABCDEFGHIJKLMNO'.split('').map(function (c) { return [c + r, E0]; });
      ts2 = datNhieu(ts2, o);
    }
    // --- F: chiều dài từng đoạn (đoạn hở; giai đoạn cuối lặp theo chiều dày đài) ---
    var seg = [], iF = 0;
    for (var st = 1; st <= nStage; st++) {
      if (st < nStage) seg.push({ st: st, kind: 1, dRow: st, d: 0 });
      else for (var kk2 = 1; kk2 <= nDaiK; kk2++) seg.push({ st: st, kind: (hh.giaiDoanCuoi === 'trong-dat' ? 1 : 2), dRow: (nStage - 1) + kk2, d: dai[kk2 - 1] || 0 });
    }
    var daiMacDinhX = (hh.daiMacDinh === '' || hh.daiMacDinh == null) ? null : Number(hh.daiMacDinh);
    var daiCayX = {}; (hh.daiCay || []).forEach(function (x) { if (x.dai !== '' && x.dai != null) daiCayX[x.label] = Number(x.dai); });
    var segCuoi = []; seg.forEach(function (sg3, i9) { if (sg3.st === nStage) segCuoi.push({ i: i9, d: sg3.d }); });
    var segMin = segCuoi.reduce(function (a, b) { return !a || b.d < a.d ? b : a; }, null);
    var chonSeg = function (label) {   // dòng khối F ứng với đài được chọn cho cây này (mặc định: đài nhỏ nhất)
      var v = daiCayX[label] !== undefined ? daiCayX[label] : daiMacDinhX, kq3 = null;
      if (v !== null) segCuoi.forEach(function (x) { if (kq3 === null && Math.abs(x.d - v) < 1e-9) kq3 = x; });
      return kq3 || segMin;
    };
    for (var jf = 0; jf < CAP.F; jf++) {
      var rf = rF + jf, of = [];
      if (jf < seg.length) {
        var sg = seg[jf], up = tenTangLv(sg.st), lo = tenTangLv(sg.st + 1);
        var tx = sg.kind === 1 && sg.st === nStage ? Rep(Rep(Rep(Txt('TPL_SEGOPENDAI'), 'lo', lo), 'up', up), 'd', so2(sg.d)) : sg.st === nStage && sg.kind === 2 ? Rep(Rep(Rep(Txt('TPL_SEGOPENDAI'), 'lo', lo), 'up', up), 'd', so2(sg.d)) : Rep(Rep(Txt('TPL_SEGOPEN'), 'lo', lo), 'up', up);
        var dr = rD + sg.dRow - 1;
        of = [['A' + rf, S(tx)], ['B' + rf, S(Rep(Txt('TPL_TAG'), 'n', String(sg.st)))], ['C' + rf, F('$B$' + rowLv(sg.st - 1))], ['D' + rf, F('$B$' + dr)], ['E' + rf, F('$C$' + rowLv(sg.st - 1))],
          ['F' + rf, F('C' + rf + '-D' + rf + '-E' + rf)],
          ['G' + rf, sg.kind === 2 ? N(0) : F('$N$' + dr)], ['H' + rf, sg.kind === 2 ? N(0) : F('$O$' + dr)],
          ['I' + rf, F('F' + rf + '+G' + rf)], ['J' + rf, F('F' + rf + '+H' + rf)], ['K' + rf, S(Txt('COND_OPEN'))],
          ['L' + rf, F('VLOOKUP($K' + rf + ',MU_TBL,IF(MU_SW="' + Txt('TXT_BANG31') + '",2,3),0)')], ['M' + rf, F('L' + rf + '*I' + rf)], ['N' + rf, F('L' + rf + '*J' + rf)], ['O' + rf, E0]];
      } else of = 'ABCDEFGHIJKLMNO'.split('').map(function (c) { return [c + rf, E0]; });
      ts2 = datNhieu(ts2, of);
    }
    // --- G: tổng hợp theo Story ---
    var stName = tang.slice(0, nStage).map(function (t) { return t.story || t.ten; });
    var colLtt = 3, colL0 = 3 + 2 * nStage + 1;
    var dsG = [['A' + (rg - 1), S('Story')], ['B' + (rg - 1), S('Ltt-X (m)')], ['C' + (rg - 1), S('Ltt-Y (m)')]];
    for (var s3 = 1; s3 <= nStage; s3++) {
      var tg = Rep(Txt('TPL_TAG'), 'n', String(s3));
      dsG.push([tenCot(1 + colLtt + 2 * (s3 - 1)) + (rg - 1), S(tg + ' Ltt-X')], [tenCot(1 + colLtt + 2 * (s3 - 1) + 1) + (rg - 1), S(tg + ' Ltt-Y')],
        [tenCot(1 + colL0 + 2 * (s3 - 1)) + (rg - 1), S(tg + ' L0-X')], [tenCot(1 + colL0 + 2 * (s3 - 1) + 1) + (rg - 1), S(tg + ' L0-Y')]);
    }
    dsG.push([tenCot(1 + colLtt + 2 * nStage) + (rg - 1), S(Txt('LBL_GD'))]);
    for (var jg = 0; jg < CAP.G; jg++) {
      var rgg = rg + jg;
      for (var cg = 1; cg <= 41; cg++) dsG.push([tenCot(cg) + rgg, E0]);
      if (jg >= nG) continue;
      dsG.push(['A' + rgg, S(stName[jg])]);
      var altX = [], altY = [];
      for (var s4 = 1; s4 <= nStage; s4++) {
        var cx = tenCot(1 + colLtt + 2 * (s4 - 1)), cy = tenCot(1 + colLtt + 2 * (s4 - 1) + 1), cl0x = tenCot(1 + colL0 + 2 * (s4 - 1)), cl0y = tenCot(1 + colL0 + 2 * (s4 - 1) + 1);
        altX.push(cx + rgg); altY.push(cy + rgg);
        var lx = [], ly = [], l0x = [], l0y = [];
        seg.forEach(function (sg2, i5) { if (sg2.st === s4 && (jg + 1) === s4 && (s4 !== nStage || !segMin || segCuoi.length < 2 || i5 === chonSeg('').i)) { lx.push('$M$' + (rF + i5)); ly.push('$N$' + (rF + i5)); l0x.push('$I$' + (rF + i5)); l0y.push('$J$' + (rF + i5)); } });
        if (!lx.length) dsG.push([cx + rgg, N(0)], [cy + rgg, N(0)], [cl0x + rgg, N(0)], [cl0y + rgg, N(0)]);
        else dsG.push([cx + rgg, F('MAX(' + lx.join(',') + ')')], [cy + rgg, F('MAX(' + ly.join(',') + ')')], [cl0x + rgg, F('MAX(' + l0x.join(',') + ')')], [cl0y + rgg, F('MAX(' + l0y.join(',') + ')')]);
      }
      dsG.push(['B' + rgg, F('MAX(' + altX.join(',') + ')')], ['C' + rgg, F('MAX(' + altY.join(',') + ')')]);
    }
    ts2 = datNhieu(ts2, dsG);
    // bỏ bớt dòng trống: các dòng khối D / F / G không dùng, tầng và lớp đất không dùng, đài không dùng
    for (var h1 = nD; h1 < CAP.D; h1++) ts2 = anDong(ts2, rD + h1);
    for (var h2 = seg.length; h2 < CAP.F; h2++) ts2 = anDong(ts2, rF + h2);
    for (var h3 = nG; h3 < CAP.G; h3++) ts2 = anDong(ts2, rg + h3);
    if (nLv < CAP0.Lv) for (var h4 = 8 + nLv; h4 <= 13; h4++) if (h4 > 12) ts2 = anDong(ts2, h4);
    for (var h5 = rC0 + nLop; h5 <= rC1; h5++) ts2 = anDong(ts2, h5);
    xml['Thong so tinh toan'] = ts2;


    // ===== Bảng kiểm tra từng giai đoạn trong sheet "Kiem tra" (các hàng từ START+3): mỗi giai đoạn một khối, đúng như macro RebuildDetail =====
    var kT = kieuCot(xml['Kiem tra'], 53), kDt = kieuCot(xml['Kiem tra'], 54);
    var cf103 = docCongThucHang(xml['CFG'], 103);
    cf103.AB = cf103.AB || 'Q103*(SQRT($F$14/$F$11))'; cf103.AG = cf103.AG || 'AE103*S103';   // công thức dùng chung (shared) trong file gốc
    var nlKey = {}; r0.dong.forEach(function (d) { nlKey[d.story + '|' + d.label + '|' + d.combo + '|' + d.station] = d; });
    var gTblKT = "'Thong so tinh toan'!$A$" + rg + ':$' + tenCot(colL0 + 2 * nStage) + '$' + (rg + nG - 1);
    var tagS = function (t) { return Rep(Txt('TPL_TAG'), 'n', String(t)); };
    var rowsKT = [], rKT = 53, band = [], nlRow = 4, stBlock = [];
    // khối từng Story trong "Noi luc" (đã sắp xếp)
    for (var i6 = 0; i6 < dsNL.length;) { var i7 = i6; while (i7 < dsNL.length && dsNL[i7].story === dsNL[i6].story) i7++; stBlock.push({ story: dsNL[i6].story, a: 4 + i6, n: i7 - i6, i0: i6 }); i6 = i7; }
    var CT = ['A', 'B', 'C', 'D', 'E'];
    for (var s5 = 1; s5 <= nStage; s5++) {
      var blk = stBlock.filter(function (b) { return b.story === (tang[s5 - 1].story || tang[s5 - 1].ten); })[0];
      if (!blk) throw new Error('Giai đoạn ' + s5 + ' (Story ' + (tang[s5 - 1].story || tang[s5 - 1].ten) + ') chưa có nội lực – chọn Story khác cho cốt sàn hoặc lấy lại số liệu từ ETABS.');
      var lst = []; for (var q3 = 1; q3 <= s5; q3++) lst.push(tenTangLv(q3));
      var built = Rep(Txt(s5 === 1 ? 'TPL_BUILT1' : 'TPL_BUILTN'), 'list', lst.join(', '));
      var sec = Rep(Rep(Rep(Rep(Txt('TPL_SECTION'), 'n', String(s5)), 'lv', tenTangLv(s5 + 1)), 'built', built), 'k', String(s5));
      var tr = rKT, d0 = tr + 1, d1 = tr + blk.n;
      rowsKT.push(hangMoi(tr, [['A', S(tagS(s5))], ['B', S(sec)], ['K', S(Txt('LBL_MAXBEN'))], ['L', F('MAX(L' + d0 + ':L' + d1 + ')')], ['M', F('IF(L' + tr + '<1,"' + Txt('TXT_DAT') + '","' + Txt('TXT_KDAT') + '")')],
        ['AJ', S(Txt('LBL_MAXOD'))], ['AR', F('MAX(AR' + d0 + ':AR' + d1 + ')')], ['AX', F('IF(AR' + tr + '<1,"' + Txt('TXT_DAT') + '","' + Txt('TXT_KDAT') + '")')]], kT, ' s="21" customFormat="1" ht="21.95" customHeight="1"'));
      band.push([d0, d1]);
      for (var q4 = 0; q4 < blk.n; q4++) {
        var rr2 = d0 + q4, nr = blk.a + q4, nlx = dsNL[blk.i0 + q4];
        var ds2 = [['A', F("'Noi luc'!A" + nr)], ['B', F("'Noi luc'!B" + nr)], ['C', F("'Noi luc'!F" + nr)]];
        ds2.push(['D', F("ABS('Noi luc'!J" + nr + ')+IF(OR(MOM_SW="M2",MOM_SW="' + Txt('TXT_CAHAI') + '"),$N$12*IFERROR(VLOOKUP($A' + rr2 + ',' + gTblKT + ',' + (colL0 + 2 * (s5 - 1) + 2) + ',0),0)*ABS(C' + rr2 + '),0)')]);
        ds2.push(['E', F("ABS('Noi luc'!K" + nr + ')+IF(OR(MOM_SW="M3",MOM_SW="' + Txt('TXT_CAHAI') + '"),$N$12*IFERROR(VLOOKUP($A' + rr2 + ',' + gTblKT + ',' + (colL0 + 2 * (s5 - 1) + 1) + ',0),0)*ABS(C' + rr2 + '),0)')]);
        var defX = 'IFERROR(VLOOKUP($A' + rr2 + ',' + gTblKT + ',' + (colLtt + 2 * (s5 - 1) + 1) + ',0),"")', defY = 'IFERROR(VLOOKUP($A' + rr2 + ',' + gTblKT + ',' + (colLtt + 2 * (s5 - 1) + 2) + ',0),"")';
        var jX = kemKM(s5 === nStage, rr2, 3, defX), jY = kemKM(s5 === nStage, rr2, 4, defY), sgc = s5 === nStage && segMin ? chonSeg(nlx.label) : null;
        if (sgc) { var qf = TEN_TS + '$'; jX = qf + 'M$' + (rF + sgc.i); jY = qf + 'N$' + (rF + sgc.i); ds2[3][1] = F(ds2[3][1].f.replace(/IFERROR\(VLOOKUP\([^)]*\),0\)/, qf + 'J$' + (rF + sgc.i))); ds2[4][1] = F(ds2[4][1].f.replace(/IFERROR\(VLOOKUP\([^)]*\),0\)/, qf + 'I$' + (rF + sgc.i))); }
        for (var ci = 6; ci <= 53; ci++) {
          var cn = tenCot(ci), ft;
          if (cn === 'N') ft = jX; else if (cn === 'O') ft = jY; else { if (!cf103[cn]) throw new Error('Hàng mẫu CFG!103 thiếu công thức cột ' + cn + ' (có: ' + Object.keys(cf103).join(',') + ')'); ft = theoHang(cf103[cn], rr2); }
          ds2.push([cn, F(ft)]);
        }
        if (tuyChon.kiemThu) {   // bản thử: các hàm VBA (hseta, Noi_suy) thay bằng số lấy từ phần mềm để LibreOffice kiểm chứng toàn chuỗi còn lại
          var dj = nlKey[nlx.story + '|' + nlx.label + '|' + nlx.combo + '|' + nlx.station], kq2 = dj && dj.theoTH.filter(function (a) { return a.th === 'M2'; })[0];
          kq2 = kq2 ? kq2.kq : null;
          if (kq2) ds2.forEach(function (a) { if (a[0] === 'AD') a[1] = N(kq2.etaX); if (a[0] === 'AE') a[1] = N(kq2.etaY); if (a[0] === 'AH') a[1] = N(kq2.phiEx); if (a[0] === 'AI') a[1] = N(kq2.phiEy); });
        }
        ds2.push(['CE', S(tagS(s5))], ['CF', F('IF($F' + rr2 + '="","",MAX(P' + rr2 + ',Q' + rr2 + '))')], ['CG', F('IF($F' + rr2 + '="","",MAX(0.5,MIN(1,AK' + rr2 + ')))')],
          ['CH', F('IF(CG' + rr2 + '="","",180-60*CG' + rr2 + ')')], ['CI', F('IF(CH' + rr2 + '="","",IF(CF' + rr2 + '<=CH' + rr2 + ',"OK","Fail"))')]);
        rowsKT.push(hangMoi(rr2, ds2, kDt, ' s="21" customFormat="1" ht="16.5" customHeight="1"'));
      }
      rKT = d1 + 1;
    }
    function kemKM(cuoi, rr3, cotKM, def) { return cuoi ? 'IFERROR(IF(VLOOKUP($B' + rr3 + ',KP_MAP,' + cotKM + ',0)="" ,' + def + ',VLOOKUP($B' + rr3 + ',KP_MAP,' + cotKM + ',0)),' + def + ')' : def; }
    xml['Kiem tra'] = thayTuDong(xml['Kiem tra'], 53, rowsKT);
    xml['Kiem tra'] = xml['Kiem tra'].replace(/(<dimension ref=")[^"]*(")/, '$1A1:CO' + (rKT - 1) + '$2');
    // bỏ bớt dòng trống: các hàng chưa dùng trong bảng tiết diện
    for (var h6 = 21 + tenTD.length; h6 <= 39; h6++) xml['Kiem tra'] = anDong(xml['Kiem tra'], h6);

    // ===== Sheet "TH giai doan": tổng hợp từng cây theo từng giai đoạn =====
    xml['CFG'] = datNhieu(xml['CFG'], [['E1', N(CAP.D)], ['E2', N(CAP.F)], ['E3', N(CAP.G)]]);   // số dòng vật lý các khối D / F / G: macro dùng khi dựng lại
    var x3 = await zip.file('xl/worksheets/sheet3.xml').async('string');
    cacChen.forEach(function (c) { x3 = chenDongXml(x3, c.at, c.n, false); });
    var k5 = kieuCot(x3, 5), k6 = kieuCot(x3, 6), k7 = kieuCot(x3, 7), kRoll = kieuCot(x3, 31), kAll = kieuCot(x3, 117);
    var rowsTH = [], out = 5, rollRows = [], gTblTH = "'Thong so tinh toan'!$A$" + rg + ':$' + tenCot(41) + '$' + (rg + nG - 1);
    var thCol = 'ABCDEFGHIJKLMN'.split('');
    for (var s6 = 1; s6 <= nStage; s6++) {
      var blk2 = stBlock.filter(function (b) { return b.story === (tang[s6 - 1].story || tang[s6 - 1].ten); })[0];
      rowsTH.push(hangMoi(out, [['A', S(Rep(Rep(Txt('TH_SEC'), 'tag', tagS(s6)), 'lv', tenTangLv(s6 + 1)))]].concat('BCDEFGHIJKLMN'.split('').map(function (c) { return [c, E0]; })), k5, ' ht="20.1" customHeight="1"'));
      var hdr = thCol.map(function (c, i) { return [c, S(Txt('TH_H' + (i + 1)))]; }); hdr.push(['P', S('story')]);
      rowsTH.push(hangMoi(out + 1, hdr, k6, ' ht="30" customHeight="1"'));
      var d0t = out + 2, idx = 0, prev = '';
      for (var q5 = 0; q5 < blk2.n; q5++) {
        var lb = dsNL[blk2.i0 + q5].label;
        if (lb === prev) continue;
        prev = lb; idx++;
        var trr = d0t + idx - 1, sel = "('Kiem tra'!$A$" + band[s6 - 1][0] + ':$A$' + band[s6 - 1][1] + '=$P' + trr + ")*('Kiem tra'!$B$" + band[s6 - 1][0] + ':$B$' + band[s6 - 1][1] + '=$B' + trr + ')';
        var rg2 = function (c) { return "'Kiem tra'!$" + c + '$' + band[s6 - 1][0] + ':$' + c + '$' + band[s6 - 1][1]; };
        rowsTH.push(hangMoi(trr, [['A', N(idx)], ['B', S(lb)], ['C', S(blk2.story + ' - ' + Rep(Rep(Txt('SEG_NAME'), 'lo', tenTangLv(s6 + 1)), 'up', tenTangLv(s6)))],
          ['D', F("IFERROR(VLOOKUP($B" + trr + ",'Tiet dien'!$B$4:$F$" + (3 + dsCot.length) + ',5,0),"")')],
          ['E', F('IFERROR(VLOOKUP($P' + trr + ',' + gTblTH + ',' + (colLtt + 2 * (s6 - 1) + 1) + ',0),"")')], ['F', F('IFERROR(VLOOKUP($P' + trr + ',' + gTblTH + ',' + (colLtt + 2 * (s6 - 1) + 2) + ',0),"")')],
          ['G', F('IFERROR(E' + trr + "*100/VLOOKUP($D" + trr + ",'Kiem tra'!$B$21:$R$38,16,0),\"\")")], ['H', F('IFERROR(F' + trr + "*100/VLOOKUP($D" + trr + ",'Kiem tra'!$B$21:$R$38,17,0),\"\")")],
          ['I', F('MAX(SUMPRODUCT(MAX(' + sel + '*' + rg2('C') + ')),-SUMPRODUCT(MIN(' + sel + '*' + rg2('C') + ')))')],
          ['J', F('SUMPRODUCT(MAX(' + sel + '*' + rg2('D') + '))')], ['K', F('SUMPRODUCT(MAX(' + sel + '*' + rg2('E') + '))')],
          ['L', F('SUMPRODUCT(MAX(' + sel + '*' + rg2('L') + '))')], ['M', F('SUMPRODUCT(MAX(' + sel + '*' + rg2('AR') + '))')],
          ['N', F('IF(MAX(L' + trr + ',M' + trr + ')<1,"' + Txt('TXT_DAT') + '","' + Txt('TXT_KDAT') + '")')], ['P', S(blk2.story)]], k7, ' ht="15" customHeight="1"'));
      }
      var d1t = d0t + idx - 1, rl = d1t + 1; rollRows.push(rl);
      rowsTH.push(hangMoi(rl, [['B', S(Rep(Txt('TH_ROLL'), 'tag', tagS(s6)))], ['C', S(Txt('TH_NFAIL'))], ['D', F('COUNTIF(N' + d0t + ':N' + d1t + ',"' + Txt('TXT_KDAT') + '")&" / "&' + (d1t - d0t + 1))],
        ['L', F('MAX(L' + d0t + ':L' + d1t + ')')], ['M', F('MAX(M' + d0t + ':M' + d1t + ')')], ['N', F('IF(MAX(L' + rl + ',M' + rl + ')<1,"' + Txt('TXT_DAT') + '","' + Txt('TXT_KDAT') + '")')]], kRoll, ' ht="15" customHeight="1"'));
      out = rl + 2;
    }
    var gv = ''; for (var s7 = nStage; s7 >= 1; s7--) gv += 'IF(L' + out + '=L' + rollRows[s7 - 1] + ',"' + tagS(s7) + '",';
    rowsTH.push(hangMoi(out, [['B', S(Rep(Txt('TH_ALL'), 'n', String(nStage)))], ['C', S(Txt('TH_GOV'))], ['D', F(gv + '""' + new Array(nStage + 1).join(')'))],
      ['L', F('MAX(' + rollRows.map(function (x) { return 'L' + x; }).join(',') + ')')], ['M', F('MAX(' + rollRows.map(function (x) { return 'M' + x; }).join(',') + ')')],
      ['N', F('IF(MAX(L' + out + ',M' + out + ')<1,"' + Txt('TXT_DAT') + '","' + Txt('TXT_KDAT') + '")')]], kAll, ' ht="15" customHeight="1"'));
    var lg = out + 2;
    ['LEGEND1', 'LEGEND2', 'LEGEND3', 'LEGEND4', 'LEGEND5'].forEach(function (kx, i8) { rowsTH.push(hangMoi(lg + i8, [['A', S(Txt(kx))]], {}, '')); });
    // vùng dữ liệu biểu đồ của file mẫu bắt đầu ở dòng 400: nếu bảng tổng hợp dài hơn (nhiều giai đoạn / nhiều cây) thì bỏ vùng đó (biểu đồ cập nhật lại khi bấm macro)
    var tamCuoi = 399;
    if (lg + 4 >= 400) { tamCuoi = 1048576; }
    x3 = xoaDongBoCuoi(x3, 5, tamCuoi);
    var vt3 = x3.indexOf('<row r="400"'); if (vt3 < 0) vt3 = x3.indexOf('</sheetData>');
    x3 = x3.slice(0, vt3) + rowsTH.join('') + x3.slice(vt3);
    x3 = datNhieu(x3, [['A2', S(Txt('TH_NOTE1'))], ['A3', S(Txt('TH_NOTE2'))]]);
    zip.file('xl/worksheets/sheet3.xml', x3);

    // ---- gỡ thông tin dự án / đường dẫn máy của file mẫu, thay bằng thông tin dự án hiện tại ----
    var ss = await zip.file('xl/sharedStrings.xml').async('string'), du = s.duAn || {};
    ss = ss.replace(/<t>MD3-1<\/t>/, '<t>' + xe(du.ten || '') + '</t>')
      .replace(/<t>KHU A, [^<]*<\/t>/, '<t>' + xe(du.diaDiem || '') + '</t>')
      .replace(/<t>CÔNG TY TNHH PHÁT TRIỂN PHÚ MỸ HƯNG<\/t>/, '<t>' + xe(du.chuDauTu || '') + '</t>')
      .replace(/Dự án MD3-1 – Phú Mỹ Hưng/g, 'Dự án ' + xe(du.ten || ''));
    zip.file('xl/sharedStrings.xml', ss);

    // ---- ghi lại, bỏ calcChain, buộc tính lại khi mở ----
    for (var ts in SHEET) zip.file('xl/worksheets/' + SHEET[ts] + '.xml', xml[ts]);
    if (zip.file('xl/calcChain.xml')) {
      zip.remove('xl/calcChain.xml');
      var ct = await zip.file('[Content_Types].xml').async('string');
      zip.file('[Content_Types].xml', ct.replace(/<Override [^>]*calcChain[^>]*\/>/, ''));
      var rl2 = await zip.file('xl/_rels/workbook.xml.rels').async('string');
      zip.file('xl/_rels/workbook.xml.rels', rl2.replace(/<Relationship [^>]*calcChain[^>]*\/>/, ''));
    }
    var wbx = await zip.file('xl/workbook.xml').async('string');
    if (/<calcPr[^>]*\/>/.test(wbx)) wbx = wbx.replace(/<calcPr([^>]*?)\/>/, function (_, a) { return '<calcPr' + a.replace(/\sfullCalcOnLoad="[^"]*"/, '') + ' fullCalcOnLoad="1"/>'; });
    else wbx = wbx.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
    wbx = wbx.replace(/<mc:AlternateContent[^>]*>\s*<mc:Choice[^>]*>\s*<x15ac:absPath[^>]*\/>\s*<\/mc:Choice>\s*<\/mc:AlternateContent>/, '');
    cacChen.forEach(function (c) { wbx = wbx.replace(/(<definedName [^>]*>)([^<]*)(<\/definedName>)/g, function (m, a, t, b) { return a + xe(dichCongThuc(giaiXe(t), c.at, c.n, false)) + b; }); });
    zip.file('xl/workbook.xml', wbx);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  KP.xuat.excelMau = xuat;
  KP.xuat.tenFileMau = function (s) { return globalThis.CC1.word.tenFileAn(['Kingpost_bang_tinh', s.duAn.ten].filter(Boolean).join('_')) + '.xlsm'; };
})(globalThis.KP = globalThis.KP || {});
