# -*- coding: utf-8 -*-
"""Sinh workbook kiểm tra thép SÀN theo STRIP (TCVN 5574:2018) – dữ liệu từ ETABS Design Strip."""
import re, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as CL, column_index_from_string as CI
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule

OUT = sys.argv[1] if len(sys.argv) > 1 else "Kiem_tra_san_strip.xlsx"
FIRST, NROWS, MAXROWS = 10, 1000, 6000
LAST = FIRST + NROWS - 1
LASTX = FIRST + MAXROWS - 1
NSTRIP = 300; SLAST = 10 + NSTRIP - 1

GREEN_T, GREEN_H, GREEN_S = "A9D08E", "C6E0B4", "E2EFDA"
F = "Arial"
f_norm = Font(name=F, size=10); f_bold = Font(name=F, size=10, bold=True)
f_in = Font(name=F, size=10, color="0000FF"); f_title = Font(name=F, size=14, bold=True)
f_red = Font(name=F, size=10, bold=True, color="FF0000")
fill = lambda c: PatternFill("solid", fgColor=c)
thin = Side(style="thin", color="7F7F7F"); box = Border(left=thin, right=thin, top=thin, bottom=thin)
ctr = Alignment(horizontal="center", vertical="center", wrap_text=True)
lft = Alignment(horizontal="left", vertical="center", wrap_text=True)
IN_FILL = fill("FFF2CC")
red = PatternFill("solid", bgColor="FF0000", fgColor="FF0000")

wb = Workbook()
wsH = wb.active; wsH.title = "HuongDan"
wsC = wb.create_sheet("CauHinh"); wsS = wb.create_sheet("Strip"); wsK = wb.create_sheet("KiemTra")
wsG = wb.create_sheet("TongHop"); wsP = wb.create_sheet("ChocThung"); wsE = wb.create_sheet("ETABS_Data")
wsT = wb.create_sheet("TinhToan"); wsM = wb.create_sheet("BangVatLieu")

# ---------------------------------------------------------------- BangVatLieu
wsM["A1"] = "BẢNG CƯỜNG ĐỘ VẬT LIỆU (MPa)"; wsM["A1"].font = f_title
wsM["A2"] = ("Nguồn: TCVN 5574:2018 / TCVN 1651-2:2018. B25, B30, CB400-V, CB500-V khớp hình mẫu; các cấp còn lại CẦN ĐỐI CHIẾU bảng gốc.")
wsM["A2"].font = f_red; wsM["A2"].alignment = lft; wsM.merge_cells("A2:I2"); wsM.row_dimensions[2].height = 30
conc = [("B15",8.5,0.75,11.0,1.10,24000),("B20",11.5,0.90,15.0,1.35,27500),("B25",14.5,1.05,18.5,1.55,30000),
        ("B30",17.0,1.15,22.0,1.75,32500),("B35",19.5,1.30,25.5,1.95,34500),("B40",22.0,1.40,29.0,2.10,36000),
        ("B45",25.0,1.45,32.0,2.25,37000),("B50",27.5,1.55,36.0,2.45,38000),("B55",30.0,1.60,39.5,2.60,39000),
        ("B60",33.0,1.65,43.0,2.75,39500)]
