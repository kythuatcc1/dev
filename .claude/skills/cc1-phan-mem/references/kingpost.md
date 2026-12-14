# Module 2 – Kingpost (`kingpost/`)

Kiểm tra kingpost hố đào top-down theo TCVN 5575:2024 + TCVN 10304:2025 Phụ lục A, chuyển từ Excel kingpost CC1
(file gốc KHÔNG trong Git – kho công khai, có thông tin dự án). Namespace `KP` (`globalThis.KP`).
Chi tiết: `kingpost/docs/01-phan-tich-excel.md` (rà soát, nguồn tiêu chuẩn đã tra, quyết định đã chốt).

## Bản đồ mã
- `js/data/he-so-phi-e.js` bảng φe (D.3) trích từ Excel; `tests/excel-tham-chieu.json` (288 dòng ETABS + kết quả Excel).
- `js/calc/on-dinh.js` φ, c, η, φe (nội suy như VBA Noi_suy), φb, cmax · `tiet-dien.js` H / 2H / 2H-canh / tay ·
  `kiem-tra.js` một mặt cắt · `chieu-dai.js` giai đoạn, αε, lε, Ltt · `tinh-tat-ca.js` gộp + tổng hợp.
- Chế độ `excel` (tái hiện file, ghim test) / `tcvn` (mặc định, theo bản gốc TCVN 5575:2024: φy loại c, φ = 1 khi λ̄ < 0,6,
  β có căn, φe ≤ φ, φb I cán/I hàn, It k = 1,29, xmax/ymax từ W, α độ mảnh dùng φe, thêm cắt).
- `js/data/thep.js` + `js/calc/vat-lieu.js`: 24 mác (Phụ lục B, M), fy theo max(tf, tw), γm Bảng 3 (1,05 TCVN / 1,10 nước ngoài / 1,00 tạm).
- `js/calc/etabs-nhap.js`: nhận kết quả lệnh cầu nối `kingpost-doc` (`mong-cau-thap/desktop/etabs/MctEtabs/LenhKingpost.cs`).
- PDF TCVN 5575:2024 người dùng gửi (không trong Git): trang 21 Bảng 1, 25 Bảng 2–3, 29–30 mục 7.1.2.1 + Bảng 7, 65–67 mục 9.2.4–9.2.9 + Bảng 22,
  84–85 Bảng 33, 145–150 Phụ lục B, 155–160 Bảng D.1–D.3, 163–165 D.6 (cmax), 169–172 Phụ lục F, 234–246 Phụ lục M.

- Giao diện: `index.html` + `js/app.js` trên `CC1.taoUngDung` (7 trang: dự án, số liệu ETABS, tiết diện & vật liệu, cốt sàn & giai đoạn,
  địa chất, kết quả, chi tiết); trạng thái ↔ tính: `js/calc/tinh-ung-dung.js` (hàm thuần, có test). Không có Electron thì nhập file kết quả cầu nối.
- Thuyết minh: `js/bao-cao/thuyet-minh.js` trên `CC1.word` – chương I tổng quan, chương II (số liệu, chiều dài tính toán, phương pháp với số hiệu
  công thức TCVN 5575:2024 (105), (6), (108)–(116), (41), Bảng 33, kết quả từng giai đoạn, chi tiết cây bất lợi, kết luận). Chỉ in TÊN file ETABS.

## Quy ước đã chốt
- Một mô hình ETABS cuối cho mọi giai đoạn: đoạn hở giai đoạn s = Story của sàn s (T1 → GĐ1, B1 → GĐ2…).
- Kingpost chọn bằng Group ETABS **hoặc** cột đang chọn; mọi tổ hợp được chọn, mỗi mặt cắt dùng P, M2, M3 cùng tổ hợp.
- Lệch tâm thi công m = 1 %: mặc định bao 2 TH (M2 / M3), M += m·L0·|P|, L0 = L + lε của giai đoạn.
- Giai đoạn cuối: tuỳ chọn, mặc định lε = 0 (chân kingpost ngàm vào cọc nhồi). γM = 1,00 (trụ tạm); γc = 0,95; mác mặc định Q345B.
- Mặc định (`js/mac-dinh.js`): h dầm 0,6, đào sâu 0,6, Base ETABS = đáy sàn cuối, đài 0,8/1,8/3,1 + lót 0,1; địa chất dùng form
  móng cẩu tháp (`MCT.calc.tinhDiaChat`) quy về hệ mô hình bằng cotMatDat (−0,48); SD dùng đặc trưng ETABS + H gốc (`dung-trang-thai.js`).
- αε không nhân γc = 3 (SP 24 sửa đổi: γcz = 1) – giống module móng cẩu tháp.

## Kiểm thử
- `cd kingpost && node --test tests/*.test.js` (Excel 288 dòng, khối D/F/G, Bảng D.1, mác thép, nhập ETABS).
- `node kingpost/tools/thu-cau-noi-kingpost.js` (cần .NET SDK 8 – máy làm việc: `apt-get install -y dotnet-sdk-8.0`): ETABS giả lập
  (`gia-lap/GiaLapKingpost.cs`, `MCT_GIA_LAP_KINGPOST`) dựng từ số liệu Excel → cầu nối → nhập → tính, khớp 288/288 dòng.
- Giao diện: `node kingpost/tools/thu-giao-dien.js [ket-qua.json] [thư-mục-ảnh]` (Playwright, máy chủ tĩnh tại gốc kho); trang chạy được cả file://.
- Thuyết minh: xem bằng `soffice --convert-to pdf` + `pdftoppm` + `montage` trước khi gửi.
- Sửa cầu nối thì chạy lại cả `mong-cau-thap/desktop/etabs/thu-cau-noi.js` và `npm run build-cau-noi` (chỉ `MctEtabs.dll` thay đổi).

## Cạm bẫy
- Tên tiết diện Excel "H400" là 2H (hàng 27) trong khi ETABS `H400` là H đơn → luôn lấy kích thước thật từ ETABS.
- Ô nhập khối A của file mẫu lệch với khối D/F/G đã dựng (B4 bị xoá, đào 0,6 vs 2,0 m): test dùng bộ cao độ lúc macro chạy.
- Đừng "sửa" c ≥ 0,3, ψ dầm 2 điểm cố kết, αε không γc: đã tra SP 16 / SP 24 / TCVN 5575:2024, các chỗ này Excel đúng.
- Bảng 7 TCVN: chữ I/H quanh trục yếu là loại c (đọc theo CHÚ THÍCH 2 – trục ghi trên hình là trục mà mặt phẳng tính vuông góc).
- Mô hình thật có tiết diện Section Designer (vd `H350X350GC` – H gia cường) → phải khai bảng tay (kích thước H gốc + đặc trưng ETABS); góc trục cục bộ cột bất kỳ (0–175°).
- File .EDB là nhị phân riêng của CSI (chỉ ảnh thu nhỏ PNG đọc được) – mọi số liệu phải qua ETABS API.
- Hình 3D (2026-12-14): `js/hinh-3d-kp.js` (KP.canh3d) ở trang Kết quả – cây theo x, y của cầu nối (bản cũ không có x, y → lưới minh hoạ 6 m, có ghi chú), màu = tỷ số lớn nhất theo (label, story) qua mọi giai đoạn.
