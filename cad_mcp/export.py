from __future__ import annotations
import math
from pathlib import Path
import ezdxf
from ezdxf import colors
from ezdxf.enums import TextEntityAlignment
from shapely.geometry import Polygon
from .model import Site, LAYERS

def _rings(g):
    polys = [g] if g.geom_type == "Polygon" else list(g.geoms)
    return [list(r.coords) for p in polys for r in [p.exterior, *p.interiors]]

def _fmt(v): return f"{v:g}"

def export_dxf(site: Site, path: Path, scale: int = 500) -> Path:
    doc = ezdxf.new("R2010", setup=True)
    doc.units = ezdxf.units.M
    doc.header["$LTSCALE"] = 1.0
    doc.styles.add("VN", font="arial.ttf") if "VN" not in doc.styles else None
    for n, (c, lt) in LAYERS.items():
        doc.layers.add(n, color=c, linetype=lt if lt in doc.linetypes else "CONTINUOUS")
    msp = doc.modelspace()
    th = scale / 1000 * 2.5          # chiều cao chữ ≈ 2.5 mm trên giấy
    def txt(s, pos, h=th, layer="CHU", rot=0, align=TextEntityAlignment.MIDDLE_CENTER):
        t = msp.add_text(s, height=h, rotation=rot, dxfattribs={"layer": layer, "style": "VN"})
        t.set_placement(pos, align=align)

    # ranh đất
    msp.add_lwpolyline(site.boundary, close=True, dxfattribs={"layer": "RANH_DAT", "lineweight": 50})
    b = site.boundary
    for i in range(len(b)):
        p, q = b[i], b[(i + 1) % len(b)]
        L = math.dist(p, q)
        ang = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
        if ang > 90 or ang < -90: ang += 180
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        nx, ny = -(q[1] - p[1]) / L, (q[0] - p[0]) / L
        txt(f"{L:.2f}", (mx + nx * th, my + ny * th), th * 0.8, "CHU", ang)

    for e in site.elements.values():
        g = e.geom()
        if e.kind in ("building", "facility"):
            msp.add_lwpolyline(e.coords, close=True, dxfattribs={"layer": e.layer, "lineweight": 35 if e.kind == "building" else 25})
            h = msp.add_hatch(dxfattribs={"layer": e.layer})
            h.set_pattern_fill("ANSI31" if e.kind == "building" else "ANSI37", scale=max(scale / 250, 0.5))
            h.paths.add_polyline_path(e.coords, is_closed=True)
            c = g.centroid
            txt(e.name, (c.x, c.y + th * 0.7), th)
            w = e.props
            if w.get("w"): txt(f"{_fmt(w['w'])}x{_fmt(w['d'])} m", (c.x, c.y - th * 0.9), th * 0.8)
        elif e.kind == "crane":
            x, y = e.coords[0]; base = e.props["base"]
            msp.add_lwpolyline(list(g.exterior.coords), close=True, dxfattribs={"layer": "CAU_THAP"})
            msp.add_line((x - base, y), (x + base, y), dxfattribs={"layer": "CAU_THAP"})
            msp.add_line((x, y - base), (x, y + base), dxfattribs={"layer": "CAU_THAP"})
            msp.add_circle((x, y), e.props["radius"], dxfattribs={"layer": "CAU_BAN_KINH"})
            txt(f"{e.name}  R={_fmt(e.props['radius'])}m", (x, y - base - th), th)
        elif e.kind == "road":
            for ring in _rings(g):
                msp.add_lwpolyline(ring, close=True, dxfattribs={"layer": "DUONG"})
            msp.add_lwpolyline(e.coords, dxfattribs={"layer": "DUONG_TIM"})
            mid = e.coords[len(e.coords) // 2]
            txt(f"{e.name} B={_fmt(e.props['width'])}m", (mid[0], mid[1] + e.props["width"] / 2 + th), th * 0.9)
        elif e.kind == "fence":
            msp.add_lwpolyline(e.coords, dxfattribs={"layer": "HANG_RAO"})
        elif e.kind == "gate":
            x, y = e.coords[0]
            msp.add_lwpolyline(list(g.exterior.coords), close=True, dxfattribs={"layer": "CONG"})
            txt(f"{e.name} B={_fmt(e.props['width'])}m", (x, y - th * 2), th * 0.9, "CHU")
        elif e.kind == "utility":
            msp.add_lwpolyline(e.coords, dxfattribs={"layer": e.layer})
            m = e.coords[len(e.coords) // 2]
            txt(e.name, (m[0], m[1] + th), th * 0.8, e.layer)
        elif e.kind == "note":
            txt(e.name, e.coords[0], e.props.get("h", th))

    # khung tên + ghi chú + mũi tên Bắc
    minx, miny, maxx, maxy = Polygon(site.boundary).bounds
    m = 12 * scale / 500
    fx0, fy0, fx1, fy1 = minx - m, miny - m, maxx + m, maxy + m
    msp.add_lwpolyline([(fx0, fy0), (fx1, fy0), (fx1, fy1), (fx0, fy1)], close=True, dxfattribs={"layer": "KHUNG_TEN", "lineweight": 50})
    tbh = th * 8
    msp.add_lwpolyline([(fx0, fy0), (fx1, fy0), (fx1, fy0 + tbh), (fx0, fy0 + tbh)], close=True, dxfattribs={"layer": "KHUNG_TEN"})
    txt(f"TỔNG MẶT BẰNG THI CÔNG - {site.info.get('title', site.name).upper()}", ((fx0 + fx1) / 2, fy0 + tbh * 0.68), th * 1.8)
    txt(f"{site.info.get('project','')}   |   Tỷ lệ 1/{scale}   |   Đơn vị: m   |   {site.info.get('company','')}", ((fx0 + fx1) / 2, fy0 + tbh * 0.25), th)
    nx, ny = fx1 - m * 0.6, fy1 - m * 0.9
    msp.add_lwpolyline([(nx, ny), (nx - th, ny - th * 3), (nx, ny - th * 2), (nx + th, ny - th * 3)], close=True, dxfattribs={"layer": "CHU"})
    txt("B", (nx, ny + th), th * 1.5)
    # chú thích
    ly = fy1 - m * 0.4
    txt("CHÚ THÍCH", (fx0 + m * 0.3, ly), th * 1.2, align=TextEntityAlignment.LEFT)
    seen = {}
    for e in site.elements.values():
        key = e.props.get("ftype") or e.kind
        seen.setdefault(key, e)
    for i, (k, e) in enumerate(seen.items()):
        y = ly - th * 2.2 * (i + 1)
        if e.kind in ("building", "facility"):
            msp.add_lwpolyline([(fx0 + m * 0.3, y - th * .4), (fx0 + m * 0.3 + th * 2, y - th * .4), (fx0 + m * 0.3 + th * 2, y + th * .6), (fx0 + m * 0.3, y + th * .6)], close=True, dxfattribs={"layer": e.layer})
        txt(e.name if e.kind in ("building", "facility") else k, (fx0 + m * 0.3 + th * 2.8, y), th * 0.9, align=TextEntityAlignment.MIDDLE_LEFT)
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    doc.saveas(path)
    return path


def export_png(site: Site, path: Path) -> Path:
    import matplotlib; matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.patches import Polygon as MP, Circle
    fig, ax = plt.subplots(figsize=(12, 9), dpi=110)
    col = {"TAM_NHA": "#9ad7a0", "TAM_KHO": "#e8c28a", "TAM_BAI": "#f3e08a", "TAM_KT": "#d7a7e6", "CONG_TRINH": "#bbbbbb"}
    ax.add_patch(MP(site.boundary, closed=True, fill=False, ec="red", lw=2))
    for e in site.elements.values():
        g = e.geom()
        if e.kind in ("building", "facility"):
            ax.add_patch(MP(e.coords, closed=True, fc=col.get(e.layer, "#ddd"), ec="k", lw=1, zorder=2))
            c = g.centroid; ax.text(c.x, c.y, e.name, ha="center", va="center", fontsize=7)
        elif e.kind == "road":
            from matplotlib.path import Path as MPath
            from matplotlib.patches import PathPatch
            rs = _rings(g); v = [pt for r in rs for pt in r]
            codes = [c for r in rs for c in [1] + [2] * (len(r) - 2) + [79]]
            ax.add_patch(PathPatch(MPath(v, codes), fc="#cfcfcf", ec="#777", zorder=0))
            xs, ys = zip(*e.coords); ax.plot(xs, ys, "--", c="#555", lw=.7)
        elif e.kind == "crane":
            x, y = e.coords[0]
            ax.add_patch(Circle((x, y), e.props["radius"], fill=False, ec="blue", ls="--"))
            ax.plot(x, y, "s", c="blue"); ax.text(x, y - e.props["base"] - 1, e.name, ha="center", fontsize=7, color="blue")
        elif e.kind == "fence":
            xs, ys = zip(*e.coords); ax.plot(xs, ys, "-.", c="orange", lw=1.5)
        elif e.kind == "gate":
            xs, ys = zip(*g.exterior.coords); ax.fill(xs, ys, c="cyan"); ax.text(*e.coords[0], e.name, fontsize=7)
        elif e.kind == "utility":
            xs, ys = zip(*e.coords); ax.plot(xs, ys, ":", c={"DIEN": "red", "NUOC": "blue", "THOAT_NUOC": "green"}[e.layer], lw=1.5)
        elif e.kind == "note":
            ax.text(*e.coords[0], e.name, fontsize=8)
    ax.set_aspect("equal"); ax.autoscale(); ax.grid(alpha=.25)
    ax.set_title(f"Tổng mặt bằng thi công - {site.info.get('title', site.name)}")
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, bbox_inches="tight"); plt.close(fig)
    return path
