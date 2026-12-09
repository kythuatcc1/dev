# MCP bố trí tổng mặt bằng thi công tạm → CAD

MCP server cho Claude: mô tả bằng lời → Claude gọi tool để đặt công trình, cẩu tháp, đường, cổng, hàng rào, hạ tầng tạm → kiểm tra bố trí → xuất **DXF** (mở bằng AutoCAD/BricsCAD/ZWCAD) + PNG xem nhanh.

## Cài đặt
```bash
pip install -r requirements.txt
```

## Kết nối Claude Desktop (`claude_desktop_config.json`)
```json
{ "mcpServers": { "tong-mat-bang-tam": {
    "command": "python", "args": ["-m", "cad_mcp.server"],
    "cwd": "C:/duong-dan/dev",
    "env": { "CAD_MCP_HOME": "C:/duong-dan/dev" } } } }
```
Claude Code: `claude mcp add tmb -- python -m cad_mcp.server`

## Tool
| Nhóm | Tool |
|---|---|
| Dự án | `create_site`, `open_site`, `list_sites`, `list_elements` |
| Đặt đối tượng | `add_building`, `add_facility`, `add_crane`, `add_road`, `add_gate`, `add_fence`, `add_utility`, `add_note` |
| Hỗ trợ | `list_catalog`, `suggest_position`, `move_element`, `remove_element` |
| Kiểm tra / xuất | `check_layout`, `export_drawing` |
| AutoCAD COM (Windows) | `acad_connect`, `acad_info`, `acad_push_site`, `acad_push_element`, `acad_clear`, `acad_zoom_extents`, `acad_save_as`, `acad_send_command` |

### Điều khiển AutoCAD trực tiếp (COM)
Chạy MCP trên **máy Windows có AutoCAD** (hoặc BricsCAD/ZWCAD), `pip install pywin32`. Mở AutoCAD + một bản vẽ, rồi: `acad_connect` → bố trí như bình thường → `acad_push_site` vẽ thẳng vào bản vẽ đang mở (tạo lớp, hatch, chữ). `acad_clear` chỉ xoá đối tượng trên các lớp của MCP. `acad_send_command` gửi lệnh thô, dùng cẩn thận.
Mới kiểm tra bằng COM giả, **chưa chạy trên AutoCAD thật**.

`check_layout` kiểm tra: vượt ranh đất, chồng lấn, khe hở tối thiểu, bề rộng đường, khoảng cách tới đường, tầm với cẩu tháp (bãi thép/cốp pha và các góc công trình), cổng ra vào. Các ngưỡng mặc định (đường ≥ 4 m, cổng ≥ 6 m, khe hở 1 m, cách đường ≤ 30 m) là tham số — **hãy chỉnh theo quy chuẩn/yêu cầu PCCC của dự án**.

## Ví dụ lời nhắc
> Tạo mặt bằng 120x80 m tên "Du an A". Toà nhà 40x24 tại (60,40). Cẩu tháp R=45 tại (35,40). Đường vòng rộng 6 m cách ranh 5 m, cổng 8 m ở giữa cạnh dưới. Đặt bãi cốt thép trong tầm cẩu, văn phòng và nhà công nhân gần cổng. Kiểm tra rồi xuất bản vẽ tỷ lệ 1/500.

## Lớp CAD
RANH_DAT, CONG_TRINH, TAM_NHA, TAM_KHO, TAM_BAI, TAM_KT, CAU_THAP, CAU_BAN_KINH, DUONG, DUONG_TIM, HANG_RAO, CONG, DIEN, NUOC, THOAT_NUOC, CHU, KHUNG_TEN.

## Hướng mở rộng
- Đọc DXF mặt bằng hiện trạng/ranh đất làm nền; chèn block cẩu tháp, xe… từ thư viện của CC1.
- Thêm kiểm tra cẩu tháp va chạm nhau, hành lang điện cao thế, bán kính vòng quay xe.
