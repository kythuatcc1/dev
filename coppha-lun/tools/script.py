"""Kịch bản thuyết minh (sheet Mau_TM): mỗi hàng = 1 phần tử Word.
Loại: H1 H2 H3 P PB(đậm) LBL(đậm nghiêng) BUL EQ FIG CAPT BOX/KV/ENDBOX TBL/TH2/TR/ENDTBL LUN
Token {Sheet!Ô:n} lấy số liệu (n = số lẻ, t = văn bản); {#CH} {#FIG} {#TBL} = số chương / số hình / số bảng."""

def build():
    R = []
    add = lambda *a: R.append(tuple(a) + ("",) * (7 - len(a)))
    h1 = lambda t: add("H1", "", t)
    h2 = lambda t: add("H2", "", t)
    h3 = lambda t: add("H3", "", t)
    p = lambda t: add("P", "", t)
    pb = lambda t: add("PB", "", t)
    lbl = lambda t: add("LBL", "", t)
    bul = lambda t: add("BUL", "", t)
    eq = lambda t: add("EQ", "", t)

    # ================= CHƯƠNG 1 =================
    h1("CƠ SỞ LÝ THUYẾT TÍNH LÚN")
    h2("Cơ sở tính toán")
    p("Cơ sở lý thuyết tính lún được xây dựng dựa trên TCVN 9362:2026 “Thiết kế nền cho nhà và công trình” (thay thế TCVN 9362:2012), mục 5.6 “Tính toán nền theo biến dạng”. Độ lún của nền được xác định theo sơ đồ bán không gian biến dạng tuyến tính (5.6.1.6) bằng phương pháp cộng lún từng lớp (5.6.3.1). Kiểm tra sức chịu tải của đất nền dưới đáy hệ coppha theo cường độ tính toán của đất nền Rd,SLS (5.6.2.1).")
    h2("Sơ đồ tính lún")
    add("FIG", "hinh_so_do_tinh_lun.png", "Hình {#CH}.{#FIG}. Sơ đồ phân bố ứng suất thẳng đứng trong bán không gian biến dạng tuyến tính (theo Hình 2, TCVN 9362:2026)")
    lbl("Với:")
    for t in ["p – Áp lực trung bình dưới đáy móng do tải trọng ngoại lực (kPa)",
              "σzg,0 – Ứng suất thẳng đứng do trọng lượng bản thân của đất tại đáy móng (kPa), có xét đẩy nổi của nước dưới mực nước ngầm; ký hiệu pd trong thuyết minh này",
              "σzg – Ứng suất thẳng đứng do trọng lượng bản thân của đất tại độ sâu z kể từ đáy móng (kPa)",
              "σzp – Ứng suất thẳng đứng do tải trọng ngoài tại độ sâu z kể từ đáy móng (kPa)",
              "b, L – Chiều rộng và chiều dài đáy móng (m); d – Chiều sâu đặt móng (m); Hc – Chiều dày tầng chịu nén (m)"]:
        bul(t)
    h2("Ứng suất thẳng đứng do tải trọng ngoài")
    p("Ứng suất thẳng đứng do tải trọng ngoài tại độ sâu z tính từ đáy móng, theo phương thẳng đứng đi qua tâm đáy móng hình chữ nhật hoặc móng băng (công thức 18):")
    eq("σ_zp=α⋅p")
    bul("α – Hệ số lấy theo Bảng 4 của TCVN 9362:2026, phụ thuộc chiều sâu tương đối ξ = 2z/b và tỉ số cạnh η = L/b. Với các giá trị trung gian của ξ và η, α được nội suy tuyến tính; η ≥ 10 lấy cột móng băng.")
    bul("Bảng 4 chỉ cho đến ξ = 12; ngoài phạm vi này bảng tính giữ nguyên α(ξ = 12), thiên về an toàn.")
    eq("ξ=(2z)/b,   η=L/b")
    h2("Ứng suất do trọng lượng bản thân của đất")
    p("Ứng suất hữu hiệu do trọng lượng bản thân của đất trước khi xây dựng tại độ sâu z kể từ mặt đất (công thức 24), phần đất dưới mực nước ngầm tính đẩy nổi γ' = γ − γw:")
    eq("σ_zg=∑_(i=1)^n▒(γ_i h_i)−u_z")
    p("Ứng suất tại đáy móng σzg,0 (ký hiệu pd – áp lực thiên nhiên tại đáy móng do trọng lượng đất phía trên). Do hố móng được đào đi, nền được dỡ tải một lượng σzg,0; ứng suất tương ứng với phần đất đã lấy ra tại độ sâu z là (công thức 19):")
    eq("σ_(zγ)=α⋅σ_(zg,0)")
    h2("Chiều dày tầng chịu nén")
    p("Ranh giới dưới của tầng chịu nén lấy tại độ sâu z = Hc thỏa điều kiện (5.6.3.11):")
    eq("σ_zp=0,5⋅σ_zg")
    bul("Chiều dày tầng chịu nén tối thiểu: Hmin = b/2 khi b ≤ 10 m.")
    bul("Nếu ranh giới dưới nằm trong lớp đất có môđun biến dạng E ≤ 7 MPa thì chiều dày tầng chịu nén phải bao gồm lớp này; Hc lấy bằng giá trị lớn nhất giữa độ sâu tới đáy lớp này và độ sâu tại đó σzp = 0,2σzg.")
    h2("Độ lún nền móng")
    p("Độ lún nền móng tính theo phương pháp tổng từng lớp (công thức 17):")
    eq("s=β ∑_(i=1)^n▒(((σ_(zp,i)−σ_(zγ,i)) h_i)/E_i)+β ∑_(i=1)^n▒((σ_(zγ,i) h_i)/E_(e,i))")
    p("Khi áp lực trung bình dưới đáy móng p ≤ σzg,0 (nền chỉ chịu gia tải lại), độ lún tính theo công thức (20):")
    eq("s=β ∑_(i=1)^n▒((σ_(zp,i) h_i)/E_(e,i))")
    lbl("Với:")
    for t in ["β – Hệ số không thứ nguyên bằng 0,8",
              "n – Số lớp chia theo độ sâu của tầng chịu nén của nền",
              "hi – Chiều dày lớp đất thứ i, lấy không lớn hơn 0,4b",
              "σzp,i, σzγ,i – Ứng suất trung bình trong lớp thứ i, bằng nửa tổng ứng suất tại giới hạn trên và dưới của lớp",
              "Ei – Môđun biến dạng của lớp đất thứ i theo nhánh gia tải",
              "Ee,i – Môđun biến dạng của lớp đất thứ i theo nhánh gia tải lại; khi không có thí nghiệm, công trình cấp C1, C2 cho phép lấy Ee,i = 5Ei"]:
        bul(t)
    h2("Cường độ tính toán của đất nền")
    p("Áp lực trung bình dưới đáy móng p không được lớn hơn cường độ tính toán của đất nền Rd,SLS (5.6.2.1, công thức 6):")
    eq("R_(d,SLS)=(γ_c1 γ_c2)/k [M_γ k_z b γ_II+M_q d_1 γ'_II+(M_q−1) d_b γ'_II+M_c c_II]")
    lbl("Trong đó:")
    for t in ["γc1, γc2 – Hệ số điều kiện làm việc, lấy theo Bảng 2",
              "k – Hệ số lấy bằng 1 nếu φ, c xác định bằng thí nghiệm trực tiếp; k = 1,1 nếu lấy từ các bảng của Phụ lục A",
              "Mγ, Mq, Mc – Hệ số theo Bảng 3, phụ thuộc góc ma sát trong φII",
              "kz – Hệ số, kz = 1 khi b < 10 m",
              "b – Chiều rộng đáy móng (m); γII – Dung trọng của đất ngay dưới đáy móng (kN/m³); γ'II – Dung trọng trung bình của đất phía trên đáy móng (kN/m³)",
              "cII – Lực dính đơn vị tính toán của đất ngay dưới đáy móng (kPa)",
              "d1 – Chiều sâu đặt móng (m); db – Chiều sâu tầng hầm (m); φII, cII, γII lấy trung bình gia quyền trong lớp dày z = b/2 dưới đáy móng (5.6.2.4)"]:
        bul(t)

    h2("Sức chịu tải cực hạn của đất nền theo Vesic")
    p("Ngoài kiểm tra theo cường độ tính toán Rd,SLS, sức chịu tải cực hạn của đất nền dưới đáy hệ coppha được kiểm tra bổ sung theo lý thuyết Vesic (1973, 1975), với tải trọng đúng tâm, thẳng đứng:")
    eq("q_u=c N_c S_c d_c+q N_q S_q d_q+0,5 γ' B N_γ S_γ d_γ")
    eq("N_q=e^(π tanφ) tan^2(45°+φ/2),   N_c=(N_q−1) cotφ,   N_γ=2(N_q+1) tanφ")
    eq("S_c=1+B/L⋅N_q/N_c,   S_q=1+B/L⋅tanφ,   S_γ=1−0,4 B/L ≥ 0,6")
    eq("d_q=1+2 tanφ (1−sinφ)^2 k,   d_c=d_q−(1−d_q)/(N_c tanφ),   d_γ=1")
    eq("q_a=q_u/FS")
    for t in ["B, L – Cạnh bé và cạnh lớn của đáy móng (m); k = Df/B khi Df/B ≤ 1, k = arctan(Df/B) [rad] khi Df/B > 1",
              "q – Phụ tải bên cạnh móng, lấy bằng σzg,0 (áp lực thiên nhiên tại đáy móng, đã xét đẩy nổi dưới mực nước ngầm)",
              "γ' – Dung trọng đất dưới đáy móng, đã xét đẩy nổi; c, φ – Lực dính và góc ma sát trong của lớp đất tại đáy móng",
              "FS – Hệ số an toàn, lấy bằng {Thong_tin!C22:1}; điều kiện kiểm tra: p ≤ qa"]:
        bul(t)

    # ================= CHƯƠNG 2 =================
    h1("THÔNG SỐ ĐỊA CHẤT CÔNG TRÌNH")
    h2("Thông số cơ lý của các lớp đất")
    p("Thông số địa chất công trình được trình bày trong bảng sau:")
    add("CAPT", "", "Bảng {#CH}.{#TBL}. Chỉ tiêu cơ lý các lớp đất")
    add("TBL", "1.2;1.8;2.0;2.0;1.8;1.8;2.0;1.8;1.6", "STT|Tên lớp|Loại đất|γ|φ|c|SPT TB|E|I_L", "ccccccccc")
    add("TH2", "", "|||kN/m³|độ|kPa|N|MPa|–")
    for i in range(8):
        r = 5 + i
        add("TR", "", f"{i+1}|{{Dia_chat!B{r}:t}}|{{Dia_chat!C{r}:t}}|{{Dia_chat!D{r}:2}}|{{Dia_chat!E{r}:2}}|{{Dia_chat!F{r}:2}}|{{Dia_chat!G{r}:2}}|{{Dia_chat!H{r}:2}}|{{Dia_chat!I{r}:2}}")
    add("ENDTBL")
    p("Trong đó, Ei là môđun biến dạng lớp đất thứ i, có thể tính theo phụ lục E, TCVN 9351:2012. Theo Tassios, Anagnostopoulos: Ei = [a + c(N_SPT + 6)]/10.")
    p("I_L là chỉ số sệt của đất sét (dùng để chọn hệ số γc1 theo Bảng 2). Giá trị I_L trong bảng là giả định, cần thay bằng số liệu của báo cáo khảo sát địa chất.")
    h2("Địa tầng")
    add("CAPT", "", "Bảng {#CH}.{#TBL}. Địa tầng khu vực tính toán")
    add("TBL", "1.4;2.2;2.4;3.4;3.0;3.4", "STT|Tên lớp|Loại đất|Cao độ đỉnh lớp|Độ dày lớp|Cao độ đáy lớp", "cccccc")
    add("TH2", "", "|||m|m|m")
    for i in range(8):
        r = 17 + i
        add("TR", f"Dia_chat!B{r}", f"{i+1}|{{Dia_chat!B{r}:t}}|{{Dia_chat!C{r}:t}}|{{Dia_chat!E{r}:2}}|{{Dia_chat!D{r}:2}}|{{Dia_chat!F{r}:2}}")
    add("ENDTBL")
    p("Cao độ mực nước ngầm: {Thong_tin!C10:2} m (so với mặt đất tự nhiên).")

    # ================= CHƯƠNG 3, 4 =================
    def case(sh, intro):
        S = sh
        h1("TÍNH LÚN VÀ KIỂM TRA SỨC CHỊU TẢI CHO {%s!C4:t}" % S)
        h2("Thông số đầu vào")
        p(intro)
        add("BOX", "7.6;2.3;2.5;2.0", "THÔNG SỐ ĐẦU VÀO")
        kv = lambda l, s, v, u, f="": add("KV", "", l, s, v, u, f)
        kv("- Cao độ mực nước ngầm:", "", "{%s!C5:2}" % S, "m")
        kv("- Chiều dài đáy móng:", "X=", "{%s!C6:2}" % S, "m", "IN")
        kv("- Chiều rộng đáy móng:", "Y=", "{%s!C7:2}" % S, "m", "IN")
        kv("- Chiều cao móng:", "H=", "{%s!C8:2}" % S, "m", "IN")
        kv("- Diện tích đáy móng:", "F=", "{%s!C9:2}" % S, "m²")
        kv("- Cao độ đáy móng so với MĐTN:", "hf=", "{%s!C10:2}" % S, "m", "IN")
        kv("- Chiều sâu đáy móng:", "Df=", "{%s!C11:2}" % S, "m")
        add("ENDBOX")
        h2("Áp lực tính toán")
        add("BOX", "7.6;2.3;2.5;2.0", "ÁP LỰC TÍNH TOÁN")
        kv("- Áp lực do bê tông cốt thép móng:", "p1=", "{%s!C14:2}" % S, "kPa")
        kv("- Áp lực do bê tông lót:", "p2=", "{%s!C15:2}" % S, "kPa", "IN")
        kv("- Áp lực do ván khuôn:", "p3=", "{%s!C16:2}" % S, "kPa", "IN")
        kv("- Áp lực do người và dụng cụ thi công:", "p4=", "{%s!C17:2}" % S, "kPa", "IN")
        kv("- Áp lực do đầm rung:", "p5=", "{%s!C18:2}" % S, "kPa")
        kv("- Áp lực do ngoại lực dưới đáy móng:", "p=", "{%s!C19:2}" % S, "kPa", "B")
        kv("- Áp lực thiên nhiên trong đất tại đáy móng do trọng lượng của đất phía trên:", "pd=", "{%s!C20:2}" % S, "kPa")
        kv("- Áp lực thêm thẳng đứng dưới đáy móng (p0 = p − pd):", "p0=", "{%s!C21:2}" % S, "kPa", "B")
        add("ENDBOX")
        h2("Kiểm tra ổn định đất nền")
        p("Theo 5.6.2.1 TCVN 9362:2026, áp lực dưới đáy móng không được lớn hơn cường độ tính toán của đất nền Rd,SLS tính theo công thức (6):")
        eq("R_(d,SLS)=(γ_c1 γ_c2)/k [M_γ k_z b γ_II+M_q d_1 γ'_II+(M_q−1) d_b γ'_II+M_c c_II]")
        p("Trong đó:")
        add("BOX", "8.4;2.3;2.3;1.9", "HỆ SỐ TÍNH Rd,SLS")
        kv("- γc1: Hệ số điều kiện làm việc (Bảng 2, đất sét, I_L = {%s!C44:2})" % S, "γc1=", "{%s!C46:2}" % S, "")
        kv("- γc2: Hệ số điều kiện làm việc (sơ đồ kết cấu mềm)", "γc2=", "{%s!C47:2}" % S, "")
        kv("- k: Hệ số (φ, c lấy từ bảng Phụ lục A)", "k=", "{%s!C48:2}" % S, "")
        kv("- b: Cạnh bé (bề rộng) của đáy móng", "b=", "{%s!C7:2}" % S, "m", "HL")
        kv("- z: Chiều dày lớp đất tính trung bình dưới đáy móng (z = b/2)", "z=", "{%s!C24:2}" % S, "m")
        kv("- φII: Góc ma sát trong của đất nằm phía dưới đáy móng", "φII=", "{%s!C35:2}" % S, "độ")
        kv("- Mγ: Hệ số phụ thuộc φII (Bảng 3)", "Mγ=", "{%s!C39:3}" % S, "")
        kv("- Mq: Hệ số phụ thuộc φII (Bảng 3)", "Mq=", "{%s!C40:3}" % S, "")
        kv("- Mc: Hệ số phụ thuộc φII (Bảng 3)", "Mc=", "{%s!C41:3}" % S, "")
        kv("- kz: Hệ số (b < 10 m)", "kz=", "{%s!C42:2}" % S, "")
        kv("- cII: Lực dính của đất nằm phía dưới đáy móng", "cII=", "{%s!C36:2}" % S, "kN/m²")
        kv("- d1: Chiều sâu đặt móng tính từ cao độ quy hoạch", "d1=", "{%s!C49:2}" % S, "m")
        kv("- db: Chiều sâu tầng hầm (không có)", "db=", "{%s!C50:2}" % S, "m", "HL")
        kv("- γII: Dung trọng đất nằm ngay phía dưới đáy móng (đẩy nổi)", "γII=", "{%s!C37:2}" % S, "kN/m³")
        kv("- γ'II: Dung trọng trung bình đất nằm phía trên đáy móng", "γ'II=", "{%s!C38:2}" % S, "kN/m³")
        kv("Vậy, cường độ tính toán của đất nền tại đáy móng:", "Rd,SLS=", "{%s!C51:2}" % S, "kPa", "B")
        add("ENDBOX")
        p("Thay số:")
        eq("{%s!C81:t}" % S)
        p("Ta có:")
        p("{%s!C80:t}" % S)
        pb("Nhận xét: {%s!C76:t}" % S)
        h2("Kiểm tra lún đất nền")
        p("{%s!C77:t}" % S)
        p("{%s!C78:t}" % S)
        lbl("Chiều dày tầng chịu nén:")
        add("BOX", "9.0;2.3;2.3;1.9", "CHIỀU DÀY TẦNG CHỊU NÉN")
        kv("- Tỉ số cạnh đáy móng:", "η=L/b=", "{%s!C56:2}" % S, "")
        kv("- Chiều dày lớp chia tối đa (0,4b):", "hi,max=", "{%s!C57:3}" % S, "m")
        kv("- Chiều dày tầng chịu nén tối thiểu (b/2):", "Hmin=", "{%s!C58:2}" % S, "m")
        kv("- Độ sâu có σzp = 0,5σzg:", "z0,5=", "{%s!C62:2}" % S, "m")
        kv("- Môđun biến dạng lớp chứa đáy tầng chịu nén tạm tính:", "E=", "{%s!C65:0}" % S, "kPa")
        kv("- Lớp yếu (E ≤ 7 MPa):", "", "{%s!C66:t}" % S, "")
        kv("- Độ sâu có σzp = 0,2σzg:", "z0,2=", "{%s!C67:2}" % S, "m")
        kv("- Chiều dày tầng chịu nén (gồm hết lớp yếu):", "Hc=", "{%s!C68:2}" % S, "m", "B")
        add("ENDBOX")
        lbl("Bảng tính lún từng lớp:")
        add("CAPT", "", "Bảng {#CH}.{#TBL}. Tính lún từng lớp – {%s!C4:t}" % S)
        add("LUN", S, "Lớp|z trên (m)|z dưới (m)|hi (m)|σzp,i (kPa)|Ei (kPa)|Ee,i (kPa)|Δs (cm)", "1.2;2.1;2.1;1.9;2.2;2.0;2.2;2.0")
        p("Độ lún của nền (công thức 17, 20), với β = {Thong_tin!C15:2}:")
        eq("s=β ∑_(i=1)^n▒((σ_(zp,i) h_i)/E_(e,i))={%s!C72:3} \"cm\"" % S)
        pb("Nhận xét: {%s!C79:t}" % S)
        VC = "C" if S == "Dam" else "D"
        V = lambda cell, n: "{Vesic!%s%s:%s}" % (VC, cell, n)
        h2("Kiểm tra sức chịu tải cực hạn theo Vesic")
        p("Sức chịu tải cực hạn của đất nền dưới đáy móng được kiểm tra bổ sung theo lý thuyết Vesic (công thức nêu tại Chương 1), lớp đất tại đáy móng có φ, c như sau:")
        add("BOX", "8.4;2.3;2.3;1.9", "THÔNG SỐ VÀ HỆ SỐ VESIC")
        kv("- B: Cạnh bé của đáy móng", "B=", V(4, 2), "m")
        kv("- L: Cạnh lớn của đáy móng", "L=", V(5, 2), "m")
        kv("- q = σzg,0: Phụ tải bên cạnh móng", "q=", V(8, 2), "kPa")
        kv("- γ': Dung trọng đất dưới đáy móng (đẩy nổi)", "γ'=", V(9, 2), "kN/m³")
        kv("- φ: Góc ma sát trong lớp đất tại đáy móng", "φ=", V(10, 2), "độ")
        kv("- c: Lực dính lớp đất tại đáy móng", "c=", V(11, 2), "kPa")
        kv("- Hệ số sức chịu tải Nc", "Nc=", V(15, 3), "")
        kv("- Hệ số sức chịu tải Nq", "Nq=", V(14, 3), "")
        kv("- Hệ số sức chịu tải Nγ", "Nγ=", V(16, 3), "")
        kv("- Hệ số hình dạng Sc", "Sc=", V(18, 3), "")
        kv("- Hệ số hình dạng Sq", "Sq=", V(19, 3), "")
        kv("- Hệ số hình dạng Sγ", "Sγ=", V(20, 3), "")
        kv("- Hệ số độ sâu dc (k = " + V(21, 3) + ")", "dc=", V(23, 3), "")
        kv("- Hệ số độ sâu dq", "dq=", V(22, 3), "")
        kv("- Hệ số độ sâu dγ", "dγ=", V(24, 3), "")
        kv("Sức chịu tải cực hạn của đất nền:", "qu=", V(28, 2), "kPa", "B")
        kv("Sức chịu tải cho phép (FS = {Thong_tin!C22:2}):", "qa=", V(29, 2), "kPa", "B")
        add("ENDBOX")
        p("Thay số:")
        eq(V(36, "t"))
        eq(V(37, "t"))
        pb("Nhận xét: " + V(38, "t"))
        VC = "C" if S == "Dam" else "D"

    case("Dam", "Xem hệ coppha dầm là 1 móng băng, chọn dầm có tiết diện lớn nhất để tính lún. Chọn vị trí bất lợi nhất (đáy móng gần mặt đất tự nhiên hơn, giá trị σzg,0 nhỏ hơn) để tính toán.")
    case("San", "Xem hệ coppha sàn là 1 móng đơn, để thiên về an toàn chọn tiết diện móng đơn bằng đúng tiết diện lớn nhất của 1 tấm ván lớn nhất. Để an toàn, không xét đến khả năng chịu lực của phần dầm sau khi bê tông ninh kết.")

    # ================= CHƯƠNG 5 =================
    h1("TỔNG HỢP KẾT QUẢ")
    add("CAPT", "", "Bảng {#CH}.{#TBL}. Tổng hợp kiểm tra sức chịu tải và độ lún")
    add("TBL", "3.6;1.9;1.9;2.5;1.9;1.7;2.0", "Hạng mục|p (kPa)|pd (kPa)|Rd,SLS (kPa)|p/Rd,SLS|s (cm)|Kết luận", "lcccccc")
    for S in ("Dam", "San"):
        add("TR", "", "{%s!C4:t}|{%s!C19:2}|{%s!C20:2}|{%s!C51:2}|{%s!C53:3}|{%s!C72:2}|{%s!C82:t}" % ((S,) * 7))
    add("ENDTBL")
    add("CAPT", "", "Bảng {#CH}.{#TBL}. Kiểm tra sức chịu tải cực hạn theo Vesic")
    add("TBL", "3.6;1.9;1.9;1.9;1.9;2.0;2.0", "Hạng mục|p (kPa)|qu (kPa)|qa (kPa)|p/qa|FS thực tế|Kết luận", "lcccccc")
    for S, VC in (("Dam", "C"), ("San", "D")):
        add("TR", "", "{%s!C4:t}|{%s!C19:2}|{Vesic!%s28:2}|{Vesic!%s29:2}|{Vesic!%s31:3}|{Vesic!%s32:2}|{Vesic!%s39:t}" % (S, S, VC, VC, VC, VC, VC))
    add("ENDTBL")
    p("Ghi chú: (1) γc1 chọn theo Bảng 2 với chỉ số sệt I_L giả định cho lớp sét dưới đáy móng; (2) k = {Thong_tin!C18:2}; (3) độ lún cho phép [s]u = {Thong_tin!C21:2} cm là giá trị giả định, cần do thiết kế xác định; (4) kiểm tra Vesic dùng hệ số an toàn FS = {Thong_tin!C22:2}, đất tại đáy móng có đẩy nổi, tải đúng tâm.")
    return R
