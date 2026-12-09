# Tên dầm theo bản vẽ CAD → ETABS → Excel kiểm tra thép dầm

Quy trình (plugin AutoCAD `CadToEtabs` / `CadToEtabsWeb` + file Excel trong nhánh `excel-tinh-toan`):

1. **AutoCAD**: nhập dầm từ ETABS (`CE_NHAP`) hoặc dựng dầm bằng plugin. Copy text tên dầm (vd. `D1 (220x500)`)
   đặt **song song, sát cạnh** dầm. Gõ `CE_TENDAM` (ô *Tên dầm* trên bảng), quét chọn các text.
   - Text gán cho nhịp gần nhất cùng phương (cách trục ≤ 1000 mm, chỉnh được); các nhịp nối tiếp cùng phương (dầm liên tục)
     không có text riêng lấy tên nhịp gần nhất.
   - **Nhịp**: thứ tự nhịp trong một dầm liên tục (ETABS chia đoạn tại nút cột / dầm phụ), 1..n theo chiều tăng X (dầm đứng: tăng Y).
   - **STT**: số thứ tự sắp xếp trong tầng → các nhịp của một dầm liên tục liền số nhau, dầm gần nhau gần số nhau
     (dầm ngang trước, theo trục Y rồi X; dầm dọc sau, theo trục X rồi Y). Cùng tên nhưng ở trục khác = dầm riêng.
   - Nhịp chưa có tên được chọn sẵn trên bản vẽ để kiểm tra.
2. **ETABS**: `CE_TENDAM` tự đưa tên vào ETABS: mỗi thanh nằm trong group `CAD-<tên dầm>` (đổi tên thì tự chuyển group).
   Chạy lại riêng: `CE_TENDAM_ETABS`.
   - Gán nhanh bằng Excel: `CE_XUATTEN` → `<bản vẽ>_TenDam.csv` (Story, Label, UniqueName, TenDamCAD, STT, Nhip, Section, L_m),
     sửa cột TenDamCAD / STT, lưu **CSV UTF-8**, rồi `CE_NHAPTEN` để nạp lại (tự đưa sang ETABS).
3. **Excel kiểm tra thép dầm**: import `modTenDamCAD.bas` (Alt+F11 → File → Import), chạy `TenDamCAD_TaoNut` một lần để có 3 nút:
   - *Lấy từ ETABS*: đọc group `CAD-*` trực tiếp (cần `etabs_bridge.py` và `etabs_tendam.py` cạnh file Excel, Python + comtypes).
   - *Nạp file CSV*: đọc file từ `CE_XUATTEN`.
   Ghi vào sheet có sẵn: `Etabs data` cột U (tên CAD) / V (STT) theo Story|Label, bảng nhớ `ETABS API` F:I, hoặc `TenDam` cột D.
   Sau đó tự **sắp khối M:V của `Etabs data` theo Tầng + STT** (dòng chưa có STT xuống cuối tầng; nội lực A:J không đổi)
   và chạy `EtabsApi_LocSoLieu` (nếu file có) → `loc sl` ra theo thứ tự dầm liên tục.
   - *Sắp xếp theo STT*: bấm lại sau mỗi lần *Lấy dữ liệu* từ ETABS (lệnh đó ghi lại M:V theo thứ tự ETABS).

Chưa thử với AutoCAD / ETABS / Excel thật. `tests/test_tendam.py` chạy với ETABS giả (`pytest`).
