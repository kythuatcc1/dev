import sys, os, io
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
from openpyxl import load_workbook
from docx import Document
from docx.shared import Pt, Cm, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

XLSX, OUT = sys.argv[1], sys.argv[2]
LOGO = sys.argv[3] if len(sys.argv) > 3 else None
IMG = os.path.join(os.path.dirname(OUT), "_img"); os.makedirs(IMG, exist_ok=True)
plt.rcParams["mathtext.fontset"] = "stix"; plt.rcParams["font.family"] = "Liberation Serif"

wb = load_workbook(XLSX, data_only=True)
TT, DC = wb["Thong_tin"], wb["Dia_chat"]
PRJ = TT["C4"].value or "Tên dự án"; SEC = int(TT["C5"].value or 16); FOOT = TT["C6"].value
W_ = TT["C11"].value
GREEN, BLUE, RED = RGBColor(0x54,0x82,0x35), RGBColor(0x1F,0x3A,0x7A), RGBColor(0xC0,0x39,0x2B)

def fmt(v, n=2): 
    return f"{v:.{n}f}".replace(".", ",") if isinstance(v,(int,float)) else str(v)

# ---------- ảnh công thức
_eq = 0
def eq_img(latex, width_cm=None, box=True, fs=17):
    global _eq; _eq += 1
    fig = plt.figure(figsize=(8, 1.0)); fig.patch.set_alpha(0)
    t = fig.text(0.5, 0.5, f"${latex}$", fontsize=fs, ha="center", va="center")
    fig.canvas.draw(); bb = t.get_window_extent()
    pad = 14
    w, h = bb.width + 2*pad, bb.height + 2*pad
    fig.set_size_inches(w/fig.dpi, h/fig.dpi); t.set_position((0.5, 0.5))
    if box:
        ax = fig.add_axes([0,0,1,1]); ax.axis("off"); ax.set_xlim(0,1); ax.set_ylim(0,1)
        ax.add_patch(Rectangle((0.004,0.01),0.992,0.98, fill=False, ec="#3FA37A", lw=1.4))
    p = os.path.join(IMG, f"eq{_eq}.png"); fig.savefig(p, dpi=200, transparent=True); plt.close(fig)
    return p, w/fig.dpi

doc = Document()
sec0 = doc.sections[0]
sec0.page_width, sec0.page_height = Cm(21), Cm(29.7)
sec0.left_margin = sec0.right_margin = Cm(2.2); sec0.top_margin = Cm(3.0); sec0.bottom_margin = Cm(2.2)
sec0.header_distance = Cm(0.9); sec0.footer_distance = Cm(0.9)
st = doc.styles["Normal"]; st.font.name = "Times New Roman"; st.font.size = Pt(13)
st.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
st.paragraph_format.space_after = Pt(6); st.paragraph_format.line_spacing = 1.15

def shade_border(p, side="bottom", color="000000", sz=12):
    pPr = p._p.get_or_add_pPr(); b = OxmlElement("w:pBdr"); e = OxmlElement(f"w:{side}")
    e.set(qn("w:val"),"single"); e.set(qn("w:sz"),str(sz)); e.set(qn("w:space"),"4"); e.set(qn("w:color"),color)
    b.append(e); pPr.append(b)
def field(run, code):
    for typ, txt in (("begin",None),(None,code),("separate",None),(None,"1"),("end",None)):
        if typ:
            f = OxmlElement("w:fldChar"); f.set(qn("w:fldCharType"), typ); run._r.append(f)
        elif txt == code:
            it = OxmlElement("w:instrText"); it.set(qn("xml:space"),"preserve"); it.text = code; run._r.append(it)
        else:
            t = OxmlElement("w:t"); t.text = txt; run._r.append(t)

# header
hp = sec0.header.paragraphs[0]; hp.text = ""
hp.paragraph_format.tab_stops.add_tab_stop(Cm(2.6))
if LOGO and os.path.exists(LOGO):
    hp.add_run().add_picture(LOGO, height=Cm(1.3))
else:
    r = hp.add_run("CC1"); r.bold = True; r.font.size = Pt(22); r.font.color.rgb = RGBColor(0x14,0x6C,0x43)
    r = hp.add_run("  [chừa chỗ logo]"); r.font.size = Pt(7); r.font.color.rgb = RGBColor(0x99,0x99,0x99)
