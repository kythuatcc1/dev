# CAD → ETABS

Plugin AutoCAD (.NET) dựng mô hình ETABS trực tiếp từ bản vẽ CAD: chọn đối tượng → bấm **Assign** → ETABS tạo cột / vách / dầm / sàn / lò xo điểm / tải phân bố.

## Cấu trúc
- `src/CadToEtabs.Core` – logic thuần (netstandard2.0): hình học, `ModelBuilder`, cầu nối ETABS COM (late-binding, **không cần ETABSv1.dll khi build**).
- `src/CadToEtabs.AutoCad` – plugin AutoCAD: bảng điều khiển + lệnh. Đa nền: `net48` (AutoCAD 2022–2024), `net8.0-windows` (AutoCAD 2025–2026), `net10.0-windows` (AutoCAD 2027).
- `tests/CadToEtabs.Tests` – test với ETABS giả (`dotnet test`).

## Build
```bash
dotnet build -c Release src/CadToEtabs.AutoCad
```
DLL ra ở `src/CadToEtabs.AutoCad/bin/Release/<net48|net8.0-windows>/` (cần cả `CadToEtabs.dll` và `CadToEtabs.Core.dll`).

## Dùng
1. Mở ETABS và mở mô hình; mở AutoCAD và bản vẽ.
2. Trong AutoCAD: `NETLOAD` → chọn `CadToEtabs.dll`. Gõ `CETABS` mở bảng.
3. Bấm **Kết nối ETABS / làm mới** → nạp tầng, vật liệu, Point Spring. Chọn tầng (cao độ tự đọc), nhập H tầng, tiết diện.
4. Bấm Assign cạnh từng loại, chọn đối tượng trong CAD:

| Nút | Lệnh | Đối tượng CAD | Kết quả trong ETABS |
|---|---|---|---|
| Cột | `CE_COT` | polyline kín (chữ nhật), circle, block, point | Frame đứng từ (cao độ − H) đến cao độ; kích thước & góc xoay lấy từ hình |
| Vách | `CE_VACH` | line / polyline | Area đứng, dày t |
| Dầm | `CE_DAM` | line / polyline | Frame nằm ngang tại cao độ tầng (mỗi đoạn một dầm) |
| Sàn | `CE_SAN` | polyline kín | Area ngang tại cao độ tầng |
| Lò xo | `CE_LOXO` | point / circle / block / polyline kín | Point + Point Spring |
| Tải | `CE_TAI` | line / polyline trùng dầm đã dựng | Add / Replace / Delete tải phân bố = giá trị × chiều cao × hệ số |

`CE_THAMDO` ghi nhật ký mọi lời gọi ETABS API ra `%TEMP%\CadToEtabs-nhatky.txt`.

## Quy ước
- Đơn vị ETABS được đặt về kN-m. "1 đơn vị CAD = m": bản vẽ mm → `0.001`.
- Cột `b × h`: b theo trục X, h theo trục Y khi góc 0 (b = T2, h = T3).
- Polyline có cung tròn được thay bằng dây cung (có cảnh báo).
- Tải phân bố hướng theo trọng lực (Gravity); load pattern tạo mới kiểu Dead nếu chưa có.

## Trạng thái kiểm thử
- Đã test (11 test): logic dựng cột/vách/dầm/sàn/lò xo/tải với ETABS giả; build được cả hai nền.
- **Chưa chạy với AutoCAD và ETABS thật** (môi trường dựng là Linux). Chữ ký vài hàm ETABS API (tham số tuỳ chọn, mã enum) viết theo tài liệu CSI; nếu lỗi, chạy `CE_THAMDO` và gửi nhật ký để chỉnh.
