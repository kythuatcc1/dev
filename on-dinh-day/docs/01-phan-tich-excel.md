# Ổn định đáy hố đào – phân tích file Excel SAND_BOILING (CC1)

File gốc **không** nằm trong Git (kho công khai, có tên dự án). Bộ tính hố đào của dự án gồm nhiều sheet ẩn; module này lấy 5 sheet đáy hố đào:

| Sheet | Nội dung | Hàm trong `js/calc/thuy-luc.js` |
|---|---|---|
| SAND BOILING 1-1, 2-2, (2-3), KT on dinh ho dao (L=18) | Dòng thấm i = Δh/L; cát sôi theo EC7, gradient tới hạn, Terzaghi | `dongTham`, `catSoiEC7`, `gradientToiHan`, `terzaghi` |
| UPHEAVAL | Bùng nền do nước có áp: F = Σγᵢhᵢ / (γw·hw) | `bungNen` |
| Kt day troi ho dao | Lưới thấm: q, uD tại chân tường, F = γ'D/uD, Ks, Cu | `xoiNgam`, `heSoDongDeu` |

Số liệu đối chiếu: `tests/excel-tham-chieu.json` (giá trị tính sẵn trong ô). Sheet còn lại của bộ (Check DW, Check HG, KingPost, Sàn thao tác, Input Plaxis…) thuộc các gói tường vây / chống ngang / top-down, làm ở module khác.

## Công thức (m, kN/m³, cao độ âm dưới mặt đất)
- Δh = z_MNN,ng − z_MNN,tr ; L = (z_AB − z_chân) + (z_MNN,tr − z_chân) ; i = Δh / L.
- **EC7 (HYD)**: S_dst = γG,dst·γw·i·d ≤ G'_stb = γG,stb·(γ'·d + γ·d'), d = z_MNN,tr − z_chân, d' = z_đáy − z_MNN,tr. FS = (γ'd + γd')/(γw·i·d) ≥ γG,dst/γG,stb = 1,35/0,9 = 1,5.
- Gradient tới hạn: i_cr = (Gs − 1)/(1 + e) ; FS = i_cr/i, yêu cầu 2,0.
- Terzaghi: FS = 2γ'·L_d / (γw·hw), L_d = z_đáy − z_chân, hw = Δh, yêu cầu 1,5.
- Bùng nền: h_i = bề dày lớp i từ đáy hố đến đáy lớp cách nước; hw = z_MNN,ng − z_đáy lớp cách nước; F ≥ 1,2 (ô G54 của sheet UPHEAVAL).
- Xói ngầm chân tường: q = k·Δh·Nf/Ne ; H_AB = z_MNN,ng − z_KT ; hD = H_AB − n·Δh/Ne − (z_chân − z_KT) ; uD = γw·(hD − D) ; W = γ'·D ; F = W/uD > 1,4 ; Ks = 2γ'D/(γw·Δh) > 1,4. D = z_MNN hạ − z_chân (Excel: MNN hạ = đáy hố − 0,5 m).

## Quyết định đã chốt với người dùng (03/12/2026)
1. **Ô D45 (sheet 1-1)**: γ phần đất giữa đáy hố và MNN hạ đang = γ' (sao chép nhầm). Người dùng cho sửa → mặc định dùng γ tự nhiên; `state.cheDo = 'excel'` tái hiện đúng file (test ghim 3,1047).
2. **Ghi "Eurocode 7"** (EN 1997-1, HYD) thay cho "Eurocode 2" trong file.
3. **FS bùng nền**: ô nhập (mặc định 1,2 như Excel), kết luận tự tính. Ảnh mẫu của người dùng ghi "đảm bảo" nhưng F = 1,135 < 1,2 → phần mềm báo KHÔNG ĐẠT (đạt nếu FS yêu cầu ≤ 1,13). Giá trị FS theo quy định dự án do người dùng quyết.

## Điểm cần lưu ý
- Điều kiện đạt dùng ≥ (Excel dùng > ở vài ô) – chỉ khác khi FS đúng bằng ngưỡng.
- Số đường dòng Nf, đường thế Ne, n là số lấy tay từ lưới thấm (Excel nhập tay) – phần mềm không dựng lưới thấm.
- γ' = 9,95 và hw = 10 trong sheet Kt day troi là số nhập cứng; phần mềm liên kết: γ' = γ − γw (hoặc nhập), hw = Δh.
- Hệ số đồng đều Cu (D60/D10) chỉ tính, **chưa có ngưỡng đánh giá** trong Excel và chưa tra TCVN – chưa đưa lên giao diện.
- Tiêu chuẩn TCVN cho các kiểm tra này **chưa kiểm chứng**: cần PDF người dùng gửi (xem kế hoạch kiểm tra).
