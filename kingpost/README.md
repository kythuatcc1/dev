# Kingpost – module số 2 phần mềm tính toán CC1

Kiểm tra kingpost (cột chống tạm hố đào top-down) theo TCVN 5575:2024 và TCVN 10304:2025 – Phụ lục A,
chuyển từ file Excel kingpost CC1, lấy số liệu trực tiếp từ ETABS v23.

## Trạng thái
| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | Lõi tính (`js/calc`) + test ghim khớp Excel | ✔ 288/288 dòng khớp Excel (chế độ `excel`); chế độ `tcvn` sửa theo rà soát |
| 2 | Cầu nối ETABS: Group / cột đang chọn, tiết diện, Story, nội lực theo tổ hợp | Chưa làm |
| 3 | Tách `nen-tang/` dùng chung, giao diện, thuyết minh Word | Chưa làm |
| 4 | Đóng gói .exe | Chưa làm |

## Mã
- `js/data/he-so-phi-e.js` – bảng φe (D.3), trích từ Excel.
- `js/calc/on-dinh.js` – φ, c, η, φe, φb, cmax.
- `js/calc/tiet-dien.js` – đặc trưng tiết diện H, 2H, 2H cạnh, nhập tay; xmax/ymax từ W.
- `js/calc/kiem-tra.js` – kiểm tra một mặt cắt (bền, ổn định, độ mảnh giới hạn, cắt); chế độ `excel` / `tcvn`.
- `js/calc/chieu-dai.js` – giai đoạn đào, αε, lε, Ltt (khối D/F/G).
- `js/calc/tinh-tat-ca.js` – nội lực ETABS × tiết diện × giai đoạn × trường hợp lệch tâm → tổng hợp.
- Phân tích Excel, lỗi đã phát hiện, quyết định đã chốt: `docs/01-phan-tich-excel.md`.

## Kiểm thử
```
cd kingpost
node --test tests/*.test.js
python3 -I tools/trich-du-lieu-excel.py <file-kingpost>.xlsm   # trích lại số liệu đối chiếu khi có file Excel mới
```