r = hp.add_run("\tDự án: "); r.font.size = Pt(10.5)
r = hp.add_run(str(PRJ)); r.bold = True; r.font.size = Pt(10.5)
hp.paragraph_format.tab_stops.add_tab_stop(Cm(2.6) if False else Cm(4.2))
shade_border(hp, "bottom", "000000", 12)
# footer
fp = sec0.footer.paragraphs[0]; fp.text = ""
fp.paragraph_format.tab_stops.add_tab_stop(Cm(16.6), WD_TAB_ALIGNMENT.RIGHT)
shade_border(fp, "top", "5B9BD5", 18)
r = fp.add_run(str(FOOT)); r.font.size = Pt(10)
r = fp.add_run("\t\tTrang "); r.font.size = Pt(10)
r = fp.add_run(); r.font.size = Pt(10); r.bold = True; field(r, "PAGE")
r = fp.add_run("/"); r.font.size = Pt(10)
r = fp.add_run(); r.font.size = Pt(10); r.bold = True; field(r, "NUMPAGES")

# ---------- helper văn bản
def H(level, text):
    p = doc.add_paragraph(); p.paragraph_format.keep_with_next = True
    p.paragraph_format.space_before = Pt(10 if level>1 else 4)
    r = p.add_run(text); r.bold = True
    if level == 1: r.font.size = Pt(15); r.font.color.rgb = RED
    elif level == 2: r.font.size = Pt(13); r.font.color.rgb = GREEN
    else: r.font.size = Pt(13); r.font.color.rgb = BLUE
    return p
def P(text="", bold=False, italic=False, align=None, indent=None):
    p = doc.add_paragraph(); 
    if align == "j": p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    if align == "c": p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if indent: p.paragraph_format.left_indent = Cm(indent)
    r = p.add_run(text); r.bold = bold; r.italic = italic
    return p
def LBL(text):
    p = doc.add_paragraph(); r = p.add_run(text); r.bold = True; r.italic = True
    p.paragraph_format.keep_with_next = True; return p
def BUL(text):
    p = doc.add_paragraph(); p.paragraph_format.left_indent = Cm(1.0); p.paragraph_format.first_line_indent = Cm(-0.5)
    p.paragraph_format.space_after = Pt(3); p.add_run("-  " + text); return p
def EQ(latex, **kw):
    path, w = eq_img(latex, **kw)
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.keep_with_next = False
    p.add_run().add_picture(path, width=Cm(min(w*2.54, 15.5))); return p
def FIG(path, caption, width=14):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Cm(width))
    c = doc.add_paragraph(); c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = c.add_run(caption); r.italic = True; r.font.size = Pt(12); r.font.color.rgb = RGBColor(0x44,0x72,0xC4)
def set_cell(cell, text, bold=False, size=11.5, align="c", color=None):
    cell.text = ""; p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(1); p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.line_spacing = 1.0
    p.alignment = {"c":WD_ALIGN_PARAGRAPH.CENTER,"l":WD_ALIGN_PARAGRAPH.LEFT,"r":WD_ALIGN_PARAGRAPH.RIGHT}[align]
    r = p.add_run(str(text)); r.bold = bold; r.font.size = Pt(size)
    if color: r.font.color.rgb = color
def borders(tbl, on=True):
    tblPr = tbl._tbl.tblPr; b = OxmlElement("w:tblBorders")
    for s in ("top","left","bottom","right","insideH","insideV"):
        e = OxmlElement(f"w:{s}"); e.set(qn("w:val"),"single" if on else "nil"); e.set(qn("w:sz"),"4"); e.set(qn("w:color"),"000000"); b.append(e)
    tblPr.append(b)
def widths(tbl, ws):
    tbl.autofit = False
    tblPr = tbl._tbl.tblPr
    lay = OxmlElement("w:tblLayout"); lay.set(qn("w:type"), "fixed"); tblPr.append(lay)
    for col, w in zip(tbl.columns, ws): col.width = Cm(w)
    for row in tbl.rows:
        for c, w in zip(row.cells, ws): c.width = Cm(w)
def TABLE(header, rows, ws, size=11.5, red=False, header2=None, align=None):
    t = doc.add_table(rows=0, cols=len(header)); t.alignment = WD_TABLE_ALIGNMENT.CENTER; borders(t)
    hr = t.add_row().cells
    for c, h in zip(hr, header): set_cell(c, h, True, size)
    if header2:
        r2 = t.add_row().cells
        for c, h in zip(r2, header2): set_cell(c, h, False, size)
    for row in rows:
        cs = t.add_row().cells
        for i,(c, v) in enumerate(zip(cs, row)):
            set_cell(c, v, False, size, (align[i] if align else "c"), RGBColor(0xFF,0,0) if red and i >= 2 else None)
    widths(t, ws)
    # lặp tiêu đề
    trPr = t.rows[0]._tr.get_or_add_trPr(); e = OxmlElement("w:tblHeader"); e.set(qn("w:val"),"true"); trPr.append(e)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t
