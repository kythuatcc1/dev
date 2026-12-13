# CC1 BPTC - plugin AutoCAD biện pháp giáo chống (bản 0.3)

Bản 0.3 làm lại cách làm việc theo từng phân hệ, giống trình tự phần mềm trong video tham khảo: **vẽ mặt bằng kết cấu chuẩn hoá → rải giáo sàn / dầm theo zone → sửa ô → mặt cắt, thống kê, kiểm tra**. Giữ nguyên thư viện block CC1 (`library/CC1_Library.dxf`) và layer, màu CC1. Phần tính (rải lưới, chọn cột/jack, kiểm tra chịu lực, thống kê) vẫn dùng chung `CC1Scaffold.Core`.

## Cài đặt
1. Đóng AutoCAD, chạy `dist/CC1BPTC-Setup.exe`, bấm **Cài đặt** (không cần quyền quản trị). Bộ cài tự gỡ bản 0.2 (`CC1Scaffold.bundle`).
2. Mở AutoCAD 2025 / 2026 / 2027, chọn "Always load" nếu được hỏi, gõ `CC1BPTC` để mở bảng lệnh.

## Trình tự làm việc
| Phân hệ (thẻ trên bảng) | Lệnh | Việc làm |
|---|---|---|
| Kết cấu | `CC1SAN` | Ô sàn: nhập dày sàn, rồi chọn cách lấy ô: điểm trong / quét vùng / đa giác / 2 góc / chọn polyline có sẵn. Ô nằm trên layer `!CC1 KC SAN D<dày>` |
| | `CC1DAM` | Dầm: nhập kích thước (vd 300x700), vẽ 2 điểm hoặc chọn line/polyline/hình chữ nhật có sẵn. Layer `!CC1 KC DAM` |
| | `CC1ZONE` | Zone: tên + chiều cao tầng H. Đáy ván = H − dày sàn (hoặc − cao dầm) |
| Ringlock / Giáo nêm | `CC1RLSAN`, `CC1NEMSAN` | Rải giáo sàn cho các ô chọn: lưới theo cạnh dài, cách mép 450 (tự chỉnh 400–650 để không phải bỏ giằng), khối giằng chéo A×B ô, chừa lối đi, xà gồ chính/phụ |
| | `CC1RLDAM`, `CC1NEMDAM` | Rải giáo dầm: 2 hàng đối xứng tim dầm (Ringlock 600, nêm 800), bước dọc 1200, cách đầu dầm 200 |
| | `CC1SUAO` | Sửa ô đã rải: bấm vào nút để thêm/bớt cây chống, giằng và xà gồ tự vẽ lại |
| | `CC1XOAGIAO` | Xoá giáo của ô/dầm chọn |
| Xà gồ - ván | (bảng) | Kích thước xà gồ chính/phụ, bước, dày ván, đua |
| Mặt cắt - KL | `CC1MATCAT` | Cắt qua 2 điểm bất kỳ: mỗi ô/dầm bị cắt tự chọn cột, jack theo đáy ván riêng, ghi nhóm A, B, C…, kèm bảng chú thích vật tư |
| | `CC1THONGKE` | Thống kê theo zone + tổng, xuất Excel (.xlsx, có sheet kiểm tra) và CSV, tuỳ chọn chèn bảng vào bản vẽ |
| | `CC1KIEMTRA` | Thuyết minh kiểm tra cây chống từng ô/dầm ra file .txt |
| | `CC1DIMCOT`, `CC1DIMBUOC`, `CC1GHICHU`, `CC1XEM` | Đo cây chống tới mép kết cấu, đo bước, ghi chú có mũi tên, xem thông tin ô |

Nhãn trên mỗi ô ghi hệ giáo, bước, cao độ đáy ván, tổ hợp cột và N/[N] (đỏ nếu không đạt). Cây chống của 2 ô/dầm gần nhau dưới 200 mm được cảnh báo (thường ở góc cột).

