# Sổ Dự Án

Web app ghi các dự án thiết kế, các đợt thanh toán, số tiền đã nhận và số còn lại. Chạy trên iPhone bằng Safari, thêm vào màn hình chính như một app.

- Một tệp `index.html`, không cần build.
- Dữ liệu lưu trên Supabase (dự án `So Du An`), mỗi tài khoản chỉ đọc ghi dữ liệu của mình (Row Level Security).
- Đăng nhập bằng số điện thoại và mật khẩu, không gửi SMS.

## Cài đặt một lần

1. Supabase → dự án **So Du An** → Authentication → Sign In / Providers → Email → tắt **Confirm email** → Save.
2. GitHub → repo này → Settings → Pages → Source: *Deploy from a branch* → Branch: `SO-DU-AN`, thư mục `/ (root)` → Save.
3. Mở `https://kythuatcc1.github.io/dev/` trên iPhone bằng Safari → Chia sẻ → Thêm vào MH chính.
4. Bấm **Tạo tài khoản**, nhập số điện thoại và mật khẩu.

Sau khi tạo xong tài khoản của mình, có thể tắt **Allow new users to sign up** trong Supabase (Authentication → Sign In / Providers) để không ai khác tạo được tài khoản.

## Cơ sở dữ liệu

| Bảng | Nội dung |
|---|---|
| `projects` | Dự án: tên, chủ đầu tư, giá trị hợp đồng (đồng), VAT, ngày ký, trạng thái |
| `installments` | Đợt thanh toán: `kind` = `pct` (% giá trị hợp đồng) hoặc `amt` (số tiền), hạn |
| `receipts` | Các lần nhận tiền của từng đợt |

App gọi hai hàm: `get_projects()` đọc toàn bộ dữ liệu của người đang đăng nhập, `save_project(p jsonb)` lưu một dự án cùng các đợt và lần nhận tiền trong một giao dịch.

Khoá `SUPA_KEY` trong `index.html` là khoá publishable, được phép để công khai. Dữ liệu được bảo vệ bằng RLS.
