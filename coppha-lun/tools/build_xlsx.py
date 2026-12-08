import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.utils import get_column_letter as CL
from tables import ALPHA, MGQC
from calc import DEFAULT_LAYERS
from script import build as build_script

OUT = sys.argv[1]
wb = Workbook()
F_IN = Font(name="Arial", size=10, color="0000FF")
F_N = Font(name="Arial", size=10)
F_B = Font(name="Arial", size=10, bold=True)
F_T = Font(name="Arial", size=14, bold=True, color="146C43")
F_H = Font(name="Arial", size=11, bold=True, color="FFFFFF")
FILL_IN = PatternFill("solid", fgColor="FFF2CC")
FILL_H = PatternFill("solid", fgColor="146C43")
FILL_S = PatternFill("solid", fgColor="E2EFDA")
FILL_OK = PatternFill("solid", fgColor="C6EFCE")
thin = Side(style="thin", color="999999"); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)

def name(n, ref): wb.defined_names[n] = DefinedName(n, attr_text=ref)
def put(ws, ref, v, kind="n", fmt=None, bold=False):
    c = ws[ref]; c.value = v
    c.font = F_IN if kind == "in" else (F_B if bold else F_N)
    if kind == "in": c.fill = FILL_IN
    if fmt: c.number_format = fmt
    return c
def sec(ws, r, text, ncol=5):
    for i in range(1, ncol+1):
        ws.cell(r, i).fill = FILL_H
    ws.cell(r, 1, text).font = F_H

# ---------------- Thong_tin
ws = wb.active; ws.title = "Thong_tin"
ws["A1"] = "TÍNH LÚN CHO HỆ COPPHA ĐẤT – TCVN 9362:2026"; ws["A1"].font = F_T
ws["A2"] = "Ô nền vàng, chữ xanh = số liệu nhập. Ô còn lại là công thức."; ws["A2"].font = F_N
rows = [
 (4,"Tên dự án","Tên dự án","in",None,"Đầu trang thuyết minh"),
 (5,"Số mục thuyết minh",16,"in",None,"Mẫu: mục 16"),
 (6,"Tên thuyết minh (chân trang)","Thuyết Minh Tính Toán Biện Pháp Thi Công Phần Hầm","in",None,""),
 (7,"Người lập / ngày","","in",None,""),
 (9,"Cao độ mặt đất tự nhiên (m)",0,"in","0.00","Gốc tính độ sâu"),
 (10,"Cao độ mực nước ngầm (m)",-1.2,"in","0.00","Âm so với mặt đất"),
 (11,"Chiều sâu MNN kể từ mặt đất W (m)","=C9-C10","n","0.00",""),
 (12,"Trọng lượng riêng của nước γw (kN/m³)",10,"in","0.0","Đẩy nổi: γ' = γ − γw"),
 (13,"Trọng lượng riêng bê tông cốt thép γbt (kN/m³)",25,"in","0.0",""),
 (15,"Hệ số β (công thức 17, 20)",0.8,"in","0.00","5.6.3.1"),
 (16,"Tỉ số Ee / E (gia tải lại / gia tải)",5,"in","0.0","Chú thích 1, 5.6.3.1 (công trình cấp C1, C2 khi không có thí nghiệm)"),
 (17,"Hệ số γc2",1,"in","0.00","Bảng 2 – sơ đồ kết cấu mềm lấy 1 (chú thích 2)"),
 (18,"Hệ số k",1.1,"in","0.00","5.6.2.1: k = 1 nếu φ, c thí nghiệm trực tiếp; k = 1,1 nếu lấy từ bảng Phụ lục A"),
 (19,"Mở rộng tầng chịu nén hết lớp yếu E ≤ 7 MPa (Có/Không)","Có","in",None,"5.6.3.11"),
 (20,"Môđun lớp yếu E ≤ … (kPa)",7000,"in","0","5.6.3.11"),
 (21,"Độ lún cho phép [s]u (cm) – giả định, thiết kế chọn",2.0,"in","0.00","CHƯA có trong tiêu chuẩn cho coppha – anh nhập theo yêu cầu"),
 (22,"Hệ số an toàn FS (kiểm tra qu theo Vesic)",2.0,"in","0.00","Sơ bộ lấy 2,0 ÷ 3,0; chọn theo yêu cầu thiết kế"),
]
for r,lab,v,kind,fmt,note in rows:
    ws.cell(r,1,lab).font = F_N
    put(ws, f"C{r}", v, kind, fmt)
    ws.cell(r,5,note).font = Font(name="Arial", size=9, italic=True, color="666666")
ws["A23"] = "THÔNG TIN XUẤT THUYẾT MINH WORD (bìa, đầu trang, trang ký)"; ws["A23"].font = F_B
extra = [(24,"Hạng mục","Thuyết minh tính toán tính lún hệ coppha đất"),(25,"Gói thầu","Tên gói thầu"),
 (26,"Chủ đầu tư","TÊN CHỦ ĐẦU TƯ"),(27,"Tư vấn giám sát","TÊN ĐƠN VỊ TƯ VẤN GIÁM SÁT"),(28,"Nhà thầu","TÊN NHÀ THẦU"),
 (29,"Đơn vị thẩm tra","TÊN ĐƠN VỊ THẨM TRA"),(30,"Trạng thái hồ sơ (ô góc phải đầu trang)","HỒ SƠ THẨM TRA"),
 (31,"Tiêu đề bìa (dòng dưới 'THUYẾT MINH')","TÍNH LÚN HỆ COPPHA ĐẤT"),(32,"Tiêu đề trang tên (dòng dưới 'THUYẾT MINH TÍNH TOÁN')","TÍNH LÚN HỆ COPPHA ĐẤT"),
 (33,"Dấu thập phân trong Word (, hoặc .)",","),(34,"Công thức dạng Equation của Word (Có/Không)","Có"),
 (35,"Đường dẫn file mẫu .dotx (để trống = cùng thư mục với file Excel)","")]