def KV(rows, ws=(8.0, 2.2, 2.6, 2.0), size=12):
    """dòng 'nội dung | ký hiệu | giá trị | đơn vị' không kẻ khung như mẫu"""
    t = doc.add_table(rows=0, cols=4); borders(t, False)
    for lab, sym, val, unit, *o in rows:
        cs = t.add_row().cells
        hl = bool(o and o[0] == "hl"); red = bool(o and o[0] == "red"); bold = bool(o and o[0] == "bold")
        set_cell(cs[0], lab, bold, size, "l"); set_cell(cs[1], sym, bold, size, "r")
        set_cell(cs[2], val, bold, size, "c", RGBColor(0xFF,0,0) if red else None); set_cell(cs[3], unit, False, size, "l")
        if hl:
            tcPr = cs[2]._tc.get_or_add_tcPr(); sh = OxmlElement("w:shd"); sh.set(qn("w:val"),"clear"); sh.set(qn("w:fill"),"FFFF00"); tcPr.append(sh)
    widths(t, ws); doc.add_paragraph().paragraph_format.space_after = Pt(2)

# ---------- hình sơ đồ tính lún
def fig_scheme():
    fig, ax = plt.subplots(figsize=(7.2, 6.0)); ax.axis("off"); ax.set_xlim(0, 10); ax.set_ylim(0, 10)
    ax.plot([0.5, 9.5], [9, 9], "k", lw=1.2); ax.text(0.2, 9.15, "Mặt đất tự nhiên (cao độ ±0,00)", fontsize=10)
    for x in range(1, 19): ax.plot([x*0.5, x*0.5-0.15], [9, 8.85], "k", lw=0.6)
    ax.plot([0.5, 9.5], [8.0, 8.0], "b--", lw=1); ax.text(7.0, 8.08, "MNN", color="b", fontsize=10)
    ax.add_patch(Rectangle((3.6, 4.9), 1.8, 0.7, fc="#cfe2f3", ec="k", lw=1.5))
    ax.plot([4.5, 4.5], [10, 0.4], "k-.", lw=0.8)
    ax.plot([3.6, 5.4], [4.88, 4.88], "k", lw=2)
    for x in (3.8, 4.1, 4.4, 4.7, 5.0, 5.3): ax.annotate("", xy=(x, 4.9), xytext=(x, 5.9), arrowprops=dict(arrowstyle="->", lw=1))
    ax.text(5.6, 5.1, "p", fontsize=12, style="italic"); ax.text(3.0, 5.15, "b", fontsize=12, style="italic")
    ax.text(5.5, 4.55, "Cao độ đáy móng (FL)", fontsize=10)
    ax.annotate("", xy=(1.0, 9), xytext=(1.0, 4.9), arrowprops=dict(arrowstyle="<->", lw=0.8)); ax.text(0.55, 6.9, "d", fontsize=12, style="italic")
    ax.annotate("", xy=(1.0, 4.9), xytext=(1.0, 0.8), arrowprops=dict(arrowstyle="<->", lw=0.8)); ax.text(0.45, 2.6, "Hc", fontsize=12, style="italic")
    import numpy as np
    zz = np.linspace(0, 1, 60); y = 4.9 - 4.1*zz
    ax.plot(4.5 + 3.1*(1-zz)**0 * (0.0+ (1 - zz)**2.2) + 0*zz - 0, y, "k", lw=1.2)  # σzp
    ax.plot(4.5 - 3.3*(0.95*(zz)+0.05) , y, "r", lw=1.2)                                 # σzg
    ax.text(7.7, 4.0, "σzp = α·p", fontsize=10); ax.text(1.0, 1.0, "σzg", fontsize=10, color="r")
    ax.plot([0.5, 9.5], [0.8, 0.8], "k", lw=1); ax.text(5.8, 0.9, "Đáy tầng chịu nén (σzp = 0,5σzg)", fontsize=10)
    for yy, t in ((3.5, "Lớp i"),): 
        ax.plot([0.5, 9.5], [yy+0.3]*2, "k:", lw=0.8); ax.plot([0.5, 9.5], [yy-0.3]*2, "k:", lw=0.8); ax.text(8.2, yy-0.1, "hi", fontsize=11, style="italic")
    p = os.path.join(IMG, "scheme.png"); fig.savefig(p, dpi=200, bbox_inches="tight"); plt.close(fig); return p

