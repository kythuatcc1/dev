# VpAnnoScale – gán annotation scale theo tỷ lệ viewport

Lệnh trong AutoCAD (NETLOAD file `VpAnnoScale.dll`):

- `VPANNOCHK` – chỉ báo cáo, không sửa bản vẽ.
- `VPANNO`    – thực hiện.

Quy tắc:
- Quét mọi layout; mỗi viewport lấy tỷ lệ = `CustomScale`, vùng nhìn = hình chữ nhật hoặc đường cắt (non-rect clip), có tính xoay (twist).
- Chỉ xử lý đối tượng **đã annotative** trong Model: Text, MText, Dimension, Leader, MLeader, Tolerance, Block (kèm Attribute).
- Đối tượng **nằm trọn** trong vùng nhìn của viewport nào thì nhận scale của viewport đó; nằm trọn trong nhiều viewport thì nhận tất cả scale đó; scale cũ bị xóa.
- Đối tượng không nằm trọn viewport nào: giữ nguyên. Scale chưa có trong bản vẽ (vd 1:37): tự tạo.
- Layer khóa: vẫn sửa được, không đổi trạng thái khóa.

Build (cần .NET SDK):
    dotnet build -c Release -f net48            # AutoCAD 2018-2024
    dotnet build -c Release -f net8.0-windows   # AutoCAD 2025+
    dotnet build -c Release -f net48 -p:AcadNet=24.3.0   # build sát bản 2024
