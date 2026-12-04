// Lệnh "san-doc" (CC1 Hầm – semi top-down): đọc từ mô hình ETABS đang mở, KHÔNG sửa mô hình.
//   duLieu = { muc: "dam" | "chuyen-vi", nguon: "group" | "chon", group: "DAM_T1", toHop: ["DEAD","LIVE","Comb1"] (rỗng = chỉ đọc danh sách; ["*"] = mọi tổ hợp),
//              chayPhanTich: false }
//   muc "dam"       → ketQua.dam [{ten,label,story,tietDien,L,x1,y1,x2,y2,z}], tietDien{<tên>:{loai,b,h,vatLieu}}, vatLieu{<tên>:{fc,E}},
//                     noiLuc [[chỉ số dầm, chỉ số tổ hợp, trạm (m), V2, M3]]   – các thanh KHÔNG đứng trong group / vùng chọn
//   muc "chuyen-vi" → ketQua.diem [{ten,x,y,z}], chuyenVi [[chỉ số điểm, chỉ số tổ hợp, U1, U2, U3]]   – các điểm (ObjectType 1) của group / vùng chọn
//   Luôn có: donViGoc, tang, group, toHopCo, loadCase, toHop. Đơn vị kN, m (đặt kN_m_C khi đọc rồi trả lại).
//   Quy ước dấu M3 do ETABS quyết định: app cho phép đảo dấu khi nhập (kiểm tra bằng dầm có kết quả đã biết).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Text.Json.Nodes;

