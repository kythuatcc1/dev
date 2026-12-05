# Đối chiếu các bài kiểm tra của Thuyết minh (TM) và Báo cáo thẩm tra (BCTT) MD3-1 với phần mềm CC1 Hầm

Ngày 05/12/2026. Ký hiệu: ✅ có trong phần mềm và đã ghim số liệu · 🟡 có nhưng dữ liệu / cách làm khác · ➕ mới bổ sung đợt này.

| # | Nội dung kiểm tra | TM | BCTT | Bước phần mềm | Trạng thái | Ghi chú đối chiếu |
|---|---|---|---|---|---|---|
| 1 | Độ cứng sàn EA đưa vào PLAXIS | 2.x | 2.3.2 | 2 – `ea-san` | ✅ | γEA T1 = 1 006 563 kN/m |
| 2 | Chuyển vị tường ≤ H/200 | 3.4 (58,75) | 2.7.2 (54,4) | 3 – `plaxis-tuong` | ✅ | Hai hồ sơ khác nhau: 58,75 và 54,4 mm |
| 3 | Chuyển vị theo giai đoạn, %H, Rankin, ngưỡng quan trắc | Bảng 3.1 | Bảng 2-6, 2-7 | 5 – `chuyen-vi-tuong` | ➕ | 54,4 / 58,73 mm thuộc Smax 50–75 mm → Rankin cấp 3 (trung bình), BCTT ghi "nhẹ"; ngưỡng dừng GĐ cuối 83 mm > [δ] 70 mm; Ux T1 25,18 > ngưỡng cảnh báo 25 |
| 4 | Ổn định tổng thể ΣMsf ≥ 1,4 | 3.4 (2,270) | 2.7.3 (1,817) | 3 – `plaxis-tuong` | ✅ | Hai hồ sơ khác nhau |
| 5 | Bùng nền Fup | – | 2.7.4 (1,135) | 6 – `on-dinh-day` | ➕ (bật trong lần chạy) | Fup = 1,135 khớp; **< 1,2** (hệ số mặc định của bảng SAND BOILING CC1) → KHÔNG ĐẠT; BCTT kết luận đạt mà không nêu hệ số yêu cầu |
| 6 | Cát sôi / gradient / Terzaghi | – | – | 6 – `on-dinh-day` | ✅ | Theo bảng SAND BOILING |
| 7 | Tường vây: uốn, cắt, nứt | 3.5 | 2.7.1 (×1,2, acrc 0,294) | 4 – module Tường vây | 🟡 | Module dùng số liệu Excel CC1; BCTT dùng nội lực PLAXIS ×1,2, kết quả khác |
| 8 | Kingpost GĐ1–3: bền, ổn định, độ mảnh, L0 = L + 2/αε | 4 | 2.8.1–2.8.7 | 13 – module Kingpost | 🟡 | Module ghim 288 dòng Excel (4 GĐ); C19 H350 vượt 1 (từ chính Excel) |
| 9 | Đinh chống cắt kingpost – cọc: Fp ≤ n·PRd | – | Bảng 2-14 | 15 – `lien-ket-bctt` (A) | ➕ | PRd = 76,2; 80 × 76,2 = 6 097 kN khớp |
| 10 | Liên kết kingpost – sàn T1 / B1, B2 | – | Bảng 2-15, 2-16 | 15 – `lien-ket-bctt` (B) | ➕ | [T] = 2 955 + 882 = 3 837; n·PRd(2) = 4 281 (T1); 1 773 + 441, 2 378 (B1/B2) khớp |
| 11 | Liên kết kingpost – sàn T1 (bảng Excel CC1) | – | – | 14 – `lien-ket-kingpost` | ✅ | Cách tính Excel CC1 (kéo), khác BCTT (cắt) – giữ cả hai |
| 12 | Nối kingpost N1, N2 theo M2, M3, V2, V3 | – | Bảng 2-18 | 15 – `lien-ket-bctt` (C) | ➕ | C6: N1 = 27,5 (17 %), N2 = 8,7 (8 %) khớp |
| 13 | Chọc thủng sàn mũ có mô men | 11 | 2.8.8.4 (0,90) | 10 – `xuyen-thung` | ✅ | u = 3 900, Fb,u = 2 915, Mb,u = 947, 0,903 |
| 14 | Chọc thủng theo lực dọc (PMH) | – | – | 11 – `pmh-san` | ✅ | 738,72 kN |
| 15 | Cọc khoan nhồi đỡ kingpost bổ sung | 12 | 2.8.10 | 16 – `coc-kingpost` | ➕ | Ru,f = 7 040, Qvl = 7 478, Rs·As = 2 185 khớp; xem lỗi bên dưới |
| 16 | Uốn dầm có thép gia cường (As cần, μ) | 5–7 | 2.9.4 | 9 – `gia-cuong-dam` | ➕ | 5,1 / 11,7 cm² / 0,44 %; 37,3 / 42,7 / 1,36 % khớp |
| 17 | Uốn dải sàn, sàn mũ nấm (Mu/M) | 8–10 | 2.9.3 (ETABS) | 9 – `gia-cuong-dam` | ➕ 🟡 | TM giảm cả Rs × 0,8 và bỏ điều kiện x ≥ 2a': 78,5 kN·m; phần mềm (thận trọng) 71,6 kN·m – vẫn đạt |
| 18 | Độ võng sàn ≤ L/250 | 8 (18,3 < 42) | 2.9.2 (20,3 < 44…) | 9 – `gia-cuong-dam` | ➕ | Nhập f từ ETABS |
| 19 | Nứt dải sàn (acrc dài / ngắn hạn) | 8–10 | – | 12 – `ttgh2-dam` | 🟡 | Có công thức (TCVN 5574 8.2.2) nhưng bài làm cho một dầm 7 tiết diện; dải sàn nhập như dầm b = 1 000 |
| 20 | TTGH1 dầm uốn + cắt | 5–7 | 2.9.4 | 8 – `ttgh1-dam` | 🟡 | Dữ liệu mẫu 220×600 B20 (không phải MD3-1) |

