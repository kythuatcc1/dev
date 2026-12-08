# Kiểm tra thép sàn theo Strip – ETABS → Excel (TCVN 5574:2018)

Cùng kiến trúc với bảng dầm (`../dam-etabs`): Excel/VBA (nút bấm, bảng) → `etabs_bridge.py` (Python + comtypes) → ETABS → CSV → Excel.

- `Kiem_tra_san_strip.xlsx` – KiemTra, TongHop (độ võng theo strip), Strip (khai báo + thép), ChocThung, CauHinh, ETABS_Data, TinhToan.
- `vba/modStrip.bas` – macro/nút; `TaoFile_xlsm.vbs` – ghép `.xlsm`; `vba/Sheet_CauHinh.txt` – nhấp đúp chọn combo.
- Cầu nối dùng chung: `../dam-etabs/etabs_bridge.py` (lệnh `strips`, `tables`). Copy cạnh file Excel.
- `build_san.py` – sinh lại workbook.

Chưa thử với ETABS thật (tên bảng/cột Strip Forces chưa kiểm chứng); công thức cần đối chiếu TCVN chính thức.
