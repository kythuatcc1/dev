# Nhật ký bài học (tự cập nhật – mới nhất ở trên)

Cách ghi: `- <ngày> | <tình huống> | <bài học / cách đúng>`.

- 2026-11-30 | Người dùng nói "bản này chỉ để test, không lưu phiên bản" | làm trong git worktree riêng, không commit / push; nói rõ các commit đã đẩy trước đó.
- 2026-11-30 | Công cụ đọc web của subagent bị chặn nhiều host | thử curl từ Bash trước, thường tải được PDF tiêu chuẩn.
- 2026-11-30 | Test Electron với máy chủ giả bị "race" (đổi trạng thái sau khi app đã mở) | đặt trạng thái máy chủ TRƯỚC khi mở app; cắt kết nối keep-alive khi giả lập mất mạng.
- 2026-11-30 | Test dọn file cấu hình bằng `rm` đã xoá `giay-phep-khoa.json` được commit | script test nên sao lưu / khôi phục thay vì xoá file thuộc kho.
- 2026-11-29 | Tự chụp ETABS vòng 1 đoán sai tên menu | luôn thiết kế lệnh "thăm dò + nhật ký" trước; sửa theo nhật ký thật của người dùng; không phóng to MDI khung nhìn.
- 2026-11-28 | Chuyển tấm đài ETABS lên đỉnh đài | thay đổi mô hình phải kèm: test hình học, mô phỏng cập nhật file cũ, so Word giải tích byte-identical, và hỏi lại phần mô tả / hình để sửa sau.
- 2026-11-27 | Giới hạn chuyển vị đài cao không có số cố định trong TCVN 10304:2025 (A.3: do thiết kế chọn; 11.13 là chuyển dịch nền) | hỏi người dùng giá trị; người dùng chốt 38 mm.
- 2026-11-27 | Người dùng yêu cầu font gốc, đài 3 cọc tối ưu | hỏi đến khi rõ rồi mới làm; mặc định không đổi hành vi cũ.
- 2026-11-26 | Làm thêm lò xo ma sát khi người dùng chỉ hỏi | "chỉ hỏi" = không sửa phần mềm; hoàn tác ngay.

Phiên bản skill: 2026-11-30
