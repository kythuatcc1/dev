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

  async function xuat(s, k, mauBuf, JSZip) {
    JSZip = JSZip || globalThis.JSZip;
    if (!JSZip) throw new Error('Chưa nạp thư viện JSZip.');
    if (!k || !k.r || !k.nhap) throw new Error('Chưa có kết quả tính toán để xuất.');
    var n = k.nhap, r0 = k.r, hh = s.hinhHoc, vl = s.vatLieu;
    var tang = hh.tang.filter(function (t) { return t.cote !== '' && t.cote != null && t.hDam !== '' && t.hDam != null; });
    if (tang.length > 6) throw new Error('File mẫu chỉ khai tối đa 5 tầng hầm (' + tang.length + ' cốt sàn).');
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

    // ---- Thong so tinh toan ----
    var tsd = [['B14', N(s.diaChat.cotMatDat)], ['B17', S(chinh)], ['B68', S(hh.muBo || 'Bảng 31')],
      ['B100', S(r0.lechTam === 'M3' ? 'M3' : r0.lechTam === 'ca-hai' ? 'Cả hai' : 'M2')], ['AJ8', N(hh.betongLot)]];
    for (var j = 0; j < 6; j++) {
      var r = 8 + j, t = tang[j];
      if (t) { tsd.push(['A' + r, S(t.ten)], ['B' + r, N(t.cote)], ['C' + r, N(t.hDam)]); tsd.push(['E' + r, j > 0 && j < tang.length - 1 ? N(Number(t.daoThem) || 0) : E0]); }
      else tsd.push(['B' + r, E0], ['C' + r, E0], ['E' + r, E0]);
    }
    var dai = (hh.dayDai || []).filter(function (v) { return typeof v === 'number' && v >= 0; }).slice(0, 4);
    for (var d2 = 0; d2 < 4; d2++) tsd.push(['AJ' + (4 + d2), d2 < dai.length ? N(dai[d2]) : E0]);
    for (var l = 0; l < 15; l++) {
      var rl = 33 + l, y = k.lop[l];
      if (y) tsd.push(['B' + rl, S(y.ten)], ['C' + rl, S(y.loai)], ['D' + rl, N(y.dinh)], ['E' + rl, N(y.day)], ['F' + rl, N(y.IL)], ['G' + rl, N(y.e)], ['H' + rl, N(y.k)]);
      else tsd.push(['B' + rl, E0], ['C' + rl, E0], ['D' + rl, E0], ['E' + rl, E0], ['F' + rl, E0], ['G' + rl, E0], ['H' + rl, E0]);
    }
    xml['Thong so tinh toan'] = datNhieu(xml['Thong so tinh toan'], tsd);

    // ---- CFG: hàng mẫu 103 đã chỉnh + bảng "kiểu chế tạo" từng tiết diện (can / han) cho φb ----
    var cf = congThucMau(103), dc = [];
    Object.keys(cf).forEach(function (c) { dc.push([c + '103', F(cf[c])]); });
    tenTD.forEach(function (t, i) { var sx = n.tietDien[t]; dc.push(['BK' + (1 + i), S(t)], ['BL' + (1 + i), S(sx.cheTao || (sx.kieu === 'H' ? 'can' : 'han'))]); });
    xml['CFG'] = datNhieu(xml['CFG'], dc);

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
    zip.file('xl/workbook.xml', wbx);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  KP.xuat.excelMau = xuat;
  KP.xuat.tenFileMau = function (s) { return globalThis.CC1.word.tenFileAn(['Kingpost_bang_tinh', s.duAn.ten].filter(Boolean).join('_')) + '.xlsm'; };
})(globalThis.KP = globalThis.KP || {});
