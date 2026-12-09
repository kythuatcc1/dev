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
   - Chiều ngược lại `CE_TENDAM_LAY`: lấy tên từ group `CAD-<tên>` trong ETABS về CAD, ghi text tên dầm (layer `CE-TENDAM`)
     hoặc Label ETABS (layer `CE-LABEL-ETABS`) song song dầm; chạy lại thì text cũ của lệnh được thay.
   - Gán nhanh bằng Excel: `CE_XUATTEN` → `<bản vẽ>_TenDam.csv` (Story, Label, UniqueName, TenDamCAD, STT, Nhip, Section, L_m),
     sửa cột TenDamCAD / STT, lưu **CSV UTF-8**, rồi `CE_NHAPTEN` để nạp lại (tự đưa sang ETABS).
3. **Excel kiểm tra thép dầm** (file `Thep_dam_..._API.xlsm`): kéo thả file `.xlsm` lên `VaFile_TenDam.vbs`
   → tạo `<tên>_CAD.xlsm` (file gốc không sửa), import `modTenDamCAD.bas`, copy `etabs_tendam.py` sang cạnh file,
   tạo nút ở sheet `ETABS API` (cột K) và mở rộng vùng công thức `loc sl`.
   (Cần bật Trust access to the VBA project object model. Làm tay: Alt+F11 → Import `modTenDamCAD.bas` → chạy `TenDamCAD_TaoNut`.)
   - **Ten dam CAD: ETABS, khong duoc thi CSV**: ưu tiên CAD → ETABS → Excel (đọc group `CAD-*` qua `etabs_tendam.py` +
     `etabs_bridge.py`); không có Python / ETABS chưa mở / chưa có group thì hỏi chuyển sang CAD → Excel: file
     `<bản vẽ>_TenDam.csv` (từ `CE_XUATTEN`) mới nhất cạnh file Excel, hoặc chọn file khác.
   - **Lay ETABS + ten dam CAD (tat ca)**: chạy *Lấy dữ liệu ETABS (API)* rồi lấy tên như trên.
   - Khớp dầm theo Story|Label (`Etabs data` M|N), không có thì theo Unique Name (cột O). Ghi tên vào U, STT vào V
     và bảng nhớ `ETABS API` F:I; sắp M:V theo Tầng + STT rồi chạy `EtabsApi_LocSoLieu` → `loc sl` theo thứ tự dầm liên tục.
   - Sheet `thep doc` / `thep dai` / `Kt xoan`: ô B14 = `Cad` để lấy tên dầm CAD (cột Y `loc sl`).
   - **Sua vung cong thuc 'loc sl'**: công thức mảng gốc chỉ tra `Etabs data` A4:J10000 (nội lực) và M4:U1000;
     nội lực dài hơn 10000 dòng thì dầm phía sau ra 0. Nút này (và mỗi lần nạp tên) mở rộng theo số dòng thật (J1, T1).
   - Mỗi lần *Lấy dữ liệu* từ ETABS, M:V ghi lại theo thứ tự ETABS → bấm *Sap xep theo STT* (nút *tat ca* tự làm).

Chưa thử với AutoCAD / ETABS / Excel thật. `tests/test_tendam.py` chạy với ETABS giả (`pytest`).