for r,lab,v in extra:
    ws.cell(r,1,lab).font = F_N; put(ws, f"C{r}", v, "in")
for n,r in [("PRJ",4),("SEC",5),("FOOT",6),("GROUND",9),("W",11),("GW",12),("GBT",13),("BETA",15),("KE",16),("GAMMA_C2",17),("KK",18),("SOFTEXT",19),("ESOFT",20),("SU",21),("FSV",22)]:
    name(n, f"Thong_tin!$C${r}")
ws.column_dimensions["A"].width = 58; ws.column_dimensions["B"].width = 2; ws.column_dimensions["C"].width = 60; ws.column_dimensions["E"].width = 80

# ---------------- Bang_tra
bt = wb.create_sheet("Bang_tra")
bt["A1"] = "Bảng 4 – Hệ số α (TCVN 9362:2026)"; bt["A1"].font = F_B
hdr = ["ξ = 2z/b","Tròn",1.0,1.4,1.8,2.4,3.2,5.0,10.0]
for j,h in enumerate(hdr): 
    c = bt.cell(2,1+j,h); c.font = F_B; c.fill = FILL_S; c.border = BOX
bt["J2"] = "← η = L/b (cột cuối = băng, η ≥ 10)"; bt["J2"].font = Font(name="Arial", size=9, italic=True)
for i,(xi,vals) in enumerate(ALPHA):
    r = 3+i
    bt.cell(r,1,xi).number_format = "0.0"
    for j,v in enumerate(vals):
        c = bt.cell(r,2+j,v); c.number_format = "0.000"; c.border = BOX
n4 = 3+len(ALPHA)-1
name("T4_XI", f"Bang_tra!$A$3:$A${n4}")
name("T4_ALPHA", f"Bang_tra!$B$3:$I${n4}")
name("T4_ETA", "Bang_tra!$C$2:$I$2")
bt["L1"] = "Bảng 3 – Hệ số Mγ, Mq, Mc"; bt["L1"].font = F_B
for j,h in enumerate(["φII (độ)","Mγ","Mq","Mc"]):
    c = bt.cell(2,12+j,h); c.font = F_B; c.fill = FILL_S; c.border = BOX
for i,(ph,a,b,c_) in enumerate(MGQC):
    for j,v in enumerate((ph,a,b,c_)):
        c = bt.cell(3+i,12+j,v); c.border = BOX
        if j: c.number_format = "0.00"
n3 = 3+len(MGQC)-1
for nm,col in (("T3_PHI","L"),("T3_MG","M"),("T3_MQ","N"),("T3_MC","O")):
    name(nm, f"Bang_tra!${col}$3:${col}${n3}")
bt["Q1"] = "Bảng 2 – Hệ số γc1 (đất sét)"; bt["Q1"].font = F_B
for i,(a,b) in enumerate([("I_L ≤ 0,25",1.25),("0,25 < I_L ≤ 0,5",1.2),("I_L > 0,5",1.1)]):
    bt.cell(2+i,17,a); bt.cell(2+i,18,b)
bt["Q6"] = "Đất cát: γc1 lấy theo Bảng 2 tuỳ loại cát (nhập tay ở từng sheet)."
bt.column_dimensions["A"].width = 10; bt.column_dimensions["Q"].width = 22

# ---------------- Dia_chat
dc = wb.create_sheet("Dia_chat")
dc["A1"] = "THÔNG SỐ ĐỊA CHẤT CÔNG TRÌNH"; dc["A1"].font = F_T
sec(dc,3,"A. Chỉ tiêu cơ lý các lớp đất",9)
h = ["STT","Tên lớp","Loại đất","γ (kN/m³)","φ (độ)","c (kPa)","N-SPT","E (MPa)","I_L"]
for j,t in enumerate(h):
    c = dc.cell(4,1+j,t); c.font = F_B; c.fill = FILL_S; c.border = BOX; c.alignment = Alignment(horizontal="center", wrap_text=True)
props = [("A","Cát",19.50,29.23,5.40,0.00,2.70,""),("1a","Sét",15.10,3.57,7.20,1.55,2.26,0.75),("1b","Sét",16.60,4.90,10.50,2.00,2.40,0.75),
         ("2","Sét",19.60,14.58,30.80,16.33,10.70,0.35),("3","Cát",21.00,32.73,8.40,32.00,21.10,""),("4","Sét",20.30,16.28,42.50,7.00,12.80,0.25),
         ("5","Cát",21.30,33.68,9.90,23.33,27.40,""),("L1","Sét",18.20,7.33,18.20,46.00,3.90,0.50)]
for i,p in enumerate(props):
    r = 5+i; dc.cell(r,1,i+1).font = F_N
    for j,v in enumerate(p):
        put(dc, f"{CL(2+j)}{r}", v, "in", "0.00" if j>=2 else None)