## Khác bản 0.2
- 0.2 là các lệnh rời (`CC1BANG`, `CC1MB`, `CC1MC`, `CC1KL`, `CC1KT`) làm trên một polyline. 0.3 làm theo bản vẽ kết cấu: ô sàn, dầm, zone lưu trong bản vẽ, rải giáo cho cả tầng, sửa từng ô, mặt cắt và thống kê đọc lại từ bản vẽ.
- Thêm: giáo dầm, zone theo chiều cao tầng, khối giằng chéo A×B, sửa ô, mặt cắt qua nhiều ô/dầm với cao độ khác nhau, thống kê theo zone ra Excel.
- Bảng lệnh mới 5 thẻ thay cho bảng HTML của 0.2.
- Chưa có: hình 3D.

## Ảnh mẫu
`samples/v03_mat_bang.png`, `samples/v03_mat_cat_1-1.png`, `samples/v03_mat_cat_2-2.png`, `samples/v03_thong_ke.xlsx` (sinh bằng `dotnet run --project src/CC1Scaffold.Cli -- bptc demo.json` rồi `python3 samples/render_bptc.py ../library/CC1_Library.dxf demo.json samples`).

---

# Bản 0.2 (lưu lại để tham khảo)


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

## Cách chia bước (mỗi phương X, Y)
1. **Bước điển hình** = bước lớn nhất trong danh sách bước cho phép (mặc định 1200).
2. Cây chống đầu và cuối **cách mép 300 mm** (nhập được).
3. Phần giữa rải bước điển hình; **các bước cuối dùng giằng nhỏ hơn bước điển hình** (900, 600) cho khít.
4. Nếu không khít được bằng giằng thì (chế độ *Tudong*) **bỏ một tay giằng ở bước cuối**: hai cây chống vẫn đặt nhưng khoảng giữa không có giằng, và khoảng này **nhỏ hơn bước điển hình**.
   Chế độ *Chigiang* không bỏ giằng, chỉ báo phần dư.

5. **Cây chống ngoài cùng luôn có giằng nối với cây kế bên**: khoảng bỏ giằng được lùi vào một bước, không nằm sát mép. Nếu đủ chỗ thì cả hai đầu mút đều có giằng.

Ví dụ bề rộng 5000, điển hình 1200: cây chống ở 300 và 4700, các bước 1200, 1200, **bỏ giằng 1100**, rồi giằng 900.
Vùng rất hẹp chỉ chứa được một giằng (ví dụ 2150) thì giằng đặt ở đầu cuối, khoảng bỏ giằng nằm ở đầu đầu.

## Quy tắc an toàn
- **Mọi cây chống phải thuộc ít nhất một ô tứ giác khép kín** (4 chân, 4 giằng). Cây lẻ, đoạn 2 chân, cụm hình chữ L sẽ bị loại và báo.
- **Hai cây chống không bao giờ gần nhau hơn 600 mm** (bước nhỏ nhất của thư viện). Khoảng bỏ giằng chỉ từ 600 mm trở lên và nhỏ hơn bước điển hình.
- **Cột/vách**: cây chống cách mép cột từ 300 mm trở lên (nhập được), không bao giờ đè lên cột. Quanh cột, thuật toán tự chọn bước nhỏ hơn cho khít.
- Nếu một phương quá hẹp để chia hợp lệ (ví dụ bề rộng 2150 với cách mép 300), lệnh báo rõ và không vẽ phương đó.

## Điểm bắt đầu rải
Lệnh hỏi `Bat dau rai [Goc/Giua/Diem]`:
- **Goc** (mặc định): từ mép trái-dưới, bước điển hình trước, phần xử lý ở đầu cuối.
- **Giua**: đối xứng. Bước điển hình nằm giữa, các bước nhỏ và khoảng bỏ giằng chia ra hai đầu (bước nhỏ nhất nằm ngoài cùng). Cây chống vẫn cách mép 300 ở hai đầu.
- **Diem**: chọn một điểm trên bản vẽ. Cây chống đầu tiên đặt đúng điểm đó, lưới rải ra hai phía từ điểm. Mỗi phía tự xử lý bước cuối, nên điểm chọn tuỳ ý có thể làm cả hai phía phải bỏ giằng (lệnh sẽ cảnh báo). Chọn điểm cách mép bằng bội số của 300 (cộng 300) để tránh.

