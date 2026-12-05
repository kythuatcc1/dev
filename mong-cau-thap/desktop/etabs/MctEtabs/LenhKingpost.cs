// Lệnh "kingpost-doc" (module Kingpost): đọc số liệu kingpost từ mô hình ETABS đang mở – KHÔNG sửa mô hình.
//   duLieu = { nguon: "group" | "chon", group: "KINGPOST", toHop: ["Comb1", …] (rỗng = chỉ đọc danh sách; ["*"] = mọi tổ hợp),
//              chayPhanTich: false (true: mô hình chưa có kết quả thì chạy phân tích rồi lấy nội lực) }
//   Luôn trả danhSach = { group, toHopCo, loadCase, fileMoHinh } khi đã đọc được (kể cả khi lỗi ở bước sau) để app cho chọn lại.
//   Trả về ketQua = {
//     donViGoc, tang: [{ ten, cote }], cotDay, group: [tên group], toHopCo: [tên tổ hợp], loadCase: [tên],
//     cot: [{ ten, label, story, tietDien, goc, x, y, zI, zJ }],
//     tietDien: { <tên>: { loai, vatLieu, T3, T2, Tf, Tw, T2b, Tfb, A, I22, I33, S22, S33, J, R22, R33 } },
//     vatLieu: { <tên>: { E, Fy, Fu } },
//     noiLuc: [[chỉ số cột, chỉ số tổ hợp, trạm, P, V2, V3, T, M2, M3, bước]],  toHop: [tên đã lấy] }
//   Đơn vị kN, m (đặt kN_m_C khi đọc rồi trả lại đơn vị cũ của người dùng). App (kingpost/js/calc/etabs-nhap.js) đổi đơn vị.
// Lệnh "thanh-doc" (HAM – mọi bài kiểm tra lấy nội lực thanh): như trên nhưng giữ thanh MỌI phương (cột, dầm, thanh chống xiên),
//   trả ketQua.thanh = [{ ten, label, story, tietDien, goc, xI, yI, zI, xJ, yJ, zJ, L }] thay cho cot; tiết diện chữ nhật đọc thêm T3, T2;
//   vật liệu bê tông đọc thêm Fc. Vỏ (sàn, ObjectType 5) trong group / vùng chọn: ketQua.vo = [{ ten, tietDien, day, diem: [[x,y,z]], tenDiem }],
//   noiLucVo = [[chỉ số vỏ, chỉ số tổ hợp, chỉ số điểm trong vỏ, M11, M22, M12, V13, V23]] (AreaForceShell, kN·m/m, kN/m). App: ham/js/etabs-tu-dong.js.
// Mỗi lệnh API ghi vào thuHam (thành công / lỗi) để chẩn đoán trên máy thật.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Text.Json.Nodes;

