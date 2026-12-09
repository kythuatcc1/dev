# -*- coding: utf-8 -*-
"""Sinh workbook kiểm tra thép dầm (TCVN 5574:2018) kết nối ETABS."""
import re, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as CL
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule

OUT = sys.argv[1] if len(sys.argv) > 1 else "Kiem_tra_dam_ETABS.xlsx"
FIRST, NROWS = 10, 600
LAST = FIRST + NROWS - 1
MAXROWS = 3000                      # VBA tu mo rong toi da
LASTX = FIRST + MAXROWS - 1

# ---------- màu / kiểu ----------
GREEN_T, GREEN_H, GREEN_S = "A9D08E", "C6E0B4", "E2EFDA"
F = "Arial"
f_norm = Font(name=F, size=10)
f_bold = Font(name=F, size=10, bold=True)
f_in = Font(name=F, size=10, color="0000FF")
f_title = Font(name=F, size=14, bold=True)
f_red = Font(name=F, size=10, bold=True, color="FF0000")
fill = lambda c: PatternFill("solid", fgColor=c)
thin = Side(style="thin", color="7F7F7F")
box = Border(left=thin, right=thin, top=thin, bottom=thin)
ctr = Alignment(horizontal="center", vertical="center", wrap_text=True)
lft = Alignment(horizontal="left", vertical="center", wrap_text=True)
IN_FILL = fill("FFF2CC")

wb = Workbook()
wsH = wb.active; wsH.title = "HuongDan"
wsC = wb.create_sheet("CauHinh")
wsM = wb.create_sheet("BangVatLieu")
wsE = wb.create_sheet("ETABS_Data")
wsK = wb.create_sheet("KiemTra")
wsT = wb.create_sheet("TinhToan")
wsD = wb.create_sheet("ChiTiet")
wsN = wb.create_sheet("TenDam")
wb.move_sheet("KiemTra", offset=-3)   # KiemTra ngay sau HuongDan? sắp lại bên dưới
wb._sheets = [wsH, wsC, wsN, wsK, wsD, wsE, wsT, wsM]

# =====================================================================
# BangVatLieu
# =====================================================================
wsM["A1"] = "BẢNG CƯỜNG ĐỘ VẬT LIỆU (MPa)"; wsM["A1"].font = f_title
wsM["A2"] = ("Nguồn: TCVN 5574:2018 (bê tông) và TCVN 1651-2:2018 / TCVN 5574:2018 (cốt thép). "
             "Các giá trị B25, B30, CB400-V, CB500-V khớp hình mẫu; các cấp còn lại CẦN ĐỐI CHIẾU với bảng gốc trước khi dùng.")
wsM["A2"].font = f_red; wsM["A2"].alignment = lft; wsM.merge_cells("A2:I2"); wsM.row_dimensions[2].height = 30
hdr = ["Cấp bê tông", "Rb", "Rbt", "Rb,ser", "Rbt,ser", "Eb"]
conc = [("B15",8.5,0.75,11.0,1.10,24000),("B20",11.5,0.90,15.0,1.35,27500),("B25",14.5,1.05,18.5,1.55,30000),
        ("B30",17.0,1.15,22.0,1.75,32500),("B35",19.5,1.30,25.5,1.95,34500),("B40",22.0,1.40,29.0,2.10,36000),
        ("B45",25.0,1.45,32.0,2.25,37000),("B50",27.5,1.55,36.0,2.45,38000),("B55",30.0,1.60,39.5,2.60,39000),
        ("B60",33.0,1.65,43.0,2.75,39500)]