# ---------- đọc dữ liệu từ Excel
def case(sheet):
    ws = wb[sheet]; g = lambda r: ws.cell(r, 3).value
    d = dict(label=ws["C4"].value, X=g(6), b=g(7), H=g(8), F=g(9), hf=g(10), Df=g(11), p1=g(14), p2=g(15), p3=g(16), p4=g(17), p5=g(18),
             p=g(19), pd=g(20), p0=g(21), z=g(24), phi=g(35), c=g(36), gII=g(37), gIIp=g(38), Mg=g(39), Mq=g(40), Mc=g(41), kz=g(42),
             soil=g(43), IL=g(44), gc1=g(46), gc2=g(47), k=g(48), d1=g(49), db=g(50), R=g(51), eta=g(56), hmax=g(57), Hmin=g(58),
             z05=g(62), Hc0=g(63), kk=g(64), E=g(65), soft=g(66), z02=g(67), Hc=g(68), n=g(71), s=g(72), su=g(73), mnn=ws["C5"].value,
             mode=g(70))
    rows = []
    for r in range(91, 91+150):
        h = ws.cell(r, 23).value
        if h and h > 1e-9:
            rows.append((r-90, ws.cell(r,16).value - h, ws.cell(r,16).value, h, ws.cell(r,28).value, ws.cell(r,26).value, ws.cell(r,27).value, ws.cell(r,29).value))
    d["rows"] = rows; return d
# địa chất
props = []
for r in range(5, 13):
    v = [DC.cell(r, c).value for c in range(2, 10)]
    props.append(v)
strat = []
for r in range(17, 25):
    if DC.cell(r, 2).value:
        strat.append((DC.cell(r,2).value, DC.cell(r,3).value, DC.cell(r,5).value, DC.cell(r,4).value, DC.cell(r,6).value))

# ===================== NỘI DUNG =====================
S = SEC
H(1, f"{S}. TÍNH LÚN CHO HỆ COPPHA ĐẤT")
H(2, f"{S}.1. Cơ sở lý thuyết tính lún")
P("Cơ sở lý thuyết tính lún được xây dựng dựa trên TCVN 9362:2026 “Thiết kế nền cho nhà và công trình” (thay thế TCVN 9362:2012), "
  "mục 5.6 “Tính toán nền theo biến dạng”. Độ lún của nền được xác định theo sơ đồ bán không gian biến dạng tuyến tính (5.6.1.6) bằng phương pháp "
  "cộng lún từng lớp (5.6.3.1). Kiểm tra sức chịu tải của đất nền dưới đáy hệ coppha theo cường độ tính toán của đất nền Rd,SLS (5.6.2.1).", align="j")
H(3, f"{S}.1.1. Sơ đồ tính lún")
FIG(fig_scheme(), f"Hình {S}.1. Sơ đồ phân bố ứng suất thẳng đứng trong bán không gian biến dạng tuyến tính (theo Hình 2, TCVN 9362:2026)", 11.5)
LBL("Với:")
for t in ["p – Áp lực trung bình dưới đáy móng do tải trọng ngoại lực (kPa)",
          "σzg,0 – Ứng suất thẳng đứng do trọng lượng bản thân của đất tại đáy móng (kPa), có xét đẩy nổi của nước dưới mực nước ngầm; ký hiệu p_d trong thuyết minh này",
          "σzg – Ứng suất thẳng đứng do trọng lượng bản thân của đất tại độ sâu z kể từ đáy móng (kPa)",
          "σzp – Ứng suất thẳng đứng do tải trọng ngoài tại độ sâu z kể từ đáy móng (kPa)",
          "b, L – Chiều rộng và chiều dài đáy móng (m); d – Chiều sâu đặt móng (m); Hc – Chiều dày tầng chịu nén (m)"]:
    BUL(t)