## Giới hạn hiện tại
- Chỉ Ringlock, chỉ mặt bằng, chưa có chéo, ván, xà gồ, thống kê vào bảng.
- Quy tắc "cách mép 300" tính theo khung bao của vùng. Với vùng không chữ nhật (chữ L...), các cạnh nằm trong khung bao chưa được bảo đảm cách mép 300.
- Cột được tính theo hình chữ nhật bao quanh (khung bao) của polyline cột.
- Bước cột chỉ có 600 / 900 / 1200 (đúng giằng có trong thư viện, không thêm block nào).
- Cột/vách cần né là polyline; nút và giằng chạm vào polyline đó bị bỏ.

## Phát triển
```bash
dotnet test tests/CC1Scaffold.Tests        # kiểm tra thuật toán rải (không cần AutoCAD)
./build-bundle.sh                          # đóng gói cho 2025/2026/2027
```
`src/CC1Scaffold.Core` là thuật toán thuần (không phụ thuộc AutoCAD), `src/CC1Scaffold.Acad` là phần lệnh AutoCAD, `src/CC1Scaffold.Cli` dùng để thử ngoài AutoCAD.

## Lenh moi (Phase 3)
- `CC1MC`: chon 2 diem duong cat tren mat bang -> tim cac cay chong (RL_P_ROSETTE) nam tren duong cat -> ve mat cat: jack chan, cot (tu 1000/1500/2000/2500), giang tai cac nut 500 mm, jack dau, xa go chinh/phu, van, be tong san, kich thuoc. Cao do day van nhap tu ban phim (mac dinh 3500), san 200.
- `CC1TK`: thong ke block CC1 trong ban ve -> bang (Table) tren CAD + `CC1_ThongKe.csv` (mo bang Excel).
Gia dinh mac dinh coppha: xa go 50x100, van 18 (chua co thong so rieng tu nguoi dung).

## Bang cong cu va mat cat tu do
- `CC1PAL`: mo bang "CC1 Scaffold" (tu hien khi nap plugin) gom 3 tab: Mat bang, Mat cat (nhap khoang cach cay chong, cao do day van, day san, ky thuat xa go/van), Thong ke.
- `CC1MX`: ve mat cat khong can mat bang, theo chuoi khoang cach nhap trong bang (vd `1200*4,900,600`).

## Giao dien WebView2 (CC1UI)
`CC1UI` mo cua so rieng (HTML/JS qua WebView2, thu muc `Contents/ui`), tu mo khi nap plugin. Tab Mat cat: chon buoc chong, thong so, hinh SVG cap nhat truc tiep, nut ve CC1MX/CC1MC. Neu thieu WebView2 Runtime se tu chuyen ve bang CC1PAL.

## Bang mat cat nhieu dong (CC1BANG, cua so WinForms goc; CC1BANGW = ban WebView2)
Cua so rieng kieu KATA: 1 Them mat cat (buoc, so nhip/day tuy y, nhieu cao do), 2 Thong so chung, 3 Bang kiem tra/chinh sua (check, sua truc tiep, hinh mat cat ben phai), 4 Ghi cac dong da check vao ban ve (`CC1BANGVE`, xep ngang/doc). Bang tu luu va khoi phuc o `%LOCALAPPDATA%\CC1Scaffold\rows.json`.

## Bo cai dat
`dist/CC1Scaffold-Setup.exe`: bam doi, chon "Cai dat" (khong can quyen admin) -> chep bundle vao `%APPDATA%\Autodesk\ApplicationPlugins\CC1Scaffold.bundle`; khoi dong lai AutoCAD. Co nut "Go cai dat". Chay `/silent` de cai im lang, `/silent /uninstall` de go. Can .NET 8 Desktop Runtime (AutoCAD 2025 da cai san). Tao lai bang `./build-installer.sh` (dat `SELF_CONTAINED=true` neu muon exe tu chua runtime, ~73 MB).

## Phiên bản 0.2 – Ringlock + giáo nêm, khối lượng, kiểm tra cây chống