dc["K4"] = "Ghi chú"; dc["K4"].font = F_B
dc["K5"] = "I_L: giả định (file mẫu không có) – cần thay bằng số liệu báo cáo khảo sát. Chỉ lớp sét dưới đáy móng ảnh hưởng γc1."
dc["K5"].font = Font(name="Arial", size=9, italic=True, color="C00000")
dc["K6"] = "E có thể tính theo Tassios–Anagnostopoulos (mẫu): E = [a + c(N_SPT+6)]/10, hoặc nhập theo báo cáo."
dc["K6"].font = Font(name="Arial", size=9, italic=True, color="666666")
sec(dc,15,"B. Địa tầng (độ sâu kể từ mặt đất tự nhiên)",16)
h2 = ["STT","Tên lớp","Loại đất","Độ dày (m)","Cao độ đỉnh (m)","Cao độ đáy (m)","Độ sâu đỉnh (m)","Độ sâu đáy (m)","γ (kN/m³)","φ (độ)","c (kPa)","E (kPa)","I_L","σzg tại đỉnh (kPa)","Dày phần khô (m)","Dày phần ngập (m)"]
for j,t in enumerate(h2):
    c = dc.cell(16,1+j,t); c.font = F_B; c.fill = FILL_S; c.border = BOX; c.alignment = Alignment(horizontal="center", wrap_text=True)
dc.row_dimensions[16].height = 42
strat = [("A",2.0),("1a",23.6),("1b",3.4),("3",12.7),("4",5.3),("5",26.5),(None,0),(None,0)]
S0 = 17
for i,(nm,th) in enumerate(strat):
    r = S0+i
    dc.cell(r,1,i+1).font = F_N
    put(dc,f"B{r}",nm,"in"); put(dc,f"D{r}",th,"in","0.00")
    look = lambda col: f'=IFERROR(VLOOKUP($B{r},$B$5:$I$12,{col},FALSE),0)'
    put(dc,f"C{r}",f'=IFERROR(VLOOKUP($B{r},$B$5:$I$12,2,FALSE),"")')
    put(dc,f"E{r}", "=GROUND" if i==0 else f"=F{r-1}","n","0.00")
    put(dc,f"F{r}",f"=E{r}-D{r}","n","0.00")
    put(dc,f"G{r}",f"=GROUND-E{r}","n","0.00"); put(dc,f"H{r}",f"=GROUND-F{r}","n","0.00")
    put(dc,f"I{r}",look(3),"n","0.00"); put(dc,f"J{r}",look(4),"n","0.00"); put(dc,f"K{r}",look(5),"n","0.00")
    put(dc,f"L{r}",f'=IFERROR(VLOOKUP($B{r},$B$5:$I$12,7,FALSE)*1000,0)',"n","0")
    put(dc,f"M{r}",f'=IFERROR(N(VLOOKUP($B{r},$B$5:$I$12,8,FALSE)),0)',"n","0.00")
    put(dc,f"O{r}",f"=MAX(0,MIN(H{r},W)-G{r})","n","0.00"); put(dc,f"P{r}",f"=D{r}-O{r}","n","0.00")
    put(dc,f"N{r}", 0 if i==0 else f"=N{r-1}+I{r-1}*O{r-1}+(I{r-1}-GW)*P{r-1}","n","0.00")
S1 = S0+len(strat)-1
for nm,col in (("ST_TYPE","C"),("ST_TOP","G"),("ST_BOT","H"),("ST_GAM","I"),("ST_PHI","J"),("ST_C","K"),("ST_E","L"),("ST_IL","M"),("ST_SIG","N")):
    name(nm, f"Dia_chat!${col}${S0}:${col}${S1}")
for c_,w in zip("ABCDEFGHIJKLMNOP",[6,10,10,11,11,11,11,11,11,10,10,11,8,14,12,12]): dc.column_dimensions[c_].width = w

def SIG(dexpr, kcell=None):
    k = f"MATCH({dexpr},ST_TOP,1)"
    t = f"INDEX(ST_TOP,{k})"; g = f"INDEX(ST_GAM,{k})"
    dry = f"MAX(0,MIN({dexpr},W)-{t})"
    return f"INDEX(ST_SIG,{k})+{g}*{dry}+({g}-GW)*(({dexpr})-{t}-{dry})"

