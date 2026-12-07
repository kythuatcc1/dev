# Kiểm tra thép dầm – ETABS → Excel (TCVN 5574:2018)

- `Kiem_tra_dam_ETABS.xlsx` – workbook (KiemTra, CauHinh, ETABS_Data, TinhToan, ChiTiet, BangVatLieu).
- `vba/modETABS.bas` – macro đọc ETABS qua API (late binding, v18 trở lên).
- `TaoFile_xlsm.vbs` – chạy 1 lần trên Windows có Excel để ghép macro thành `.xlsm`
  (cần bật Trust access to the VBA project object model), hoặc Alt+F11 > Import File.
- `build_dam.py` – sinh lại workbook: `python3 build_dam.py Kiem_tra_dam_ETABS.xlsx`.

Chưa thử với ETABS thật; công thức cắt, ξR, độ võng cần đối chiếu bản TCVN chính thức.
