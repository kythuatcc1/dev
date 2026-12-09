"""Mô hình tổng mặt bằng thi công (đơn vị: mét) + kiểm tra bố trí."""
from __future__ import annotations
import json, math
from dataclasses import dataclass, field, asdict
from pathlib import Path
from shapely.geometry import Polygon, LineString, Point, box
from shapely import affinity

# Danh mục công trình tạm: (tên VN, rộng, sâu, lớp CAD, cần cẩu phục vụ?)
CATALOG = {
    "van_phong":    ("Văn phòng Ban chỉ huy",        12.0, 6.0,  "TAM_NHA",   False),
    "nha_cong_nhan":("Nhà ở công nhân",              24.0, 6.0,  "TAM_NHA",   False),
    "nha_an":       ("Nhà ăn / bếp",                 12.0, 6.0,  "TAM_NHA",   False),
    "wc":           ("Nhà vệ sinh",                   6.0, 3.0,  "TAM_NHA",   False),
    "bao_ve":       ("Nhà bảo vệ",                    3.0, 3.0,  "TAM_NHA",   False),
    "y_te":         ("Phòng y tế",                    4.0, 3.0,  "TAM_NHA",   False),
    "kho_kin":      ("Kho kín (VT, thiết bị)",       12.0, 6.0,  "TAM_KHO",   False),
    "kho_ximang":   ("Kho xi măng",                   9.0, 6.0,  "TAM_KHO",   False),
    "bai_cot_thep": ("Bãi gia công cốt thép",        15.0, 8.0,  "TAM_BAI",   True),
    "bai_cop_pha":  ("Bãi gia công cốp pha",         15.0, 8.0,  "TAM_BAI",   True),
    "bai_vat_lieu": ("Bãi tập kết vật liệu",         15.0, 10.0, "TAM_BAI",   True),
    "bai_cat_da":   ("Bãi cát đá",                   10.0, 6.0,  "TAM_BAI",   False),
    "tram_tron":    ("Trạm trộn bê tông / vữa",       8.0, 6.0,  "TAM_BAI",   False),
    "bai_rua_xe":   ("Trạm rửa xe",                   8.0, 4.0,  "TAM_BAI",   False),
    "bai_do_xe":    ("Bãi đỗ xe",                    15.0, 6.0,  "TAM_BAI",   False),
    "may_phat":     ("Máy phát điện / tủ điện",       3.0, 2.0,  "TAM_KT",    False),
    "be_nuoc":      ("Bể nước thi công",              4.0, 3.0,  "TAM_KT",    False),
    "bai_rac":      ("Điểm tập kết rác",              4.0, 3.0,  "TAM_KT",    False),
}

LAYERS = {  # tên: (màu ACI, linetype)
    "RANH_DAT":   (1,  "CONTINUOUS"),
    "CONG_TRINH": (7,  "CONTINUOUS"),
    "TAM_NHA":    (3,  "CONTINUOUS"),
    "TAM_KHO":    (30, "CONTINUOUS"),
    "TAM_BAI":    (40, "CONTINUOUS"),
    "TAM_KT":     (6,  "CONTINUOUS"),
    "CAU_THAP":   (5,  "CONTINUOUS"),
    "CAU_BAN_KINH": (5, "DASHED"),
    "DUONG":      (8,  "CONTINUOUS"),
    "DUONG_TIM":  (8,  "CENTER"),
    "HANG_RAO":   (2,  "DASHED"),
    "CONG":       (4,  "CONTINUOUS"),
    "DIEN":       (1,  "DASHED"),
    "NUOC":       (5,  "DASHED"),
    "THOAT_NUOC": (140,"DASHED"),
    "CHU":        (7,  "CONTINUOUS"),
    "KHUNG_TEN":  (7,  "CONTINUOUS"),
}
UTILITY_LAYER = {"dien": "DIEN", "nuoc": "NUOC", "thoat_nuoc": "THOAT_NUOC"}


