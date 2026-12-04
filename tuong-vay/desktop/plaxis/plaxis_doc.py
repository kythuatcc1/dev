# -*- coding: utf-8 -*-
"""Cầu nối PLAXIS 2D CONNECT (V22 trở lên) cho module Tường vây của phần mềm CC1.

Chạy bằng Python có thư viện plxscripting (Python kèm PLAXIS hoặc `pip install plxscripting`):
    python plaxis_doc.py --yeu-cau yeu-cau.json --ket-qua ket-qua.json

yeu-cau.json = { "lenh": "doc", "host": "localhost", "cong": 10001, "matKhau": "...",
                 "giaiDoan": ["Phase_3", ...]  (rỗng = chỉ đọc danh sách giai đoạn và tấm) }
ket-qua.json = { "ok": true, "phienBan": "...", "giaiDoan": [{"ma", "ten"}], "tam": [{"ten", "x": [], "y": []}],
                 "luc": [{"gd": chỉ số giai đoạn, "tam": chỉ số tấm, "N": [], "Q": [], "M": []}],   # kN/m, kNm/m theo nút
                 "buoc": [...], "thuHam": [...] }
Chỉ ĐỌC kết quả từ PLAXIS Output (không sửa dự án). Máy chủ Remote Scripting của Output phải bật:
PLAXIS Output → Expert → Configure remote scripting server (cổng mặc định 10001).
"""
import argparse
import json
import sys
import traceback

thu_ham = []
buoc = []


def ghi_buoc(ten, ok, chi_tiet):
    buoc.append({"ten": ten, "ok": bool(ok), "chiTiet": chi_tiet})


def thu(ten, fn):
    """Chạy một lệnh API, ghi vào thuHam (để chẩn đoán trên máy thật); lỗi thì trả None."""
    try:
        v = fn()
        thu_ham.append({"ten": ten, "ok": True})
        return v
    except Exception as e:  # noqa: BLE001
        thu_ham.append({"ten": ten, "ok": False, "loi": "%s: %s" % (type(e).__name__, e)})
        return None


def gia_tri(o):
    """Đọc .value của thuộc tính PLAXIS (hoặc chính đối tượng nếu là chuỗi / số)."""
    try:
        return o.value
    except Exception:  # noqa: BLE001
        return o


def ten_doi_tuong(o):
    for k in ("Name", "Identification"):
        try:
            v = gia_tri(getattr(o, k))
            if v is not None and str(v) != "":
                return str(v)
        except Exception:  # noqa: BLE001
            pass
    return str(o)


def ten_hien_thi(o):
    for k in ("Identification", "Name"):
        try:
            v = gia_tri(getattr(o, k))
            if v is not None and str(v) != "":
                return str(v)
        except Exception:  # noqa: BLE001
            pass
    return str(o)


def loai_ket_qua(g_o, ten_nhom, *ds_ten):
    """Lấy hằng số kiểu kết quả theo nhiều tên (khác nhau giữa các bản PLAXIS)."""
    nhom = getattr(g_o.ResultTypes, ten_nhom)
    for t in ds_ten:
        if hasattr(nhom, t):
            return getattr(nhom, t)
    raise AttributeError("PLAXIS khong co ResultTypes.%s.%s" % (ten_nhom, "/".join(ds_ten)))


def ds_so(v):
    return [float(x) for x in list(v)]


def phase_hien_tai(g_o, phases):
    """Giai đoạn đang chọn trong PLAXIS Output (CurrentPhase); không đọc được thì trả None."""
    for k in ("CurrentPhase", "CurrentPhaseObject"):
        try:
            v = getattr(g_o, k)
            if v is not None:
                ma = ten_doi_tuong(v)
                if ma in [ten_doi_tuong(p) for p in phases]:
                    return ma
        except Exception:  # noqa: BLE001
            pass
    return None


ENV = (("Nmn", "Nx2Dmin", "Nx2DMin"), ("Nmx", "Nx2Dmax", "Nx2DMax"), ("Qmn", "Q2Dmin", "Q2DMin"), ("Qmx", "Q2Dmax", "Q2DMax"),
       ("Mmn", "M2Dmin", "M2DMin"), ("Mmx", "M2Dmax", "M2DMax"))


def doc_bao(g_o, plate, phase, n_nut, nhan):
    """Bao min / max do PLAXIS tính (nếu phiên bản có): trả dict các khóa Nmn, Nmx, Qmn, Qmx, Mmn, Mmx đọc được."""
    ra = {}
    for khoa, *ten in ENV:
        for t in ten:
            if not hasattr(g_o.ResultTypes.Plate, t):
                continue
            v = thu("%s %s" % (t, nhan), lambda: ds_so(g_o.getresults(plate, phase, getattr(g_o.ResultTypes.Plate, t), "node")))
            if v is not None and len(v) == n_nut:
                ra[khoa] = v
                break
    return ra


