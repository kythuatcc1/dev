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
- Lưới xếp từ góc của khung bao vùng, nên bờ vùng không chia hết bước sẽ còn dư (lệnh báo số dư).
- Bước cột chỉ có 600 / 900 / 1200 (theo giằng ngang có trong thư viện).
- Cột/vách cần né là polyline; cột nằm giữa hai nút vẫn làm bỏ các nút/giằng chạm vào nó.

## Phát triển
```bash
dotnet test tests/CC1Scaffold.Tests        # kiểm tra thuật toán rải (không cần AutoCAD)
./build-bundle.sh                          # đóng gói cho 2025/2026/2027
```
`src/CC1Scaffold.Core` là thuật toán thuần (không phụ thuộc AutoCAD), `src/CC1Scaffold.Acad` là phần lệnh AutoCAD, `src/CC1Scaffold.Cli` dùng để thử ngoài AutoCAD.
