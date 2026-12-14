# Kiến trúc: nền tảng dùng chung + module tính toán

## Danh sách module
| # | Module | Thư mục | Trạng thái |
|---|---|---|---|
| 1 | Móng cẩu tháp | `mong-cau-thap/` | xong (mẫu tham chiếu) |
| 2 | Kingpost | `kingpost/` (namespace `KP`) | lõi tính TCVN 5575:2024 (khớp Excel), cầu nối `kingpost-doc` (chạy trên ETABS 23 thật), giao diện + thuyết minh Word trên nen-tang xong; chờ vỏ Electron chung – xem `references/kingpost.md` |
| 3 | Tường vây | `tuong-vay/` (namespace `TV`) | nối PLAXIS, kiểm tra thép / cắt / nứt – xem README |
| 4 | Ổn định đáy hố đào | `on-dinh-day/` (namespace `OD`) | lõi tính khớp Excel, giao diện, thuyết minh Word xong; chờ vỏ Electron chung + đối chiếu TCVN – xem `references/on-dinh-day.md` |
| 5 | CC1 Hầm (host nhiều bài theo biện pháp) | `ham/` (namespace `HAM`) | khung + bottom-up (bài gộp: ổn định đáy hố); xem `references/ham.md` |
| 5… | (người dùng sẽ giao: top-down, chống ngang/neo…) | | |

## Hiện trạng
- **`nen-tang/` đã tạo (30/11/2026)**: `css/` + logo, `vendor/docx`, `js/ha-tang.js` (`CC1.taoUngDung`, `CC1.ui`), `js/word.js` (`CC1.word`, hàm lấy nguyên từ thuyết minh móng cẩu tháp). Xem `nen-tang/README.md`.
- Kingpost dùng nen-tang; địa chất tạm nạp `../mong-cau-thap/js/...`. Móng cẩu tháp CHƯA chuyển – làm cùng vỏ Electron chung (so Word từng byte).

## Hiện trạng cũ (module 1 là app độc lập)
`mong-cau-thap/` chứa cả nền tảng lẫn module: `index.html` + `js/` (SPA, namespace `globalThis.MCT`), `desktop/` (Electron, cầu nối ETABS, giấy phép), `supabase/`, `tests/`, `docs/`. Khi làm module 2, **không copy cả thư mục**; tách nền tảng trước (xem lộ trình).

## Nền tảng dùng chung (sẽ tách ra `nen-tang/`)
| Thành phần | Hiện ở | Việc của nó |
|---|---|---|
| Vỏ Electron, đóng gói | `desktop/main.js`, `dong-goi.js` | mở cửa sổ, menu, tải file, đóng gói .exe; MODULE: mong-cau-thap, kingpost, tuong-vay, ham, on-dinh-day (CHEP trong dong-goi.js phải khớp; thử `thu-vo-ham.js` 2 lượt file + goi.bin) |
| Đăng nhập / giấy phép | `desktop/giay-phep.js`, `dang-nhap.html`, `supabase/` | Supabase Auth, token Ed25519, mã máy, mã hoá mã nguồn |
| Giao diện CC1 | `css/app.css`, `docs/03-giao-dien-cc1.md` | bảng màu, logo, thành phần nhập liệu / kết quả |
| Khung SPA | `js/app.js` (phần hạ tầng: điều hướng, lưu trạng thái, nhập số, ô chọn) | trang, thanh bên, lưu localStorage, trạng thái |
| Lưu / mở dự án | `js/du-an.js` | `.mct.json` |
| Bộ xuất Word | `js/bao-cao/thuyet-minh.js` (phần hạ tầng: tiêu đề, bảng, công thức, chân trang) | dựng .docx bằng thư viện docx |
| Biểu đồ SVG | `js/bieu-do*.js` | vẽ SVG → PNG chèn Word |
| Cầu nối ETABS | `desktop/etabs/` | kết nối ETABS v22/v23 qua API, tự chụp hình; lệnh theo module: móng cẩu tháp (`dung-mo-hinh`, `cap-nhat-mo-hinh`, `phan-tich`, `tu-chup`), kingpost (`kingpost-doc`, file `LenhKingpost.cs`, giả lập `GiaLapKingpost.cs`) |

