// Danh mục biện pháp thi công hầm và các bước của từng biện pháp (HAM.bienPhap).
//   buoc: [{ id, ten, bai (id bài kiểm tra đã gộp | null), module (đường dẫn module riêng | null), huongDan }]
//   huongDan = { mucDich, soLieu: [...], cacBuoc: [...], tieuChuan: [...], luuY: [...] } hoặc null (chưa soạn)
// NỘI DUNG HƯỚNG DẪN LÀ BẢN NHÁP do phần mềm soạn sẵn, chờ kỹ sư CC1 duyệt / sửa – không phải quy trình đã phê duyệt của công ty.
(function (HAM) {
  'use strict';

  var BUOC_DU_LIEU = {
    id: 'du-lieu', ten: 'Dữ liệu chung của dự án', bai: null, module: null,
    huongDan: {
      mucDich: 'Nhập một lần các số liệu mà nhiều bài kiểm tra cùng dùng (cao độ, mực nước ngầm, đất đáy hố). Sửa ở đây thì các bài liên quan tự tính lại.',
      soLieu: ['Báo cáo khảo sát địa chất: các lớp đất, dung trọng γ, tỷ trọng hạt Gs, hệ số rỗng e; mực nước ngầm cao nhất',
        'Cao độ đáy hố đào (đáy đài / đáy móng sâu nhất), cao độ chân tường vây, cao độ biên không thấm',
        'Cao độ mực nước ngầm ngoài tường và mực nước hạ trong hố đào',
        'Bản vẽ biện pháp: tường vây, hệ chống, kingpost'],
      cacBuoc: ['Xác định giai đoạn đào bất lợi nhất (đào tới đáy hố, mực nước ngầm cao nhất).',
        'Nhập cao độ theo cùng một mốc (mặt đất = 0, âm dưới mặt đất) như bảng tính Excel của CC1.',
        'Nhập đặc trưng lớp đất đáy hố (γ, Gs, e) cho các bài ổn định đáy hố.',
        'Đối chiếu lại số liệu với báo cáo địa chất trước khi sang bước tiếp theo.'],
      tieuChuan: ['Báo cáo khảo sát địa chất công trình của dự án'],
      luuY: ['Một hố đào có nhiều khu vực khác nhau (địa chất, cao độ) thì nhập số liệu riêng cho từng mặt cắt ở bài kiểm tra tương ứng.']
    }
  };
  var BUOC_TONG_HOP = { id: 'tong-hop', ten: 'Tổng hợp và xuất hồ sơ', bai: null, module: null, huongDan: {
    mucDich: 'Rà soát toàn bộ các bước, rồi xuất thuyết minh Word và bảng tính Excel của biện pháp.',
    soLieu: [], cacBuoc: ['Kiểm tra mọi bước đã có trạng thái ĐẠT.', 'Bước không đạt: quay lại bước đó, chỉnh số liệu hoặc biện pháp rồi tính lại.', 'Bấm "Xuất thuyết minh" và "Xuất Excel".'],
    tieuChuan: [], luuY: ['Khi còn bước chưa hoàn tất, hồ sơ xuất ra được đánh dấu BẢN NHÁP.'] } };

  // Kiểm tra dầm / sàn tích hợp (dùng cho mọi biện pháp: dầm sàn hầm, capping beam, dầm biện pháp, sàn thao tác BTCT)
  var BUOC_KT_DAM = { id: 'kt-dam', ten: 'Kiểm tra dầm: cốt thép, cắt, nứt và võng (tích hợp)', bai: 'kt-dam', module: null, huongDan: {
    mucDich: 'Một bảng cho cả TTGH1 và TTGH2 của dầm: thép chịu uốn (As cần, Mu), lực cắt và cốt đai, bề rộng vết nứt dài / ngắn hạn, độ cong và độ võng nhịp.',
    soLieu: ['M, Q tính toán tại gối trái, giữa nhịp, gối phải (ETABS / SAP / PLAXIS)', 'Mtc toàn phần và Mdh dài hạn (tổ hợp tiêu chuẩn)', 'b × h, a0, a\'0, thép kéo / nén dạng chữ (3d18+2d16), đai (2d10a150)', 'Nhịp L và giới hạn võng'],
    cacBuoc: ['Nhập mỗi tiết diện một dòng, chọn vị trí (gối trái / giữa nhịp / gối phải).', 'Nhập nhịp L của cấu kiện (cùng tên) để tính độ võng từ độ cong 3 tiết diện.', 'Đọc kết quả uốn, cắt, nứt, võng; Excel có công thức sống cho từng tiết diện.'],
    tieuChuan: ['TCVN 5574:2018 mục 8.1.2.2, 8.1.3 (88, 93–98), 8.2.2 (166–176, Bảng 17), 8.2.3; Phụ lục M (Bảng M.1)'],
    luuY: ['Thép nhiều đường kính quy về thanh tương đương có cùng diện tích, ds = Ø lớn nhất (thận trọng cho Ls).', 'Độ võng nhịp: f = L²[(1/r)T + 10(1/r)N + (1/r)P]/96 (biểu đồ M parabol) – với dầm một nhịp hai đầu ngàm đàn hồi cho đúng wL⁴/384EI; dầm có tải tập trung lớn nên dùng bài TTGH2 7 tiết diện.', 'Mẫu: capping beam CB01 – TTTM Ven sông Tân Phong (hồ sơ gốc tính nứt theo TCVN 5574:2012 nên kết quả khác).'] } };
  var BUOC_KT_SAN = { id: 'kt-san', ten: 'Kiểm tra sàn: cốt thép, nứt và võng (tích hợp)', bai: 'kt-san', module: null, huongDan: {
    mucDich: 'Kiểm tra dải sàn b = 1 000 mm: thép chịu uốn, bề rộng vết nứt và độ võng (từ độ cong hoặc từ ETABS).',
    soLieu: ['M tính toán, Mtc, Mdh của dải sàn (ETABS / SAFE) theo phương X, Y tại gối và nhịp', 'Chiều dày sàn, a0, thép dạng d12a200 (+ gia cường)', 'Nhịp L, giới hạn L/250 (L/200 với sàn tạm)'],
    cacBuoc: ['Nhập mỗi dải / vị trí một dòng.', 'Có thể nhập độ võng ETABS để so cùng độ võng tính từ độ cong.', 'Đọc kết quả và xuất Excel.'],
    tieuChuan: ['TCVN 5574:2018 mục 8.1.2.2, 8.2.2, 8.2.3'],
    luuY: ['Đã đối chiếu TM MD3-1 ô sàn 180 (B35, 17Ø10 / 6Ø10, Mtp = 46, Mdh = 22 kN·m/m, Rb,ser × 0,8, ψs theo (176)): acrc = 0,084 / 0,201 mm khớp.', 'Bê tông chưa đủ tuổi: nhập hệ số giảm Rb (TTGH1) và Rb,ser (TTGH2) riêng.'] } };

  var BUOC_CHUYEN_VI = { id: 'chuyen-vi', ten: 'Chuyển vị tường, ảnh hưởng lân cận (Rankin) và ngưỡng quan trắc', bai: 'chuyen-vi-tuong', module: null, huongDan: {
        mucDich: 'Đánh giá chuyển vị ngang tường vây theo từng giai đoạn đào: so với [δ] = H/200, tỉ lệ %H, mức ảnh hưởng tới công trình lân cận (Rankin 1988) và hợp lý của ngưỡng cảnh báo / dừng thi công.',
        soLieu: ['Ux lớn nhất của tường theo từng giai đoạn (PLAXIS)', 'Chiều sâu đào từng giai đoạn và chiều sâu hố đào H', 'Ngưỡng cảnh báo, ngưỡng dừng đề xuất cho quan trắc'],
        cacBuoc: ['Nhập Ux theo giai đoạn (mẫu: TM MD3-1 Bảng 3.1).', 'Kiểm tra Ux ≤ [δ]; xem cấp Rankin và %H.', 'Kiểm tra ngưỡng dừng ≤ [δ] và ngưỡng cảnh báo ≥ Ux tính.'],
        tieuChuan: ['[δ] = H/200 theo thuyết minh / thẩm tra MD3-1', 'Rankin (1988) – phân loại ảnh hưởng theo Smax; Long (2001), Hung & Phienwej (2015) – 0,15 %H ÷ 1 %H'],
        luuY: ['Tây Hồ (semi top-down): mỗi giai đoạn kiểm tra δx ≤ H/200 và lún mặt đất xung quanh δy < 10 cm (3,77 – 6,02 cm, đạt) – nhập cột Sv và [Sv] = 100 mm; Rankin khi đó phân cấp theo Sv.', 'Rankin dùng độ lún công trình lân cận; khi chưa có, lấy Ux tường làm đại lượng thay thế (thận trọng). BCTT ghi 54,4 mm là "ảnh hưởng nhẹ" theo %H nhưng theo Smax 50–75 mm là cấp 3 (trung bình).', 'TM Bảng 3.1: ngưỡng dừng giai đoạn cuối 83 mm > [δ] = 70 mm – cần xem lại.'] } };
  var BUOC_COC_KP = { id: 'coc-kingpost', ten: 'Cọc khoan nhồi đỡ kingpost bổ sung', bai: 'coc-kingpost', module: null, huongDan: {
        mucDich: 'Kiểm tra sức chịu tải cọc khoan nhồi đỡ kingpost bổ sung theo vật liệu và theo đất nền (SPT).',
        soLieu: ['Phản lực kingpost Nd', 'Đường kính, thép dọc, bê tông cọc; độ sâu đầu cọc (đáy hố đào) và chiều dài trong đất', 'Hố khoan gần nhất: các lớp, đáy lớp, N SPT, loại đất'],
        cacBuoc: ['Nhập cọc và địa chất.', 'Phần mềm tính Qvl, Ru,f từng lớp (chỉ phần dưới đáy hố đào), qb, Rc,u, Rc,d.', 'Kiểm tra γn·Nd ≤ γ0·Rc,d và Nd ≤ Qvl.'],
        tieuChuan: ['TCVN 10304:2025 mục 7.1.5 (vật liệu), Phụ lục D (SPT)'],
        luuY: ['Đối chiếu BCTT 2.8.10: Ru,f = 7 040 kN, Qvl = 7 478 kN, Rs·As = 2 185 kN khớp. BCTT coi lớp 5 (cát) là đất dính và ghi Ru,b = 850 → "chọn 85" (lỗi chép): Rc,u đúng theo cách đó là 7 890 kN, không phải 7 125 kN.', 'TM mục 12 tính ma sát từ mặt đất (cả đoạn sẽ bị đào): không dùng.'] } };

  var BUOC_DAU_COC = { id: 'dau-coc', ten: 'Chống phá hoại đầu cọc cắm kingpost', bai: 'dau-coc', module: null, huongDan: {
        mucDich: 'Kiểm tra lực kingpost truyền xuống cọc nhồi không phá hoại đầu cọc: ép mặt đáy kingpost, ma sát thân, ma sát thép tăng cường.',
        soLieu: ['Lực dọc lớn nhất kingpost N', 'Tiết diện kingpost, chiều dài cắm vào cọc', 'Bê tông cọc, khoảng cách từ mép kingpost tới mép cọc cz'],
        cacBuoc: ['F = Ap·Rb + As·τ + Ar·τr với τ = βc·τRd (EN 1994-1-1).', 'So với N.'],
        tieuChuan: ['EN 1994-1-1:2004 mục 6.7.4.3', 'TCVN 5574:2018 (Rb)'],
        luuY: ['Đối chiếu thuyết minh BPTC semi top-down (tường barrette W800, mục 9): Fp = 1 904, Fs = 2 670,75, Fr = 10,75, F = 4 585,5 kN > 3 466 kN khớp; βc theo công thức EC4 = 4,54 (hồ sơ ghi 4,36), cùng bị chặn 2,5.'] } };
  var BUOC_NEN_COPPHA = { id: 'nen-coppha', ten: 'Nền đất dưới coppha dầm, sàn (TCVN 9362)', bai: 'nen-coppha', module: null, huongDan: {
        mucDich: 'Semi top-down: coppha dầm sàn hầm đặt trực tiếp lên nền đáy hố đào: kiểm tra áp lực lên nền ≤ R và độ lún.',
        soLieu: ['Kích thước coppha (b × L), tải bê tông, ván khuôn, thi công, đầm rung', 'Đất dưới đáy: φII, cII, γII; σbt tại đáy coppha sau khi đào'],
        cacBuoc: ['Tính p; R theo TCVN 9362:2012 4.6.9.', 'p0 = p − σbt > 0 thì tính lún theo Phụ lục C.'],
        tieuChuan: ['TCVN 9362:2012 – Tiêu chuẩn thiết kế nền nhà và công trình'],
        luuY: ['Đối chiếu thuyết minh BPTC semi top-down (mục 16): R = 118,51 kPa (dầm) và 112,50 kPa (sàn) khớp – nhưng hồ sơ lấy h = 6,8 / 5,9 m từ mặt đất tự nhiên dù đất đã đào bỏ; với h tính từ đáy hố đào R ≈ 34 kPa, p = 29,6 kPa vẫn đạt nhưng sát (0,87), và p0 > 0 nên phải tính lún.'] } };
  var BUOC_CHONG_SEMI = { id: 'he-chong-semi', ten: 'Hệ shoring gia cường sàn và chống xiên (thép hình)', bai: 'he-chong-semi', module: null, huongDan: {
    mucDich: 'Semi top-down: kiểm tra hệ shoring gia cường tại lỗ mở sàn (T1, H1, H2) và thanh chống xiên chân tường: bền, ổn định, độ mảnh, ổn định cục bộ.',
    soLieu: ['Nội lực N, Mx, My từng thanh từ mô hình ETABS hệ shoring + sàn (áp lực ngang từ PLAXIS)', 'Lực chống xiên = lực PLAXIS × khoảng cách / cosα', 'Tiết diện H, L, μ hai phương; mác thép'],
    cacBuoc: ['Lấy thanh nguy hiểm nhất mỗi tầng.', 'Nhập tiết diện, L, μ; đọc hệ số bền, ổn định, độ mảnh, cục bộ.'],
    tieuChuan: ['TCVN 5575:2024 – Kết cấu thép (lõi tính module Kingpost)'],
    luuY: ['Số liệu mẫu: thuyết minh BPTC semi top-down (tường barrette W800) mục 3.2.2, 4.3, 6.6, 7.6 – hồ sơ tính theo TCVN 5575:2012 và kiểm tra tự động AISC 360-10.', 'Quy ước: M trục khoẻ = Mx hồ sơ, M trục yếu = My.', 'Cột chống sàn thao tác H350 Q345 (mục 15.2): fy riêng 325 MPa; hồ sơ cộng thêm độ lệch tâm thi công 0,5 %L – phần mềm chưa cộng, nhập M đã gồm nếu cần.'] } };
  var BUOC_LK_SEMI = { id: 'lien-ket-semi', ten: 'Liên kết shoring, chống xiên; chọc thủng vách, sàn, mũ nấm', bai: 'lien-ket-semi', module: null, huongDan: {
    mucDich: 'Semi top-down: bu lông liên kết shoring – wale / shoring – sàn / chống xiên – vách, ụ bê tông chống trượt chân chống xiên, chọc thủng vách và sàn tại đầu chống xiên, chọc thủng mũ nấm tại kingpost lệch dầm (có cốt thép ngang).',
    soLieu: ['N, góc α từng vùng liên kết', 'Bu lông: d, cấp bền, Σt (nhóm khác thông số: nhập cột "riêng")', 'Kích thước bản đế / kingpost, chiều dày vách / sàn / mũ nấm, Rbt theo tuổi bê tông', 'Cốt thép ngang chống chọc thủng: số thanh trong vùng h0/2, đường kính, Rsw'],
    cacBuoc: ['Bu lông: n ≥ N·cosα/([N]min·γc).', 'Ụ bê tông: n ≥ N·cosα/Q1 (Q1 = As·0,58fy/γM hoặc As·Rsw).', 'Chọc thủng: F ≤ Fb + Fsw, Fsw = 0,8·n·Rsw·Asw ≤ Fb.'],
    tieuChuan: ['TCVN 5575:2024 (bu lông)', 'TCVN 5574:2018 mục 8.1.6 (chọc thủng, cốt thép ngang)'],
    luuY: ['Số liệu mẫu: thuyết minh BPTC semi top-down mục 3.3, 4.4–4.7, 5.7, 6.7, 7.7, 14 – bu lông, ụ bê tông (6 nhánh d22, 684 kN), chọc thủng vách 2 122,37 / sàn 499,8 / kingpost lên mũ nấm 1 493,55 kN khớp.',
      'Mũ nấm lên sàn thường (mục 14.2): hồ sơ lấy Fsw = 931,02 > Fb = 472,23 → Fu = 1 403,25 kN đạt. Theo TCVN 5574:2018 8.1.6.3 Fsw lấy không lớn hơn Fb → Fu ≤ 2Fb = 944,46 kN < F = 1 192,5 kN: KHÔNG ĐẠT – cần tăng chiều dày sàn tại mũ nấm hoặc mở rộng mũ nấm.',
      'Chu vi um nhập tay theo hồ sơ (1 600 và 2 650 mm – giới hạn theo kích thước mũ nấm); chu vi tính theo kích thước tải là 3 260 và 2 860 mm.'] } };
  var BUOC_SAN_THAO_TAC = { id: 'san-thao-tac', ten: 'Sàn thao tác: thép tấm, sườn phụ, sườn chính', bai: 'san-thao-tac', module: null, huongDan: {
    mucDich: 'Kiểm tra bản thép tấm và các sườn của sàn thao tác chịu tải thi công: uốn và độ võng. Cột chống (kingpost) sàn thao tác kiểm tra ở bước hệ shoring.',
    soLieu: ['Tải thi công (kN/m²), hệ số vượt tải, khoảng cách sườn', 'Tiết diện: W, J từng cấu kiện; nhịp, sơ đồ'],
    cacBuoc: ['Quy tải về kN/m trên từng cấu kiện (gồm trọng lượng bản thân).', 'Chọn sơ đồ đơn giản / liên tục; đọc σ, độ võng.'],
    tieuChuan: ['TCVN 5575:2024 – Kết cấu thép'],
    luuY: ['Số liệu mẫu: thuyết minh BPTC semi top-down mục 15.1 – M = 3,65 / 160,03 / 421,91 kN·m; độ võng 4,45 / 7,31 / 11,64 mm khớp.', 'Hồ sơ lấy f = 210 MPa cho CCT34 (không chia γM), trong khi phần hệ chống lại dùng f = fy/γM = 200 MPa – kiểm tra lại mác thép.'] } };
  var BOTTOM_UP = {
    id: 'bottom-up', ten: 'Bottom-up',
    moTa: 'Đào hở toàn bộ hố móng, chống giữ bằng hệ chống / giằng (hoặc neo) rồi thi công kết cấu hầm từ đáy lên. Kingpost đỡ hệ giằng; tường cừ larsen / cọc vây, capping beam, hệ shoring – wale (số liệu mẫu: TTTM Ven sông Tân Phong).',
    buoc: [
      BUOC_DU_LIEU,
      { id: 'plaxis', ten: 'PLAXIS – tường, lực chống, ổn định tổng thể', bai: 'plaxis-tuong', module: null, huongDan: {
        mucDich: 'Từ mô hình PLAXIS các giai đoạn đào: chuyển vị tường ≤ [δ], hệ số ổn định tổng thể ΣMsf, lực vào hệ chống.',
        soLieu: ['Mô hình PLAXIS 2D các mặt cắt, các giai đoạn đào và lắp chống'], cacBuoc: ['Nhập Ux lớn nhất và ΣMsf từng giai đoạn.', 'Lực neo / chống từng tầng dùng cho bài hệ chống.'],
        tieuChuan: ['TCVN 9362:2012; hồ sơ dự án'], luuY: ['Tân Phong MC 1-1: Ux lớn nhất 50,8 mm (cọc vây), 63,3 mm (cừ trái).'] } },
      { id: 'tuong-vay', ten: 'Tường vây', bai: 'tuong-vay', module: '../tuong-vay/', huongDan: {
        mucDich: 'Kiểm tra khả năng chịu lực của tường vây (thép chịu uốn, lực cắt, nứt) với nội lực lấy từ PLAXIS ở các giai đoạn đào.',
        soLieu: ['Mô hình PLAXIS 2D các giai đoạn đào (nội lực M, Q và lực dọc của tường)', 'Chiều dày tường, bề rộng tính, cấp độ bền bê tông, thép mặt trong / mặt ngoài, lớp bảo vệ', 'Lực dọc tường từ ETABS (nếu có)'],
        cacBuoc: ['Chạy phân tích PLAXIS các giai đoạn thi công; lấy nội lực bao (min / max) của từng giai đoạn.', 'Khai báo tiết diện tường và cốt thép từng đoạn theo chiều sâu.', 'Kiểm tra thép chịu uốn, khả năng chịu cắt, bề rộng vết nứt ngắn hạn và dài hạn.', 'Không đạt: tăng thép hoặc chiều dày tường, hoặc điều chỉnh giai đoạn đào / hệ chống.'],
        tieuChuan: ['TCVN 5574:2018 – Kết cấu bê tông và bê tông cốt thép'],
        luuY: ['Lõi tính module "Tường vây" chạy ngay trong bước này: nhập số liệu, lấy nội lực PLAXIS / ETABS ở module Tường vây, rồi bấm "Lấy số liệu module Tường vây trên máy này" (hoặc mở file .tv.json). Kết quả vào Tổng hợp, thuyết minh và Excel của CC1 Hầm; chi tiết từng cao độ ở thuyết minh riêng của module.'] } },
      { id: 'cu-larsen', ten: 'Cừ larsen', bai: 'cu-larsen', module: null, huongDan: {
        mucDich: 'Kiểm tra cừ thép chịu mô men, lực cắt từ PLAXIS.', soLieu: ['M, V bao trên 1 m tường', 'Loại cừ: W, A trên 1 m', 'Mác thép'],
        cacBuoc: ['σ = M/W ≤ f·γc', 'τ = V/A ≤ fv·γc', 'σtđ = √(σ² + 3τ²) ≤ 1,15f·γc'], tieuChuan: ['TCVN 5575:2024'],
        luuY: ['Đối chiếu Tân Phong: 137,4 / 6,1 / 137,8 MPa khớp; hồ sơ so với fy = 210 MPa thay vì f = fy/γM = 200 MPa.'] } },
      { id: 'coc-vay', ten: 'Cọc vây BTCT tròn (biểu đồ tương tác M–N)', bai: 'coc-vay', module: null, huongDan: {
        mucDich: 'Kiểm tra cọc vây (khoan nhồi / CFA) chịu nén uốn bằng biểu đồ tương tác.', soLieu: ['M, N trên 1 m tường (PLAXIS) và bước cọc', 'D, lớp bảo vệ, thép từng hàng', 'Bê tông, hệ số γb (0,85 × 0,7 cho cọc đổ trong dung dịch)'],
        cacBuoc: ['M, N cọc = M, N trên 1 m × bước cọc.', 'Lập biểu đồ tương tác, so M với Mu tại N.'], tieuChuan: ['TCVN 5574:2018 (giả thiết tương thích biến dạng)'],
        luuY: ['Tân Phong D350a600: M = 98,39 kN·m, N = 20,77 kN, Mu(N) = 108,9 kN·m (0,90) – hồ sơ chỉ vẽ biểu đồ, không nêu số.'] } },
      BUOC_CHUYEN_VI,
      { id: 'he-chong', ten: 'Hệ chống thép: shoring, wale, chống xiên, giằng góc, dầm thép', bai: 'he-chong-thep', module: null, huongDan: {
        mucDich: 'Kiểm tra các thanh thép hình của hệ chống giữ tường: chịu nén – uốn, ổn định tổng thể, độ mảnh, ổn định cục bộ; dùng cả cho dầm thép sàn thao tác.',
        soLieu: ['Lực dọc N, mô men hai phương của shoring, wale, chống xiên (PLAXIS 2D: lực neo × khoảng cách; SAP/ETABS mô hình hệ chống)', 'Tiết diện H, chiều dài và hệ số μ hai phương', 'Mác thép fy, γM, γc'],
        cacBuoc: ['Lấy lực lớn nhất từng thanh theo giai đoạn đào.', 'Nhập tiết diện, chiều dài, μ (shoring có giằng giữa nhịp: μ = 0,7 như hồ sơ Tân Phong).', 'Đọc hệ số bền, ổn định (φ, φe), độ mảnh, cục bộ; không đạt thì tăng tiết diện hoặc thêm giằng.'],
        tieuChuan: ['TCVN 5575:2024 – Kết cấu thép (lõi tính module Kingpost)'],
        luuY: ['Đối chiếu Tân Phong SR1-A: φx = 0,853 (shoring H350, Ltt = 5,6 m) và φe = 0,294 (wale, M = 241 kN·m) khớp; hồ sơ không kiểm tra bền do me < 20 – đúng TCVN 5575 (cấu kiện đặc, không giảm yếu); hồ sơ bỏ qua ổn định ngoài mặt phẳng của wale – phần mềm kiểm tra: 0,671 (đạt).', 'Dầm sàn thao tác: nhập N = 0 và mô men trục khoẻ.'] } },
      { id: 'lien-ket-chong', ten: 'Liên kết hệ chống: bu lông shoring – wale, ụ bê tông, chọc thủng', bai: 'lien-ket-chong', module: null, huongDan: {
        mucDich: 'Kiểm tra liên kết truyền lực của hệ chống: bu lông shoring – wale, thép chống trượt ụ bê tông ở chân chống xiên, chọc thủng tường / sàn tại đầu thanh chống.',
        soLieu: ['Lực dọc lớn nhất và góc giữa shoring và wale', 'Bu lông: d, cấp bền, chiều dày bản ghép', 'Ụ bê tông: đường kính, mác thép chống trượt', 'Kích thước bản đế, chiều dày tường / sàn, Rbt ở tuổi bê tông lúc chịu lực'],
        cacBuoc: ['Bu lông: n ≥ N·cosα/([N]min·γc).', 'Ụ bê tông: n ≥ N·cosα/(πd²/4·0,58fy/γM).', 'Chọc thủng: F ≤ α·Rbt·um·h0.'],
        tieuChuan: ['TCVN 5575:2024 (bu lông)', 'TCVN 5574:2018 mục 8.1.6 (chọc thủng)'],
        luuY: ['Đối chiếu Tân Phong: [N]cb = 93,85, [N]vb = 109,48 kN, n = 6,6 / 3,2 / 0 khớp. Chọc thủng tại đầu thanh chống: nhập khi thanh chống tì vào tường / sàn BTCT (Tân Phong không có).', 'Ụ bê tông Tân Phong: với D20 như hồ sơ ghi, n cần = 8,2 > 7 thanh bố trí (hồ sơ ra 6,3 do dùng d = 22 mm trong công thức).'] } },
      { id: 'kingpost', ten: 'Kingpost dưới hệ giằng', bai: 'kingpost', module: '../kingpost/', huongDan: {
        mucDich: 'Kiểm tra cột kingpost đỡ hệ giằng và tải thi công: bền, ổn định, cắt, độ mảnh theo các giai đoạn đào.',
        soLieu: ['Mô hình ETABS: cột kingpost, tiết diện, Story, nội lực các tổ hợp', 'Cao độ sàn / giằng, chiều dày đài, địa chất để tính chiều dài tính toán', 'Mác thép'],
        cacBuoc: ['Lấy nội lực kingpost từ ETABS (tổ hợp bất lợi).', 'Khai báo cốt sàn và giai đoạn đào; tính chiều dài tính toán từng đoạn.', 'Kiểm tra bền, ổn định, cắt, độ mảnh theo TCVN 5575:2024.', 'Không đạt: tăng tiết diện hoặc bổ sung giằng.'],
        tieuChuan: ['TCVN 5575:2024 – Kết cấu thép', 'TCVN 10304:2025 – Móng cọc (Phụ lục A, chiều dài tính toán)'],
        luuY: ['Lõi tính module "Kingpost" chạy ngay trong bước này: lấy cột, tiết diện, nội lực từ ETABS ở module Kingpost, rồi bấm "Lấy số liệu module Kingpost trên máy này" (hoặc mở file .kp.json). Kết quả vào Tổng hợp, thuyết minh và Excel của CC1 Hầm; chi tiết từng cây, tổ hợp ở thuyết minh riêng của module.'] } },
      { id: 'on-dinh-day', ten: 'Ổn định đáy hố đào', bai: 'on-dinh-day', module: null, huongDan: {
        mucDich: 'Kiểm tra đáy hố không bị phá hoại do nước ngầm: cát sôi, bùng nền (nước có áp) và xói ngầm tại chân tường.',
        soLieu: ['Cao độ đáy hố, chân tường, MNN ngoài tường và MNN sau hạ nước (bước 1)', 'Đất đáy hố: γ, Gs, e', 'Với bùng nền: các lớp đất từ đáy hố đến lớp cách nước (cao độ đáy, γ)', 'Với xói ngầm: hệ số thấm k, số đường dòng và đường đẳng thế từ lưới thấm'],
        cacBuoc: ['Chọn giai đoạn đào nguy hiểm nhất: đào tới đáy hố, mực nước ngầm cao nhất.', 'Mỗi khu vực hố có địa chất hoặc cao độ khác nhau thì tạo một mặt cắt riêng.', 'Bật các kiểm tra cần làm: cát sôi (3 phương pháp), bùng nền, xói ngầm chân tường.', 'Nhập hệ số an toàn yêu cầu theo quy định của dự án; đọc kết quả ĐẠT / KHÔNG ĐẠT.', 'Không đạt: hạ nước / giảm áp tầng chứa nước, kéo dài chân tường, hoặc tăng trọng lượng lớp đất phía trên.'],
        tieuChuan: ['Eurocode 7 – EN 1997-1 (trạng thái giới hạn thủy lực HYD)', 'Terzaghi (khối đất rộng D/2 sát tường)', 'Điều khoản TCVN tương ứng: chưa kiểm chứng'],
        luuY: ['Hệ số an toàn mặc định theo bảng tính Excel của CC1 (EC7 1,5; gradient 2,0; Terzaghi 1,5; bùng nền 1,2; xói ngầm 1,4) – do dự án quyết định.', 'Số đường dòng / đường thế (Nf, Ne, n) lấy từ lưới thấm, phần mềm không tự dựng.'] } },
      BUOC_COC_KP,
      BUOC_KT_DAM,
      BUOC_TONG_HOP
    ]
  };

  function buocBU(id) { return BOTTOM_UP.buoc.filter(function (b) { return b.id === id; })[0]; }
  // Semi top-down: trình tự do kỹ sư CC1 đưa ra (ETABS lấy độ cứng sàn → PLAXIS → ETABS kết cấu có lỗ mở → kiểm tra TTGH1, TTGH2);
  // số liệu mẫu và công thức rút từ thuyết minh MD3-1 và báo cáo thẩm tra của dự án đó.
  var SEMI_TOP_DOWN = {
    id: 'semi-top-down', ten: 'Semi top-down',
    moTa: 'Dùng dầm sàn các tầng hầm trên làm hệ chống tường vây; phần hầm dưới đào và thi công theo bottom-up. Trình tự: ETABS lấy độ cứng sàn → PLAXIS tính tường vây, nội lực sàn, ổn định → ETABS kết cấu có lỗ mở → kiểm tra TTGH1, TTGH2.',
    buoc: [BUOC_DU_LIEU,
      { id: 'etabs-do-cung', ten: 'ETABS – độ cứng sàn làm chống (EA tương đương) và tải xe', bai: 'ea-san', module: null, huongDan: {
        mucDich: 'Dựng mô hình ETABS của sàn từng tầng (có lỗ mở thi công, gia cường lỗ mở) chịu một áp lực ngang giả định, đọc chuyển vị để suy ra độ cứng EA nhập vào PLAXIS (phần tử anchor / chống).',
        soLieu: ['Mặt bằng sàn từng tầng (T1, B1, B2…) với lỗ mở thi công và biện pháp gia cường lỗ mở', 'Bê tông: Rb, Eb (ví dụ B35: Eb = 34 500 MPa); chiều dày sàn, dầm', 'Áp lực ngang giả định q (kN/m) đặt lên mép tường vây; chiều dài tương đương L của sàn'],
        cacBuoc: ['Dựng sàn (shell) và dầm theo bản vẽ, kể cả lỗ mở; gối tại vị trí cột / vách (nếu có).', 'Đặt áp lực đơn vị / giả định q lên hai mép tường, chạy mô hình, đọc chuyển vị ngang Δ (Δ = Δ1 + Δ2 nếu hai phía).', 'Tính EA = N·L / Δ (N = q × bề rộng, L = chiều dài tương đương).', 'Nhân hệ số giảm độ cứng do bê tông chưa đạt cường độ: γ·EA (mẫu MD3-1: T1 bê tông R28 đạt 80% → γ = 0,8; B1, B2 bê tông R7 đạt 90% → γ = 0,9).', 'Nhập γ·EA cho từng tầng vào PLAXIS (khoảng cách dọc công trình L_spacing = 1 m).'],
        tieuChuan: ['TCVN 5574:2018 – mô đun đàn hồi bê tông', 'Công thức Δ = N·L/EA → EA = N·L/Δ'],
        luuY: ['Thử mẫu MD3-1: T1 N = 204, L = 51,5, Δ = 8,35 mm → EA = 1 258 204; γEA = 1 006 563 kN/m.', 'Áp lực đất giả định lấy sát kết quả PLAXIS để độ cứng phù hợp; có thể lặp lại 2 vòng.', 'Bài tính trong phần mềm: nhập N, L, Δ (hoặc bấm "Lấy Δ từ ETABS") để ra EA; mỗi tầng một lần tính – lưu kết quả từng tầng trong dự án / ghi chú thuyết minh.'] } },
      { id: 'plaxis', ten: 'PLAXIS – tường vây, nội lực vào sàn, ổn định tổng thể', bai: 'plaxis-tuong', module: null, huongDan: {
        mucDich: 'Mô hình bài toán phẳng PLAXIS 2D theo từng giai đoạn đào – thi công sàn để lấy nội lực tường vây, lực tác dụng lên từng sàn, chuyển vị tường và hệ số ổn định tổng thể.',
        soLieu: ['Địa chất theo lớp: mô hình đất (HS / Mohr-Coulomb), drained / undrained, γ, c, φ, E50, Eoed, Eur, m, hệ số thấm', 'Tường vây (bề dày, chiều dài, EA, EI) và độ cứng sàn từ bước ETABS', 'Phụ tải ngoài công trình lân cận, tải thi công', 'Các giai đoạn đào và cao độ từng đợt'],
        cacBuoc: ['Khai báo địa chất, mực nước ngầm, tường vây (plate) và các sàn (anchor với EA của bước trước).', 'Mô phỏng từng phase: đào đợt 1 → thi công sàn T1 → đào đợt 2 → sàn B1 → đào đợt 3 → sàn B2 → đào tới đáy móng.', 'Đọc nội lực tường (M, Q, N lớn nhất), chuyển vị ngang lớn nhất, lực ngang lên từng sàn (nhập sang ETABS ở bước sau).', 'Kiểm tra chuyển vị ngang lớn nhất ≤ [Δ] = H/200 (mẫu MD3-1: 58,75 mm < 70 mm).', 'Tính ổn định tổng thể bằng phân tích giảm c–φ: ΣMsf phải lớn hơn hệ số yêu cầu (mẫu MD3-1: 2,270 > 1,4).', 'Lập bảng ngưỡng chuyển vị tường theo giai đoạn đào cho quan trắc: cảnh báo / tạm dừng thi công.'],
        tieuChuan: ['TCVN 9362:2012; TCVN 10304:2025 (tường vây, ổn định hố đào); [Δ] = H/200 theo thuyết minh mẫu', 'Hệ số ổn định tổng thể yêu cầu: do dự án quy định (mẫu 1,4) – chưa kiểm chứng theo điều khoản TCVN'],
        luuY: ['Bấm "Lấy kết quả từ PLAXIS" (trong .exe, cần bật Remote scripting server) hoặc mở file kết quả cầu nối (.json): phần mềm kiểm tra chuyển vị tường ≤ H/200 và ΣMsf.', 'Lực ngang lên sàn (mẫu MD3-1: T1 178 kN, B1 305 kN, B2 500 kN) dùng ở bước ETABS kết cấu.'] } },
      buocBU('tuong-vay'),
      BUOC_CHUYEN_VI,
      buocBU('on-dinh-day'),
      { id: 'etabs-ket-cau', ten: 'ETABS – kết cấu sàn có lỗ mở, tải thi công, tổ hợp', bai: 'to-hop-tai', module: null, huongDan: {
        mucDich: 'Dựng mô hình ETABS kết cấu thật của sàn / dầm từng tầng (có lỗ mở), gán áp lực đất từ PLAXIS và tải thi công, chạy các tổ hợp để lấy nội lực kiểm tra.',
        soLieu: ['Lực ngang do đất từ PLAXIS lên từng sàn', 'Tải thi công: xe đào, xe chở đất, xe trộn bê tông, xe chở thép, cẩu (trọng lượng, kích thước, hệ số vượt tải)', 'Hoạt tải người thi công trên sàn hầm (mẫu 2,5 kN/m²)', 'Hệ số vượt tải: tĩnh tải, hoạt tải (mẫu 1,1 và 1,2)'],
        cacBuoc: ['Quy đổi tải xe thành tải phân bố đều: q = (W_xe + W_hàng)·γQ / S, S = L × B (mẫu: xe đào 0,9 m³ q = 10,90 kN/m²; cẩu Kato q = 19,22 kN/m²).', 'Chọn hoạt tải thi công cho sàn T1 (mẫu 20 kN/m²; vùng hạn chế 5 kN/m²) và lót thép tấm tại vị trí máy đào.', 'Gán lực ngang của đất lên sàn (Earth), tải thi công và trọng lượng bản thân (Self weight × 1,0).', 'Lập tổ hợp: Combo 1 = 1,1TT + 1,2HT; Combo 2 = 1,1TT + 1,2HT + 1,2Earth.', 'Chạy mô hình; xuất M, Q, chuyển vị dầm / sàn; xuất phản lực lên kingpost cho bước kingpost.'],
        tieuChuan: ['TCVN 2737:2023 – tải trọng và tác động', 'Hệ số vượt tải theo quy định dự án (mẫu 1,1 và 1,2)'],
        luuY: ['Kiểm tra giai đoạn bê tông chưa đạt cường độ: T1 theo R28 đạt 80%; B1, B2 theo R7 đạt 90% (mẫu MD3-1).', 'Bài tính "Tải và tổ hợp": nhập tải thi công, hệ số γG, γQ, tuổi bê tông; phần mềm lập bảng tải (kể cả tải xe quy đổi từ bước EA) và hệ số k cho các bài TTGH1, chọc thủng.', 'Phần mềm không tự dựng mô hình ETABS kết cấu: tạo tổ hợp trong ETABS rồi bấm "Lấy nội lực từ ETABS" ở bài TTGH1.'] } },
      { id: 'ttgh', ten: 'Kiểm tra TTGH1: khả năng chịu uốn, chịu cắt dầm', bai: 'ttgh1-dam', module: null, huongDan: {
        mucDich: 'Từ nội lực ETABS, kiểm tra khả năng chịu lực (TTGH1) và nứt, độ võng (TTGH2) của dầm, sàn, sàn mũ nấm; kiểm tra xuyên thủng tại kingpost.',
        soLieu: ['M, Q của dầm và dải sàn (M22, M33, S22 trong ETABS)', 'Tiết diện, cốt thép bố trí, vật liệu (B35, CB500-V, CB400-V…)', 'Lực dọc kingpost và kích thước mũ nấm tại cột'],
        cacBuoc: ['TTGH1: kiểm tra khả năng chịu uốn, chịu cắt dầm và sàn; bố trí thép gia cường nếu thiếu.', 'TTGH2: kiểm tra bề rộng vết nứt và độ võng theo tổ hợp tiêu chuẩn.', 'Xuyên thủng sàn mũ nấm tại kingpost: lực P ≤ Rbt·um·h0 (mẫu MD3-1: 1 124 kN < 2 955,7 kN).', 'Kiểm tra sức chịu tải cọc đỡ kingpost bổ sung (mẫu: N = 2 964 kN < Rd = 5 676 kN).', 'Kiểm tra kingpost: bền, ổn định, liên kết với sàn và cọc (module Kingpost).'],
        tieuChuan: ['TCVN 5574:2018 – kết cấu bê tông và bê tông cốt thép', 'TCVN 5575:2024 – kết cấu thép (kingpost)', 'TCVN 10304:2025 – cọc'],
        luuY: ['Bài TTGH1 dùng chung số liệu dầm, mô men, cốt dọc với bài TTGH2 (nhập một lần); nội lực lấy theo hệ số γG, γQ hoặc từ tổ hợp ETABS.', 'Uốn: TCVN 5574:2018 (34)–(38) có xét tiết diện chữ T; cắt: (88), (93)–(98) – cắt chỉ dùng công thức đơn giản, chưa xét lực dọc và tải phân bố lớn.', 'Nứt và võng dầm (TTGH2) làm ở bước kế tiếp.'] } },
      { id: 'gia-cuong', ten: 'Gia cường dầm, dải sàn và độ võng sàn (bảng ETABS)', bai: 'gia-cuong-dam', module: null, huongDan: {
        mucDich: 'Kiểm tra hàng loạt dầm và dải sàn từ nội lực ETABS: thép thiết kế cộng thép gia cường biện pháp có đủ chịu mô men không; độ võng sàn ≤ L/250.',
        soLieu: ['M tại gối / nhịp từng dầm, dải sàn (ETABS)', 'b × h, a0, thép thiết kế và thép gia cường', 'Độ võng lớn nhất từng sàn (tổ hợp tiêu chuẩn) và nhịp L'],
        cacBuoc: ['Nhập từng dòng như bảng BCTT 2.9.4 / TM mục 5–10.', 'Phần mềm tính As cần, As bố trí, μ, Mu và kết luận.', 'Nhập độ võng sàn và nhịp để so với L/250.'],
        tieuChuan: ['TCVN 5574:2018 mục 8.1.2.2 (uốn tiết diện chữ nhật)', 'Giới hạn võng L/250 theo thuyết minh / thẩm tra MD3-1'],
        luuY: ['Đã đối chiếu BCTT MD3-1: T1.HB1.1 gối 1 As cần 5,1 cm², bố trí 11,7 cm², μ 0,44 %; T1.HB7.5 gối 2 As cần 37,3 cm², 42,7 cm², 1,36 %.', 'TM sàn dùng hệ số 0,8 cho cả Rb và Rs và không giới hạn x ≥ 2a\' – phần mềm cho chọn kRb, kRs; khi có thép nén và x < 2a\' lấy Mu = Rs·As·(h0 − a\').'] } },
      { id: 'xuyen-thung', ten: 'Kiểm tra chọc thủng sàn mũ nấm tại kingpost', bai: 'xuyen-thung', module: null, huongDan: {
        mucDich: 'Kiểm tra chọc thủng sàn tại đầu cột kingpost do lực dọc và mô men truyền từ cột.',
        soLieu: ['Lực dọc P và mô men Mx, My đầu cột kingpost (ETABS, tổ hợp cực hạn)', 'Kích thước cột / mũ nấm cx × cy, chiều dày sàn, lớp bảo vệ, đường kính thép', 'Cấp bền bê tông và hệ số tuổi k'],
        cacBuoc: ['Bấm "Lấy nội lực từ ETABS" (group KINGPOST, tổ hợp cực hạn) hoặc nhập tay lực từng cột.', 'Xác định h0 và chu vi đường bao u = 2(cx + cy + 2h0).', 'Kiểm tra F/Fb,u + γv·Mx/Mbx,u + γv·My/Mby,u ≤ 1.', 'Không đạt: tăng bề dày mũ, kích thước mũ hoặc bố trí cốt chống chọc thủng.'],
        tieuChuan: ['TCVN 5574:2018 mục 8.1.6 (công thức 123–125)'],
        luuY: ['Đã đối chiếu mẫu thẩm tra MD3-1: u = 3 900 mm, Fb,u = 2 915 kN, Mb,u = 947 kN·m, hệ số 0,903.', 'Chưa xét cốt thép chống chọc thủng; chỉ kiểm tra bê tông.'] } },
      { id: 'pmh', ten: 'Chọc thủng sàn theo lực dọc (bảng PMH)', bai: 'pmh-san', module: null, huongDan: {
        mucDich: 'Kiểm tra chọc thủng sàn tại các cột theo cách tính nhanh của bảng PMH: chỉ xét lực dọc P so với Fb = Rbt·um·h0.',
        soLieu: ['Lực chọc thủng P từng cột (từ ETABS hoặc bảng phản lực)', 'Chiều dày sàn h, khoảng cách a0 tới trọng tâm thép, kích thước cột Cx, Cy', 'Vị trí cột (giữa, biên, góc) để chọn Case 1–4'],
        cacBuoc: ['Nhập từng cột và chọn Case theo vị trí.', 'Phần mềm tính um, Fb = Rbt·um·h0 và so với P.', 'Không đạt: tăng chiều dày sàn / mũ nấm, tăng kích thước cột, hoặc bố trí cốt chống chọc thủng.'],
        tieuChuan: ['TCVN 5574:2018 mục 8.1.6 (bảng PMH ghi TCVN 4453-1995, TCVN 5575-2012 – cần đối chiếu)'],
        luuY: ['Đã đối chiếu bảng PMH: Case 2, h0 = 18 cm, Cx = 150, Cy = 60 → um = 456 cm, Fb = 738,72 kN (M250, Rbt = 0,9 MPa).', 'Bảng PMH không xét mô men; trường hợp có mô men lớn dùng bài chọc thủng kingpost.'] } },
      { id: 'ttgh2', ten: 'Kiểm tra TTGH2: bề rộng vết nứt và độ võng dầm', bai: 'ttgh2-dam', module: null, huongDan: {
        mucDich: 'Từ mô men tĩnh tải, hoạt tải của dầm trong mô hình ETABS, kiểm tra bề rộng vết nứt (dài hạn, ngắn hạn) và độ võng của dầm hai đầu ngàm theo TCVN 5574:2018.',
        soLieu: ['Mô men M3 của dầm tại 7 tiết diện (gối trái, 1-1…5-5, gối phải) theo tĩnh tải và hoạt tải – lấy từ ETABS', 'Tiết diện b×h, nhịp L, cấp bền bê tông, loại thép', 'Cốt thép kéo / nén tại từng tiết diện, khoảng cách a0, a\'0', 'Độ ẩm môi trường, tỷ lệ hoạt tải dài hạn ψ'],
        cacBuoc: ['Chọn group dầm và load case / tổ hợp tĩnh tải, hoạt tải; bấm "Lấy nội lực từ ETABS" (hoặc nhập tay).', 'Nhập cốt thép từng tiết diện (số thanh, đường kính, a0, a\'0).', 'Đọc kết quả: Mcrc, bề rộng vết nứt dài / ngắn hạn tại 7 tiết diện; độ cong và độ võng f so với giới hạn fu theo Bảng M.1.', 'Không đạt: tăng cốt thép hoặc tiết diện rồi tính lại.'],
        tieuChuan: ['TCVN 5574:2018 mục 8.2.2 (nứt: công thức 166–176, Bảng 17) và 8.2.3, Phụ lục M (võng, Bảng M.1)', 'Chỉ dẫn tính võng nứt theo TCVN 5574:2018 (Đào Hà Thiệp) và bảng tính CC1'],
        luuY: ['Chế độ mặc định: hiệu chỉnh theo TCVN 5574:2018 (ψs = 1 trước, không đạt thì tính lại theo công thức 176); chế độ \"đúng như Excel\" chỉ để đối chiếu.', 'Dấu M3 trong ETABS có thể ngược với quy ước (dương căng thớ dưới): phần mềm cảnh báo khi nghi ngờ, dùng "Đảo dấu M3".'] } },
      BUOC_KT_DAM, BUOC_KT_SAN,
      BUOC_CHONG_SEMI, BUOC_LK_SEMI, BUOC_SAN_THAO_TAC,
      buocBU('kingpost'),
      { id: 'lien-ket-kingpost', ten: 'Liên kết kingpost: sàn T1, nối bu lông, cọc nhồi', bai: 'lien-ket-kingpost', module: null, huongDan: {
        mucDich: 'Kiểm tra các liên kết của kingpost: với sàn T1 (bu lông và đinh chống cắt, đường hàn), mối nối bu lông giữa các đoạn kingpost, và lực dính bám với cọc nhồi.',
        soLieu: ['Lực dọc lớn nhất Nmax và mô men, lực cắt tại mối nối (ETABS)', 'Bu lông: đường kính, cấp độ bền, số lượng; đinh chống cắt: d, hsc, fu, số lượng', 'Que hàn, chiều cao đường hàn, thép kingpost', 'Chu vi kingpost, chiều dài kingpost trong cọc, bê tông cọc'],
        cacBuoc: ['Liên kết sàn T1: [N]bl + [N]ss > Nmax; kiểm tra ứng suất đường hàn đinh.', 'Mối nối: V1bl = V/n/γc ≤ [N]min với V là lực cắt hoặc ngẫu lực M/h.', 'Cọc nhồi: F = τ·P·L·k ≥ P.', 'Không đạt: tăng số lượng, đường kính hoặc cấp độ bền.'],
        tieuChuan: ['TCVN 5575:2024 – kết cấu thép (bảng Excel cũ dùng TCXDVN 338:2005, cần đối chiếu)', 'Eurocode 4 – đinh chống cắt (tham khảo)', 'TCVN 5574:2018 – cường độ bê tông'],
        luuY: ['Đã đối chiếu 3 bảng tính CC1: [N]bl + [N]ss = 4 098,9 kN > 2 288 kN; V1bl = 46,94 ≤ 109,48 kN và 137,14 ≤ 164,90 kN; F = 4 154,9 kN ≥ 3 834 kN.', 'Chu vi quy đổi của đinh trong cọc và hệ số α của đinh giữ đúng như bảng Excel – α khác Eurocode 4 (0,2(h/d + 1)) khi 3 ≤ h/d ≤ 4, cần xác nhận.', 'Bảng Excel liên kết sàn lấy [N]min bu lông = min(cắt, kéo), còn bảng nối lấy min(cắt, ép mặt): giữ nguyên từng bảng.'] } },
      { id: 'lien-ket-bctt', ten: 'Liên kết và nối kingpost theo bảng thẩm tra', bai: 'lien-ket-bctt', module: null, huongDan: {
        mucDich: 'Kiểm tra liên kết kingpost theo cách của báo cáo thẩm tra: đinh chống cắt kingpost – cọc, kingpost – sàn (bu lông + đinh, phá hoại bê tông), mối nối bu lông với M2, M3, V2, V3 từng trạm.',
        soLieu: ['Phản lực kingpost tại cọc Fp', 'Lực cắt lớn nhất tại liên kết sàn Vmax, số bu lông, số đinh', 'Nội lực P, M2, M3, V2, V3 tại mối nối (ETABS)'],
        cacBuoc: ['A: Fp ≤ n·PRd.', 'B: γc·n1·[N]bl + γc·n2·[N]đinh ≥ V; (n1 + n2)·PRd(2) ≥ V.', 'C: N1 = [M3/h + M2/(b − 2a)]/n2 ≤ [N]cánh; N2 = √(V2² + V3²)/n1 ≤ [N]bụng.'],
        tieuChuan: ['TCVN 5575:2024 – bu lông', 'Eurocode 4 – đinh chống cắt (tham khảo)'],
        luuY: ['Đã đối chiếu BCTT MD3-1: [T] = 2 955 + 882 = 3 837 kN > 2 660 kN; n·PRd(2) = 4 281 kN; nối C6 N1 = 27,5 kN (17 %), N2 = 8,7 kN (8 %); n·PRd đinh cọc = 80 × 76,2 = 6 097 kN.'] } },
      BUOC_DAU_COC,
      BUOC_COC_KP,
      BUOC_NEN_COPPHA,
      BUOC_TONG_HOP
    ]
  };

  // Top-down: 6 nhóm bước dự kiến trước đây (Tường vây · Sàn hầm làm chống · Kingpost và cọc · Nút kingpost – sàn · Ổn định đáy · Sàn thao tác)
  // nay là các bài tính đã có (dùng chung công thức với semi top-down / bottom-up); mỗi bước thêm lưu ý riêng cho top-down.
  // Chưa có hồ sơ top-down gốc để đối chiếu số liệu: ghi rõ trong lưu ý; điều khoản chưa có bản gốc ghi "chưa kiểm chứng".
  function buocSemi(id) { return SEMI_TOP_DOWN.buoc.filter(function (b) { return b.id === id; })[0]; }
  function td(b, nhom, them) {
    var hd = Object.assign({}, b.huongDan);
    hd.luuY = ['Top-down – nhóm ' + nhom + '. ' + them].concat(b.huongDan.luuY || []);
    return Object.assign({}, b, { huongDan: hd });
  }
  var TOP_DOWN = {
    id: 'top-down', ten: 'Top-down',
    moTa: 'Thi công toàn bộ sàn hầm từ trên xuống: tường vây, kingpost (cột chống tạm / cột vĩnh cửu) thi công trước; đào từng đợt, đổ sàn ngay sau mỗi đợt, sàn làm chống tường vây và kingpost đỡ các sàn cho tới khi móng, cột hoàn thiện. ' +
      'Các bước theo 6 nhóm: (1) tường vây, (2) sàn hầm làm chống – lỗ mở – tải thi công, (3) kingpost và cọc đỡ, (4) nút kingpost – sàn, (5) ổn định đáy hố đào, (6) sàn thao tác và nền coppha. Dùng chung bài tính với semi top-down.',
    buoc: [BUOC_DU_LIEU,
      td(buocSemi('etabs-do-cung'), '1 (tường vây)', 'Mọi tầng hầm đều là sàn chống: lập EA cho từng sàn theo tuổi bê tông lúc chịu lực (đợt đào ngay dưới sàn đó); lỗ mở lấy đất làm giảm độ cứng – dựng đúng trong ETABS.'),
      td(buocSemi('plaxis'), '1 (tường vây)', 'Trình tự phase: thi công tường + kingpost → đào đợt 1 → đổ sàn T1 → đào đợt 2 → đổ sàn B1 → … → đào tới đáy → đổ móng. Không có hệ chống thép tạm; lực lên sàn dùng cho nhóm 2.'),
      td(buocBU('tuong-vay'), '1 (tường vây)', 'Nội lực bao lấy qua mọi phase đào – đổ sàn; tường thường là kết cấu vĩnh cửu nên kiểm tra nứt theo yêu cầu của tường tầng hầm.'),
      td(BUOC_CHUYEN_VI, '1 (tường vây)', 'Ngưỡng quan trắc lập cho từng đợt đào giữa hai sàn.'),
      td(buocSemi('etabs-ket-cau'), '2 (sàn hầm làm chống)', 'Sàn T1 chịu tải xe, cẩu, vật liệu suốt quá trình đào bên dưới; các sàn hầm chịu lực ngang của đất (Earth) và tải trọng bản thân khi chưa có cột vĩnh cửu.'),
      td(buocSemi('ttgh'), '2 (sàn hầm làm chống)', 'Kiểm tra dầm theo nội lực giai đoạn thi công (nhịp giữa các kingpost, bê tông chưa đủ tuổi).'),
      td(buocSemi('gia-cuong'), '2 (sàn hầm làm chống)', 'Gia cường quanh lỗ mở lấy đất và vị trí tải xe tập trung.'),
      td(buocSemi('ttgh2'), '2 (sàn hầm làm chống)', 'Nứt, võng dầm dưới tải thi công.'),
      td(BUOC_KT_DAM, '2 (sàn hầm làm chống)', 'Bài tích hợp dầm (thép, cắt, nứt, võng) cho các dầm sàn hầm.'),
      td(BUOC_KT_SAN, '2 (sàn hầm làm chống)', 'Bài tích hợp sàn (thép, nứt, võng) cho các ô sàn giữa kingpost.'),
      td(buocBU('kingpost'), '3 (kingpost và cọc)', 'Kingpost đỡ toàn bộ các sàn đã đổ và tải thi công trên sàn T1 cho tới khi móng, cột hoàn thiện: kiểm tra mọi giai đoạn đào, giai đoạn cuối (đào tới đáy, chiều dài tự do lớn nhất) thường bất lợi nhất.'),
      td(BUOC_COC_KP, '3 (kingpost và cọc)', 'Cọc đỡ kingpost chịu tổng tải các sàn khi đào tới đáy. Bài hiện tính cọc khoan nhồi tròn; barrette tiết diện chữ nhật chưa có bài riêng (chưa kiểm chứng) – không dùng trực tiếp cho barrette.'),
      td(BUOC_DAU_COC, '3 (kingpost và cọc)', 'Đầu cọc cắm kingpost chịu lực tập trung lớn hơn semi top-down do đỡ nhiều sàn.'),
      td(buocSemi('xuyen-thung'), '4 (nút kingpost – sàn)', 'Chọc thủng sàn / mũ nấm tại mọi kingpost của mọi tầng (phản lực ETABS theo từng sàn).'),
      td(buocSemi('pmh'), '4 (nút kingpost – sàn)', 'Kiểm tra nhanh chọc thủng theo lực dọc cho nhiều cột.'),
      td(buocSemi('lien-ket-kingpost'), '4 (nút kingpost – sàn)', 'Liên kết kingpost với từng sàn (bu lông, đinh chống cắt, đường hàn) truyền phản lực sàn vào kingpost.'),
      td(buocSemi('lien-ket-bctt'), '4 (nút kingpost – sàn)', 'Đối chiếu cách kiểm tra của báo cáo thẩm tra (đinh, bu lông, mối nối).'),
      td(buocBU('on-dinh-day'), '5 (ổn định đáy)', 'Kiểm tra ở đợt đào cuối, mực nước ngầm cao nhất.'),
      td(BUOC_SAN_THAO_TAC, '6 (sàn thao tác)', 'Sàn thao tác / lối đi tại lỗ mở lấy đất, vị trí tập kết xe.'),
      td(BUOC_NEN_COPPHA, '6 (sàn thao tác, nền coppha)', 'Coppha dầm, sàn hầm đặt trên nền đất đáy mỗi đợt đào: áp lực lên nền và lún như semi top-down; tính R với độ sâu từ đáy đợt đào.'),
      BUOC_TONG_HOP
    ]
  };

  HAM.bienPhap = {
    'bottom-up': BOTTOM_UP,
    'semi-top-down': SEMI_TOP_DOWN,
    'top-down': TOP_DOWN
  };
  HAM.thuTuBienPhap = ['bottom-up', 'semi-top-down', 'top-down'];
  // Các bước có thể nhập kết quả ngoài (không có bài tính gộp)
  HAM.buocCuaBienPhap = function (id) { return (HAM.bienPhap[id] || { buoc: [] }).buoc; };
})(globalThis.HAM = globalThis.HAM || {});
