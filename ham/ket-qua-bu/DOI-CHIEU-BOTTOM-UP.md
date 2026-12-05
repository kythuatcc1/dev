# Đối chiếu bài kiểm tra Bottom-up với hồ sơ tham khảo

Hồ sơ đối chiếu: (1) TTTM Ven sông Tân Phong – thuyết minh BPTC (PDF); (2) THUYẾT_MINH_BPTC bottom-up (docx). Số liệu mẫu mặc định trong phần mềm lấy từ hai hồ sơ này; test ghim tại `ham/tests/bottom-up.test.js`, Excel công thức sống đã tính lại bằng LibreOffice (0 ô lỗi, khớp JS).

| Bước | Nội dung | Kết quả phần mềm | Hồ sơ | Ghi chú |
|---|---|---|---|---|
| 4 | Cừ larsen (σ, τ, σtđ) | σ 137,41; σtđ 137,81 MPa; hệ số 0,687 | 0,654 | Hồ sơ so với fy = 210, không chia γM = 1,05 → thiếu an toàn 5 % |
| 5 | Cọc vây D350 tương tác M–N | Mu 108,86 kN·m → 0,904; chiều ngược 58,95 → 0,566 | chỉ vẽ biểu đồ | D400 MC 4-4: Mu 136,36 → 0,859 |
| 7 | Shoring H350 | bền 0,412; ổn định 0,396; φx 0,853 | đạt | |
| 7 | Wale H350 | bền 0,815; ổn định ngoài mặt phẳng 0,671 | chỉ kiểm tra một phần | Hồ sơ bỏ qua kiểm tra bền (ghi "me < 20") và ổn định ngoài mặt phẳng; φy hồ sơ 0,632 (η = 1,645) – module 0,768 |
| 8 | Bu lông shoring – wale d22 | n cần 6,58 / 3,17 / 0 (chọn 8 / 6 / 4) | khớp | [N]cb 93,85; [N]vb 109,48 kN |
| 8 | Ụ bê tông – thép chống trượt | **d20: n cần 8,19 > 7 → KHÔNG ĐẠT** | 6,3 → đạt | Hồ sơ dùng d = 0,022 m (d22 cho 6,77) trong khi bố trí D20 → cần 9D20 hoặc đổi D22 |
| 8 | Chọc thủng đầu chống xiên vào vách W800 | Fb 2122,4 kN ≫ 167,9 | khớp | |
| 11 | Đầu cọc cắm kingpost (EN 1994) | F 4585,5 ≥ 3466 kN (0,756) | khớp | βc công thức = 4,54 (hồ sơ 4,36), cả hai giới hạn 2,5 |
| 13–14 | Dầm / sàn: thép – cắt – nứt – võng | dùng bài tích hợp chung với semi top-down | | Capping beam hồ sơ tính nứt theo TCVN 5574:2012 nên số khác |
| 15 | Nền dưới coppha (TCVN 9362) | R dầm 118,51; sàn 112,54 kPa (như hồ sơ) | khớp | **Hồ sơ lấy h từ mặt đất tự nhiên** dù đất phía trên đã đào; lấy h từ đáy đào: R ≈ 33,85 kPa, p/R = 0,87 và p0 > 0 → phải tính lún (phần mềm tính khi nhập lớp đất) |

Bước 2 (PLAXIS), 3 (tường vây), 9 (kingpost) dùng module / bảng riêng; bước 6, 10, 12 dùng chung bài với semi top-down.
