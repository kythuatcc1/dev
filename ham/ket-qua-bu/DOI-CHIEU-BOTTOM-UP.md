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
| 16 | Bu lông chống xiên vào vách M20 6.6 (4.4) | [N]min 65,03 kN, n cần 2,7 ≤ 8 | khớp | thông số bu lông riêng từng dòng |
| 16 | Ụ bê tông chống xiên vào sàn, 6 nhánh d22 CB500-V (4.5) | Q1 = As·Rsw = 114,04 kN; 684,24 > 167,9 kN | khớp | hồ sơ dùng Rsw = 300 MPa (cột Rsw tuỳ chọn) |
| 16 | Chọc thủng vách W800 / sàn 200 tại chống xiên | Fb 2 122,37 / 499,8 kN | khớp | |
| 16 | Kingpost lên mũ nấm 600 (14.1) | Fb 976,32 + Fsw 517,23 = 1 493,55 ≥ 1 192,5 | khớp | um nhập 1 600 mm theo hồ sơ (chu vi tính 3 260) |
| 16 | **Mũ nấm lên sàn thường 200 (14.2)** | **Fsw 931,02 > Fb 472,23 → lấy Fsw = Fb; Fu = 944,46 < 1 192,5 → KHÔNG ĐẠT** | 1 403,25 đạt | TCVN 5574:2018 8.1.6.3: Fsw lấy không lớn hơn Fb. Cần tăng chiều dày sàn tại mũ nấm / mở rộng mũ nấm |
| 17 | Sàn thao tác: thép tấm 16, sườn phụ H350, sườn chính H400 (15.1) | M 3,65 / 160,02 / 421,97 kN·m; võng 4,46 / 7,32 / 11,64 mm; max 0,929 (võng thép tấm) | khớp | hồ sơ lấy f = 210 cho CCT34 (phần hệ chống dùng 200) |
| 15 | Cột chống sàn thao tác H350 Q345 (15.2) | λ 26,2 / 44,7 khớp; hệ số 0,741 (cục bộ bụng) | đạt | hồ sơ cộng lệch tâm thi công 0,5 %L – phần mềm chưa cộng |
| 20 | Đầu cọc cắm kingpost (EN 1994) | F 4 585,5 ≥ 3 466 kN (0,756) | khớp | βc công thức 4,54 (hồ sơ 4,36), cả hai chặn 2,5 |
| 22 | Nền dưới coppha (TCVN 9362) | R dầm 118,51; sàn 112,54 kPa | khớp | **Hồ sơ lấy h từ mặt đất tự nhiên** dù đất đã đào; h từ đáy đào: R ≈ 33,85 kPa, p/R = 0,87, p0 > 0 → phải tính lún |

## Bổ sung khác
- Tây Hồ: bài chuyển vị tường có thêm lún mặt đất xung quanh Sv ≤ [Sv] = 100 mm (δy 3,77 – 6,02 cm trong hồ sơ); Rankin phân cấp theo Sv khi có.
- BCTT MD3-1: nạp đủ Bảng 2-14 (77 kingpost) và Bảng 2-18 (509 tổ hợp nối kingpost, bỏ dòng trùng từ 801) – bản cánh max 78 %, bản bụng 43 % khớp; nút "Nạp đủ bảng BCTT MD3-1" trong bước liên kết theo BCTT.
- Lõi Kingpost: sửa NaN khi M trục yếu = 0 và M trục khoẻ ≠ 0 (bỏ tỷ số φe,y / φe,xy không áp dụng); 288 dòng đối chiếu Excel không đổi.