namespace MctEtabs
{
    internal static class LenhKingpost
    {
        static double Tron(double v, int so = 6) => double.IsFinite(v) ? Math.Round(v, so) : 0;
        static double[] So(object v) =>
            v is double[] d ? d : v is Array a ? a.Cast<object>().Select(x => Convert.ToDouble(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<double>();
        static string[] Chu(object v) =>
            v is string[] s ? s : v is Array a ? a.Cast<object>().Select(x => Convert.ToString(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<string>();
        static int[] SoNguyen(object v) =>
            v is int[] i ? i : v is Array a ? a.Cast<object>().Select(x => Convert.ToInt32(x, CultureInfo.InvariantCulture)).ToArray() : Array.Empty<int>();
        static JsonArray Mang(IEnumerable<string> ds) => new JsonArray(ds.Select(x => (JsonNode)JsonValue.Create(x)).ToArray());

        public static void Chay(KetQua kq, YeuCau yc, bool moiHuong = false)
        {
            JsonObject d = yc.DuLieu ?? new JsonObject();
            string nguon = (string)d["nguon"] ?? "group";
            string tenGroup = (string)d["group"] ?? "";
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
                // 0. Đơn vị: đọc bằng kN, m; trả lại đơn vị cũ ở cuối
                donViGoc = kq.Thu("SapModel.GetPresentUnits", () => e.Lay("", "cSapModel", "GetPresentUnits", null));
                ra["donViGoc"] = KetQua.HienThi(donViGoc);
                ra["fileMoHinh"] = KetQua.HienThi(kq.Thu("SapModel.GetModelFilename", () => e.Lay("", "cSapModel", "GetModelFilename", new object[] { true })));
                e.Goi("", "cSapModel", "SetPresentUnits", new object[] { "kN_m_C" });
                kq.GhiBuoc(buoc, true, "Doc bang kN, m (don vi cua nguoi dung: " + KetQua.HienThi(donViGoc) + ")");

                // 1. Tầng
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

                // 2. Danh sách group, tổ hợp, load case (để app cho chọn)
                buoc = "danh-sach";
                string[] DocTen(string thuocTinh, string giaoDien)
                {
                    object r = kq.Thu(thuocTinh + ".GetNameList", () =>
                    {
                        var a = new object[] { 0, null };
                        e.Goi(thuocTinh, giaoDien, "GetNameList", a, true);
                        return Chu(a[1]);
                    });
                    return r as string[] ?? Array.Empty<string>();
                }
                string[] dsGroup = DocTen("GroupDef", "cGroup");
                string[] dsToHop = DocTen("RespCombo", "cCombo");
                string[] dsCase = DocTen("LoadCases", "cLoadCases");
                ra["group"] = Mang(dsGroup);
                ra["toHopCo"] = Mang(dsToHop);
                ra["loadCase"] = Mang(dsCase);
                kq.Goc["danhSach"] = new JsonObject
                {
                    ["group"] = Mang(dsGroup), ["toHopCo"] = Mang(dsToHop), ["loadCase"] = Mang(dsCase),
                    ["fileMoHinh"] = ra["fileMoHinh"]?.DeepClone()
                };
                kq.GhiBuoc(buoc, true, dsGroup.Length + " group, " + dsToHop.Length + " to hop, " + dsCase.Length + " load case");
                // "*": mọi tổ hợp tải trọng của mô hình (nút lấy tự động trong app)
                if (toHopChon.Contains("*"))
                {
                    if (dsToHop.Length == 0) throw new LoiEtabs("Mo hinh chua co to hop tai trong (Load Combinations) nao.");
                    toHopChon = dsToHop;
                }

                // 3. Cột kingpost: theo group hoặc các đối tượng đang chọn (chỉ lấy thanh – ObjectType 2)
                buoc = "chon-cot";
                var a3 = new object[] { 0, null, null };
                if (nguon == "chon") e.Goi("SelectObj", "cSelect", "GetSelected", a3, true);
                else
                {
                    if (string.IsNullOrEmpty(tenGroup)) throw new LoiEtabs("Chua chon group kingpost.");
                    string tenDung = dsGroup.FirstOrDefault(x => string.Equals(x, tenGroup, StringComparison.OrdinalIgnoreCase));
                    if (tenDung == null) throw new LoiEtabs("Mo hinh khong co group \"" + tenGroup + "\". Cac group dang co: " + string.Join(", ", dsGroup) + ".");
                    tenGroup = tenDung;
                    a3 = new object[] { tenGroup, 0, null, null };
                    e.Goi("GroupDef", "cGroup", "GetAssignments", a3, true);
                    a3 = new[] { a3[1], a3[2], a3[3] };
                }
                int[] loai = SoNguyen(a3[1]);
                string[] tenDt = Chu(a3[2]);
                var tenThanh = tenDt.Where((x, i) => i < loai.Length && loai[i] == 2).Distinct().ToList();
                var tenVo = moiHuong ? tenDt.Where((x, i) => i < loai.Length && loai[i] == 5).Distinct().ToList() : new List<string>();
                if (tenThanh.Count == 0 && tenVo.Count == 0)
                    throw new LoiEtabs(nguon == "chon" ? "Chua chon thanh nao trong ETABS (hay quet chon cac cot kingpost)." : "Group \"" + tenGroup + "\" khong co thanh nao.");

                var cot = new JsonArray();
                var chiSoCot = new Dictionary<string, int>(StringComparer.Ordinal);
                var tenTD = new HashSet<string>(StringComparer.Ordinal);
                int boQua = 0;
                foreach (string ten in tenThanh)
                {
                    var p = new object[] { ten, "", "" };
                    e.Goi("FrameObj", "cFrameObj", "GetPoints", p, true);
                    double[] TD(string diem) { var c = new object[] { diem, 0.0, 0.0, 0.0 }; e.Goi("PointObj", "cPointObj", "GetCoordCartesian", c, true); return new[] { Convert.ToDouble(c[1]), Convert.ToDouble(c[2]), Convert.ToDouble(c[3]) }; }
                    double[] i1 = TD((string)p[1]), j1 = TD((string)p[2]);
                    bool dung = Math.Abs(i1[0] - j1[0]) < 1e-3 && Math.Abs(i1[1] - j1[1]) < 1e-3 && Math.Abs(i1[2] - j1[2]) > 1e-3;
                    if (!dung && !moiHuong) { boQua++; continue; }   // kingpost-doc: chỉ lấy thanh đứng (cột)
                    var nh = new object[] { ten, "", "" };
                    e.Goi("FrameObj", "cFrameObj", "GetLabelFromName", nh, true);
                    var s = new object[] { ten, "", "" };
                    e.Goi("FrameObj", "cFrameObj", "GetSection", s, true);
                    object goc = kq.Thu("FrameObj.GetLocalAxes " + ten, () => { var g = new object[] { ten, 0.0, false }; e.Goi("FrameObj", "cFrameObj", "GetLocalAxes", g, true); return g[1]; });
                    chiSoCot[ten] = cot.Count;
                    tenTD.Add((string)s[1]);
                    if (moiHuong) cot.Add(new JsonObject
                    {
                        ["ten"] = ten, ["label"] = (string)nh[1], ["story"] = (string)nh[2], ["tietDien"] = (string)s[1],
                        ["goc"] = goc == null ? null : Tron(Convert.ToDouble(goc, CultureInfo.InvariantCulture), 3),
                        ["xI"] = Tron(i1[0], 4), ["yI"] = Tron(i1[1], 4), ["zI"] = Tron(i1[2], 4), ["xJ"] = Tron(j1[0], 4), ["yJ"] = Tron(j1[1], 4), ["zJ"] = Tron(j1[2], 4),
                        ["L"] = Tron(Math.Sqrt(Math.Pow(j1[0] - i1[0], 2) + Math.Pow(j1[1] - i1[1], 2) + Math.Pow(j1[2] - i1[2], 2)), 4)
                    });
                    else cot.Add(new JsonObject
                    {
                        ["ten"] = ten, ["label"] = (string)nh[1], ["story"] = (string)nh[2], ["tietDien"] = (string)s[1],
                        ["goc"] = goc == null ? null : Tron(Convert.ToDouble(goc, CultureInfo.InvariantCulture), 3),
                        ["x"] = Tron(i1[0], 4), ["y"] = Tron(i1[1], 4), ["zI"] = Tron(Math.Min(i1[2], j1[2]), 4), ["zJ"] = Tron(Math.Max(i1[2], j1[2]), 4)
                    });
                }
                ra[moiHuong ? "thanh" : "cot"] = cot;
                // vỏ (sàn): điểm, toạ độ, tiết diện, chiều dày
                var voRa = new JsonArray();
                var chiSoVo = new Dictionary<string, int>(StringComparer.Ordinal);
                var diemVo = new List<string[]>();
                foreach (string ten in tenVo)
                {
                    var p = new object[] { ten, 0, null };
                    e.Goi("AreaObj", "cAreaObj", "GetPoints", p, true);
                    string[] ds = Chu(p[2]);
                    var toaDo = new JsonArray();
                    foreach (string dm in ds)
                    {
                        var c = new object[] { dm, 0.0, 0.0, 0.0 }; e.Goi("PointObj", "cPointObj", "GetCoordCartesian", c, true);
                        toaDo.Add(new JsonArray(Tron(Convert.ToDouble(c[1]), 4), Tron(Convert.ToDouble(c[2]), 4), Tron(Convert.ToDouble(c[3]), 4)));
                    }
                    string td = (string)kq.Thu("AreaObj.GetProperty " + ten, () => { var a = new object[] { ten, "" }; e.Goi("AreaObj", "cAreaObj", "GetProperty", a, true); return a[1]; });
                    object day = td == null ? null : kq.Thu("PropArea.GetSlab " + td, () =>
                    {
                        var a = new object[] { td, 0, 0, "", 0.0, 0, "", "" }; e.Goi("PropArea", "cPropArea", "GetSlab", a, true); return a[4];
                    });
                    chiSoVo[ten] = voRa.Count; diemVo.Add(ds);
                    voRa.Add(new JsonObject
                    {
                        ["ten"] = ten, ["tietDien"] = td, ["day"] = day == null ? null : Tron(Convert.ToDouble(day, CultureInfo.InvariantCulture), 4),
                        ["diem"] = toaDo, ["tenDiem"] = Mang(ds)
                    });
                }
                if (moiHuong) ra["vo"] = voRa;
                kq.GhiBuoc(buoc, cot.Count + voRa.Count > 0, cot.Count + (moiHuong ? " thanh" + (voRa.Count > 0 ? ", " + voRa.Count + " vo" : "") : " cot") + (boQua > 0 ? " (bo qua " + boQua + " thanh khong dung)" : "") +
                                              " tu " + (nguon == "chon" ? "doi tuong dang chon" : "group " + tenGroup));
                if (cot.Count == 0 && voRa.Count == 0) throw new LoiEtabs(moiHuong ? "Khong co thanh nao trong danh sach." : "Khong co cot dung nao trong danh sach.");

                // 4. Tiết diện và vật liệu
                buoc = "tiet-dien";
                var tdRa = new JsonObject();
                var vlRa = new JsonObject();
                foreach (string ten in tenTD)
                {
                    var o = new JsonObject();
                    object kieu = kq.Thu("PropFrame.GetTypeOAPI " + ten, () => { var a = new object[] { ten, 0 }; e.Goi("PropFrame", "cPropFrame", "GetTypeOAPI", a, true); return a[1]; });
                    o["loai"] = KetQua.HienThi(kieu);
                    string vl = null;
                    if (KetQua.HienThi(kieu) == "I" || KetQua.HienThi(kieu) == "1")
                    {
                        object[] gi = null;
                        object ok = kq.Thu("PropFrame.GetISection " + ten, () =>
                        {
                            gi = new object[] { ten, "", "", 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0, "", "" };
                            e.Goi("PropFrame", "cPropFrame", "GetISection", gi, true);
                            return true;
                        });
                        if (ok == null) ok = kq.Thu("PropFrame.GetISection_1 " + ten, () =>
                        {
                            gi = new object[] { ten, "", "", 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0, "", "" };
                            e.Goi("PropFrame", "cPropFrame", "GetISection_1", gi, true);
                            return true;
                        });
                        if (ok != null)
                        {
                            vl = (string)gi[2];
                            o["T3"] = Tron(Convert.ToDouble(gi[3])); o["T2"] = Tron(Convert.ToDouble(gi[4])); o["Tf"] = Tron(Convert.ToDouble(gi[5]));
                            o["Tw"] = Tron(Convert.ToDouble(gi[6])); o["T2b"] = Tron(Convert.ToDouble(gi[7])); o["Tfb"] = Tron(Convert.ToDouble(gi[8]));
                        }
                    }
                    if (moiHuong && (KetQua.HienThi(kieu) == "Rectangular" || KetQua.HienThi(kieu) == "8"))
                    {
                        object[] gr = null;
                        object okr = kq.Thu("PropFrame.GetRectangle " + ten, () => { gr = new object[] { ten, "", "", 0.0, 0.0, 0, "", "" }; e.Goi("PropFrame", "cPropFrame", "GetRectangle", gr, true); return true; });
                        if (okr != null) { vl = (string)gr[2]; o["T3"] = Tron(Convert.ToDouble(gr[3])); o["T2"] = Tron(Convert.ToDouble(gr[4])); }
                    }
                    kq.Thu("PropFrame.GetSectProps " + ten, () =>
                    {
                        var a = new object[] { ten, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0 };
                        e.Goi("PropFrame", "cPropFrame", "GetSectProps", a, true);
                        string[] k = { "A", "As2", "As3", "J", "I22", "I33", "S22", "S33", "Z22", "Z33", "R22", "R33" };
                        for (int i = 0; i < k.Length; i++) o[k[i]] = Convert.ToDouble(a[i + 1], CultureInfo.InvariantCulture);
                        return true;
                    });
                    if (vl == null)
                        vl = (string)kq.Thu("PropFrame.GetMaterial " + ten, () => { var a = new object[] { ten, "" }; e.Goi("PropFrame", "cPropFrame", "GetMaterial", a, true); return a[1]; });
                    o["vatLieu"] = vl;
                    tdRa[ten] = o;
                    if (!string.IsNullOrEmpty(vl) && !vlRa.ContainsKey(vl))
                    {
                        var m = new JsonObject();
                        kq.Thu("PropMaterial.GetMPIsotropic " + vl, () =>
                        {
                            var a = new object[] { vl, 0.0, 0.0, 0.0, 0.0 };
                            e.Goi("PropMaterial", "cPropMaterial", "GetMPIsotropic", a, true);
                            m["E"] = Convert.ToDouble(a[1], CultureInfo.InvariantCulture);
                            return true;
                        });
                        kq.Thu("PropMaterial.GetOSteel_1 " + vl, () =>
                        {
                            var a = new object[] { vl, 0.0, 0.0, 0.0, 0.0, 0, 0, 0.0, 0.0, 0.0, 0.0, 0.0 };
                            e.Goi("PropMaterial", "cPropMaterial", "GetOSteel_1", a, true);
                            m["Fy"] = Convert.ToDouble(a[1], CultureInfo.InvariantCulture); m["Fu"] = Convert.ToDouble(a[2], CultureInfo.InvariantCulture);
                            return true;
                        });
                        if (moiHuong && m["Fy"] == null) kq.Thu("PropMaterial.GetOConcrete_1 " + vl, () =>
                        {
                            var a = new object[] { vl, 0.0, false, 0.0, 0, 0, 0.0, 0.0, 0.0, 0.0, 0.0 };
                            e.Goi("PropMaterial", "cPropMaterial", "GetOConcrete_1", a, true);
                            m["Fc"] = Convert.ToDouble(a[1], CultureInfo.InvariantCulture);
                            return true;
                        });
                        vlRa[vl] = m;
                    }
                }
                ra["tietDien"] = tdRa;
                ra["vatLieu"] = vlRa;
                kq.GhiBuoc(buoc, true, tenTD.Count + " tiet dien: " + string.Join(", ", tenTD));

                // 5. Nội lực theo tổ hợp được chọn (bỏ qua nếu chỉ đọc danh sách)
                if (toHopChon.Length > 0)
                {
                    buoc = "trang-thai-phan-tich";
                    object trangThai = kq.Thu("Analyze.GetCaseStatus", () =>
                    {
                        var a = new object[] { 0, null, null };
                        e.Goi("Analyze", "cAnalyze", "GetCaseStatus", a, true);
                        string[] ten = Chu(a[1]); int[] st = SoNguyen(a[2]);
                        return ten.Select((x, i) => x + "=" + (i < st.Length ? st[i] : 0)).ToArray();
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

                    buoc = "noi-luc";
                    var chiSoTH = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 0; i < daChon.Count; i++) chiSoTH[daChon[i]] = i;
                    var dong = new JsonArray();
                    foreach (var kv in chiSoCot)
                    {
                        var r = new object[] { kv.Key, "ObjectElm", 0, null, null, null, null, null, null, null, null, null, null, null, null, null };
                        e.Goi("Results", "cAnalysisResults", "FrameForce", r, true);
                        int n = Convert.ToInt32(r[2]);
                        double[] sta = So(r[4]), P = So(r[10]), V2 = So(r[11]), V3 = So(r[12]), T = So(r[13]), M2 = So(r[14]), M3 = So(r[15]);
                        string[] ca = Chu(r[7]), buocTH = Chu(r[8]);
                        for (int k = 0; k < n; k++)
                        {
                            if (!chiSoTH.TryGetValue(ca[k], out int ci)) continue;
                            dong.Add(new JsonArray(kv.Value, ci, Tron(sta[k], 4), Tron(P[k], 3), Tron(V2[k], 3), Tron(V3[k], 3), Tron(T[k], 4),
                                                   Tron(M2[k], 3), Tron(M3[k], 3), k < buocTH.Length ? buocTH[k] ?? "" : ""));
                        }
                    }
                    var dongVo = new JsonArray();
                    foreach (var kv in chiSoVo)
                    {
                        var r = new object[26]; r[0] = kv.Key; r[1] = "ObjectElm"; r[2] = 0;
                        e.Goi("Results", "cAnalysisResults", "AreaForceShell", r, true);
                        int n = Convert.ToInt32(r[2]);
                        string[] diem = Chu(r[5]), ca = Chu(r[6]);
                        double[] M11 = So(r[16]), M22 = So(r[17]), M12 = So(r[18]), V13 = So(r[22]), V23 = So(r[23]);
                        for (int k = 0; k < n; k++)
                        {
                            if (!chiSoTH.TryGetValue(ca[k], out int ci)) continue;
                            dongVo.Add(new JsonArray(kv.Value, ci, Array.IndexOf(diemVo[kv.Value], diem[k]), Tron(M11[k], 3), Tron(M22[k], 3), Tron(M12[k], 3), Tron(V13[k], 3), Tron(V23[k], 3)));
                        }
                    }
                    if (moiHuong) ra["noiLucVo"] = dongVo;
                    ra["toHop"] = Mang(daChon);
                    ra["noiLuc"] = dong;
                    kq.GhiBuoc(buoc, dong.Count + dongVo.Count > 0, dong.Count + " dong noi luc cho " + chiSoCot.Count + (moiHuong ? " thanh" + (chiSoVo.Count > 0 ? ", " + dongVo.Count + " dong cho " + chiSoVo.Count + " vo" : "") : " cot"));
                    if (dong.Count + dongVo.Count == 0) throw new LoiEtabs("FrameForce khong tra ket qua nao cho cac to hop da chon.");
                }

                kq.Goc["ketQua"] = ra;
                // tóm tắt (hiện khi chạy tay trên màn hình)
                kq.Dat("tang", tenTang);
                kq.Dat("group", dsGroup);
                kq.Dat("toHopCo", dsToHop);
                kq.Dat(moiHuong ? "soThanh" : "soCot", cot.Count);
                kq.Dat("tietDien", tdRa.Select(kv => kv.Key + " (" + (string)kv.Value["loai"] +
                    (kv.Value["T3"] != null && kv.Value["Tw"] == null ? " " + KetQua.HienThi((double)kv.Value["T3"] * 1000) + "x" + KetQua.HienThi((double)kv.Value["T2"] * 1000) : "") +
                    (kv.Value["T3"] != null && kv.Value["Tw"] != null ? " " + KetQua.HienThi((double)kv.Value["T3"] * 1000) + "x" + KetQua.HienThi((double)kv.Value["T2"] * 1000) + "x" +
                     KetQua.HienThi((double)kv.Value["Tw"] * 1000) + "x" + KetQua.HienThi((double)kv.Value["Tf"] * 1000) : "") + ")").ToArray());
                if (ra["noiLuc"] is JsonArray nlRa) kq.Dat("soDongNoiLuc", nlRa.Count);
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
                // trả lại đơn vị người dùng đang dùng
                if (donViGoc != null) kq.Thu("SapModel.SetPresentUnits (tra lai)", () => { e.Goi("", "cSapModel", "SetPresentUnits", new object[] { donViGoc }); return true; });
            }
        }
    }
}
