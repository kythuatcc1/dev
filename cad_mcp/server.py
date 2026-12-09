"""MCP server: bố trí tổng mặt bằng thi công tạm, xuất DXF cho AutoCAD."""
from __future__ import annotations
import os
from pathlib import Path
from mcp.server.mcpserver import MCPServer
from .model import Site, Element, CATALOG, UTILITY_LAYER
from .export import export_dxf, export_png

ROOT = Path(os.environ.get("CAD_MCP_HOME", Path(__file__).resolve().parent.parent))
PROJ, OUT = ROOT / "projects", ROOT / "output"

mcp = MCPServer(
    "tong-mat-bang-tam",
    instructions=(
        "Công cụ bố trí tổng mặt bằng thi công tạm. Đơn vị mét, gốc toạ độ tuỳ chọn (x sang phải, y lên trên). "
        "Quy trình: create_site -> add_building (công trình chính) -> add_crane -> add_road -> add_gate/add_fence "
        "-> add_facility (dùng suggest_position khi chưa biết đặt đâu) -> add_utility -> check_layout -> sửa -> export_drawing."
    ),
)
_cur: Site | None = None


def _site() -> Site:
    if _cur is None:
        raise ValueError("Chưa có dự án. Gọi create_site hoặc open_site trước.")
    return _cur


def _save(): _site().save(PROJ)


@mcp.tool()
def create_site(name: str, boundary: list[list[float]], project: str = "", title: str = "", company: str = "CC1") -> str:
    """Tạo mặt bằng mới. boundary = danh sách đỉnh ranh đất [[x,y],...] theo mét, ngược chiều kim đồng hồ."""
    global _cur
    if len(boundary) < 3: raise ValueError("Ranh đất cần ≥ 3 đỉnh")
    _cur = Site(name, [tuple(p) for p in boundary], {"project": project, "title": title or name, "company": company})
    _save()
    from shapely.geometry import Polygon
    return f"Đã tạo '{name}', diện tích {Polygon(boundary).area:.0f} m²."


@mcp.tool()
def open_site(name: str) -> str:
    """Mở lại dự án đã lưu (tên không kèm .json)."""
    global _cur
    _cur = Site.load(PROJ / f"{name}.json")
    return f"Đã mở '{name}' với {len(_cur.elements)} đối tượng."


@mcp.tool()
def list_sites() -> list[str]:
    """Liệt kê các dự án đã lưu."""
    return sorted(p.stem for p in PROJ.glob("*.json"))


@mcp.tool()
def list_catalog() -> dict:
    """Danh mục công trình tạm: mã -> tên, kích thước mặc định (rộng x sâu, m), có cần cẩu phục vụ."""
    return {k: {"ten": v[0], "rong": v[1], "sau": v[2], "can_cau": v[4]} for k, v in CATALOG.items()}


@mcp.tool()
def add_building(name: str, x: float, y: float, width: float, depth: float, rotation: float = 0.0,
                 polygon: list[list[float]] | None = None) -> str:
    """Công trình chính (nhà đang xây / hiện hữu). Tâm (x,y), kích thước hoặc truyền polygon bất kỳ."""
    s = _site()
    coords = [tuple(p) for p in polygon] if polygon else Site.rect(x, y, width, depth, rotation)
    e = s.add(Element(s.new_id("CT"), "building", name, "CONG_TRINH", coords, {"w": width, "d": depth}))
    _save(); return f"Đã thêm {e.id}: {name}"


@mcp.tool()
def add_facility(ftype: str, x: float, y: float, name: str = "", width: float = 0, depth: float = 0,
                 rotation: float = 0.0, need_crane: bool | None = None) -> str:
    """Công trình tạm theo danh mục (xem list_catalog). Tâm (x,y). Bỏ trống width/depth để dùng mặc định."""
    if ftype not in CATALOG: raise ValueError(f"ftype không có: {list(CATALOG)}")
    s = _site(); n, w, d, layer, nc = CATALOG[ftype]
    w, d = width or w, depth or d
    e = s.add(Element(s.new_id("T"), "facility", name or n, layer, Site.rect(x, y, w, d, rotation),
                      {"ftype": ftype, "w": w, "d": d, "need_crane": nc if need_crane is None else need_crane}))
    _save(); return f"Đã thêm {e.id}: {e.name} ({w}x{d} m) tại ({x},{y})"


