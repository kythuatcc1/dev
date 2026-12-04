# CC1 Hầm – môi trường dữ liệu chung (thiết kế, chờ duyệt)

## Yêu cầu đã chốt
- Một dự án lưu trên máy chủ (Supabase); nhiều tài khoản cùng mở.
- Mỗi tài khoản kiểm tra một bước bất kỳ và ghi kết quả vào dự án; **ai cũng được ghi, có lịch sử**; người làm xong là tính luôn (không qua bước duyệt).
- Kết quả chung (bảng Tổng hợp, Word, Excel) luôn tính từ dữ liệu mới nhất của mọi bước.

## Mô hình dữ liệu
Tách dữ liệu dự án thành **các ngăn độc lập** để hai người làm hai bước khác nhau không ghi đè nhau:

| Ngăn (`khoa`) | Nội dung |
|---|---|
| `thong-tin` | tên dự án, chủ đầu tư, loại hầm (biện pháp) |
| `chung` | số liệu chung (bước 1) |
| `bai.<id>` | số liệu nhập của từng bài (`ea-san`, `plaxis-tuong`, `ttgh2-dam`…) |
| `buoc-ngoai.<id>` | kết luận ghi tay của các bước chưa gộp |

Kết quả tính (đạt / không đạt, hệ số sử dụng) **không lưu**: tính lại từ số liệu nhập trên máy mỗi người, nên không lệch giữa người với người; chỉ lưu "ảnh chụp tóm tắt" khi một người bấm **Ghi kết quả bước** để màn Tổng hợp của người khác thấy được cả khi họ chưa mở bước đó.

Bảng Supabase (mọi bảng bật RLS + FORCE RLS, anon không có quyền):
- `du_an(id, ten, don_vi_id, tao_boi, tao_luc)`
- `du_an_thanh_vien(du_an_id, nguoi_dung_id, vai_tro)` – vai trò: `chu` (mời / xoá thành viên, xoá dự án), `thanh-vien` (đọc + ghi mọi ngăn).
- `du_an_ngan(du_an_id, khoa, du_lieu jsonb, phien_ban int, sua_boi, sua_luc)` – khoá chính (du_an_id, khoa).
- `du_an_lich_su(id, du_an_id, khoa, du_lieu jsonb, phien_ban, sua_boi, sua_luc, ghi_chu)` – mỗi lần ghi thêm một dòng (trigger); khôi phục = ghi lại bản cũ thành phiên bản mới.
- `du_an_ket_qua(du_an_id, buoc_id, dat bool|null, tom_tat jsonb, tinh_boi, tinh_luc)` – ảnh chụp kết quả bước.

Quyền (RLS): đọc / ghi `du_an_ngan`, `du_an_ket_qua` khi `auth.uid()` thuộc `du_an_thanh_vien` của dự án; chỉ `chu` quản lý thành viên. `du_an_lich_su` chỉ đọc (ghi bằng trigger). Thành viên phải thuộc cùng `don_vi` còn hiệu lực (khớp cơ chế giấy phép hiện có).

## Ghi đồng thời
- Ghi theo **ngăn** kèm `phien_ban` đã đọc (khoá lạc quan): nếu người khác đã ghi ngăn đó trước, báo "ngăn X vừa được <tên> sửa lúc <giờ>" và cho chọn: nạp bản mới (mất sửa của mình) hoặc ghi đè (thành phiên bản mới, bản kia vẫn nằm trong lịch sử).
- Hai người sửa hai ngăn khác nhau (hai bước khác nhau) không bao giờ xung đột.
- Cập nhật trực tiếp: đăng ký Supabase Realtime theo `du_an_id`; ngăn nào đổi thì nạp lại và hiện "<tên> vừa cập nhật bước N".

## Phần mềm (phía người dùng)
- Màn **Dự án**: danh sách dự án mình là thành viên, tạo dự án, mời thành viên (email đã có tài khoản).
- Mỗi bước hiện: "Cập nhật lần cuối bởi … lúc …", nút **Lịch sử** (xem / khôi phục), tự lưu sau khi ngừng gõ ~2 giây.
- **Tổng hợp**: bảng các bước với kết quả đã ghi + ai tính + lúc nào; Word / Excel xuất từ dữ liệu chung mới nhất.
- Chế độ ngoại tuyến: vẫn lưu / mở file dự án như hiện nay (không đồng bộ); chỉ đồng bộ khi chọn "Dự án trên máy chủ".

## Lộ trình thực hiện (mỗi bước dừng để duyệt)
1. Lược đồ + RLS + trigger lịch sử, chạy thử tấn công bằng khoá anon (không đụng bảng giấy phép hiện có).
2. Lớp `HAM.maychu` (đọc / ghi ngăn, khoá lạc quan, lịch sử) + test với Supabase thật.
3. Màn Dự án + tự lưu + hiển thị "ai sửa".
4. Realtime + màn Lịch sử / khôi phục.
5. Tổng hợp từ ảnh chụp kết quả; xuất Word / Excel từ dữ liệu chung.

## Rủi ro nói thẳng
- Đây là thay đổi lớn trên máy chủ thật: em chỉ chạy bước 1 sau khi anh duyệt thiết kế, và sẽ cần token Supabase (nhập qua form, không lưu).
- Công thức vẫn chạy trên máy người dùng; máy chủ chỉ lưu số liệu, không "kiểm tra đúng" thay phần mềm.
- Người có quyền thành viên sửa được số liệu của mọi bước (đúng yêu cầu "ai cũng được ghi"); an toàn dựa vào lịch sử + khôi phục, không phải khoá quyền.
