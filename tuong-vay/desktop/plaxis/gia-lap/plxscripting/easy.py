# PLAXIS GIẢ LẬP – chỉ để thử cầu nối plaxis_doc.py khi không có PLAXIS (thử nghiệm). Không phải thư viện thật.
# Biến môi trường: CC1_PLAXIS_GIA_LAP = "ok" | "sai-mat-khau" | "khong-phase" | "thieu-n" ; CC1_PLAXIS_GIA_LAP_CONG = cổng chấp nhận (mặc định 10001)
import os


class _V:
    def __init__(self, v):
        self.value = v


class _Obj:
    def __init__(self, name, ident=None):
        self.Name = _V(name)
        self.Identification = _V(ident or name)


Y = [0.0, -2.0, -4.0, -6.0]
X = [0.0, 0.0, 0.0, 0.0]
# phase → (N, Q, M) theo nút
DATA = {
    "Phase_1": ([0.0, -5.0, -10.0, -15.0], [0.0, 10.0, -5.0, 3.0], [0.0, 120.0, 90.0, -40.0]),
    "Phase_2": ([-1.0, -8.0, -12.0, -20.0], [5.0, -30.0, 20.0, -10.0], [30.0, 250.0, -60.0, -80.0]),
    "Phase_3": ([-2.0, -9.0, -14.0, -18.0], [-8.0, 40.0, 10.0, 6.0], [-20.0, 180.0, 140.0, -130.0]),
}


class _Nhom:
    pass


class _RT:
    def __init__(self):
        p = _Nhom()
        p.Y, p.X, p.Nx2D, p.Q2D, p.M2D = "Y", "X", "Nx2D", "Q2D", "M2D"
        p.M2Dmin, p.M2Dmax = "M2Dmin", "M2Dmax"
        p.Ux = "Ux"
        if os.environ.get("CC1_PLAXIS_GIA_LAP") == "thieu-n":
            del p.Nx2D
        self.Plate = p
        a = _Nhom()
        a.AnchorForce2D = "AnchorForce2D"
        self.FixedEndAnchor = a


# giả lập cho lệnh "san": Ux của tường (m→ đơn vị PLAXIS: m), lực anchor (kN/m), ΣMsf
UX = {"Phase_1": [0.0, 0.0, 0.0, 0.0], "Phase_2": [0.0, 0.012, 0.025, 0.01], "Phase_3": [0.0, 0.02, 0.04, 0.05875]}
NEO = {"Phase_1": {}, "Phase_2": {"Anchor_T1": 150.0, "Anchor_B1": 0.0}, "Phase_3": {"Anchor_T1": 178.0, "Anchor_B1": 305.0}}
MSF = {"Phase_3": 2.27}


class _Reached:
    def __init__(self, msf):
        if msf is not None:
            self.SumMsf = _V(msf)


class _PhaseObj(_Obj):
    def __init__(self, name, ident=None):
        _Obj.__init__(self, name, ident)
        self.Reached = _Reached(MSF.get(name))


class _G:
    def __init__(self):
        self.ResultTypes = _RT()
        self.Phases = [] if os.environ.get("CC1_PLAXIS_GIA_LAP") == "khong-phase" else [_PhaseObj("Phase_1", "Initial phase"), _PhaseObj("Phase_2", "Dao 1"), _PhaseObj("Phase_3", "Dao 2")]
        self.FixedEndAnchors = [_Obj("Anchor_T1"), _Obj("Anchor_B1")]
        self.Plates = [_Obj("Plate_1")]
        self.CurrentPhase = self.Phases[1] if self.Phases and os.environ.get("CC1_PLAXIS_GIA_LAP") != "khong-hien-tai" else None

    def getresults(self, plate, phase, kieu, vi_tri):
        assert vi_tri == "node"
        if kieu == "Ux":
            return list(UX[phase.Name.value])
        if kieu == "AnchorForce2D":
            return [NEO[phase.Name.value].get(plate.Name.value, 0.0)] * 2
        if kieu == "Y":
            return list(Y)
        if kieu == "X":
            return list(X)
        N, Q, M = DATA[phase.Name.value]
        if kieu == "M2Dmin":
            return [m - 25.0 for m in M]
        if kieu == "M2Dmax":
            return [m + 40.0 for m in M]
        return list({"Nx2D": N, "Q2D": Q, "M2D": M}[kieu])


def new_server(host, port, password=None):
    if str(port) != os.environ.get("CC1_PLAXIS_GIA_LAP_CONG", "10001"):
        raise ConnectionRefusedError("khong co may chu tai cong %s" % port)
    if os.environ.get("CC1_PLAXIS_GIA_LAP") == "sai-mat-khau" or (password or "") == "SAI":
        raise PermissionError("Mat khau khong dung")
    return object(), _G()
