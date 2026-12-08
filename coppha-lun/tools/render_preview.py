"""Bản xem trước: thực hiện đúng kịch bản Mau_TM như macro VBA, nhưng bằng python-docx (công thức hiện dạng chữ).
Dùng để kiểm tra nội dung, số liệu, bảng, style trước khi chạy VBA thật trong Word."""
import sys, os, re
from openpyxl import load_workbook
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

XLSX, BASE, OUT, FIG = sys.argv[1:5]
wb = load_workbook(XLSX, data_only=True)
doc = Document(BASE)
DEC = ","
chap = fig = tbl = 0

def cfg(a):
    v = wb["Thong_tin"][a].value
    return "" if v is None else str(v).strip()

def fmtnum(v, nd):
    if v is None: return "-"
    if isinstance(v, str): return v
    s = f"{float(v):.{nd}f}"
    return s.replace(".", DEC)

def token(tok):
    if tok.startswith("#"):
        return {"CH": str(chap), "FIG": str(fig), "TBL": str(tbl)}.get(tok[1:].upper(), "")
    ref, _, f = tok.rpartition(":") if ":" in tok else (tok, "", "t")
    sh, ad = ref.split("!")
    v = wb[sh][ad].value
    if f.lower() == "t": return "" if v is None else (str(v).replace(".", DEC) if isinstance(v, float) else str(v))
    return fmtnum(v, int(f))

def expand(s):
    out = ""
    while True:
        a = s.find("{")
        if a < 0: break
        b = s.find("}", a)
        if b < 0: break
        out += s[:a] + token(s[a+1:b]); s = s[b+1:]
    return out + s

# --- thay token bìa/đầu trang
rep = {"[[DU_AN]]": cfg("C4"), "[[GOI_THAU]]": cfg("C25"), "[[HANG_MUC]]": cfg("C24"), "[[CHU_DAU_TU]]": cfg("C26"),
       "[[TU_VAN_GS]]": cfg("C27"), "[[NHA_THAU]]": cfg("C28"), "[[DV_THAM_TRA]]": cfg("C29"), "[[TRANG_THAI]]": cfg("C30"),
       "[[TIEU_DE_BIA]]": cfg("C31"), "[[TIEU_DE]]": cfg("C32")}
roots = [doc.element.body] + [p.element for p in doc.part.package.iter_parts() if str(p.partname).startswith("/word/header") and hasattr(p, "element")]
for root in roots:
    for t in root.iter(qn("w:t")):
        if t.text:
            for k, v in rep.items():
                if k in t.text: t.text = t.text.replace(k, v)
# bỏ đoạn bookmark rỗng
for p in list(doc.element.body.iter(qn("w:p"))):
    if p.find(qn("w:bookmarkStart")) is not None and not "".join(x.text or "" for x in p.iter(qn("w:t"))):
        p.getparent().remove(p)

S = doc.styles
def has(n):
    try: S[n]; return True
    except KeyError: return False
BODY = "AP. Text VN" if has("AP. Text VN") else "Normal"

def para(text, style, fmt=""):
    p = doc.add_paragraph(style=style); r = p.add_run(text)
    if "B" in fmt: r.bold = True
    if "I" in fmt: r.italic = True
    return p

def set_cell(c, text, bold=False, align="c", color=None, size=None, fill=None):
    c.text = ""; p = c.paragraphs[0]
    try: p.style = S["CC1 Bang"]
    except KeyError: pass
    p.alignment = {"c": WD_ALIGN_PARAGRAPH.CENTER, "l": WD_ALIGN_PARAGRAPH.LEFT, "r": WD_ALIGN_PARAGRAPH.RIGHT}[align]
    r = p.add_run(text); r.bold = bold
    if color: r.font.color.rgb = color
    if size: r.font.size = Pt(size)
    if fill:
        tcPr = c._tc.get_or_add_tcPr(); sh = OxmlElement("w:shd"); sh.set(qn("w:val"), "clear"); sh.set(qn("w:fill"), fill); tcPr.append(sh)

