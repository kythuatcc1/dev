"""Điều khiển AutoCAD đang chạy qua COM (chỉ Windows, cần pywin32)."""
from __future__ import annotations
import math, sys
from shapely.geometry import Polygon
from .model import Site, LAYERS
from .export import _rings

ACAD_PROGIDS = ("AutoCAD.Application", "BricscadApp.AcadApplication", "ZWCAD.Application")


class AcadError(RuntimeError):
    pass


def _com():
    if sys.platform != "win32":
        raise AcadError("Điều khiển COM chỉ chạy trên Windows có cài AutoCAD. Dùng export_drawing (DXF) trên máy khác.")
    try:
        import pythoncom, win32com.client as wc
    except ImportError:
        raise AcadError("Thiếu pywin32: pip install pywin32")
    return pythoncom, wc


class Acad:
    def __init__(self):
        self.app = None
        self.doc = None

    # ---------- kết nối ----------
    def connect(self, create_if_missing: bool = False, progid: str = ""):
        pythoncom, wc = _com()
        pythoncom.CoInitialize()
        last = None
        for pid in ([progid] if progid else ACAD_PROGIDS):
            try:
                self.app = wc.GetActiveObject(pid)
                break
            except Exception as e:
                last = e
                if create_if_missing:
                    try:
                        self.app = wc.Dispatch(pid); self.app.Visible = True
                        break
                    except Exception as e2:
                        last = e2
        if self.app is None:
            raise AcadError(f"Không kết nối được AutoCAD đang mở ({last}). Mở AutoCAD trước, hoặc create_if_missing=True.")
        self._doc()
        return f"{self.app.Name} {self.app.Version} — bản vẽ '{self.doc.Name}'"

    def _doc(self):
        try:
            self.doc = self.app.ActiveDocument
        except Exception:
            raise AcadError("AutoCAD chưa có bản vẽ mở (hoặc đang hiện hộp thoại). Mở/tạo bản vẽ rồi thử lại.")
        return self.doc

    def ok(self):
        if self.app is None:
            raise AcadError("Chưa kết nối. Gọi acad_connect trước.")
        try:
            self.app.Name  # app còn sống?
        except Exception:
            self.app = None
            raise AcadError("Mất kết nối AutoCAD. Gọi lại acad_connect.")
        return self._doc()

    @property
    def msp(self):
        return self.ok().ModelSpace

    # ---------- helper COM ----------
    @staticmethod
    def dbl(vals):
        pythoncom, _ = _com()
        from win32com.client import VARIANT
        return VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_R8, [float(v) for v in vals])

    @staticmethod
    def objs(items):
        pythoncom, _ = _com()
        from win32com.client import VARIANT
        return VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_DISPATCH, list(items))

    def pt(self, x, y, z=0.0):
        return self.dbl([x, y, z])

    # ---------- layer / style ----------
    def setup(self):
        doc = self.ok()
        try:
            doc.SetVariable("INSUNITS", 6)  # mét
        except Exception:
            pass
        for lt in ("DASHED", "CENTER"):
            try:
                doc.Linetypes.Item(lt)
            except Exception:
                try: doc.Linetypes.Load(lt, "acad.lin")
                except Exception: pass
        for n, (c, lt) in LAYERS.items():
            layer = doc.Layers.Add(n)           # Add trả lớp cũ nếu đã có
            layer.color = c
            if lt != "CONTINUOUS":
                try: layer.Linetype = lt
                except Exception: pass
        try:
            ts = doc.TextStyles.Add("VN")
            ts.SetFont("Arial", False, False, 0, 0)
        except Exception:
            pass
        try:
            doc.ActiveTextStyle = doc.TextStyles.Item("VN")
        except Exception:
            pass

    # ---------- vẽ ----------
    def polyline(self, pts, layer, closed=True, lw=None):
        flat = [c for p in pts for c in (p[0], p[1])]
        if closed and len(pts) > 1 and tuple(pts[0]) == tuple(pts[-1]):
            flat = flat[:-2]
        pl = self.msp.AddLightWeightPolyline(self.dbl(flat))
        pl.Closed = closed
        pl.Layer = layer
        if lw: pl.Lineweight = lw
        return pl

    def line(self, a, b, layer):
        o = self.msp.AddLine(self.pt(*a), self.pt(*b)); o.Layer = layer; return o

    def circle(self, c, r, layer):
        o = self.msp.AddCircle(self.pt(*c), float(r)); o.Layer = layer; return o

    def text(self, s, pos, h, layer="CHU", rot=0.0):
        o = self.msp.AddText(str(s), self.pt(*pos), float(h))
        o.Layer = layer
        o.Alignment = 10  # acAlignmentMiddleCenter
        o.TextAlignmentPoint = self.pt(*pos)
        if rot: o.Rotation = math.radians(rot)
        return o

    def hatch(self, boundary_obj, layer, pattern="ANSI31", scale=1.0):
        h = self.msp.AddHatch(0, pattern, False)
        h.Layer = layer
        h.PatternScale = float(scale)
        h.AppendOuterLoop(self.objs([boundary_obj]))
        h.Evaluate()
        return h

    # ---------- vẽ nguyên cả mặt bằng ----------
    def draw_element(self, e, scale=500):
        th = scale / 1000 * 2.5
        g = e.geom()
        n = 0
        if e.kind in ("building", "facility"):
            pl = self.polyline(e.coords, e.layer, True, 35 if e.kind == "building" else 25)
            try: self.hatch(pl, e.layer, "ANSI31" if e.kind == "building" else "ANSI37", max(scale / 250, 0.5))
            except Exception: pass
            c = g.centroid
            self.text(e.name, (c.x, c.y + th * .7), th)
            if e.props.get("w"):
                self.text(f"{e.props['w']:g}x{e.props['d']:g} m", (c.x, c.y - th * .9), th * .8)
            n = 3
        elif e.kind == "crane":
            x, y = e.coords[0]; b = e.props["base"]
            self.polyline(list(g.exterior.coords), "CAU_THAP")
            self.line((x - b, y), (x + b, y), "CAU_THAP"); self.line((x, y - b), (x, y + b), "CAU_THAP")
            self.circle((x, y), e.props["radius"], "CAU_BAN_KINH")
            self.text(f"{e.name}  R={e.props['radius']:g}m", (x, y - b - th), th); n = 5
        elif e.kind == "road":
            for ring in _rings(g): self.polyline(ring, "DUONG")
            self.polyline(e.coords, "DUONG_TIM", closed=False)
            m = e.coords[len(e.coords) // 2]
            self.text(f"{e.name} B={e.props['width']:g}m", (m[0], m[1] + e.props["width"] / 2 + th), th * .9); n = 3
        elif e.kind == "fence":
            self.polyline(e.coords, "HANG_RAO", closed=False); n = 1
        elif e.kind == "gate":
            x, y = e.coords[0]
            self.polyline(list(g.exterior.coords), "CONG")
            self.text(f"{e.name} B={e.props['width']:g}m", (x, y - th * 2), th * .9); n = 2
        elif e.kind == "utility":
            self.polyline(e.coords, e.layer, closed=False)
            m = e.coords[len(e.coords) // 2]; self.text(e.name, (m[0], m[1] + th), th * .8, e.layer); n = 2
        elif e.kind == "note":
            self.text(e.name, e.coords[0], e.props.get("h", th)); n = 1
        return n

    def draw_site(self, site: Site, scale=500, clear=True, zoom=True):
        self.setup()
        if clear:
            self.clear()
        th = scale / 1000 * 2.5
        self.polyline(site.boundary, "RANH_DAT", True, 50)
        b = site.boundary
        for i in range(len(b)):
            p, q = b[i], b[(i + 1) % len(b)]
            L = math.dist(p, q)
            if L < 1e-6: continue
            ang = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
            if ang > 90 or ang < -90: ang += 180
            self.text(f"{L:.2f}", ((p[0] + q[0]) / 2 - (q[1] - p[1]) / L * th, (p[1] + q[1]) / 2 + (q[0] - p[0]) / L * th), th * .8, "CHU", ang)
        cnt = 0
        for e in site.elements.values():
            cnt += self.draw_element(e, scale)
        if zoom:
            self.zoom_extents()
        return cnt

    # ---------- tiện ích ----------
    def clear(self, layers=None):
        """Xoá mọi đối tượng trên các lớp do MCP tạo (mặc định toàn bộ LAYERS)."""
        names = set(layers or LAYERS)
        todo = [o for o in self.msp if o.Layer in names]
        for o in todo:
            o.Delete()
        return len(todo)

    def zoom_extents(self):
        self.app.ZoomExtents()

    def save_as(self, path):
        self.ok().SaveAs(str(path))

    def send_command(self, cmd: str):
        """Gửi lệnh AutoCAD (kết thúc bằng \\n). Chạy bất đồng bộ, không trả kết quả."""
        self.ok().SendCommand(cmd if cmd.endswith("\n") else cmd + "\n")

    def info(self):
        d = self.ok()
        return {"app": self.app.Name, "version": self.app.Version, "ban_ve": d.Name,
                "duong_dan": d.FullName, "so_doi_tuong_model": d.ModelSpace.Count,
                "layers": [l.Name for l in d.Layers]}


ACAD = Acad()
