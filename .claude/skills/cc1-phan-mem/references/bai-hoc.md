# Nhật ký bài học (tự cập nhật – mới nhất ở trên)

Cách ghi: `- <ngày> | <tình huống> | <bài học / cách đúng>`.

- 2026-12-02 | Kiểm tra Excel tường vây theo TCVN 5574:2018 | tải bản gốc (curl PDF → pdftotext) rồi đối chiếu từng công thức; so công thức theo CỘT giữa các dòng (openpyxl, thay số dòng bằng #) – tìm ra dòng 99+ còn công thức cũ; LibreOffice tính lại để loại trừ cache cũ. Module mới: `tuong-vay/` (module 3), kho ở nhánh Kingpost (nhánh được giao có thể không chứa mã – kiểm tra `git branch -a` trước khi hỏi người dùng).
- 2026-12-02 | Cầu nối mới | dotnet cài bằng dotnet-install.sh vào thư mục tạm; biên dịch + thử với ETABS giả (thêm cPierLabel, PierForce vào gia-lap); PLAXIS: Python plxscripting (Nx2D, Q2D, M2D, getresults(..., 'node')) thử bằng plxscripting giả; chưa thử PLAXIS / ETABS thật.

- 2026-11-30 | Kingpost bước 3: tách nền tảng | tạo nen-tang/ cho module mới trước, CHƯA chuyển module 1 (đổi đường dẫn = đổi cả cách đóng gói / vỏ Electron) – làm cùng bước vỏ Electron chung với so Word từng byte; hàm Word chép NGUYÊN để sau này thay được.
- 2026-11-30 | Kingpost: xem thuyết minh / giao diện bằng ảnh trước khi báo | lần đầu luôn có lỗi trình bày (bìa lặp chữ, bảng xuống dòng, cột hẹp, nhãn ✓ lặp do CSS ::before) – render PDF/ảnh và sửa trước khi gửi.
- 2026-11-30 | Kingpost: cầu nối chạy được trên ETABS thật nhưng lõi tính lỗi khi đưa số liệu thật vào (chế độ tcvn đòi tdAlpha mà test luôn truyền sẵn) | sau mỗi lần người dùng gửi số liệu thật: chạy TOÀN BỘ chuỗi tính với số liệu đó (giữ ngoài Git nếu có thông tin cá nhân), thêm test cho đúng đường đi đó.
- 2026-11-30 | Kingpost: chạy tay cầu nối trên máy thật báo UnauthorizedAccess ghi vào C:\Program Files\…\ETABS 23 | KetNoi.Mo đổi thư mục làm việc sang thư mục ETABS → mọi đường dẫn tương đối phải đổi sang tuyệt đối ngay đầu Main; in màn hình trước, ghi file sau (có chỗ dự phòng); thử giả lập trên Linux không lộ lỗi quyền → test phải kiểm VỊ TRÍ file.
- 2026-11-30 | Kingpost: người dùng gửi PDF TCVN 5575:2024 | đọc từng bảng bằng Read (pages) và render ảnh khi ký hiệu Hy Lạp mất; ghim cả bảng tiêu chuẩn (D.1) vào test thay vì vài điểm – phát hiện thêm lệch nhỏ (giới hạn 7,6/λ̄² áp dụng cả tại 3,8).
- 2026-11-30 | Kingpost: thêm lệnh cầu nối cho module mới | thêm file lệnh riêng + phần giả lập riêng (partial class), không sửa logic cũ; dựng ETABS giả lập từ chính số liệu Excel để thử đầu-cuối; luôn chạy lại thu-cau-noi.js của module cũ.
- 2026-11-30 | Kingpost: rà soát Excel theo trí nhớ SNiP cũ đã nêu nhầm "thiếu γc = 3", "c ≥ 0,3 không có" | trước khi kết luận sai tiêu chuẩn, tra bản gốc: SP 16.13330.2017 và SP 24.13330 (RTF trên polus-user-doc.readthedocs.io, curl tải được); công thức nằm ở ảnh → `soffice --convert-to html` rồi `montage` ảnh để đọc.
- 2026-11-30 | Kingpost: viết lại công thức Excel bằng Python độc lập trước, khớp 288/288 dòng rồi mới đo ảnh hưởng từng lỗi | cách này cho số liệu cụ thể khi báo lỗi và thành test ghim cho bản JS.
- 2026-11-30 | Skill nằm trên nhánh khác (MongCauThap) nên không thấy khi bắt đầu | người dùng nhắc "xem skill trên GitHub": `git ls-remote` + đọc `.claude/skills` của mọi nhánh trước khi hỏi kiến trúc.
- 2026-11-30 | Người dùng nói "bản này chỉ để test, không lưu phiên bản" | làm trong git worktree riêng, không commit / push; nói rõ các commit đã đẩy trước đó.
- 2026-11-30 | Công cụ đọc web của subagent bị chặn nhiều host | thử curl từ Bash trước, thường tải được PDF tiêu chuẩn.
- 2026-11-30 | Test Electron với máy chủ giả bị "race" (đổi trạng thái sau khi app đã mở) | đặt trạng thái máy chủ TRƯỚC khi mở app; cắt kết nối keep-alive khi giả lập mất mạng.
- 2026-11-30 | Test dọn file cấu hình bằng `rm` đã xoá `giay-phep-khoa.json` được commit | script test nên sao lưu / khôi phục thay vì xoá file thuộc kho.
- 2026-11-29 | Tự chụp ETABS vòng 1 đoán sai tên menu | luôn thiết kế lệnh "thăm dò + nhật ký" trước; sửa theo nhật ký thật của người dùng; không phóng to MDI khung nhìn.
- 2026-11-28 | Chuyển tấm đài ETABS lên đỉnh đài | thay đổi mô hình phải kèm: test hình học, mô phỏng cập nhật file cũ, so Word giải tích byte-identical, và hỏi lại phần mô tả / hình để sửa sau.
- 2026-11-27 | Giới hạn chuyển vị đài cao không có số cố định trong TCVN 10304:2025 (A.3: do thiết kế chọn; 11.13 là chuyển dịch nền) | hỏi người dùng giá trị; người dùng chốt 38 mm.
- 2026-11-27 | Người dùng yêu cầu font gốc, đài 3 cọc tối ưu | hỏi đến khi rõ rồi mới làm; mặc định không đổi hành vi cũ.
- 2026-11-26 | Làm thêm lò xo ma sát khi người dùng chỉ hỏi | "chỉ hỏi" = không sửa phần mềm; hoàn tác ngay.

- 2026-11-30 | Kingpost: vỏ chung + thuyết minh theo mẫu thẩm tra | vỏ Electron chung ở nen-tang/desktop (chọn module, cầu nối + giấy phép dùng lại của mong-cau-thap/desktop); đóng gói: `cd nen-tang/desktop && npm i && node dong-goi.js` (supabase-config.json lấy anon key qua Management API, đã gitignore); thử bằng `npm run thu-vo` (Electron + ETABS giả). Nút ETABS dùng CC1.etabs (nen-tang/js/etabs-ui.js), toHop ['*'] = mọi tổ hợp. Thuyết minh kingpost theo mẫu MD3-1: đề mục đánh số 1./1.1., phần khổ ngang, hình lưu IndexedDB (KP.hinh); word.js thêm tieuDeSo, cacPhan, moTa (không đổi đường mặc định).
- 2026-11-30 | Kingpost: xuất Excel có công thức | kingpost/js/xuat/excel.js (ExcelJS vendor ở nen-tang/vendor) – toàn bộ kiểm tra TCVN là công thức sống (tên vùng TD_*, KT_*, GDS_*); hàm mới phải ghi `_xlfn.MAXIFS` (không thì LibreOffice/Excel báo #NAME?). Kiểm chứng: mở bằng `soffice --convert-to xlsx` rồi so 4066 dòng với JS (sai số 1e-15). Chỉ xuất theo phương pháp tcvn.
- 2026-12-03 | Module ổn định đáy hố đào từ Excel SAND_BOILING (xls, nhiều sheet ẩn) | đọc .xls bằng `soffice --convert-to xlsx` + openpyxl (liệt kê CẢ sheet ẩn – bộ tính cả dự án nằm trong đó); trích đúng ô, ghim vào `tests/excel-tham-chieu.json`; ảnh người dùng gửi cũng là ca test (F = 1,135). Người dùng cho phép sửa lỗi Excel (ô D45) → giữ chế độ `excel` để đối chiếu.
- 2026-12-03 | Xem ảnh chụp mới thấy sơ đồ ở trang nhập không vẽ lại khi gõ; nhãn SVG chồng nhau; bảng thông số Word bẻ "FAIL" | luôn tự chụp UI sau khi NHẬP số (không chỉ trạng thái mặc định) và dựng Word → PDF → ảnh trước khi báo xong; hình phụ thuộc số liệu đặt ở vùng ketQua.

- 2026-12-03: người dùng sửa hướng: không làm module lẻ mà một phần mềm nhiều bài theo biện pháp (CC1 Hầm). Bài học: khi yêu cầu có vẻ "thêm module", hỏi lại luồng tổng thể trước; module mới nên tách lõi + UI + Word + Excel dùng lại được để cắm vào host. Xem `references/ham.md`.

Phiên bản skill: 2026-12-04
- 2026-12-04 (Hầm/TTGH2): người dùng chốt mặc định chế độ "hiệu chỉnh" và ψs "theo TCVN 5574:2018". Tra bản scan: 8.2.2.3.4 (175)(176) ψs = 1 − 0,8·Mcrc/M; 8.2.2.3.1 cho phép lấy ψs = 1, nếu không đạt (153) mới tính lại theo (176). Đã làm đúng thứ tự đó trong `ttgh2.nut` (hiệu chỉnh); chế độ Excel giữ ψs = 1. Mẹo: PDF scan không có text – render trang bằng pdftoppm rồi đọc ảnh (trang PDF ≈ số trang in − 2).
