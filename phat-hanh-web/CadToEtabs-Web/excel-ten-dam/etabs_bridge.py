# -*- coding: utf-8 -*-
"""Cau noi ETABS -> Excel (khong phu thuoc phien ban ETABS, can: Windows + pip install comtypes).

Lenh:
  ping    --out status.txt              kiem tra ket noi, ghi thong tin ETABS
  combos  --out combos.txt              liet ke ten combo
  extract --cfg cfg.txt --out out.csv   lay b,h,L va noi luc Start/Mid/End cua dam
  tables  --out tables.txt              liet ke bang du lieu ETABS co chu 'Strip' (kiem tra ten bang)
  strips  --cfg cfg.txt --out out.csv   lay M, V theo tram cua cac Design Strip (bang Strip Forces)
  beamdata --cfg cfg.txt --out forces.csv --out2 assign.csv   bang 'Beam Forces' + 'Frame Assignments - Sections' (thay cho copy/paste tu ETABS)

cfg.txt: moi dong  key=value ; key = cface (m) | CD | NH | DH | table  (CD/NH/DH co the lap nhieu dong)
Don vi doc tu ETABS: kN, m (tu dong dat roi tra lai don vi cu).
"""
import argparse, glob, importlib, os, sys

KN_M_C = 6                       # eUnits.kN_m_C
PROG_ID = "CSI.ETABS.API.ETABSObject"
TOL = 0.0005                     # m


class BridgeError(Exception):
    pass


# --------------------------------------------------------------------------- COM
def _fresh_wrapper(module):
    """Sinh lai wrapper comtypes khi ETABS duoc nang cap (GUID thu vien giu nguyen)."""
    import comtypes, comtypes.client, comtypes.typeinfo
    guid, major, minor = module.Library._reg_typelib_
    reg = comtypes.typeinfo.QueryPathOfRegTypeLib(comtypes.GUID(guid), major, minor).rstrip("\x00")
    cur = getattr(module, "typelib_path", "")
    if os.path.normcase(os.path.abspath(reg)) == os.path.normcase(os.path.abspath(cur)):
        return module
    gen_dir = os.path.dirname(module.__file__)
    wrapper = "_" + guid.strip("{}").replace("-", "_") + "_0_%s_%s" % (major, minor)
    for name in ("ETABSv1", wrapper):
        sys.modules.pop("comtypes.gen." + name, None)
        for p in glob.glob(os.path.join(gen_dir, name + ".py")) + glob.glob(os.path.join(gen_dir, "__pycache__", name + ".*")):
            os.remove(p)
    comtypes.client.GetModule(reg)
    return importlib.import_module("comtypes.gen.ETABSv1")


def connect():
    try:
        import comtypes.client
    except ImportError:
        raise BridgeError("Chua cai comtypes. Chay: py -3 -m pip install comtypes")
    helper_obj = comtypes.client.CreateObject("ETABSv1.Helper")
    mod = _fresh_wrapper(importlib.import_module("comtypes.gen.ETABSv1"))
    helper = helper_obj.QueryInterface(mod.cHelper)
    obj = helper.GetObject(PROG_ID)
    if not obj:
        raise BridgeError("Khong thay ETABS dang chay. Hay mo ETABS va mo mo hinh truoc.")
    return obj.SapModel


def out(res, n_out):
    """comtypes tra (out1..outN[, ret]); chuan hoa thanh (outs, ret)."""
    if not isinstance(res, tuple):
        res = (res,) if not isinstance(res, list) else (res,)
    # ETABS co the tra ve 1 danh sach chua tat ca: (['23.2.0', 0.0, 0],) -> mo goi
    if len(res) == 1 and isinstance(res[0], (list, tuple)) and len(res[0]) in (n_out, n_out + 1):
        res = tuple(res[0])
    if len(res) == n_out + 1:
        return res[:-1], res[-1]
    if len(res) == n_out:
        return res, 0
    raise BridgeError(("Ket qua COM co %d phan tu, mong doi %d: %r" % (len(res), n_out, res))[:400])


# --------------------------------------------------------------------------- doc ETABS
def info(sm):
    (ver, mv), _ = out(sm.GetVersion("", 0.0), 2)
    return {"version": ver, "model": sm.GetModelFilename(True), "locked": bool(sm.GetModelIsLocked())}


