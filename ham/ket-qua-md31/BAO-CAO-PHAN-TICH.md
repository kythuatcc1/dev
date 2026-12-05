---
title: "BÁO CÁO RÀ SOÁT BIỆN PHÁP SEMI TOP-DOWN – CHẠY TOÀN BỘ VỚI SỐ LIỆU MẪU MD3-1"
subtitle: "Phần mềm CC1 Hầm – kiểm tra theo TCVN, trình tự 12 bước, TTGH1 và TTGH2 toàn bộ kết cấu"
date: "05/12/2026"
---

# 1. Mục đích và cách chạy

Chạy toàn bộ dự án Semi top-down trong phần mềm CC1 Hầm từ bước 1 đến bước 12, cộng lõi tính của hai module còn tách riêng (Tường vây, Kingpost). Mục đích là:

1. kiểm tra trình tự các bước và luồng dữ liệu giữa các bước;
2. kiểm tra kết quả từng bài với số đã ghim trong thuyết minh / Excel gốc;
3. lập ma trận **TTGH1 – TTGH2 cho toàn bộ kết cấu** để thấy cấu kiện nào đã kiểm tra, cấu kiện nào còn thiếu.

Lệnh chạy lại: `node ham/tools/chay-toan-bo-md31.js ham/ket-qua-md31`. Kết quả kèm theo:

- `MD3-1-semi-top-down.docx` – thuyết minh Word do phần mềm xuất (16 trang, đóng dấu **BẢN NHÁP** vì còn bước chưa xong);
- `MD3-1-semi-top-down.xlsx` – bảng tính Excel công thức sống (12 sheet), đã tính lại bằng LibreOffice: **không có ô lỗi**, số khớp phần mềm;
- `tom-tat.json` – số liệu kết quả; `du-an-MD3-1.json` – file dự án mở lại được trong phần mềm.

**Nguồn số liệu – cần đọc trước khi dùng kết quả:**

| Bước | Nguồn số liệu dùng để chạy | Là số MD3-1 thật? |
|---|---|---|
| 1 Dữ liệu chung, 5 Đáy hố | Sheet SAND BOILING 1-1 (Excel CC1) | Có (theo Excel) |
| 2 EA sàn, tải xe | Thuyết minh thẩm tra MD3-1 | Có |
| 3 PLAXIS | Giá trị lớn nhất trong thuyết minh MD3-1 (58,75 mm; ΣMsf 2,270; T1/B1/B2 = 178/305/500 kN/m) | Có, nhưng chỉ 1 giai đoạn tổng |
| 4 Tường vây | Excel NUT_TUONG_VAY_5574_2018 (HK7, D1000) – 80 nút PLAXIS | Có |
| 6 Tải, tổ hợp | γG = 1,1; γQ = 1,2 (MD3-1); tải người 2,5; T1 20 kN/m² | Có |
| 7, 10 Dầm | **Dầm mẫu D1 220×600 B20 của bảng tính TTGH2 CC1** | **Không** – chưa có nội lực dầm thật MD3-1 |
| 8 Chọc thủng | Bảng 2-17 thẩm tra MD3-1 (N = 2220, Mx = 72, My = 196) | Có |
| 9 PMH | Bảng PMH mẫu (7 cột, "[Tên dự án]") | **Không rõ** – bảng mẫu |
| 11 Kingpost | Excel kingpost CC1 (288 dòng, 4 giai đoạn) | Có |
| 12 Liên kết | 3 bảng tính CC1 (sàn T1, nối H350, cọc nhồi) | Có |

# 2. Kết quả tổng hợp theo trình tự 12 bước

