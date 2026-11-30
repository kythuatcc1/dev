# Phân tích file Excel kingpost CC1 và rà soát theo TCVN 5575:2024 / TCVN 10304:2025

File gốc: file Excel kingpost CC1 bản cập nhật TCVN 5575:2024 / 10304:2025 (19/10/2026, người dùng gửi qua chat)
– không đưa vào Git (kho công khai, file có thông tin dự án). Số liệu dùng cho test trích bằng
`tools/trich-du-lieu-excel.py` vào `tests/excel-tham-chieu.json`.

## 1. Cấu trúc file
| Sheet | Nội dung |
|---|---|
| Kiem tra | Vật liệu (F11:N15), bảng tiết diện B21:S41, bảng kiểm tra theo giai đoạn (từ ô START, mỗi giai đoạn một khối, 72 dòng = 24 cây × 3 mặt cắt) |
| Thong so tinh toan | A cao độ sàn, B tiết diện + bp, C địa chất + li, D αε / lε, E μ, F chiều dài từng đoạn, G tổng hợp theo Story, I/J lệch tâm, K nhóm kingpost hố pit |
| TH giai doan | Tổng hợp theo cây / giai đoạn, biểu đồ hiệu suất |
| Noi luc / Tiet dien | Bảng ETABS dán vào: Element Forces – Columns; Frame Assignments – Sections |
| SL Dia chat | Địa chất (chép từ file móng cẩu tháp), hệ số k Bảng A.1 |
| Hệ số phi | Bảng φe (D.3) |
| VBA | `Module1` (phix, phiy, hsc, hseta_x/y, Noi_suy), `Module_CapNhat` (dựng lại khối D/F/G và bảng kiểm tra) |

## 2. Kiểm chứng
- Viết lại toàn bộ công thức (JS, `js/calc/*`), test ghim: **288/288 dòng khớp Excel đến 1e-9**, kể cả mọi đại lượng
  trung gian (λ, m, φ, φb, c, cmax, η, φe, φexy, 6 tỷ số ổn định), khối D/F/G, sheet tổng hợp và 5 trường hợp lệch tâm khối J.
- Nguồn tiêu chuẩn đã tra (TCVN 5575:2024 biên soạn trên SP 16.13330.2017; TCVN 10304:2025 trên SP 24.13330.2021):
  SP 16.13330.2017 (bản có Sửa đổi 1–3) và SP 24.13330.2011 (bản có sửa đổi đến 2019), file RTF trên polus-user-doc.readthedocs.io.
  Chưa có bản gốc TCVN 5575:2024 / 10304:2025 (thuvienphapluat chặn truy cập tự động) → các mục ghi "chưa kiểm chứng TCVN".

## 3. Lỗi xác nhận
| # | Lỗi | Ảnh hưởng (số liệu dự án mẫu) | Phần mềm |
|---|---|---|---|
| 1 | Tiết diện ETABS `H400` (Steel I/Wide Flange, 40/96 đoạn) tra trúng hàng "H400" là **2H-400x400x14x20** (A = 420,8 cm², Jx = 294 833 cm⁴). Ô B17 cũng dùng hàng này để tính αε. | Thay bằng H-400x400x13x21: số đoạn KHÔNG ĐẠT 4 → 10, max bền 1,16 (C10, B2) | Đọc kích thước thật từ ETABS; tiết diện ghép khai báo tay |
| 2 | xmax, ymax gán cứng theo tên ("2H400", "2H350"): `2H400N` lấy xmax = B/2 (đúng là B), hàng 2H tên "H400" lấy ymax = H/2 (đúng là H) | Ứng suất do mô men giảm một nửa | xmax = 10·Jy/Wy, ymax = 10·Jx/Wx |
| 3 | Khối A lệch với khối D/F/G: B4 đã xoá nhưng vẫn tính 4 giai đoạn (B4 = −19,0); đáy đào −7,3/−12,3/−16,8 (đào 2,0 m) trong khi cột E nhập 0,6 m | Bấm cập nhật sẽ ra kết quả khác bản in | Cao độ sàn lấy từ Story ETABS, đào sâu nhập trong app, tính lại mỗi lần |
| 4 | β = φc/φy (bản cập nhật bỏ căn) | 61/288 dòng, tăng tới ~2 % | Bảng 21 SP 16: β = √(φc/φy) khi λ̄y > 3,14 |
| 5 | Độ mảnh giới hạn: α = N/(φ·A·f·γc) dùng φ nén đúng tâm | [λ] lớn hơn thực | Ghi chú Bảng 32 SP 16: thay φ bằng φe |
| 6 | Không kiểm tra cắt (ô fv F15 tính nhưng không dùng; V2, V3 không lấy) | – | Thêm τ = V·S/(I·t) ≤ fv·γc |
| 7 | Vùng VLOOKUP không đồng nhất ($B$21:$R$38 / R39 / R41) | Tiết diện hàng 39–41 ra rỗng ở sheet tổng hợp | – |
| 8 | Ghi chú nói mô men lệch tâm dùng chiều dài hình học, công thức dùng L + lε | Chỉ sai ghi chú | Ghi đúng L0 = L + lε trong thuyết minh |

