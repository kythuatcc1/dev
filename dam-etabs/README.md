# Kiểm tra thép dầm – ETABS → Excel (TCVN 5574:2018)

Kiến trúc: Excel/VBA (nút bấm + bảng) → gọi `etabs_bridge.py` (Python + comtypes) → ETABS API → CSV → Excel.

- `Kiem_tra_dam_ETABS.xlsx` – workbook (KiemTra, CauHinh, TenDam, ETABS_Data, TinhToan, ChiTiet, BangVatLieu).
- `etabs_bridge.py` – cầu nối ETABS. `etabs_tendam.py` – đọc tên dầm CAD từ ETABS. Để cạnh file Excel.
- `Cai_Python.bat` – cài `comtypes` (cần Python 3 trên Windows).
- `vba/modETABS.bas` – nút bấm và nạp dữ liệu; `TaoFile_xlsm.vbs` ghép macro thành `.xlsm`.
- `build_dam.py` – sinh lại workbook. `tests/test_bridge.py` – test với ETABS giả (`pytest`).

## Tên dầm theo bản vẽ CAD (tự lấy từ ETABS)

1. AutoCAD (plugin CadToEtabs): `CE_TENDAM` (text tên dầm đặt song song cạnh dầm) hoặc `CE_NHAPTEN` → tên vào ETABS thành group `CAD-<tên>`.
2. Excel: bấm **3. Lay du lieu ETABS** → sau khi nạp nội lực, macro tự đọc group `CAD-*` (CAD → ETABS → Excel) và ghi vào
   sheet `TenDam`: cột D tên CAD, cột F STT (dầm liên tục liền số), cột G Nhịp. Khớp theo Unique name (cột B), không có thì Tầng|Nhãn (A|C).
   Sheet `KiemTra` cột A tự lấy tên này.
3. Nút **Lay ten dam tu ETABS**: lấy lại tên riêng (không lấy lại nội lực). Không đọc được ETABS (không Python, ETABS chưa mở, chưa có group)
   thì dùng file `<bản vẽ>_TenDam.csv` (AutoCAD `CE_XUATTEN`, đặt cạnh file Excel) → CAD → Excel.

Chưa thử với ETABS / Excel / AutoCAD thật; công thức cắt, ξR, độ võng cần đối chiếu bản TCVN chính thức.