def borders(t, spec):
    tblPr = t._tbl.tblPr; b = OxmlElement("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement(f"w:{side}"); e.set(qn("w:val"), spec.get(side, "nil")); e.set(qn("w:sz"), "4"); e.set(qn("w:color"), "000000"); b.append(e)
    tblPr.append(b)

def widths(t, ws):
    t.autofit = False
    lay = OxmlElement("w:tblLayout"); lay.set(qn("w:type"), "fixed"); t._tbl.tblPr.append(lay)
    for col, w in zip(t.columns, ws): col.width = Cm(w)
    for row in t.rows:
        for c, w in zip(row.cells, ws): c.width = Cm(w)
    jc = OxmlElement("w:jc"); jc.set(qn("w:val"), "center"); t._tbl.tblPr.append(jc)

ws = wb["Mau_TM"]
rows = [[(ws.cell(r, c).value or "") for c in range(1, 8)] for r in range(2, ws.max_row + 1)]
i = 0
while i < len(rows):
    typ, b, c, d, e, f, g = [("" if x is None else str(x)) for x in rows[i]]
    typ = typ.strip().upper()
    if typ == "H1": chap += 1; fig = tbl = 0; para(expand(c), "Heading 1")
    elif typ == "H2": para(expand(c), "Heading 2")
    elif typ == "H3": para(expand(c), "Heading 3")
    elif typ == "P": para(expand(c), BODY)
    elif typ == "PB": para(expand(c), BODY, "B")
    elif typ == "LBL": para(expand(c), BODY, "BI")
    elif typ == "BUL": para(expand(c), "CC1 Bullet" if has("CC1 Bullet") else BODY)
    elif typ == "EQ":
        p = para(expand(c), "CC1 Cong thuc" if has("CC1 Cong thuc") else "Normal"); p.runs[0].italic = True
    elif typ == "FIG":
        fig += 1; p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(os.path.join(os.path.dirname(FIG), b), width=Cm(11.5)); para(expand(c), "Caption")
    elif typ == "CAPT": tbl += 1; para(expand(c), "Caption")
    elif typ == "BOX":
        title = expand(c); w = [float(x) for x in (b or "7.6;2.3;2.5;2.0").split(";")]
        kv = []; i += 1
        while str(rows[i][0]).strip().upper() == "KV": kv.append(rows[i]); i += 1
        t = doc.add_table(rows=len(kv) + 1, cols=4); widths(t, w)
        borders(t, {"top": "single", "left": "single", "bottom": "single", "right": "single"})
        t.rows[0].cells[0].merge(t.rows[0].cells[3])
        set_cell(t.rows[0].cells[0], title, True, "c", RGBColor(0xC0, 0, 0))
        for n, k in enumerate(kv, 1):
            fl = str(k[6]).strip().upper()
            cs = t.rows[n].cells
            set_cell(cs[0], expand(str(k[2])), fl == "B", "l"); set_cell(cs[1], expand(str(k[3])), fl == "B", "r")
            set_cell(cs[2], expand(str(k[4])), fl == "B", "c", RGBColor(255, 0, 0) if fl == "IN" else None, fill="FFFF00" if fl == "HL" else None)
            set_cell(cs[3], expand(str(k[5])), False, "l")
        # đường kẻ dưới hàng tiêu đề
        tcPr = t.rows[0].cells[0]._tc.get_or_add_tcPr(); bd = OxmlElement("w:tcBorders"); bt = OxmlElement("w:bottom")
        bt.set(qn("w:val"), "single"); bt.set(qn("w:sz"), "4"); bt.set(qn("w:color"), "000000"); bd.append(bt); tcPr.append(bd)
        doc.add_paragraph()
        if str(rows[i][0]).strip().upper() != "ENDBOX": i -= 1
    elif typ == "TBL":
        hdr = expand(c).split("|"); nc = len(hdr); al = d; w = [float(x) for x in b.split(";")]
        data = [hdr]; i += 1
        while str(rows[i][0]).strip().upper() in ("TH2", "TR"):
            cond = str(rows[i][1]).strip(); ok = True
            if cond:
                sh, ad = cond.split("!"); v = wb[sh][ad].value; ok = v is not None and str(v) != ""
            if ok:
                cl = expand(str(rows[i][2])).split("|"); data.append((cl + [""] * nc)[:nc])
            i += 1
        t = doc.add_table(rows=len(data), cols=nc); widths(t, w)
        borders(t, {s: "single" for s in ("top", "left", "bottom", "right", "insideH", "insideV")})
        for ri, row in enumerate(data):
            for ci, val in enumerate(row):
                ch = al[ci] if ci < len(al) else "c"
                set_cell(t.rows[ri].cells[ci], val, ri == 0, {"l": "l", "r": "r"}.get(ch, "c"))
        doc.add_paragraph()
        if str(rows[i][0]).strip().upper() != "ENDTBL": i -= 1
    elif typ == "LUN":
        sh = wb[b]; hdr = c.split("|"); w = [float(x) for x in d.split(";")]
        data = [hdr]
        for r in range(91, 241):
            h = sh.cell(r, 23).value
            if isinstance(h, (int, float)) and h > 1e-9:
                data.append([str(r - 90), fmtnum(sh.cell(r - 1, 16).value, 2), fmtnum(sh.cell(r, 16).value, 2), fmtnum(h, 3), fmtnum(sh.cell(r, 28).value, 2),
                             fmtnum(sh.cell(r, 26).value, 0), fmtnum(sh.cell(r, 27).value, 0), fmtnum(sh.cell(r, 29).value, 4)])
        t = doc.add_table(rows=len(data), cols=8); widths(t, w)
        borders(t, {s: "single" for s in ("top", "left", "bottom", "right", "insideH", "insideV")})
        for ri, row in enumerate(data):
            for ci, val in enumerate(row): set_cell(t.rows[ri].cells[ci], val, ri == 0, "c", size=10)
        doc.add_paragraph()
    i += 1
doc.save(OUT); print("saved", OUT, "chapters", chap)
