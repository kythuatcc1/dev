# Module 1 – Móng cẩu tháp (`mong-cau-thap/`)

Chuyển từ Excel CC1 (`excel-goc/*.xlsm`) sang phần mềm: tính móng cọc đài cẩu tháp theo TCVN 10304 / 5574, xuất thuyết minh Word, tích hợp ETABS v22/v23. Tài liệu chi tiết: `docs/01-phan-tich-excel.md`, `02-etabs.md`, `03-giao-dien-cc1.md`, `04-dai-vat-3-coc.md`, `supabase/README.md`.

## Bản đồ mã
- `js/data/*` số liệu (catalogue cẩu, vật liệu, bảng tra, hệ số). `js/mac-dinh.js` trạng thái mặc định.
- `js/calc/` tính toán thuần: `phan-a…f` (tải, cọc, xuyên thủng, thép đài, bulong, kết luận), `sct-coc` (sức chịu tải), `tai-ngang`, `tuong-tac`, `lun`, `hinh-dai` (đài vát 3 cọc), `tinh-tat-ca` (gộp), `etabs-mo-hinh / tai-trong / ket-qua`, `dam-giang`.
- `js/app.js` giao diện; `js/bao-cao/thuyet-minh.js` Word (giải tích + ETABS); `js/bieu-do*.js` SVG; `js/hinh-chup.js` ảnh ETABS + kịch bản tự chụp.
- `desktop/` Electron: `main.js`, `preload*.js`, `giay-phep.js`, `etabs/MctEtabs` (C# .NET 8: kết nối, dựng / cập nhật mô hình, phân tích, tự chụp bằng UI Automation), `etabs/gia-lap` (ETABS giả để test).
- `tests/*.test.js` (≈120 test, `node --test`), `desktop/etabs/thu-cau-noi.js` (cầu nối + ETABS giả), `desktop/thu-giay-phep.js` (Electron + Supabase giả).

## Quy ước đã chốt với người dùng
- Hệ trục: gốc tại tâm cẩu, x phải, y lên; cọc theo toạ độ mục B. Đài chữ nhật X×Y; **3 cọc mặc định đài vát** (tự tính, sửa tay được); ≥4 cọc chữ nhật.
- Phương pháp tính: **giải tích (form Excel)** hoặc **ETABS**; kết luận theo phương pháp chọn.
- Mô hình ETABS: tấm đài đặt ở **đỉnh đài** (= đáy đài + H), cọc nối thẳng lên tấm cùng tiết diện, tải đặt tại tấm không cộng tay đòn; tầng `MAT_DAI`. Tải nén / kéo cọc lấy **max / min trên toàn thân cọc**.
- Tải ngang: chọn đài thấp (như Excel, [Δ]=1 cm) / đài cao (l0 từ đáy đài tới đáy hố đào, đầu cọc ngàm, **[Δ]=3,8 cm**, [ψ]=1°).
- Thuyết minh Word: giữ nguyên với đài chữ nhật; khách ngoài / dùng thử có dấu tên chân trang.
- Giao diện: bộ màu CC1 dịu (xanh #106B3C làm chữ tiêu đề / nút / ô nhập), **font gốc Segoe UI**.

## Cạm bẫy đã gặp
- Tính theo Excel có chỗ "sai khác" cố ý (σz chia 3, l0=0, η2…) – đã ghi `ghiChu`; đừng "sửa" khi chưa hỏi.
- ETABS API không có lệnh đổi khung nhìn / chụp ảnh → tự chụp bằng UI Automation; tên menu v23: `View → Set 3D View`, `Set Plan View`, `Display → Force/Stress Diagrams → …`; **không phóng to ModelForm** (tràn sang Model Explorer); vùng chụp = `ModelDrawArea` trong `DockPanel1`; hộp thoại Select Plan View cần phương án dự phòng (Filter, Z).
- Lưới tấm đài vát: nút lưới cắt theo đa giác, ô tam giác / ngũ giác, tránh nút treo; mặt cắt dùng bề rộng thật.
- Playwright / Electron test: kiểm trạng thái máy chủ giả **trước** khi mở app (đừng đổi trong lúc app đã chạy); đóng kết nối keep-alive khi giả lập mất mạng.
- `desktop/dong-goi.js` yêu cầu `supabase-config.json`, `giay-phep-khoa.json`, `supabase/KHOA-MA.txt`; `--khong-bao-mat` chỉ để thử nội bộ.
- Hình 3D (2026-12-14): `js/hinh-3d-mct.js` (MCT.canh3d) ở trang B – đài lăng trụ theo `hinhDai` (kể cả vát 3 cọc), cọc màu theo max(P_max/Q_a, P_min/Q_a'), chân cẩu H_t; app riêng nên gắn qua đối tượng đệm; thử `node mong-cau-thap/tools/thu-giao-dien-3d.js`.
