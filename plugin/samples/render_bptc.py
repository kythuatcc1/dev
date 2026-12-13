# Ve anh xem truoc ban 0.3 tu file JSON cua "CC1Scaffold.Cli bptc": mat bang toan san + 2 mat cat co bang chu thich.
# python3 render_bptc.py <CC1_Library.dxf> <demo.json> <thu muc ra>
import json, sys, math, ezdxf
from ezdxf.addons import Importer
from ezdxf.addons.drawing import RenderContext, Frontend
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
from ezdxf.addons.drawing.config import Configuration, BackgroundPolicy
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
lib = ezdxf.readfile(sys.argv[1]); d = json.load(open(sys.argv[2])); out = sys.argv[3]
LAY = {"!CC1 VAT TU - 20":20,"!CC1 SHORING":20,"!CC1 NET THAY":2,"!CC1 NET KHUAT":5,"!CC1 NET MANH":250,"!CC1 TRUC":250,
       "!CC1 HATCH":9,"!CC1 KIEM TRA":3,"!CC1 KC SAN D200":4,"!CC1 KC DAM":1,"!CC1 ZONE":6,"!CC1 GIANG CHEO":30}
def new_doc(blocks):
    doc = ezdxf.new("R2018", setup=True); ds = doc.dimstyles.get("EZDXF")
    ds.dxf.dimtxt = 140; ds.dxf.dimasz = 80; ds.dxf.dimexe = 60; ds.dxf.dimexo = 60; ds.dxf.dimgap = 30; ds.dxf.dimtad = 1; ds.dxf.dimdec = 0; ds.dxf.dimlfac = 1
    for n, c in LAY.items(): doc.layers.add(n, color=c)
    imp = Importer(lib, doc); imp.import_blocks(sorted(blocks)); imp.finalize()
    return doc
def save_png(doc, path, w, h, dpi=120, box=None):
    fig = plt.figure(figsize=(w, h)); ax = fig.add_axes([0, 0, 1, 1])
    cfg = Configuration(background_policy=BackgroundPolicy.WHITE, lineweight_scaling=0.6)
    Frontend(RenderContext(doc), MatplotlibBackend(ax), config=cfg).draw_layout(doc.modelspace(), finalize=True)
    if box: ax.set_xlim(box[0], box[2]); ax.set_ylim(box[1], box[3])
    fig.savefig(path, dpi=dpi, facecolor="white"); plt.close(fig)
P = lambda p: (p["X"], p["Y"])
def text(msp, s, x, y, h, layer, color=None, center=False):
    a = {"layer": layer}
    if color: a["color"] = color
    t = msp.add_text(s, height=h, dxfattribs=a)
    if center: t.set_placement((x, y), align=ezdxf.enums.TextEntityAlignment.MIDDLE_CENTER)
    else: t.set_placement((x, y))

# ---------------- mat bang ----------------
blocks = {p["Block"] for l in d["layouts"] for p in l["Placements"]}
doc = new_doc(blocks); msp = doc.modelspace()
for z in d["zones"]:
    msp.add_lwpolyline([P(p) for p in z["Outline"]], close=True, dxfattribs={"layer": "!CC1 ZONE", "const_width": 40})
    x0 = min(p["X"] for p in z["Outline"]); y1 = max(p["Y"] for p in z["Outline"])
    text(msp, f'ZONE {z["Name"]} - H tang {z["FloorHeight"]:.0f}', x0 + 200, y1 - 450, 260, "!CC1 ZONE")
for pn in d["panels"]: msp.add_lwpolyline([P(p) for p in pn], close=True, dxfattribs={"layer": "!CC1 KC SAN D200"})
for b in d["beams"]: msp.add_lwpolyline([P(p) for p in b["Outline"]], close=True, dxfattribs={"layer": "!CC1 KC DAM"})
for x in (0, 7500, 15000):
    for y in (0, 6000, 12000):
        msp.add_lwpolyline([(x-200, y-200), (x+200, y-200), (x+200, y+200), (x-200, y+200)], close=True, dxfattribs={"layer": "!CC1 NET THAY"})
        h = msp.add_hatch(color=8, dxfattribs={"layer": "!CC1 HATCH"}); h.paths.add_polyline_path([(x-200, y-200), (x+200, y-200), (x+200, y+200), (x-200, y+200)])
for l in d["layouts"]:
    for p in l["Placements"]:
        msp.add_blockref(p["Block"], P(p), dxfattribs={"rotation": p["RotDeg"], "layer": p["Layer"], "xscale": p.get("ScaleX", 1)})
    for a, b in l["Secondary"]: msp.add_line(P(a), P(b), dxfattribs={"layer": "!CC1 NET KHUAT", "color": 8})
    for a, b in l["Primary"]: msp.add_line(P(a), P(b), dxfattribs={"layer": "!CC1 NET KHUAT"})
    for br in l["Braces"]:
        o = br["Out"]; a = (br["A"]["X"] + o["X"]*120, br["A"]["Y"] + o["Y"]*120); b = (br["B"]["X"] + o["X"]*120, br["B"]["Y"] + o["Y"]*120)
        msp.add_lwpolyline([P(br["A"]), a, b, P(br["B"])], dxfattribs={"layer": "!CC1 GIANG CHEO"}); msp.add_line(a, P(br["B"]), dxfattribs={"layer": "!CC1 GIANG CHEO"})
    if l["Kind"] == "San":
        xs = [p["X"] for p in l["Outline"]]; ys = [p["Y"] for p in l["Outline"]]
        cx, cy = (min(xs)+max(xs))/2, (min(ys)+max(ys))/2
        sysn = "RL" if l["SystemName"] == "Ringlock" else "NEM"
        px = l["Xs"][1]-l["Xs"][0] if len(l["Xs"]) > 1 else 0; py = l["Ys"][1]-l["Ys"][0] if len(l["Ys"]) > 1 else 0
        text(msp, f'{sysn} {px:.0f}x{py:.0f} - day van +{l["Soffit"]:.0f}', cx, cy + 130, 170, "!CC1 NET MANH", center=True)
        text(msp, f'Cot {l["Posts"]} | N/[N] = {l["Util"]*100:.0f}% {"DAT" if l["Ok"] else "KHONG DAT"}', cx, cy - 130, 150, "!CC1 KIEM TRA", 3 if l["Ok"] else 1, center=True)
