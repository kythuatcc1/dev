# Đối chiếu bài kiểm tra với hồ sơ tham khảo (bottom-up và semi top-down)

Phân loại hồ sơ (người dùng xác nhận 05/12/2026):
- **Bottom-up:** TTTM Ven sông Tân Phong – thuyết minh BPTC (PDF): cọc vây, cừ larsen, shoring – wale, liên kết, kingpost đỡ shoring, capping beam.
- **Semi top-down:** THUYẾT_MINH_BPTC.docx (tường barrette W800, sàn làm chống, shoring gia cường lỗ mở sàn, chống xiên, coppha đặt trên đất) – bổ sung cho MD3-1 và Tây Hồ.

Test ghim số liệu: `ham/tests/bottom-up.test.js`. Excel công thức sống đã tính lại bằng LibreOffice: 0 ô lỗi, khớp JS.

## Bottom-up (13 bước) – Tân Phong

| Bước | Nội dung | Kết quả phần mềm | Hồ sơ | Ghi chú |
|---|---|---|---|---|
| 4 | Cừ larsen | σ 137,41; σtđ 137,81 MPa; hệ số 0,687 | 0,654 | Hồ sơ so với fy = 210, không chia γM = 1,05 → thiếu an toàn 5 % |
| 5 | Cọc vây D350 (M–N) | Mu 108,86 kN·m → 0,904; chiều ngược 58,95 → 0,566 | chỉ vẽ biểu đồ | D400 MC 4-4: Mu 136,36 → 0,859 |
| 7 | Shoring H350 SR1-A | 0,580 (cục bộ); φx 0,853 khớp | đạt | |
| 7 | Wale H350 | ổn định ngoài mặt phẳng 0,671 | không kiểm tra | Bền 0,815 không bắt buộc (me ≤ 20, TCVN 5575). φy hồ sơ 0,632 (η = 1,645), module φe,y 0,768 |
| 8 | Bu lông shoring – wale d22 | n cần 6,58 / 3,17 / 0 (bố trí 8 / 6 / 4) | khớp | |
| 8 | Ụ bê tông capping beam | **D20: n cần 8,19 > 7 → KHÔNG ĐẠT** | 6,3 | Hồ sơ thay d = 0,022 m vào công thức trong khi bố trí D20 → cần 9D20 hoặc dùng D22 |
| 12 | Capping beam CB01 (bài dầm tích hợp) | thép, nứt | | Hồ sơ tính nứt theo TCVN 5574:2012 nên số khác |

## Semi top-down – bổ sung từ THUYẾT_MINH_BPTC.docx (23 bước)

| Bước | Nội dung | Kết quả phần mềm | Hồ sơ | Ghi chú |
|---|---|---|---|---|
| 15 | Shoring H400 nguy hiểm nhất (3.2.2), L = 9,5 m, μ = 1 | 0,878 | đạt | |
| 15 | Chống xiên H200 (4.3), N = 237,45 | ổn định xiên 0,742; λx/λy 40,6 / 68,9 khớp | đạt | Bền đàn hồi 1,087 nhưng me = 2,78 ≤ 20 → không bắt buộc. Hồ sơ chỉ kiểm tra từng phương (σy = 169,4 < 190), không kiểm tra nén lệch tâm xiên; η phương Y hồ sơ 1,457 |
| 15 | Shoring gia cường sàn H1 / H2 (6.6, 7.6) | 0,812 / 0,606 | đạt | |
| 16 | Bu lông M22 8.8 KV1–KV6, sàn T1 / H1 / H2 | 9,1 / 13,5 / 14,9 / 9,0 / 4,0 / 6,7 / 8,3 / 4,4 / 1,0 / 10,6 / 9,2 | khớp | [N]min = 109,48 kN, γc = 1 |
| 16 | Chọc thủng vách W800 / sàn 200 tại chống xiên | Fb 2 122,37 / 499,8 kN | khớp | |
| 20 | Đầu cọc cắm kingpost (EN 1994) | F 4 585,5 ≥ 3 466 kN (0,756) | khớp | βc công thức 4,54 (hồ sơ 4,36), cả hai chặn 2,5 |
| 22 | Nền dưới coppha (TCVN 9362) | R dầm 118,51; sàn 112,54 kPa | khớp | **Hồ sơ lấy h từ mặt đất tự nhiên** dù đất đã đào; h từ đáy đào: R ≈ 33,85 kPa, p/R = 0,87, p0 > 0 → phải tính lún |

Chưa đưa vào: bu lông chống xiên vào vách (M20 6.6 – thông số bu lông khác, nhập ở dự án riêng), ụ bê tông chống xiên d22 CB500-V (công thức ở dạng ảnh trong hồ sơ), sàn thao tác (mục 15) và mũ nấm (mục 14 – dùng bài chọc thủng sẵn có).

Lỗi lõi kingpost phát hiện: khi M trục yếu = 0 và M trục khoẻ ≠ 0, tra φe,y với m = 0 cho NaN → CC1 Hầm đã xử lý ở lớp bọc; module Kingpost chưa sửa.
