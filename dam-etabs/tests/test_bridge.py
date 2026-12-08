import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import etabs_bridge as eb

class Setup:
    def __init__(s): s.sel = []
    def DeselectAllCasesAndCombosForOutput(s): s.sel = []; return 0
    def SetComboSelectedForOutput(s, n, v=True): s.sel.append(n); return 0
class Results:
    def __init__(s, m): s.Setup = Setup(); s.m = m
    def FrameForce(s, name, t, *outs):
        assert len(outs) == 14, 'FrameForce can du 14 tham so out'
        # station m: 0,1,2,3,4,5,6 ; M3 depends on combo
        sta = [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0]
        base = {"ENV": [-80, -20, 30, 40, 30, -20, -90], "NH": [-60, -10, 20, 28, 20, -10, -65]}
        m3, v2 = [], []
        for c in s.Setup.sel:
            m3 += base[c]; v2 += [50, 30, 10, -5, -25, -40, -60]
        n = len(sta) * len(s.Setup.sel)
        return (n, ["b"] * n, sta * len(s.Setup.sel), [], [], [], [], [], [], v2, [], [], [], m3, 0)
class Model:
    def __init__(s): s.Results = Results(s); s.units = 5
    def GetModelIsLocked(s): return True
    def GetPresentUnits(s): return s.units
    def SetPresentUnits(s, u): s.units = u; return 0
    class SelectObj:
        @staticmethod
        def GetSelected(a, b, c): return (1, [2], ["B1"], 0)
    class FrameObj:
        @staticmethod
        def GetDesignOrientation(n, o): return (2, 0)
        @staticmethod
        def GetSection(n, a, b): return ("B300x600", False, 0)
        @staticmethod
        def GetPoints(n, a, b): return ("1", "2", 0)
        @staticmethod
        def GetLabelFromName(n, a, b): return ("B12", "Story3", 0)
    class PropFrame:
        @staticmethod
        def GetRectangle(p, *a):
            assert len(a) == 7
            return ("", "C30", 0.6, 0.3, 0, "", "", 0)
    class PointObj:
        @staticmethod
        def GetCoordCartesian(p, x, y, z): return ((0.0 if p == "1" else 6.0), 0.0, 3.0, 0)

def test_extract():
    sm = Model()
    lines, skipped = eb.extract(sm, {"cface": 0.0, "CD": ["ENV"], "NH": ["NH"], "DH": []})
    assert skipped == 0 and len(lines) == 3 and sm.units == 5
    st, mid, end = lines
    assert st[:6] == ["Story3", "B1", 300, 600, 6000, "Start"] and st[13] == "B12"
    assert (st[6], st[7], st[8]) == (-80, -80, 50)          # Start: station 0
    assert (mid[6], mid[7], mid[8]) == (30, 40, -25)        # Mid: stations 2..4, |V| max = 25 (station 4)
    assert (end[6], end[7], end[8]) == (-90, -90, -60)
    assert (st[9], st[10]) == (-60, -60) and (st[11], st[12]) == (0, 0)

def test_csv():
    sm = Model(); lines, _ = eb.extract(sm, {"cface": 0.0, "CD": ["ENV"], "NH": [], "DH": []})
    p = os.path.join(tempfile.mkdtemp(), "o.csv"); eb.write_csv(p, lines)
    rows = open(p).read().split("\r\n")[:3]
    assert rows[0].split(",")[:6] == ["Story3", "B1", "300", "600", "6000", "Start"]

def test_info_and_combos():
    class M(Model):
        def GetVersion(s, v, n): return ("22.3.0", 22.3, 0)
        def GetModelFilename(s, b): return "x.edb"
        class RespCombo:
            @staticmethod
            def GetNameList(n, names): return (2, ["ENV", "NH"], 0)
    sm = M()
    assert eb.info(sm)["version"] == "22.3.0"
    assert eb.combo_names(sm) == ["ENV", "NH"]

def test_out_unwraps_nested():
    assert eb.out((["23.2.0", 0.0, 0],), 2) == (("23.2.0", 0.0), 0)
    assert eb.out(("23.2.0", 0.0, 0), 2) == (("23.2.0", 0.0), 0)
    assert eb.out(([3, ["a", "b", "c"], 0],), 2) == ((3, ["a", "b", "c"]), 0)
    assert eb.out((3, ["a", "b", "c"]), 2) == ((3, ["a", "b", "c"]), 0)

def test_mid_takes_global_max_positive():
    # M duong lon nhat (60) o station 1 m - NGOAI 1/3 giua (2..4 m) -> van phai vao hang Mid
    rows = [(0.0, -80, 50), (1.0, 60, 30), (2.0, 20, 10), (3.0, 10, -5), (4.0, 20, -25), (5.0, -10, -40), (6.0, -90, -60)]
    st, mid, end = eb.envelope(rows, 6.0, 0.0)
    assert mid[1] == 60 and mid[0] == 10 and mid[2] == -25
    assert st == (-80, -80, 50) and end == (-90, -90, -60)