def combo_names(sm):
    (n, names), ret = out(sm.RespCombo.GetNameList(0, []), 2)
    if ret != 0:
        raise BridgeError("RespCombo.GetNameList loi (%s)" % ret)
    return list(names or [])


def beam_list(sm):
    """Dam duoc chon trong ETABS; neu khong chon gi -> tat ca khung."""
    (n, types, names), _ = out(sm.SelectObj.GetSelected(0, [], []), 3)
    chosen = [nm for t, nm in zip(types or [], names or []) if t == 2]
    if chosen:
        return chosen
    (n, names), _ = out(sm.FrameObj.GetNameList(0, []), 2)
    return list(names or [])


def is_beam(sm, name):
    (ori,), ret = out(sm.FrameObj.GetDesignOrientation(name, 0), 1)
    return ret != 0 or ori == 2          # 2 = Beam; khong doc duoc -> coi la dam


def section_size(sm, name):
    """(b, h) theo m; None neu khong phai tiet dien chu nhat."""
    (prop, _auto), _ = out(sm.FrameObj.GetSection(name, "", ""), 2)
    (_f, _m, t3, t2, _c, _n, _g), ret = out(sm.PropFrame.GetRectangle(prop, "", "", 0.0, 0.0, 0, "", ""), 7)
    if ret != 0 or not t3 or t3 <= 0:
        return None
    return t2, t3


def beam_length(sm, name):
    (p1, p2), _ = out(sm.FrameObj.GetPoints(name, "", ""), 2)
    (x1, y1, z1), _ = out(sm.PointObj.GetCoordCartesian(p1, 0.0, 0.0, 0.0), 3)
    (x2, y2, z2), _ = out(sm.PointObj.GetCoordCartesian(p2, 0.0, 0.0, 0.0), 3)
    return ((x2 - x1) ** 2 + (y2 - y1) ** 2 + (z2 - z1) ** 2) ** 0.5


def frame_force(sm, name, combos):
    """Tra ve list (station, M3, V2) cua tat ca ket qua trong cac combo."""
    sm.Results.Setup.DeselectAllCasesAndCombosForOutput()
    for c in combos:
        sm.Results.Setup.SetComboSelectedForOutput(c)
    outs, ret = out(sm.Results.FrameForce(name, 0, 0, *([[]] * 13)), 14)
    if ret != 0 or not outs[0]:
        return []
    sta, v2, m3 = outs[2], outs[9], outs[13]
    return list(zip(sta, m3, v2))


def envelope(rows, L, cface):
    """-> [(Mmin, Mmax, V)] cho Start, Mid, End; None neu khong co du lieu.
    Start/End: station gan dau/cuoi dam nhat (cach dau c = cface).
    Mid: M duong lon nhat (Mmax) lay tren TOAN BO nhip; M am (Mmin) va V lay trong 1/3 giua."""
    if not rows:
        return None
    x_start = min((r[0] for r in rows), key=lambda s: abs(s - cface))
    x_end = min((r[0] for r in rows), key=lambda s: abs(s - (L - cface)))
    ends = [lambda s: abs(s - x_start) < TOL, lambda s: abs(s - x_end) < TOL]
    res = []
    for z in ends[:1]:
        sel = [r for r in rows if z(r[0])]
        res.append((min(r[1] for r in sel), max(r[1] for r in sel), max((r[2] for r in sel), key=abs)))
    third = [r for r in rows if L / 3 - TOL <= r[0] <= 2 * L / 3 + TOL] or rows
    res.append((min(r[1] for r in third), max(r[1] for r in rows), max((r[2] for r in third), key=abs)))
    sel = [r for r in rows if ends[1](r[0])]
    res.append((min(r[1] for r in sel), max(r[1] for r in sel), max((r[2] for r in sel), key=abs)))
    return res


