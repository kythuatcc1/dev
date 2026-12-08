# Thư Viện Biện Pháp CC1

Phần mềm riêng (không liên quan các module tính toán CC1): tra cứu thư viện biện pháp thi công,
ghép **thuyết minh Word** và gộp **bản vẽ DWG** (có layout) thành hồ sơ cho từng dự án.

## Quyết định thiết kế đã chốt
- Thư viện là **2 thư mục thật** nằm trong OneDrive/SharePoint/Google Drive đã đồng bộ về máy; không cần server.
- Mã đầu tên file (ví dụ `I.5`) ghép cặp bản vẽ với thuyết minh.
- Ghép Word: giữ bìa từng biện pháp làm trang ngăn chương, bìa + mục lục chung, số mục có tiền tố (I.5.1 ...).
- Gộp DWG: chạy bằng AutoCAD 2027 trên máy người dùng; khung tên A3 là XREF (`CC1_XREF_KHUNG_A3.dwg`).
- Ứng dụng đích: Windows .exe (Electron).

## Cấu trúc thư viện
```
ThuVien-CC1/
├─ BanVe/<NhaNuoc|TuNhan>/<hạng mục>/<MA>_<tên>.dwg
└─ ThuyetMinh/<NhaNuoc|TuNhan>/<hạng mục>/<MA>_<tên>.docx
```
Thư mục bắt đầu bằng `_` (ví dụ `_LichSu`) và file `~$...` bị bỏ qua.

## Đã có
- `src/core/library.js` – quét thư viện, ghép cặp, báo thiếu.
- `src/core/word-merge.js` – ghép thuyết minh (hình, Visio OLE, bảng, header/footer, đánh số).
- `scripts/KTDWG.lsp` – script AutoCAD liệt kê layout/layer/block/xref/thuộc tính để thiết kế bước gộp DWG.
- `tools/ghep-thuyet-minh.js` – chạy thử ghép Word.

## Chưa có
Gộp DWG, giao diện Electron, xem trước, lưu dự án, đóng gói .exe.

## Lưu ý
- Repo công khai: **không** commit file mẫu của công ty (`*.docx`, `*.dwg` đã bị `.gitignore`). Đặt file thử vào `mau-thu/`.
- Mục lục chung được Word cập nhật khi mở file (hộp thoại "cập nhật trường" → Yes).

## Chạy thử
```bash
npm install
npm test
node tools/ghep-thuyet-minh.js out/ghep.docx "I.5=mau-thu/a.docx" "I.6=mau-thu/b.docx"
```
