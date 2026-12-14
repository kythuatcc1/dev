# CC1 Hầm – biện pháp thi công hầm

Một phần mềm gồm nhiều bài tính, đi theo luồng: **chọn loại hầm → các bước (hướng dẫn + bài kiểm tra) → Tổng hợp → xuất thuyết minh Word + bảng tính Excel**.

Chạy: mở `ham/index.html` (qua máy chủ tĩnh tại gốc kho). Kiểm thử: `node --test ham/tests/*.test.js`; giao diện: `node ham/tools/thu-giao-dien.js [thư-mục-ra]`. Cầu nối giả lập (cần .NET 8 / Python): `XUAT_THU=<thư mục> node ham/tools/thu-cau-noi-san.js`, `node ham/tools/thu-cau-noi-plaxis-san.js`, rồi `node ham/tools/thu-giao-dien-san.js <thư mục> [ra]`.

## Hiện trạng (v0.1)
| Biện pháp | Trạng thái |
|---|---|
| Bottom-up | Mọi bước là bài gộp, gồm **Tường vây** và **Kingpost** (bài `tuong-vay`, `kingpost` – `js/bai/module-ngoai.js`: lấy dự án module trên máy / file .tv.json, .kp.json, chạy lõi tính module trong CC1 Hầm, vào Tổng hợp, Word, Excel) |
| Semi top-down | 13 bước theo trình tự ETABS → PLAXIS → ETABS → TTGH. **Bài gộp thật:** `ea-san` (EA sàn + tải xe), `plaxis-tuong` (chuyển vị tường ≤ H/200, ΣMsf, lực anchor), `ttgh2-dam` (nứt + võng dầm, TCVN 5574:2018), `to-hop-tai` (hệ số tải, tuổi bê tông), `ttgh1-dam` (uốn + cắt), `xuyen-thung` (chọc thủng kingpost, có mô men), `pmh-san` (chọc thủng theo bảng PMH), `lien-ket-kingpost` (bu lông + đinh + hàn với sàn T1, nối bu lông H350, dính bám kingpost–cọc), `on-dinh-day`. Nội lực lấy từ ETABS / PLAXIS qua cầu nối (nút "Lấy từ ETABS / PLAXIS" trong .exe; trên web mở file kết quả cầu nối .json). Tường vây, kingpost: bài gộp lõi module (như bottom-up); nhịp L sàn (bài kiểm tra sàn) tự lấy từ hình học vỏ ETABS (mép ô, dầm, cột); ETABS không tự dựng tổ hợp – tạo tổ hợp trong ETABS rồi lấy nội lực |
| Top-down | 20 bước bài đã gộp theo 6 nhóm (tường vây · sàn hầm làm chống · kingpost và cọc · nút kingpost – sàn · ổn định đáy · sàn thao tác / nền coppha), dùng chung bài với semi top-down, mỗi bước thêm lưu ý top-down. Chưa có hồ sơ top-down gốc để đối chiếu số; barrette chưa có bài riêng (chưa kiểm chứng) |

Nội dung hướng dẫn (`js/bien-phap.js`, trường `huongDan`) là **bản nháp, chờ kỹ sư CC1 duyệt**. Điều khoản TCVN cho ổn định đáy hố: chưa kiểm chứng.

## Cấu trúc
- `js/bien-phap.js` – danh mục biện pháp / bước / hướng dẫn.
- `js/mac-dinh.js` – trạng thái dự án (`chung` = dữ liệu chung nhập một lần, `bai.<id>`, `buocNgoai`).
- `js/bai/<id>.js` – **hợp đồng bài**: `macDinh, tinh(st,chung), trang.nhap/ketQua(app,ctx), trangThai, tomTat, chuongWord, hinhPng, excel`. Thêm bài mới = thêm file + khai báo bước có `bai:'<id>'`.
- `js/tinh.js` – `HAM.tinhTatCa` (trạng thái từng bước, hoàn tất / thiếu).
- `js/xuat/thuyet-minh.js`, `js/xuat/excel.js` – Word và Excel chung (Excel: sheet Tong hop, Du lieu chung, Buoc ngoai, mỗi bài một sheet; công thức sống, ô nhập của bài nối về Du lieu chung).
- `js/calc/` – lõi thuần: `vat-lieu`, `san-chong` (EA, tải xe), `ttgh2` (nứt, võng; chế độ `hieu-chinh` mặc định / `excel`), `nhap-mo-hinh` (kết quả cầu nối → số liệu bài). `js/cau-noi.js` – gọi ETABS `san-doc`, PLAXIS `san`, mở file .json. `js/calc/{ttgh1,lien-ket}.js` – TTGH1, chọc thủng, liên kết kingpost, PMH (ghim số theo Excel CC1 trong `tests/{ttgh1,lien-ket}.test.js`). `js/xuat/bai-ttgh.js`, `bai-ttgh1.js`, `bai-lien-ket.js` – Word + Excel công thức sống.
- `js/app.js` – giao diện trên khung `nen-tang`.

## Việc tiếp theo
Còn lại: duyệt hướng dẫn (bản nháp); đối chiếu top-down với một hồ sơ thật; bài barrette; thử .exe trên Windows với ETABS / PLAXIS thật. CC1 Hầm và Ổn định đáy đã có trong vỏ .exe (`nen-tang/desktop`, thử bằng `npm run thu-vo-ham`).