def extract(sm, cfg):
    if not sm.GetModelIsLocked():
        raise BridgeError("Mo hinh chua chay phan tich (chua khoa). Hay Run Analysis trong ETABS truoc.")
    if not cfg["CD"]:
        raise BridgeError("Chua chon combo CUONG DO (cot CD trong sheet CauHinh).")
    old_units = sm.GetPresentUnits()
    sm.SetPresentUnits(KN_M_C)
    lines, skipped = [], 0
    try:
        for name in beam_list(sm):
            if not is_beam(sm, name):
                continue
            size = section_size(sm, name)
            if size is None:
                skipped += 1; continue
            b, h = size
            L = beam_length(sm, name)
            cd = envelope(frame_force(sm, name, cfg["CD"]), L, cfg["cface"])
            if cd is None:
                skipped += 1; continue
            nh = (envelope(frame_force(sm, name, cfg["NH"]), L, cfg["cface"]) if cfg["NH"] else None) or [(0, 0, 0)] * 3
            dh = (envelope(frame_force(sm, name, cfg["DH"]), L, cfg["cface"]) if cfg["DH"] else None) or [(0, 0, 0)] * 3
            (lab, story), _ = out(sm.FrameObj.GetLabelFromName(name, "", ""), 2)
            for i, pos in enumerate(("Start", "Mid", "End")):
                lines.append([story, name, round(b * 1000), round(h * 1000), round(L * 1000), pos,
                              cd[i][0], cd[i][1], cd[i][2], nh[i][0], nh[i][1], dh[i][0], dh[i][1], lab])
    finally:
        sm.SetPresentUnits(old_units)
    return lines, skipped


# --------------------------------------------------------------------------- Design Strip
def list_tables(sm):
    (n, keys, names, _imp), ret = out(sm.DatabaseTables.GetAvailableTables(0, [], [], []), 4)
    return list(zip(keys or [], names or []))


def read_table(sm, key):
    """-> (fields, rows) cua bang du lieu ETABS (don vi hien hanh)."""
    (_fk, _ver, fields, n, data), ret = out(sm.DatabaseTables.GetTableForDisplayArray(key, [], "All", 0, [], 0, []), 5)
    if ret != 0:
        raise BridgeError("Khong doc duoc bang '%s' (ma %s)" % (key, ret))
    fields = list(fields or [])
    k = len(fields)
    data = list(data or [])
    return fields, [data[i * k:(i + 1) * k] for i in range(int(n))]


def pick_col(fields, *cands):
    low = [f.lower() for f in fields]
    for c in cands:
        if c.lower() in low:
            return low.index(c.lower())
    for c in cands:
        for i, f in enumerate(low):
            if c.lower() in f:
                return i
    raise BridgeError("Bang strip khong co cot %s. Cac cot hien co: %s" % (cands, ", ".join(fields)))


def find_strip_table(sm, forced=None):
    if forced:
        return forced
    tabs = list_tables(sm)
    cand = [k for k, nm in tabs if "strip" in (k + " " + nm).lower() and "force" in (k + " " + nm).lower()]
    if not cand:
        raise BridgeError("Khong tim thay bang Strip Forces. Bang co chu 'Strip': %s" %
                          "; ".join("%s (%s)" % t for t in tabs if "strip" in (t[0] + t[1]).lower()) or "khong co")
    return cand[0]


def strip_rows(sm, table, combos):
    """-> list (strip, station, M, V) cua tat ca ban ghi trong cac combo da chon."""
    db = sm.DatabaseTables
    try:
        db.SetLoadCasesSelectedForDisplay([])
    except Exception:
        pass
    db.SetLoadCombinationsSelectedForDisplay(list(combos))
    fields, rows = read_table(sm, table)
    ist = pick_col(fields, "Strip", "StripName", "Name")
    ista = pick_col(fields, "Station", "StripStation", "Sta")
    im = pick_col(fields, "M3", "Moment", "Mu", "M")
    iv = pick_col(fields, "V2", "Shear", "V")
    res = []
    for r in rows:
        try:
            res.append((r[ist], round(float(r[ista]), 3), float(r[im]), float(r[iv])))
        except ValueError:
            continue
    return res