@dataclass
class Element:
    id: str
    kind: str            # building|facility|crane|road|fence|gate|utility|note
    name: str
    layer: str
    coords: list         # building/facility: polygon ring; road/fence/utility: polyline; crane/gate/note: [x,y]
    props: dict = field(default_factory=dict)

    def geom(self):
        if self.kind in ("building", "facility"):
            return Polygon(self.coords)
        if self.kind == "road":
            return LineString(self.coords).buffer(self.props["width"] / 2, cap_style="flat", join_style="mitre")
        if self.kind == "crane":
            return Point(self.coords[0]).buffer(self.props["base"] / 2 * 1.0, cap_style="square")
        if self.kind == "gate":
            x, y = self.coords[0]; w = self.props["width"]; a = self.props.get("rotation", 0)
            return affinity.rotate(box(x - w / 2, y - 0.3, x + w / 2, y + 0.3), a, origin=(x, y))
        if self.kind in ("fence", "utility"):
            return LineString(self.coords)
        return Point(self.coords[0])


class Site:
    def __init__(self, name: str, boundary: list[tuple[float, float]], info: dict | None = None):
        self.name = name
        self.boundary = [tuple(p) for p in boundary]
        self.info = info or {}
        self.elements: dict[str, Element] = {}
        self._n = 0

    # ---------- tạo / quản lý ----------
    def new_id(self, prefix):
        self._n += 1
        return f"{prefix}{self._n}"

    def add(self, el: Element):
        self.elements[el.id] = el
        return el

    @staticmethod
    def rect(x, y, w, d, rot=0.0):
        """Hình chữ nhật tâm (x,y), xoay rot độ -> vòng toạ độ."""
        p = affinity.rotate(box(x - w / 2, y - d / 2, x + w / 2, y + d / 2), rot, origin=(x, y))
        return [(round(a, 3), round(b, 3)) for a, b in list(p.exterior.coords)[:-1]]

    # ---------- lưu / đọc ----------
    def to_json(self):
        return {"name": self.name, "boundary": self.boundary, "info": self.info, "n": self._n,
                "elements": [asdict(e) for e in self.elements.values()]}

    def save(self, folder: Path):
        folder.mkdir(parents=True, exist_ok=True)
        p = folder / f"{self.name}.json"
        p.write_text(json.dumps(self.to_json(), ensure_ascii=False, indent=1), encoding="utf-8")
        return p

    @classmethod
    def load(cls, path: Path):
        d = json.loads(Path(path).read_text(encoding="utf-8"))
        s = cls(d["name"], d["boundary"], d.get("info"))
        s._n = d.get("n", 0)
        for e in d["elements"]:
            s.elements[e["id"]] = Element(**e)
        return s

    # ---------- kiểm tra ----------
    def check(self, min_road=4.0, min_gap=1.0, max_dist_road=30.0):
        site = Polygon(self.boundary)
        issues, info = [], []
        els = list(self.elements.values())
        solids = [e for e in els if e.kind in ("building", "facility", "crane")]
        # 1. nằm trong ranh đất (cổng/hàng rào bỏ qua)
        for e in els:
            if e.kind in ("building", "facility", "crane", "road"):
                out = e.geom().difference(site).area
                if out > 0.05:
                    issues.append(f"[RANH] '{e.name}' ({e.id}) vượt ranh đất {out:.1f} m²")
        # 2. chồng lấn / khoảng cách tối thiểu giữa các vật thể
        for i, a in enumerate(solids):
            for b in solids[i + 1:]:
                ga, gb = a.geom(), b.geom()
                if ga.intersects(gb) and ga.intersection(gb).area > 0.01:
                    issues.append(f"[CHỒNG] '{a.name}' ({a.id}) chồng lên '{b.name}' ({b.id}): {ga.intersection(gb).area:.1f} m²")
                elif ga.distance(gb) < min_gap and not (a.kind == "crane" or b.kind == "crane"):
                    issues.append(f"[KHE HỞ] '{a.name}' ({a.id}) cách '{b.name}' ({b.id}) chỉ {ga.distance(gb):.2f} m < {min_gap} m")
        # 3. công trình tạm không nằm trên đường
        roads = [e for e in els if e.kind == "road"]
        for r in roads:
            if r.props["width"] < min_road:
                issues.append(f"[ĐƯỜNG] '{r.name}' ({r.id}) rộng {r.props['width']} m < {min_road} m (xe 2 chiều/PCCC)")
            for s in solids:
                if s.kind != "crane" and r.geom().intersection(s.geom()).area > 0.01:
                    issues.append(f"[ĐƯỜNG] '{s.name}' ({s.id}) nằm đè lên đường '{r.name}' ({r.id})")
        # 4. khoảng cách tới đường nội bộ
        if roads:
            ru = roads[0].geom()
            for r in roads[1:]:
                ru = ru.union(r.geom())
            for s in els:
                if s.kind == "facility" and s.props.get("ftype") not in ("wc", "bao_ve", "y_te", "may_phat", "be_nuoc"):
                    d = s.geom().distance(ru)
                    if d > max_dist_road:
                        issues.append(f"[TIẾP CẬN] '{s.name}' ({s.id}) cách đường nội bộ {d:.1f} m > {max_dist_road} m")
        # 5. cẩu tháp phủ các hạng mục cần cẩu
        cranes = [e for e in els if e.kind == "crane"]
        for s in els:
            if s.kind == "facility" and s.props.get("need_crane"):
                if not cranes:
                    issues.append(f"[CẨU] '{s.name}' ({s.id}) cần cẩu phục vụ nhưng chưa có cẩu tháp")
                    continue
                ok = [c for c in cranes if Point(c.coords[0]).distance(s.geom().centroid) <= c.props["radius"]]
                if not ok:
                    issues.append(f"[CẨU] '{s.name}' ({s.id}) nằm ngoài tầm với của mọi cẩu tháp")
        for b in els:
            if b.kind == "building" and cranes:
                far = max(Point(p).distance(Point(cranes[0].coords[0])) for p in b.coords)
                for c in cranes:
                    far = min(far, max(Point(p).distance(Point(c.coords[0])) for p in b.coords))
                if far > max(c.props["radius"] for c in cranes):
                    issues.append(f"[CẨU] '{b.name}' ({b.id}) có góc ngoài tầm với của cẩu tháp (xa nhất {far:.1f} m)")
        # 6. cổng
        gates = [e for e in els if e.kind == "gate"]
        if not gates:
            issues.append("[CỔNG] Chưa có cổng ra vào công trường")
        for g in gates:
            if g.props["width"] < 6:
                issues.append(f"[CỔNG] '{g.name}' ({g.id}) rộng {g.props['width']} m < 6 m (xe bê tông/cẩu)")
        # thống kê
        fa = sum(e.geom().area for e in els if e.kind == "facility")
        info.append(f"Diện tích khu đất: {site.area:.0f} m²; công trình chính: {sum(e.geom().area for e in els if e.kind=='building'):.0f} m²; "
                    f"công trình tạm: {fa:.0f} m²; đường: {sum(r.geom().area for r in roads):.0f} m²")
        used = sum(e.geom().area for e in els if e.kind in ("building", "facility", "road"))
        info.append(f"Hệ số sử dụng mặt bằng ≈ {used / site.area * 100:.1f} %")
        return issues, info

    # ---------- gợi ý vị trí trống ----------
    def find_free_spot(self, w, d, near=None, step=1.0, margin=1.5, rot=0.0):
        site = Polygon(self.boundary)
        occupied = [e.geom().buffer(margin) for e in self.elements.values()
                    if e.kind in ("building", "facility", "crane", "road")]
        minx, miny, maxx, maxy = site.bounds
        best, bd = None, 1e18
        ref = Point(near) if near else site.centroid
        y = miny + d / 2
        while y <= maxy - d / 2:
            x = minx + w / 2
            while x <= maxx - w / 2:
                r = Polygon(self.rect(x, y, w, d, rot))
                if site.buffer(-1.0).contains(r) and not any(r.intersects(o) for o in occupied):
                    dist = ref.distance(Point(x, y))
                    if dist < bd:
                        best, bd = (x, y), dist
                x += step
            y += step
        return best
