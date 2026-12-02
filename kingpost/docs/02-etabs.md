# Lấy số liệu kingpost từ ETABS (lệnh cầu nối `kingpost-doc`)

Cầu nối dùng chung với module Móng cẩu tháp: `mong-cau-thap/desktop/etabs/MctEtabs` (C# .NET 8, nạp `ETABSv1.dll`
của bản ETABS đang mở – v22/v23; cách gắn, chẩn đoán, đăng ký giao diện xem `mong-cau-thap/docs/02-etabs.md`).
Lệnh mới: `MctEtabs/LenhKingpost.cs`. Lệnh **chỉ đọc**, không sửa mô hình (đổi đơn vị sang kN, m khi đọc rồi trả lại đơn vị cũ).

## Yêu cầu / kết quả
```
duLieu = { nguon: "group" | "chon", group: "KINGPOST", toHop: ["Comb1", …], chayPhanTich: false }
ketQua = { fileMoHinh, donViGoc, tang[{ten, cote}], cotDay, group[], toHopCo[], loadCase[],
           cot[{ten, label, story, tietDien, goc, x, y, zI, zJ}],
           tietDien{<tên>: {loai, vatLieu, T3, T2, Tf, Tw, T2b, Tfb, A, As2, As3, J, I22, I33, S22, S33, Z22, Z33, R22, R33}},
           vatLieu{<tên>: {E, Fy, Fu}}, toHop[], noiLuc[[chỉ số cột, chỉ số tổ hợp, trạm, P, V2, V3, T, M2, M3, bước]] }
```
- Lượt 1 (`toHop` rỗng): chỉ đọc danh sách để app cho chọn group / tổ hợp. Lượt 2: lấy nội lực các tổ hợp đã chọn.
- Chỉ lấy **thanh đứng** trong group / vùng chọn (bỏ dầm, điểm). Story, Label lấy bằng `FrameObj.GetLabelFromName`.
- Tiết diện: `PropFrame.GetTypeOAPI`, `GetISection` (dự phòng `GetISection_1`), `GetSectProps`, vật liệu `GetMPIsotropic`, `GetOSteel_1`.
- Mô hình chưa phân tích (`Analyze.GetCaseStatus` không có trường hợp nào = 4) → báo lỗi, trừ khi `chayPhanTich`.
- Tổ hợp hoặc load case đều chọn được (`SetComboSelectedForOutput` / `SetCaseSelectedForOutput`).

## Nhập vào app – `js/calc/etabs-nhap.js`
- Chữ I đối xứng → kiểu `H`, đặc trưng tính từ kích thước như Excel (không kể góc lượn); số liệu ETABS giữ ở `s.etabs`,
  cảnh báo khi diện tích lệch > 5 %. Tiết diện khác (SD, General, I không đối xứng) → cần khai H, B, tw, tf ở bảng tay.
- Bảng tay (`bangTay[tên]`) ghi đè: tiết diện ghép 2H, H có bản ghép, hoặc giữ đúng số liệu Excel cũ.
- `goiYTang`: Story từ cao xuống thấp + `Base` – người dùng đánh dấu cốt sàn, nhập h dầm, đào sâu từng giai đoạn.

## Kiểm thử
- `node kingpost/tools/thu-cau-noi-kingpost.js` (cần .NET SDK 8): ETABS giả lập (`gia-lap/GiaLapKingpost.cs`,
  biến `MCT_GIA_LAP_KINGPOST`) dựng từ chính 288 dòng nội lực của file Excel → cầu nối → nhập → tính: **288/288 dòng khớp
  Excel**; hai tổ hợp; lấy cột đang chọn; lỗi group không có / chưa phân tích / tổ hợp không có.
- `mong-cau-thap/desktop/etabs/thu-cau-noi.js` (các tình huống móng cẩu tháp) vẫn đạt toàn bộ.
- **Đã chạy trên ETABS 23.2 thật (API 2.014, Windows 10, 30/11/2026)** với mô hình kingpost mẫu của người dùng:
  gắn bằng `Helper.GetObject`, không lệnh API nào lỗi; 3 Story (T1 0, B1 −4,8, B2 −8,4; đáy −12), group KINGPOST 231 cột
  (77 cây × 3 Story), tiết diện I `H400x400x16x30`, `H350x350x16x30` và SD `H350X350GC` (Section Designer – phải khai bảng tay),
  vật liệu Q345 (E = 210 000, Fy = 345 MPa), tổ hợp ULS01: 2 033 dòng nội lực (7–11 trạm mỗi cột), đơn vị kN_mm_C được trả lại.
  Góc trục cục bộ các cột 0°, 80°, 82–84°, 90°, 170°, 175° – không ảnh hưởng vì M2/M3 lấy theo trục tiết diện.
- Lỗi đã gặp trên máy thật: `--ghi` tên tương đối bị ghi vào thư mục ETABS (Program Files, không có quyền) – đã sửa
  (đường dẫn tuyệt đối từ đầu, in màn hình trước, ghi dự phòng). Chạy lõi tính với số liệu thật lộ lỗi chế độ `tcvn`
  đòi tiết diện chung `tdAlpha` – đã sửa (dùng tiết diện gán nhiều nhất cho khung giai đoạn), có test.

## Chạy tay trên máy có ETABS (trước khi có giao diện)
Mở ETABS 23 + mô hình đã phân tích, tạo group `KINGPOST` (hoặc quét chọn các cột kingpost), rồi trong thư mục cầu nối:
```
"C:\Program Files\dotnet\dotnet.exe" MctEtabs.dll --lenh kingpost-doc --group KINGPOST --ghi ket-qua.json
"C:\Program Files\dotnet\dotnet.exe" MctEtabs.dll --lenh kingpost-doc --group KINGPOST --to-hop Comb1,Comb2 --ghi ket-qua.json
"C:\Program Files\dotnet\dotnet.exe" MctEtabs.dll --lenh kingpost-doc --chon --to-hop Comb1 --ghi ket-qua.json
```
Màn hình in từng bước, từng lệnh API (OK / LỖI) và tóm tắt; `--ghi` lưu kết quả đầy đủ (JSON) để gửi lại kiểm tra.
