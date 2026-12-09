import csv
import os
import sys
import types

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

# etabs_bridge gia (chi can ham out)
eb = types.ModuleType("etabs_bridge")
def out(res, n):
    res = tuple(res) if isinstance(res, (list, tuple)) else (res,)
    return (res[:n], res[n] if len(res) > n else 0)
eb.out = out
sys.modules["etabs_bridge"] = eb

import etabs_tendam as T  # noqa: E402


class Fake:
    def __init__(self):
        P = {"1": (0, 0, 3), "2": (6, 0, 3), "3": (12, 0, 3), "4": (0, 0, 3), "5": (0, 5, 3)}
        F = {"F2": ("2", "3"), "F1": ("2", "1"), "F3": ("4", "5")}       # F1 ve nguoc chieu
        G = {"CAD-D1": ["F2", "F1"], "CAD-D2": ["F3"], "Khac": ["F1"]}
        sm = self
        class Grp:
            def GetNameList(self, n, a): return (len(G), list(G))
            def GetAssignments(self, g, n, t, a): return (len(G[g]), [2] * len(G[g]), G[g])
        class Fr:
            def GetNameList(self, n, a): return (len(F), list(F))
            def GetLabelFromName(self, nm, a, b): return ("B" + nm[1:], "T1")
            def GetSection(self, nm, a, b): return ("B220x500", "")
            def GetPoints(self, nm, a, b): return F[nm]
        class Pt:
            def GetCoordCartesian(self, p, x, y, z, cs): return P[p]
        self.GroupDef, self.FrameObj, self.PointObj = Grp(), Fr(), Pt()


def test_doc_group_va_STT(tmp_path):
    rows = T.read_names(Fake())
    d1 = [r for r in rows if r["cad"] == "D1"]
    assert [(r["name"], r["nhip"], r["stt"]) for r in d1] == [("F1", 1, 1), ("F2", 2, 2)]
    d2 = [r for r in rows if r["cad"] == "D2"]
    assert d2[0]["nhip"] == 1 and d2[0]["stt"] == 3 and d2[0]["label"] == "B3"   # dam doc sau dam ngang
    p = tmp_path / "x.csv"
    T.write(str(p), rows)
    with open(p, encoding="utf-8-sig") as f:
        lines = list(csv.reader(f))
    assert lines[0][:6] == ["Story", "Label", "UniqueName", "TenDamCAD", "STT", "Nhip"]
    assert len(lines) == 4


def test_cung_ten_hai_truc_tach_dam():
    sp = lambda x1, y1, x2, y2: {"a": (x1, y1, 0), "b": (x2, y2, 0)}
    a, b, c = sp(0, 6, 5, 6), sp(5, 0, 10, 0), sp(0, 0, 5, 0)
    runs = T.split_runs([a, b, c])
    assert sorted(len(r) for r in runs) == [1, 2]
    assert sorted(runs, key=T.run_key)[0][0] in (b, c)      # truc Y=0 truoc Y=6
