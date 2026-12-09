using System;
using System.Collections.Generic;
using System.Linq;
using static CadToEtabs.Core.ComInterop;

namespace CadToEtabs.Core
{
    /// <summary>Kết nối ETABS đang mở qua COM (CSI.ETABS.API.ETABSObject). Đơn vị làm việc: kN, m, °C.</summary>
    public class EtabsComGateway : IEtabsGateway
    {
        object _sap;

        public const int Units_kN_m_C = 6;
        object M(string path)
        {
            object o = _sap;
            foreach (var p in path.Split('.')) o = Get(o, p);
            return o;
        }

        public string Connect()
        {
            var etabs = GetEtabsObject();
            _sap = Get(etabs, "SapModel");
            try { Call(_sap, "SetModelIsLocked", new object[] { false }); } catch (Exception ex) { Log("Bỏ qua SetModelIsLocked: " + ex.Message); }
            Call(_sap, "SetPresentUnits", new object[] { Units_kN_m_C });
            var a = new object[] { true };
            return Convert.ToString(Invoke(_sap, "GetModelFilename", a)) ?? "";
        }

        IList<string> NameList(object target, string method, bool needsType = false)
        {
            var a = needsType ? new object[] { 0, new string[0], 0 } : new object[] { 0, new string[0] };
            Call(target, method, a, 0, 1);
            var names = a[1] as string[];
            return names ?? new string[0];
        }

        public IList<string> GetMaterials()
        {
            // eMatType.Concrete = 2; nếu không có thì lấy tất cả vật liệu
            try
            {
                var a = new object[] { 0, new string[0], 2 };
                Call(M("PropMaterial"), "GetNameList", a, 0, 1);
                if (a[1] is string[] c && c.Length > 0) return c;
            }
            catch (Exception ex) { Log("GetNameList(Concrete) lỗi: " + ex.Message); }
            return NameList(M("PropMaterial"), "GetNameList");
        }

        void MustExist(string propObj, string name, string what)
        {
            if (!NameList(M(propObj), "GetNameList").Contains(name))
                throw new InvalidOperationException($"ETABS không tạo được {what} \"{name}\" (kiểm tra vật liệu có đúng không).");
        }
        public IList<string> GetStories() => NameList(M("Story"), "GetNameList");
        public IList<string> GetPointSprings() => NameList(M("PropPointSpring"), "GetNameList");
        public IList<string> GetLoadPatterns() => NameList(M("LoadPatterns"), "GetNameList");

        public bool TryGetStoryElevation(string story, out double z)
        {
            z = 0;
            try
            {
                var a = new object[] { story, 0.0 };
                Call(M("Story"), "GetElevation", a, 1);
                z = (double)a[1]; return true;
            }
            catch { return false; }
        }

        /// <summary>Chiều cao tầng theo ETABS: ưu tiên Story.GetHeight; không được thì lấy hiệu cao độ với tầng ngay bên dưới.</summary>
        public bool TryGetStoryHeight(string story, out double h)
        {
            h = 0;
            try
            {
                var a = new object[] { story, 0.0 };
                Call(M("Story"), "GetHeight", a, 1);
                h = (double)a[1]; if (h > 0) return true;
            }
            catch (Exception ex) { Log("Story.GetHeight lỗi, tính từ cao độ các tầng: " + ex.Message); }
            try
            {
                if (!TryGetStoryElevation(story, out var z)) return false;
                double below = double.NegativeInfinity;
                foreach (var n in GetStories())
                    if (TryGetStoryElevation(n, out var zn) && zn < z - 1e-6 && zn > below) below = zn;
                if (double.IsNegativeInfinity(below)) return false; // tầng thấp nhất: không có tầng bên dưới
                h = z - below; return true;
            }
            catch { return false; }
        }

        bool Exists(string propObj, string name)
        {
            try { return NameList(M(propObj), "GetNameList").Contains(name); } catch { return false; }
        }