H(3, f"{S}.1.2. Ứng suất thẳng đứng do tải trọng ngoài")
P("Ứng suất thẳng đứng do tải trọng ngoài tại độ sâu z tính từ đáy móng, theo phương thẳng đứng đi qua tâm đáy móng hình chữ nhật hoặc móng băng (công thức 18):", align="j")
EQ(r"\sigma_{zp}=\alpha\cdot p")
BUL("α – Hệ số lấy theo Bảng 4 của TCVN 9362:2026, phụ thuộc chiều sâu tương đối ξ = 2z/b và tỉ số cạnh η = L/b. Với các giá trị trung gian của ξ và η, α được nội suy tuyến tính; η ≥ 10 lấy cột móng băng.")
BUL("Bảng 4 chỉ cho đến ξ = 12; ngoài phạm vi này bảng tính giữ nguyên α(ξ = 12) – thiên về an toàn.")
EQ(r"\xi=\dfrac{2z}{b}\qquad\eta=\dfrac{L}{b}")
H(3, f"{S}.1.3. Ứng suất do trọng lượng bản thân của đất")
P("Ứng suất hữu hiệu do trọng lượng bản thân của đất trước khi xây dựng tại độ sâu z kể từ mặt đất (công thức 24), phần đất dưới mực nước ngầm tính đẩy nổi γ' = γ − γw:", align="j")
EQ(r"\sigma_{zg}=\sum_{i=1}^{n}\gamma_i\,h_i-u_{(z)}")
P("Ứng suất tại đáy móng σzg,0 (ký hiệu p_d – áp lực thiên nhiên tại đáy móng do trọng lượng đất phía trên). Do hố móng được đào đi, nền được dỡ tải một lượng σzg,0; ứng suất tương ứng với phần đất đã lấy ra tại độ sâu z là (công thức 19):", align="j")
EQ(r"\sigma_{z\gamma}=\alpha\cdot\sigma_{zg,0}")
H(3, f"{S}.1.4. Chiều dày tầng chịu nén")
P("Ranh giới dưới của tầng chịu nén lấy tại độ sâu z = Hc thỏa điều kiện (5.6.3.11):", align="j")
EQ(r"\sigma_{zp}=0{,}5\cdot\sigma_{zg}")
BUL("Chiều dày tầng chịu nén tối thiểu: Hmin = b/2 khi b ≤ 10 m.")
BUL("Nếu ranh giới dưới nằm trong lớp đất có môđun biến dạng E ≤ 7 MPa thì chiều dày tầng chịu nén phải bao gồm lớp này; Hc lấy bằng giá trị lớn nhất giữa độ sâu tới đáy lớp này và độ sâu tại đó σzp = 0,2σzg.")
H(3, f"{S}.1.5. Độ lún nền móng")
P("Độ lún nền móng tính theo phương pháp tổng từng lớp (công thức 17):", align="j")
EQ(r"s=\beta\sum_{i=1}^{n}\dfrac{(\sigma_{zp,i}-\sigma_{z\gamma,i})\,h_i}{E_i}+\beta\sum_{i=1}^{n}\dfrac{\sigma_{z\gamma,i}\,h_i}{E_{e,i}}")
P("Khi áp lực trung bình dưới đáy móng p ≤ σzg,0 (nền chỉ chịu gia tải lại), độ lún tính theo công thức (20):", align="j")
EQ(r"s=\beta\sum_{i=1}^{n}\dfrac{\sigma_{zp,i}\,h_i}{E_{e,i}}")
LBL("Với:")
for t in ["β – Hệ số không thứ nguyên bằng 0,8",
          "n – Số lớp chia theo độ sâu của tầng chịu nén của nền",
          "hi – Chiều dày lớp đất thứ i, lấy không lớn hơn 0,4b",
          "σzp,i, σzγ,i – Ứng suất trung bình trong lớp thứ i, bằng nửa tổng ứng suất tại giới hạn trên và dưới của lớp",
          "Ei – Môđun biến dạng của lớp đất thứ i theo nhánh gia tải",
          "Ee,i – Môđun biến dạng của lớp đất thứ i theo nhánh gia tải lại; khi không có thí nghiệm, công trình cấp C1, C2 cho phép lấy Ee,i = 5Ei"]:
    BUL(t)