# ---------------- Case sheets
NB = 150
def case_sheet(title, label, X, Y, H, hf, p2, sheet_note):
    ws = wb.create_sheet(title)
    ws["A1"] = f"TÍNH LÚN VÀ KIỂM TRA SỨC CHỊU TẢI – {label}"; ws["A1"].font = F_T
    for c_,w in zip("ABCDE",[56,10,14,10,60]): ws.column_dimensions[c_].width = w
    def line(r, lab, sym, v, unit="", kind="n", fmt="0.00", note=""):
        ws.cell(r,1,lab).font = F_N; ws.cell(r,2,sym).font = F_N
        put(ws,f"C{r}",v,kind,fmt); ws.cell(r,4,unit).font = F_N
        ws.cell(r,5,note).font = Font(name="Arial", size=9, italic=True, color="666666")
    sec(ws,3,"1. Thông số đầu vào")
    line(4,"Cấu kiện tính","",label,"","in",None, sheet_note)
    line(5,"Cao độ mực nước ngầm","","=GROUND-W","m","n","0.00","Thong_tin")
    line(6,"Chiều dài đáy móng","X=",X,"m","in")
    line(7,"Chiều rộng đáy móng","Y=b=",Y,"m","in")
    line(8,"Chiều cao móng (cấu kiện)","H=",H,"m","in")
    line(9,"Diện tích đáy móng","F=","=C6*C7","m²")
    line(10,"Cao độ đáy móng so với MĐTN","hf=",hf,"m","in")
    line(11,"Chiều sâu đáy móng (so với mặt đất)","Df=","=GROUND-C10","m")
    sec(ws,13,"2. Áp lực tính toán")
    line(14,"Áp lực do bê tông cốt thép","p1=","=C8*GBT","kPa")
    line(15,"Áp lực do bê tông lót","p2=",p2,"kPa","in")
    line(16,"Áp lực do ván khuôn","p3=",0.11,"kPa","in")
    line(17,"Áp lực do người và dụng cụ thi công","p4=",2.5,"kPa","in")
    line(18,"Áp lực do đầm rung","p5=",2.0,"kPa","in")
    line(19,"Áp lực do ngoại lực dưới đáy móng","p=","=SUM(C14:C18)","kPa",bold=False) if False else line(19,"Áp lực do ngoại lực dưới đáy móng","p=","=SUM(C14:C18)","kPa")
    line(20,"Áp lực thiên nhiên σzg,0 tại đáy móng (trọng lượng đất phía trên, có đẩy nổi)","pd=","="+SIG("C11"),"kPa","n","0.00","5.6.3.10, công thức (24)")
    line(21,"Áp lực thêm thẳng đứng dưới đáy móng p0 = p − pd","p0=","=C19-C20","kPa")
    sec(ws,23,"3. Kiểm tra sức chịu tải – cường độ tính toán Rd,SLS (5.6.2.1, công thức 6)")
    line(24,"Chiều dày lớp đất tính trung bình dưới đáy móng","z=","=IF(C7<10,C7/2,4+0.1*C7)","m","n","0.00","5.6.2.4: z = b/2 (b<10 m)")
    for j,t in enumerate(["Lớp","Đỉnh (m)","Đáy (m)","Phần giao (m)","φ·giao","c·giao"]):
        c = ws.cell(25,1+j,t) if j<5 else ws.cell(25,7,t); c.font = F_B; c.fill = FILL_S
    ws["F25"] = "φ·giao"; ws["F25"].font = F_B; ws["F25"].fill = FILL_S
    ws["G25"] = "c·giao"; ws["G25"].font = F_B; ws["G25"].fill = FILL_S
    for i in range(8):
        r = 26+i; sr = S0+i
        put(ws,f"A{r}",f'=IF(Dia_chat!B{sr}="","",Dia_chat!B{sr})')
        put(ws,f"B{r}",f"=Dia_chat!G{sr}","n","0.00"); put(ws,f"C{r}",f"=Dia_chat!H{sr}","n","0.00")
        put(ws,f"D{r}",f"=MAX(0,MIN(C{r},$C$11+$C$24)-MAX(B{r},$C$11))","n","0.00")
        put(ws,f"F{r}",f"=D{r}*Dia_chat!J{sr}","n","0.000"); put(ws,f"G{r}",f"=D{r}*Dia_chat!K{sr}","n","0.000")
    ws.cell(34,1,"Tổng").font = F_B
    put(ws,"D34","=SUM(D26:D33)","n","0.00"); put(ws,"F34","=SUM(F26:F33)","n","0.000"); put(ws,"G34","=SUM(G26:G33)","n","0.000")
    line(35,"Góc ma sát trong của đất dưới đáy móng (TB gia quyền)","φII=","=F34/D34","độ")
    line(36,"Lực dính của đất dưới đáy móng","cII=","=G34/D34","kPa")
    line(37,"Dung trọng đất ngay dưới đáy móng (có đẩy nổi)","γII=","=("+SIG("(C11+C24)")+"-C20)/C24","kN/m³")
    line(38,"Dung trọng TB đất phía trên đáy móng","γ'II=","=C20/C11","kN/m³")
    def mi(col): return f"=INDEX({col},MIN(INT(C35),44)+1)+(C35-MIN(INT(C35),44))*(INDEX({col},MIN(INT(C35),44)+2)-INDEX({col},MIN(INT(C35),44)+1))"
    line(39,"Hệ số Mγ (Bảng 3)","Mγ=",mi("T3_MG"),"","n","0.0000")
    line(40,"Hệ số Mq (Bảng 3)","Mq=",mi("T3_MQ"),"","n","0.0000")
    line(41,"Hệ số Mc (Bảng 3)","Mc=",mi("T3_MC"),"","n","0.0000")
    line(42,"Hệ số kz","kz=","=IF(C7<10,1,8/C7+0.2)","")
    line(43,"Loại đất ngay dưới đáy móng","","=INDEX(ST_TYPE,MATCH(C11+0.0001,ST_TOP,1))","","n",None)
    line(44,"Chỉ số sệt I_L của lớp đó","I_L=","=INDEX(ST_IL,MATCH(C11+0.0001,ST_TOP,1))","","n","0.00","Nhập ở sheet Dia_chat")
    line(45,"γc1 cho đất cát (nhập tay, Bảng 2)","γc1(cát)=",1.4,"","in","0.00","Chỉ dùng khi lớp dưới đáy móng là cát")
    line(46,"Hệ số điều kiện làm việc γc1 (Bảng 2)","γc1=",'=IF(C43="Sét",IF(C44<=0.25,1.25,IF(C44<=0.5,1.2,1.1)),C45)',"","n","0.00")
    line(47,"Hệ số điều kiện làm việc γc2","γc2=","=GAMMA_C2","")
    line(48,"Hệ số k","k=","=KK","")
    line(49,"Chiều sâu đặt móng tính từ cao độ quy hoạch","d1=","=C11","m","n","0.00","Không có tầng hầm: d1 = d")
    line(50,"Chiều sâu tầng hầm","db=",0,"m","in","0.00")
    line(51,"Cường độ tính toán của đất nền","Rd,SLS=","=C46*C47/C48*(C39*C42*C7*C37+C40*C49*C38+(C40-1)*C50*C38+C41*C36)","kPa","n","0.00")
    line(52,"Kiểm tra p ≤ Rd,SLS","",'=IF(C19<=C51,"ĐẠT","KHÔNG ĐẠT")',"","n",None)
    line(53,"Hệ số sử dụng p / Rd,SLS","","=C19/C51","","n","0.000")
    sec(ws,55,"4. Tính lún (5.6.3) – phương pháp tổng từng lớp")
    line(56,"Tỉ số cạnh η = L/b","η=","=MAX(C6,C7)/MIN(C6,C7)","","n","0.000")
    line(57,"Chiều dày lớp phân chia lớn nhất hi ≤ 0,4b","hi=","=0.4*C7","m","n","0.000","5.6.3.1")
    line(58,"Chiều dày tầng chịu nén tối thiểu Hmin","Hmin=","=IF(C7<=10,C7/2,IF(C7<=60,4+0.1*C7,10))","m","n","0.00","5.6.3.11")
    line(59,"η quy đổi (1…10) và cột tra α","η'=","=MIN(MAX(C56,1),10)","","n","0.000","Bảng 4: η ≥ 10 lấy cột băng; nội suy giữa các cột")
    line(60,"Chỉ số cột j1 trong Bảng 4","j1=","=MIN(MATCH(C59,T4_ETA,1),6)","","n","0")
    line(61,"Hệ số nội suy theo η","wη=","=(C59-INDEX(T4_ETA,C60))/(INDEX(T4_ETA,C60+1)-INDEX(T4_ETA,C60))","","n","0.0000")
    B1 = 90; B2 = B1+NB   # hàng đầu / cuối khối bảng
    # khối 1: xác định Hc
    hd = ["j","z (m)","ξ=2z/b","hàng r","wξ","α(j1)","α(j1+1)","α","σzp=α·p","Độ sâu D (m)","lớp k","σzg (kPa)","σzp≤0,5σzg","σzp≤0,2σzg"]
    for j,t in enumerate(hd):
        c = ws.cell(B1-1,1+j,t); c.font = F_B; c.fill = FILL_S; c.alignment = Alignment(wrap_text=True, horizontal="center")
    ws.cell(B1-2,1,"Khối 1 – lưới z = j·hi để xác định Hc").font = F_B
    hd2 = ["zb=min(z,Hc)","ξ","hàng r","wξ","α(j1)","α(j1+1)","α","hi (m)","Độ sâu giữa lớp (m)","lớp k","E (kPa)","Ee (kPa)","σzp,i (kPa)","Δs (cm)"]
    for j,t in enumerate(hd2):
        c = ws.cell(B1-1,16+j,t); c.font = F_B; c.fill = FILL_S; c.alignment = Alignment(wrap_text=True, horizontal="center")
    ws.cell(B1-2,16,"Khối 2 – các lớp tính lún trong phạm vi Hc").font = F_B
    ws.row_dimensions[B1-1].height = 30
    def alpha_cols(r, xi_cell, c_xi, c_r, c_w, c_a1, c_a2, c_a):
        put(ws,f"{c_r}{r}",f"=MIN(MATCH(MIN({xi_cell},12),T4_XI,1),30)","n","0")
        put(ws,f"{c_w}{r}",f"=(MIN({xi_cell},12)-INDEX(T4_XI,{c_r}{r}))/(INDEX(T4_XI,{c_r}{r}+1)-INDEX(T4_XI,{c_r}{r}))","n","0.0000")
        for cc,jx in ((c_a1,"$C$60"),(c_a2,"($C$60+1)")):
            put(ws,f"{cc}{r}",f"=INDEX(T4_ALPHA,{c_r}{r},{jx}+1)*(1-{c_w}{r})+INDEX(T4_ALPHA,{c_r}{r}+1,{jx}+1)*{c_w}{r}","n","0.0000")
        put(ws,f"{c_a}{r}",f"={c_a1}{r}*(1-$C$61)+{c_a2}{r}*$C$61","n","0.0000")
    for j in range(NB+1):
        r = B1+j
        put(ws,f"A{r}",j,"n","0"); put(ws,f"B{r}",f"=A{r}*$C$57","n","0.000")
        put(ws,f"C{r}",f"=2*B{r}/$C$7","n","0.000")
        alpha_cols(r,f"C{r}","C","D","E","F","G","H")
        put(ws,f"I{r}",f"=H{r}*$C$19","n","0.00")
        put(ws,f"J{r}",f"=$C$11+B{r}","n","0.000")
        put(ws,f"K{r}",f"=MATCH(J{r},ST_TOP,1)","n","0")
        put(ws,f"L{r}","="+SIG(f"J{r}"),"n","0.00")
        put(ws,f"M{r}",f"=IF(I{r}<=0.5*L{r},1,0)","n","0"); put(ws,f"N{r}",f"=IF(I{r}<=0.2*L{r},1,0)","n","0")
    rg = lambda c: f"${c}${B1}:${c}${B1+NB}"
    line(62,"Độ sâu đầu tiên có σzp ≤ 0,5σzg","z0,5=",f'=IFERROR(INDEX({rg("B")},MATCH(1,{rg("M")},0)),"vượt lưới")',"m","n","0.000","5.6.3.11")
    line(63,"Hc0 = max(z0,5 ; Hmin)","Hc0=","=MAX(C62,C58)","m","n","0.000")
    line(64,"Lớp đất chứa đáy tầng chịu nén tạm tính","k=","=MATCH(C11+C63,ST_TOP,1)","","n","0")
    line(65,"Môđun biến dạng của lớp đó","E=","=INDEX(ST_E,C64)","kPa","n","0")
    line(66,"Lớp yếu (E ≤ 7 MPa)?","",'=IF(C65<=ESOFT,"Có","Không")',"","n",None)
    line(67,"Độ sâu đầu tiên có σzp ≤ 0,2σzg","z0,2=",f'=IFERROR(INDEX({rg("B")},MATCH(1,{rg("N")},0)),"vượt lưới")',"m","n","0.000")
    line(68,"Chiều dày tầng chịu nén Hc","Hc=",'=IF(AND(C66="Có",SOFTEXT="Có"),MAX(INDEX(ST_BOT,C64)-C11,C67),C63)',"m","n","0.000","Lớp yếu: tính hết lớp (5.6.3.11)")
    line(69,"Kiểm tra Hc nằm trong lưới tính","",f'=IF(C68<=B{B2},"OK","TĂNG SỐ LỚP")',"","n",None)
    line(70,"σzp,0 = p so với σzg,0","",'=IF(C19<=C20,"p ≤ σzg,0: dùng (20) – chỉ gia tải lại","p > σzg,0: dùng (17)")',"","n",None,"5.6.3.5")
    line(71,"Số lớp tính lún","n=",f'=COUNTIF({rg("W").replace(str(B1),str(B1+1))},">0")',"","n","0")
    line(72,"ĐỘ LÚN CỦA NỀN s","s=",f'=SUM({rg("AC")})',"cm","n","0.000")
    ws["C72"].font = F_B; ws["C72"].fill = FILL_OK
    line(73,"Độ lún cho phép [s]u","[s]u=","=SU","cm","n","0.00","Giả định, xem Thong_tin")
    line(74,"Kiểm tra s ≤ [s]u","",'=IF(C72<=C73,"ĐẠT","KHÔNG ĐẠT")',"","n",None)
    for j in range(NB+1):
        r = B1+j
        put(ws,f"P{r}",f"=MIN(B{r},$C$68)","n","0.000")
        put(ws,f"Q{r}",f"=2*P{r}/$C$7","n","0.000")
        alpha_cols(r,f"Q{r}","Q","R","S","T","U","V")
        if j==0: continue
        put(ws,f"W{r}",f"=P{r}-P{r-1}","n","0.000")
        put(ws,f"X{r}",f"=$C$11+(P{r-1}+P{r})/2","n","0.000")
        put(ws,f"Y{r}",f"=MATCH(X{r},ST_TOP,1)","n","0")
        put(ws,f"Z{r}",f"=INDEX(ST_E,Y{r})","n","0"); put(ws,f"AA{r}",f"=KE*Z{r}","n","0")
        put(ws,f"AB{r}",f"=(V{r-1}+V{r})/2*$C$19","n","0.00")
        put(ws,f"AC{r}",f"=IF(W{r}<=0,0,BETA*(V{r-1}+V{r})/2*IF($C$19<=$C$20,$C$19*W{r}/AA{r},($C$19-$C$20)*W{r}/Z{r}+$C$20*W{r}/AA{r})*100)","n","0.0000")
    sec(ws,75,"5. Văn bản kết luận (dùng cho xuất thuyết minh Word)")
    tx = lambda r,lab,f: (ws.cell(r,1,lab).__setattr__("font",F_N), put(ws,f"C{r}",f))
    R2 = lambda ref,n=2: f"ROUND({ref},{n})"
    tx(76,"Nhận xét ổn định",'=IF(C19<=C51,"Đất nền đảm bảo điều kiện ổn định.","Đất nền KHÔNG đảm bảo điều kiện ổn định, cần mở rộng diện tích đáy móng.")')
    tx(77,"Phát biểu p0",f'="Áp lực thêm thẳng đứng dưới đáy móng: p0 = p − pd = "&{R2("C21")}&" kPa "&IF(C21<0,"< 0","> 0")&"."')
    tx(78,"Phát biểu phương pháp lún",'=IF(C19<=C20,"Áp lực do ngoại lực dưới đáy móng nhỏ hơn áp lực thiên nhiên trong đất tại đáy móng do trọng lượng của đất phía trên (p ≤ σzg,0). Nền không bị gia tải thêm so với trạng thái ban đầu mà chỉ được gia tải lại sau khi đào đất, nên độ lún tính theo công thức (20) với môđun gia tải lại Ee = "&KE&"·E.","Áp lực do ngoại lực lớn hơn áp lực thiên nhiên tại đáy móng (p > σzg,0): độ lún tính theo công thức (17).")')
    tx(79,"Nhận xét lún",f'="Độ lún của nền dưới "&LOWER(C4)&" s = "&{R2("C72")}&" cm "&IF(C72<=C73,"≤","> ")&" [s]u = "&{R2("C73",1)}&" cm (giá trị [s]u là giả định, do thiết kế chọn)."')
    tx(80,"So sánh p và Rd,SLS",f'="p = "&{R2("C19")}&" kPa "&IF(C19<=C51,"<","≥")&" Rd,SLS = "&{R2("C51")}&" kPa"')
    tx(81,"Phương trình thay số Rd,SLS (UnicodeMath)",f'="R_(d,SLS)=("&{R2("C46")}&"×"&{R2("C47")}&")/"&{R2("C48")}&" [ "&{R2("C39",4)}&"×"&{R2("C42")}&"×"&{R2("C7")}&"×"&{R2("C37")}&"+"&{R2("C40",4)}&"×"&{R2("C49")}&"×"&{R2("C38")}&IF(C50>0,"+("&{R2("C40",4)}&"−1)×"&{R2("C50")}&"×"&{R2("C38")},"")&"+"&{R2("C41",3)}&"×"&{R2("C36")}&" ]="&{R2("C51")}&" ""kPa"""')
    tx(82,"Kết luận hạng mục",'=IF(AND(C19<=C51,C72<=C73),"Đạt","Không đạt")')
    ws.freeze_panes = "A3"
    return ws