for j,h in enumerate(hdr): 
    c = wsM.cell(4, 1+j, h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i,row in enumerate(conc):
    for j,v in enumerate(row):
        c = wsM.cell(5+i, 1+j, v); c.font=f_in; c.border=box; c.alignment=ctr
CONC_RNG = "BangVatLieu!$A$5:$A$14"
hdr2 = ["Loại thép", "Rs", "Rsc", "Rsw", "Rs,ser"]
steel = [("CB240-T",210,210,170,240),("CB300-V",260,260,210,300),("CB400-V",350,350,280,400),("CB500-V",435,400,300,500)]
for j,h in enumerate(hdr2):
    c = wsM.cell(17, 1+j, h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i,row in enumerate(steel):
    for j,v in enumerate(row):
        c = wsM.cell(18+i, 1+j, v); c.font=f_in; c.border=box; c.alignment=ctr
STEEL_RNG = "BangVatLieu!$A$18:$A$21"
for col in "ABCDEF": wsM.column_dimensions[col].width = 14

# =====================================================================
# CauHinh
# =====================================================================
wsC["B1"] = "CẤU HÌNH VẬT LIỆU – THAM SỐ – TỔ HỢP TẢI TRỌNG"; wsC["B1"].font = f_title
wsC.merge_cells("B1:F1")
names = {}
def sec(r, text):
    c = wsC.cell(r, 2, text); c.font = f_bold; c.fill = fill(GREEN_T)
    for j in range(2, 7): wsC.cell(r, j).fill = fill(GREEN_T)
def item(r, name, label, sym, val, unit, note="", inp=True, fmt=None):
    wsC.cell(r,2,label).font = f_norm
    wsC.cell(r,3,sym).font = f_norm; wsC.cell(r,3).alignment = ctr
    c = wsC.cell(r,4,val); c.font = f_in if inp else f_norm; c.border = box; c.alignment = ctr
    if inp: c.fill = IN_FILL
    if fmt: c.number_format = fmt
    wsC.cell(r,5,unit).font = f_norm
    n = wsC.cell(r,6,note); n.font = Font(name=F,size=9,italic=True,color="595959"); n.alignment = lft
    if name:
        wb.defined_names[name] = DefinedName(name, attr_text=f"CauHinh!$D${r}")
        names[name] = f"CauHinh!$D${r}"

r = 3; sec(r, "1. VẬT LIỆU")
item(4,"", "Cấp độ bền bê tông","","B25","","Chọn trong danh sách"); 
dv = DataValidation(type="list", formula1=f"={CONC_RNG}", allow_blank=False); wsC.add_data_validation(dv); dv.add("D4")
item(5,"", "Thép dọc","","CB500-V","","Chọn trong danh sách")
item(6,"", "Thép đai","","CB400-V","","Chọn trong danh sách")
dv2 = DataValidation(type="list", formula1=f"={STEEL_RNG}", allow_blank=False); wsC.add_data_validation(dv2); dv2.add("D5"); dv2.add("D6")
cm = lambda col: f"MATCH($D$4,BangVatLieu!$A$5:$A$14,0)"
item(7,"k_gb","Hệ số điều kiện làm việc của bê tông","γb",1.0,"","Image mẫu: γb = 1")
item(8,"k_Rb","Cường độ chịu nén tính toán","Rb","=k_gb*INDEX(BangVatLieu!$B$5:$B$14,MATCH($D$4,BangVatLieu!$A$5:$A$14,0))","MPa","",False,"0.0")
item(9,"k_Rbt","Cường độ chịu kéo tính toán","Rbt","=k_gb*INDEX(BangVatLieu!$C$5:$C$14,MATCH($D$4,BangVatLieu!$A$5:$A$14,0))","MPa","",False,"0.00")
item(10,"k_Rbser","Cường độ chịu nén tiêu chuẩn","Rb,ser","=INDEX(BangVatLieu!$D$5:$D$14,MATCH($D$4,BangVatLieu!$A$5:$A$14,0))","MPa","",False,"0.0")
item(11,"k_Rbtser","Cường độ chịu kéo tiêu chuẩn","Rbt,ser","=INDEX(BangVatLieu!$E$5:$E$14,MATCH($D$4,BangVatLieu!$A$5:$A$14,0))","MPa","",False,"0.00")
item(12,"k_Eb","Mô đun đàn hồi bê tông","Eb","=INDEX(BangVatLieu!$F$5:$F$14,MATCH($D$4,BangVatLieu!$A$5:$A$14,0))","MPa","",False,"#,##0")
item(13,"k_Rs","Cường độ chịu kéo thép dọc","Rs","=INDEX(BangVatLieu!$B$18:$B$21,MATCH($D$5,BangVatLieu!$A$18:$A$21,0))","MPa","",False,"0")
item(14,"k_Rsc","Cường độ chịu nén thép dọc","Rsc","=INDEX(BangVatLieu!$C$18:$C$21,MATCH($D$5,BangVatLieu!$A$18:$A$21,0))","MPa","",False,"0")
item(15,"k_Rsw","Cường độ chịu cắt cốt đai","Rsw","=INDEX(BangVatLieu!$D$18:$D$21,MATCH($D$6,BangVatLieu!$A$18:$A$21,0))","MPa","",False,"0")
item(16,"k_Es","Mô đun đàn hồi thép","Es",200000,"MPa","")
sec(18,"2. HỆ SỐ GIỚI HẠN CHỊU UỐN")
item(19,"k_eb2","Biến dạng cực hạn bê tông nén","εb2",0.0035,"","TCVN 5574:2018 mục 8.1.2: εb2 = 0,0035. Hình mẫu cho ξR=0,527 (khác 0,493) -> cần anh xác nhận cách tính",True,"0.0000")
item(20,"k_xiR","Chiều cao vùng nén tương đối giới hạn","ξR","=0.8/(1+(k_Rs/k_Es)/k_eb2)","","ξR = 0,8 / (1 + εs,el/εb2), εs,el = Rs/Es",False,"0.000")
item(21,"k_aR","Hệ số αR","αR","=k_xiR*(1-0.5*k_xiR)","","",False,"0.000")
item(22,"k_mumax","Hàm lượng cốt thép tối đa (tham khảo)","μmax","=k_xiR*k_Rb/k_Rs","","μmax = ξR·Rb/Rs",False,"0.00%")
item(23,"k_mumin","Hàm lượng cốt thép tối thiểu","μmin",0.001,"","0,1% (bố trí thép tối thiểu) – điều chỉnh nếu thiết kế yêu cầu khác",True,"0.00%")
sec(25,"3. HÌNH HỌC BỐ TRÍ THÉP")
item(26,"k_c0","Lớp bê tông bảo vệ tính đến mép cốt đai","c0",35,"mm","Với c0=35, đai Ø10, thép Ø18 -> a = 54 mm (khớp hình mẫu)")
item(27,"k_sg","Khoảng hở giữa các lớp thép dọc","sg",25,"mm","≥ max(d, 25 mm)")
sec(29,"4. CHỊU CẮT")
item(30,"k_phib2","Hệ số φb2 (bê tông nặng)","φb2",1.5,"","TCVN 5574:2018 mục 8.1.3 – cần đối chiếu")
item(31,"k_phisw","Hệ số φsw","φsw",0.75,"","TCVN 5574:2018 mục 8.1.3 – cần đối chiếu")
item(32,"k_phib3","Hệ số Qb,min = φb3·Rbt·b·h0","φb3",0.5,"","Cần đối chiếu; một số bản dùng 0,6")
sec(34,"5. VẾT NỨT VÀ ĐỘ VÕNG (TCVN 5574:2018 mục 8.2)")
item(35,"k_lim1","Bề rộng vết nứt cho phép ngắn hạn","[acrc1]",0.4,"mm","Hình mẫu: 0,4 mm",True,"0.0")
item(36,"k_lim2","Bề rộng vết nứt cho phép dài hạn","[acrc2]",0.3,"mm","Hình mẫu: 0,3 mm",True,"0.0")
item(37,"k_eps1","εb1,red tác dụng ngắn hạn","εb1,red",0.0015,"","Độ ẩm 40–75% (hình mẫu)",True,"0.0000")
item(38,"k_eps2","εb1,red tác dụng dài hạn","εb1,red",0.0028,"","Độ ẩm 40–75% (hình mẫu)",True,"0.0000")
item(39,"k_alS","α = Es/Eb,red ngắn hạn","αs1","=k_Es/(k_Rbser/k_eps1)","","Eb,red = Rb,ser/εb1,red",False,"0.00")
item(40,"k_alL","α = Es/Eb,red dài hạn","αs1","=k_Es/(k_Rbser/k_eps2)","","",False,"0.00")
item(41,"k_phibcr","Hệ số từ biến φb,cr","φb,cr",2.3,"","Hình mẫu: 2,3 (độ ẩm 40–75%)")
item(42,"k_gam","Hệ số biến dạng dẻo bê tông vùng kéo","γ",1.3,"","Hình mẫu: 1,3 (tiết diện chữ nhật)")
item(43,"k_phi2","φ2 (thép gân)","φ2",0.5,"","")
item(44,"k_phi3","φ3 (cấu kiện chịu uốn)","φ3",1.0,"","")
item(45,"k_phi1L","φ1 (tải dài hạn)","φ1",1.4,"","φ1 = 1,0 cho tải ngắn hạn")
item(46,"k_s","Hệ số sơ đồ tính độ võng","s",5/48,"","5/48 = dầm đơn tải phân bố đều; dầm liên tục lấy ~1/10 (gần đúng)",True,"0.0000")
item(47,"k_fratio","Độ võng giới hạn [f] = L / n","n",250,"","Điều chỉnh theo bảng độ võng giới hạn của dự án")
sec(49,"6. LẤY NỘI LỰC TỪ ETABS")
item(50,"k_cface","Khoảng cách mặt cắt tính đến đầu dầm (mép gối)","c",0,"mm","0 = lấy tại đầu dầm. Nhập nửa bề rộng cột nếu cần lấy tại mép cột")
item(51,"","Vùng 'Mid' (giữa nhịp)","","L/3 – 2L/3","","Mid = bao nội lực trong 1/3 giữa nhịp")
item(52,"k_py","Lệnh chạy Python (cầu nối ETABS)","","py -3","","Cài 1 lần: Cai_Python.bat (pip install comtypes). Có thể nhập đường dẫn python.exe đầy đủ")
sec(53,"7. DANH SÁCH TỔ HỢP TẢI TRỌNG (bấm 'Nạp combo' rồi đánh dấu x)")
for j,h in enumerate(["Tên combo ETABS","CD: cường độ (uốn, cắt)","NH: tiêu chuẩn ngắn hạn","DH: tiêu chuẩn dài hạn"]):
    c = wsC.cell(54,2+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i in range(60):
    for j in range(4):
        c = wsC.cell(55+i,2+j); c.border = box; c.font = f_in; c.alignment = ctr if j else lft
        if j: c.fill = IN_FILL
dvx = DataValidation(type="list", formula1='"x"', allow_blank=True, showErrorMessage=False); wsC.add_data_validation(dvx); dvx.add("C55:E114")
wsC.conditional_formatting.add("C55:E114", CellIsRule(operator="equal", formula=['"x"'], fill=PatternFill("solid", bgColor="A9D08E", fgColor="A9D08E"), font=Font(name=F,bold=True)))
wsC["B53"].value = "7. DANH SÁCH TỔ HỢP TẢI TRỌNG (bấm '2. Nạp combo', rồi NHẤP ĐÚP vào ô CD/NH/DH để đánh dấu x)"
wsC.column_dimensions["A"].width = 2
wsC.column_dimensions["B"].width = 46; wsC.column_dimensions["C"].width = 22
wsC.column_dimensions["D"].width = 22; wsC.column_dimensions["E"].width = 22; wsC.column_dimensions["F"].width = 78
wsC.freeze_panes = "A3"

# =====================================================================
# Định nghĩa cột KiemTra / ETABS_Data / TinhToan
# =====================================================================
kcols = {}
klist = ["name","etabs","b","h","pos","aT","aB","MT","AsTr","txtT","AsT","FsT","ckT","MB","AsBr","txtB","AsB","FsB","ckB",
         "Q","nsw","dsw","sw","Qu","ckQ","Mnh","Mdh","anh","adh","ckC","f","fl","ckF","res","_","n1T","d1T","n2T","d2T","n3T","d3T","n1B","d1B","n2B","d2B","n3B","d3B"]
for i,n in enumerate(klist): kcols[n] = CL(i+1)
ecols = {n: CL(i+1) for i,n in enumerate(["story","name","b","h","L","pos","Mmin","Mmax","Q","nhmin","nhmax","dhmin","dhmax","uniq"])}

tdefs = []   # (name, header, template)
def add(name, header, tpl, fmt="0.00"): tdefs.append((name, header, tpl, fmt))

add("v","Hợp lệ","IF(OR({K:etabs}=\"\",{E:b}=\"\"),0,1)","0")
add("bw","b (mm)","{E:b}","0")
add("hh","h (mm)","{E:h}","0")
add("LL","L (mm)","N({E:L})","0")
add("dsw","đai Ø (mm)","N({K:dsw})","0")
for X in "TB":
    for i in "123":
        add(f"A{i}{X}",f"As lớp {i} {X} (mm²)",f"PI()/4*N({{K:n{i}{X}}})*N({{K:d{i}{X}}})^2","0.0")
    add(f"As{X}",f"As {X} (mm²)",f"[A1{X}]+[A2{X}]+[A3{X}]","0.0")
    add(f"y{X}",f"y trọng tâm {X} (mm)",
        f"IF([As{X}]=0,0,([A1{X}]*(k_c0+[dsw]+N({{K:d1{X}}})/2)+[A2{X}]*(k_c0+[dsw]+N({{K:d1{X}}})+k_sg+N({{K:d2{X}}})/2)"
        f"+[A3{X}]*(k_c0+[dsw]+N({{K:d1{X}}})+k_sg+N({{K:d2{X}}})+k_sg+N({{K:d3{X}}})/2))/[As{X}])","0.0")
    add(f"ye{X}",f"a {X} (mm)",f"IF([As{X}]>0,[y{X}],k_c0+[dsw]+10)","0.0")
    add(f"ds{X}",f"ds {X} (mm)",
        f"IF(N({{K:n1{X}}})*N({{K:d1{X}}})+N({{K:n2{X}}})*N({{K:d2{X}}})+N({{K:n3{X}}})*N({{K:d3{X}}})=0,20,"
        f"(N({{K:n1{X}}})*N({{K:d1{X}}})^2+N({{K:n2{X}}})*N({{K:d2{X}}})^2+N({{K:n3{X}}})*N({{K:d3{X}}})^2)/"
        f"(N({{K:n1{X}}})*N({{K:d1{X}}})+N({{K:n2{X}}})*N({{K:d2{X}}})+N({{K:n3{X}}})*N({{K:d3{X}}})))","0.0")
# --- uốn
for X,Y in (("T","B"),("B","T")):
    if X=="T": add(f"Mf{X}","|M| mặt trên (kNm)","ABS(MIN({E:Mmin},0))","0.0")
    else:      add(f"Mf{X}","M mặt dưới (kNm)","MAX({E:Mmax},0)","0.0")
    add(f"h0{X}",f"h0 {X} (mm)",f"[hh]-[ye{X}]","0.0")
    add(f"ap{X}",f"a' {X} (mm)",f"[ye{Y}]","0.0")
    add(f"Ac{X}",f"A's {X} (mm²)",f"[As{Y}]","0.0")
    add(f"am{X}",f"αm {X}",f"MAX([Mf{X}]*1E6-k_Rsc*[Ac{X}]*([h0{X}]-[ap{X}]),0)/(k_Rb*[bw]*[h0{X}]^2)","0.000")
    add(f"xi{X}",f"ξ {X}",f"IF([am{X}]>k_aR,\"NG\",1-SQRT(1-2*[am{X}]))","0.000")
    add(f"Req{X}",f"As yêu cầu {X} (mm²)",
        f"IF([Mf{X}]<=0,0,IF([am{X}]>k_aR,\"NG\",IF(AND([Ac{X}]>0,[xi{X}]*[h0{X}]<2*[ap{X}]),[Mf{X}]*1E6/(k_Rs*([h0{X}]-[ap{X}])),"
        f"([xi{X}]*k_Rb*[bw]*[h0{X}]+k_Rsc*[Ac{X}])/k_Rs)))","0.0")
    add(f"mu{X}",f"μ {X}",f"[As{X}]/([bw]*[h0{X}])","0.00%")
    add(f"ck{X}",f"Kiểm tra uốn {X}",
        f"IF(AND([Mf{X}]=0,[As{X}]=0),\"-\",IF([Req{X}]=\"NG\",\"NG\",IF(AND([As{X}]>=[Req{X}],OR([Mf{X}]=0,[As{X}]>=k_mumin*[bw]*[h0{X}])),\"OK\",\"NG\")))","@")
# --- cắt
add("Qv","|Q| (kN)","ABS({E:Q})","0.0")
add("h0v","h0 cắt (mm)","[hh]-MAX([yeT],[yeB])","0.0")
add("Asw","Asw (mm²)","N({K:nsw})*PI()*N({K:dsw})^2/4","0.0")
add("qsw","qsw (N/mm)","IF(N({K:sw})=0,0,k_Rsw*[Asw]/{K:sw})","0.0")
add("Mb","Mb = φb2·Rbt·b·h0² (N.mm)","k_phib2*k_Rbt*[bw]*[h0v]^2","0.00E+00")
add("cst","c* (mm)","IF([qsw]=0,0,SQRT([Mb]/(k_phisw*[qsw])))","0")
add("cc","c (mm)","MIN(MAX([cst],[h0v]),2*[h0v])","0")
add("Qb","Qb (N)","MIN(MAX([Mb]/[cc],k_phib3*k_Rbt*[bw]*[h0v]),2.5*k_Rbt*[bw]*[h0v])","0")
add("Qsw","Qsw (N)","k_phisw*[qsw]*[cc]","0")
add("QuS","Qb+Qsw (kN)","([Qb]+[Qsw])/1000","0.0")
add("strut","0,3·Rb·b·h0 (kN)","0.3*k_Rb*[bw]*[h0v]/1000","0.0")
add("Qcap","Qu = min (kN)","MIN([QuS],[strut])","0.0")
add("smax","s max (mm)","IF(OR({K:pos}=\"Start\",{K:pos}=\"End\"),IF([hh]<=450,MIN([hh]/2,150),MIN([hh]/3,500)),IF([hh]>300,MIN(0.75*[hh],500),500))","0")
add("ckQ","Kiểm tra cắt","IF([qsw]=0,\"NG\",IF(AND([Qv]<=[Qcap],N({K:sw})<=[smax],[qsw]>=0.25*k_Rbt*[bw]),\"OK\",\"NG\"))","@")
# --- nứt
for X,Y in (("T","B"),("B","T")):
    if X=="T":
        add("mnT","Mnh mặt trên (kNm)","ABS(MIN({E:nhmin},0))","0.0"); add("mdT","Mdh mặt trên (kNm)","ABS(MIN({E:dhmin},0))","0.0")
    else:
        add("mnB","Mnh mặt dưới (kNm)","MAX({E:nhmax},0)","0.0"); add("mdB","Mdh mặt dưới (kNm)","MAX({E:dhmax},0)","0.0")
    add(f"yc{X}",f"yc {X} (mm)",f"([bw]*[hh]^2/2+k_Es/k_Eb*([As{X}]*[h0{X}]+[As{Y}]*[ap{X}]))/([bw]*[hh]+k_Es/k_Eb*([As{X}]+[As{Y}]))","0.0")
    add(f"Ir{X}",f"Ired {X} (mm4)",f"[bw]*[hh]^3/12+[bw]*[hh]*([yc{X}]-[hh]/2)^2+k_Es/k_Eb*([As{X}]*([h0{X}]-[yc{X}])^2+[As{Y}]*([yc{X}]-[ap{X}])^2)","0.00E+00")
    add(f"Mcr{X}",f"Mcrc {X} (kNm)",f"k_gam*k_Rbtser*[Ir{X}]/([hh]-[yc{X}])/1E6","0.0")
    add(f"ht{X}",f"ht {X} (mm)",f"MIN(0.5*[hh],MAX(2*[ye{X}],[hh]-[yc{X}]))","0.0")
    add(f"ls{X}",f"ls {X} (mm)",f"IF([As{X}]=0,0,MIN(MAX(0.5*[bw]*[ht{X}]/[As{X}]*[ds{X}],10*[ds{X}],100),40*[ds{X}],400))","0")
    for tag,al in (("s","k_alS"),("l","k_alL")):
        add(f"x{tag}{X}",f"x {tag} {X} (mm)",
            f"(-{al}*([As{X}]+[As{Y}])+SQRT(({al}*([As{X}]+[As{Y}]))^2+2*[bw]*{al}*([As{X}]*[h0{X}]+[As{Y}]*[ap{X}])))/[bw]","0.0")
        add(f"Ic{tag}{X}",f"Icr {tag} {X} (mm4)",
            f"[bw]*[x{tag}{X}]^3/3+{al}*([As{X}]*([h0{X}]-[x{tag}{X}])^2+[As{Y}]*([x{tag}{X}]-[ap{X}])^2)","0.00E+00")
    def ac(M, tag, al, phi):
        psi = f"MIN(1,MAX(0.2,1-0.8*[Mcr{X}]/[{M}{X}]))"
        return (f"IF([{M}{X}]<=[Mcr{X}],0,IF([As{X}]=0,9.99,{phi}*k_phi2*k_phi3*{psi}*"
                f"({al}*[{M}{X}]*1E6*([h0{X}]-[x{tag}{X}])/[Ic{tag}{X}])/k_Es*[ls{X}]))")
    add(f"a1{X}",f"a1 {X} (mm)",ac("mn","s","k_alS","1"),"0.000")
    add(f"a2{X}",f"a2 {X} (mm)",ac("md","s","k_alS","1"),"0.000")
    add(f"a3{X}",f"a3 {X} (mm)",ac("md","l","k_alL","k_phi1L"),"0.000")
    add(f"anh{X}",f"acrc ngắn hạn {X} (mm)",f"MAX([a1{X}]-[a2{X}]+[a3{X}],0)","0.000")
    add(f"adh{X}",f"acrc dài hạn {X} (mm)",f"[a3{X}]","0.000")
add("anhM","acrc ngắn hạn max","MAX([anhT],[anhB])","0.000")
add("adhM","acrc dài hạn max","MAX([adhT],[adhB])","0.000")
add("ckC","Kiểm tra nứt","IF(AND([anhM]=0,[adhM]=0),\"No-Crack\",IF(AND([anhM]<=k_lim1,[adhM]<=k_lim2),\"Ok\",\"NG\"))","@")
# --- võng
add("B1","B1 (N.mm²)","IF([mnB]<=[McrB],0.85*k_Eb*[IrB],(k_Rbser/k_eps1)*[IcsB])","0.00E+00")
add("B2","B2 (N.mm²)","IF([mdB]<=[McrB],0.85*k_Eb*[IrB],(k_Rbser/k_eps1)*[IcsB])","0.00E+00")
add("B3","B3 (N.mm²)","IF([mdB]<=[McrB],0.85*k_Eb*[IrB]/(1+k_phibcr),(k_Rbser/k_eps2)*[IclB])","0.00E+00")
add("curv","1/r (1/mm)","[mnB]*1E6/[B1]-[mdB]*1E6/[B2]+[mdB]*1E6/[B3]","0.00E+00")
add("fdef","f (mm)","IF(OR({K:pos}<>\"Mid\",[AsB]=0,[LL]=0),\"\",MAX(k_s*[LL]^2*[curv],0))","0.0")
add("flim","[f] (mm)","IF([LL]=0,\"\",[LL]/k_fratio)","0.0")
add("ckF","Kiểm tra võng","IF([fdef]=\"\",\"-\",IF([fdef]<=[flim],\"OK\",\"NG\"))","@")
add("res","Kết luận","IF(OR([ckT]=\"NG\",[ckB]=\"NG\",[ckQ]=\"NG\",[ckC]=\"NG\",[ckF]=\"NG\"),\"NG\",\"OK\")","@")
tcols = {d[0]: CL(i+1) for i,d in enumerate(tdefs)}

tok = re.compile(r"\[(\w+)\]|\{K:(\w+)\}|\{E:(\w+)\}")
def resolve(tpl, r, here):
    def rep(m):
        if m.group(1):
            c = tcols[m.group(1)]; return f"{c}{r}" if here=="T" else f"TinhToan!{c}{r}"
        if m.group(2):
            c = kcols[m.group(2)]; return f"{c}{r}" if here=="K" else f"KiemTra!{c}{r}"
        c = ecols[m.group(3)]; return f"ETABS_Data!{c}{r}"
    return tok.sub(rep, tpl)

# =====================================================================
# TinhToan
# =====================================================================
wsT["A1"] = "BẢNG TÍNH TRUNG GIAN (công thức – không nhập tay)"; wsT["A1"].font = f_title
wsT["A2"] = "Mỗi hàng ứng với một hàng của sheet KiemTra. Hậu tố T = mặt trên (mô men âm), B = mặt dưới (mô men dương). Đơn vị: mm, N, MPa, kNm, kN."
wsT["A2"].font = f_norm
for i,(n,h,tpl,fmt) in enumerate(tdefs):
    c = wsT.cell(9, i+1, h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
    wsT.cell(8, i+1, n).font = Font(name=F,size=8,italic=True,color="7F7F7F")
    wsT.column_dimensions[CL(i+1)].width = 13
    for rr in range(FIRST, LAST+1):
        body = resolve(tpl, rr, "T")
        fx = "="+body if n=="v" else f'=IF({tcols["v"]}{rr}=0,"",{body})'
        cc = wsT.cell(rr, i+1, fx); cc.font = f_norm; cc.number_format = fmt
wsT.row_dimensions[9].height = 42
wsT.freeze_panes = "B10"

# =====================================================================
# ETABS_Data
# =====================================================================
wsE["A1"] = "DỮ LIỆU ĐỌC TỪ ETABS (macro ghi vào đây – có thể sửa tay)"; wsE["A1"].font = f_title
wsE["A2"] = "Đơn vị: b, h, L (mm); mô men (kNm); lực cắt (kN). M âm = căng thớ trên; M dương = căng thớ dưới. Hàng 10-12 là SỐ LIỆU MINH HOẠ lấy theo hình 3 – xoá khi dùng thật."
wsE["A2"].font = f_red
eh = {"story":"Tầng","name":"Dầm ETABS","b":"b (mm)","h":"h (mm)","L":"L (mm)","pos":"Vị trí","Mmin":"M min CD (kNm)","Mmax":"M max CD (kNm)",
      "Q":"Q max CD (kN)","nhmin":"M min NH (kNm)","nhmax":"M max NH (kNm)","dhmin":"M min DH (kNm)","dhmax":"M max DH (kNm)","uniq":"Khoá (Tên|Vị trí)"}
for n,L in ecols.items():
    c = wsE[f"{L}9"]; c.value = eh[n]; c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
    wsE.column_dimensions[L].width = 15
wsE.row_dimensions[9].height = 32
ex = [  # story,name,b,h,L,pos,Mmin,Mmax,Q,nhmin,nhmax,dhmin,dhmax
 ("B1","B201",500,500,6000,"Start",-82,0,-50,-71,0,-53,0),
 ("B1","B201",500,500,6000,"Mid",-21,14,-37,-18,11,-11,7),
 ("B1","B201",500,500,6000,"End",-8,1,27,-7,9,-12,0)]
for i in range(NROWS):
    rr = FIRST+i
    for n,L in ecols.items():
        c = wsE[f"{L}{rr}"]; c.font = f_in; c.border = box
        if n in ("b","h","L"): c.number_format = "0"
        elif n not in ("story","name","pos","uniq"): c.number_format = "0.0"
    wsE[f"{ecols['uniq']}{rr}"] = f'=IF({ecols["name"]}{rr}="","",{ecols["name"]}{rr}&"|"&{ecols["pos"]}{rr})'
for i,row in enumerate(ex):
    for j,k in enumerate(["story","name","b","h","L","pos","Mmin","Mmax","Q","nhmin","nhmax","dhmin","dhmax"]):
        wsE[f"{ecols[k]}{FIRST+i}"] = row[j]
wsE.freeze_panes = "C10"

# =====================================================================
# KiemTra
# =====================================================================
wsK.sheet_view.showGridLines = False
last_input = kcols["d3B"]
wsK.merge_cells(f"A1:{kcols['res']}1")
wsK["A1"] = "PHỤ LỤC TÍNH TOÁN – KIỂM TRA THÉP DẦM THEO TCVN 5574:2018"; wsK["A1"].font = f_title; wsK["A1"].alignment = ctr
for j in range(1, 35): wsK.cell(1,j).fill = fill(GREEN_T)
wsK.row_dimensions[1].height = 26
wsK.merge_cells(f"A2:{kcols['res']}2")
wsK["A2"] = "(Dữ liệu từ ETABS qua API – kiểm tra uốn, cắt, nứt, võng)"; wsK["A2"].alignment = ctr; wsK["A2"].font = Font(name=F,size=9,italic=True)
meta = [("Project/ Dự án :",""),("Item/ Hạng mục :",""),("Address/ Địa điểm :","")]
for i,(a,b_) in enumerate(meta):
    wsK.cell(3+i,1,a).font = f_bold
    wsK.merge_cells(start_row=3+i,start_column=3,end_row=3+i,end_column=12); wsK.cell(3+i,3).font=f_in; wsK.cell(3+i,3).fill=IN_FILL
wsK["N3"]="Date/ Ngày :"; wsK["N3"].font=f_bold; wsK.merge_cells("P3:S3"); wsK["P3"]="=TODAY()"; wsK["P3"].number_format="dd/mm/yyyy"
wsK["N4"]="Design/ Thiết kế :"; wsK["N4"].font=f_bold; wsK.merge_cells("P4:S4"); wsK["P4"].fill=IN_FILL
wsK["N5"]="Check/ Kiểm tra :"; wsK["N5"].font=f_bold; wsK.merge_cells("P5:S5"); wsK["P5"].fill=IN_FILL
wsK["U3"]='="Bê tông "&CauHinh!D4&"   Thép dọc "&CauHinh!D5&"   Thép đai "&CauHinh!D6'; wsK["U3"].font=f_bold
wsK["U4"]='="ξR = "&TEXT(k_xiR,"0.000")&"   αR = "&TEXT(k_aR,"0.000")&"   μmax = "&TEXT(k_mumax,"0.00%")'; wsK["U4"].font=f_norm
wsK["U5"]='="Số hàng NG: "&COUNTIF(%s%d:%s%d,"NG")' % (kcols["res"],FIRST,kcols["res"],LASTX); wsK["U5"].font=f_red

groups = [("Tiết diện","name","pos"),("Trọng tâm","aT","aB"),("Thép lớp trên","MT","ckT"),("Thép lớp dưới","MB","ckB"),
          ("Thép đai","Q","ckQ"),("Kiểm tra vết nứt","Mnh","ckC"),("Độ võng","f","ckF"),("Kết luận","res","res"),
          ("NHẬP BỐ TRÍ THÉP DỌC (n = số thanh, d = đường kính mm)","n1T","d3B")]
def hcell(r,c,t,col=GREEN_H):
    x = wsK.cell(r,c,t); x.font=f_bold; x.fill=fill(col); x.alignment=ctr; x.border=box; return x
from openpyxl.utils import column_index_from_string as CI
for g,a,b_ in groups:
    ca, cb = CI(kcols[a]), CI(kcols[b_])
    for c in range(ca,cb+1): hcell(7,c,None)
    wsK.cell(7,ca).value = g
    if cb>ca: wsK.merge_cells(start_row=7,start_column=ca,end_row=7,end_column=cb)
sub = {"name":"Tên dầm (CAD)","etabs":"Dầm ETABS","b":"b","h":"h","pos":"Vị trí","aT":"aTop","aB":"aBot",
 "MT":"MTop","AsTr":"As,req Top","txtT":"Bố trí thép","AsT":"As,prov Top","FsT":"Fs","ckT":"Check",
 "MB":"MBot","AsBr":"As,req Bot","txtB":"Bố trí thép","AsB":"As,prov Bot","FsB":"Fs","ckB":"Check",
 "Q":"Q","nsw":"Nhánh","dsw":"d","sw":"sw","Qu":"Qu","ckQ":"Check",
 "Mnh":"Mnh","Mdh":"Mdh","anh":"acrc ngắn hạn","adh":"acrc dài hạn","ckC":"Check","f":"f","fl":"[f]","ckF":"Check","res":"Kết luận",
 "n1T":"n1 (T)","d1T":"d1","n2T":"n2 (T)","d2T":"d2","n3T":"n3 (T)","d3T":"d3","n1B":"n1 (B)","d1B":"d1","n2B":"n2 (B)","d2B":"d2","n3B":"n3 (B)","d3B":"d3"}
unit = {"b":"mm","h":"mm","aT":"mm","aB":"mm","MT":"kNm","AsTr":"mm²","AsT":"mm²","MB":"kNm","AsBr":"mm²","AsB":"mm²","Q":"kN","dsw":"mm","sw":"mm","Qu":"kN",
        "Mnh":"kNm","Mdh":"kNm","anh":"mm","adh":"mm","f":"mm","fl":"mm"}
for n,L in kcols.items():
    if n=="_": continue
    c = CI(L); hcell(8,c,sub[n],GREEN_S); hcell(9,c,unit.get(n,""),GREEN_S)
    wsK.column_dimensions[L].width = {"name":13,"etabs":11,"txtT":20,"txtB":20,"res":10}.get(n,9)
wsK.column_dimensions[kcols["_"]].width = 2
wsK.row_dimensions[8].height = 30
wsK.row_dimensions[6].height = 32
wsC.row_dimensions[2].height = 32
wsE.row_dimensions[5].height = 32

disp = {  # tên cột KiemTra -> template (kết quả)
 "name":'IFERROR(IF(INDEX(TenDam!$D$10:$D$1009,MATCH({K:etabs},TenDam!$B$10:$B$1009,0))<>"",INDEX(TenDam!$D$10:$D$1009,MATCH({K:etabs},TenDam!$B$10:$B$1009,0)),INDEX(TenDam!$A$10:$A$1009,MATCH({K:etabs},TenDam!$B$10:$B$1009,0))&"-"&INDEX(TenDam!$C$10:$C$1009,MATCH({K:etabs},TenDam!$B$10:$B$1009,0))),{K:etabs})',"b":'{E:b}',"h":'{E:h}',
 "aT":'ROUND([yeT],0)',"aB":'ROUND([yeB],0)',"MT":'-[MfT]',"AsTr":'[ReqT]',"AsT":'[AsT]',
 "FsT":'IF(ISNUMBER([ReqT]),IF([ReqT]>0,[AsT]/[ReqT],"-"),"-")',"ckT":'[ckT]',
 "MB":'[MfB]',"AsBr":'[ReqB]',"AsB":'[AsB]',"FsB":'IF(ISNUMBER([ReqB]),IF([ReqB]>0,[AsB]/[ReqB],"-"),"-")',"ckB":'[ckB]',
 "Q":'{E:Q}',"Qu":'[Qcap]',"ckQ":'[ckQ]',
 "Mnh":'IF([anhT]>=[anhB],IF([anhT]>0,-[mnT],IF([mnT]>[mnB],-[mnT],[mnB])),[mnB])',
 "Mdh":'IF([adhT]>=[adhB],IF([adhT]>0,-[mdT],IF([mdT]>[mdB],-[mdT],[mdB])),[mdB])',
 "anh":'[anhM]',"adh":'[adhM]',"ckC":'[ckC]',"f":'[fdef]',"fl":'[flim]',"ckF":'[ckF]',"res":'[res]'}
def txt(X, rr):
    n=lambda k: f"{kcols[k+X]}{rr}"
    return (f'IF(N({n("n1")})=0,"",{n("n1")}&"d"&{n("d1")})&IF(N({n("n2")})>0,"+"&{n("n2")}&"d"&{n("d2")},"")'
            f'&IF(N({n("n3")})>0,";"&{n("n3")}&"d"&{n("d3")},"")')
fm = {"b":"0","h":"0","aT":"0","aB":"0","MT":"0","MB":"0","AsTr":"0","AsT":"0","AsBr":"0","AsB":"0","FsT":"0.0","FsB":"0.0","Q":"0","Qu":"0",
      "Mnh":"0","Mdh":"0","anh":'0.00;-0.00;"-"',"adh":'0.00;-0.00;"-"',"f":"0.0","fl":"0.0"}
inputs = {"etabs","pos","nsw","dsw","sw"} | {f"{a}{i}{X}" for a in "nd" for i in "123" for X in "TB"}
for i in range(NROWS):
    rr = FIRST+i
    v = f'{tcols["v"]}{rr}'
    for n,L in kcols.items():
        if n=="_": continue
        c = wsK[f"{L}{rr}"]; c.border = box; c.alignment = ctr; c.font = f_norm
        if n in inputs:
            c.font = f_in
            if n in ("n1T","n1B","n2T","n2B","n3T","n3B","d1T","d1B","d2T","d2B","d3T","d3B","nsw","dsw","sw"): c.fill = IN_FILL
        elif n == "name":
            c.value = '=IF(B%d="","",%s)' % (rr, resolve(disp[n], rr, "K"))
        elif n in disp:
            body = resolve(disp[n], rr, "K")
            c.value = f'=IF(TinhToan!{v}=0,"",{body})'
            if n in fm: c.number_format = fm[n]
        elif n in ("txtT","txtB"):
            c.value = "="+txt(n[-1], rr)
    for n in ("txtT","txtB"):
        pass
# ví dụ (hình 3: dầm B1.HB1-1)
exk = [
 ("B1.HB1-1","B201","Start",(3,20,0,0,0,0),(3,18,2,18,2,18),(4,10,150)),
 ("B1.HB1-1","B201","Mid",(3,20,0,0,0,0),(3,18,2,18,0,0),(4,10,200)),
 ("B1.HB1-1","B201","End",(3,20,2,25,0,0),(3,18,2,18,0,0),(4,10,150))]
for i,(nm,et,ps,top,bot,sw) in enumerate(exk):
    rr = FIRST+i
    wsK[f"{kcols['etabs']}{rr}"]=et; wsK[f"{kcols['pos']}{rr}"]=ps
    for j,k in enumerate(["n1","d1","n2","d2","n3","d3"]):
        if top[j]: wsK[f"{kcols[k+'T']}{rr}"]=top[j]
        if bot[j]: wsK[f"{kcols[k+'B']}{rr}"]=bot[j]
    for k,val in zip(("nsw","dsw","sw"),sw): wsK[f"{kcols[k]}{rr}"]=val
# điều kiện màu
red = PatternFill("solid", bgColor="FF0000", fgColor="FF0000")
rng = f"A{FIRST}:{kcols['res']}{LASTX}"
wsK.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"NG"'], fill=red, font=Font(name=F,bold=True,color="FFFFFF")))
wsK.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"OK"'], font=Font(name=F,bold=True,color="00B050")))
wsK.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Ok"'], font=Font(name=F,bold=True,color="00B050")))
wsK.freeze_panes = f"F{FIRST}"
wsK.page_setup.orientation = "landscape"; wsK.page_setup.fitToWidth = 1; wsK.page_setup.fitToHeight = 0
wsK.sheet_properties.pageSetUpPr.fitToPage = True
wsK.print_area = f"A1:{kcols['res']}{LAST}"
# nhóm tab màu
wsK.sheet_properties.tabColor = GREEN_T; wsC.sheet_properties.tabColor = "FFD966"; wsE.sheet_properties.tabColor = "9DC3E6"

# =====================================================================
# TenDam (đối chiếu tên ETABS <-> tên bản vẽ CAD)
# =====================================================================
wsN["A1"] = "ĐỐI CHIẾU TÊN DẦM: ETABS ↔ BẢN VẼ CAD"; wsN["A1"].font = f_title
wsN["A2"] = ("Macro tự thêm dầm ETABS vào cột A–C. Anh nhập/dán TÊN DẦM THEO BẢN VẼ CAD vào cột D; sheet KiemTra tự lấy tên này. "
             "Để trống cột D thì dùng 'Tầng-Nhãn ETABS'. Bảng này KHÔNG bị xóa khi bấm 'Xóa dữ liệu cũ'.")
wsN["A2"].font = f_norm; wsN["A2"].alignment = lft; wsN.merge_cells("A2:E2"); wsN.row_dimensions[2].height = 44
for j,h in enumerate(["Tầng","Tên dầm ETABS (Unique name)","Nhãn ETABS","Tên dầm theo bản vẽ CAD","Ghi chú"]):
    c = wsN.cell(9,1+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i in range(1000):
    for j in range(5):
        c = wsN.cell(10+i,1+j); c.border=box; c.font=f_in if j>=3 else f_norm
        if j==3: c.fill = IN_FILL
wsN["A10"]="B1"; wsN["B10"]="B201"; wsN["C10"]="B201"; wsN["D10"]="B1.HB1-1"; wsN["E10"]="Ví dụ – xóa khi dùng thật"
for col,w in zip("ABCDE",(10,28,16,34,40)): wsN.column_dimensions[col].width = w
wsN.freeze_panes = "A10"; wsN.sheet_properties.tabColor = "FFD966"
row_end = 10+1000-1
# =====================================================================
# ChiTiet
# =====================================================================
wsD.sheet_view.showGridLines = False
wsD["A1"] = "THUYẾT MINH TÍNH TOÁN CHI TIẾT MỘT MẶT CẮT DẦM"; wsD["A1"].font = f_title
for j in range(1,7): wsD.cell(1,j).fill = fill(GREEN_T)
wsD["A3"] = "Số thứ tự hàng (1 = hàng đầu của sheet KiemTra):"; wsD["A3"].font = f_bold
wsD["D3"] = 2; wsD["D3"].font = f_in; wsD["D3"].fill = IN_FILL; wsD["D3"].border = box; wsD["D3"].alignment = ctr
dvr = DataValidation(type="whole", operator="between", formula1="1", formula2=str(MAXROWS)); wsD.add_data_validation(dvr); dvr.add("D3")
wsD["A4"] = "Dầm / vị trí:"; wsD["A4"].font = f_bold
wsD["D4"] = f'=INDEX(KiemTra!$A${FIRST}:$A${LASTX},$D$3)&"  –  "&INDEX(KiemTra!$E${FIRST}:$E${LASTX},$D$3)'; wsD["D4"].font = f_bold
def IDX(name): return f"INDEX(TinhToan!${tcols[name]}${FIRST}:${tcols[name]}${LASTX},$D$3)"
rows = [
 ("1. TIẾT DIỆN VÀ BỐ TRÍ THÉP",None,None,None,None),
 ("Bề rộng b","b","bw","mm","Từ ETABS"),("Chiều cao h","h","hh","mm","Từ ETABS"),
 ("As thớ trên","As,T","AsT","mm²","Σ n·π·d²/4"),("a thớ trên","aT","yeT","mm","c0 + dsw + trọng tâm các lớp"),
 ("As thớ dưới","As,B","AsB","mm²","Σ n·π·d²/4"),("a thớ dưới","aB","yeB","mm","c0 + dsw + trọng tâm các lớp"),
 ("2. UỐN – THỚ TRÊN (mô men âm)",None,None,None,None),
 ("Mô men tính toán |M|","M","MfT","kNm","Bao tổ hợp cường độ"),("h0 = h − a","h0","h0T","mm",""),
 ("αm = (M − Rsc·A's·(h0−a')) / (Rb·b·h0²)","αm","amT","","TCVN 5574:2018 mục 8.1"),
 ("ξ = 1 − √(1 − 2αm)  (≤ ξR)","ξ","xiT","","αm ≤ αR"),
 ("As yêu cầu","As,req","ReqT","mm²","As = (ξ·Rb·b·h0 + Rsc·A's)/Rs"),
 ("Hàm lượng μ = As/(b·h0)","μ","muT","","≥ μmin"),("Kiểm tra uốn","","ckT","",""),
 ("3. UỐN – THỚ DƯỚI (mô men dương)",None,None,None,None),
 ("Mô men tính toán M","M","MfB","kNm",""),("h0 = h − a","h0","h0B","mm",""),
 ("αm","αm","amB","",""),("ξ","ξ","xiB","",""),("As yêu cầu","As,req","ReqB","mm²",""),("Hàm lượng μ","μ","muB","",""),("Kiểm tra uốn","","ckB","",""),
 ("4. CẮT",None,None,None,None),
 ("Lực cắt |Q|","Q","Qv","kN",""),("h0 (lấy lớn nhất của 2 thớ)","h0","h0v","mm",""),
 ("Asw = nhánh·π·d²/4","Asw","Asw","mm²",""),("qsw = Rsw·Asw/s","qsw","qsw","N/mm",""),
 ("Mb = φb2·Rbt·b·h0²","Mb","Mb","N.mm",""),("c = √(Mb/(φsw·qsw)), h0 ≤ c ≤ 2h0","c","cc","mm",""),
 ("Qb = Mb/c, trong [φb3·Rbt·b·h0 ; 2,5·Rbt·b·h0]","Qb","Qb","N",""),("Qsw = φsw·qsw·c","Qsw","Qsw","N",""),
 ("Qb + Qsw","","QuS","kN",""),("Điều kiện bền dải nghiêng 0,3·Rb·b·h0","","strut","kN",""),
 ("Khả năng chịu cắt Qu","Qu","Qcap","kN","min của hai giá trị trên"),("Bước đai lớn nhất cho phép","smax","smax","mm","Vùng gối / nhịp"),("Kiểm tra cắt","","ckQ","",""),
 ("5. VẾT NỨT – THỚ TRÊN",None,None,None,None),
 ("Mnh (ngắn hạn, tổ hợp tiêu chuẩn)","Mnh","mnT","kNm",""),("Mdh (dài hạn)","Mdh","mdT","kNm",""),
 ("Mô men hình thành vết nứt Mcrc = γ·Rbt,ser·Wred","Mcrc","McrT","kNm",""),("Chiều dài đoạn truyền lực ls","ls","lsT","mm","10ds ≤ ls ≤ 40ds, 100 ≤ ls ≤ 400"),
 ("a1: tổng tải, φ1=1","a1","a1T","mm",""),("a2: tải dài hạn, φ1=1","a2","a2T","mm",""),("a3: tải dài hạn, φ1=1,4","a3","a3T","mm",""),
 ("acrc ngắn hạn = a1 − a2 + a3","acrc,nh","anhT","mm","≤ [acrc1]"),("acrc dài hạn = a3","acrc,dh","adhT","mm","≤ [acrc2]"),
 ("6. VẾT NỨT – THỚ DƯỚI",None,None,None,None),
 ("Mnh","Mnh","mnB","kNm",""),("Mdh","Mdh","mdB","kNm",""),("Mcrc","Mcrc","McrB","kNm",""),("ls","ls","lsB","mm",""),
 ("a1","a1","a1B","mm",""),("a2","a2","a2B","mm",""),("a3","a3","a3B","mm",""),
 ("acrc ngắn hạn","acrc,nh","anhB","mm",""),("acrc dài hạn","acrc,dh","adhB","mm",""),("Kiểm tra nứt","","ckC","",""),
 ("7. ĐỘ VÕNG (giữa nhịp)",None,None,None,None),
 ("Độ cứng B1 (tổng tải, ngắn hạn)","B1","B1","N.mm²",""),("B2 (tải dài hạn, ngắn hạn)","B2","B2","N.mm²",""),("B3 (tải dài hạn, dài hạn)","B3","B3","N.mm²",""),
 ("Độ cong 1/r = M1/B1 − M2/B2 + M2/B3","1/r","curv","1/mm",""),("f = s·L²·(1/r)","f","fdef","mm",""),("[f] = L/n","[f]","flim","mm",""),("Kiểm tra võng","","ckF","",""),
 ("8. KẾT LUẬN",None,None,None,None),("Kết luận chung","","res","",""),
]
for j,h in enumerate(["Nội dung","","","Giá trị","Đơn vị","Ghi chú / công thức"]):
    c = wsD.cell(6,1+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
rr = 7
for lab,sym,nm,un,note in rows:
    if nm is None:
        for j in range(1,7): wsD.cell(rr,j).fill = fill(GREEN_S)
        wsD.cell(rr,1,lab).font = f_bold
    else:
        wsD.cell(rr,1,lab).font = f_norm
        c = wsD.cell(rr,4,f'=IFERROR({IDX(nm)},"")'); c.font=f_bold; c.alignment=ctr; c.border=box
        c.number_format = "0.000" if nm in ("amT","amB","xiT","xiB","muT","muB") else ("0.00E+00" if nm in ("Mb","B1","B2","B3","curv") else "#,##0.00")
        wsD.cell(rr,5,un).font=f_norm; wsD.cell(rr,6,note).font=Font(name=F,size=9,italic=True,color="595959")
    rr += 1
for col,w in zip("ABCDEF",(52,4,4,16,10,52)): wsD.column_dimensions[col].width = w
wsD.conditional_formatting.add(f"D7:D{rr}", CellIsRule(operator="equal", formula=['"NG"'], fill=red, font=Font(name=F,bold=True,color="FFFFFF")))

# =====================================================================
# HuongDan
# =====================================================================
lines = [
("KIỂM TRA THÉP DẦM – ETABS → EXCEL (TCVN 5574:2018)", "t"),
("",""),
("QUY TRÌNH SỬ DỤNG","h"),
("1. Mở ETABS, mở mô hình đã chạy phân tích (khoá mô hình). Mở file .xlsm này, bật 'Enable Content'.","") ,
("2. Sheet CauHinh: chọn cấp bê tông, loại thép, kiểm tra các tham số (ô vàng, chữ xanh = nhập liệu).",""),
("NÚT LỆNH (góc phải sheet KiemTra, CauHinh, ETABS_Data – xuất hiện sau khi ghép macro): 1. Kết nối ETABS (kiểm tra kết nối) | 2. Nạp combo | 3. Lấy dữ liệu ETABS | Xóa dữ liệu cũ (xóa sạch để nạp mô hình mới) | Xóa nội lực (giữ thép đã nhập) | Tính lại | Xuất PDF.",""),
("3. Bấm 'Nạp combo' → đánh dấu x vào cột CD / NH / DH cho các combo tương ứng.",""),
("0. Cài một lần: Python 3 (python.org) rồi chạy Cai_Python.bat. Copy etabs_bridge.py để CẠNH file Excel.",""),
("• Sheet TenDam: nhập tên dầm theo bản vẽ CAD tương ứng với dầm ETABS (cột D); KiemTra tự hiện tên CAD ở cột 'Tên dầm (CAD)'.",""),
("4. Trong ETABS chọn các dầm cần kiểm tra (không chọn gì = lấy tất cả dầm). Bấm 'Lấy dữ liệu ETABS' (macro LayDuLieuETABS).",""),
("5. Sheet KiemTra: nhập bố trí thép (n, d các lớp) và thép đai ở các ô vàng. Kết quả OK / NG hiện ngay.",""),
("6. Sheet ChiTiet: nhập số thứ tự hàng để xem từng bước tính (dùng cho thuyết minh).",""),
("",""),
("QUY ƯỚC","h"),
("• Vị trí Start / End = hai đầu dầm (hoặc cách đầu dầm khoảng c trong CauHinh); Mid = bao trong 1/3 giữa nhịp.",""),
("• M âm (căng thớ trên) dùng thép lớp trên; M dương dùng thép lớp dưới. Fs = As,prov / As,req.",""),
("• CD = tổ hợp cường độ (uốn, cắt); NH = tổ hợp tiêu chuẩn toàn phần (nứt ngắn hạn); DH = tổ hợp tiêu chuẩn dài hạn (nứt dài hạn, võng).",""),
("• Nứt tính theo TCVN 5574:2018 mục 8.2 với Eb,red = Rb,ser/εb1,red, acrc = φ1·φ2·φ3·ψs·σs/Es·ls; ngắn hạn = a1 − a2 + a3.",""),
("• Hàng 10-12 của KiemTra và ETABS_Data là số liệu minh hoạ theo hình 3 – xoá đi trước khi dùng thật.",""),
("",""),
("LƯU Ý QUAN TRỌNG","h"),
("• Công thức chịu cắt, hệ số φb2, φsw, φb3, ξR, độ võng giới hạn cần được kỹ sư đối chiếu lại với bản TCVN 5574:2018 chính thức trước khi dùng cho hồ sơ.",""),
("• Cầu nối Python (etabs_bridge.py) mới được thử với mô hình ETABS giả, chưa thử với ETABS thật; hãy chạy thử với một mô hình nhỏ và so sánh nội lực với ETABS.",""),
("• Mô hình tính độ võng là gần đúng (phương pháp độ cong, hệ số s); không thay thế tính độ võng chi tiết khi dầm quan trọng.",""),
]
for i,(t,k) in enumerate(lines):
    c = wsH.cell(1+i,2,t)
    c.font = f_title if k=="t" else (f_bold if k=="h" else f_norm)
    if k=="h": 
        for j in (2,): c.fill = fill(GREEN_T)
    c.alignment = Alignment(wrap_text=True, vertical="top")
wsH.column_dimensions["A"].width = 2; wsH.column_dimensions["B"].width = 140
wsH.sheet_view.showGridLines = False
wsH.sheet_properties.tabColor = GREEN_T

wb.save(OUT)
print("saved", OUT, "cols T:", len(tdefs))