        /// <summary>Vật liệu không có trong mô hình hiện tại (vd. đổi sang file ETABS khác) → dùng vật liệu bê tông đầu tiên.</summary>
        string Mat(string mat)
        {
            var all = GetMaterials();
            if (all.Count == 0 || all.Contains(mat)) return mat;
            Log($"Vật liệu \"{mat}\" không có trong mô hình, dùng \"{all[0]}\".");
            return all[0];
        }

        public void EnsureFrameRect(string name, string mat, double depth, double width)
        {
            // T3 = chiều sâu (trục cục bộ 3), T2 = bề rộng (trục cục bộ 2)
            if (Exists("PropFrame", name)) return;
            Call(M("PropFrame"), "SetRectangle", new object[] { name, Mat(mat), depth, width, -1, "", "" });
            MustExist("PropFrame", name, "tiết diện");
        }

        public void EnsureFrameCircle(string name, string mat, double dia)
        {
            if (Exists("PropFrame", name)) return;
            Call(M("PropFrame"), "SetCircle", new object[] { name, Mat(mat), dia, -1, "", "" });
            MustExist("PropFrame", name, "tiết diện");
        }

        public void EnsureWall(string name, string mat, double t)
        {
            if (Exists("PropArea", name)) return;
            // WallPropType=1 (Specified), ShellType=1 (ShellThin)
            Call(M("PropArea"), "SetWall", new object[] { name, 1, 1, Mat(mat), t, -1, "", "" });
            MustExist("PropArea", name, "tiết diện vách");
        }

        public void EnsureSlab(string name, string mat, double t)
        {
            if (Exists("PropArea", name)) return;
            // SlabType=0 (Slab), ShellType=1 (ShellThin)
            Call(M("PropArea"), "SetSlab", new object[] { name, 0, 1, Mat(mat), t, -1, "", "" });
            MustExist("PropArea", name, "tiết diện sàn");
        }

        public void EnsureLoadPattern(string name)
        {
            if (GetLoadPatterns().Contains(name)) return;
            Call(M("LoadPatterns"), "Add", new object[] { name, 1 /*Dead*/, 0.0, true });
        }

        public string AddFrame(Pt3 a, Pt3 b, string section, string userName = null)
        {
            var args = new object[] { a.X, a.Y, a.Z, b.X, b.Y, b.Z, "", section, userName ?? "", "Global" };
            Call(M("FrameObj"), "AddByCoord", args, 6);
            return (string)args[6];
        }

        public void SetFrameAngle(string frame, double deg)
            => Call(M("FrameObj"), "SetLocalAxes", new object[] { frame, deg, 0 });

        public string AddArea(IList<Pt3> pts, string section, string userName = null)
        {
            var args = new object[] { pts.Count, pts.Select(p => p.X).ToArray(), pts.Select(p => p.Y).ToArray(),
                pts.Select(p => p.Z).ToArray(), "", section, userName ?? "", "Global" };
            Call(M("AreaObj"), "AddByCoord", args, 1, 2, 3, 4);
            return (string)args[4];
        }

        public string AddPoint(Pt3 p)
        {
            var args = new object[] { p.X, p.Y, p.Z, "", "", "Global", false, 0 };
            Call(M("PointObj"), "AddCartesian", args, 3);
            return (string)args[3];
        }

        public void SetPointSpring(string point, string springProp)
            => Call(M("PointObj"), "SetSpringAssign", new object[] { point, springProp, 0 });

        Pt3 Coord(string pt, Dictionary<string, Pt3> cache = null)
        {
            if (cache != null && cache.TryGetValue(pt, out var c)) return c;
            var a = new object[] { pt, 0.0, 0.0, 0.0, "Global" };
            Call(M("PointObj"), "GetCoordCartesian", a, 1, 2, 3);
            var r = new Pt3((double)a[1], (double)a[2], (double)a[3]);
            if (cache != null) cache[pt] = r;
            return r;
        }

        public bool TryGetPoint(string name, out Pt3 p)
        {
            try { p = Coord(name); return true; } catch { p = default(Pt3); return false; }
        }