case_sheet("Dam","HỆ COPPHA DẦM",12.0,0.80,0.90,-6.80,2.5,"Dầm có tiết diện lớn nhất (mẫu: DY1A)")
case_sheet("San","HỆ COPPHA SÀN",12.0,1.22,0.20,-5.90,0.0,"Móng đơn = 1 tấm ván lớn nhất (mẫu)")

# ---------------- Vesic
vs = wb.create_sheet("Vesic")
vs["A1"] = "KIỂM TRA SỨC CHỊU TẢI CỰC HẠN CỦA ĐẤT NỀN – PHƯƠNG PHÁP VESIC (1973/1975)"; vs["A1"].font = F_T
vs["A2"] = "Móng đặt tại đáy hố đào, đất dưới đáy móng theo lớp tại cao độ đáy móng; q = σzg,0 (đã đẩy nổi), γ dưới móng đã đẩy nổi. Tải đúng tâm, thẳng đứng."; vs["A2"].font = F_N
for c_,w in zip("ABCDE",[62,12,14,14,40]): vs.column_dimensions[c_].width = w
sec(vs,3,"Hạng mục",5)
vs["C3"] = "Hệ coppha dầm"; vs["D3"] = "Hệ coppha sàn"
for c_ in "CD": vs[f"{c_}3"].font = F_H
def vl(r, lab, sym, f, unit="", fmt="0.00", note="", bold=False):
    vs.cell(r,1,lab).font = F_N; vs.cell(r,2,sym).font = F_N
    for col, sh in (("C","Dam"),("D","San")):
        put(vs, f"{col}{r}", f.replace("§", sh).replace("@", col), "n", fmt, bold)
    vs.cell(r,5,(unit+"  "+note).strip()).font = Font(name="Arial", size=9, italic=True, color="666666")
