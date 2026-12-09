# Tên dầm theo bản vẽ CAD → ETABS → Excel kiểm tra thép dầm

Quy trình (plugin AutoCAD `CadToEtabs` / `CadToEtabsWeb` + file Excel trong nhánh `excel-tinh-toan`):

1. **AutoCAD**: nhập dầm từ ETABS (`CE_NHAP`) hoặc dựng dầm bằng plugin. Copy text tên dầm (vd. `D1 (220x500)`)
   đặt **song song, sát cạnh** dầm. Gõ `CE_TENDAM` (ô *Tên dầm* trên bảng), quét chọn các text.
   - Text gán cho nhịp gần nhất cùng phương (cách trục ≤ 1000 mm, chỉnh được); các nhịp nối tiếp cùng phương (dầm liên tục)
     không có text riêng lấy tên nhịp gần nhất; STT nhịp đánh 1..n theo chiều tăng X (dầm đứng: tăng Y).
   - Nhịp chưa có tên được chọn sẵn trên bản vẽ để kiểm tra.
2. **ETABS**: `CE_TENDAM` tự đưa tên vào ETABS: mỗi thanh nằm trong group `CAD-<tên dầm>` (đổi tên thì tự chuyển group).
   Chạy lại riêng: `CE_TENDAM_ETABS`.
   - Gán nhanh bằng Excel: `CE_XUATTEN` → `<bản vẽ>_TenDam.csv` (Story, Label, UniqueName, TenDamCAD, STT...),
     sửa cột TenDamCAD / STT, lưu **CSV UTF-8**, rồi `CE_NHAPTEN` để nạp lại (tự đưa sang ETABS).
3. **Excel kiểm tra thép dầm**: import `modTenDamCAD.bas` (Alt+F11 → File → Import), chạy `TenDamCAD_TaoNut` một lần để có 2 nút:
   - *Lấy từ ETABS*: đọc group `CAD-*` trực tiếp (cần `etabs_bridge.py` và `etabs_tendam.py` cạnh file Excel, Python + comtypes).
   - *Nạp file CSV*: đọc file từ `CE_XUATTEN`.
   Ghi vào sheet có sẵn: `Etabs data` cột U (tên CAD) / V (STT) theo Story|Label, bảng nhớ `ETABS API` F:I, hoặc `TenDam` cột D.
   Sau đó tự chạy `EtabsApi_LocSoLieu` (nếu file có) để kéo lại `loc sl`.

Chưa thử với AutoCAD / ETABS / Excel thật. `tests/test_tendam.py` chạy với ETABS giả (`pytest`).