namespace MctEtabs
{
    internal static class LenhSan
    {
        static double Tron(double v, int so = 6) => double.IsFinite(v) ? Math.Round(v, so) : 0;
        static double[] So(object v) => v is double[] d ? d : v is Array a ? a.Cast<object>().Select(x => Convert.ToDouble(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<double>();
        static string[] Chu(object v) => v is string[] s ? s : v is Array a ? a.Cast<object>().Select(x => Convert.ToString(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<string>();
        static int[] SoNguyen(object v) => v is int[] i ? i : v is Array a ? a.Cast<object>().Select(x => Convert.ToInt32(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<int>();
        static JsonArray Mang(IEnumerable<string> ds) => new JsonArray(ds.Select(x => (JsonNode)JsonValue.Create(x)).ToArray());

        public static void Chay(KetQua kq, YeuCau yc)
        {
            JsonObject d = yc.DuLieu ?? new JsonObject();
            string muc = (string)d["muc"] ?? "dam";
            string nguon = (string)d["nguon"] ?? "group";
            string tenGroup = (string)d["group"] ?? "";
            string[] toHopChon = d["toHop"] is JsonArray th ? th.Select(x => (string)x).Where(x => !string.IsNullOrEmpty(x)).ToArray() : Array.Empty<string>();
            bool chayPhanTich = d["chayPhanTich"] is JsonValue cp && cp.TryGetValue(out bool b) && b;
            if (muc != "dam" && muc != "chuyen-vi") { kq.Dung("yeu-cau", "muc phai la \"dam\" hoac \"chuyen-vi\"."); return; }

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
            var ra = new JsonObject { ["muc"] = muc };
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
                string[] tenTang = Chu(t[2]); double[] coteTang = So(t[3]);
                var tang = new JsonArray();
                for (int i = 0; i < tenTang.Length; i++) tang.Add(new JsonObject { ["ten"] = tenTang[i], ["cote"] = Tron(coteTang[i]) });
                ra["tang"] = tang;
                kq.GhiBuoc(buoc, tenTang.Length > 0, tenTang.Length + " tang");

                buoc = "danh-sach";
                string[] DocTen(string thuocTinh, string giaoDien)
                {
                    object r = kq.Thu(thuocTinh + ".GetNameList", () => { var a = new object[] { 0, null }; e.Goi(thuocTinh, giaoDien, "GetNameList", a, true); return Chu(a[1]); });
                    return r as string[] ?? Array.Empty<string>();
                }
                string[] dsGroup = DocTen("GroupDef", "cGroup"), dsToHop = DocTen("RespCombo", "cCombo"), dsCase = DocTen("LoadCases", "cLoadCases");
                ra["group"] = Mang(dsGroup); ra["toHopCo"] = Mang(dsToHop); ra["loadCase"] = Mang(dsCase);
                kq.Goc["danhSach"] = new JsonObject { ["group"] = Mang(dsGroup), ["toHopCo"] = Mang(dsToHop), ["loadCase"] = Mang(dsCase), ["fileMoHinh"] = ra["fileMoHinh"]?.DeepClone() };
                kq.GhiBuoc(buoc, true, dsGroup.Length + " group, " + dsToHop.Length + " to hop, " + dsCase.Length + " load case");
                if (toHopChon.Contains("*"))
                {
                    var tatCa = dsCase.Concat(dsToHop).Distinct().ToArray();
                    if (tatCa.Length == 0) throw new LoiEtabs("Mo hinh chua co load case / to hop nao.");
                    toHopChon = tatCa;
                }

                // Đối tượng: theo group hoặc đang chọn
                buoc = "chon-doi-tuong";
                var a3 = new object[] { 0, null, null };
                if (nguon == "chon") e.Goi("SelectObj", "cSelect", "GetSelected", a3, true);
                else
                {
                    if (string.IsNullOrEmpty(tenGroup)) throw new LoiEtabs("Chua chon group.");
                    string tenDung = dsGroup.FirstOrDefault(x => string.Equals(x, tenGroup, StringComparison.OrdinalIgnoreCase));
                    if (tenDung == null) throw new LoiEtabs("Mo hinh khong co group \"" + tenGroup + "\". Cac group dang co: " + string.Join(", ", dsGroup) + ".");
                    tenGroup = tenDung;
                    a3 = new object[] { tenGroup, 0, null, null };
                    e.Goi("GroupDef", "cGroup", "GetAssignments", a3, true);
                    a3 = new[] { a3[1], a3[2], a3[3] };
                }
                int[] loai = SoNguyen(a3[1]); string[] tenDt = Chu(a3[2]);
                int loaiCan = muc == "dam" ? 2 : 1;
                var ten = tenDt.Where((x, i) => i < loai.Length && loai[i] == loaiCan).Distinct().ToList();
                string nhan = muc == "dam" ? "thanh" : "diem";
                if (ten.Count == 0) throw new LoiEtabs(nguon == "chon" ? "Chua chon " + nhan + " nao trong ETABS." : "Group \"" + tenGroup + "\" khong co " + nhan + " nao.");

                var chiSo = new Dictionary<string, int>(StringComparer.Ordinal);
                double[] TD(string diem) { var c = new object[] { diem, 0.0, 0.0, 0.0 }; e.Goi("PointObj", "cPointObj", "GetCoordCartesian", c, true); return new[] { Convert.ToDouble(c[1]), Convert.ToDouble(c[2]), Convert.ToDouble(c[3]) }; }
                var dsRa = new JsonArray();
                var tenTD = new HashSet<string>(StringComparer.Ordinal);
                if (muc == "dam")
                {
                    int boQua = 0;
                    foreach (string tn in ten)
                    {
                        var p = new object[] { tn, "", "" };
                        e.Goi("FrameObj", "cFrameObj", "GetPoints", p, true);
                        double[] i1 = TD((string)p[1]), j1 = TD((string)p[2]);
                        double dai = Math.Sqrt(Math.Pow(i1[0] - j1[0], 2) + Math.Pow(i1[1] - j1[1], 2) + Math.Pow(i1[2] - j1[2], 2));
                        bool dung = Math.Abs(i1[0] - j1[0]) < 1e-3 && Math.Abs(i1[1] - j1[1]) < 1e-3 && Math.Abs(i1[2] - j1[2]) > 1e-3;
                        if (dung || dai < 1e-6) { boQua++; continue; }   // chỉ lấy dầm (không đứng)
                        var nh = new object[] { tn, "", "" };
                        e.Goi("FrameObj", "cFrameObj", "GetLabelFromName", nh, true);
                        var s = new object[] { tn, "", "" };
                        e.Goi("FrameObj", "cFrameObj", "GetSection", s, true);
                        chiSo[tn] = dsRa.Count; tenTD.Add((string)s[1]);
                        dsRa.Add(new JsonObject { ["ten"] = tn, ["label"] = (string)nh[1], ["story"] = (string)nh[2], ["tietDien"] = (string)s[1], ["L"] = Tron(dai, 4),
                            ["x1"] = Tron(i1[0], 4), ["y1"] = Tron(i1[1], 4), ["x2"] = Tron(j1[0], 4), ["y2"] = Tron(j1[1], 4), ["z"] = Tron((i1[2] + j1[2]) / 2, 4) });
                    }
                    ra["dam"] = dsRa;
                    kq.GhiBuoc(buoc, dsRa.Count > 0, dsRa.Count + " dam" + (boQua > 0 ? " (bo qua " + boQua + " thanh dung)" : ""));
                    if (dsRa.Count == 0) throw new LoiEtabs("Khong co dam nao (chi co thanh dung) trong danh sach.");

                    buoc = "tiet-dien";
                    var tdRa = new JsonObject(); var vlRa = new JsonObject();
                    foreach (string tn in tenTD)
                    {
                        var o = new JsonObject();
                        object kieu = kq.Thu("PropFrame.GetTypeOAPI " + tn, () => { var a = new object[] { tn, 0 }; e.Goi("PropFrame", "cPropFrame", "GetTypeOAPI", a, true); return a[1]; });
                        o["loai"] = KetQua.HienThi(kieu);
                        string vl = null;
                        object[] gr = null;
                        object okr = kq.Thu("PropFrame.GetRectangle " + tn, () => { gr = new object[] { tn, "", "", 0.0, 0.0, 0, "", "" }; e.Goi("PropFrame", "cPropFrame", "GetRectangle", gr, true); return true; });
                        if (okr != null) { vl = (string)gr[2]; o["h"] = Tron(Convert.ToDouble(gr[3], CultureInfo.InvariantCulture)); o["b"] = Tron(Convert.ToDouble(gr[4], CultureInfo.InvariantCulture)); }
                        if (vl == null) vl = (string)kq.Thu("PropFrame.GetMaterial " + tn, () => { var a = new object[] { tn, "" }; e.Goi("PropFrame", "cPropFrame", "GetMaterial", a, true); return a[1]; });
                        o["vatLieu"] = vl; tdRa[tn] = o;
                        if (!string.IsNullOrEmpty(vl) && !vlRa.ContainsKey(vl))
                        {
                            var m = new JsonObject();
                            kq.Thu("PropMaterial.GetMPIsotropic " + vl, () => { var a = new object[] { vl, 0.0, 0.0, 0.0, 0.0 }; e.Goi("PropMaterial", "cPropMaterial", "GetMPIsotropic", a, true); m["E"] = Convert.ToDouble(a[1], CultureInfo.InvariantCulture); return true; });
                            kq.Thu("PropMaterial.GetOConcrete_1 " + vl, () =>
                            {
                                var a = new object[] { vl, 0.0, false, 0.0, 0, 0, 0.0, 0.0, 0.0, 0.0, 0.0 };
                                e.Goi("PropMaterial", "cPropMaterial", "GetOConcrete_1", a, true);
                                m["fc"] = Convert.ToDouble(a[1], CultureInfo.InvariantCulture); return true;
                            });
                            vlRa[vl] = m;
                        }
                    }
                    ra["tietDien"] = tdRa; ra["vatLieu"] = vlRa;
                    kq.GhiBuoc(buoc, true, tenTD.Count + " tiet dien: " + string.Join(", ", tenTD));
                }
                else
                {
                    foreach (string tn in ten)
                    {
                        double[] c = TD(tn);
                        chiSo[tn] = dsRa.Count;
                        dsRa.Add(new JsonObject { ["ten"] = tn, ["x"] = Tron(c[0], 4), ["y"] = Tron(c[1], 4), ["z"] = Tron(c[2], 4) });
                    }
                    ra["diem"] = dsRa;
                    kq.GhiBuoc(buoc, true, dsRa.Count + " diem");
                }

                if (toHopChon.Length > 0)
                {
                    buoc = "trang-thai-phan-tich";
                    object trangThai = kq.Thu("Analyze.GetCaseStatus", () =>
                    {
                        var a = new object[] { 0, null, null };
                        e.Goi("Analyze", "cAnalyze", "GetCaseStatus", a, true);
                        string[] tc = Chu(a[1]); int[] st = SoNguyen(a[2]);
                        return tc.Select((x, i) => x + "=" + (i < st.Length ? st[i] : 0)).ToArray();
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
                    foreach (string tn in toHopChon)
                    {
                        if (dsToHop.Contains(tn, StringComparer.OrdinalIgnoreCase)) e.Goi("Results.Setup", "cAnalysisResultsSetup", "SetComboSelectedForOutput", new object[] { tn, true });
                        else if (dsCase.Contains(tn, StringComparer.OrdinalIgnoreCase)) e.Goi("Results.Setup", "cAnalysisResultsSetup", "SetCaseSelectedForOutput", new object[] { tn, true });
                        else throw new LoiEtabs("Khong co to hop / load case \"" + tn + "\" trong mo hinh.");
                        daChon.Add(tn);
                    }
                    kq.GhiBuoc(buoc, true, string.Join(", ", daChon));

                    buoc = "ket-qua";
                    var chiSoTH = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 0; i < daChon.Count; i++) chiSoTH[daChon[i]] = i;
                    var dong = new JsonArray();
                    foreach (var kv in chiSo)
                    {
                        if (muc == "dam")
                        {
                            var r = new object[] { kv.Key, "ObjectElm", 0, null, null, null, null, null, null, null, null, null, null, null, null, null };
                            e.Goi("Results", "cAnalysisResults", "FrameForce", r, true);
                            int n = Convert.ToInt32(r[2]);
                            double[] sta = So(r[4]), V2 = So(r[11]), M3 = So(r[15]); string[] ca = Chu(r[7]);
                            for (int k = 0; k < n; k++)
                                if (chiSoTH.TryGetValue(ca[k], out int ci)) dong.Add(new JsonArray(kv.Value, ci, Tron(sta[k], 4), Tron(V2[k], 3), Tron(M3[k], 3)));
                        }
                        else
                        {
                            var r = new object[] { kv.Key, "ObjectElm", 0, null, null, null, null, null, null, null, null, null, null, null };
                            e.Goi("Results", "cAnalysisResults", "JointDispl", r, true);
                            int n = Convert.ToInt32(r[2]);
                            string[] ca = Chu(r[5]); double[] u1 = So(r[8]), u2 = So(r[9]), u3 = So(r[10]);
                            for (int k = 0; k < n; k++)
                                if (chiSoTH.TryGetValue(ca[k], out int ci)) dong.Add(new JsonArray(kv.Value, ci, Tron(u1[k], 7), Tron(u2[k], 7), Tron(u3[k], 7)));
                        }
                    }
                    ra["toHop"] = Mang(daChon);
                    ra[muc == "dam" ? "noiLuc" : "chuyenVi"] = dong;
                    kq.GhiBuoc(buoc, dong.Count > 0, dong.Count + " dong ket qua cho " + chiSo.Count + (muc == "dam" ? " dam" : " diem"));
                    if (dong.Count == 0) throw new LoiEtabs((muc == "dam" ? "FrameForce" : "JointDispl") + " khong tra ket qua nao cho cac to hop da chon.");
                }

                kq.Goc["ketQua"] = ra;
                kq.Dat("muc", muc);
                kq.Dat("soDoiTuong", dsRa.Count);
                kq.Dat("toHopCo", dsToHop);
                if (ra[muc == "dam" ? "noiLuc" : "chuyenVi"] is JsonArray nl) kq.Dat("soDong", nl.Count);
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
