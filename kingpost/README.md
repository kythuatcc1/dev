# Kingpost – module số 2 phần mềm tính toán CC1

Kiểm tra kingpost (cột chống tạm hố đào top-down) theo TCVN 5575:2024 và TCVN 10304:2025 – Phụ lục A,
chuyển từ file Excel kingpost CC1, lấy số liệu trực tiếp từ ETABS v23.

## Trạng thái
| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | Lõi tính (`js/calc`) + test ghim khớp Excel | ✔ 288/288 dòng khớp Excel (chế độ `excel`); chế độ `tcvn` theo bản gốc TCVN 5575:2024 (Bảng D.1, 7, 22, D.3, F, B, M, 3) |
| 2 | Cầu nối ETABS `kingpost-doc`: Group / cột đang chọn, tiết diện, Story, nội lực theo tổ hợp | ✔ ETABS giả lập (288/288 dòng khớp Excel qua cầu nối) và **ETABS 23 thật** (231 cột, 2 033 dòng nội lực) |
| 3 | `nen-tang/` dùng chung, giao diện (7 trang), thuyết minh Word | ✔ Chạy trên trình duyệt (kể cả mở trực tiếp file://), nhập file kết quả cầu nối; thử bằng Playwright + số liệu ETABS thật. Gọi ETABS trực tiếp cần vỏ Electron (bước 4) |
| 4 | Vỏ Electron chung + móng cẩu tháp dùng nen-tang + đóng gói .exe | Chưa làm |

## Mã
- `js/data/he-so-phi-e.js` – bảng φe (D.3), trích từ Excel.
- `js/calc/on-dinh.js` – φ, c, η, φe, φb, cmax.
- `js/calc/tiet-dien.js` – đặc trưng tiết diện H, 2H, 2H cạnh, nhập tay; xmax/ymax từ W.
- `js/calc/kiem-tra.js` – kiểm tra một mặt cắt (bền, ổn định, độ mảnh giới hạn, cắt); chế độ `excel` / `tcvn`.
- `js/calc/chieu-dai.js` – giai đoạn đào, αε, lε, Ltt (khối D/F/G).
- `js/calc/tinh-tat-ca.js` – nội lực ETABS × tiết diện × giai đoạn × trường hợp lệch tâm → tổng hợp.
- `js/data/thep.js`, `js/calc/vat-lieu.js` – mác thép (Phụ lục B, M), fy theo chiều dày, γm theo Bảng 3.
- `js/calc/etabs-nhap.js` – nhận kết quả cầu nối `kingpost-doc` (xem `docs/02-etabs.md`).
- `js/mac-dinh.js`, `js/calc/dung-trang-thai.js`, `js/calc/tinh-ung-dung.js` – mặc định đã chốt, trạng thái app ↔ tính toán.
- `index.html`, `js/app.js` – giao diện (khung `nen-tang/js/ha-tang.js`); `js/bao-cao/thuyet-minh.js` – thuyết minh Word (`nen-tang/js/word.js`).
- Phân tích Excel, lỗi đã phát hiện, quyết định đã chốt: `docs/01-phan-tich-excel.md`; ETABS: `docs/02-etabs.md`.

## Kiểm thử
```
cd kingpost
node --test tests/*.test.js
node tools/thu-cau-noi-kingpost.js        # cầu nối + ETABS giả lập (cần .NET SDK 8)
node tools/thu-giao-dien.js [ket-qua.json] [thư-mục-ảnh]   # giao diện bằng Playwright
python3 -I tools/trich-du-lieu-excel.py <file-kingpost>.xlsm   # trích lại số liệu đối chiếu khi có file Excel mới
```

## Dùng thử trên trình duyệt
Mở `kingpost/index.html` (cần `nen-tang/` và `mong-cau-thap/js/{data/bang-tra, data/mau-dia-chat, calc/dia-chat}.js` cùng cấu trúc thư mục),
trang **Số liệu ETABS** → "Nhập file kết quả" (file `ket-qua-*.json` của `chay-thu.bat`) → kiểm tra trang Cốt sàn, Địa chất (cao độ mặt đất),
Tiết diện → Kết quả → "Xuất thuyết minh".