vl(4,"Chiều rộng móng B = min(b, L)","B=","=MIN(§!C6,§!C7)","m")
vl(5,"Chiều dài móng L = max(b, L)","L=","=MAX(§!C6,§!C7)","m")
vl(6,"Chiều sâu đặt móng","Df=","=§!C11","m")
vl(7,"Áp lực dưới đáy móng do ngoại lực","p=","=§!C19","kPa")
vl(8,"Phụ tải bên cạnh móng q = σzg,0 (có đẩy nổi)","q=","=§!C20","kPa","","Thay cho q = Σγh của bảng Vesic gốc")
vl(9,"Dung trọng đất dưới đáy móng (đẩy nổi)","γ'=","=§!C37","kN/m³","","Có xét MNN")
vl(10,"Góc ma sát trong lớp đất tại đáy móng","φ=","=INDEX(ST_PHI,MATCH(@6+0.0001,ST_TOP,1))","độ")
vl(11,"Lực dính lớp đất tại đáy móng","c=","=INDEX(ST_C,MATCH(@6+0.0001,ST_TOP,1))","kPa")
vl(12,"Hệ số an toàn","FS=","=FSV","","0.00","Thong_tin!C22")
vl(13,"φ (rad)","","=RADIANS(@10)","","0.0000")
vl(14,"Nq = e^(π·tanφ)·tan²(45°+φ/2)","Nq=","=EXP(PI()*TAN(@13))*TAN(RADIANS(45)+@13/2)^2","","0.000")
vl(15,"Nc = (Nq − 1)·cotφ  (φ = 0: 5,14)","Nc=","=IF(@10=0,5.14,(@14-1)/TAN(@13))","","0.000")
vl(16,"Nγ = 2·(Nq + 1)·tanφ","Nγ=","=2*(@14+1)*TAN(@13)","","0.000")
vl(17,"B/L","B/L=","=@4/@5","","0.000")
vl(18,"Sc = 1 + (B/L)·(Nq/Nc)","Sc=","=1+@17*@14/@15","","0.000")
vl(19,"Sq = 1 + (B/L)·tanφ","Sq=","=1+@17*TAN(@13)","","0.000")
vl(20,"Sγ = max(0,6 ; 1 − 0,4·B/L)","Sγ=","=MAX(0.6,1-0.4*@17)","","0.000")
vl(21,"k = Df/B (Df/B ≤ 1) hoặc arctan(Df/B) (Df/B > 1)","k=","=IF(@4=0,0,IF(@6/@4<=1,@6/@4,ATAN(@6/@4)))","","0.000","rad")
vl(22,"dq = 1 + 2·tanφ·(1 − sinφ)²·k","dq=","=1+2*TAN(@13)*(1-SIN(@13))^2*@21","","0.000")
vl(23,"dc = 1 + 0,4k (φ = 0) hoặc dq − (1 − dq)/(Nc·tanφ)","dc=","=IF(@10=0,1+0.4*@21,@22-(1-@22)/(@15*TAN(@13)))","","0.000")
vl(24,"dγ","dγ=","=1","","0.000")
vl(25,"Thành phần lực dính c·Nc·Sc·dc","","=@11*@15*@18*@23","kPa","0.00")
vl(26,"Thành phần phụ tải q·Nq·Sq·dq","","=@8*@14*@19*@22","kPa","0.00")
vl(27,"Thành phần trọng lượng 0,5·γ'·B·Nγ·Sγ·dγ","","=0.5*@9*@4*@16*@20*@24","kPa","0.00")
vl(28,"Sức chịu tải cực hạn qu","qu=","=@25+@26+@27","kPa","0.00","",True)
vl(29,"Sức chịu tải cho phép qa = qu / FS","qa=","=@28/@12","kPa","0.00","",True)
vl(30,"Kiểm tra p ≤ qa","",'=IF(@7<=@29,"ĐẠT","KHÔNG ĐẠT")',"","@")
vl(31,"Hệ số sử dụng p / qa","","=@7/@29","","0.000")
vl(32,"Hệ số an toàn thực tế qu / p","FSthực=","=@28/@7","","0.00")
vl(33,"Đối chiếu Rd,SLS (TCVN 9362:2026)","Rd,SLS=","=§!C51","kPa","0.00")
for c_ in "CD":
    vs[f"{c_}28"].fill = FILL_OK; vs[f"{c_}29"].fill = FILL_OK
