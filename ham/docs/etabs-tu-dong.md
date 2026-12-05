# Lấy nội lực tự động từ ETABS qua API – phương án và hiện trạng

Yêu cầu: mọi bài kiểm tra lấy nội lực từ ETABS phải lấy **tự động qua API**; Excel tính thủ công giữ ô nhập (sửa tay được) và ghi nguồn.

## Kiến trúc
```
ETABS đang mở ──(ETABSv1.dll, COM)──> MctEtabs.dll (.NET 8, chỉ ĐỌC, không sửa mô hình)
      lệnh: kiem-tra · kingpost-doc · san-doc · tuong-vay-doc · thanh-doc (mới)
          │  JSON { ok, ketQua, buoc, thuHam }
          ▼
CC1.etabs.chay(lenh, duLieu)  (vỏ .exe)   |   web: "Mở file kết quả cầu nối (.json)"
          ▼
ham/js/etabs-tu-dong.js  → HAM.etabsTuDong.ap[bài](st, ketQua) điền bảng nhập của bài → tính → Word / Excel
```

## Lệnh `thanh-doc`
- `duLieu = { nguon: 'group' | 'chon', group, toHop: ['ULS', …] | ['*'], chayPhanTich }`.
- Lấy **mọi thanh** (cột, dầm, chống ngang, chống xiên) trong group / đang chọn; trả `thanh: [{ ten, label, story, tietDien, goc, xI, yI, zI, xJ, yJ, zJ, L }]`,
  `vo: [{ ten, tietDien, day, diem, tenDiem }]` (sàn – vỏ trong group / vùng chọn), `noiLucVo: [[vỏ, tổ hợp, điểm, M11, M22, M12, V13, V23]]` (AreaForceShell),
  `tietDien` (chữ I: T3, T2, Tf, Tw…; chữ nhật: T3, T2; đặc trưng A, I22, I33…), `vatLieu` (E, Fy, Fu; bê tông Fc), `noiLuc: [[thanh, tổ hợp, trạm, P, V2, V3, T, M2, M3, bước]]`.
- Đọc bằng kN, m rồi trả lại đơn vị của người dùng. Mã: `MctEtabs/LenhKingpost.cs` (cùng mã với `kingpost-doc`, tham số `moiHuong`).

## Bài đã nối
| Bài | Điền vào | Cách lấy |
|---|---|---|
| he-chong-thep, he-chong-semi | dòng thanh H: H, B, tw, tf (mm), L, N nén, M3, M2, V2; loại theo phương; cột đứng e0 = 1 %L | bao trên các tổ hợp |
| lien-ket-chong, lien-ket-semi | bu lông: N từng thanh chịu nén; α 45° cho thanh xiên; n bố trí để trống → **chưa kiểm tra** | bao |
| dau-coc | tiết diện + N nén từng kingpost (thông số bê tông theo dòng mẫu) | bao |
| coc-kingpost | Nd = N nén lớn nhất | bao |
| lien-ket-kingpost | Nmax, P cọc = N nén lớn nhất | bao |
| lien-ket-bctt | mối nối M2, M3, V2, V3 tại cao độ mối nối z (trạm gần nhất; trống = bao cả thanh); đinh chân cọc Fp = −N | theo trạm |
| kt-dam | gối trái / nhịp / gối phải: M (cực hạn), Mtc (tiêu chuẩn), Mdh (dài hạn), Q, b × h, L nhịp | theo trạm |
| kt-san | dải b = 1 000: M11 hoặc M22 (kN·m/m) gối (âm nhất) / nhịp (dương nhất) trên các nút của ô vỏ; h = chiều dày vỏ; Mtc, Mdh | cực trị nút |
| (đã có trước) ttgh1-dam, ttgh2-dam, ea-san | `san-doc` | |
| (đã có trước) xuyen-thung | `kingpost-doc` | |
| (module) kingpost, tường vây | `kingpost-doc`, `tuong-vay-doc` | |

Quy ước: ETABS P < 0 là nén. "Bao" = lấy riêng giá trị lớn nhất của từng thành phần trên mọi tổ hợp / trạm → thiên về an toàn
(N max và M max có thể không cùng tổ hợp). Ô "Tổ hợp" lọc cả khi mở file .json chứa nhiều tổ hợp. Dòng đã nhập trước (μ, e0, fy riêng, α, n, cốt thép) được giữ theo tên `label story`.

## Chưa làm / cần người dùng
- **Chưa thử với ETABS thật** (chỉ ETABSv1 giả lập trên Linux). Lần đầu trên máy thật: chạy `kiem-tra`, rồi `thanh-doc` trên một group nhỏ; kiểm dấu M3 của dầm (có ô "Đảo dấu M3").
- kt-san: mô men vỏ lấy cực trị tại nút → gần cột / kingpost có đỉnh cục bộ; nên lấy theo group dải sàn (giữa nhịp, mép gối). Chiều dương M11/M22 và trục vỏ phải kiểm trên ETABS thật (có ô "Đảo dấu M").
- Ô vỏ: L nhịp để tính võng chưa tự lấy (nhập tay).

## Thử
- `node ham/tools/thu-cau-noi-thanh.js` (cần .NET 8): dựng ETABS giả lập → cầu nối → điền 6 bài → tính.
- `node --test ham/tests/etabs-tu-dong.test.js` (dùng `tests/du-lieu/thanh-doc-mau.json`).
- `node ham/tools/thu-giao-dien-etabs.js` (Playwright: nút, mở file .json, ảnh).