def chay(yc):
    kq = {"ok": False, "buoc": buoc, "thuHam": thu_ham}
    host = yc.get("host") or "localhost"
    cong = int(yc.get("cong") or 10001)
    mat_khau = yc.get("matKhau") or ""
    try:
        from plxscripting.easy import new_server  # noqa: WPS433
    except Exception as e:  # noqa: BLE001
        ghi_buoc("nap-plxscripting", False, "%s: %s" % (type(e).__name__, e))
        kq.update(buocLoi="nap-plxscripting", goiY="thieu-plxscripting",
                  loi="Python nay chua co thu vien plxscripting (cai: pip install plxscripting, hoac dung Python kem PLAXIS).")
        return kq
    ghi_buoc("nap-plxscripting", True, "Da nap plxscripting")
    try:
        s_o, g_o = new_server(host, cong, password=mat_khau)
    except Exception as e:  # noqa: BLE001
        ghi_buoc("ket-noi", False, "%s: %s" % (type(e).__name__, e))
        kq.update(buocLoi="ket-noi", goiY="khong-ket-noi",
                  loi="Khong ket noi duoc PLAXIS Output tai %s:%d (%s: %s)." % (host, cong, type(e).__name__, e))
        return kq
    ghi_buoc("ket-noi", True, "Da noi PLAXIS Output %s:%d" % (host, cong))
    kq["phienBan"] = str(thu("PhienBan", lambda: gia_tri(g_o.Project.Properties.Title) if hasattr(g_o, "Project") else "") or "")
    try:
        phases = list(g_o.Phases)
    except Exception as e:  # noqa: BLE001
        ghi_buoc("giai-doan", False, "%s: %s" % (type(e).__name__, e))
        kq.update(buocLoi="giai-doan", goiY="chua-mo-output", loi="PLAXIS Output chua mo ket qua tinh (hay mo Output cua du an roi thu lai).")
        return kq
    if not phases:
        ghi_buoc("giai-doan", False, "Khong co giai doan nao")
        kq.update(buocLoi="giai-doan", goiY="chua-mo-output", loi="Du an chua co giai doan tinh toan nao.")
        return kq
    kq["giaiDoan"] = [{"ma": ten_doi_tuong(p), "ten": ten_hien_thi(p)} for p in phases]
    kq["hienTai"] = phase_hien_tai(g_o, phases)
    ghi_buoc("giai-doan", True, "%d giai doan" % len(phases))
    try:
        plates = list(g_o.Plates)
    except Exception as e:  # noqa: BLE001
        ghi_buoc("tam", False, "%s: %s" % (type(e).__name__, e))
        kq.update(buocLoi="tam", loi="Khong doc duoc danh sach tam (Plates): %s" % e)
        return kq
    if not plates:
        ghi_buoc("tam", False, "Khong co tam (Plate) nao")
        kq.update(buocLoi="tam", loi="Du an khong co tam (Plate) nao – tuong vay phai la Plate.")
        return kq
    ghi_buoc("tam", True, "%d tam: %s" % (len(plates), ", ".join(ten_doi_tuong(p) for p in plates)))
    chon = list(yc.get("giaiDoan") or [])
    if "@hien-tai" in chon:
        chon = [c for c in chon if c != "@hien-tai"]
        if not kq["hienTai"]:
            ghi_buoc("phase-hien-tai", False, "Khong doc duoc phase dang chon")
            kq.update(buocLoi="phase-hien-tai", loi="Khong doc duoc giai doan dang chon trong PLAXIS Output (hay chon giai doan thu cong).")
            return kq
        chon.append(kq["hienTai"])
        ghi_buoc("phase-hien-tai", True, "Giai doan dang chon: " + kq["hienTai"])
    # danh sách để người dùng chọn (kể cả khi chưa chọn giai đoạn)
    tam_ra = []
    for p in plates:
        tam_ra.append({"ten": ten_doi_tuong(p), "x": [], "y": []})
    kq["tam"] = tam_ra
    if not chon:
        kq["ok"] = True
        kq["luc"] = []
        return kq
    ma_gd = [g["ma"] for g in kq["giaiDoan"]]
    thieu = [c for c in chon if c not in ma_gd]
    if thieu:
        ghi_buoc("chon-giai-doan", False, "Khong co giai doan: " + ", ".join(thieu))
        kq.update(buocLoi="chon-giai-doan", loi="Khong co giai doan: " + ", ".join(thieu))
        return kq
    try:
        rt_y = loai_ket_qua(g_o, "Plate", "Y")
        rt_x = loai_ket_qua(g_o, "Plate", "X")
        rt_n = loai_ket_qua(g_o, "Plate", "Nx2D", "Nx", "Axial2D")
        rt_q = loai_ket_qua(g_o, "Plate", "Q2D", "Q")
        rt_m = loai_ket_qua(g_o, "Plate", "M2D", "M")
    except Exception as e:  # noqa: BLE001
        ghi_buoc("loai-ket-qua", False, str(e))
        kq.update(buocLoi="loai-ket-qua", goiY="phien-ban", loi=str(e))
        return kq
    ghi_buoc("loai-ket-qua", True, "Plate: Y, X, Nx2D, Q2D, M2D")
    luc = []
    for ti, p in enumerate(plates):
        gd0 = phases[ma_gd.index(chon[0])]
        ys = thu("getresults Y " + tam_ra[ti]["ten"], lambda: ds_so(g_o.getresults(p, gd0, rt_y, "node")))
        xs = thu("getresults X " + tam_ra[ti]["ten"], lambda: ds_so(g_o.getresults(p, gd0, rt_x, "node")))
        if not ys:
            ghi_buoc("toa-do", False, "Khong doc duoc toa do nut cua " + tam_ra[ti]["ten"])
            kq.update(buocLoi="toa-do", loi="Khong doc duoc toa do nut cua tam " + tam_ra[ti]["ten"])
            return kq
        tam_ra[ti]["y"] = ys
        tam_ra[ti]["x"] = xs or [0.0] * len(ys)
        for ma in chon:
            ph = phases[ma_gd.index(ma)]
            N = thu("Nx2D %s %s" % (tam_ra[ti]["ten"], ma), lambda: ds_so(g_o.getresults(p, ph, rt_n, "node")))
            Q = thu("Q2D %s %s" % (tam_ra[ti]["ten"], ma), lambda: ds_so(g_o.getresults(p, ph, rt_q, "node")))
            M = thu("M2D %s %s" % (tam_ra[ti]["ten"], ma), lambda: ds_so(g_o.getresults(p, ph, rt_m, "node")))
            if N is None or Q is None or M is None or not (len(N) == len(Q) == len(M) == len(ys)):
                ghi_buoc("noi-luc", False, "%s – %s: khong du N, Q, M" % (tam_ra[ti]["ten"], ma))
                kq.update(buocLoi="noi-luc", loi="Khong doc duoc N, Q, M cua tam %s o giai doan %s (giai doan an toan / khong co ket qua?)." % (tam_ra[ti]["ten"], ma))
                return kq
            muc = {"gd": ma_gd.index(ma), "tam": ti, "N": N, "Q": Q, "M": M}
            muc.update(doc_bao(g_o, p, ph, len(ys), "%s %s" % (tam_ra[ti]["ten"], ma)))
            luc.append(muc)
    ghi_buoc("noi-luc", True, "%d giai doan x %d tam" % (len(chon), len(plates)))
    kq["luc"] = luc
    kq["ok"] = True
    return kq