| # | Bước | Kết quả | Hệ số / giá trị chính |
|---|---|---|---|
| 1 | Dữ liệu chung | ĐẠT (số liệu hợp lý) | – |
| 2 | ETABS – EA sàn, tải xe | Tính xong | γEA T1/B1/B2 = 1 006 563 / 1 847 772 / 3 217 930 kN/m; xe đào 0,9 m³ q = 10,90 kN/m² |
| 3 | PLAXIS | ĐẠT | Ux = 58,75 ≤ H/200 = 70 mm (0,84); ΣMsf = 2,270 ≥ 1,4 |
| 4 | Tường vây | **KHÔNG ĐẠT (nứt)** – module riêng | Uốn 0,892; cắt 0,324; **nứt ngắn hạn mặt ngoài 1,18 × [0,3 mm] tại z = −15 m** (4 nút) |
| 5 | Ổn định đáy hố | ĐẠT | Cát sôi EC7 3,75 ≥ 1,5; gradient 2,55 ≥ 2,0; Terzaghi 1,81 ≥ 1,5 |
| 6 | Tải và tổ hợp | Tính xong | Tổ hợp cực hạn 1,1TT + 1,2HT |
| 7 | TTGH1 dầm | **KHÔNG ĐẠT (dầm mẫu)** | M/Mu = 1,59 tại gối (M = 562 > Mu = 353 kN·m); **cắt chưa kiểm tra – chưa có lực cắt** |
| 8 | Chọc thủng kingpost | ĐẠT | 0,903 (u = 3 900 mm; Fb,u = 2 915 kN; Mb,u = 947 kN·m) – khớp thẩm tra |
| 9 | Chọc thủng PMH | ĐẠT | lớn nhất 0,846 (C-2A) |
| 10 | TTGH2 dầm | **KHÔNG ĐẠT (dầm mẫu)** | Võng 18,71 ≤ 38,92 mm đạt; **nứt gối 0,444 > 0,3 (dài hạn), 0,587 > 0,4 (ngắn hạn)** |
| 11 | Kingpost | **KHÔNG ĐẠT** – module riêng | **H350 cột C19: bền 1,146 (GĐ3), ổn định 1,016 (GĐ3)**; 9/288 dòng > 1 (GĐ2–GĐ4) |
| 12 | Liên kết kingpost | ĐẠT | Sàn T1 0,558; hàn đinh 0,501; nối cắt 0,429; nối mô men 0,832; cọc nhồi 0,923 |

Ghi chú: phần mềm chưa gộp bước 4 và 11 nên bảng Tổng hợp trong Word / Excel ghi "CHƯA XONG"; kết quả trên lấy từ lõi tính của module Tường vây và Kingpost chạy với cùng bộ số liệu Excel gốc (đã ghim test 11/11 và 29/29).

# 3. Phân tích từng bước theo TCVN

## Bước 1 – Dữ liệu chung
- Phần mềm kiểm tra: chân tường sâu hơn đáy hố (lỗi chặn); quy ước dấu cao độ; MNN; khoảng giá trị γ, Gs, e (chỉ cảnh báo, khoảng do em đặt theo kinh nghiệm – không phải điều khoản TCVN).
- Số liệu mẫu không bị cảnh báo.

## Bước 2 – Độ cứng sàn EA, tải xe
- EA = N·L/Δ là cơ học kết cấu; γ = 0,8 (T1, R28 đạt 80%) và 0,9 (B1, B2, R7 đạt 90%) là quyết định dự án, **không có điều khoản TCVN** quy định trực tiếp.
- Tải xe q = (W1 + W2)·γQ/(L·B), γQ = 1,3 (MD3-1) – **khác** γQ = 1,2 của hoạt tải ở bước 6; cần thống nhất (câu hỏi đang chờ anh ở Excel B02).
- Số khớp thuyết minh (sai số < 0,01 %).

## Bước 3 – PLAXIS
- Phần mềm không tự chạy PLAXIS mà đọc kết quả. Ngưỡng [Δ] = H/200 và ΣMsf ≥ 1,4 lấy theo thuyết minh MD3-1, **chưa đối chiếu điều khoản TCVN** (TCVN 9362:2012, TCVN 10304 chưa có trong tài liệu em được cung cấp).
- Bộ chạy chỉ có giá trị lớn nhất (1 giai đoạn tổng hợp); khi có file kết quả PLAXIS thật phải chạy lại theo từng giai đoạn: ΣMsf nhỏ nhất thường rơi vào giai đoạn trung gian.

## Bước 4 – Tường vây (TCVN 5574:2018)
- Uốn 8.1.2 (34)–(35), cắt 8.1.3 (88), (93)–(97), nứt 8.2.2 (166)–(176). Hệ số triết giảm 0,7 cho Rb, Rbt (quyết định 02/12/2026).
- Kết quả: uốn và cắt đạt; **nứt ngắn hạn mặt ngoài vượt 18 % tại z ≈ −15 m**, ngay dưới chỗ chuyển thép mặt ngoài T28a100 → T20a100 (z = −14,9 m). Hai chế độ (TCVN / như Excel) đều cho kết quả này.
- Giới hạn bề rộng nứt dùng 0,3 mm ngắn hạn / 0,2 mm dài hạn (điều kiện hạn chế thấm). Nếu dự án chỉ yêu cầu bảo vệ cốt thép thì giới hạn là 0,4 / 0,3 mm và tường đạt – **cần anh chốt tiêu chí** (TCVN 5574:2018 Bảng 17 – em chưa đối chiếu lại bản gốc trong đợt này).
- Gợi ý xử lý nếu giữ 0,3 mm: kéo T28a100 mặt ngoài xuống thêm qua z = −15 m.
- Chưa gộp vào phần mềm Hầm; lực dọc ETABS chưa có (đang dùng lực dọc PLAXIS).