sec(vs,35,"Văn bản (dùng cho xuất thuyết minh Word)",5)
def vt(r, lab, f):
    vs.cell(r,1,lab).font = F_N
    for col in "CD": put(vs, f"{col}{r}", f.replace("@", col))
vt(36,"Phương trình thay số qu (UnicodeMath)",'="q_u="&ROUND(@25,2)&"+"&ROUND(@8,2)&"×"&ROUND(@14,3)&"×"&ROUND(@19,3)&"×"&ROUND(@22,3)&"+"&ROUND(0.5,1)&"×"&ROUND(@9,2)&"×"&ROUND(@4,2)&"×"&ROUND(@16,3)&"×"&ROUND(@20,3)&"×1="&ROUND(@28,2)&" ""kPa"""')
vt(37,"Phương trình qa","=\"q_a=q_u/FS=\"&ROUND(@28,2)&\"/\"&ROUND(@12,2)&\"=\"&ROUND(@29,2)&\" \"\"kPa\"\"\"")
vt(38,"Nhận xét",'="p = "&ROUND(@7,2)&" kPa "&IF(@7<=@29,"≤","> ")&" qa = "&ROUND(@29,2)&" kPa (qu = "&ROUND(@28,2)&" kPa, FS = "&ROUND(@12,2)&"): "&IF(@7<=@29,"nền đủ khả năng chịu tải theo Vesic.","nền KHÔNG đủ khả năng chịu tải theo Vesic.")')
vt(39,"Kết luận","=IF(@7<=@29,\"Đạt\",\"Không đạt\")")
vs.freeze_panes = "C4"
# ---------------- Mau_TM (kịch bản xuất thuyết minh)
mt = wb.create_sheet("Mau_TM")
for j,t in enumerate(["Loại","Tham số","Nội dung (token {Sheet!Ô:n})","Cột D","Cột E","Cột F","Cột G"]):
    c = mt.cell(1,1+j,t); c.font = F_H; c.fill = FILL_H