for j,h in enumerate(["Cấp bê tông","Rb","Rbt","Rb,ser","Rbt,ser","Eb"]):
    c = wsM.cell(4,1+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i,row in enumerate(conc):
    for j,v in enumerate(row):
        c = wsM.cell(5+i,1+j,v); c.font=f_in; c.border=box; c.alignment=ctr
steel = [("CB240-T",210,210,170,240),("CB300-V",260,260,210,300),("CB400-V",350,350,280,400),("CB500-V",435,400,300,500)]
for j,h in enumerate(["Loại thép","Rs","Rsc","Rsw","Rs,ser"]):
    c = wsM.cell(17,1+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i,row in enumerate(steel):
    for j,v in enumerate(row):
        c = wsM.cell(18+i,1+j,v); c.font=f_in; c.border=box; c.alignment=ctr
for col in "ABCDEF": wsM.column_dimensions[col].width = 14

# ---------------------------------------------------------------- CauHinh
wsC["B1"] = "CẤU HÌNH VẬT LIỆU – THAM SỐ – TỔ HỢP TẢI TRỌNG (SÀN THEO STRIP)"; wsC["B1"].font = f_title; wsC.merge_cells("B1:F1")
def sec(r, text):
    wsC.cell(r,2,text).font = f_bold
    for j in range(2,7): wsC.cell(r,j).fill = fill(GREEN_T)
def item(r, name, label, sym, val, unit, note="", inp=True, fmt=None):
    wsC.cell(r,2,label).font = f_norm
    c0 = wsC.cell(r,3,sym); c0.font = f_norm; c0.alignment = ctr
    c = wsC.cell(r,4,val); c.font = f_in if inp else f_norm; c.border = box; c.alignment = ctr
    if inp: c.fill = IN_FILL
    if fmt: c.number_format = fmt
    wsC.cell(r,5,unit).font = f_norm
    n = wsC.cell(r,6,note); n.font = Font(name=F,size=9,italic=True,color="595959"); n.alignment = lft
    if name: wb.defined_names[name] = DefinedName(name, attr_text=f"CauHinh!$D${r}")
MT = "MATCH($D$4,BangVatLieu!$A$5:$A$14,0)"; MS = lambda col: f"MATCH($D${col},BangVatLieu!$A$18:$A$21,0)"
sec(3,"1. VẬT LIỆU")
item(4,"","Cấp độ bền bê tông","","B25","","Chọn trong danh sách")
item(5,"","Thép sàn (thép dọc)","","CB500-V","","Chọn trong danh sách")
dv = DataValidation(type="list", formula1="=BangVatLieu!$A$5:$A$14"); wsC.add_data_validation(dv); dv.add("D4")
dv2 = DataValidation(type="list", formula1="=BangVatLieu!$A$18:$A$21"); wsC.add_data_validation(dv2); dv2.add("D5")
item(7,"k_gb","Hệ số điều kiện làm việc của bê tông","γb",1.0,"")
item(8,"k_Rb","Cường độ chịu nén tính toán","Rb",f"=k_gb*INDEX(BangVatLieu!$B$5:$B$14,{MT})","MPa","",False,"0.0")
item(9,"k_Rbt","Cường độ chịu kéo tính toán","Rbt",f"=k_gb*INDEX(BangVatLieu!$C$5:$C$14,{MT})","MPa","",False,"0.00")
item(10,"k_Rbser","Cường độ chịu nén tiêu chuẩn","Rb,ser",f"=INDEX(BangVatLieu!$D$5:$D$14,{MT})","MPa","",False,"0.0")
item(11,"k_Rbtser","Cường độ chịu kéo tiêu chuẩn","Rbt,ser",f"=INDEX(BangVatLieu!$E$5:$E$14,{MT})","MPa","",False,"0.00")
item(12,"k_Eb","Mô đun đàn hồi bê tông","Eb",f"=INDEX(BangVatLieu!$F$5:$F$14,{MT})","MPa","",False,"#,##0")
item(13,"k_Rs","Cường độ chịu kéo thép","Rs",f"=INDEX(BangVatLieu!$B$18:$B$21,{MS(5)})","MPa","",False,"0")
item(14,"k_Rsc","Cường độ chịu nén thép","Rsc",f"=INDEX(BangVatLieu!$C$18:$C$21,{MS(5)})","MPa","",False,"0")
item(16,"k_Es","Mô đun đàn hồi thép","Es",200000,"MPa")
sec(18,"2. HỆ SỐ GIỚI HẠN CHỊU UỐN")
item(19,"k_eb2","Biến dạng cực hạn bê tông nén","εb2",0.0035,"","TCVN 5574:2018 mục 8.1.2",True,"0.0000")
item(20,"k_xiR","Chiều cao vùng nén tương đối giới hạn","ξR","=0.8/(1+(k_Rs/k_Es)/k_eb2)","","ξR = 0,8/(1+εs,el/εb2)",False,"0.000")
item(21,"k_aR","Hệ số αR","αR","=k_xiR*(1-0.5*k_xiR)","","",False,"0.000")
item(23,"k_mumin","Hàm lượng cốt thép tối thiểu","μmin",0.001,"","0,1% – điều chỉnh theo yêu cầu thiết kế",True,"0.00%")
sec(25,"3. BỐ TRÍ THÉP SÀN")
item(26,"k_c0","Lớp bê tông bảo vệ đến mặt thép","c0",20,"mm","a = c0 + d/2 (thép lớp ngoài cùng)")
item(27,"k_stk","Thép lớp 2 / thép gia cường: 0 = xen kẽ cùng lớp, 1 = xếp chồng","",0,"","Xen kẽ: lớp 2 cùng cao độ lớp 1")
item(28,"k_bw","Bề rộng tính toán","b",1000,"mm","Tính trên dải 1 m")
item(29,"k_sgn","Quy ước dấu mô men strip: 1 = M dương căng thớ dưới; −1 = ngược lại","",1,"","KIỂM TRA với kết quả ETABS (strip force)")
sec(30,"4. CHỊU CẮT / CHỌC THỦNG")
item(31,"k_phib2","Hệ số φb2 (bê tông nặng)","φb2",1.5,"","Qb = φb2·Rbt·b·h0²/c, c ≤ 2,5·h0 – cần đối chiếu TCVN 5574:2018 mục 8.1.3")
sec(34,"5. VẾT NỨT VÀ ĐỘ VÕNG (TCVN 5574:2018 mục 8.2)")
item(35,"k_lim1","Bề rộng vết nứt cho phép ngắn hạn","[acrc1]",0.4,"mm","",True,"0.0")
item(36,"k_lim2","Bề rộng vết nứt cho phép dài hạn","[acrc2]",0.3,"mm","",True,"0.0")
item(37,"k_eps1","εb1,red ngắn hạn","εb1,red",0.0015,"","Độ ẩm 40–75%",True,"0.0000")
item(38,"k_eps2","εb1,red dài hạn","εb1,red",0.0028,"","Độ ẩm 40–75%",True,"0.0000")
item(39,"k_alS","α = Es/Eb,red ngắn hạn","","=k_Es/(k_Rbser/k_eps1)","","",False,"0.00")
item(40,"k_alL","α = Es/Eb,red dài hạn","","=k_Es/(k_Rbser/k_eps2)","","",False,"0.00")
item(41,"k_phibcr","Hệ số từ biến φb,cr","φb,cr",2.3,"")
item(42,"k_gam","Hệ số biến dạng dẻo vùng kéo","γ",1.3,"")
item(43,"k_phi2","φ2 (thép gân)","φ2",0.5,"")
item(44,"k_phi3","φ3 (cấu kiện chịu uốn)","φ3",1.0,"")
item(45,"k_phi1L","φ1 (tải dài hạn)","φ1",1.4,"")
item(46,"k_s","Hệ số sơ đồ độ võng","s",5/48,"","5/48 dầm đơn; sàn liên tục ~1/10 (gần đúng); công xôn 1/4",True,"0.0000")
item(47,"k_fratio","Độ võng giới hạn [f] = L / n","n",250,"","Điều chỉnh theo dự án")
sec(49,"6. TỔ HỢP TẢI TRỌNG (bấm '2. Nạp combo', rồi NHẤP ĐÚP vào ô CD/NH/DH để đánh dấu x)")
item(52,"k_py","Lệnh chạy Python (cầu nối ETABS)","","py -3","","Cài 1 lần: Cai_Python.bat (comtypes)")
item(53,"k_tab","Tên bảng Strip Forces của ETABS (để trống = tự tìm)","","","","Nếu báo không thấy bảng: bấm 'Liệt kê bảng Strip' rồi nhập tên bảng vào đây")
for j,h in enumerate(["Tên combo ETABS","CD: cường độ (uốn, cắt)","NH: tiêu chuẩn ngắn hạn","DH: tiêu chuẩn dài hạn"]):
    c = wsC.cell(54,2+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
for i in range(60):
    for j in range(4):
        c = wsC.cell(55+i,2+j); c.border=box; c.font=f_in; c.alignment = ctr if j else lft
        if j: c.fill = IN_FILL
dvx = DataValidation(type="list", formula1='"x"', allow_blank=True, showErrorMessage=False); wsC.add_data_validation(dvx); dvx.add("C55:E114")
wsC.conditional_formatting.add("C55:E114", CellIsRule(operator="equal", formula=['"x"'], fill=PatternFill("solid", bgColor=GREEN_T, fgColor=GREEN_T), font=Font(name=F,bold=True)))
for col,w in zip("ABCDEF",(2,50,22,22,22,78)): wsC.column_dimensions[col].width = w
wsC.row_dimensions[2].height = 32; wsC.freeze_panes = "A3"

# ---------------------------------------------------------------- Strip (khai báo strip + thép)
scols = dict(zip(["ename","cad","Bw","hh","Lsp","d1T","s1T","d2T","s2T","d1B","s1B","d2B","s2B","dX","sX","Lg","note"], [CL(i) for i in range(1,18)]))
wsS["A1"] = "KHAI BÁO STRIP VÀ BỐ TRÍ THÉP (nhập ở ô vàng)"; wsS["A1"].font = f_title
wsS["A2"] = ("Macro tự thêm tên strip ETABS vào cột A. Anh nhập tên theo bản vẽ CAD, bề rộng strip B (m), chiều dày sàn h (mm), nhịp L (m) tính võng, "
             "thép (đường kính d mm; bước a mm). Thép tính trên dải 1 m: As = π·d²/4·1000/a. Thép gia cường trên gối áp dụng trong khoảng Lg (m) kể từ mỗi đầu strip.")
wsS["A2"].font = f_norm; wsS["A2"].alignment = lft; wsS.merge_cells("A2:Q2"); wsS.row_dimensions[2].height = 46
groups = [("Strip",1,5),("Thép lớp trên (thớ trên)",6,9),("Thép lớp dưới (thớ dưới)",10,13),("Gia cường trên gối",14,16),("",17,17)]
for g,a,b_ in groups:
    for c in range(a,b_+1):
        x = wsS.cell(8,c); x.fill = fill(GREEN_H); x.border = box
    wsS.cell(8,a).value = g; wsS.cell(8,a).font = f_bold; wsS.cell(8,a).alignment = ctr
    if b_>a: wsS.merge_cells(start_row=8,start_column=a,end_row=8,end_column=b_)
hh = ["Tên strip ETABS","Tên strip theo bản vẽ CAD","B (m)","h (mm)","L tính võng (m)","d lớp 1","a lớp 1","d lớp 2","a lớp 2","d lớp 1","a lớp 1","d lớp 2","a lớp 2","d","a","Lg (m)","Ghi chú"]
for j,h in enumerate(hh):
    c = wsS.cell(9,1+j,h); c.font=f_bold; c.fill=fill(GREEN_S); c.alignment=ctr; c.border=box
for i in range(NSTRIP):
    for j in range(17):
        c = wsS.cell(10+i,1+j); c.border = box; c.font = f_in if j else f_norm; c.alignment = ctr
        if j>=1: c.fill = IN_FILL
ex = ["CSA1","S1.A1",3.0,200,6.0,12,150,12,150,12,150,0,0,12,150,1.2,"Ví dụ – xóa khi dùng thật"]
for j,v in enumerate(ex): wsS.cell(10,1+j,v)
for col,w in zip("ABCDEFGHIJKLMNOPQ",(16,24,8,8,10,8,8,8,8,8,8,8,8,8,8,8,26)): wsS.column_dimensions[col].width = w
wsS.row_dimensions[9].height = 30; wsS.freeze_panes = "C10"; wsS.sheet_properties.tabColor = "FFD966"

# ---------------------------------------------------------------- cột KiemTra / ETABS_Data
klist = ["name","etabs","x","Bw","h","aT","aB","MT","AsTr","txtT","AsT","FsT","ckT","MB","AsBr","txtB","AsB","FsB","ckB",
         "Q","Qu","ckQ","Mnh","Mdh","anh","adh","ckC","curv","res"]
kcols = {n: CL(i+1) for i,n in enumerate(klist)}
ecols = {n: CL(i+1) for i,n in enumerate(["strip","sta","cdmin","cdmax","cdv","nhmin","nhmax","dhmin","dhmax","uniq"])}

tdefs = []
def add(name, header, tpl, fmt="0.00"): tdefs.append((name, header, tpl, fmt))
add("m","Dòng strip","IFERROR(MATCH({E:strip},Strip!$A$10:$A$%d,0),0)" % SLAST,"0")
add("v","Hợp lệ","IF(OR({E:strip}=\"\",[m]=0),0,IF(AND(N({S:Bw})>0,N({S:hh})>0),1,0))","0")
add("Bw","B strip (m)","{S:Bw}","0.00"); add("hh","h (mm)","{S:hh}","0")
add("Lsp","L võng (m)","N({S:Lsp})","0.00")
add("xs","x (m)","{E:sta}","0.00")
add("Ls","Chiều dài strip (m)","_xlfn.MAXIFS(ETABS_Data!$%s$10:$%s$%d,ETABS_Data!$%s$10:$%s$%d,{E:strip})" % (ecols["sta"],ecols["sta"],LASTX,ecols["strip"],ecols["strip"],LASTX),"0.00")
for n in ("d1T","s1T","d2T","s2T","d1B","s1B","d2B","s2B","dX","sX","Lg"): add(n,n,"N({S:%s})" % n,"0.0")
add("exOn","Có gia cường","IF(AND([Lg]>0,OR([xs]<=[Lg]+0.0005,[xs]>=[Ls]-[Lg]-0.0005)),1,0)","0")
def area(d,s): return f"IF([{s}]>0,PI()/4*[{d}]^2*1000/[{s}],0)"
for X in "TB":
    add(f"A1{X}",f"As lớp 1 {X} (mm²/m)",area(f"d1{X}",f"s1{X}"),"0.0")
    add(f"A2{X}",f"As lớp 2 {X} (mm²/m)",area(f"d2{X}",f"s2{X}"),"0.0")
    if X=="T": add("A3T","As gia cường (mm²/m)","[exOn]*"+area("dX","sX"),"0.0")
    parts = ["[A1%s]"%X,"[A2%s]"%X] + (["[A3T]"] if X=="T" else [])
    add(f"As{X}",f"As {X} (mm²/m)","+".join(parts),"0.0")
    y1="k_c0+[d1%s]/2"%X; y2="IF(k_stk=1,k_c0+[d1%s]+[d2%s]/2,k_c0+[d2%s]/2)"%(X,X,X)
    if X=="T":
        y3="IF(k_stk=1,k_c0+[d1T]+[d2T]+[dX]/2,k_c0+[dX]/2)"
        num="[A1T]*(%s)+[A2T]*(%s)+[A3T]*(%s)"%(y1,y2,y3)
        dsn="([A1T]*[d1T]+[A2T]*[d2T]+[A3T]*[dX])"
    else:
        num="[A1B]*(%s)+[A2B]*(%s)"%(y1,y2); dsn="([A1B]*[d1B]+[A2B]*[d2B])"
    add(f"y{X}",f"y trọng tâm {X} (mm)",f"IF([As{X}]=0,0,({num})/[As{X}])","0.0")
    add(f"ye{X}",f"a {X} (mm)",f"IF([As{X}]>0,[y{X}],k_c0+6)","0.0")
    add(f"ds{X}",f"ds {X} (mm)",f"IF([As{X}]=0,12,{dsn}/[As{X}])","0.0")
    t = ('IF([d1%s]>0,"d"&[d1%s]&"a"&[s1%s],"")&IF([d2%s]>0,"+d"&[d2%s]&"a"&[s2%s],"")'%((X,)*6))
    if X=="T": t += '&IF(AND([exOn]=1,[dX]>0),"+d"&[dX]&"a"&[sX],"")'
    add(f"txt{X}",f"Bố trí {X}",t,"@")
# nội lực mỗi mét: quy ước dấu
add("mnegCD","M- CD (kNm)","IF(k_sgn=1,{E:cdmin},-{E:cdmax})","0.0"); add("mposCD","M+ CD (kNm)","IF(k_sgn=1,{E:cdmax},-{E:cdmin})","0.0")
add("mnegNH","M- NH (kNm)","IF(k_sgn=1,{E:nhmin},-{E:nhmax})","0.0"); add("mposNH","M+ NH (kNm)","IF(k_sgn=1,{E:nhmax},-{E:nhmin})","0.0")
add("mnegDH","M- DH (kNm)","IF(k_sgn=1,{E:dhmin},-{E:dhmax})","0.0"); add("mposDH","M+ DH (kNm)","IF(k_sgn=1,{E:dhmax},-{E:dhmin})","0.0")
for X,Y in (("T","B"),("B","T")):
    add(f"Mf{X}",f"|M| thớ {'trên' if X=='T' else 'dưới'} CD (kNm/m)", "ABS(MIN([mnegCD],0))/[Bw]" if X=="T" else "MAX([mposCD],0)/[Bw]","0.00")
    add(f"h0{X}",f"h0 {X} (mm)",f"[hh]-[ye{X}]","0.0")
    add(f"ap{X}",f"a' {X} (mm)",f"[ye{Y}]","0.0"); add(f"Ac{X}",f"A's {X} (mm²/m)",f"[As{Y}]","0.0")
    add(f"am{X}",f"αm {X}",f"MAX([Mf{X}]*1E6-k_Rsc*[Ac{X}]*([h0{X}]-[ap{X}]),0)/(k_Rb*k_bw*[h0{X}]^2)","0.000")
    add(f"xi{X}",f"ξ {X}",f"IF([am{X}]>k_aR,\"NG\",1-SQRT(1-2*[am{X}]))","0.000")
    add(f"Req{X}",f"As yêu cầu {X} (mm²/m)",
        f"IF([Mf{X}]<=0,0,IF([am{X}]>k_aR,\"NG\",IF(AND([Ac{X}]>0,[xi{X}]*[h0{X}]<2*[ap{X}]),[Mf{X}]*1E6/(k_Rs*([h0{X}]-[ap{X}])),([xi{X}]*k_Rb*k_bw*[h0{X}]+k_Rsc*[Ac{X}])/k_Rs)))","0.0")
    add(f"ck{X}",f"Kiểm tra uốn {X}",
        f"IF(AND([Mf{X}]=0,[As{X}]=0),\"-\",IF([Req{X}]=\"NG\",\"NG\",IF(AND([As{X}]>=[Req{X}],OR([Mf{X}]=0,[As{X}]>=k_mumin*k_bw*[h0{X}])),\"OK\",\"NG\")))","@")
# cắt (sàn không đai)
add("Qv","|Q| (kN/m)","ABS({E:cdv})/[Bw]","0.0")
add("h0v","h0 cắt (mm)","[hh]-MAX([yeT],[yeB])","0.0")
add("Qb","Qb (kN/m)","k_phib2/2.5*k_Rbt*k_bw*[h0v]/1000","0.0")
add("strut","0,3·Rb·b·h0 (kN/m)","0.3*k_Rb*k_bw*[h0v]/1000","0.0")
add("Qcap","Qu (kN/m)","MIN([Qb],[strut])","0.0")
add("ckQ","Kiểm tra cắt","IF([Qv]<=[Qcap],\"OK\",\"NG\")","@")
# nứt + độ cong
for X,Y in (("T","B"),("B","T")):
    if X=="T": add("mnT","Mnh thớ trên (kNm/m)","ABS(MIN([mnegNH],0))/[Bw]","0.00"); add("mdT","Mdh thớ trên (kNm/m)","ABS(MIN([mnegDH],0))/[Bw]","0.00")
    else:      add("mnB","Mnh thớ dưới (kNm/m)","MAX([mposNH],0)/[Bw]","0.00");      add("mdB","Mdh thớ dưới (kNm/m)","MAX([mposDH],0)/[Bw]","0.00")
    add(f"yc{X}",f"yc {X} (mm)",f"(k_bw*[hh]^2/2+k_Es/k_Eb*([As{X}]*[h0{X}]+[As{Y}]*[ap{X}]))/(k_bw*[hh]+k_Es/k_Eb*([As{X}]+[As{Y}]))","0.0")
    add(f"Ir{X}",f"Ired {X} (mm4)",f"k_bw*[hh]^3/12+k_bw*[hh]*([yc{X}]-[hh]/2)^2+k_Es/k_Eb*([As{X}]*([h0{X}]-[yc{X}])^2+[As{Y}]*([yc{X}]-[ap{X}])^2)","0.00E+00")
    add(f"Mcr{X}",f"Mcrc {X} (kNm/m)",f"k_gam*k_Rbtser*[Ir{X}]/([hh]-[yc{X}])/1E6","0.00")
    add(f"ht{X}",f"ht {X} (mm)",f"MIN(0.5*[hh],MAX(2*[ye{X}],[hh]-[yc{X}]))","0.0")
    add(f"ls{X}",f"ls {X} (mm)",f"IF([As{X}]=0,0,MIN(MAX(0.5*k_bw*[ht{X}]/[As{X}]*[ds{X}],10*[ds{X}],100),40*[ds{X}],400))","0")
    for tag,al in (("s","k_alS"),("l","k_alL")):
        add(f"x{tag}{X}",f"x {tag} {X} (mm)",f"(-{al}*([As{X}]+[As{Y}])+SQRT(({al}*([As{X}]+[As{Y}]))^2+2*k_bw*{al}*([As{X}]*[h0{X}]+[As{Y}]*[ap{X}])))/k_bw","0.0")
        add(f"Ic{tag}{X}",f"Icr {tag} {X} (mm4)",f"k_bw*[x{tag}{X}]^3/3+{al}*([As{X}]*([h0{X}]-[x{tag}{X}])^2+[As{Y}]*([x{tag}{X}]-[ap{X}])^2)","0.00E+00")
    def ac(M, tag, al, phi, X=X):
        psi = f"MIN(1,MAX(0.2,1-0.8*[Mcr{X}]/[{M}{X}]))"
        return (f"IF([{M}{X}]<=[Mcr{X}],0,IF([As{X}]=0,9.99,{phi}*k_phi2*k_phi3*{psi}*({al}*[{M}{X}]*1E6*([h0{X}]-[x{tag}{X}])/[Ic{tag}{X}])/k_Es*[ls{X}]))")
    add(f"a1{X}",f"a1 {X} (mm)",ac("mn","s","k_alS","1"),"0.000"); add(f"a2{X}",f"a2 {X} (mm)",ac("md","s","k_alS","1"),"0.000")
    add(f"a3{X}",f"a3 {X} (mm)",ac("md","l","k_alL","k_phi1L"),"0.000")
    add(f"anh{X}",f"acrc ngắn hạn {X}",f"MAX([a1{X}]-[a2{X}]+[a3{X}],0)","0.000"); add(f"adh{X}",f"acrc dài hạn {X}",f"[a3{X}]","0.000")
    add(f"B1{X}",f"B1 {X}",f"IF([mn{X}]<=[Mcr{X}],0.85*k_Eb*[Ir{X}],(k_Rbser/k_eps1)*[Ics{X}])","0.00E+00")
    add(f"B2{X}",f"B2 {X}",f"IF([md{X}]<=[Mcr{X}],0.85*k_Eb*[Ir{X}],(k_Rbser/k_eps1)*[Ics{X}])","0.00E+00")
    add(f"B3{X}",f"B3 {X}",f"IF([md{X}]<=[Mcr{X}],0.85*k_Eb*[Ir{X}]/(1+k_phibcr),(k_Rbser/k_eps2)*[Icl{X}])","0.00E+00")
    add(f"curv{X}",f"1/r {X} (1/mm)",f"IF([As{X}]=0,0,[mn{X}]*1E6/[B1{X}]-[md{X}]*1E6/[B2{X}]+[md{X}]*1E6/[B3{X}])","0.00E+00")
add("anhM","acrc ngắn hạn max","MAX([anhT],[anhB])","0.000"); add("adhM","acrc dài hạn max","MAX([adhT],[adhB])","0.000")
add("ckC","Kiểm tra nứt","IF(AND([anhM]=0,[adhM]=0),\"No-Crack\",IF(AND([anhM]<=k_lim1,[adhM]<=k_lim2),\"Ok\",\"NG\"))","@")
add("curvM","1/r max","MAX([curvT],[curvB],0)","0.00E+00")
add("res","Kết luận","IF(OR([ckT]=\"NG\",[ckB]=\"NG\",[ckQ]=\"NG\",[ckC]=\"NG\"),\"NG\",\"OK\")","@")
tcols = {d[0]: CL(i+1) for i,d in enumerate(tdefs)}

tok = re.compile(r"\[(\w+)\]|\{K:(\w+)\}|\{E:(\w+)\}|\{S:(\w+)\}")
def resolve(tpl, r, here):
    def rep(m):
        if m.group(1):
            c = tcols[m.group(1)]; return f"{c}{r}" if here=="T" else f"TinhToan!{c}{r}"
        if m.group(2): return f"{kcols[m.group(2)]}{r}" if here=="K" else f"KiemTra!{kcols[m.group(2)]}{r}"
        if m.group(3): return f"ETABS_Data!{ecols[m.group(3)]}{r}"
        c = scols[m.group(4)]; mm = f"{tcols['m']}{r}" if here=="T" else f"TinhToan!{tcols['m']}{r}"
        return f"INDEX(Strip!${c}$10:${c}${SLAST},{mm})"
    return tok.sub(rep, tpl)

# ---------------------------------------------------------------- TinhToan
wsT["A1"] = "BẢNG TÍNH TRUNG GIAN (công thức – không nhập tay). Mỗi hàng = một trạm strip trong ETABS_Data. Đơn vị: mm, N, MPa; nội lực quy về 1 m rộng."; wsT["A1"].font = f_bold
for i,(n,h,tpl,fmt) in enumerate(tdefs):
    c = wsT.cell(9,i+1,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box
    wsT.cell(8,i+1,n).font = Font(name=F,size=8,italic=True,color="7F7F7F")
    wsT.column_dimensions[CL(i+1)].width = 13
    for rr in range(FIRST, LAST+1):
        body = resolve(tpl, rr, "T")
        fx = "="+body if n in ("m","v") else f'=IF({tcols["v"]}{rr}=0,"",{body})'
        cc = wsT.cell(rr,i+1,fx); cc.font=f_norm; cc.number_format=fmt
wsT.row_dimensions[9].height = 42; wsT.freeze_panes = "B10"

# ---------------------------------------------------------------- ETABS_Data
wsE["A1"] = "DỮ LIỆU STRIP ĐỌC TỪ ETABS (macro ghi vào đây – có thể sửa tay)"; wsE["A1"].font = f_title
wsE["A2"] = ("Đơn vị: trạm (m); M (kNm) và V (kN) là NỘI LỰC TỔNG TRÊN BỀ RỘNG STRIP – bảng tự chia cho B. "
             "Hàng 10–12 là số liệu minh hoạ, xóa khi dùng thật.")
wsE["A2"].font = f_red
eh = {"strip":"Strip ETABS","sta":"Trạm x (m)","cdmin":"M min CD (kNm)","cdmax":"M max CD (kNm)","cdv":"V max CD (kN)",
      "nhmin":"M min NH (kNm)","nhmax":"M max NH (kNm)","dhmin":"M min DH (kNm)","dhmax":"M max DH (kNm)","uniq":"Khoá (Strip|Trạm)"}
for n,L in ecols.items():
    c = wsE[f"{L}9"]; c.value = eh[n]; c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box; wsE.column_dimensions[L].width = 15
wsE.row_dimensions[9].height = 32
for i in range(NROWS):
    rr = FIRST+i
    for n,L in ecols.items():
        c = wsE[f"{L}{rr}"]; c.font = f_in; c.border = box
        if n not in ("strip","uniq"): c.number_format = "0.00"
    wsE[f"{ecols['uniq']}{rr}"] = f'=IF({ecols["strip"]}{rr}="","",{ecols["strip"]}{rr}&"|"&{ecols["sta"]}{rr})'
exd = [("CSA1",0.0,-45,0,70,-33,0,-24,0),("CSA1",3.0,-5,38,15,-4,28,-3,20),("CSA1",6.0,-48,0,-72,-35,0,-26,0)]
for i,row in enumerate(exd):
    for j,k in enumerate(["strip","sta","cdmin","cdmax","cdv","nhmin","nhmax","dhmin","dhmax"]):
        wsE[f"{ecols[k]}{FIRST+i}"] = row[j]
wsE.freeze_panes = "B10"; wsE.sheet_properties.tabColor = "9DC3E6"

# ---------------------------------------------------------------- KiemTra
wsK.sheet_view.showGridLines = False
wsK.merge_cells(f"A1:{kcols['res']}1"); wsK["A1"] = "PHỤ LỤC TÍNH TOÁN – KIỂM TRA THÉP SÀN THEO STRIP (TCVN 5574:2018)"
wsK["A1"].font = f_title; wsK["A1"].alignment = ctr
for j in range(1, CI(kcols["res"])+1): wsK.cell(1,j).fill = fill(GREEN_T)
wsK.row_dimensions[1].height = 26
wsK.merge_cells(f"A2:{kcols['res']}2"); wsK["A2"] = "(Nội lực từ Design Strip của ETABS, tính trên dải 1 m: uốn, cắt, vết nứt; độ võng xem sheet TongHop)"
wsK["A2"].alignment = ctr; wsK["A2"].font = Font(name=F,size=9,italic=True)
for i,a in enumerate(["Project/ Dự án :","Item/ Hạng mục :","Address/ Địa điểm :"]):
    wsK.cell(3+i,1,a).font = f_bold
    wsK.merge_cells(start_row=3+i,start_column=3,end_row=3+i,end_column=9); wsK.cell(3+i,3).font=f_in; wsK.cell(3+i,3).fill=IN_FILL
wsK["K3"]="Date/ Ngày :"; wsK["K3"].font=f_bold; wsK.merge_cells("M3:O3"); wsK["M3"]="=TODAY()"; wsK["M3"].number_format="dd/mm/yyyy"
wsK["K4"]="Design/ Thiết kế :"; wsK["K4"].font=f_bold; wsK.merge_cells("M4:O4"); wsK["M4"].fill=IN_FILL
wsK["K5"]="Check/ Kiểm tra :"; wsK["K5"].font=f_bold; wsK.merge_cells("M5:O5"); wsK["M5"].fill=IN_FILL
wsK["Q3"]='="Bê tông "&CauHinh!D4&"   Thép "&CauHinh!D5'; wsK["Q3"].font=f_bold
wsK["Q4"]='="ξR = "&TEXT(k_xiR,"0.000")&"   αR = "&TEXT(k_aR,"0.000")'
wsK["Q5"]='="Số hàng NG: "&COUNTIF(%s%d:%s%d,"NG")' % (kcols["res"],FIRST,kcols["res"],LASTX); wsK["Q5"].font=f_red
gr = [("Strip","name","h"),("Trọng tâm","aT","aB"),("Thép lớp trên","MT","ckT"),("Thép lớp dưới","MB","ckB"),
      ("Cắt","Q","ckQ"),("Kiểm tra vết nứt","Mnh","ckC"),("Võng","curv","curv"),("Kết luận","res","res")]
def hcell(r,c,t,col=GREEN_H):
    x = wsK.cell(r,c,t); x.font=f_bold; x.fill=fill(col); x.alignment=ctr; x.border=box
for g,a,b_ in gr:
    ca,cb = CI(kcols[a]),CI(kcols[b_])
    for c in range(ca,cb+1): hcell(7,c,None)
    wsK.cell(7,ca).value = g
    if cb>ca: wsK.merge_cells(start_row=7,start_column=ca,end_row=7,end_column=cb)
sub = {"name":"Strip (CAD)","etabs":"Strip ETABS","x":"Trạm x","Bw":"B","h":"h","aT":"aTop","aB":"aBot","MT":"MTop","AsTr":"As,req Top","txtT":"Bố trí thép","AsT":"As,prov Top",
       "FsT":"Fs","ckT":"Check","MB":"MBot","AsBr":"As,req Bot","txtB":"Bố trí thép","AsB":"As,prov Bot","FsB":"Fs","ckB":"Check","Q":"Q","Qu":"Qu","ckQ":"Check",
       "Mnh":"Mnh","Mdh":"Mdh","anh":"acrc ngắn hạn","adh":"acrc dài hạn","ckC":"Check","curv":"1/r max","res":"Kết luận"}
unit = {"x":"m","Bw":"m","h":"mm","aT":"mm","aB":"mm","MT":"kNm/m","AsTr":"mm²/m","AsT":"mm²/m","MB":"kNm/m","AsBr":"mm²/m","AsB":"mm²/m","Q":"kN/m","Qu":"kN/m",
        "Mnh":"kNm/m","Mdh":"kNm/m","anh":"mm","adh":"mm","curv":"1/mm"}
for n,L in kcols.items():
    c = CI(L); hcell(8,c,sub[n],GREEN_S); hcell(9,c,unit.get(n,""),GREEN_S)
    wsK.column_dimensions[L].width = {"name":14,"etabs":12,"txtT":26,"txtB":18,"res":10,"curv":10}.get(n,9)
wsK.row_dimensions[8].height = 30; wsK.row_dimensions[6].height = 32
disp = {"etabs":'{E:strip}',"x":'{E:sta}',"Bw":'[Bw]',"h":'[hh]',"aT":'ROUND([yeT],0)',"aB":'ROUND([yeB],0)',"MT":'-[MfT]',"AsTr":'[ReqT]',"txtT":'[txtT]',"AsT":'[AsT]',
 "FsT":'IF(ISNUMBER([ReqT]),IF([ReqT]>0,[AsT]/[ReqT],"-"),"-")',"ckT":'[ckT]',"MB":'[MfB]',"AsBr":'[ReqB]',"txtB":'[txtB]',"AsB":'[AsB]',
 "FsB":'IF(ISNUMBER([ReqB]),IF([ReqB]>0,[AsB]/[ReqB],"-"),"-")',"ckB":'[ckB]',"Q":'{E:cdv}/[Bw]',"Qu":'[Qcap]',"ckQ":'[ckQ]',
 "Mnh":'IF([anhT]>=[anhB],IF([anhT]>0,-[mnT],IF([mnT]>[mnB],-[mnT],[mnB])),[mnB])',
 "Mdh":'IF([adhT]>=[adhB],IF([adhT]>0,-[mdT],IF([mdT]>[mdB],-[mdT],[mdB])),[mdB])',
 "anh":'[anhM]',"adh":'[adhM]',"ckC":'[ckC]',"curv":'[curvM]',"res":'[res]'}
fm = {"x":"0.00","Bw":"0.00","h":"0","aT":"0","aB":"0","MT":"0.0","MB":"0.0","AsTr":"0","AsT":"0","AsBr":"0","AsB":"0","FsT":"0.0","FsB":"0.0","Q":"0.0","Qu":"0.0",
      "Mnh":"0.0","Mdh":"0.0","anh":'0.00;-0.00;"-"',"adh":'0.00;-0.00;"-"',"curv":"0.0E+00"}
for i in range(NROWS):
    rr = FIRST+i; v = f'TinhToan!{tcols["v"]}{rr}'
    for n,L in kcols.items():
        c = wsK[f"{L}{rr}"]; c.border = box; c.alignment = ctr; c.font = f_norm
        if n=="name":
            es = f'ETABS_Data!{ecols["strip"]}{rr}'; mm = f'TinhToan!{tcols["m"]}{rr}'
            c.value = (f'=IF({es}="","",IF({mm}=0,{es},IF(INDEX(Strip!$B$10:$B${SLAST},{mm})<>"",INDEX(Strip!$B$10:$B${SLAST},{mm}),{es})))')
        elif n=="res":
            c.value = f'=IF(ETABS_Data!{ecols["strip"]}{rr}="","",IF({v}=0,"Khai báo Strip",{resolve(disp[n],rr,"K")}))'
        elif n in disp:
            body = resolve(disp[n], rr, "K")
            if n in ("etabs","x"): c.value = f'=IF(ETABS_Data!{ecols["strip"]}{rr}="","",{body})'
            else: c.value = f'=IF({v}=0,"",{body})'
        if n in fm: c.number_format = fm[n]
rng = f"A{FIRST}:{kcols['res']}{LASTX}"
wsK.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"NG"'], fill=red, font=Font(name=F,bold=True,color="FFFFFF")))
wsK.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"Khai báo Strip"'], fill=PatternFill("solid", bgColor="FFC000", fgColor="FFC000")))
for t in ('"OK"','"Ok"'): wsK.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=[t], font=Font(name=F,bold=True,color="00B050")))
wsK.freeze_panes = f"D{FIRST}"; wsK.sheet_properties.tabColor = GREEN_T
wsK.page_setup.orientation = "landscape"; wsK.page_setup.fitToWidth = 1; wsK.page_setup.fitToHeight = 0
wsK.sheet_properties.pageSetUpPr.fitToPage = True; wsK.print_area = f"A1:{kcols['res']}{LAST}"

# ---------------------------------------------------------------- TongHop (mỗi strip + độ võng)
wsG["A1"] = "TỔNG HỢP THEO STRIP + KIỂM TRA ĐỘ VÕNG"; wsG["A1"].font = f_title
for j in range(1,14): wsG.cell(1,j).fill = fill(GREEN_T)
wsG["A2"] = "Độ võng f = s·L²·(1/r)max, độ cong lớn nhất trong các trạm của strip (phương pháp gần đúng, hệ số s trong CauHinh)."
wsG["A2"].font = Font(name=F,size=9,italic=True)
gh = ["Strip ETABS","Strip (CAD)","Số trạm","Số trạm NG","M+ max (kNm/m)","M− min (kNm/m)","Q max (kN/m)","1/r max (1/mm)","L (m)","f (mm)","[f] (mm)","Check võng","Kết luận strip"]
for j,h in enumerate(gh):
    c = wsG.cell(9,1+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box; wsG.column_dimensions[CL(1+j)].width = 14
wsG.row_dimensions[9].height = 32
Kr = lambda n: f"KiemTra!${kcols[n]}$10:${kcols[n]}${LASTX}"
Tr = lambda n: f"TinhToan!${tcols[n]}$10:${tcols[n]}${LASTX}"
Er = f"ETABS_Data!${ecols['strip']}$10:${ecols['strip']}${LASTX}"
for i in range(NSTRIP):
    r = 10+i
    A = f"$A{r}"
    f = {1:f'=IF(Strip!A{r}="","",Strip!A{r})',
         2:f'=IF({A}="","",IF(Strip!B{r}<>"",Strip!B{r},{A}))',
         3:f'=IF({A}="","",COUNTIF({Er},{A}))',
         4:f'=IF({A}="","",COUNTIFS({Er},{A},{Kr("res")},"NG"))',
         5:f'=IF({A}="","",_xlfn.MAXIFS({Tr("MfB")},{Er},{A}))',
         6:f'=IF({A}="","",-_xlfn.MAXIFS({Tr("MfT")},{Er},{A}))',
         7:f'=IF({A}="","",_xlfn.MAXIFS({Tr("Qv")},{Er},{A}))',
         8:f'=IF({A}="","",_xlfn.MAXIFS({Tr("curvM")},{Er},{A}))',
         9:f'=IF({A}="","",N(Strip!E{r}))',
         10:f'=IF({A}="","",IF(I{r}=0,"",k_s*(I{r}*1000)^2*H{r}))',
         11:f'=IF({A}="","",IF(I{r}=0,"",I{r}*1000/k_fratio))',
         12:f'=IF({A}="","",IF(J{r}="","Nhập L",IF(J{r}<=K{r},"OK","NG")))',
         13:f'=IF({A}="","",IF(OR(D{r}>0,L{r}="NG"),"NG","OK"))'}
    for j,fx in f.items():
        c = wsG.cell(r,j,fx); c.font=f_norm; c.border=box; c.alignment=ctr
        c.number_format = {5:"0.0",6:"0.0",7:"0.0",8:"0.0E+00",9:"0.00",10:"0.0",11:"0.0"}.get(j,"General")
gr_ = f"A10:M{10+NSTRIP-1}"
wsG.conditional_formatting.add(gr_, CellIsRule(operator="equal", formula=['"NG"'], fill=red, font=Font(name=F,bold=True,color="FFFFFF")))
wsG.conditional_formatting.add(gr_, CellIsRule(operator="equal", formula=['"OK"'], font=Font(name=F,bold=True,color="00B050")))
wsG.freeze_panes = "C10"; wsG.sheet_properties.tabColor = GREEN_T

# ---------------------------------------------------------------- ChocThung
wsP["A1"] = "KIỂM TRA CHỌC THỦNG TẠI CỘT (TCVN 5574:2018 mục 8.1.5) – nhập tay hoặc dán từ ETABS"; wsP["A1"].font = f_title
for j in range(1,13): wsP.cell(1,j).fill = fill(GREEN_T)
wsP["A2"] = ("Điều kiện (sàn không cốt xiên/đai chọc thủng): F ≤ Fb,u = Rbt·u·h0. u = chu vi tiết diện tính toán cách mép cột h0/2. "
             "CHƯA xét mô men không cân bằng và cột nằm cạnh lỗ mở; F = lực cột trừ tải trong phạm vi chu vi tính toán (anh nhập).")
wsP["A2"].font = Font(name=F,size=9,italic=True,color="C00000"); wsP["A2"].alignment = lft; wsP.merge_cells("A2:L2"); wsP.row_dimensions[2].height = 44
ph = ["Cột","Vị trí","bx (mm)","by (mm)","h sàn (mm)","a (mm)","F chọc thủng (kN)","h0 (mm)","u (mm)","Fb,u (kN)","Fs = Fb,u / F","Check"]
for j,h in enumerate(ph):
    c = wsP.cell(9,1+j,h); c.font=f_bold; c.fill=fill(GREEN_H); c.alignment=ctr; c.border=box; wsP.column_dimensions[CL(1+j)].width = 13
wsP.row_dimensions[9].height = 30
dvp = DataValidation(type="list", formula1='"Nội,Biên,Góc"', allow_blank=True); wsP.add_data_validation(dvp); dvp.add("B10:B209")
for i in range(200):
    r = 10+i
    for j in range(12):
        c = wsP.cell(r,1+j); c.border=box; c.alignment=ctr; c.font = f_in if j<7 else f_norm
        if j<7: c.fill = IN_FILL
    wsP.cell(r,8).value = f'=IF(OR(E{r}="",F{r}=""),"",E{r}-F{r})'
    wsP.cell(r,9).value = (f'=IF(OR(H{r}="",C{r}="",D{r}=""),"",IF(B{r}="Biên",2*(D{r}+H{r}/2)+(C{r}+H{r}),IF(B{r}="Góc",(C{r}+H{r}/2)+(D{r}+H{r}/2),'
                           f'2*(C{r}+H{r})+2*(D{r}+H{r}))))')
    wsP.cell(r,10).value = f'=IF(OR(I{r}="",H{r}=""),"",k_Rbt*I{r}*H{r}/1000)'
    wsP.cell(r,11).value = f'=IF(OR(J{r}="",N(G{r})=0),"",J{r}/G{r})'
    wsP.cell(r,12).value = f'=IF(K{r}="","",IF(K{r}>=1,"OK","NG"))'
    wsP.cell(r,8).number_format="0"; wsP.cell(r,9).number_format="0"; wsP.cell(r,10).number_format="0"; wsP.cell(r,11).number_format="0.00"
for j,v in enumerate(["C12","Nội",400,400,200,30,320]): wsP.cell(10,1+j,v)
wsP.conditional_formatting.add("L10:L209", CellIsRule(operator="equal", formula=['"NG"'], fill=red, font=Font(name=F,bold=True,color="FFFFFF")))
wsP.conditional_formatting.add("L10:L209", CellIsRule(operator="equal", formula=['"OK"'], font=Font(name=F,bold=True,color="00B050")))
wsP.sheet_properties.tabColor = "FFD966"

# ---------------------------------------------------------------- HuongDan
lines = [("KIỂM TRA THÉP SÀN THEO STRIP – ETABS → EXCEL (TCVN 5574:2018)","t"),("",""),
("QUY TRÌNH","h"),
("0. Cài 1 lần: Python 3 + Cai_Python.bat. Để etabs_bridge.py CẠNH file Excel (dùng chung cầu nối với bảng dầm).",""),
("1. Trong ETABS: đã vẽ Design Strip (Layer A/B), chạy phân tích. Bấm '1. Kết nối ETABS' để thử.",""),
("2. Bấm '2. Nạp combo' rồi NHẤP ĐÚP vào ô CD / NH / DH ở sheet CauHinh để đánh dấu x.",""),
("3. Bấm '3. Lấy strip ETABS': macro ghi M, V theo từng trạm vào ETABS_Data và thêm tên strip vào sheet Strip.",""),
("4. Sheet Strip: nhập B (m), h (mm), L (m), thép d/a cho từng strip (ô vàng). Sheet KiemTra tự tính OK / NG theo từng trạm.",""),
("5. Sheet TongHop: kết luận theo strip + độ võng. Sheet ChocThung: kiểm tra chọc thủng cột (nhập tay).",""),
("",""),
("QUY ƯỚC","h"),
("• Nội lực strip từ ETABS là TỔNG trên bề rộng strip (kNm, kN) → bảng chia cho B để ra kNm/m, kN/m rồi tính cho dải 1 m.",""),
("• M âm (căng thớ trên) dùng thép lớp trên (+ gia cường gối trong khoảng Lg từ hai đầu strip); M dương dùng thép lớp dưới.",""),
("• Quy ước dấu M3 của strip: kiểm tra với ETABS rồi đổi ô 'k_sgn' trong CauHinh (1 hoặc −1) nếu ngược.",""),
("• CD = tổ hợp cường độ; NH = tổ hợp tiêu chuẩn toàn phần (nứt ngắn hạn); DH = tổ hợp tiêu chuẩn dài hạn (nứt dài hạn, võng).",""),
("• Hàng 10–12 của ETABS_Data và hàng 10 của sheet Strip, ChocThung là số liệu minh hoạ – xóa khi dùng thật.",""),
("",""),
("LƯU Ý QUAN TRỌNG","h"),
("• Tên bảng/cột Strip Forces của ETABS chưa được kiểm chứng với ETABS thật; nếu báo lỗi, bấm 'Liệt kê bảng Strip' và gửi nội dung thông báo.",""),
("• Công thức cắt sàn (không đai), nứt, độ võng, chọc thủng cần đối chiếu bản TCVN 5574:2018 chính thức trước khi dùng cho hồ sơ.",""),
("• Chọc thủng chưa xét mô men không cân bằng; độ võng tính gần đúng theo độ cong lớn nhất của strip.",""),
]
for i,(t,k) in enumerate(lines):
    c = wsH.cell(1+i,2,t); c.font = f_title if k=="t" else (f_bold if k=="h" else f_norm)
    if k=="h": c.fill = fill(GREEN_T)
    c.alignment = Alignment(wrap_text=True, vertical="top")
wsH.column_dimensions["A"].width = 2; wsH.column_dimensions["B"].width = 140
wsH.sheet_view.showGridLines = False; wsH.sheet_properties.tabColor = GREEN_T
wsC.sheet_properties.tabColor = "FFD966"
wb.save(OUT)
print("saved", OUT, "TinhToan cols:", len(tdefs))
