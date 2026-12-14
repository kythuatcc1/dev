# Nền tảng dùng chung – phần mềm tính toán CC1

Phần dùng chung cho mọi module (lộ trình: `.claude/skills/cc1-phan-mem/references/kien-truc-module.md`).

| Thành phần | File | Ghi chú |
|---|---|---|
| Giao diện CC1 | `css/app.css`, `css/img/cc1-logo*.png` | Chép từ `mong-cau-thap/css` (30/11/2026) – bộ màu, thẻ, bảng, ô nhập. Hướng dẫn: `mong-cau-thap/docs/03-giao-dien-cc1.md` |
| Thư viện Word | `vendor/docx-9.15.3.umd.js` | Chép từ `mong-cau-thap/vendor` |
| Khung giao diện | `js/ha-tang.js` – `CC1.taoUngDung(cfg)`, `CC1.ui` | Thanh trên, danh mục, trang (nhap + ketQua), ô nhập gắn đường dẫn trạng thái, tự lưu localStorage, lưu / mở file dự án (`{module, phienBan, state}`), xuất thuyết minh, Ctrl+S, thêm / xoá dòng |
| Bộ dựng thuyết minh | `js/word.js` – `CC1.word` | Hàm lấy NGUYÊN từ `mong-cau-thap/js/bao-cao/thuyet-minh.js` (bìa, khung tiêu đề, trang ký, mục lục, bảng thông số, bảng số, công thức phân số, đầu / chân trang) + `taoTaiLieu`; tên phần mềm / chữ bìa đặt bằng `CC1.word.datCauHinh` |

## Module đang dùng
- `kingpost/` – dùng toàn bộ nền tảng; địa chất tạm nạp từ `../mong-cau-thap/js` (bang-tra, mau-dia-chat, dia-chat).
- `mong-cau-thap/` – **chưa chuyển** (vẫn dùng bản riêng của css, vendor, hàm Word trong `js/app.js`, `js/bao-cao/thuyet-minh.js`).

## Bước tiếp (cùng vỏ Electron chung)
1. Chuyển móng cẩu tháp sang `nen-tang/` (css, vendor, `CC1.word` thay phần đầu `thuyet-minh.js`), so thuyết minh Word từng byte với bản cũ.
2. Đưa địa chất (`bang-tra` phần địa chất, `mau-dia-chat`, `dia-chat.js`) vào `nen-tang/du-lieu/`.
3. Vỏ Electron chung: màn hình chọn module, cầu nối ETABS `desktop/etabs` dùng chung, giấy phép `modules[]`, một bộ cài.
   Đã có (`desktop/`): 5 module (Móng cẩu tháp, Kingpost, Tường vây, CC1 Hầm, Ổn định đáy). Thử: `npm run thu-vo` (ETABS giả lập), `npm run thu-vo-ham` (CC1 Hầm, Ổn định đáy; file thường + goi.bin mã hoá); đóng gói thử `node dong-goi.js --linux --khong-bao-mat`. 3D cần WebGL: vỏ bật SwiftShader cho máy không có GPU.

## Hình 3D (`js/hinh-3d.js`, three.js r160 trong `vendor/`)
`CC1.hinh3d.tao(el, canh)` vẽ cảnh mô tả bằng số liệu (hộp, thanh thép hình, tấm, trụ, lăng trụ, đường, chữ) với xoay / dời / phóng to, góc nhìn chuẩn, bật tắt lớp, bấm xem số liệu và thang màu hệ số sử dụng. `CC1.hinh3d.gan(app, layCanh)` tự dựng mọi ô `<div data-h3d="…">` sau mỗi lần tính lại. Hình chỉ hiển thị trên màn hình (không đưa vào Word / Excel). Thư viện three.js giấy phép MIT (`vendor/three-LICENSE.txt`).