def extract_strips(sm, cfg):
    if not sm.GetModelIsLocked():
        raise BridgeError("Mo hinh chua chay phan tich (chua khoa). Hay Run Analysis trong ETABS truoc.")
    if not cfg["CD"]:
        raise BridgeError("Chua chon combo CUONG DO (cot CD trong sheet CauHinh).")
    old_units = sm.GetPresentUnits()
    sm.SetPresentUnits(KN_M_C)
    try:
        table = find_strip_table(sm, cfg.get("table"))
        agg = {}
        for gi, grp in enumerate(("CD", "NH", "DH")):
            if not cfg[grp]:
                continue
            for strip, sta, m, v in strip_rows(sm, table, cfg[grp]):
                e = agg.setdefault((strip, sta), [[1e30, -1e30, 0.0] for _ in range(3)])
                g = e[gi]
                g[0] = min(g[0], m); g[1] = max(g[1], m)
                if abs(v) > abs(g[2]):
                    g[2] = v
    finally:
        sm.SetPresentUnits(old_units)
    lines = []
    for (strip, sta) in sorted(agg, key=lambda k: (k[0], k[1])):
        g = agg[(strip, sta)]
        z = lambda x: 0.0 if abs(x) > 1e20 else x
        lines.append([strip, sta, z(g[0][0]), z(g[0][1]), g[0][2], z(g[1][0]), z(g[1][1]), z(g[2][0]), z(g[2][1])])
    return lines, table


# --------------------------------------------------------------------------- Beam Forces + Frame Assignments (thay copy/paste)
def table_key(sm, names, hints):
    tabs = list_tables(sm)
    norm = lambda t: " ".join(t.lower().replace(":", " ").split())
    for k, nm in tabs:
        if norm(nm) in names or norm(k) in names:
            return k
    for k, nm in tabs:
        if any(h in norm(k) or h in norm(nm) for h in hints):
            return k
    raise BridgeError("Khong tim thay bang %s. Cac bang co 'Beam'/'Frame': %s" % (sorted(names)[0],
                      "; ".join("%s (%s)" % t for t in tabs if "beam" in (t[0] + t[1]).lower() or "frame assign" in (t[0] + t[1]).lower())))


def selected_unique_names(sm):
    (n, types, names), _ = out(sm.SelectObj.GetSelected(0, [], []), 3)
    return {nm for t, nm in zip(types or [], names or []) if t == 2}


def find_assign_table(sm):
    """Tim bang gan tiet dien co cot Design Section (ETABS co nhieu bang 'Frame Assignments - ...';
    bang 'Section Properties' chi co Shape/SectProp nen khong dung duoc)."""
    cands = [(k, nm) for k, nm in list_tables(sm) if "frame assign" in (k + " " + nm).lower()]
    cands.sort(key=lambda t: ("summary" not in (t[0] + t[1]).lower(), t[1]))
    seen = []
    for k, nm in cands:
        try:
            f, r = read_table(sm, k)
        except Exception:
            continue
        seen.append("%s [%s]" % (nm, ", ".join(f)))
        try:
            pick_col(f, "DesignSection", "Design Section", "DesignSect")
        except BridgeError:
            continue
        return f, r
    raise BridgeError("Khong co bang 'Frame Assignments' nao co cot Design Section (DesignSect). Da thu: " + "; ".join(seen))


def beam_tables(sm, cfg):
    """-> (forces_rows, assign_rows) giong 2 bang copy tu ETABS:
    forces: Story, Beam, Output Case, Station, P, V2, V3, T, M2, M3
    assign: Story, Label, Unique Name, Design Type, Section Type, Analysis Section, Design Procedure, Design Section"""
    if not sm.GetModelIsLocked():
        raise BridgeError("Mo hinh chua chay phan tich (chua khoa). Hay Run Analysis trong ETABS truoc.")
    if not cfg["CD"]:
        raise BridgeError("Chua chon combo (cot 'Chon' trong sheet ETABS API).")
    old_units = sm.GetPresentUnits()
    sm.SetPresentUnits(KN_M_C)
    try:
        kf = table_key(sm, {"beam forces", "element forces - beams"}, ["element forces - beams"])
        db = sm.DatabaseTables
        try:
            db.SetLoadCasesSelectedForDisplay([])
        except Exception:
            pass
        db.SetLoadCombinationsSelectedForDisplay(list(cfg["CD"]))
        ff, fr = read_table(sm, kf)
        fa, ar = find_assign_table(sm)
        sel = selected_unique_names(sm)
    finally:
        sm.SetPresentUnits(old_units)
    c = lambda fields, *cand: pick_col(fields, *cand)
    iS, iB, iC, iSt = c(ff, "Story"), c(ff, "Beam", "Label", "Name"), c(ff, "OutputCase", "Output Case"), c(ff, "Station")
    iV2, iT, iM3 = c(ff, "V2"), c(ff, "T"), c(ff, "M3")
    iP, iV3, iM2 = c(ff, "P"), c(ff, "V3"), c(ff, "M2")
    jS, jL, jU = c(fa, "Story"), c(fa, "Label"), c(fa, "UniqueName", "Unique Name")
    def opt(*cand):
        try:
            return pick_col(fa, *cand)
        except BridgeError:
            return None
    jD = opt("DesignType", "Design Type", "Type")
    jT = opt("SectionType", "Section Type")
    jA = opt("AnalysisSection", "Analysis Section", "AnalysisSect")
    jP = opt("DesignProcedure", "Design Procedure")
    jDs = pick_col(fa, "DesignSection", "Design Section", "DesignSect")
    g = lambda r, j: r[j] if j is not None else ""
    have = {(r[iS], r[iB]) for r in fr}
    assign = []
    for r in ar:
        if (r[jS], r[jL]) not in have:
            continue
        if sel and r[jU] not in sel:
            continue
        assign.append([r[jS], r[jL], r[jU], g(r, jD), g(r, jT), g(r, jA), g(r, jP), r[jDs]])
    keep = {(a[0], a[1]) for a in assign}
    forces = []
    for r in fr:
        if (r[iS], r[iB]) not in keep:
            continue
        try:
            forces.append([r[iS], r[iB], r[iC], round(float(r[iSt]), 4)] + [float(r[i]) for i in (iP, iV2, iV3, iT, iM2, iM3)])
        except ValueError:
            continue
    return forces, assign


