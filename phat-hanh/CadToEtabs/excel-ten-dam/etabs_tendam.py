# -*- coding: utf-8 -*-
"""Doc ten dam CAD tu ETABS (group "CAD-<ten>" do plugin CAD -> ETABS tao) ra CSV cho Excel.

  py -3 etabs_tendam.py --out ten_dam.csv

Cot: Story, Label, UniqueName, TenDamCAD, STT, Section, L_m
STT: thu tu nhip trong tung dam (cung tang, cung ten), tang theo X; dam doc: tang theo Y
(cung quy tac voi plugin AutoCAD). Can etabs_bridge.py (ham connect, out) dat cung thu muc.
"""
import argparse
import csv
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

PREFIX = "CAD-"
FRAME = 2          # eObjectType.Frame


def _out(res, n):
    from etabs_bridge import out
    return out(res, n)


def frame_ends(sm, name):
    (p1, p2), _ = _out(sm.FrameObj.GetPoints(name, "", ""), 2)
    pts = []
    for p in (p1, p2):
        (x, y, z), _ = _out(sm.PointObj.GetCoordCartesian(p, 0.0, 0.0, 0.0, "Global"), 3)
        pts.append((x, y, z))
    return pts


def order_key(a, b, d):
    """Vi tri trung diem nhip chieu len phuong d."""
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    return mx * d[0] + my * d[1]


def main_dir(spans):
    """Phuong chinh cua dam: tang X; gan nhu doc thi tang Y."""
    xs = [p for s in spans for p in (s["a"], s["b"])]
    dx = max(p[0] for p in xs) - min(p[0] for p in xs)
    dy = max(p[1] for p in xs) - min(p[1] for p in xs)
    # dung vector tong cua cac nhip (khong phu thuoc chieu ve)
    vx = vy = 0.0
    for s in spans:
        ex, ey = s["b"][0] - s["a"][0], s["b"][1] - s["a"][1]
        if ex < 0 or (abs(ex) < 1e-9 and ey < 0):
            ex, ey = -ex, -ey
        vx += ex; vy += ey
    L = math.hypot(vx, vy)
    if L < 1e-12:
        return (1.0, 0.0) if dx >= dy else (0.0, 1.0)
    vx, vy = vx / L, vy / L
    if abs(vx) < 1e-6:
        return (0.0, 1.0)
    return (vx, vy) if vx > 0 else (-vx, -vy)


def read_names(sm):
    """[{story,label,name,cad,stt,section,L}]"""
    (n, groups), _ = _out(sm.GroupDef.GetNameList(0, []), 2)
    (nf, frames), _ = _out(sm.FrameObj.GetNameList(0, []), 2)
    frames = set(frames or [])
    rows = {}
    for g in groups or []:
        if not g.startswith(PREFIX):
            continue
        cad = g[len(PREFIX):]
        (k, types, names), _ = _out(sm.GroupDef.GetAssignments(g, 0, [], []), 3)
        for t, nm in zip(types or [], names or []):
            if t != FRAME and nm not in frames:
                continue
            (lab, story), _ = _out(sm.FrameObj.GetLabelFromName(nm, "", ""), 2)
            (prop, _a), _ = _out(sm.FrameObj.GetSection(nm, "", ""), 2)
            a, b = frame_ends(sm, nm)
            rows[nm] = {"story": story, "label": lab, "name": nm, "cad": cad, "section": prop, "a": a, "b": b,
                        "L": math.hypot(b[0] - a[0], b[1] - a[1])}
    # STT theo (tang, ten CAD)
    by = {}
    for r in rows.values():
        by.setdefault((r["story"], r["cad"]), []).append(r)
    for spans in by.values():
        d = main_dir(spans)
        for i, s in enumerate(sorted(spans, key=lambda s: order_key(s["a"], s["b"], d)), 1):
            s["stt"] = i
    return sorted(rows.values(), key=lambda r: (r["story"], r["cad"], r["stt"]))


def write(path, rows):
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["Story", "Label", "UniqueName", "TenDamCAD", "STT", "Section", "L_m"])
        for r in rows:
            w.writerow([r["story"], r["label"], r["name"], r["cad"], r["stt"], r["section"], round(r["L"], 3)])


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    try:
        from etabs_bridge import connect, BridgeError
    except ImportError:
        print("Khong thay etabs_bridge.py canh etabs_tendam.py"); return 2
    try:
        sm = connect()
        old = sm.GetPresentUnits()
        sm.SetPresentUnits(6)          # kN_m_C
        try:
            rows = read_names(sm)
        finally:
            sm.SetPresentUnits(old)
        write(a.out, rows)
        print("OK %d dam" % len(rows))
        if not rows:
            print("ETABS chua co group 'CAD-<ten>'. Chay CE_TENDAM trong AutoCAD truoc.")
        return 0
    except Exception as e:                       # noqa: BLE001
        print("Loi: %s" % e)
        return 1


if __name__ == "__main__":
    sys.exit(main())
