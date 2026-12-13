import json, sys, ezdxf
from ezdxf.addons import Importer
from ezdxf.addons.drawing import RenderContext, Frontend
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
from ezdxf.addons.drawing.config import Configuration, BackgroundPolicy
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
lib = ezdxf.readfile(sys.argv[1]); d = json.load(open(sys.argv[2])); out = sys.argv[3]
LAY = {"!CC1 VAT TU - 20":20,"!CC1 SHORING":20,"!CC1 NET THAY":2,"!CC1 NET KHUAT":5,"!CC1 NET MANH":250,"!CC1 TRUC":250,"!CC1 HATCH":9,"!CC1 KIEM TRA":3}
def save_png(doc, path, w=14, h=10):
    fig = plt.figure(figsize=(w, h)); ax = fig.add_axes([0,0,1,1])
    cfg = Configuration(background_policy=BackgroundPolicy.WHITE, lineweight_scaling=0.6)
    Frontend(RenderContext(doc), MatplotlibBackend(ax), config=cfg).draw_layout(doc.modelspace(), finalize=True)
    fig.savefig(path, dpi=110, facecolor="white"); plt.close(fig)
for sysname, sd in d.items():
    for view in ("plan", "section"):
        doc = ezdxf.new("R2018", setup=True); msp = doc.modelspace(); ds = doc.dimstyles.get("EZDXF"); ds.dxf.dimtxt = 140; ds.dxf.dimasz = 80; ds.dxf.dimexe = 60; ds.dxf.dimexo = 60; ds.dxf.dimgap = 30; ds.dxf.dimtad = 1; ds.dxf.dimdec = 0; ds.dxf.dimlfac = 1
        for n, c in LAY.items(): doc.layers.add(n, color=c)
        imp = Importer(lib, doc)
        pl = sd["Placements"] if view == "plan" else sd["Section"]["Placements"]
        imp.import_blocks(sorted({p["Block"] for p in pl})); imp.finalize()
        for p in pl:
            msp.add_blockref(p["Block"], (p["X"], p["Y"]), dxfattribs={"rotation": p["RotDeg"], "layer": p["Layer"], "xscale": p.get("ScaleX", 1)})
        if view == "plan":
            xs, ys = sd["Xs"], sd["Ys"]
            # bien san, cot, dam (cung du lieu demo)
            msp.add_lwpolyline([(0,0),(9000,0),(9000,7200),(0,7200)], close=True, dxfattribs={"layer":"!CC1 NET THAY"})
            msp.add_lwpolyline([(4300,3400),(4700,3400),(4700,3800),(4300,3800)], close=True, dxfattribs={"layer":"!CC1 NET THAY"})
            for y in (3450, 3750): msp.add_line((0,y),(9000,y), dxfattribs={"layer":"!CC1 NET KHUAT"})
            for i in range(len(xs)-1):
                msp.add_linear_dim(base=(0, ys[0]-700), p1=(xs[i], ys[0]), p2=(xs[i+1], ys[0]), dxfattribs={"layer":"!CC1 NET MANH"}).render()
            for j in range(len(ys)-1):
                msp.add_linear_dim(base=(xs[0]-700, 0), p1=(xs[0], ys[j]), p2=(xs[0], ys[j+1]), angle=90, dxfattribs={"layer":"!CC1 NET MANH"}).render()
            for y in ys: msp.add_line((-300, y), (9300, y), dxfattribs={"layer":"!CC1 NET KHUAT"})
            for p in sd["Check"]["Posts"]:
                u = p["Util"]; c = 1 if u > 1 else 2 if u > .85 else 3
                msp.add_text(f'{p["N"]:.1f}', height=90, dxfattribs={"layer":"!CC1 KIEM TRA","color":c}).set_placement((p["World"]["X"]+80, p["World"]["Y"]+80))
        else:
            s = sd["Section"]
            for r in s["Rects"]:
                msp.add_lwpolyline([(r["X0"],r["Y0"]),(r["X1"],r["Y0"]),(r["X1"],r["Y1"]),(r["X0"],r["Y1"])], close=True, dxfattribs={"layer":r["Layer"]})
                if r["Kind"] == "be tong san":
                    h = msp.add_hatch(dxfattribs={"layer":"!CC1 HATCH"}); h.set_pattern_fill("AR-CONC", scale=1.5)
                    h.paths.add_polyline_path([(r["X0"],r["Y0"]),(r["X1"],r["Y0"]),(r["X1"],r["Y1"]),(r["X0"],r["Y1"])])
            for l in s["Lines"]: msp.add_line((l["X0"],l["Y0"]),(l["X1"],l["Y1"]), dxfattribs={"layer":l["Layer"]})
            for t in s["Labels"]: msp.add_text(t["Text"], height=110, dxfattribs={"layer":t["Layer"]}).set_placement((t["X"],t["Y"]))
            for dm in s["Dims"]:
                if dm["Vertical"]:
                    msp.add_linear_dim(base=(dm["X0"]+dm["Offset"],dm["Y0"]), p1=(dm["X0"],dm["Y0"]), p2=(dm["X1"],dm["Y1"]), angle=90, dxfattribs={"layer":dm["Layer"]}).render()
                else:
                    msp.add_linear_dim(base=(dm["X0"],dm["Y0"]+dm["Offset"]), p1=(dm["X0"],dm["Y0"]), p2=(dm["X1"],dm["Y1"]), dxfattribs={"layer":dm["Layer"]}).render()
        pass
        name = f"{out}/{sysname}_{view}"
        doc.saveas(name + ".dxf"); save_png(doc, name + ".png", 14 if view=="plan" else 16, 11 if view=="plan" else 7)
        print(name)