### Lệnh mới / thay đổi
| Lệnh | Việc |
|---|---|
| `CC1MB` | Hỏi hệ trước: `Ringlock` (bước 1200/900/600) hoặc `Nem` (giáo nêm, giằng 1200/800). Rải nút + giằng như cũ, thêm tùy chọn vẽ kích thước bước cột và xà gồ chính. |
| `CC1MC` | Tự nhận hệ theo block nút trên mặt bằng (RL_P_ROSETTE / NEM_P_NODE), khoang nào có block giằng thì mặt cắt có giằng. Sàn bê tông có hatch AR-CONC. |
| `CC1KL` | Quét chọn mặt bằng → hỏi cao độ đáy ván → bảng khối lượng (Table AutoCAD) + file `CC1_KhoiLuong.csv` cạnh file DWG. |
| `CC1KT` | Quét chọn mặt bằng → cao độ đáy ván, chiều dày sàn, (chọn polyline kín bao dầm + chiều cao dầm) → ghi lực dọc từng cây (xanh ≤85%, vàng 85–100%, đỏ >100%), bảng thuyết minh, file `CC1_KiemTra.csv`. |

### Layer (theo layer có sẵn trong CC1_Library.dxf)
`!CC1 VAT TU - 20` vật tư (20) · `!CC1 SHORING` nút (20) · `!CC1 NET THAY` sàn, nền (2) · `!CC1 NET KHUAT` xà gồ, dầm khuất (5) · `!CC1 NET MANH` kích thước, chữ, bảng (250) · `!CC1 TRUC` (250) · `!CC1 HATCH` (9) · `!CC1 KIEM TRA` lực dọc (3).
Sửa tên/màu layer và các số liệu tính toán trong `Contents/library/cc1_config.json` (tự tạo khi chạy lần đầu).

### Kiểm tra cây chống – cách tính (giả thiết, cần anh duyệt)
- Tải: BT 25 kN/m³ ×1.2; ván khuôn 0.4 kPa ×1.1; người + thiết bị 2.5 kPa và đổ, đầm 4.0 kPa ×1.3; bản thân giáo 0.15 kN/m ×1.1 (TCVN 4453:1995).
- Diện chịu tải: nửa khoảng cách tới cây bên cạnh; cây biên lấy thêm 300 mm (đoạn ván thò). Bê tông dầm lấy theo polyline dầm, tích phân trên lưới 50 mm.
- l0 = max(η·h ; h' + 2k·a): η = 1.2 khi bước giằng 1.5 m, 1.6 khi 0.5–1.0 m; k = 0.7; a ≤ 650 mm (theo JGJ 231-2010).
- φ theo TCVN 5575:2012; [N] = φ·f·A·γc, γc = 0.9; λ ≤ 150. Nếu nhập sức chịu tải catalogue (`AllowableCatalog`) thì lấy giá trị nhỏ hơn.
- Ống Ringlock Ø48.3×3.2 Q345 f = 300 MPa; giáo nêm Ø49×2.0 Q235 f = 210 MPa (**giả thiết**, cần thay bằng số của nhà cung cấp).

### Khối lượng – quy ước
- Giằng chéo: đường biên + cách 3 hàng, cách 3 nhịp; tầng chéo = các khoảng giằng 1.5 m. Thư viện mới có `RL_E_BRACE_SET`, nên dòng giằng chéo tách theo nhịp (600/900/1200).
- Giáo nêm: giằng chéo bằng ống Ø49 (m) + 2 khóa xoay mỗi thanh.
- Xà gồ chính theo hàng cây chống (thò 300 mm), xà gồ phụ a300, ván theo diện tích mặt bằng giáo + 300 mm.
- Chưa có khối lượng (kg): `catalog.json` chưa có `mass_kg`.

### Thư viện còn thiếu
NEM_P_LEDGER_0600; block mặt đứng giáo nêm (cột, giằng, giằng chéo – đang vẽ hình chữ nhật); RL_E_BRACE_1200 đơn (chỉ có bộ SET, khoảng lệch 113 mm chưa kiểm); ký hiệu giằng chéo trên mặt bằng; block mặt cắt xà gồ, ván; trọng lượng và tải cho phép catalogue của từng cấu kiện.

### Xem trước không cần AutoCAD
`dotnet run --project src/CC1Scaffold.Cli -- demo out.json` – sàn mẫu 9.0×7.2 m có dầm giữa, chạy cả 2 hệ, in thuyết minh kiểm tra và khối lượng.