def tim_anchor(g_o):
    """Các đối tượng neo / chống (sàn mô phỏng bằng anchor): FixedEndAnchors và NodeToNodeAnchors (tên thuộc tính khác nhau giữa các bản)."""
    ds = []
    for tt, rt in (("FixedEndAnchors", "FixedEndAnchor"), ("NodeToNodeAnchors", "NodeToNodeAnchor"), ("Anchors", "Anchor")):
        if hasattr(g_o, tt):
            try:
                for o in list(getattr(g_o, tt)):
                    ds.append((o, rt))
            except Exception as e:  # noqa: BLE001
                thu_ham.append({"ten": tt, "ok": False, "loi": "%s: %s" % (type(e).__name__, e)})
    return ds


def chay_san(yc):
    """Lệnh "san" (CC1 Hầm – semi top-down): với mỗi giai đoạn chọn đọc chuyển vị ngang lớn nhất của tường (Ux), lực trong các anchor (sàn mô phỏng
    bằng anchor, kN/m) và hệ số ổn định tổng thể ΣMsf (nếu giai đoạn là Safety). Chỉ đọc."""
    kq = {"ok": False, "buoc": buoc, "thuHam": thu_ham}
    host, cong, mat_khau = yc.get("host") or "localhost", int(yc.get("cong") or 10001), yc.get("matKhau") or ""
    try:
        from plxscripting.easy import new_server  # noqa: WPS433
    except Exception as e:  # noqa: BLE001
        ghi_buoc("nap-plxscripting", False, "%s: %s" % (type(e).__name__, e))
        kq.update(buocLoi="nap-plxscripting", goiY="thieu-plxscripting", loi="Python nay chua co thu vien plxscripting.")
        return kq
    try:
        s_o, g_o = new_server(host, cong, password=mat_khau)
    except Exception as e:  # noqa: BLE001
        ghi_buoc("ket-noi", False, "%s: %s" % (type(e).__name__, e))
        kq.update(buocLoi="ket-noi", goiY="khong-ket-noi", loi="Khong ket noi duoc PLAXIS Output tai %s:%d (%s: %s)." % (host, cong, type(e).__name__, e))
        return kq
    ghi_buoc("ket-noi", True, "Da noi PLAXIS Output %s:%d" % (host, cong))
    try:
        phases = list(g_o.Phases)
    except Exception as e:  # noqa: BLE001
        kq.update(buocLoi="giai-doan", goiY="chua-mo-output", loi="PLAXIS Output chua mo ket qua tinh: %s" % e)
        return kq
    if not phases:
        kq.update(buocLoi="giai-doan", goiY="chua-mo-output", loi="Du an chua co giai doan tinh toan nao.")
        return kq
    kq["giaiDoan"] = [{"ma": ten_doi_tuong(p), "ten": ten_hien_thi(p)} for p in phases]
    kq["hienTai"] = phase_hien_tai(g_o, phases)
    ma_gd = [g["ma"] for g in kq["giaiDoan"]]
    try:
        plates = list(g_o.Plates)
    except Exception:  # noqa: BLE001
        plates = []
    neo = tim_anchor(g_o)
    kq["tam"] = [ten_doi_tuong(p) for p in plates]
    kq["neo"] = [ten_doi_tuong(o) for o, _ in neo]
    ghi_buoc("doi-tuong", True, "%d tam, %d anchor" % (len(plates), len(neo)))
    chon = list(yc.get("giaiDoan") or [])
    if "@hien-tai" in chon:
        chon = [c for c in chon if c != "@hien-tai"] + ([kq["hienTai"]] if kq["hienTai"] else [])
    if not chon:
        kq["ok"] = True
        kq["phase"] = []
        return kq
    thieu = [c for c in chon if c not in ma_gd]
    if thieu:
        kq.update(buocLoi="chon-giai-doan", loi="Khong co giai doan: " + ", ".join(thieu))
        return kq
    ux_loai = None
    if plates:
        try:
            ux_loai = loai_ket_qua(g_o, "Plate", "Ux")
        except Exception as e:  # noqa: BLE001
            ghi_buoc("loai-ux", False, str(e))
    ra = []
    for ma in chon:
        ph = phases[ma_gd.index(ma)]
        muc = {"gd": ma_gd.index(ma), "ma": ma, "ux": [], "neo": []}
        if ux_loai is not None:
            for p in plates:
                v = thu("Ux %s %s" % (ten_doi_tuong(p), ma), lambda: ds_so(g_o.getresults(p, ph, ux_loai, "node")))
                if v:
                    mx = max(v, key=abs)
                    muc["ux"].append({"tam": ten_doi_tuong(p), "uxMax": mx, "uxMin": min(v), "uxMaxDuong": max(v)})
        for o, rt in neo:
            try:
                kieu = loai_ket_qua(g_o, rt, "AnchorForce2D", "Nx", "Force")
            except Exception as e:  # noqa: BLE001
                ghi_buoc("loai-neo", False, str(e))
                continue
            v = thu("Anchor %s %s" % (ten_doi_tuong(o), ma), lambda: g_o.getresults(o, ph, kieu, "node"))
            if v is None:
                continue
            try:
                f = ds_so(v)
            except TypeError:
                f = [float(v)]
            if f:
                muc["neo"].append({"ten": ten_doi_tuong(o), "F": max(f, key=abs)})
        msf = thu("SumMsf " + ma, lambda: gia_tri(ph.Reached.SumMsf))
        if msf is not None:
            try:
                muc["msf"] = float(msf)
            except (TypeError, ValueError):
                pass
        ra.append(muc)
    ghi_buoc("ket-qua", True, "%d giai doan" % len(ra))
    kq["phase"] = ra
    kq["ok"] = True
    return kq


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--yeu-cau", required=True)
    ap.add_argument("--ket-qua", required=True)
    a = ap.parse_args()
    with open(a.yeu_cau, "r", encoding="utf-8") as f:
        yc = json.load(f)
    try:
        kq = chay_san(yc) if yc.get("lenh") == "san" else chay(yc)
    except Exception as e:  # noqa: BLE001
        kq = {"ok": False, "buoc": buoc, "thuHam": thu_ham, "buocLoi": "loi-chung", "loi": "%s: %s" % (type(e).__name__, e),
              "chiTiet": traceback.format_exc()[-1500:]}
    with open(a.ket_qua, "w", encoding="utf-8") as f:
        json.dump(kq, f, ensure_ascii=False)
    return 0 if kq.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
