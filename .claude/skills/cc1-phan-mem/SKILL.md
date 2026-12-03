---
name: cc1-phan-mem
description: Quy trình và kiến trúc làm phần mềm tính toán kết cấu / hồ sơ cho CC1 (app web + Electron .exe, thuyết minh Word, cầu nối ETABS, đăng nhập Supabase). Dùng khi tạo module tính toán mới, sửa module "Móng cẩu tháp", đóng gói .exe, thêm bảo mật / giấy phép, hoặc gộp các module thành một phần mềm duy nhất. Tự cập nhật sau mỗi lần làm việc.
---

# CC1 – làm phần mềm tính toán theo module

## Bức tranh lớn
Mục tiêu dài hạn: **một phần mềm CC1 duy nhất** gồm nhiều **module tính toán** (mỗi module = một bài toán, ví dụ móng cẩu tháp, các module sau do người dùng giao).
**Móng cẩu tháp (`mong-cau-thap/`) là module số 1 và là mẫu tham chiếu** – xem `references/mong-cau-thap.md`.
Mỗi việc mới, tự hỏi: phần nào thuộc **nền tảng dùng chung** (đăng nhập / giấy phép, vỏ Electron, bộ xuất Word, giao diện CC1, lưu dự án) và phần nào thuộc **riêng module** (công thức, nhập liệu, thuyết minh). Không sao chép nền tảng vào module; không đặt logic của module vào nền tảng. Chi tiết: `references/kien-truc-module.md`.

## Cách làm việc với người dùng (rút từ thực tế)
- Nói tiếng Việt, gọn, đúng số liệu. Việc lớn: **hỏi cho tới khi rõ** (AskUserQuestion, nêu lựa chọn khuyến nghị) rồi mới làm; việc rõ thì làm luôn.
- Người dùng nói "chỉ hỏi / không sửa phần mềm" thì **không đụng mã**. Nói "bản này chỉ để test, không lưu phiên bản" thì làm trong bản sao riêng (git worktree), không commit / không push.
- Hình thức quan trọng: người dùng xem ảnh chụp, gửi file .exe. Luôn **tự chụp màn hình kiểm tra** giao diện / Word trước khi báo xong, rồi gửi ảnh / file bằng SendUserFile.
- Không bịa tiêu chuẩn / số liệu: tra nguồn thật (TCVN, catalogue). Không tra được thì nói rõ "chưa kiểm chứng" và nhờ người dùng gửi tài liệu. Giá trị do thiết kế chọn (ví dụ [Δ]) thì hỏi.
- Báo cáo thẳng: nói rõ cái gì **đã thử với dữ liệu thật**, cái gì chỉ thử giả lập (ETABS thật, Supabase thật, Windows thật). Liệt kê việc người dùng phải làm tiếp.
- Thông tin bí mật (token, khoá service_role, khoá ký): chỉ qua `request_credential`; dùng trong bộ nhớ, không ghi vào mã / Git / chat; nhắc người dùng thu hồi token sau khi xong.

## Quy trình chuẩn cho mỗi thay đổi
1. Đọc mã liên quan, hiểu hiện trạng (đừng đoán). 2. Hỏi / chốt phạm vi. 3. Sửa nhỏ, có test. 4. `node --test tests/*.test.js` (+ bộ thử cầu nối / giấy phép nếu đụng tới). 5. Kiểm tra bằng Playwright + chụp ảnh. 6. **Nếu có thuyết minh Word: so byte với bản trước cho các trường hợp không được đổi** (`references/quy-trinh-va-kiem-thu.md`). 7. Cập nhật tài liệu (`docs/`, README). 8. Commit (kèm dòng Co-Authored-By / Claude-Session theo system-reminder) và push đúng nhánh được giao. 9. Đóng gói .exe khi người dùng cần chạy thử, kiểm tra nội dung gói, gửi file. 10. **Ghi bài học** (mục dưới).

## Kỷ luật kỹ thuật
- Mã tính toán là hàm thuần (`js/calc/*`), không đụng giao diện; giao diện đọc kết quả. Số liệu đối chiếu Excel gốc được ghim trong test – sửa công thức phải giữ khớp Excel trừ khi người dùng quyết định khác (ghi rõ trong `ghiChu`).
- Thuyết minh Word: chỉ đổi phần người dùng cho phép; phần còn lại giữ **giống hệt từng byte**.
- Thay đổi cho một trường hợp (ví dụ đài vát) phải bọc điều kiện để trường hợp cũ không đổi.
- Việc dài / nặng: chạy nền, báo tiến độ ngắn; không im lặng quá lâu.

## Tự cập nhật (quan trọng)
Sau **mỗi** lần dùng skill này (xong một yêu cầu, hoặc gặp lỗi / hiểu lầm đáng nhớ):
1. Thêm 1–3 dòng vào `references/bai-hoc.md` (ngày, tình huống, bài học, cách làm đúng). Ghi cả điều người dùng sửa / từ chối.
2. Nếu một bài học **lặp lại ≥ 2 lần** hoặc là quy tắc chung → nâng lên `SKILL.md` (mục phù hợp), xoá dòng cũ trùng ý. Giữ `SKILL.md` ≤ ~120 dòng; chi tiết dài chuyển sang `references/`.
3. Khi thêm module mới: tạo `references/<ten-module>.md` (bản đồ file, công thức, cạm bẫy) và cập nhật danh sách module ở `references/kien-truc-module.md`.
4. Khi sửa nền tảng dùng chung: cập nhật `references/kien-truc-module.md` + chạy lại test của **mọi** module.
5. Cuối `bai-hoc.md` giữ dòng "Phiên bản skill: <ngày>"; mỗi lần cập nhật đổi ngày.
Mục đích: lần sau làm nhanh hơn, ít sai hơn – không chép nguyên lịch sử trò chuyện.

## Tệp tham chiếu
- `references/kien-truc-module.md` – hợp đồng module, nền tảng dùng chung, cách gộp thành một phần mềm.
- `references/mong-cau-thap.md` – module số 1: bản đồ mã, tính toán, ETABS, thuyết minh, cạm bẫy.
- `references/ham.md` – CC1 Hầm: phần mềm nhiều bài theo biện pháp (host + hợp đồng bài).
- `references/kingpost.md` – module số 2 (kingpost): bản đồ mã, quy ước đã chốt, cạm bẫy.
- `references/on-dinh-day.md` – module số 4 (ổn định đáy hố đào): bản đồ mã, quy ước đã chốt, cạm bẫy.
- `references/quy-trinh-va-kiem-thu.md` – lệnh kiểm thử, so Word, đóng gói, git, gửi file.
- `references/bao-mat-supabase.md` – đăng nhập, giấy phép ký số, mã hoá mã nguồn, quản trị.
- `references/bai-hoc.md` – nhật ký bài học (tự cập nhật).