class StripDB:
    def __init__(s): s.combos = []
    def SetLoadCasesSelectedForDisplay(s, l): return 0
    def SetLoadCombinationsSelectedForDisplay(s, l): s.combos = list(l); return 0
    def GetAvailableTables(s, a, b, c, d): return (2, ["Strip Forces", "Joint Reactions"], ["Strip Forces", "Joint Reactions"], [1, 1], 0)
    def GetTableForDisplayArray(s, key, fk, grp, ver, f, n, d):
        k = 1.0 if s.combos == ["ENV"] else 0.5
        rows = [["CS1", "0", "ENV", str(-100 * k), str(80 * k)], ["CS1", "2", "ENV", str(60 * k), str(-30 * k)],
                ["CS1", "2", "ENV", str(70 * k), str(-35 * k)]]
        flat = [c for r in rows for c in r]
        return (["Strip", "Station", "OutputCase", "M3", "V2"], 1, ["Strip", "Station", "OutputCase", "M3", "V2"], 3, flat, 0)

def test_strips():
    class M(Model):
        DatabaseTables = StripDB()
    lines, table = eb.extract_strips(M(), {"CD": ["ENV"], "NH": ["X"], "DH": [], "cface": 0.0})
    assert table == "Strip Forces" and len(lines) == 2
    a, b = lines
    assert a[:2] == ["CS1", 0.0] and a[2:5] == [-100.0, -100.0, 80.0]
    assert b[3] == 70.0 and b[4] == -35.0             # 2 ban ghi cung tram -> bao
    assert a[5] == -50.0 and a[7] == 0.0               # NH co du lieu, DH trong -> 0


class BeamDB:
    def __init__(s): s.combos = None
    def SetLoadCasesSelectedForDisplay(s, l): return 0
    def SetLoadCombinationsSelectedForDisplay(s, l): s.combos = list(l); return 0
    def GetAvailableTables(s, a, b, c, d):
        return (3, ["Element Forces - Beams", "Frame Assignments - Section Properties", "Frame Assignments - Summary"], ["Beam Forces", "Frame Assignments - Section Properties", "Frame Assignments - Summary"], [1, 1, 1], 0)
    def GetTableForDisplayArray(s, key, fk, grp, ver, f, n, d):
        if key == "Frame Assignments - Section Properties":
            F = ["Story", "Label", "UniqueName", "Shape", "AutoSelect", "SectProp"]
            rows = [["L1", "B1", "50", "R", "None", "X"]]
        elif key == "Element Forces - Beams":
            F = ["Story", "Beam", "UniqueName", "OutputCase", "Station", "P", "V2", "V3", "T", "M2", "M3"]
            rows = [["L1", "B1", "50", "TH1", "0.1", "3", "-33", "0.07", "-1.2", "-0.6", "-16"],
                    ["L1", "B1", "50", "TH1", "2.35", "3", "4.5", "0.07", "-1.2", "-0.7", "16"],
                    ["L1", "B9", "51", "TH1", "0.1", "3", "-1", "0.07", "-1.2", "-0.6", "-2"]]
        else:
            # cot that cua bang 'Frame Assignments - Summary'
            F = ["Story", "Label", "UniqueName", "Type", "Length", "AnalysisSect", "DesignSect", "AxisAngle", "MaxStaSpcg", "MinNumSta"]
            rows = [["L1", "B1", "50", "Beam", "4.7", "D200X350", "D200X350", "0", "0.5", "3"],
                    ["L1", "B9", "51", "Beam", "4.7", "D200X400", "D200X400", "0", "0.5", "3"],
                    ["L1", "C1", "9", "Beam", "4.7", "D300X300", "D300X300", "0", "0.5", "3"]]
        flat = [c for r in rows for c in r]
        return (F, 1, F, len(rows), flat, 0)

def test_beamdata():
    class M(Model):
        DatabaseTables = BeamDB()
        class SelectObj:
            @staticmethod
            def GetSelected(a, b, c): return (0, [], [], 0)
    forces, assign = eb.beam_tables(M(), {"CD": ["TH1"], "NH": [], "DH": [], "cface": 0.0})
    assert len(assign) == 2 and assign[0][:3] == ["L1", "B1", "50"] and assign[0][3] == "Beam" and assign[1][7] == "D200X400"   # cot C1 khong co luc -> bo
    assert len(forces) == 3 and forces[0][:4] == ["L1", "B1", "TH1", 0.1] and forces[1][9] == 16.0
    # chon dam trong ETABS -> chi lay dam do
    class M2(M):
        class SelectObj:
            @staticmethod
            def GetSelected(a, b, c): return (1, [2], ["51"], 0)
    f2, a2 = eb.beam_tables(M2(), {"CD": ["TH1"], "NH": [], "DH": [], "cface": 0.0})
    assert [a[1] for a in a2] == ["B9"] and len(f2) == 1
