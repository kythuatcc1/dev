"""Rút gọn form thuyết minh CC1 thành mẫu .dotx: giữ bìa, trang ký, đầu/chân trang, mục lục, style; thay chữ cứng bằng token [[...]]."""
import sys, re, copy, zipfile, shutil
from docx import Document
from docx.oxml.ns import qn
from docx.oxml import OxmlElement, parse_xml
from lxml import etree

SRC, OUT_DOCX, OUT_DOTX = sys.argv[1], sys.argv[2], sys.argv[3]
doc = Document(SRC); body = doc.element.body
kids = list(body)
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

def ts(el): return [t for t in el.iter(qn("w:t"))]
def settext(t, s): t.text = s; t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")

# ---- 1. token trong thân văn bản (chỉ phần bìa/trang ký: phần tử 0..35)
def set_para_tokens(p, mapping):
    for t in ts(p):
        if t.text in mapping: settext(t, mapping[t.text])
for i in (24, 30): set_para_tokens(kids[i], {"MD3-1": "[[DU_AN]]"})
for i in (25, 31): set_para_tokens(kids[i], {"Gói thầu chính Dự án MD3-1": "[[GOI_THAU]]"})
for i in (21, 28): set_para_tokens(kids[i], {"BIỆN PHÁP THI CÔNG": "[[TIEU_DE]]", " PHẦN HẦM": ""})
set_para_tokens(kids[12], {"TÍNH TOÁN BIỆN PHÁP THI CÔNG PHẦM HẦM": "[[TIEU_DE_BIA]]"})
# bảng ký: đoạn đầu = nhãn, các đoạn sau = giá trị
keys = {"CHỦ ĐẦU TƯ:": "[[CHU_DAU_TU]]", "TƯ VẤN GIÁM SÁT:": "[[TU_VAN_GS]]", "NHÀ THẦU:": "[[NHA_THAU]]", "ĐƠN VỊ THẨM TRA:": "[[DV_THAM_TRA]]"}
for ti in (32, 34):
    for tc in kids[ti].iter(qn("w:tc")):
        ps = list(tc.iter(qn("w:p")))
        label = "".join(t.text or "" for t in ts(ps[0])).strip()
        if label in keys:
            done = False
            for p in ps[1:]:
                tt = ts(p)
                if not done and any((t.text or "").strip() for t in tt):
                    first = True
                    for t in tt:
                        if first and (t.text or "").strip(): settext(t, keys[label]); first = False
                        else: settext(t, "")
                    done = True
                else:
                    for t in tt: settext(t, "")
# ---- 2. token trong đầu trang
hdr_map = {"Dự án: MD3-1": "Dự án: [[DU_AN]]", "Gói thầu chính Dự án MD3-1": "[[GOI_THAU]]",
           "Hạng mục: Thuyết minh ": "Hạng mục: [[HANG_MUC]]", "tính toán biện pháp thi công phần hầm": "",
           "HỒ SƠ": "[[TRANG_THAI]]", " THẨM TRA": ""}
for part in doc.part.package.iter_parts():
    if str(part.partname).startswith("/word/header"):
        root = part.element if hasattr(part, "element") else None
        if root is None: continue
        for t in root.iter(qn("w:t")):
            if t.text in hdr_map: settext(t, hdr_map[t.text])

# ---- 3. cắt nội dung: giữ 0..36 (đến chữ MỤC LỤC), bỏ phần còn lại, dựng lại mục lục
sect_first = kids[15].find(".//" + qn("w:sectPr"))
sect_mid = kids[284].find(".//" + qn("w:sectPr"))
new_sect = copy.deepcopy(sect_mid)
for tag in ("w:titlePg",):
    for e in new_sect.findall(qn(tag)): new_sect.remove(e)
for e in new_sect.findall(qn("w:footerReference")): new_sect.remove(e)
fr = copy.deepcopy(sect_first.find(qn("w:footerReference")))
hr = new_sect.find(qn("w:headerReference")); hr.addnext(fr)
for el in kids[37:]: body.remove(el)

def mk(xml): return parse_xml(xml)
NS = f'xmlns:w="{W}"'
toc = mk(f'<w:p {NS}><w:pPr><w:pStyle w:val="TOC1"/></w:pPr>'
         '<w:r><w:fldChar w:fldCharType="begin"/></w:r>'
         '<w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\z \\u </w:instrText></w:r>'
         '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
         '<w:r><w:t>(Mục lục sẽ được cập nhật khi xuất thuyết minh)</w:t></w:r>'
         '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>')
pb = mk(f'<w:p {NS}><w:r><w:br w:type="page"/></w:r></w:p>')
bm = mk(f'<w:p {NS}><w:pPr><w:pStyle w:val="APTextVN"/></w:pPr><w:bookmarkStart w:id="9001" w:name="NOI_DUNG"/><w:bookmarkEnd w:id="9001"/></w:p>')
for e in (toc, pb, bm): body.append(e)
body.append(new_sect)

# ---- 4. style bổ sung cho VBA
styles = doc.styles.element
def add_style(xml): styles.append(mk(xml))
add_style(f'<w:style {NS} w:type="paragraph" w:customStyle="1" w:styleId="CC1Bullet"><w:name w:val="CC1 Bullet"/><w:basedOn w:val="APTextVN"/><w:qFormat/>'
          '<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:before="120" w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:style>')
add_style(f'<w:style {NS} w:type="paragraph" w:customStyle="1" w:styleId="CC1Eq"><w:name w:val="CC1 Cong thuc"/><w:basedOn w:val="Normal"/><w:qFormat/>'
          '<w:pPr><w:keepLines/><w:spacing w:before="120" w:after="120" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr></w:style>')
add_style(f'<w:style {NS} w:type="paragraph" w:customStyle="1" w:styleId="CC1Tbl"><w:name w:val="CC1 Bang"/><w:basedOn w:val="Normal"/><w:qFormat/>'
          '<w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr><w:rPr><w:sz w:val="22"/></w:rPr></w:style>')
add_style(f'<w:style {NS} w:type="paragraph" w:customStyle="1" w:styleId="CC1TblTitle"><w:name w:val="CC1 Bang tieu de"/><w:basedOn w:val="CC1Tbl"/><w:qFormat/>'
          '<w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:bCs/><w:color w:val="C00000"/></w:rPr></w:style>')

# ---- 5. bỏ quan hệ không còn dùng (ảnh, OLE, đầu/chân trang thừa) để file nhỏ
part = doc.part
xml_all = etree.tostring(body).decode()
for p in part.package.iter_parts():
    if str(p.partname).startswith(("/word/header", "/word/footer")) and hasattr(p, "element"):
        xml_all += etree.tostring(p.element).decode()
used = set(re.findall(r'r:(?:id|embed|link|pict)="(rId\d+)"', xml_all))
for rid, rel in list(part.rels.items()):
    if rel.reltype.endswith(("/image", "/oleObject", "/header", "/footer")) and rid not in used:
        del part.rels[rid]
doc.save(OUT_DOCX)

# ---- 6. .dotx = đổi content-type
zin = zipfile.ZipFile(OUT_DOCX); zout = zipfile.ZipFile(OUT_DOTX, "w", zipfile.ZIP_DEFLATED)
for it in zin.infolist():
    data = zin.read(it.filename)
    if it.filename == "[Content_Types].xml":
        data = data.replace(b"wordprocessingml.document.main+xml", b"wordprocessingml.template.main+xml")
    zout.writestr(it, data)
zout.close(); zin.close()
print("ok", OUT_DOCX, OUT_DOTX)
