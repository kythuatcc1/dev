# Kiểm tra thép dầm – ETABS → Excel (TCVN 5574:2018)

Kiến trúc: Excel/VBA (nút bấm + bảng) → gọi `etabs_bridge.py` (Python + comtypes) → ETABS API → CSV → Excel.

- `Kiem_tra_dam_ETABS.xlsx` – workbook (KiemTra, CauHinh, ETABS_Data, TinhToan, ChiTiet, BangVatLieu).
- `etabs_bridge.py` – cầu nối ETABS (mọi phiên bản có ETABSv1 API). Để cạnh file Excel.
- `Cai_Python.bat` – cài `comtypes` (cần Python 3 trên Windows).
- `vba/modETABS.bas` – nút bấm và nạp dữ liệu; `TaoFile_xlsm.vbs` ghép macro thành `.xlsm`.
- `build_dam.py` – sinh lại workbook. `tests/test_bridge.py` – test logic với ETABS giả (`pytest`).

Chưa thử với ETABS thật; công thức cắt, ξR, độ võng cần đối chiếu bản TCVN chính thức.
