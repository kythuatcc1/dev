# -*- coding: utf-8 -*-
"""Doc ten dam CAD tu ETABS (group "CAD-<ten>" do plugin CAD -> ETABS tao) ra CSV cho Excel.

  py -3 etabs_tendam.py --out ten_dam.csv

Cot: Story, Label, UniqueName, TenDamCAD, STT, Nhip, Section, L_m
  Nhip: thu tu nhip trong 1 dam lien tuc (ETABS chia doan tai nut cot / dam phu), tang theo X; dam doc: tang Y
  STT : so thu tu sap xep trong tang -> cac nhip cua 1 dam lien tuc lien so nhau, dam gan nhau gan so nhau:
        dam ngang truoc (theo truc Y roi X), dam doc sau (theo truc X roi Y)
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
    """[{story,label,name,cad,stt,nhip,section,L}]"""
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
    # tach tung dam lien tuc: cac nhip cung ten, song song, chung dau mut
    by = {}
    for r in rows.values():
        by.setdefault((r["story"], r["cad"]), []).append(r)
    runs = {}
    for (story, cad), spans in by.items():
        for run in split_runs(spans):
            d = main_dir(run)
            run.sort(key=lambda s: order_key(s["a"], s["b"], d))
            for i, s in enumerate(run, 1):
                s["nhip"] = i
            runs.setdefault(story, []).append(run)
    for story, lst in runs.items():
        stt = 0
        for run in sorted(lst, key=run_key):
            for s in run:
                stt += 1
                s["stt"] = stt
    return sorted(rows.values(), key=lambda r: (r["story"], r["stt"]))


def _para(s, t, tol_deg=10.0):
    a1 = math.atan2(s["b"][1] - s["a"][1], s["b"][0] - s["a"][0])
    a2 = math.atan2(t["b"][1] - t["a"][1], t["b"][0] - t["a"][0])
    d = abs(a1 - a2) % math.pi
    return min(d, math.pi - d) <= math.radians(tol_deg)


def _touch(s, t, tol=0.01):
    return any(math.hypot(p[0] - q[0], p[1] - q[1]) <= tol for p in (s["a"], s["b"]) for q in (t["a"], t["b"]))


def split_runs(spans):
    """Nhom cac nhip song song noi dau voi nhau (1 dam lien tuc)."""
    par = list(range(len(spans)))

    def f(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i
    for i in range(len(spans)):
        for j in range(i + 1, len(spans)):
            if _para(spans[i], spans[j]) and _touch(spans[i], spans[j]):
                par[f(i)] = f(j)
    g = {}
    for i, s in enumerate(spans):
        g.setdefault(f(i), []).append(s)
    return list(g.values())


def run_key(run):
    """Dam ngang (|dx|>=|dy|) truoc: theo truc Y roi X dau; dam doc sau: theo truc X roi Y dau."""
    xs = [p for s in run for p in (s["a"], s["b"])]
    dx = max(p[0] for p in xs) - min(p[0] for p in xs)
    dy = max(p[1] for p in xs) - min(p[1] for p in xs)
    if dx >= dy:
        a = min(xs, key=lambda p: (p[0], p[1]))
        return (0, round(a[1], 3), a[0])
    a = min(xs, key=lambda p: (p[1], p[0]))
    return (1, round(a[0], 3), a[1])


def write(path, rows):
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["Story", "Label", "UniqueName", "TenDamCAD", "STT", "Nhip", "Section", "L_m"])
        for r in rows:
            w.writerow([r["story"], r["label"], r["name"], r["cad"], r["stt"], r["nhip"], r["section"], round(r["L"], 3)])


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