@mcp.tool()
def suggest_position(ftype: str, near_x: float | None = None, near_y: float | None = None,
                     width: float = 0, depth: float = 0, rotation: float = 0.0) -> str:
    """Tìm vị trí trống (trong ranh, không đè đối tượng, chừa 1.5 m) gần điểm near. Không đặt, chỉ gợi ý."""
    s = _site(); n, w, d, *_ = CATALOG[ftype]
    near = (near_x, near_y) if near_x is not None and near_y is not None else None
    p = s.find_free_spot(width or w, depth or d, near, rot=rotation)
    return f"Gợi ý {n}: x={p[0]:.1f}, y={p[1]:.1f}" if p else "Không còn chỗ trống đủ lớn."


@mcp.tool()
def add_crane(x: float, y: float, radius: float, name: str = "Cẩu tháp", base: float = 4.5, jib_height: float = 0) -> str:
    """Cẩu tháp: tâm (x,y), bán kính với (m), kích thước chân đế vuông `base`."""
    s = _site()
    e = s.add(Element(s.new_id("CAU"), "crane", name, "CAU_THAP", [(x, y)], {"radius": radius, "base": base, "h": jib_height}))
    _save(); return f"Đã thêm {e.id}: {name} R={radius} m"


@mcp.tool()
def add_road(points: list[list[float]], width: float = 6.0, name: str = "Đường nội bộ") -> str:
    """Đường nội bộ theo tim đường (polyline) và bề rộng. Tối thiểu 4 m (2 chiều ≥ 6 m)."""
    s = _site()
    e = s.add(Element(s.new_id("D"), "road", name, "DUONG", [tuple(p) for p in points], {"width": width}))
    _save(); return f"Đã thêm {e.id}: {name} B={width} m, dài {__import__("shapely.geometry",fromlist=["LineString"]).LineString(e.coords).length:.0f} m"


@mcp.tool()
def add_gate(x: float, y: float, width: float = 8.0, rotation: float = 0.0, name: str = "Cổng") -> str:
    """Cổng ra vào tại (x,y); rotation=0 nghĩa là cổng nằm trên tường ngang."""
    s = _site()
    e = s.add(Element(s.new_id("C"), "gate", name, "CONG", [(x, y)], {"width": width, "rotation": rotation}))
    _save(); return f"Đã thêm {e.id}: {name}"


@mcp.tool()
def add_fence(points: list[list[float]] | None = None, name: str = "Hàng rào tôn") -> str:
    """Hàng rào. Bỏ trống points để chạy theo toàn bộ ranh đất (khép kín)."""
    s = _site()
    pts = [tuple(p) for p in points] if points else s.boundary + [s.boundary[0]]
    e = s.add(Element(s.new_id("R"), "fence", name, "HANG_RAO", pts))
    _save(); return f"Đã thêm {e.id}: {name}, dài {e.geom().length:.1f} m"


@mcp.tool()
def add_utility(kind: str, points: list[list[float]], name: str = "") -> str:
    """Tuyến hạ tầng tạm. kind: dien | nuoc | thoat_nuoc."""
    if kind not in UTILITY_LAYER: raise ValueError("kind: dien | nuoc | thoat_nuoc")
    s = _site()
    lab = {"dien": "Tuyến điện tạm", "nuoc": "Ống nước thi công", "thoat_nuoc": "Rãnh thoát nước"}[kind]
    e = s.add(Element(s.new_id("U"), "utility", name or lab, UTILITY_LAYER[kind], [tuple(p) for p in points]))
    _save(); return f"Đã thêm {e.id}: {e.name}, dài {e.geom().length:.1f} m"


@mcp.tool()
def add_note(text: str, x: float, y: float, height: float = 0) -> str:
    """Ghi chú / nhãn văn bản tại (x,y)."""
    s = _site()
    e = s.add(Element(s.new_id("N"), "note", text, "CHU", [(x, y)], {"h": height} if height else {}))
    _save(); return f"Đã thêm {e.id}"


@mcp.tool()
def move_element(id: str, dx: float, dy: float, rotate_deg: float = 0.0) -> str:
    """Dời (dx,dy) và/hoặc xoay quanh tâm đối tượng."""
    from shapely import affinity
    from shapely.geometry import MultiPoint, Point
    s = _site(); e = s.elements[id]
    c = MultiPoint(e.coords).centroid if len(e.coords) > 1 else None
    pts = e.coords
    if rotate_deg and c is not None:
        pts = [tuple(affinity.rotate(Point(p), rotate_deg, origin=c).coords[0]) for p in pts]
    e.coords = [(round(x + dx, 3), round(y + dy, 3)) for x, y in pts]
    _save(); return f"Đã dời {id}"


