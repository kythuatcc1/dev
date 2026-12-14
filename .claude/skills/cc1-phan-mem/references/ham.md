# CC1 Hầm (`ham/`, namespace HAM) – phần mềm nhiều bài, theo biện pháp

Ý người dùng: MỘT phần mềm; chọn loại hầm (bottom-up / semi top-down / top-down) → hướng dẫn bước 1,2,3 + bài kiểm tra → xuất thuyết minh Word + Excel (1 workbook, mỗi bài 1 sheet, công thức sống). Dữ liệu chung nhập 1 lần ở bước đầu.
- Hợp đồng bài `HAM.bai[id]`: macDinh, tinh(st,chung), trang.nhap/ketQua(app,{P,st,kq,chung}), trangThai, tomTat, chuongWord, hinhPng, excel(wb,EJ,st,kq,opt). Thêm bài = file `ham/js/bai/<id>.js` + bước `bai:'<id>'` trong `bien-phap.js`.
- Module muốn cắm vào host phải tách UI dùng lại được, nhận tiền tố đường dẫn state (`P`) – mẫu: `on-dinh-day/js/giao-dien.js`, `xuat/excel.js`, `bao-cao/thuyet-minh.js` (chuong).
- Bước chưa gộp: `buocNgoai[id] = {xong, ketQua}` đưa vào Word/Excel. Hướng dẫn là bản nháp chờ người dùng duyệt.
- Cạm bẫy: `HAM.bai.*.trang` phải là getter (giao-dien.js cần trình duyệt, test Node không nạp); `HAM.macDinhUngDung` cần `HAM.bai` đã đăng ký; Excel kiểm bằng LibreOffice tính lại.
- Còn lại (14/12/2026): hướng dẫn bước là bản nháp chờ duyệt; top-down chưa đối chiếu hồ sơ thật; barrette chưa có bài; chưa thử .exe trên Windows + ETABS/PLAXIS thật.

## Cập nhật 2026-12-04 – bài semi top-down gộp thật
- Bài: `ham/js/bai/ea-san.js` (nhiều sàn: EA = N·L/Δ·γ; tải xe), `plaxis-tuong.js` (Ux ≤ H/mẫu, ΣMsf, anchor), `ttgh2-dam.js` (7 tiết diện: nứt + võng). Lõi `js/calc/{vat-lieu,san-chong,ttgh2,nhap-mo-hinh}.js`; cầu nối `js/cau-noi.js` (ETABS `san-doc`, PLAXIS `san`, mở .json); Word/Excel `js/xuat/bai-ttgh.js`.
- Chế độ tính mặc định "hiệu chỉnh" (người dùng chốt); ψs theo TCVN 5574:2018 8.2.2.3.4: thử ψs = 1, không đạt thì (176) ψs = 1 − 0,8·Mcrc/M.
- Chưa thử trên ETABS / PLAXIS thật (chỉ giả lập). Cần kiểm dấu M3, tên hàm API; DLL MctEtabs dựng sẵn chưa có `san-doc`.
- Thử: `node --test ham/tests/*.test.js` (17), `XUAT_THU=… node ham/tools/thu-cau-noi-san.js`, `thu-cau-noi-plaxis-san.js`, `thu-giao-dien-san.js`.

- 2026-12-05: semi top-down 17 bước – thêm `chuyen-vi-tuong` (Rankin, ngưỡng quan trắc), `gia-cuong-dam` (bảng uốn dầm/dải sàn: thép dạng chữ '3d18+2d16', 'd10a200'; võng L/250), `lien-ket-bctt` (đinh KP–cọc, KP–sàn [T]1+[T]2 và n·PRd(2), nối N1/N2), `coc-kingpost` (TCVN 10304:2025 vật liệu + SPT PL D). Lõi `calc/bo-sung.js`, xuất `xuat/bai-bo-sung.js`, test `tests/bo-sung.test.js` ghim số TM/BCTT. Bảng đối chiếu: `ket-qua-md31/DOI-CHIEU-TM-BCTT.md`.
- Bài thêm (semi top-down, 13 bước): `to-hop-tai`, `ttgh1-dam` (đọc `ttgh2-dam` qua `HAM.xuat._ttgh2Ref`, thứ tự nạp bài quan trọng), `xuyen-thung`, `pmh-san`, `lien-ket-kingpost`. Lõi `calc/ttgh1.js`, `calc/lien-ket.js` ghim số theo Excel CC1 (PMH Q18 = 738,72; [N]bl+[N]ss = 4098,87; F cọc = 4154,85). Excel: LibreOffice recalculation khớp JS. Bảng liên kết sàn lấy Nmin = min(cắt, kéo), bảng nối lấy min(cắt, ép mặt) – giữ nguyên từng bảng; α đinh theo Excel khác EC4 (chưa xác nhận).