        FrameInfo ReadFrame(string name, Dictionary<string, Pt3> cache)
        {
            var a = new object[] { name, "", "" };
            Call(M("FrameObj"), "GetPoints", a, 1, 2);
            var info = new FrameInfo { Name = name, P1 = Coord((string)a[1], cache), P2 = Coord((string)a[2], cache) };
            try
            {
                var s = new object[] { name, "", "" }; Call(M("FrameObj"), "GetSection", s, 1, 2); info.Section = (string)s[1];
                var l = new object[] { name, 0.0, false }; Call(M("FrameObj"), "GetLocalAxes", l, 1, 2); info.Angle = (double)l[1];
            }
            catch (Exception ex) { Log("Không đọc được tiết diện/góc của " + name + ": " + ex.Message); }
            return info;
        }

        public bool TryGetFrameLabel(string frame, out string label, out string story)
        {
            label = story = "";
            try
            {
                var a = new object[] { frame, "", "" };
                Call(M("FrameObj"), "GetLabelFromName", a, 1, 2);
                label = Convert.ToString(a[1]) ?? ""; story = Convert.ToString(a[2]) ?? "";
                return label.Length > 0;
            }
            catch (Exception ex) { Log("GetLabelFromName lỗi: " + ex.Message); return false; }
        }

        public IList<string> GetFrameGroups(string frame)
        {
            try
            {
                var a = new object[] { frame, 0, new string[0] };
                Call(M("FrameObj"), "GetGroupAssign", a, 1, 2);
                return (a[2] as string[]) ?? new string[0];
            }
            catch (Exception ex) { Log("GetGroupAssign lỗi: " + ex.Message); return new string[0]; }
        }

        readonly HashSet<string> _groupsMade = new HashSet<string>();
        public void SetFrameGroup(string frame, string group, bool remove)
        {
            if (!remove && _groupsMade.Add(group))
            {
                var names = NameList(M("GroupDef"), "GetNameList");
                if (!names.Contains(group)) Call(M("GroupDef"), "SetGroup", new object[] { group });   // các tham số tuỳ chọn để mặc định
            }
            // ItemType 0 = Object
            Call(M("FrameObj"), "SetGroupAssign", new object[] { frame, group, remove, 0 });
        }

        public FrameInfo GetFrame(string name)
        {
            try { return ReadFrame(name, null); } catch { return null; }
        }

        public IList<FrameInfo> GetFrames()
        {
            var cache = new Dictionary<string, Pt3>();
            return NameList(M("FrameObj"), "GetNameList").Select(n => ReadFrame(n, cache)).ToList();
        }

        AreaInfo ReadArea(string name, Dictionary<string, Pt3> cache)
        {
            var a = new object[] { name, 0, new string[0] };
            Call(M("AreaObj"), "GetPoints", a, 1, 2);
            var info = new AreaInfo { Name = name };
            foreach (var pt in (string[])a[2]) info.Pts.Add(Coord(pt, cache));
            try { var s = new object[] { name, "" }; Call(M("AreaObj"), "GetProperty", s, 1); info.Section = (string)s[1]; }
            catch (Exception ex) { Log("Không đọc được tiết diện của " + name + ": " + ex.Message); }
            return info;
        }

        public AreaInfo GetArea(string name)
        {
            try { return ReadArea(name, null); } catch { return null; }
        }

        public IList<AreaInfo> GetAreas()
        {
            var cache = new Dictionary<string, Pt3>();
            return NameList(M("AreaObj"), "GetNameList").Select(n => ReadArea(n, cache)).ToList();
        }

        public SectionInfo GetFrameSection(string section)
        {
            try
            {
                var a = new object[] { section, "", "", 0.0, 0.0, 0, "", "" };
                Call(M("PropFrame"), "GetRectangle", a, 1, 2, 3, 4, 5, 6, 7);
                return new SectionInfo { Material = (string)a[2], Depth = (double)a[3], Width = (double)a[4] };
            }
            catch
            {
                var a = new object[] { section, "", "", 0.0, 0, "", "" };
                Call(M("PropFrame"), "GetCircle", a, 1, 2, 3, 4, 5, 6);
                return new SectionInfo { IsCircle = true, Material = (string)a[2], Depth = (double)a[3], Width = (double)a[3] };
            }
        }

