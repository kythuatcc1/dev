# CC1 Hầm (`ham/`, namespace HAM) – phần mềm nhiều bài, theo biện pháp

Ý người dùng: MỘT phần mềm; chọn loại hầm (bottom-up / semi top-down / top-down) → hướng dẫn bước 1,2,3 + bài kiểm tra → xuất thuyết minh Word + Excel (1 workbook, mỗi bài 1 sheet, công thức sống). Dữ liệu chung nhập 1 lần ở bước đầu.
- Hợp đồng bài `HAM.bai[id]`: macDinh, tinh(st,chung), trang.nhap/ketQua(app,{P,st,kq,chung}), trangThai, tomTat, chuongWord, hinhPng, excel(wb,EJ,st,kq,opt). Thêm bài = file `ham/js/bai/<id>.js` + bước `bai:'<id>'` trong `bien-phap.js`.
- Module muốn cắm vào host phải tách UI dùng lại được, nhận tiền tố đường dẫn state (`P`) – mẫu: `on-dinh-day/js/giao-dien.js`, `xuat/excel.js`, `bao-cao/thuyet-minh.js` (chuong).
- Bước chưa gộp: `buocNgoai[id] = {xong, ketQua}` đưa vào Word/Excel. Hướng dẫn là bản nháp chờ người dùng duyệt.
- Cạm bẫy: `HAM.bai.*.trang` phải là getter (giao-dien.js cần trình duyệt, test Node không nạp); `HAM.macDinhUngDung` cần `HAM.bai` đã đăng ký; Excel kiểm bằng LibreOffice tính lại.
- Chưa làm: tường vây/kingpost thành bài thật (cần refactor UI theo tiền tố), hệ chống + sàn thao tác (Excel cũ), semi/top-down, .exe.