## Bottom-up (2026-12-05)
- Bottom-up 13 bước (mẫu Tân Phong): du-lieu, plaxis, tuong-vay, cu-larsen, coc-vay, chuyen-vi, he-chong, lien-ket-chong, kingpost, on-dinh-day, coc-kingpost, kt-dam, tong-hop.
- Semi top-down 23 bước: thêm he-chong-semi, lien-ket-semi (bản sao `banSao` của he-chong-thep / lien-ket-chong, sheet 'Shoring semi', 'Lien ket semi'), dau-coc, nen-coppha (mẫu THUYẾT_MINH_BPTC.docx barrette W800).
- Lõi: `js/calc/bottom-up.js` (cuLarsen, cocTron tương tác M–N, cucBo, buLong, uBeTong, chocThung, dauCoc EN 1994, nen9362 + lún Boussinesq); bài `js/bai/bottom-up.js`; Excel/Word `js/xuat/bai-bottom-up.js`. Hệ chống thép dùng `KP.calc.kiemTra` ('tcvn').
- Dầm / sàn tích hợp thép–cắt–nứt–võng: `calc/kiem-tra-ck.js`, `bai/kiem-tra-ck.js`, `xuat/bai-kt-ck.js` (sheet 'KT dam', 'KT san'), dùng cho cả semi top-down và bottom-up.
- Đối chiếu hồ sơ: `ket-qua-bu/DOI-CHIEU-BOTTOM-UP.md` (cả phần semi từ docx); bộ mẫu `ket-qua-bu/`, `ket-qua-semi/`. Thử: `tools/thu-excel-bottom-up.js`, `tools/thu-giao-dien-bu.js`.

- 2026-12-05: semi top-down 24 bước (thêm `san-thao-tac`: thép tấm/sườn, nhịp đơn giản qL²/8 – 5qL⁴/384EI, liên tục qL²/10 – qL⁴/145EI; sheet 'San thao tac'). `lien-ket-semi` có bu lông riêng từng dòng, ụ bê tông theo Rsw, chọc thủng có cốt ngang (um nhập, Fsw ≤ Fb). Bảng BCTT MD3-1 đầy đủ ở `js/data/bctt-md31.js` (77 cọc, 509 nối). Chuyển vị tường có Sv ≤ [Sv] (Tây Hồ).

## ETABS tự động (2026-12-05)
- Lệnh cầu nối `thanh-doc` (LenhKingpost.cs, moiHuong) + `ham/js/etabs-tu-dong.js` (thẻ "Lấy nội lực tự động từ ETABS (API)" tự chèn trước trang nhập của bài có `HAM.etabsTuDong.ap[id]`; hành động `etd-lay` / `etd-file`, trạng thái `st.etabsTD`).
- Bài nối: he-chong-thep/semi, lien-ket-chong/semi, dau-coc, coc-kingpost, lien-ket-kingpost, lien-ket-bctt (mối nối theo cao độ zNoi), kt-dam, kt-san (vỏ: AreaForceShell M11/M22; giả lập: dòng A/AP/PS/GA/CHONA/NLV trong GiaLapKingpost.cs). Tài liệu: `ham/docs/etabs-tu-dong.md`. Excel: dòng A3 sheet 'Tong hop' ghi nguồn.
- Thử: `tools/thu-cau-noi-thanh.js` (.NET 8), `tests/etabs-tu-dong.test.js`, `tools/thu-giao-dien-etabs.js`.

## Kiểm tra lại toàn bộ Excel (2026-12-05)
- `node ham/tools/kiem-tra-excel-toan-bo.js [ra]`: mỗi biện pháp (semi dùng trạng thái MD3-1 của `chay-toan-bo-md31.js`, đã export `trangThaiMd31`) → xuất workbook → LibreOffice tính lại → 0 ô lỗi, bảng 'Tong hop' khớp giá trị + kết luận phần mềm (khớp tên dòng, cho phép Excel bỏ phần '(dòng lớn nhất)'). Chạy sau mọi sửa công thức.
- Cọc vây: Excel tính Mu đúng tại c (ô nhập 'c tại N', kiểm N(c) = N cọc), chỉ nội suy biểu đồ khi người dùng sửa N mà không sửa c.