H(3, f"{S}.1.6. Cường độ tính toán của đất nền")
P("Áp lực trung bình dưới đáy móng p không được lớn hơn cường độ tính toán của đất nền Rd,SLS (5.6.2.1, công thức 6):", align="j")
EQ(r"R_{d,SLS}=\dfrac{\gamma_{c1}\,\gamma_{c2}}{k}\left[M_\gamma k_z\, b\,\gamma_{II}+M_q\, d_1\,\gamma'_{II}+(M_q-1)\,d_b\,\gamma'_{II}+M_c\,c_{II}\right]")
LBL("Trong đó:")
for t in ["γc1, γc2 – Hệ số điều kiện làm việc, lấy theo Bảng 2",
          "k – Hệ số lấy bằng 1 nếu φ, c xác định bằng thí nghiệm trực tiếp; k = 1,1 nếu lấy từ các bảng của Phụ lục A",
          "Mγ, Mq, Mc – Hệ số theo Bảng 3, phụ thuộc góc ma sát trong φII",
          "kz – Hệ số, kz = 1 khi b < 10 m",
          "b – Chiều rộng đáy móng (m); γII – Dung trọng của đất ngay dưới đáy móng (kN/m³); γ'II – Dung trọng trung bình của đất phía trên đáy móng (kN/m³)",
          "cII – Lực dính đơn vị tính toán của đất ngay dưới đáy móng (kPa)",
          "d1 – Chiều sâu đặt móng (m); db – Chiều sâu tầng hầm (m); φII, cII, γII lấy trung bình gia quyền trong lớp dày z = b/2 dưới đáy móng (5.6.2.4)"]:
    BUL(t)

# ---- địa chất
H(2, f"{S}.2. Thông số địa chất công trình")
P("Thông số địa chất công trình được trình bày trong bảng sau:")
rows = [(i+1, p[0], p[1], fmt(p[2]), fmt(p[3]), fmt(p[4]), fmt(p[5]), fmt(p[6]), (fmt(p[7]) if isinstance(p[7],(int,float)) else "–")) for i, p in enumerate(props)]
TABLE(["STT","Tên lớp","Loại đất","γ","φ","c","SPT TB","E","I_L"], rows, [1.2,1.8,2.0,2.0,1.8,1.8,2.0,1.8,1.6], red=True,
      header2=["","","","kN/m³","độ","kPa","N","MPa","–"])
P("Trong đó:")
p = P("Ei : Môđun biến dạng lớp đất thứ i, có thể tính theo phụ lục E, TCVN 9351:2012. Theo Tassios, Anagnostopoulos: Ei = [a + c(N_SPT + 6)]/10.")
P("I_L : Chỉ số sệt của đất sét (dùng để chọn hệ số γc1 theo Bảng 2). Giá trị trong bảng là giả định, cần thay bằng số liệu của báo cáo khảo sát địa chất.", italic=True)
rows = [(i+1, s[0], s[1], fmt(s[2]), fmt(s[3]), fmt(s[4])) for i, s in enumerate(strat)]
TABLE(["STT","Tên lớp","Loại đất","Cao độ đỉnh lớp","Độ dày lớp","Cao độ đáy lớp"], rows, [1.4,2.2,2.4,3.4,3.0,3.4], header2=["","","","m","m","m"])
P(f"Cao độ mực nước ngầm: {fmt(TT['C10'].value)} m (so với mặt đất tự nhiên).")

