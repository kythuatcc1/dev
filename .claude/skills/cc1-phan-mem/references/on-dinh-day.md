# Module 4 – Ổn định đáy hố đào (`on-dinh-day/`, namespace `OD`)

Chuyển từ Excel SAND_BOILING (5 sheet: SAND BOILING 1-1/2-2/2-3, UPHEAVAL, Kt day troi ho dao). File gốc KHÔNG trong Git. Chi tiết: `on-dinh-day/docs/01-phan-tich-excel.md`.

## Bản đồ mã
`js/calc/thuy-luc.js` (dongTham, catSoiEC7, gradientToiHan, terzaghi, bungNen, xoiNgam, heSoDongDeu) · `js/calc/tinh-ung-dung.js` (state → kết quả) ·
`js/hinh.js` (sơ đồ SVG, `svgSangPng`) · `js/bao-cao/thuyet-minh.js` · `js/app.js`. Test: `tests/*.test.js` (22) + `tools/thu-giao-dien.js`.

## Quy ước đã chốt (03/12/2026)
- Cao độ âm dưới mặt đất như Excel. Mặt cắt = số liệu + bật/tắt từng kiểm tra; FS yêu cầu là ô nhập (mặc định theo Excel: EC7 1,35/0,9 = 1,5; gradient 2,0; Terzaghi 1,5; bùng nền 1,2; xói ngầm 1,4).
- Ô D45 Excel (γ phần đất trên MNN hạ = γ') được SỬA (dùng γ tự nhiên); `cheDo: 'excel'` tái hiện file. Ghi "Eurocode 7", không phải "Eurocode 2".
- Ví dụ ảnh người dùng: F bùng nền = 1,135 < 1,2 → KHÔNG ĐẠT (ảnh ghi "đảm bảo" – FS yêu cầu do người dùng quyết).
- Cu = D60/D10 có hàm nhưng chưa lên giao diện (chưa có ngưỡng).

## Cạm bẫy
- Sơ đồ đặt ở vùng `ketQua` của trang để vẽ lại khi gõ số (vùng `nhap` chỉ vẽ lại khi `data-ve-lai`).
- Bảng thông số Word (`bangThongSo`) cột kết luận rộng 650 twip: "FAIL" bị bẻ dòng → dùng `ketLuan()` (số đỏ + "KHÔNG ĐẠT" ở cột ngưỡng), không sửa nen-tang vì làm đổi Word kingpost.
- Lưới thấm (Nf, Ne, n) nhập tay như Excel; không tự dựng.
