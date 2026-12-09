import re, sys, zipfile
src, vba, dst, bF = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
zi = zipfile.ZipFile(src)
zo = zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED)
pat = re.compile(r"('Etabs data'!\$[A-J]\$4:\$[A-J]\$)10000\b")
for it in zi.infolist():
    data = zi.read(it.filename)
    if it.filename == "xl/vbaProject.bin":
        data = open(vba, "rb").read()
    elif it.filename == "xl/worksheets/sheet7.xml":           # 'loc sl'
        s = data.decode("utf-8"); s, n = pat.subn(r"\g<1>%d" % bF, s); print("loc sl: sua", n, "tham chieu")
        # cot V (b), W (h): giong SuaCongThucTietDien trong modEtabsAPI (B60x50 = cm, D200X400 = mm)
        def fv(col, r):
            u = "UPPER(U%s)" % r; c = "'ETABS API'!$C$4"
            f0 = "MIN(FIND({0,1,2,3,4,5,6,7,8,9},%s&amp;&quot;0123456789&quot;))" % u
            k = "IF(%s=&quot;mm&quot;,1,IF(%s=&quot;cm&quot;,10,IF(LEFT(%s,1)=&quot;D&quot;,1,10)))" % (c, c, u)
            if col == "V":
                return "VALUE(MID(%s,%s,FIND(&quot;X&quot;,%s)-%s))*%s" % (u, f0, u, f0, k)
            return "VALUE(MID(%s,FIND(&quot;X&quot;,%s)+1,10))*%s" % (u, u, k)
        cnt = [0]
        def rep(m):
            cnt[0] += 1
            return '<c r="%s%s"%s><f>%s</f>' % (m.group(1), m.group(2), re.sub(r'\s*t="[^"]*"', "", m.group(3)), fv(m.group(1), m.group(2)))
        s = re.sub(r'<c r="([VW])(\d+)"([^>]*)>(?:<f[^>]*/>|<f[^>]*>[^<]*</f>)(?:<v>[^<]*</v>)?', rep, s)
        print("loc sl: sua", cnt[0], "o V/W")
        data = s.encode("utf-8")
    elif it.filename == "xl/workbook.xml":
        s = data.decode("utf-8")
        s = re.sub(r"<calcPr([^>]*?)/>", lambda m: "<calcPr" + re.sub(r'\s*fullCalcOnLoad="[^"]*"', "", m.group(1)) + ' fullCalcOnLoad="1"/>', s, count=1)
        data = s.encode("utf-8")
    zo.writestr(it, data, compress_type=zipfile.ZIP_DEFLATED)
zo.close()