## 4. Đã kiểm tra là đúng (đừng "sửa")
- c ≥ 0,3: SP 16 mục 9.2.5 (Sửa đổi số 3, 2021) "Значение c следует принимать не менее 0,3".
- φb tính như dầm có từ 2 điểm cố kết cánh nén (ψ = 2,25 + 0,07α): SP 16 mục 9.2.5.
- αε không nhân γc = 3: SP 24 bản sửa đổi lấy γcz = 1 cho cọc đứng riêng (γc = 3 chỉ có ở SNiP / TCVN 10304:2014);
  module móng cẩu tháp cũng tính αε = (k·bp/EI)^(1/5). Phần mềm để γc là tham số, mặc định 1.
- Bảng k (sét IL 0 / 0,5 / 0,75 / 1 → 6000 / 4000 / 2350 / 1350) khớp Bảng В.1 SP 24.
- bp = 1,5d + 0,5 (d < 0,8 m) | d + 1: khớp SP 24 В.5.
- φ (CT 7, 8, Bảng 7 loại a/b/c), η (Bảng D.2 loại 5), cmax: khớp SP 16.

## 5. Còn cần tài liệu gốc TCVN 5575:2024
- Bảng 22 (β) – xác nhận còn dấu căn như SP 16.
- Mô đun E: SP 16 = 2,06·10⁵ MPa, Excel dùng 2,1·10⁵.
- Bảng cường độ thép theo mác và chiều dày (SS400, Q345B, SM490…) cho chức năng chọn mác thép.
- Bảng γM và điều khoản γM = 1,00 cho kết cấu tạm.

## 6. Quyết định đã chốt với người dùng (30/11/2026)
| Nội dung | Chốt |
|---|---|
| Nền tảng | Module số 2 của phần mềm CC1 (Electron + cầu nối ETABS C# .NET 8, Word, Supabase), không làm app Python riêng |
| Nhánh | Tách `nen-tang/` trên nhánh Kingpost (gộp MongCauThap vào), module 1 giữ Word giống từng byte |
| ETABS | v23; một mô hình cuối dùng cho mọi giai đoạn (Story T1 → GĐ1, B1 → GĐ2…) |
| Chọn cây | Cả hai cách: Group trong ETABS và các cột đang chọn |
| Tổ hợp | Mọi tổ hợp được chọn; mỗi mặt cắt kiểm tra P, M2, M3 cùng tổ hợp, lấy bất lợi nhất |
| Phương pháp | Sửa theo rà soát (chế độ `tcvn`), giữ chế độ `excel` để đối chiếu |
| Tiết diện | Đọc kích thước từ ETABS + bảng khai tay cho tiết diện ghép |
| Giai đoạn cuối | Tuỳ chọn, mặc định lε = 0 (chân kingpost ngàm vào cọc nhồi) |
| Mác thép | Cho chọn nhiều mác (SS400, Q345…), fy theo chiều dày – chờ bảng TCVN 5575:2024 |
| Đáy đào | Cốt sàn từ Story ETABS + nhập chiều cao dầm, đào sâu từng giai đoạn, chiều dày đài + lót |
| Địa chất | Dùng chung form địa chất của Móng cẩu tháp (đưa vào nen-tang) |
| Lệch tâm thi công | Mặc định bao 2 trường hợp M2 / M3 |
| γM, γc | 1,05 và 0,95 như Excel (sửa được) |
| Thuyết minh | Word theo khuôn thuyết minh của Móng cẩu tháp |