@mcp.tool()
def remove_element(id: str) -> str:
    """Xoá đối tượng theo id."""
    s = _site(); s.elements.pop(id); _save(); return f"Đã xoá {id}"


@mcp.tool()
def list_elements() -> list[dict]:
    """Liệt kê mọi đối tượng trong mặt bằng hiện tại."""
    s = _site()
    out = []
    for e in s.elements.values():
        c = e.geom().centroid
        out.append({"id": e.id, "loai": e.kind, "ten": e.name, "lop": e.layer, "tam": [round(c.x, 1), round(c.y, 1)], **e.props})
    return out


@mcp.tool()
def check_layout(min_road: float = 4.0, min_gap: float = 1.0, max_dist_road: float = 30.0) -> str:
    """Kiểm tra: vượt ranh, chồng lấn, khe hở, bề rộng đường, tiếp cận đường, tầm với cẩu tháp, cổng."""
    issues, info = _site().check(min_road, min_gap, max_dist_road)
    return "\n".join(info + ([f"Phát hiện {len(issues)} vấn đề:"] + issues if issues else ["Không phát hiện vấn đề."]))


@mcp.tool()
def export_drawing(filename: str = "", scale: int = 500) -> str:
    """Xuất bản vẽ DXF (mở bằng AutoCAD) + ảnh PNG xem nhanh. scale = mẫu số tỷ lệ in (500 → 1/500)."""
    s = _site(); base = filename or s.name
    d = export_dxf(s, OUT / f"{base}.dxf", scale); p = export_png(s, OUT / f"{base}.png")
    return f"DXF: {d}\nPNG: {p}"


# ---------- Điều khiển AutoCAD qua COM (Windows) ----------
from .acad import ACAD, AcadError


@mcp.tool()
def acad_connect(create_if_missing: bool = False, progid: str = "") -> str:
    """Kết nối AutoCAD đang mở (Windows + pywin32). create_if_missing=True: mở mới nếu chưa chạy. progid tuỳ chọn (BricsCAD/ZWCAD)."""
    return ACAD.connect(create_if_missing, progid)


@mcp.tool()
def acad_info() -> dict:
    """Thông tin AutoCAD/bản vẽ đang mở."""
    return ACAD.info()


@mcp.tool()
def acad_push_site(scale: int = 500, clear_first: bool = True) -> str:
    """Vẽ toàn bộ mặt bằng hiện tại vào bản vẽ AutoCAD đang mở (tạo lớp, hatch, chữ). clear_first xoá đối tượng cũ trên các lớp của MCP."""
    n = ACAD.draw_site(_site(), scale, clear_first)
    return f"Đã vẽ {n} đối tượng vào '{ACAD.doc.Name}'."


@mcp.tool()
def acad_push_element(id: str, scale: int = 500) -> str:
    """Vẽ riêng một đối tượng (theo id) vào AutoCAD — dùng sau khi thêm/sửa."""
    ACAD.setup(); ACAD.draw_element(_site().elements[id], scale); return f"Đã vẽ {id}."


@mcp.tool()
def acad_clear(layers: list[str] | None = None) -> str:
    """Xoá đối tượng trên các lớp do MCP tạo (hoặc danh sách lớp chỉ định). Không đụng lớp khác."""
    return f"Đã xoá {ACAD.clear(layers)} đối tượng."


@mcp.tool()
def acad_zoom_extents() -> str:
    """Zoom toàn bộ bản vẽ."""
    ACAD.zoom_extents(); return "OK"


@mcp.tool()
def acad_save_as(path: str) -> str:
    """Lưu bản vẽ AutoCAD ra đường dẫn .dwg (vd C:/Temp/tmb.dwg)."""
    ACAD.save_as(path); return f"Đã lưu {path}"


@mcp.tool()
def acad_send_command(command: str) -> str:
    """Gửi lệnh AutoCAD thô (vd 'ZOOM E', '-PURGE A * N'). Chạy bất đồng bộ; cẩn thận lệnh phá dữ liệu."""
    ACAD.send_command(command); return f"Đã gửi: {command}"


def main():
    mcp.run()

if __name__ == "__main__":
    main()
