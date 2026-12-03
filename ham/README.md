# CC1 Hầm – biện pháp thi công hầm

Một phần mềm gồm nhiều bài tính, đi theo luồng: **chọn loại hầm → các bước (hướng dẫn + bài kiểm tra) → Tổng hợp → xuất thuyết minh Word + bảng tính Excel**.

Chạy: mở `ham/index.html` (qua máy chủ tĩnh tại gốc kho). Kiểm thử: `node --test ham/tests/*.test.js`; giao diện: `node ham/tools/thu-giao-dien.js [thư-mục-ra]`.

## Hiện trạng (v0.1)
| Biện pháp | Trạng thái |
|---|---|
| Bottom-up | 6 bước + tổng hợp. **Bài gộp thật: "Ổn định đáy hố đào"** (module `on-dinh-day`). Tường vây, hệ chống, kingpost, sàn thao tác: hướng dẫn + ô "đã kiểm tra ngoài phần mềm" + kết luận đưa vào thuyết minh |
| Semi top-down, Top-down | Chỉ danh sách bước dự kiến ("đang soạn") |

Nội dung hướng dẫn (`js/bien-phap.js`, trường `huongDan`) là **bản nháp, chờ kỹ sư CC1 duyệt**. Điều khoản TCVN cho ổn định đáy hố: chưa kiểm chứng.

## Cấu trúc
- `js/bien-phap.js` – danh mục biện pháp / bước / hướng dẫn.
- `js/mac-dinh.js` – trạng thái dự án (`chung` = dữ liệu chung nhập một lần, `bai.<id>`, `buocNgoai`).
- `js/bai/<id>.js` – **hợp đồng bài**: `macDinh, tinh(st,chung), trang.nhap/ketQua(app,ctx), trangThai, tomTat, chuongWord, hinhPng, excel`. Thêm bài mới = thêm file + khai báo bước có `bai:'<id>'`.
- `js/tinh.js` – `HAM.tinhTatCa` (trạng thái từng bước, hoàn tất / thiếu).
- `js/xuat/thuyet-minh.js`, `js/xuat/excel.js` – Word và Excel chung (Excel: sheet Tong hop, Du lieu chung, Buoc ngoai, mỗi bài một sheet; công thức sống, ô nhập của bài nối về Du lieu chung).
- `js/app.js` – giao diện trên khung `nen-tang`.

## Việc tiếp theo
Gộp tường vây và kingpost thành bài thật; chuyển hệ chống và sàn thao tác từ Excel cũ; soạn semi top-down / top-down; duyệt hướng dẫn; đóng gói .exe.
