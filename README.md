# Thư Viện Biện Pháp CC1

Phần mềm riêng (không liên quan các module tính toán CC1): tra cứu thư viện biện pháp thi công,
xuất **thuyết minh Word** từng file riêng và gộp **bản vẽ DWG** (có layout) thành hồ sơ cho từng dự án.

## Quyết định thiết kế đã chốt
- Thư viện là **2 thư mục thật** nằm trong OneDrive/SharePoint/Google Drive đã đồng bộ về máy; không cần server.
- Mã đầu tên file (ví dụ `I.5`) ghép cặp bản vẽ với thuyết minh.
- Ghép Word: giữ bìa từng biện pháp làm trang ngăn chương, bìa + mục lục chung, số mục có tiền tố (I.5.1 ...).
- Bản vẽ: **không gộp** vào một DWG. Xuất từng file DWG riêng (chỉ giữ layout đã chọn, khung A3 xref trỏ về `0.xREF`) + tạo **Sheet Set (.dst)** thật liệt kê mọi tờ: `src/core/tao-interop.ps1` tạo assembly interop từ `AcSmComponents*.tlb`, rồi accoreconsole `NETLOAD` plugin `src/core/cc1sheetset.dll` (mã nguồn `tools/cc1-sheetset`, .NET 10, `dotnet build -c Release`) và chạy lệnh `CC1TAOSS`. Nếu tự động lỗi: thư mục xuất có `0.TaoSheetSet` để chạy tay trong AutoCAD (NETLOAD → CC1TAOSS). Chạy bằng AutoCAD 2027 trên máy người dùng; khung tên A3 là XREF (`CC1_XREF_KHUNG_A3.dwg`).
- Ứng dụng đích: Windows .exe (Electron).

## Cấu trúc thư viện
```
ThuVien-CC1/
├─ BanVe/<NhaNuoc|TuNhan>/<hạng mục>/<MA>_<tên>.dwg
└─ ThuyetMinh/<NhaNuoc|TuNhan>/<hạng mục>/<MA>_<tên>.docx
```
Thư mục bắt đầu bằng `_` (ví dụ `_LichSu`) và file `~$...` bị bỏ qua.

## Cách dùng (giao diện)
Bấm đúp `Chay-ThuVien.bat` (cần Node.js) → trình duyệt mở giao diện. Bấm "Cài đặt" chọn thư mục thư viện (chứa `1.BanVe`, `2.ThuyetMinh`),
điền form dự án, tick biện pháp, bấm "Xuất thuyết minh Word" / "Xuất bản vẽ DWG".
Liên kết thuyết minh ↔ bản vẽ lưu trong `lien-ket.json` ở thư mục thư viện (dùng chung qua OneDrive).

## Đã có
- `src/app/` – giao diện web cục bộ (server Node + HTML), chọn biện pháp, form dự án, xuất Word/DWG.
- `src/core/library.js` – quét thư viện, ghép cặp, báo thiếu.
- `src/core/word-merge.js` – ghép thuyết minh (hình, Visio OLE, bảng, header/footer, đánh số).
- `scripts/KTDWG.lsp` – script AutoCAD liệt kê layout/layer/block/xref/thuộc tính để thiết kế bước gộp DWG.
- `tools/ghep-thuyet-minh.js` – chạy thử ghép Word.

- `src/core/dwg-merge.js` + `src/core/lisp/gopdwg.lsp` – gộp DWG bằng `accoreconsole.exe` (**chưa chạy thử trên AutoCAD thật**).
- `config/frame-a3.fields.json` – vị trí và mẫu chữ các ô thông tin dự án trong khung A3.

## Đóng gói .exe (Electron)
```bash
cd desktop && npm install && npm run dong-goi
```
Kết quả: `out/ThuVienBienPhapCC1-win32-x64/ThuVienBienPhapCC1.exe` (cấu hình lưu ở `%APPDATA%`). Màu giao diện: xanh CC1 `#106B3C`.

## Chưa có
Giao diện Electron (form dự án, chọn layout), xem trước, lưu dự án, đóng gói .exe, điền số/tên/tỷ lệ từng bản vẽ.

## Thử gộp DWG (Windows + AutoCAD 2027)
```bash
node tools/gop-dwg.js layouts "D:\\ThuVien-CC1\\BanVe\\NhaNuoc\\BPTC - DAM DH.dwg"
node tools/gop-dwg.js gop config/gop-dwg.mau.json
```
Sau khi chạy, xem `nhat-ky-gop-dwg.txt` trong thư mục đích. Thông tin dự án điền vào khung A3 theo form (`info`),
kết quả gồm `<tên>.dwg` và `0.xREF/!CC1 XREF KHUNG A3.dwg` (đặt cạnh nhau để xref tương đối hoạt động).

## Lưu ý
- Repo công khai: **không** commit file mẫu của công ty (`*.docx`, `*.dwg` đã bị `.gitignore`). Đặt file thử vào `mau-thu/`.
- Mục lục chung được Word cập nhật khi mở file (hộp thoại "cập nhật trường" → Yes).

## Chạy thử
```bash
npm install
npm test
node tools/ghep-thuyet-minh.js out/ghep.docx "I.5=mau-thu/a.docx" "I.6=mau-thu/b.docx"
```
