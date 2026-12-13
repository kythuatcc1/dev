# Thư viện giàn giáo CC1 (Giai đoạn 1)

Tách từ `GianGiaoRinglock.dwg` và `GianGiaoNem.dwg` (đơn vị mm).

- `CC1_Library.dxf`: 46 block tĩnh đặt tên chuẩn. Mở trong AutoCAD rồi `SAVEAS` thành DWG.
- `catalog.json`: danh mục (hệ, loại, mặt đứng/mặt bằng, bbox quanh điểm chèn, tên gốc, độ tin cậy). `mass_kg` và `allowable_load_kN` để trống, chờ số liệu.
- `preview.png`: ảnh xem nhanh. Các block giáo nêm hiện đặc vì hatch được tô đen khi xem trước, trong CAD không bị vậy.

## Quy tắc tên
`<HỆ>_<E|P>_<LOẠI>_<KÍCH THƯỚC>`. Hệ: `RL` Ringlock, `NEM` giáo nêm, `SHORE` cây chống, `FORM` cốp pha. `E` mặt đứng/cắt, `P` mặt bằng.

Điểm chèn giữ nguyên như file gốc (chưa chuẩn hoá). Plugin dùng `bbox_min/bbox_max` trong catalog để đặt đúng.
Cột `confidence = "?"` là tên tôi đoán theo hình dạng, cần xác nhận.

## Tái tạo
Cần LibreDWG (`dwg2dxf`, `dwgread -O json`) rồi chạy `tools/build_library.py`.
