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

## 5. Đối chiếu bản gốc TCVN 5575:2024 (PDF người dùng gửi 30/11/2026)
| Điều | Nội dung TCVN | Excel | Phần mềm (chế độ `tcvn`) |
|---|---|---|---|
| 7.1.2.1, Bảng D.1 | φ = 1 khi λ̄ < 0,6 (loại a, b); loại c luôn theo CT (7); φ ≤ 7,6/λ̄² từ λ̄ = 3,8 / 4,4 / 5,8 | ngưỡng 0,4; giới hạn khi λ̄ > 3,8 | theo TCVN – test ghim toàn bộ Bảng D.1 (3 chữ số) |
| Bảng 7 + CHÚ THÍCH 2 | chữ I/H: mất ổn định trong mặt phẳng bản bụng (quanh x–x) – **loại b**; trong mặt phẳng bản cánh (quanh y–y) – **loại c** | loại b cả hai trục | φx loại b, φy loại c (sửa được theo tiết diện) |
| 9.2.5, Bảng 22 | β = √(φc/φy) khi λ̄y > 3,14, φc = φy tại λ̄y = 3,14; c ≥ 0,3 | β không căn | β có căn; φc theo loại c |
| Bảng D.3 | ghi chú: φe lấy không lớn hơn φ | không áp dụng | φex ≤ φx, φey ≤ φy |
| Phụ lục F | φb: I cán α = 1,54·It/Iy·(Lef/h)² (F.4); I hàn α = 8·(Lef·tf/(hm·bf))²·(1 + 0,5hm·tw³/(bf·tf³)) (F.5); ψ dầm ≥ 2 điểm liên kết | công thức I hàn | I cán cho tiết diện H đơn (catalogue), I hàn cho tiết diện ghép |
| D.6.1 | It = (k/3)·Σbt³, k = 1,29 (I hai trục đối xứng); cmax (D.1), (D.2) | 0,433 (= 1,3/3) | 1,29/3 |
| Bảng 33 | [λ] = 180 − 60α, α ≥ 0,5, "trường hợp thích hợp thay φ bằng φe" | dùng φ | dùng tỷ số ổn định lớn nhất (φe) |
| Bảng B.1 | E = 2,06·10⁵ MPa | 2,1·10⁵ | 2,06·10⁵ (mặc định) |
| Bảng 2, 3 | fyd = fy/γm, fv = 0,58fy/γm; γm = 1,05 (thép theo tiêu chuẩn này), **1,10 (thép theo tiêu chuẩn nước ngoài)**, 1,00 (công trình C1 tạm: tường cừ hố đào, trụ tạm) | γm = 1,05 | chọn: tự động theo nguồn mác thép / 1,00 công trình tạm / nhập tay |
| Phụ lục B, M | fy theo mác và chiều dày (vd Q345B: 345 / 325 (16–35 mm) / 295; SS400: 245 / 235) | fy = 345 mọi chiều dày | tra theo max(tf, tw) – `js/data/thep.js` (24 mác) |
| Bảng 31 | μ = 0,7 (một đầu ngàm – một đầu khớp) | 0,7 | 0,7 |
| Bảng D.2 | η loại 5, loại 8 | khớp | giữ |
| Bảng D.3 | φe | khớp (Excel có thêm hàng λ̄ > 9 từ SNiP) | giữ |

### Ảnh hưởng trên số liệu dự án mẫu (lệch tâm theo M2; H350 = 350x350x12x20 như Excel; H400 giả định H-400x400x13x21)
| Trường hợp | max KT bền | max KT ổn định | Đoạn KHÔNG ĐẠT |
|---|---|---|---|
| 0. File Excel như hiện tại (H400 = 2H) | 1,146 (B2 C19) | 1,016 (B2 C19) | 4/96 |
| 1. + H400 là H đơn | 1,161 (B2 C10) | 1,016 | 10/96 |
| 2. + công thức TCVN (loại c, β căn, φe ≤ φ, φb I cán, αε theo tiết diện) | 1,129 | 0,927 | 8/96 |
| 3. + E = 206 000 | 1,128 | 0,931 | 8/96 |
| 4. + Q345B fy theo chiều dày (325), γm = 1,05 | 1,197 | 0,968 | 12/96 |
| 5. như 4, γm = 1,10 (thép nước ngoài) | 1,254 | 0,999 | 16/96 |
| 6. như 4, γm = 1,00 (công trình tạm) | 1,140 | 0,938 | 8/96 |

Ảnh hưởng lớn nhất: gán đúng tiết diện H400 và fy / γm. Loại c làm φy giảm (vd 0,697 → 0,611) nhưng dòng bất lợi nhất do φexy
(nén lệch tâm xiên) khống chế nên giá trị lớn nhất không đổi.

## 5b. Mô hình ETABS mẫu (.EDB)
File ETABS 23.2.0 (đầu file có ảnh thu nhỏ PNG); phần thân là định dạng nhị phân riêng của CSI – không đọc được nếu không có ETABS.
Mọi số liệu phải lấy qua ETABS API (cầu nối C#) trên máy Windows có ETABS. Không đưa file .EDB vào Git (kho công khai).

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
| γM, γc | **γM = 1,00** (Bảng 3 điểm 4 – trụ tạm, chốt lại 30/11/2026), γc = 0,95 |
| Mác thép mặc định | Q345B (theo vật liệu "Q345" của mô hình ETABS; tự gợi ý mác từ tên vật liệu) |
| Tiết diện Section Designer (vd H350X350GC) | Dùng đặc trưng ETABS + kích thước chữ H gốc (H350x350x16x30) cho φb, cmax, η |
| Cao độ | Chiều cao dầm sàn 0,6 m; đào sâu 0,6 m dưới mỗi cốt sàn; cốt Base của ETABS (−12 m) là **đáy sàn cuối**, giai đoạn cuối đào tới đáy sàn − (đài + lót); chiều dày đài cho nhiều trường hợp (mặc định 0,8 / 1,8 / 3,1 m) |
| Địa chất | Form địa chất móng cẩu tháp (hố khoan HK7), quy về hệ cao độ mô hình bằng cao độ mặt đất −0,48 (như Excel kingpost – chờ xác nhận cho mô hình mới) |
| Thuyết minh | Word theo khuôn thuyết minh của Móng cẩu tháp |
