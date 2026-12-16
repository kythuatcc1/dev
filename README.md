# Sổ Dự Án

Web app ghi các dự án thiết kế, các đợt thanh toán, số tiền đã nhận và số còn lại. Chạy trên iPhone bằng Safari, thêm vào màn hình chính như một app.

- Một tệp `index.html`, không cần build.
- Dữ liệu lưu trên Supabase (dự án `So Du An`), mỗi tài khoản chỉ đọc ghi dữ liệu của mình (Row Level Security).
- Tạm thời mở app là dùng ngay, không cần tạo tài khoản (phiên ẩn danh của Supabase). Dữ liệu gắn với trình duyệt đó: xoá dữ liệu Safari hoặc đổi máy là mất. Muốn giữ lâu dài thì vào **Sao lưu và tài khoản** để gắn số điện thoại và mật khẩu, dữ liệu đang có được giữ nguyên.
- Vẫn có thể đăng nhập bằng số điện thoại và mật khẩu, không gửi SMS.

## Cài đặt một lần

1. Supabase → dự án **So Du An** → Authentication → Sign In / Providers → bật **Allow anonymous sign-ins** → Save.
2. Cũng ở trang đó, mục Email → tắt **Confirm email** → Save (cần cho việc gắn hoặc tạo tài khoản bằng số điện thoại).
3. GitHub → repo này → Settings → Pages → Source: *Deploy from a branch* → Branch: `SO-DU-AN`, thư mục `/ (root)` → Save.
4. Mở `https://kythuatcc1.github.io/dev/` trên iPhone bằng Safari → Chia sẻ → Thêm vào MH chính. Mở app từ màn hình chính là dùng được ngay.

Lưu ý trên iPhone: app mở từ màn hình chính có bộ nhớ riêng, khác với tab Safari. Dữ liệu nhập ở tab Safari sẽ không hiện trong app ở màn hình chính, trừ khi gắn số điện thoại rồi đăng nhập.

## Cơ sở dữ liệu

| Bảng | Nội dung |
|---|---|
| `projects` | Dự án: tên, chủ đầu tư, giá trị hợp đồng (đồng), VAT, ngày ký, trạng thái |
| `installments` | Đợt thanh toán: `kind` = `pct` (% giá trị hợp đồng) hoặc `amt` (số tiền), hạn |
| `receipts` | Các lần nhận tiền của từng đợt |

App gọi hai hàm: `get_projects()` đọc toàn bộ dữ liệu của người đang đăng nhập, `save_project(p jsonb)` lưu một dự án cùng các đợt và lần nhận tiền trong một giao dịch.

Khoá `SUPA_KEY` trong `index.html` là khoá publishable, được phép để công khai. Dữ liệu được bảo vệ bằng RLS.
