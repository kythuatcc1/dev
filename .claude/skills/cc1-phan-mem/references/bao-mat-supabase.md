# Bảo mật bằng Supabase (đăng nhập + giấy phép)

Chi tiết triển khai: `mong-cau-thap/supabase/README.md`. Tóm tắt thiết kế đã chốt:
- Supabase Auth email + mật khẩu; **tắt đăng ký công khai**; chỉ CC1 tạo tài khoản. Bảng `don_vi` (noi-bo / khach / dung-thu, `het_han`, `bat`), `ho_so`, `may` (RLS + FORCE RLS, quyền ghi bị thu hồi; chỉ Edge Function dùng service_role).
- Edge Function `cap-giay-phep`: kiểm tra đơn vị / người / số máy (2) / dùng thử một lần mỗi máy → token Ed25519 sống 12 giờ gắn mã máy băm; trả `khoaMa` (AES-256) cho người hợp lệ.
- Phần mềm: **bắt buộc online mỗi lần mở**, kiểm tra lại mỗi 15 phút; bị khoá / thu hồi / vượt máy → đóng. Token & khoá giải mã chỉ ở bộ nhớ; refresh token lưu bằng `safeStorage`. Chống lùi đồng hồ.
- Mã nguồn `js/**` mã hoá AES-256-GCM khi đóng gói, giải mã qua IPC sau khi có giấy phép. Hết hạn dùng thử: chỉ xem, khóa xuất Word. Khách ngoài / dùng thử: dấu tên ở chân trang.
- Thiết lập qua Management API (cần Personal Access Token `sbp_…` nhập bằng `request_credential`): `POST /v1/projects/{ref}/database/query`, `/secrets`, `/functions/deploy?slug=…`, `PATCH /config/auth {"disable_signup":true}`, `GET /api-keys?reveal=true`. Tạo người dùng: `POST {url}/auth/v1/admin/users` (service_role, dùng trong bộ nhớ).
- Khoá anon công khai chỉ an toàn khi mọi bảng bật RLS + không có quyền ghi: luôn chạy "tự tấn công" (`thu-bao-mat/`) sau khi sửa schema.
- Giới hạn nói thẳng: công thức vẫn có thể lấy từ bộ nhớ khi chạy; "bí quyết" thật sự cần tính trên máy chủ. Chưa có: trang web quản trị, ký số .exe, di chuyển dữ liệu localStorage khi đổi nguồn tải trang.
- Nhắc người dùng **thu hồi token Supabase** sau khi thiết lập.
