# Tường vây – module số 3 phần mềm tính toán CC1

Kiểm tra thép (mô men, lực cắt) và bề rộng vết nứt tường vây theo **TCVN 5574:2018**; nội lực từ **PLAXIS 2D CONNECT V22+** (cầu nối Python `plxscripting`),
lực dọc tường từ **ETABS** (Pier Forces); chuyển từ file Excel `NUT_TUONG_VAY_5574_2018…xlsm`. Chế độ tính chọn được: `tcvn` (mặc định) hoặc `excel` (đối chiếu hồ sơ đã nộp).

## Mã
- `js/calc/`: `vat-lieu` (Rb, Rbt, ξR…), `thep` (mô men 8.1.2, cắt 8.1.3), `nut` (8.2.2), `tinh-tat-ca`, `nhap-so-lieu` (bao PLAXIS, bảng dán, lực dọc ETABS).
- `js/app.js` giao diện (7 mục); `js/bao-cao/thuyet-minh.js` Word; `js/xuat/excel.js`; `js/hinh.js` biểu đồ SVG.
- Cầu nối: `desktop/plaxis/plaxis_doc.py` (+ `nen-tang/desktop/goi-plaxis.js`), ETABS lệnh `tuong-vay-doc` (`mong-cau-thap/desktop/etabs/MctEtabs/LenhTuongVay.cs`).
- Giả lập để thử: `desktop/plaxis/gia-lap/plxscripting`, `mong-cau-thap/desktop/etabs/gia-lap/GiaLapTuongVay.cs`.

## Kiểm thử
```
node --test tuong-vay/tests/*.test.js                 # lõi tính, khớp Excel
node tuong-vay/tools/thu-cau-noi-plaxis.js            # cầu nối PLAXIS (Python + plxscripting giả)
node tuong-vay/tools/thu-cau-noi-tuong-vay.js         # cầu nối ETABS (cần .NET SDK 8)
node tuong-vay/tools/thu-giao-dien.js [thư-mục-ảnh]   # Playwright, xuất Word / Excel
```
Chưa thử với PLAXIS / ETABS thật. Bảng đối chiếu các chỗ Excel gốc chưa đúng TCVN 5574:2018: mục 7 trong phần mềm (`DS_LOI` trong `js/app.js`).
