# CC1 Scaffold - plugin AutoCAD (Giai đoạn 2)

## Cài đặt
1. Chép thư mục `dist/CC1Scaffold.bundle` vào `%APPDATA%\Autodesk\ApplicationPlugins\`.
2. Khởi động lại AutoCAD (2025 trở lên). Nếu AutoCAD hỏi tin cậy, chọn "Always load".
3. Không thấy lệnh: gõ `NETLOAD` và chọn `...\Contents\2025\CC1Scaffold.dll` (hoặc 2026 / 2027 theo bản AutoCAD).

## Lệnh
| Lệnh | Việc làm |
|---|---|
| `CC1LIB` | Nạp toàn bộ block thư viện CC1 vào bản vẽ |
| `CC1MB` | Rải mặt bằng Ringlock: chọn polyline kín, chọn cột/vách cần né (nếu có), nhập góc lưới, các bước cột, căn lưới |

`CC1MB` đặt dĩa nút (`RL_P_ROSETTE`) tại mỗi giao điểm lưới và giằng ngang (`RL_P_LEDGER_*`) giữa các nút. Layer: `!CC1 RL COT`, `!CC1 RL NGANG`. Một lần rải là một bước UNDO.

## Giới hạn hiện tại
- Chỉ Ringlock, chỉ mặt bằng, chưa có chéo, ván, xà gồ, thống kê vào bảng.
- Phần dư tự được lấp bằng bước nhỏ hơn (lớn trước, nhỏ sau, ít mảnh nhất). Chỉ còn dư khi phần dư nhỏ hơn 300 mm hoặc không chia hết cho 300 (lệnh báo số dư để xử lý bằng jack/ván).
- Bước cột: 1200 / 900 / 600 / 300. Giằng 300 là block do tôi **tổng hợp** từ giằng 600 (rút ngắn), thư viện gốc chưa có, cần kiểm tra bằng mắt.
- Cột/vách cần né là polyline; cột nằm giữa hai nút vẫn làm bỏ các nút/giằng chạm vào nó.

## Phát triển
```bash
dotnet test tests/CC1Scaffold.Tests        # kiểm tra thuật toán rải (không cần AutoCAD)
./build-bundle.sh                          # đóng gói cho 2025/2026/2027
```
`src/CC1Scaffold.Core` là thuật toán thuần (không phụ thuộc AutoCAD), `src/CC1Scaffold.Acad` là phần lệnh AutoCAD, `src/CC1Scaffold.Cli` dùng để thử ngoài AutoCAD.