# ---- từng cấu kiện
def block(idx, d, intro):
    S2 = f"{S}.{idx}"
    H(2, f"{S2}. Kiểm tra sức chịu tải đất nền và tính lún cho {d['label'].lower()} đặt trực tiếp lên đất")
    H(3, f"{S2}.1. Thông số đầu vào")
    P(intro, align="j")
    KV([("Cao độ mực nước ngầm:","", fmt(d["mnn"]), "m"),
        ("Chiều dài đáy móng:","X=", fmt(d["X"]), "m", "red"),
        ("Chiều rộng đáy móng:","Y=", fmt(d["b"]), "m", "red"),
        ("Chiều cao móng:","H=", fmt(d["H"]), "m", "red"),
        ("Diện tích đáy móng:","F=", fmt(d["F"]), "m²"),
        ("Cao độ đáy móng so với MĐTN:","hf=", fmt(d["hf"]), "m", "red"),
        ("Chiều sâu đáy móng:","Df=", fmt(d["Df"]), "m")])
    H(3, f"{S2}.2. Áp lực tính toán")
    KV([("Áp lực do bê tông cốt thép móng:","p1=", fmt(d["p1"]), "kPa"),
        ("Áp lực do bê tông lót:","p2=", fmt(d["p2"]), "kPa", "red"),
        ("Áp lực do ván khuôn:","p3=", fmt(d["p3"]), "kPa", "red"),
        ("Áp lực do người và dụng cụ thi công:","p4=", fmt(d["p4"]), "kPa", "red"),
        ("Áp lực do đầm rung:","p5=", fmt(d["p5"]), "kPa"),
        ("Áp lực do ngoại lực dưới đáy móng:","p=", fmt(d["p"]), "kPa"),
        ("Áp lực thiên nhiên trong đất tại đáy móng do trọng lượng của đất phía trên:","pd=", fmt(d["pd"]), "kPa"),
        ("Áp lực thêm thẳng đứng trong đất dưới đáy móng p0 = p − pd:","p0=", fmt(d["p0"]), "kPa", "bold")], ws=(8.6,1.8,2.4,1.8))
    H(3, f"{S2}.3. Kiểm tra ổn định đất nền")
    P("Theo 5.6.2.1 TCVN 9362:2026, áp lực dưới đáy móng không được lớn hơn cường độ tính toán của đất nền Rd,SLS tính theo công thức (6):", align="j")
    EQ(r"R_{d,SLS}=\dfrac{\gamma_{c1}\,\gamma_{c2}}{k}\left[M_\gamma k_z\, b\,\gamma_{II}+M_q\, d_1\,\gamma'_{II}+(M_q-1)\,d_b\,\gamma'_{II}+M_c\,c_{II}\right]")
    P("Trong đó:")
    KV([("γc1 : Hệ số điều kiện làm việc (Bảng 2, đất sét, I_L = %s)" % fmt(d["IL"]),"γc1=", fmt(d["gc1"]), ""),
        ("γc2 : Hệ số điều kiện làm việc (sơ đồ kết cấu mềm)","γc2=", fmt(d["gc2"]), ""),
        ("k : Hệ số (φ, c lấy từ bảng Phụ lục A)","k=", fmt(d["k"]), ""),
        ("b : Cạnh bé (bề rộng) của đáy móng","b=", fmt(d["b"]), "m", "hl"),
        ("z : Chiều dày lớp đất tính trung bình dưới đáy móng (z = b/2)","z=", fmt(d["z"]), "m"),
        ("φII : Góc ma sát trong của đất nằm phía dưới đáy móng","φII=", fmt(d["phi"]), "độ"),
        ("Mγ : Hệ số phụ thuộc φII (Bảng 3)","Mγ=", fmt(d["Mg"],3), ""),
        ("Mq : Hệ số phụ thuộc φII (Bảng 3)","Mq=", fmt(d["Mq"],3), ""),
        ("Mc : Hệ số phụ thuộc φII (Bảng 3)","Mc=", fmt(d["Mc"],3), ""),
        ("kz : Hệ số (b < 10 m)","kz=", fmt(d["kz"]), ""),
        ("cII : Lực dính của đất nằm phía dưới đáy móng","cII=", fmt(d["c"]), "kN/m²"),
        ("d1 : Chiều sâu đặt móng tính từ cao độ quy hoạch","d1=", fmt(d["d1"]), "m"),
        ("db : Chiều sâu tầng hầm (không có)","db=", fmt(d["db"]), "m", "hl"),
        ("γII : Dung trọng đất nằm ngay phía dưới đáy móng (đẩy nổi)","γII=", fmt(d["gII"]), "kN/m³"),
        ("γ'II : Dung trọng trung bình đất nằm phía trên đáy móng","γ'II=", fmt(d["gIIp"]), "kN/m³"),
        ("Vậy, cường độ tính toán của đất nền tại đáy móng:","Rd,SLS=", fmt(d["R"]), "kPa", "bold")], ws=(8.6,2.6,2.2,1.7), size=11.5)
    P("Ta có:")
    EQ(rf"p={fmt(d['p']).replace(',','{,}')}\ kPa\ {'<' if d['p'] <= d['R'] else '>'}\ R_{{d,SLS}}={fmt(d['R']).replace(',','{,}')}\ kPa", box=False)
    P("Nhận xét: " + ("Đất nền đảm bảo điều kiện ổn định." if d["p"] <= d["R"] else "Đất nền KHÔNG đảm bảo điều kiện ổn định, cần mở rộng diện tích đáy móng."), bold=True)
    H(3, f"{S2}.4. Kiểm tra lún đất nền")
    P(f"Áp lực thêm thẳng đứng dưới đáy móng: p0 = p − pd = {fmt(d['p0'])} kPa " + ("< 0" if d["p0"] < 0 else "> 0") + ".", align="j")
    if d["p"] <= d["pd"]:
        P("Áp lực do ngoại lực dưới đáy móng nhỏ hơn áp lực thiên nhiên trong đất tại đáy móng do trọng lượng của đất phía trên (p ≤ σzg,0). "
          "Nền không bị gia tải thêm so với trạng thái ban đầu mà chỉ được gia tải lại sau khi đào đất, nên độ lún tính theo công thức (20) với môđun gia tải lại Ee = %s·E." % fmt(TT["C16"].value, 0).replace(",", ""), align="j")
    else:
        P("Áp lực do ngoại lực lớn hơn áp lực thiên nhiên tại đáy móng (p > σzg,0): độ lún tính theo công thức (17).", align="j")
    LBL("Chiều dày tầng chịu nén:")
    KV([("Tỉ số cạnh đáy móng","η = L/b =", fmt(d["eta"]), ""),
        ("Chiều dày lớp chia tối đa (0,4b)","hi,max=", fmt(d["hmax"],3), "m"),
        ("Chiều dày tầng chịu nén tối thiểu (b/2)","Hmin=", fmt(d["Hmin"]), "m"),
        ("Độ sâu có σzp = 0,5σzg","z0,5=", fmt(d["z05"],2), "m"),
        ("Lớp chứa đáy tầng chịu nén tạm tính: E = %s kPa (E ≤ 7 MPa: %s)" % (fmt(d["E"],0), d["soft"]),"","", ""),
        ("Độ sâu có σzp = 0,2σzg","z0,2=", fmt(d["z02"],2), "m"),
        ("Chiều dày tầng chịu nén (gồm hết lớp yếu)","Hc=", fmt(d["Hc"],2), "m", "bold")], ws=(9.0,2.2,2.2,1.6))
    LBL("Bảng tính lún từng lớp:")
    rows = [(r[0], fmt(r[1]), fmt(r[2]), fmt(r[3],3), fmt(r[4]), fmt(r[5],0), fmt(r[6],0), fmt(r[7],4)) for r in d["rows"]]
    TABLE(["Lớp","z trên (m)","z dưới (m)","hi (m)","σzp,i (kPa)","Ei (kPa)","Ee,i (kPa)","Δs (cm)"], rows, [1.2,2.1,2.1,1.9,2.2,2.0,2.2,2.0], size=9.5)
    EQ(rf"s=\beta\sum\dfrac{{\sigma_{{zp,i}}\,h_i}}{{E_{{e,i}}}}={fmt(TT['C15'].value).replace(',','{,}')}\times\sum\dfrac{{\sigma_{{zp,i}}\,h_i}}{{E_{{e,i}}}}={fmt(d['s'],3).replace(',','{,}')}\ cm", box=True)
    P(f"Nhận xét: Độ lún của nền dưới {d['label'].lower()} s = {fmt(d['s'],2)} cm" + (f" ≤ [s]u = {fmt(d['su'],1)} cm." if d["s"] <= d["su"] else f" > [s]u = {fmt(d['su'],1)} cm.") +
      " (Giá trị [s]u là giả định, do thiết kế chọn.)", bold=True)