# --------------------------------------------------------------------------- file I/O
def read_cfg(path):
    cfg = {"cface": 0.0, "CD": [], "NH": [], "DH": []}
    with open(path, encoding="cp1252", errors="replace") as f:
        for ln in f:
            ln = ln.strip()
            if "=" not in ln:
                continue
            k, v = ln.split("=", 1)
            if k == "cface":
                cfg["cface"] = float(v)
            elif k == "table":
                cfg["table"] = v
            elif k in ("CD", "NH", "DH") and v:
                cfg[k].append(v)
    return cfg


def clean(s):
    return str(s).replace(",", " ").replace("\r", " ").replace("\n", " ")


def write_csv(path, lines):
    with open(path, "w", encoding="cp1252", errors="replace", newline="") as f:
        for r in lines:
            f.write(",".join(clean(x) if isinstance(x, str) else ("%.4f" % x if isinstance(x, float) else str(x)) for x in r) + "\r\n")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["ping", "combos", "extract", "tables", "strips", "beamdata"])
    ap.add_argument("--out", required=True)
    ap.add_argument("--cfg")
    ap.add_argument("--out2")
    a = ap.parse_args(argv)
    try:
        sm = connect()
        if a.cmd == "ping":
            i = info(sm)
            with open(a.out, "w", encoding="cp1252", errors="replace") as f:
                f.write("version=%s\nmodel=%s\nlocked=%s\n" % (i["version"], i["model"], i["locked"]))
        elif a.cmd == "combos":
            with open(a.out, "w", encoding="cp1252", errors="replace") as f:
                f.write("\r\n".join(combo_names(sm)))
        elif a.cmd == "tables":
            with open(a.out, "w", encoding="cp1252", errors="replace") as f:
                f.write("\r\n".join("%s | %s" % t for t in list_tables(sm) if "strip" in (t[0] + t[1]).lower()))
        elif a.cmd == "beamdata":
            forces, assign = beam_tables(sm, read_cfg(a.cfg))
            write_csv(a.out, forces)
            write_csv(a.out2, assign)
            print("forces=%d beams=%d" % (len(forces), len(assign)))
        elif a.cmd == "strips":
            lines, table = extract_strips(sm, read_cfg(a.cfg))
            write_csv(a.out, lines)
            print("table=%s strips=%d rows=%d" % (table, len({l[0] for l in lines}), len(lines)))
        else:
            lines, skipped = extract(sm, read_cfg(a.cfg))
            write_csv(a.out, lines)
            print("beams=%d skipped=%d" % (len(lines) // 3, skipped))
        return 0
    except BridgeError as e:
        print("LOI: %s" % e); return 2
    except Exception as e:                          # noqa
        print("LOI: %s: %s" % (type(e).__name__, e)); return 3


if __name__ == "__main__":
    sys.exit(main())