## Bước 5 – Ổn định đáy hố
- Cát sôi: EC7 HYD, gradient tới hạn, Terzaghi – đều đạt. Hệ số an toàn yêu cầu theo bảng tính Excel CC1, do dự án quyết định.
- Mặt cắt mẫu chưa bật các kiểm tra bùng nền / đẩy trồi; nếu đáy hố là đất dính hoặc có áp lực nước dưới lớp không thấm cần bật thêm.

## Bước 6 – Tải và tổ hợp
- Tổ hợp cực hạn γG·TT + γQ·HT (1,1 / 1,2), tiêu chuẩn ngắn hạn TT + HT, dài hạn TT + ψ·HT (ψ = 0,3). Phần mềm **không tự dựng** tổ hợp trong ETABS – người dùng tạo trong ETABS rồi lấy nội lực.
- Hệ số tuổi bê tông k đang = 1. MD3-1 kiểm tra T1 khi R28 đạt 80 % → **với sàn / dầm T1 phải nhập k = 0,8**; bộ chạy mẫu chưa áp dụng vì dầm mẫu không phải dầm T1.

## Bước 7 – TTGH1 dầm (TCVN 5574:2018 8.1.2, 8.1.3)
- Đã đối chiếu công thức (31)–(39), (88)–(98) với bản scan TCVN; số tay ghim test.
- Dầm mẫu 220×600 B20, gối 5Ø22: M = 562 kN·m > Mu = 353 kN·m → **không đạt**. Đây là dầm mẫu của bảng tính TTGH2 (nội lực tiêu chuẩn của Excel), không phải dầm MD3-1 – kết quả chứng minh phần mềm phát hiện được thiếu khả năng, không kết luận về công trình.
- **Đã sửa trong đợt này:** trước đây khi không nhập lực cắt, phần mềm coi Q = 0 và báo "ĐẠT" phần cắt. Nay báo "chưa kiểm tra – chưa có lực cắt", bước không được tính là hoàn tất (giao diện, Word, Excel đều sửa).
- Chưa kiểm chứng: nhánh x < 2a′ (Mu = Rs·As·(h0 − a′)); cắt dùng công thức đơn giản Qb,1 = 0,5Rbt·b·h0, chưa xét lực dọc (sàn làm chống chịu nén lớn – xem mục 4).

## Bước 8 – Chọc thủng tại kingpost (8.1.6)
- Khớp thẩm tra MD3-1: u = 3 900 mm, Fb,u = 2 915 kN, Mb,u = 947 kN·m, hệ số 0,903. Chỉ kiểm tra bê tông, chưa có cốt chống chọc thủng.

## Bước 9 – Chọc thủng theo bảng PMH
- Giữ đúng cách tính bảng PMH (chỉ lực dọc). Bảng PMH ghi căn cứ TCVN 4453-1995 / TCVN 5575-2012 (cũ, không phải tiêu chuẩn tính chọc thủng) → nên coi là kiểm tra nhanh; kết quả cuối dùng bước 8.

## Bước 10 – TTGH2 dầm (8.2.2, 8.2.3, Phụ lục M)
- Chế độ hiệu chỉnh: ψs = 1, không đạt thì tính lại theo (176). Võng 18,71 mm khớp Excel; nứt gối 0,444 / 0,587 mm vượt 0,3 / 0,4 mm.
- Cùng dầm mẫu như bước 7 → kết luận không áp dụng cho MD3-1.

## Bước 11 – Kingpost (TCVN 5575:2024)
- Lõi module Kingpost khớp 288 dòng Excel CC1 (cả chế độ TCVN). **Cột C19 tiết diện H350: bền 1,146 và ổn định tổng thể 1,016 ở GĐ3; GĐ2 và GĐ4 bền 1,006 – 1,025.** Độ mảnh đạt (≤ 0,71).
- Đây là kết quả ngay trong Excel gốc (KTbenMax = 1,1457, KTodMax = 1,0162 tại C19) – cần xem lại tiết diện C19 (tăng lên H400 hoặc 2H350, hoặc giảm chiều dài tính toán).

## Bước 12 – Liên kết kingpost
- Khớp 3 bảng Excel CC1. Các điểm giữ nguyên theo Excel đang chờ xác nhận: hệ số α đinh (khác EC4 khi 3 ≤ hsc/d ≤ 4), chu vi quy đổi đinh trong cọc, Nmin bu lông lấy min(cắt, kéo) ở liên kết sàn nhưng min(cắt, ép mặt) ở mối nối.

# 4. Ma trận TTGH1 – TTGH2 toàn bộ kết cấu Semi top-down