dam, san = case("Dam"), case("San")
block(3, dam, "Xem hệ coppha dầm là 1 móng băng, chọn dầm có tiết diện lớn nhất để tính lún. Chọn vị trí bất lợi nhất (đáy móng gần mặt đất tự nhiên hơn, giá trị σzg,0 nhỏ hơn) để tính toán.")
block(4, san, "Xem hệ coppha sàn là 1 móng đơn, để thiên về an toàn chọn tiết diện móng đơn bằng đúng tiết diện lớn nhất của 1 tấm ván lớn nhất. Để an toàn, không xét đến khả năng chịu lực của phần dầm sau khi bê tông ninh kết.")
H(2, f"{S}.5. Tổng hợp kết quả")
TABLE(["Hạng mục","p (kPa)","pd (kPa)","Rd,SLS (kPa)","p/Rd,SLS","s (cm)","Kết luận"],
      [(d["label"].title(), fmt(d["p"]), fmt(d["pd"]), fmt(d["R"]), fmt(d["p"]/d["R"],3), fmt(d["s"],2),
        "Đạt" if (d["p"] <= d["R"] and d["s"] <= d["su"]) else "Không đạt") for d in (dam, san)],
      [3.4,2.0,2.0,2.6,2.0,1.8,2.2])
P("Ghi chú: (1) γc1 chọn theo Bảng 2 với chỉ số sệt I_L giả định cho lớp sét dưới đáy móng; (2) k = 1,1; (3) độ lún cho phép [s]u là giá trị giả định, cần do thiết kế xác định.", italic=True)
doc.save(OUT); print("saved", OUT)