## Hợp đồng module (mỗi module cung cấp)
```
module = {
  id, ten, bieuTuong,
  macDinh,                         // trạng thái mặc định (JSON thuần, có phienBan)
  tinh(trangThai) -> ketQua,       // hàm thuần, không đụng DOM
  trang: [ {id, ten, nhap(), ketQua()} ],   // các trang giao diện
  thuyetMinh(trangThai, ketQua) -> docx Document,
  kiemThu: tests/<module>.test.js  // ghim số liệu đối chiếu
}
```
- Mỗi module có **namespace riêng** (`MCT` cho móng cẩu tháp, module sau dùng tiền tố khác) và khoá lưu riêng (`<module>.du-lieu.v1`), tránh đè dữ liệu nhau.
- Dự án `.json` có trường `module` + `phienBan` để mở đúng module.
- Dùng chung dữ liệu (vật liệu, bê tông, thép, địa chất) qua thư viện chung `nen-tang/du-lieu/`, không nhân bản.

## Lộ trình gộp thành một phần mềm
1. **Khi bắt đầu module 2:** chọn monorepo; tạo `nen-tang/` (copy phần dùng chung từ module 1), module 1 dùng lại `nen-tang/` mà **thuyết minh Word và kết quả không đổi** (so byte).
2. Màn hình chủ "CC1 – Phần mềm tính toán": danh sách module (đọc từ giấy phép: module nào được dùng), mở module vào cửa sổ / vùng làm việc riêng.
3. Một lần đăng nhập, một giấy phép: token mang `modules: [...]` (quyền theo module) – cập nhật `supabase/` (bảng quyền module).
4. Một bộ cài .exe; mã mỗi module mã hoá riêng, khoá giải mã trao theo quyền module.
5. Mỗi bước: chạy test của **mọi** module và so Word của module cũ.

## Khi người dùng giao module mới
Hỏi: (a) file Excel / tiêu chuẩn gốc, (b) đầu vào – đầu ra – thuyết minh mẫu, (c) có cần ETABS / bản vẽ không, (d) dùng chung dữ liệu nào. Làm theo `references/quy-trinh-va-kiem-thu.md`: trích dữ liệu Excel → công thức + test khớp Excel → giao diện → thuyết minh → đóng gói.

## Hình 3D dùng chung (2026-12-14)
- `nen-tang/js/hinh-3d.js` → `CC1.hinh3d`: `tao(el, canh, {cao, khiChon})`, `gan(app, layCanh)` (bọc `app.veKetQua`, dựng mọi `<div data-h3d="loai" data-cao>`; ô đặt ở phần NHẬP để không bị vẽ lại mỗi lần gõ → giữ góc nhìn), hàm thuần `mauTheoHeSo / hopBao / trucThanh / hopTietDien` (test Node).
- Cảnh = số liệu thuần: khối `hop | thanh (tiet H/chuNhat/tron, goc theo trục ETABS) | tam | tru | lang (lăng trụ đa giác) | duong | chu`; `giaTri` → màu (xanh → vàng → cam ≤ 1 → đỏ > 1, xám = chưa có); `mo:{trang}` → nút mở trang; `khoa` giữ góc nhìn; `vungNhin` cho vật dài (cọc).
- Trục: kỹ thuật z lên → three (x, z, −y). Vừa khung theo ĐỈNH thật của hình (hộp bao quá thừa); khối mới dựng phải `updateMatrixWorld(true)` trước khi đo.
- three nạp lười qua `CC1.ui.napScript` (module không có ha-tang dùng loader dự phòng). Bản UMD r160 in console.warn → đã bỏ dòng đó trong file vendor.
- Module dùng: Hầm (`ham/js/hinh-3d-ho-dao.js`), Kingpost (`kingpost/js/hinh-3d-kp.js`, trang Kết quả), Tường vây (`tuong-vay/js/hinh-3d-tv.js`, trang Kết quả, tô theo uốn / nứt / lớn nhất), Móng cẩu tháp (`mong-cau-thap/js/hinh-3d-mct.js`, trang B; app riêng nên gắn qua đối tượng đệm `{veKetQua}`).