for i,row in enumerate(build_script()):
    for j,v in enumerate(row):
        if v != "":
            c = mt.cell(2+i,1+j,v); c.font = F_N; c.alignment = Alignment(wrap_text=(j==2), vertical="top")
for c_,w in zip("ABCDEFG",[8,22,110,16,16,10,8]): mt.column_dimensions[c_].width = w
mt.freeze_panes = "A2"
hd = wb.create_sheet("Huong_dan")
lines = ["XUẤT THUYẾT MINH WORD THEO FORM CC1 (VBA)",
 "1. Đặt chung một thư mục: file Excel này, CC1_Mau_ThuyetMinh.dotx, hinh_so_do_tinh_lun.png.",
 "2. Mở Excel, nhấn Alt+F11 → File → Import File… → chọn modXuatThuyetMinh.bas. Lưu file Excel dạng .xlsm.",
 "3. Điền sheet Thong_tin (tên dự án, gói thầu, chủ đầu tư…), nhập số liệu ở Dia_chat, Dam, San.",
 "4. Alt+F8 → chọn XuatThuyetMinh → Run. Word mở ra, dựng thuyết minh và lưu cùng thư mục.",
 "5. Nội dung chữ của thuyết minh nằm ở sheet Mau_TM (mỗi hàng một đoạn/bảng/công thức); sửa chữ ở đó, không cần sửa VBA.",
 "6. Token {Sheet!Ô:n} lấy số từ ô (n = số chữ số thập phân, t = văn bản). {#CH} {#FIG} {#TBL} là số chương, hình, bảng.",
 "7. Nếu công thức Equation lỗi hiển thị, đặt Thong_tin!C34 = Không để xuất công thức dạng chữ."]
for i,t in enumerate(lines):
    hd.cell(1+i,1,t).font = F_T if i==0 else F_N
hd.column_dimensions["A"].width = 150
wb.save(OUT)
print("saved", OUT)
