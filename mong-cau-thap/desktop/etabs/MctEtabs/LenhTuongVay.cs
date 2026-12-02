// Lệnh "tuong-vay-doc" (module Tường vây): đọc lực dọc tường (Pier Forces) theo Story từ mô hình ETABS đang mở – KHÔNG sửa mô hình.
//   duLieu = { toHop: ["Comb1", …] (rỗng = chỉ đọc danh sách; ["*"] = mọi tổ hợp), chayPhanTich: false }
//   Trả về ketQua = {
//     donViGoc, fileMoHinh, tang: [{ ten, cote }], cotDay, pier: [tên pier], toHopCo, loadCase,
//     toHop: [tên đã lấy],
//     luc: [[chỉ số pier, chỉ số tầng, chỉ số tổ hợp, "Top"|"Bottom", P, V2, V3, T, M2, M3]] }
//   Đơn vị kN, m (đặt kN_m_C khi đọc rồi trả lại đơn vị cũ). Bề rộng pier do app nhập (chia P ra kN/m).
//   Mỗi lệnh API ghi vào thuHam để chẩn đoán trên máy thật.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Text.Json.Nodes;

namespace MctEtabs
{
    internal static class LenhTuongVay
    {
        static double Tron(double v, int so = 6) => double.IsFinite(v) ? Math.Round(v, so) : 0;
        static double[] So(object v) =>
            v is double[] d ? d : v is Array a ? a.Cast<object>().Select(x => Convert.ToDouble(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<double>();
        static string[] Chu(object v) =>
            v is string[] s ? s : v is Array a ? a.Cast<object>().Select(x => Convert.ToString(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<string>();
        static JsonArray Mang(IEnumerable<string> ds) => new JsonArray(ds.Select(x => (JsonNode)JsonValue.Create(x)).ToArray());

        public static void Chay(KetQua kq, YeuCau yc)
        {
            JsonObject d = yc.DuLieu ?? new JsonObject();
            string[] toHopChon = d["toHop"] is JsonArray th ? th.Select(x => (string)x).Where(x => !string.IsNullOrEmpty(x)).ToArray() : Array.Empty<string>();
            bool chayPhanTich = d["chayPhanTich"] is JsonValue cp && cp.TryGetValue(out bool b) && b;

            PhienEtabs ph = KetNoi.Mo(kq, yc);
            if (ph == null) return;
            if (ph.ChiGanMotPhan || ph.SapModel == null)
            {
                kq.Dung("ket-noi", "Gan duoc ETABS nhung chua lay duoc mo hinh. Hay chay Kiem tra ket noi de xem nguyen nhan.", "mo-mo-hinh");
                return;
            }
            var e = new BoGoiEtabs(ph.G, ph.SapModel);
            var dongHo = Stopwatch.StartNew();
            string buoc = "don-vi";
            object donViGoc = null;
            var ra = new JsonObject();
            try
            {
                donViGoc = kq.Thu("SapModel.GetPresentUnits", () => e.Lay("", "cSapModel", "GetPresentUnits", null));
                ra["donViGoc"] = KetQua.HienThi(donViGoc);
                ra["fileMoHinh"] = KetQua.HienThi(kq.Thu("SapModel.GetModelFilename", () => e.Lay("", "cSapModel", "GetModelFilename", new object[] { true })));
                e.Goi("", "cSapModel", "SetPresentUnits", new object[] { "kN_m_C" });
                kq.GhiBuoc(buoc, true, "Doc bang kN, m (don vi cua nguoi dung: " + KetQua.HienThi(donViGoc) + ")");

                buoc = "tang";
                var t = new object[] { 0.0, 0, null, null, null, null, null, null, null, null };
                e.Goi("Story", "cStory", "GetStories_2", t, true);
                string[] tenTang = Chu(t[2]);
                double[] coteTang = So(t[3]);
                var tang = new JsonArray();
                for (int i = 0; i < tenTang.Length; i++) tang.Add(new JsonObject { ["ten"] = tenTang[i], ["cote"] = Tron(coteTang[i]) });
                ra["tang"] = tang;
                ra["cotDay"] = Tron(Convert.ToDouble(t[0], CultureInfo.InvariantCulture));
                kq.GhiBuoc(buoc, tenTang.Length > 0, tenTang.Length + " tang, day " + KetQua.HienThi(t[0]) + " m");

                buoc = "danh-sach";
                string[] DocTen(string thuocTinh, string giaoDien, bool batBuoc)
                {
                    object r = kq.Thu(thuocTinh + ".GetNameList", () =>
                    {
                        var a = new object[] { 0, null };
                        e.Goi(thuocTinh, giaoDien, "GetNameList", a, true);
                        return Chu(a[1]);
                    });
                    return r as string[] ?? Array.Empty<string>();
                }
                string[] dsPier = DocTen("PierLabel", "cPierLabel", false);
                string[] dsToHop = DocTen("RespCombo", "cCombo", true);
                string[] dsCase = DocTen("LoadCases", "cLoadCases", true);
                ra["pier"] = Mang(dsPier);
                ra["toHopCo"] = Mang(dsToHop);
                ra["loadCase"] = Mang(dsCase);
                kq.Goc["danhSach"] = new JsonObject
                {
                    ["pier"] = Mang(dsPier), ["toHopCo"] = Mang(dsToHop), ["loadCase"] = Mang(dsCase), ["fileMoHinh"] = ra["fileMoHinh"]?.DeepClone(),
                    ["tang"] = ra["tang"]?.DeepClone(), ["cotDay"] = ra["cotDay"]?.DeepClone()
                };
                kq.GhiBuoc(buoc, true, dsPier.Length + " pier, " + dsToHop.Length + " to hop, " + dsCase.Length + " load case");
                if (toHopChon.Contains("*"))
                {
                    if (dsToHop.Length == 0) throw new LoiEtabs("Mo hinh chua co to hop tai trong (Load Combinations) nao.");
                    toHopChon = dsToHop;
                }

                if (toHopChon.Length > 0)
                {
                    if (dsPier.Length == 0) throw new LoiEtabs("Mo hinh chua gan Pier Label cho tuong (Assign > Shell > Pier Label).");

                    buoc = "trang-thai-phan-tich";
                    object trangThai = kq.Thu("Analyze.GetCaseStatus", () =>
                    {
                        var a = new object[] { 0, null, null };
                        e.Goi("Analyze", "cAnalyze", "GetCaseStatus", a, true);
                        string[] ten = Chu(a[1]);
                        object[] st = a[2] is Array mang ? mang.Cast<object>().ToArray() : Array.Empty<object>();
                        return ten.Select((x, i) => x + "=" + (i < st.Length ? Convert.ToInt32(st[i], CultureInfo.InvariantCulture) : 0)).ToArray();
                    });
                    bool chuaChay = trangThai is string[] ds && ds.Length > 0 && ds.All(x => !x.EndsWith("=4", StringComparison.Ordinal));
                    if (chuaChay)
                    {
                        if (!chayPhanTich) throw new LoiEtabs("Mo hinh chua chay phan tich. Hay chay phan tich trong ETABS (hoac chon 'Chay phan tich' trong app).");
                        e.Goi("Analyze", "cAnalyze", "RunAnalysis", null);
                        kq.GhiBuoc(buoc, true, "Da chay phan tich");
                    }
                    else kq.GhiBuoc(buoc, true, "Mo hinh da co ket qua phan tich");

                    buoc = "chon-to-hop";
                    e.Goi("Results.Setup", "cAnalysisResultsSetup", "DeselectAllCasesAndCombosForOutput", null);
                    var daChon = new List<string>();
                    foreach (string ten in toHopChon)
                    {
                        if (dsToHop.Contains(ten, StringComparer.OrdinalIgnoreCase)) e.Goi("Results.Setup", "cAnalysisResultsSetup", "SetComboSelectedForOutput", new object[] { ten, true });
                        else if (dsCase.Contains(ten, StringComparer.OrdinalIgnoreCase)) e.Goi("Results.Setup", "cAnalysisResultsSetup", "SetCaseSelectedForOutput", new object[] { ten, true });
                        else throw new LoiEtabs("Khong co to hop / load case \"" + ten + "\" trong mo hinh.");
                        daChon.Add(ten);
                    }
                    kq.GhiBuoc(buoc, true, string.Join(", ", daChon));

                    buoc = "luc-pier";
                    var chiSoTH = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 0; i < daChon.Count; i++) chiSoTH[daChon[i]] = i;
                    var chiSoPier = new Dictionary<string, int>(StringComparer.Ordinal);
                    for (int i = 0; i < dsPier.Length; i++) chiSoPier[dsPier[i]] = i;
                    var chiSoTang = new Dictionary<string, int>(StringComparer.Ordinal);
                    for (int i = 0; i < tenTang.Length; i++) chiSoTang[tenTang[i]] = i;
                    // PierForce(ref n, ref Story[], ref Pier[], ref LoadCase[], ref Location[], ref P[], ref V2[], ref V3[], ref T[], ref M2[], ref M3[])
                    var r = new object[] { 0, null, null, null, null, null, null, null, null, null, null };
                    e.Goi("Results", "cAnalysisResults", "PierForce", r, true);
                    int n = Convert.ToInt32(r[0], CultureInfo.InvariantCulture);
                    string[] story = Chu(r[1]), pier = Chu(r[2]), ca = Chu(r[3]), vt = Chu(r[4]);
                    double[] P = So(r[5]), V2 = So(r[6]), V3 = So(r[7]), T = So(r[8]), M2 = So(r[9]), M3 = So(r[10]);
                    var luc = new JsonArray();
                    for (int k = 0; k < n; k++)
                    {
                        if (!chiSoTH.TryGetValue(ca[k], out int ci)) continue;
                        if (!chiSoPier.TryGetValue(pier[k], out int pi)) continue;
                        if (!chiSoTang.TryGetValue(story[k], out int si)) continue;
                        luc.Add(new JsonArray(pi, si, ci, vt[k].StartsWith("T", StringComparison.OrdinalIgnoreCase) ? "Top" : "Bottom",
                                              Tron(P[k], 3), Tron(V2[k], 3), Tron(V3[k], 3), Tron(T[k], 4), Tron(M2[k], 3), Tron(M3[k], 3)));
                    }
                    ra["toHop"] = Mang(daChon);
                    ra["luc"] = luc;
                    kq.GhiBuoc(buoc, luc.Count > 0, luc.Count + " dong luc pier (" + n + " dong ETABS tra ve)");
                    if (luc.Count == 0) throw new LoiEtabs("PierForce khong tra ket qua nao cho cac to hop da chon.");
                }

                kq.Goc["ketQua"] = ra;
                kq.Dat("tang", tenTang);
                kq.Dat("pier", dsPier);
                kq.Dat("toHopCo", dsToHop);
                if (ra["luc"] is JsonArray lucRa) kq.Dat("soDongLuc", lucRa.Count);
                kq.Dat("soLenhApi", e.SoLenh);
                kq.Dat("thoiGianGiay", Math.Round(dongHo.Elapsed.TotalSeconds, 1));
                kq.Ok = true;
            }
            catch (Exception ex0)
            {
                Exception ex = Api.GocLoi(ex0);
                kq.Dung(buoc, (ex is LoiEtabs ? "" : ex.GetType().Name + ": ") + ex.Message);
            }
            finally
            {
                if (donViGoc != null) kq.Thu("SapModel.SetPresentUnits (tra lai)", () => { e.Goi("", "cSapModel", "SetPresentUnits", new object[] { donViGoc }); return true; });
            }
        }
    }
}