        public bool TryGetWallThickness(string areaSection, out double t, out string material)
        {
            t = 0; material = "";
            foreach (var m in new[] { "GetWall", "GetSlab" })
                try
                {
                    var a = new object[] { areaSection, 0, 0, "", 0.0, 0, "", "" };
                    Call(M("PropArea"), m, a, 1, 2, 3, 4, 5, 6, 7);
                    material = (string)a[3]; t = (double)a[4]; return true;
                }
                catch { }
            return false;
        }

        /// <summary>Tải phân bố đều, toàn chiều dài, hướng trọng lực (loại chương trình này tạo ra).</summary>
        public IList<KeyValuePair<string, double>> GetFrameUniformLoads(string frame)
        {
            var res = new List<KeyValuePair<string, double>>();
            try
            {
                var a = new object[] { frame, 0, null, null, null, null, null,
                    null, null, null, null, null, null, 0 };
                Call(M("FrameObj"), "GetLoadDistributed", a, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);
                int n = (int)a[1]; var pat = (string[])a[3];
                int[] dir = ((Array)a[6]).Cast<object>().Select(Convert.ToInt32).ToArray();
                double[] V(object o) => ((Array)o).Cast<object>().Select(Convert.ToDouble).ToArray();
                var v1 = V(a[11]); var v2 = V(a[12]); var rd1 = V(a[7]); var rd2 = V(a[8]);
                for (int i = 0; i < n; i++)
                    if (dir[i] == 10 && Math.Abs(v1[i] - v2[i]) < 1e-9 && Math.Abs(rd1[i]) < 1e-9 && Math.Abs(rd2[i] - 1) < 1e-9)
                        res.Add(new KeyValuePair<string, double>(pat[i], v1[i]));
            }
            catch (Exception ex) { Log("Không đọc được tải của " + frame + ": " + ex.Message); }
            return res;
        }

        public void DeleteFrame(string name) => Call(M("FrameObj"), "Delete", new object[] { name, 0 });
        public void DeleteArea(string name) => Call(M("AreaObj"), "Delete", new object[] { name, 0 });
        public void ClearPointSpring(string point)
        {
            try { Call(M("PointObj"), "SetSpringAssign", new object[] { point, "None", 0 }); }
            catch (Exception ex) { Log("Không gỡ được Point Spring của " + point + ": " + ex.Message); }
        }

        public void SetFrameUniformLoad(string frame, string pattern, double kNPerM, bool replace)
            // MyType=1 (lực), Dir=10 (trọng lực), Dist 0..1 tương đối
            => Call(M("FrameObj"), "SetLoadDistributed",
                new object[] { frame, pattern, 1, 10, 0.0, 1.0, kNPerM, kNPerM, "Global", true, replace, 0 });

        public void DeleteFrameLoad(string frame, string pattern)
            => Call(M("FrameObj"), "DeleteLoadDistributed", new object[] { frame, pattern, 0 });

        /// <summary>Có zoom vừa khít khi làm mới màn hình ETABS (để chắc chắn hiện thay đổi).</summary>
        public bool ZoomAfterRefresh = true;

        /// <summary>Vẽ lại cửa sổ ETABS để thấy ngay đối tượng mới / đã xoá (không cần thao tác zoom tay).</summary>
        public void Refresh()
        {
            try { Call(M("View"), "RefreshWindow", new object[] { 0 }); } catch (Exception ex) { Log("RefreshWindow: " + ex.Message); }
            try { Call(M("View"), "RefreshView", new object[] { 0, ZoomAfterRefresh }); } catch (Exception ex) { Log("RefreshView: " + ex.Message); }
        }
    }
}
