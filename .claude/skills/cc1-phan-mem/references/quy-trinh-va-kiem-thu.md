# Quy trình, kiểm thử, đóng gói, git

## Kiểm thử
- Toàn bộ: `cd mong-cau-thap && node --test tests/*.test.js` (phải xanh trước khi commit).
- Cầu nối ETABS giả: `cd desktop && npm run thu-cau-noi`. Giấy phép (Electron + Supabase giả): `npm run thu-giay-phep` (cần `xvfb-run`; đóng gói bản Linux).
- Số liệu đối chiếu Excel: `tests/excel-tham-chieu.json` (trích bằng `tools/trich-du-lieu-excel.py`, chạy `python3 -I`).
- Giao diện: Playwright (có sẵn `require('playwright')`, Chromium cài sẵn); chụp `fullPage`, xem ảnh trước khi báo.

## So Word byte-for-byte (bắt buộc khi sửa thứ gì có thể ảnh hưởng thuyết minh)
1. `git archive <commit-cũ> | tar -x -C /tmp/ap/cu`.
2. Playwright mở bản cũ và mới, gán `localStorage['mong-cau-thap.du-lieu.v1']` (và `…etabs.v1` nếu ETABS), bấm `[data-action="xuat-tm"]`, `download.saveAs`.
3. So các phần zip, **bỏ dấu thời gian trong `docProps/core.xml`**. Các trường hợp cần so: đài chữ nhật 3 cọc, 4 cọc, ETABS 3 cọc (+ trường hợp thay đổi để xem khác ở đâu).
4. Muốn xem khác gì: `soffice --convert-to txt` rồi `diff`. PDF xem trang: `soffice --convert-to pdf` + `pdftoppm`.

## Đóng gói .exe
- `cd desktop && npm run dong-goi` (Windows) / `dong-goi-linux`. Cầu nối: `npm run build-cau-noi` (cần .NET SDK 8). Gói có mã hoá mã nguồn (cần `supabase/KHOA-MA.txt`).
- Sau khi đóng gói: giải asar (`@electron/asar`) kiểm tra file cần có / không được có (không lộ mã rõ, không có khoá bí mật), `zip -qr -9`, gửi bằng SendUserFile.
- Máy Linux làm việc: không chạy được Windows; thử bằng bản Linux + `xvfb-run`.

## Git
- Chỉ commit / push nhánh được giao (xem system prompt). Không PR trừ khi được yêu cầu. Thông điệp commit tiếng Việt, kết thúc bằng dòng `Co-Authored-By` + `Claude-Session` theo system-reminder.
- Không commit: khoá bí mật, `supabase-config.json`, `KHOA-MA.txt`, file đóng gói.
- Push bị 403: nhờ người dùng kết nối lại GitHub (claude.ai/connect-github), thử lại.
- Làm thử không lưu phiên bản: `git worktree add --detach <thư mục> HEAD`, làm ở đó, không commit.

## Mạng / công cụ
- Node `fetch` không đi qua proxy tác nhân: dùng `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`, hoặc curl.
- Công cụ đọc web của subagent có thể bị chặn nhiều host; **curl tới host đó từ Bash thường tải được** (đã đọc được TCVN 10304:2025 như vậy).