## Hình 3D (2026-12-14) – chỉ màn hình, không vào Word / Excel
- Bộ vẽ chung `nen-tang/js/hinh-3d.js` (three r160 offline `nen-tang/vendor/three-0.160.1.min.js`). Cảnh Hầm: `ham/js/hinh-3d-ho-dao.js` (`HAM.hinh3d.canhHoDao / canhEtabs / nhomKiemTra / rutGonHinh`).
- Mặt bằng hố đào ở `state.chung.mb` {dai, rong, dayTuong, luoiKP, loaiTuong, caoDoChong} – chỉ cho hình; trống → kích thước minh hoạ + ghi chú dưới hình.
- Trang `tong-quan` (Tổng quan 3D): thẻ chỉ số + danh sách kiểm tra theo bộ phận (tường, hệ chống, kingpost, sàn, đáy) – bấm mở bước / "Xem 3D". `state.hien3d.nguon` = 'so-do' | 'etabs'.
- Lấy ETABS (`thanh-doc`) lưu thêm `st.etabsTD.hinh` (thanh + vỏ gọn) → khung "Mô hình ETABS đã lấy" trong bước và chế độ ETABS ở tổng quan; màu theo heSoSd khớp TÊN dòng.
- Hệ số tomTat → hệ số sử dụng: chiều so sánh (≤ / ≥) không ghi trong tomTat (ΣMsf ≥ yêu cầu cũng có gh:true) → chọn tỷ số khớp kết luận đạt / không đạt (`heSoTomTat`).
- Thử: `node ham/tools/thu-giao-dien-3d.js [ảnh]` (đếm màu canvas, bấm "Xem 3D", nạp MD3-1 qua localStorage rồi reload).

## Cập nhật 2026-12-14 – gộp module, top-down, nhịp L, .exe
- Bài `tuong-vay`, `kingpost` (`js/bai/module-ngoai.js`): nguồn = localStorage của module (`tuong-vay.du-lieu.v1`, `kingpost.du-lieu.v1` – cùng origin trong .exe / file:) hoặc file .tv.json/.kp.json; gộp vào macDinh như `tai()` rồi chạy `TV.calc.tinhTatCa` / `KP.calc.tinhUngDung`; lõi nạp động (`HAM.moduleNgoai.napLoi`, CC1.ui.napScript) – KP cần thêm MCT địa chất. Lưu bản TÓM TẮT (không lưu cả dự án module: KP có ketQua ETABS lớn). Sheet 'Tuong vay', 'Kingpost' + dòng công thức ở Tong hop. Test `tests/module-ngoai.test.js` (khớp số module); UI `tools/thu-giao-dien-module.js`.
- Bottom-up không còn bước ngoài → test cũ "đánh dấu bước ngoài" đổi sang đặt kết quả module (mẫu MD3-1 nứt 1,179 KHÔNG ĐẠT với [a]=0,3 → test dùng 0,4/0,3).
- Top-down: `td(b, nhom, them)` sao chép bước semi/bottom-up và thêm luuY "Top-down – nhóm n" (không sửa đối tượng dùng chung). Đã bỏ `dangSoan`.
- Nhịp L sàn: `HAM.etabsTuDong.nhipSan(vo, thanh, phuongM)` – M11 → X, M22 → Y; gối = mép ô + dầm vuông góc cắt ô + cột chạm sàn (±0,6 m); L = khoảng gối lớn nhất. Ghi `Letabs`; lấy lại chỉ ghi đè khi L trống hoặc L == Letabs (giữ L sửa tay).
- Nút "Mở module riêng" dùng `mctDesktop.moModule` trong .exe (link target=_blank sẽ bị vỏ đẩy ra trình duyệt ngoài).
- 3D (yêu cầu 14/12): hình phải theo MÔ HÌNH ETABS thật. Trang Tổng quan 3D có "Lấy mô hình ETABS cho 3D" (thanh-doc, group mặc định ALL, toHop [] = chỉ hình học, không nội lực) / mở file thanh-doc → `state.hinh3dEtabs`. `canhEtabs` lấy mô hình này làm nền + gắn hệ số các bài theo tên "label story". Mặc định hiển thị ETABS khi có (`hien3d.nguon` 'etabs'; chỉ 'so-do-minh-hoa' mới ép sơ đồ). Sơ đồ luôn có tiêu đề "SƠ ĐỒ MINH HOẠ (chưa có mô hình ETABS – không phải hình dự án)". Ghi chú 3D nằm ở `div[data-h3d] + .h3d-ghi` (sau ô, không bên trong).