Ký hiệu: ✔ đã kiểm tra trong phần mềm / module, số khớp tài liệu gốc · ◐ có nhưng thiếu số liệu hoặc chưa đầy đủ · ✘ chưa có bài tính.

| Cấu kiện | TTGH1 (khả năng chịu lực) | TTGH2 (nứt, biến dạng) | Kết quả MD3-1 |
|---|---|---|---|
| Tường vây BTCT | ✔ uốn, cắt (module Tường vây) · ◐ nén lệch tâm (lực dọc chưa vào công thức uốn) | ✔ nứt · ✔ chuyển vị ngang H/200 (PLAXIS) | Uốn 0,89, cắt 0,32 đạt; **nứt 1,18 không đạt**; Ux 0,84 đạt |
| Ổn định tổng thể hố đào | ✔ ΣMsf (PLAXIS) | – | 2,27 ≥ 1,4 đạt |
| Đáy hố đào | ✔ cát sôi (3 phương pháp) · ◐ bùng nền / đẩy trồi chưa bật | – | Đạt |
| **Sàn T1, B1, B2 làm thanh chống** | **✘ nén do lực đất (178 / 305 / 500 kN/m) kết hợp uốn do tải đứng** · **✘ uốn, cắt bản sàn** · **✘ gia cường lỗ mở** | **✘ nứt, võng bản sàn** | Chưa kiểm tra |
| Dầm sàn | ✔ uốn · ◐ cắt (cần lực cắt) · ✘ nén–uốn do lực đất | ✔ nứt · ✔ võng | Dầm mẫu: không đạt uốn, nứt gối |
| Sàn mũ nấm tại kingpost | ✔ chọc thủng (bước 8, 9) · ✘ cốt chống chọc thủng | – | 0,903 đạt |
| Kingpost thép | ✔ bền, ổn định, độ mảnh, cắt (module Kingpost) | ✘ lún lệch kingpost – vách / cọc | **C19 H350 không đạt (1,146)** |
| Liên kết kingpost (sàn, nối, cọc) | ✔ bu lông, đinh, hàn, dính bám | – | Đạt (lớn nhất 0,923) |
| Cọc nhồi đỡ kingpost | **✘ sức chịu tải TCVN 10304** (MD3-1: N = 2 964 < Rd = 5 676 kN – chưa có bài) | ✘ lún | Chưa kiểm tra |
| Dầm đai / dầm biên đỉnh tường | ✘ | ✘ | Chưa kiểm tra |

**Thiếu lớn nhất:** sàn làm thanh chống (TTGH1 nén–uốn, TTGH2 nứt / võng bản sàn) – đây là cấu kiện đặc trưng của semi top-down; cọc đỡ kingpost; lún lệch.

# 5. Các việc đã sửa trong đợt chạy này

1. TTGH1 dầm: không còn báo "ĐẠT" phần cắt khi chưa nhập lực cắt (giao diện, Word, Excel).
2. Thêm bộ chạy toàn bộ `ham/tools/chay-toan-bo-md31.js`.
3. Kiểm thử: 27/27 (Hầm), 11/11 (Tường vây), 29/29 (Kingpost), 22/22 (Ổn định đáy) đều đạt; thử giao diện Playwright 3 kịch bản đạt; Excel tính lại bằng LibreOffice không có ô lỗi.

# 6. Đề xuất trình tự hoàn thiện (để kiểm tra chi tiết từng bước sau)

1. Anh chốt các câu hỏi mở: tiêu chí bề rộng nứt tường vây (0,3 hay 0,4 mm), γQ tải xe, [Δ], ΣMsf yêu cầu.
2. Nhập số liệu dầm / sàn thật MD3-1 (nội lực ETABS kết cấu có lỗ mở) để thay dầm mẫu.
3. Bổ sung bài **sàn làm thanh chống** (nén lệch tâm 8.1.2.4 + uốn, nứt, võng bản sàn) và **cọc đỡ kingpost** – mỗi bài làm Excel kiểm soát trước như đã thống nhất.
4. Gộp module Tường vây và Kingpost vào luồng (đọc file dự án của module), để bảng Tổng hợp không còn "CHƯA XONG".
5. Xem lại tiết diện kingpost C19 và thép mặt ngoài tường vây tại z ≈ −15 m.

**Giới hạn của lần chạy:** chưa chạy với ETABS / PLAXIS thật (chỉ số liệu từ thuyết minh, Excel và file giả lập cầu nối); một số căn cứ (H/200, ΣMsf 1,4, γ tuổi bê tông, Bảng 17) chưa đối chiếu với văn bản tiêu chuẩn gốc trong đợt này.
