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

## Đồng bộ 2 chiều
Mỗi đối tượng CAD dựng bằng Assign (hoặc nhập từ ETABS) được **liên kết** với đối tượng ETABS; bảng liên kết nằm trong file DWG (Xrecord `CADTOETABS_LINKS`), kèm hình học lần đồng bộ cuối.

| Lệnh | Tác dụng |
|---|---|
| `CE_DONGBO` | 2 chiều: CAD đổi → dựng lại đối tượng ETABS (giữ tên, tải phân bố đều toàn dài); ETABS đổi → sửa hình CAD; sửa cả hai → CAD thắng |
| `CE_DAY` / `CE_LAY` | Một chiều CAD→ETABS / ETABS→CAD |
| `CE_NHAP` | Vẽ vào CAD các cột, dầm, vách, sàn có sẵn của tầng đang chọn (layer `ETABS_*`) và liên kết |
| `CE_XOALK` | Huỷ liên kết |
| Loại đồng bộ | Tick Cột / Vách / Dầm / Sàn / Lò xo: chỉ các loại được tick mới đồng bộ, tự dựng, nhập từ ETABS |
| Hatch / Solid / Block | Cột, vách vẽ bằng hatch, solid, block hoặc polyline kín đều đọc được. Vách dạng vùng chữ nhật = 1 vách theo đường tim; từ ETABS về CAD, cột và vách vẽ thành hatch đặc |
| Tự dựng | Điền tên layer cho cột/dầm/vách/sàn/lò xo rồi tick "Vẽ thêm trong CAD → tự dựng": đối tượng mới vẽ/copy trên layer đó tự được tạo ở tầng đang chọn (đúng hình dạng; layer lạ bị bỏ qua) |
| Tự đẩy | Tick ở bảng: sau mỗi lệnh sửa bản vẽ, đối tượng bị sửa tự cập nhật sang ETABS |

Giới hạn: ETABS không phát sự kiện nên chiều ETABS→CAD chạy khi bấm nút; đổi tiết diện / vật liệu trong ETABS không kéo về CAD; tải phân bố không phải kiểu "đều, toàn chiều dài, hướng trọng lực" sẽ không được giữ khi dựng lại dầm; sàn/vách dựng lại không giữ tải mặt.

## Tự cập nhật & Undo/Redo
Sau mỗi lệnh CAD, plugin so hình học các đối tượng đã liên kết với lần chụp trước (không dựa vào sự kiện AutoCAD) và đẩy phần thay đổi sang ETABS. Đối tượng bị xoá được ghi vào bảng liên kết ("tombstone", lưu trong DWG, kèm tải phân bố); nếu đối tượng xuất hiện lại cùng Handle (Undo/Redo) thì được dựng lại trong ETABS với tên cũ và tải cũ.

## Quy ước
- Đơn vị ETABS được đặt về kN-m. "1 đơn vị CAD = m": bản vẽ mm → `0.001`.
- Cột `b × h`: b theo trục X, h theo trục Y khi góc 0 (b = T2, h = T3).
- Polyline có cung tròn được thay bằng dây cung (có cảnh báo).
- Tải phân bố hướng theo trọng lực (Gravity); load pattern tạo mới kiểu Dead nếu chưa có.

## Trạng thái kiểm thử
- Đã test (44 test): logic dựng cột/vách/dầm/sàn/lò xo/tải với ETABS giả; build được cả hai nền.
- **Chưa chạy với AutoCAD và ETABS thật** (môi trường dựng là Linux). Chữ ký vài hàm ETABS API (tham số tuỳ chọn, mã enum) viết theo tài liệu CSI; nếu lỗi, chạy `CE_THAMDO` và gửi nhật ký để chỉnh.

## Bản chỉ có giao diện WebView2
`dotnet build src/CadToEtabs.AutoCad -c Release -p:WebOnly=true` → `CadToEtabsWeb.dll` (không có bảng WPF / WinForms). Bản đóng gói sẵn: `phat-hanh-web/CadToEtabs-Web.zip`.

## Tên dầm theo bản vẽ CAD → ETABS → Excel thép dầm

- `CE_TENDAM`: chọn text tên dầm đặt song song cạnh dầm → gán tên, Nhịp (thứ tự nhịp trong dầm liên tục), STT (thứ tự sắp xếp trong tầng) cho dầm đã liên kết, đưa vào ETABS (group `CAD-<tên>`).
- `CE_TENDAM_ETABS`: đưa lại tên vào ETABS. `CE_TENDAM_LAY`: lấy tên từ group `CAD-<tên>` của ETABS về CAD (đánh lại Nhịp / STT), tuỳ chọn ghi text tên CAD (layer `CE-TENDAM`, 1 text/dầm liên tục) hoặc Label ETABS (layer `CE-LABEL-ETABS`, 1 text/nhịp) song song dầm. `CE_XUATTEN` / `CE_NHAPTEN`: xuất / nạp bảng CSV (Story, Label, UniqueName, TenDamCAD, STT, Nhip, Section, L_m) để gán nhanh trong Excel.
- Excel kiểm tra thép dầm: xem `excel-ten-dam/` (module VBA `modTenDamCAD.bas`, script `etabs_tendam.py`).