## Sai sót phát hiện trong hồ sơ (cần báo đơn vị lập / thẩm tra)
1. **BCTT 2.8.10 – cọc**: ghi "Ru,b = 850 → chọn 85" rồi Rc,u = 7 125 kN. Đúng phải là 7 890 kN (cách của BCTT) và lớp 5 là **cát** nên phải tính như đất rời: Ru,f = 6 803, Ru,b = 3 400, Rc,u = 10 203 kN, Rc,d = 6 802 kN. Kết luận không đổi (đạt, hệ số 0,56). BCTT cũng chia cả Qvl cho γk (thận trọng thừa); Nd = 3 181 kN trong khi bảng phản lực ghi Pmax = 2 804 kN.
2. **TM mục 12 – cọc**: tính ma sát từ cao độ 0,0 (cả 13 m đất sẽ bị đào) và lấy Rc,k = 10 216 dù ghi "lấy min(8 478; 10 216)"; Nc,d = 5 676 = 10 216/(1,2 × 1,5) không dùng γ0 = 1,15 đã nêu.
3. **Bùng nền**: Fup = 1,135; cần chốt hệ số yêu cầu (1,1 hay 1,2) – với 1,2 thì không đạt, cần giếng giảm áp / quan trắc áp lực nước lớp 5 (BCTT cũng kiến nghị giếng quan trắc).
4. **Rankin**: 54,4 mm (BCTT) / 58,75 mm (TM) theo bảng Rankin là cấp 3 "trung bình", không phải "nhẹ"; nhãn "0,2 %H – 0,5 %H" không có trong bảng Rankin.
5. **Ngưỡng quan trắc TM Bảng 3.1**: ngưỡng dừng giai đoạn cuối 83 mm lớn hơn [δ] = 70 mm; ngưỡng cảnh báo T1 (25 mm) và B1 (31 mm) thấp hơn chính Ux tính toán (25,18; 31,71).
6. **TM và BCTT khác số**: Ux 58,75 / 54,4 mm; ΣMsf 2,270 / 1,817.

## Còn thiếu dữ liệu để kiểm tra đầy đủ
- Bảng nội lực đầy đủ của tất cả dầm / dải sàn (BCTT 2.9.4 có ~100 dòng, TM 5–10 nhiều dải): phần mềm đã có bảng nhập, mới nhập 4 dòng mẫu.
- Nội lực tất cả trạm nối kingpost (BCTT Bảng 2-18 hàng trăm dòng): mới nhập 3 dòng.
- Kingpost GĐ1–3 theo đúng nội lực BCTT (Bảng 2-11 … 2-13).
