# Gắn module VBA vào file .xlsm không cần Excel

Dùng khi không có Excel (Linux). Trên Windows có Excel thì dùng `../VaFile_TenDam.vbs`.

```
pip install oletools olefile
npm i cfb@1.2.2      # rồi sửa node_modules/cfb/cfb.js: đầu hàm seed_cfb thêm `return;` (bỏ stream \u0001Sh33tJ5)
unzip file.xlsm -d x
python3 ovba.py x/xl/vbaProject.bin ../modTenDamCAD.bas out
node writecfb.js x/xl/vbaProject.bin out/manifest.json out/vbaProject.bin
python3 mkxlsm.py file.xlsm out/vbaProject.bin file_CAD.xlsm 30000
```

- `ovba.py`: bỏ p-code (MODULEOFFSET = 0, `_VBA_PROJECT` = CC61 FFFF 00 0000, xoá `__SRP_*`) để Office dịch lại từ mã nguồn,
  thêm bản ghi module vào `dir`, `PROJECT`, `PROJECTwm`. Tự kiểm tra giải nén lại.
- `mkxlsm.py`: thay `vbaProject.bin`; sheet `loc sl` (sheet7.xml): mở rộng `'Etabs data'!$A$4:$J$10000` → số dòng cho trước,
  thay công thức V/W (b, h) giống `SuaCongThucTietDien`; bật `fullCalcOnLoad`.
