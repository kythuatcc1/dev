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
        readonly HashSet<string> _sections = new HashSet<string>();

        public const int Units_kN_m_C = 6;
        object M(string path)
        {
            object o = _sap;
            foreach (var p in path.Split('.')) o = Get(o, p);
            return o;
        }

        public string Connect()
        {
            object etabs = null;
            foreach (var prog in new[] { "CSI.ETABS.API.ETABSObject" })
                etabs = GetRunning(prog);
            if (etabs == null) throw new InvalidOperationException("Không thấy ETABS đang chạy. Hãy mở ETABS và mở mô hình trước.");
            _sap = Get(etabs, "SapModel");
            Call(_sap, "SetModelIsLocked", new object[] { false });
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

        public IList<string> GetMaterials() => NameList(M("PropMaterial"), "GetNameList");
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

        bool First(string key) => _sections.Add(key);

        public void EnsureFrameRect(string name, string mat, double depth, double width)
        {
            // T3 = chiều sâu (trục cục bộ 3), T2 = bề rộng (trục cục bộ 2)
            if (!First("F:" + name)) return;
            Call(M("PropFrame"), "SetRectangle", new object[] { name, mat, depth, width, -1, "", "" });
        }

        public void EnsureFrameCircle(string name, string mat, double dia)
        {
            if (!First("F:" + name)) return;
            Call(M("PropFrame"), "SetCircle", new object[] { name, mat, dia, -1, "", "" });
        }

        public void EnsureWall(string name, string mat, double t)
        {
            if (!First("A:" + name)) return;
            // WallPropType=1 (Specified), ShellType=1 (ShellThin)
            Call(M("PropArea"), "SetWall", new object[] { name, 1, 1, mat, t, -1, "", "" });
        }

        public void EnsureSlab(string name, string mat, double t)
        {
            if (!First("A:" + name)) return;
            // SlabType=0 (Slab), ShellType=1 (ShellThin)
            Call(M("PropArea"), "SetSlab", new object[] { name, 0, 1, mat, t, -1, "", "" });
        }

        public void EnsureLoadPattern(string name)
        {
            if (GetLoadPatterns().Contains(name)) return;
            Call(M("LoadPatterns"), "Add", new object[] { name, 1 /*Dead*/, 0.0, true });
        }

        public string AddFrame(Pt3 a, Pt3 b, string section)
        {
            var args = new object[] { a.X, a.Y, a.Z, b.X, b.Y, b.Z, "", section, "", "Global" };
            Call(M("FrameObj"), "AddByCoord", args, 6);
            return (string)args[6];
        }

        public void SetFrameAngle(string frame, double deg)
            => Call(M("FrameObj"), "SetLocalAxes", new object[] { frame, deg, 0 });

        public string AddArea(IList<Pt3> pts, string section)
        {
            var args = new object[] { pts.Count, pts.Select(p => p.X).ToArray(), pts.Select(p => p.Y).ToArray(),
                pts.Select(p => p.Z).ToArray(), "", section, "", "Global" };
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

        public IList<FrameInfo> GetFrames()
        {
            var list = new List<FrameInfo>();
            var names = NameList(M("FrameObj"), "GetNameList");
            var cache = new Dictionary<string, Pt3>();
            Pt3 Coord(string pt)
            {
                if (cache.TryGetValue(pt, out var c)) return c;
                var a = new object[] { pt, 0.0, 0.0, 0.0, "Global" };
                Call(M("PointObj"), "GetCoordCartesian", a, 1, 2, 3);
                return cache[pt] = new Pt3((double)a[1], (double)a[2], (double)a[3]);
            }
            foreach (var n in names)
            {
                var a = new object[] { n, "", "" };
                Call(M("FrameObj"), "GetPoints", a, 1, 2);
                list.Add(new FrameInfo { Name = n, P1 = Coord((string)a[1]), P2 = Coord((string)a[2]) });
            }
            return list;
        }

        public void SetFrameUniformLoad(string frame, string pattern, double kNPerM, bool replace)
            // MyType=1 (lực), Dir=10 (trọng lực), Dist 0..1 tương đối
            => Call(M("FrameObj"), "SetLoadDistributed",
                new object[] { frame, pattern, 1, 10, 0.0, 1.0, kNPerM, kNPerM, "Global", true, replace, 0 });

        public void DeleteFrameLoad(string frame, string pattern)
            => Call(M("FrameObj"), "DeleteLoadDistributed", new object[] { frame, pattern, 0 });

        public void Refresh()
        {
            try { Call(M("View"), "RefreshView", new object[] { 0, false }); } catch { /* không quan trọng */ }
        }
    }
}