for k, (a, b) in enumerate(d["cutLines"]):
    msp.add_line(P(a), P(b), dxfattribs={"layer": "!CC1 NET MANH", "color": 1, "linetype": "DASHED", "ltscale": 20})
    for q in (a, b): text(msp, str(k+1), q["X"], q["Y"], 380, "!CC1 NET MANH", 1, center=True)
for i in range(2):
    msp.add_linear_dim(base=(0, -1600), p1=(7500*i, 0), p2=(7500*(i+1), 0), dxfattribs={"layer": "!CC1 NET MANH"}).render()
    msp.add_linear_dim(base=(-1600, 0), p1=(0, 6000*i), p2=(0, 6000*(i+1)), angle=90, dxfattribs={"layer": "!CC1 NET MANH"}).render()
text(msp, "MAT BANG BO TRI GIAO CHONG SAN TANG (BAN 0.3 - SO LIEU MAU)", 0, 13900, 380, "!CC1 NET MANH")
doc.saveas(f"{out}/v03_mat_bang.dxf"); save_png(doc, f"{out}/v03_mat_bang.png", 16, 13)
save_png(doc, f"{out}/v03_mat_bang_chi_tiet.png", 14, 10, 130, (5200, 5000, 12400, 10200))

# ---------------- mat cat ----------------
for key, name in (("cut1", "1-1"), ("cut2", "2-2")):
    s = d[key]; doc = new_doc({p["Block"] for p in s["Placements"]}); msp = doc.modelspace()
    for p in s["Placements"]: msp.add_blockref(p["Block"], P(p), dxfattribs={"rotation": p["RotDeg"], "layer": p["Layer"], "xscale": p.get("ScaleX", 1)})
    for r in s["Rects"]:
        pts = [(r["X0"], r["Y0"]), (r["X1"], r["Y0"]), (r["X1"], r["Y1"]), (r["X0"], r["Y1"])]
        msp.add_lwpolyline(pts, close=True, dxfattribs={"layer": r["Layer"]})
        if r["Kind"] == "be tong san":
            h = msp.add_hatch(dxfattribs={"layer": "!CC1 HATCH"}); h.set_pattern_fill("AR-CONC", scale=1.5); h.paths.add_polyline_path(pts)
    for l in s["Lines"]: msp.add_line((l["X0"], l["Y0"]), (l["X1"], l["Y1"]), dxfattribs={"layer": l["Layer"]})
    for t in s["Labels"]:
        text(msp, t["Text"], t["X"], t["Y"], 260, t["Layer"], 1)
    for dm in s["Dims"]:
        if dm["Vertical"]: msp.add_linear_dim(base=(dm["X0"]+dm["Offset"], dm["Y0"]), p1=(dm["X0"], dm["Y0"]), p2=(dm["X1"], dm["Y1"]), angle=90, dxfattribs={"layer": dm["Layer"]}).render()
        else: msp.add_linear_dim(base=(dm["X0"], dm["Y0"]+dm["Offset"]), p1=(dm["X0"], dm["Y0"]), p2=(dm["X1"], dm["Y1"]), dxfattribs={"layer": dm["Layer"]}).render()
    xmax = max([p["X"] for p in s["Placements"]] + [r["X1"] for r in s["Rects"]])
    ytop = max([r["Y1"] for r in s["Rects"]] + [0])
    msp.add_line((-1500, 0), (xmax + 1500, 0), dxfattribs={"layer": "!CC1 NET THAY"})
    text(msp, f"MAT CAT {name}", 0, ytop + 900, 380, "!CC1 NET MANH")
    # bang chu thich
    tx, ty, rh, cw = xmax + 2500, ytop + 400, 420, (700, 4200, 5200)
    rows = [["STT", "VAT TU / NHOM", "QUY CACH"]] + s["Legend"]
    W = sum(cw)
    for i in range(len(rows) + 1): msp.add_line((tx, ty - i*rh), (tx + W, ty - i*rh), dxfattribs={"layer": "!CC1 NET MANH"})
    x = tx
    for c in (0,) + tuple(cw):
        x += c; msp.add_line((x, ty), (x, ty - len(rows)*rh), dxfattribs={"layer": "!CC1 NET MANH"})
    msp.add_line((tx, ty), (tx, ty - len(rows)*rh), dxfattribs={"layer": "!CC1 NET MANH"})
    for i, row in enumerate(rows):
        x = tx
        for c, val in zip(cw, row):
            text(msp, str(val)[:46], x + 80, ty - (i + 1)*rh + 120, 150, "!CC1 NET MANH"); x += c
    doc.saveas(f"{out}/v03_mat_cat_{name}.dxf"); save_png(doc, f"{out}/v03_mat_cat_{name}.png", 20, 7)
print("ok")
