// Chèn biểu đồ Excel THẬT (scatter, liên kết ô công thức – đổi số liệu là biểu đồ đổi theo) vào file .xlsx do ExcelJS tạo.
// ExcelJS không hỗ trợ biểu đồ, nên sau writeBuffer() mở gói bằng JSZip và thêm xl/charts/*, xl/drawings/*.
//   CC1.excelBieuDo.chen(buf, ds, JSZip?) → Promise<ArrayBuffer|Uint8Array>
//   ds = [{ sheet: 'Bieu do', tieuDe, x: { ten, min?, max? }, y: { ten, min?, max? }, viTri: { cot, hang, rong, cao } (ô, 0-based),
//           chuoi: [{ ten, x: "'Nut ngoai'!$AS$4:$AS$90", y: "'Nut ngoai'!$A$4:$A$90", mau: 'C00000', net: 'dash' | 'solid', day: 1.5 }] }]
//   Sheet đích phải chưa có hình ảnh (chưa có drawing) – dùng sheet riêng cho biểu đồ.
(function (CC1) {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function tx(t, co) {
    return '<c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="' + (co || 1100) + '" b="1"/></a:pPr><a:r><a:rPr lang="vi-VN" sz="' + (co || 1100) + '" b="1"/><a:t>' + esc(t) + '</a:t></a:r></a:p></c:rich></c:tx>';
  }
  function truc(id, cung, viTri, o, luoi) {
    var sc = '<c:scaling><c:orientation val="minMax"/>' + (o.max != null ? '<c:max val="' + o.max + '"/>' : '') + (o.min != null ? '<c:min val="' + o.min + '"/>' : '') + '</c:scaling>';
    return '<c:valAx><c:axId val="' + id + '"/>' + sc + '<c:delete val="0"/><c:axPos val="' + viTri + '"/>' +
      (luoi ? '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>' : '') +
      '<c:title>' + tx(o.ten, 1000) + '<c:overlay val="0"/></c:title><c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/>' +
      '<c:tickLblPos val="low"/><c:crossAx val="' + cung + '"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx>';
  }
  function chartXml(bd) {
    var ss = bd.chuoi.map(function (s, i) {
      var ln = '<a:ln w="' + Math.round((s.day || 1.75) * 12700) + '"><a:solidFill><a:srgbClr val="' + (s.mau || '1F4E79') + '"/></a:solidFill>' +
        (s.net && s.net !== 'solid' ? '<a:prstDash val="' + s.net + '"/>' : '') + '</a:ln>';
      return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/><c:tx><c:v>' + esc(s.ten) + '</c:v></c:tx><c:spPr>' + ln + '</c:spPr>' +
        '<c:marker><c:symbol val="none"/></c:marker><c:xVal><c:numRef><c:f>' + esc(s.x) + '</c:f></c:numRef></c:xVal>' +
        '<c:yVal><c:numRef><c:f>' + esc(s.y) + '</c:f></c:numRef></c:yVal><c:smooth val="0"/></c:ser>';
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" ' +
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<c:roundedCorners val="0"/><c:chart><c:title>' + tx(bd.tieuDe, 1200) + '<c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>' +
      '<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>' + ss + '<c:axId val="5001"/><c:axId val="5002"/></c:scatterChart>' +
      truc(5001, 5002, 'b', bd.x, false) + truc(5002, 5001, 'l', bd.y, true) +
      '</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
      '<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="BFBFBF"/></a:solidFill></a:ln></c:spPr></c:chartSpace>';
  }
  function anchor(bd, i, rid) {
    var v = bd.viTri || {}, c = v.cot || 0, h = v.hang || 0, w = v.rong || 8, ca = v.cao || 24;
    return '<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>' + c + '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' + h + '</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
      '<xdr:to><xdr:col>' + (c + w) + '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>' + (h + ca) + '</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
      '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="' + (i + 2) + '" name="Biểu đồ ' + (i + 1) + '"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>' +
      '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="' + rid + '"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>';
  }

  function chen(buf, ds, JSZip) {
    JSZip = JSZip || globalThis.JSZip;
    if (!ds || !ds.length) return Promise.resolve(buf);
    if (!JSZip) return Promise.reject(new Error('Chưa nạp JSZip – không chèn được biểu đồ Excel.'));
    return JSZip.loadAsync(buf).then(function (z) {
      return Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', '[Content_Types].xml'].map(function (n) { return z.file(n).async('string'); })).then(function (t) {
        var wbXml = t[0], wbRels = t[1], ct = t[2];
        var theoSheet = {};
        ds.forEach(function (bd) { (theoSheet[bd.sheet] = theoSheet[bd.sheet] || []).push(bd); });
        var soChart = Object.keys(z.files).filter(function (n) { return /^xl\/charts\/chart\d+\.xml$/.test(n); }).length;
        var soDrawing = Object.keys(z.files).filter(function (n) { return /^xl\/drawings\/drawing\d+\.xml$/.test(n); }).length;
        var viec = Object.keys(theoSheet).map(function (ten) {
          var m = new RegExp('<sheet [^>]*name="' + esc(ten).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*r:id="([^"]+)"').exec(wbXml) ||
            new RegExp('<sheet [^>]*r:id="([^"]+)"[^>]*name="' + esc(ten).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').exec(wbXml);
          if (!m) throw new Error('Không có sheet "' + ten + '" để chèn biểu đồ.');
          var tg = new RegExp('<Relationship [^>]*Id="' + m[1] + '"[^>]*Target="([^"]+)"').exec(wbRels) || new RegExp('<Relationship [^>]*Target="([^"]+)"[^>]*Id="' + m[1] + '"').exec(wbRels);
          var fSheet = 'xl/' + tg[1].replace(/^\/?xl\//, ''), fRels = fSheet.replace(/worksheets\/(sheet\d+\.xml)$/, 'worksheets/_rels/$1.rels');
          var dNo = ++soDrawing, fDraw = 'xl/drawings/drawing' + dNo + '.xml';
          var neo = [], dRels = [];
          theoSheet[ten].forEach(function (bd, i) {
            var cNo = ++soChart;
            z.file('xl/charts/chart' + cNo + '.xml', chartXml(bd));
            ct = ct.replace('</Types>', '<Override PartName="/xl/charts/chart' + cNo + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>');
            dRels.push('<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart' + cNo + '.xml"/>');
            neo.push(anchor(bd, i, 'rId' + (i + 1)));
          });
          z.file(fDraw, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" ' +
            'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + neo.join('') + '</xdr:wsDr>');
          z.file('xl/drawings/_rels/drawing' + dNo + '.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + dRels.join('') + '</Relationships>');
          ct = ct.replace('</Types>', '<Override PartName="/xl/drawings/drawing' + dNo + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
          var coRels = !!z.file(fRels);
          return Promise.all([z.file(fSheet).async('string'), coRels ? z.file(fRels).async('string') : Promise.resolve(null)]).then(function (x) {
            var sh = x[0], rels = x[1] || '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
            if (/<drawing /.test(sh)) throw new Error('Sheet "' + ten + '" đã có hình – chèn biểu đồ vào sheet riêng.');
            var rid = 'rIdBd' + dNo;
            rels = rels.replace('</Relationships>', '<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing' + dNo + '.xml"/></Relationships>');
            if (!/xmlns:r=/.test(sh.slice(0, 800))) sh = sh.replace('<worksheet ', '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
            var the = '<drawing r:id="' + rid + '"/>', vt = sh.search(/<(legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[ >\/]/);
            sh = vt >= 0 ? sh.slice(0, vt) + the + sh.slice(vt) : sh.replace('</worksheet>', the + '</worksheet>');
            z.file(fSheet, sh); z.file(fRels, rels);
          });
        });
        return Promise.all(viec).then(function () {
          z.file('[Content_Types].xml', ct);
          return z.generateAsync({ type: typeof window !== 'undefined' && window.document ? 'arraybuffer' : 'nodebuffer', compression: 'DEFLATE' });
        });
      });
    });
  }
  CC1.excelBieuDo = { chen: chen, chartXml: chartXml };
})(globalThis.CC1 = globalThis.CC1 || {});
