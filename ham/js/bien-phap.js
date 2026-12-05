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

  var BOTTOM_UP = {
    id: 'bottom-up', ten: 'Bottom-up',
    moTa: 'Đào hở toàn bộ hố móng, chống giữ bằng hệ chống / giằng (hoặc neo) rồi thi công kết cấu hầm từ đáy lên. Kingpost đỡ hệ giằng; sàn thao tác phục vụ thi công.',
    buoc: [
      BUOC_DU_LIEU,
      { id: 'tuong-vay', ten: 'Tường vây', bai: null, module: '../tuong-vay/', huongDan: {
        mucDich: 'Kiểm tra khả năng chịu lực của tường vây (thép chịu uốn, lực cắt, nứt) với nội lực lấy từ PLAXIS ở các giai đoạn đào.',
        soLieu: ['Mô hình PLAXIS 2D các giai đoạn đào (nội lực M, Q và lực dọc của tường)', 'Chiều dày tường, bề rộng tính, cấp độ bền bê tông, thép mặt trong / mặt ngoài, lớp bảo vệ', 'Lực dọc tường từ ETABS (nếu có)'],
        cacBuoc: ['Chạy phân tích PLAXIS các giai đoạn thi công; lấy nội lực bao (min / max) của từng giai đoạn.', 'Khai báo tiết diện tường và cốt thép từng đoạn theo chiều sâu.', 'Kiểm tra thép chịu uốn, khả năng chịu cắt, bề rộng vết nứt ngắn hạn và dài hạn.', 'Không đạt: tăng thép hoặc chiều dày tường, hoặc điều chỉnh giai đoạn đào / hệ chống.'],
        tieuChuan: ['TCVN 5574:2018 – Kết cấu bê tông và bê tông cốt thép'],
        luuY: ['Đã có module "Tường vây" (nối PLAXIS); chưa gộp vào luồng này – kiểm tra ở module riêng rồi ghi kết quả vào phần dưới.'] } },
      { id: 'he-chong', ten: 'Hệ chống: giằng góc, giằng cặp tường, dầm đai', bai: null, module: null, huongDan: {
        mucDich: 'Kiểm tra các thanh chống thép giữ tường vây: chịu nén, ổn định, độ mảnh; dầm đai nhận lực từ tường.',
        soLieu: ['Mặt bằng hệ chống, tiết diện thép hình, chiều dài và liên kết hai đầu', 'Lực dọc lớn nhất từng thanh theo giai đoạn (từ PLAXIS / ETABS)', 'Mác thép'],
        cacBuoc: ['Lấy lực nén lớn nhất của từng thanh chống theo giai đoạn.', 'Xác định chiều dài tính toán và điều kiện liên kết.', 'Kiểm tra bền, ổn định nén, độ mảnh, uốn do trọng lượng bản thân và lệch tâm thi công.', 'Kiểm tra dầm đai, mối nối nếu có.'],
        tieuChuan: ['TCVN 5575:2024 – Kết cấu thép (bảng tính Excel cũ dùng TCXDVN 338:2005, cần tính lại theo bản mới)'],
        luuY: ['Chưa có bài tính trong phần mềm; có bảng Excel cũ (Check HG). Ghi kết quả kiểm tra bên ngoài vào phần dưới.'] } },
      { id: 'kingpost', ten: 'Kingpost dưới hệ giằng', bai: null, module: '../kingpost/', huongDan: {
        mucDich: 'Kiểm tra cột kingpost đỡ hệ giằng và tải thi công: bền, ổn định, cắt, độ mảnh theo các giai đoạn đào.',
        soLieu: ['Mô hình ETABS: cột kingpost, tiết diện, Story, nội lực các tổ hợp', 'Cao độ sàn / giằng, chiều dày đài, địa chất để tính chiều dài tính toán', 'Mác thép'],
        cacBuoc: ['Lấy nội lực kingpost từ ETABS (tổ hợp bất lợi).', 'Khai báo cốt sàn và giai đoạn đào; tính chiều dài tính toán từng đoạn.', 'Kiểm tra bền, ổn định, cắt, độ mảnh theo TCVN 5575:2024.', 'Không đạt: tăng tiết diện hoặc bổ sung giằng.'],
        tieuChuan: ['TCVN 5575:2024 – Kết cấu thép', 'TCVN 10304:2025 – Móng cọc (Phụ lục A, chiều dài tính toán)'],
        luuY: ['Đã có module "Kingpost" (nối ETABS); chưa gộp vào luồng này – kiểm tra ở module riêng rồi ghi kết quả vào phần dưới.'] } },
      { id: 'on-dinh-day', ten: 'Ổn định đáy hố đào', bai: 'on-dinh-day', module: null, huongDan: {
        mucDich: 'Kiểm tra đáy hố không bị phá hoại do nước ngầm: cát sôi, bùng nền (nước có áp) và xói ngầm tại chân tường.',
        soLieu: ['Cao độ đáy hố, chân tường, MNN ngoài tường và MNN sau hạ nước (bước 1)', 'Đất đáy hố: γ, Gs, e', 'Với bùng nền: các lớp đất từ đáy hố đến lớp cách nước (cao độ đáy, γ)', 'Với xói ngầm: hệ số thấm k, số đường dòng và đường đẳng thế từ lưới thấm'],
        cacBuoc: ['Chọn giai đoạn đào nguy hiểm nhất: đào tới đáy hố, mực nước ngầm cao nhất.', 'Mỗi khu vực hố có địa chất hoặc cao độ khác nhau thì tạo một mặt cắt riêng.', 'Bật các kiểm tra cần làm: cát sôi (3 phương pháp), bùng nền, xói ngầm chân tường.', 'Nhập hệ số an toàn yêu cầu theo quy định của dự án; đọc kết quả ĐẠT / KHÔNG ĐẠT.', 'Không đạt: hạ nước / giảm áp tầng chứa nước, kéo dài chân tường, hoặc tăng trọng lượng lớp đất phía trên.'],
        tieuChuan: ['Eurocode 7 – EN 1997-1 (trạng thái giới hạn thủy lực HYD)', 'Terzaghi (khối đất rộng D/2 sát tường)', 'Điều khoản TCVN tương ứng: chưa kiểm chứng'],
        luuY: ['Hệ số an toàn mặc định theo bảng tính Excel của CC1 (EC7 1,5; gradient 2,0; Terzaghi 1,5; bùng nền 1,2; xói ngầm 1,4) – do dự án quyết định.', 'Số đường dòng / đường thế (Nf, Ne, n) lấy từ lưới thấm, phần mềm không tự dựng.'] } },
      { id: 'san-thao-tac', ten: 'Sàn thao tác, dầm phụ, dầm chính', bai: null, module: null, huongDan: {
        mucDich: 'Kiểm tra sàn và dầm thép làm đường công vụ / sàn thao tác trong hố đào dưới tải thi công.',
        soLieu: ['Sơ đồ sàn, nhịp dầm phụ và dầm chính, quy cách thép', 'Tải thi công: thiết bị, xe, vật liệu', 'Mác thép'],
        cacBuoc: ['Xác định tải trọng thi công và tổ hợp tải.', 'Kiểm tra sàn / bản thép, dầm phụ, dầm chính: bền, độ võng, ổn định.', 'Kiểm tra liên kết với kingpost hoặc hệ chống đỡ.'],
        tieuChuan: ['TCVN 2737 – Tải trọng và tác động (tra điều khoản khi tính)', 'TCVN 5575:2024 – Kết cấu thép'],
        luuY: ['Chưa có bài tính trong phần mềm; có bảng Excel cũ (Sàn Thao Tác). Ghi kết quả kiểm tra bên ngoài vào phần dưới.'] } },
      BUOC_TONG_HOP
    ]
  };

  function buocBU(id) { return BOTTOM_UP.buoc.filter(function (b) { return b.id === id; })[0]; }
  // Semi top-down: trình tự do kỹ sư CC1 đưa ra (ETABS lấy độ cứng sàn → PLAXIS → ETABS kết cấu có lỗ mở → kiểm tra TTGH1, TTGH2);
  // số liệu mẫu và công thức rút từ thuyết minh MD3-1 và báo cáo thẩm tra của dự án đó.
  var SEMI_TOP_DOWN = {
    id: 'semi-top-down', ten: 'Semi top-down',
    moTa: 'Dùng dầm sàn các tầng hầm trên làm hệ chống tường vây; phần hầm dưới đào và thi công theo bottom-up. Trình tự: ETABS lấy độ cứng sàn → PLAXIS tính tường vây, nội lực sàn, ổn định → ETABS kết cấu có lỗ mở → kiểm tra TTGH1, TTGH2. Các bài tính ngoài phần mềm hiện ghi kết quả thủ công.',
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
      { id: 'chuyen-vi', ten: 'Chuyển vị tường, ảnh hưởng lân cận (Rankin) và ngưỡng quan trắc', bai: 'chuyen-vi-tuong', module: null, huongDan: {
        mucDich: 'Đánh giá chuyển vị ngang tường vây theo từng giai đoạn đào: so với [δ] = H/200, tỉ lệ %H, mức ảnh hưởng tới công trình lân cận (Rankin 1988) và hợp lý của ngưỡng cảnh báo / dừng thi công.',
        soLieu: ['Ux lớn nhất của tường theo từng giai đoạn (PLAXIS)', 'Chiều sâu đào từng giai đoạn và chiều sâu hố đào H', 'Ngưỡng cảnh báo, ngưỡng dừng đề xuất cho quan trắc'],
        cacBuoc: ['Nhập Ux theo giai đoạn (mẫu: TM MD3-1 Bảng 3.1).', 'Kiểm tra Ux ≤ [δ]; xem cấp Rankin và %H.', 'Kiểm tra ngưỡng dừng ≤ [δ] và ngưỡng cảnh báo ≥ Ux tính.'],
        tieuChuan: ['[δ] = H/200 theo thuyết minh / thẩm tra MD3-1', 'Rankin (1988) – phân loại ảnh hưởng theo Smax; Long (2001), Hung & Phienwej (2015) – 0,15 %H ÷ 1 %H'],
        luuY: ['Rankin dùng độ lún công trình lân cận; khi chưa có, lấy Ux tường làm đại lượng thay thế (thận trọng). BCTT ghi 54,4 mm là "ảnh hưởng nhẹ" theo %H nhưng theo Smax 50–75 mm là cấp 3 (trung bình).', 'TM Bảng 3.1: ngưỡng dừng giai đoạn cuối 83 mm > [δ] = 70 mm – cần xem lại.'] } },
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
      { id: 'coc-kingpost', ten: 'Cọc khoan nhồi đỡ kingpost bổ sung', bai: 'coc-kingpost', module: null, huongDan: {
        mucDich: 'Kiểm tra sức chịu tải cọc khoan nhồi đỡ kingpost bổ sung theo vật liệu và theo đất nền (SPT).',
        soLieu: ['Phản lực kingpost Nd', 'Đường kính, thép dọc, bê tông cọc; độ sâu đầu cọc (đáy hố đào) và chiều dài trong đất', 'Hố khoan gần nhất: các lớp, đáy lớp, N SPT, loại đất'],
        cacBuoc: ['Nhập cọc và địa chất.', 'Phần mềm tính Qvl, Ru,f từng lớp (chỉ phần dưới đáy hố đào), qb, Rc,u, Rc,d.', 'Kiểm tra γn·Nd ≤ γ0·Rc,d và Nd ≤ Qvl.'],
        tieuChuan: ['TCVN 10304:2025 mục 7.1.5 (vật liệu), Phụ lục D (SPT)'],
        luuY: ['Đối chiếu BCTT 2.8.10: Ru,f = 7 040 kN, Qvl = 7 478 kN, Rs·As = 2 185 kN khớp. BCTT coi lớp 5 (cát) là đất dính và ghi Ru,b = 850 → "chọn 85" (lỗi chép): Rc,u đúng theo cách đó là 7 890 kN, không phải 7 125 kN.', 'TM mục 12 tính ma sát từ mặt đất (cả đoạn sẽ bị đào): không dùng.'] } },
      BUOC_TONG_HOP
    ]
  };

  function dangSoan(id, ten, moTa, tenBuoc) {
    return { id: id, ten: ten, dangSoan: true, moTa: moTa,
      buoc: [BUOC_DU_LIEU].concat(tenBuoc.map(function (t, i) { return { id: 'ds-' + id + '-' + i, ten: t, bai: null, module: null, huongDan: null }; })).concat([BUOC_TONG_HOP]) };
  }

  HAM.bienPhap = {
    'bottom-up': BOTTOM_UP,
    'semi-top-down': SEMI_TOP_DOWN,
    'top-down': dangSoan('top-down', 'Top-down',
      'Thi công sàn hầm từ trên xuống, sàn làm chống tường vây; kingpost đỡ sàn trong lúc đào. Đang soạn: danh sách bước dưới đây là dự kiến.',
      ['Tường vây', 'Sàn hầm làm chống, lỗ mở, tải thi công', 'Kingpost và cọc / barrette đỡ kingpost', 'Nút kingpost – sàn', 'Ổn định đáy hố đào', 'Sàn thao tác'])
  };
  HAM.thuTuBienPhap = ['bottom-up', 'semi-top-down', 'top-down'];
  // Các bước có thể nhập kết quả ngoài (không có bài tính gộp)
  HAM.buocCuaBienPhap = function (id) { return (HAM.bienPhap[id] || { buoc: [] }).buoc; };
})(globalThis.HAM = globalThis.HAM || {});
