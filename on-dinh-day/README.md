# Ổn định đáy hố đào – module số 4 phần mềm tính toán CC1

Kiểm tra ổn định đáy hố đào do nước ngầm cho nhiều mặt cắt: cát sôi (Eurocode 7, gradient thủy lực tới hạn, Terzaghi),
bùng nền (nước có áp dưới lớp cách nước), xói ngầm tại chân tường (lưới thấm). Chuyển từ file Excel SAND_BOILING của CC1;
xuất thuyết minh Word có sơ đồ mặt cắt. Namespace `OD`.

## Trạng thái
| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | Lõi tính `js/calc/thuy-luc.js` + test ghim khớp Excel (1-1, 2-2, 2-3, L=18, UPHEAVAL, Kt day troi) và ví dụ ảnh F = 1,135 | ✔ |
| 2 | Giao diện (nen-tang), sơ đồ mặt cắt SVG, nhiều mặt cắt, lưu / mở `.od.json` | ✔ thử Playwright |
| 3 | Thuyết minh Word (sơ đồ, công thức, bảng, tổng hợp) | ✔ xem bằng LibreOffice → PDF |
| 4 | Vỏ Electron chung, đóng gói .exe | chưa làm (cùng bước với kingpost) |
| 5 | Đối chiếu TCVN mới nhất cho các kiểm tra | chờ PDF từ người dùng |

## Mã
- `js/mac-dinh.js` (mặc định, `OD.matCatMoi`), `js/calc/thuy-luc.js` (công thức), `js/calc/tinh-ung-dung.js` (trạng thái → kết quả từng mặt cắt),
  `js/hinh.js` (sơ đồ SVG + đổi PNG), `js/bao-cao/thuyet-minh.js` (Word), `js/app.js` + `index.html` (giao diện trên `CC1.taoUngDung`).
- Phân tích Excel, công thức, quyết định đã chốt: `docs/01-phan-tich-excel.md`.

## Kiểm thử
```
cd on-dinh-day
node --test tests/*.test.js                 # 22 test: Excel, trạng thái, Word, sơ đồ
node tools/thu-giao-dien.js [thư-mục-ảnh]   # giao diện bằng Playwright, xuất Word
```
Mở `on-dinh-day/index.html` qua máy chủ tĩnh đặt ở gốc kho (trang dùng `../nen-tang`).
