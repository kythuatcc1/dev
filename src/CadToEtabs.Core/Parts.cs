using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace CadToEtabs.Core
{
    public enum PartKind { Column, Beam, Wall, Slab, Spring }
    public enum SecType { None, Rect, Circle, Wall, Slab }

    public class SectionDef
    {
        public SecType Type; public string Name = "", Material = "";
        public double A, B; // Rect: A = sâu (T3), B = rộng (T2); Circle: A = đường kính; Wall/Slab: A = dày (m)

        public void Ensure(IEtabsGateway g)
        {
            switch (Type)
            {
                case SecType.Rect: g.EnsureFrameRect(Name, Material, A, B); break;
                case SecType.Circle: g.EnsureFrameCircle(Name, Material, A); break;
                case SecType.Wall: g.EnsureWall(Name, Material, A); break;
                case SecType.Slab: g.EnsureSlab(Name, Material, A); break;
            }
        }
    }

    /// <summary>Một đối tượng ETABS sinh ra từ một đối tượng CAD (dầm nhiều đoạn → nhiều Part).</summary>
    public class Part
    {
        public PartKind Kind;
        public string EtabsName = "";
        public string Section = "";       // tên tiết diện (hoặc tên Point Spring)
        public double Angle;              // độ, cột
        public bool Reversed;             // sàn: thứ tự đỉnh bị đảo so với CAD
        public List<Pt3> Pts = new List<Pt3>(); // hình học lần đồng bộ cuối (m)
        public SectionDef Def;            // chỉ có khi vừa lập kế hoạch
        /// <summary>Tải phân bố đều đã đọc trước khi xoá (để khôi phục khi Undo).</summary>
        public List<KeyValuePair<string, double>> Loads = new List<KeyValuePair<string, double>>();

        public Part CloneKeepingName() => new Part { Kind = Kind, EtabsName = EtabsName, Section = Section, Angle = Angle, Reversed = Reversed, Pts = Pts.ToList() };
    }

    /// <summary>Liên kết một đối tượng CAD (theo Handle) với các đối tượng ETABS đã sinh ra.</summary>
    public class Link
    {
        public string Handle = "";
        public PartKind Kind;
        public BuildSettings Ctx = new BuildSettings();
        /// <summary>Khác rỗng: dùng đúng tiết diện ETABS sẵn có (đối tượng nhập từ ETABS), không tự đặt tên theo kích thước.</summary>
        public string KeepSection = "";
        public List<Part> Parts = new List<Part>();

        static string F(double d) => d.ToString("R", CultureInfo.InvariantCulture);
        static double D(string s) => double.Parse(s, CultureInfo.InvariantCulture);

        public string ToLine()
        {
            string parts = string.Join(";", Parts.Select(p =>
                string.Join("~", Uri.EscapeDataString(p.EtabsName), Uri.EscapeDataString(p.Section), F(p.Angle), p.Reversed ? "1" : "0",
                    string.Join("/", p.Pts.Select(q => F(q.X) + ":" + F(q.Y) + ":" + F(q.Z))),
                    string.Join("&", p.Loads.Select(l => Uri.EscapeDataString(l.Key) + "=" + F(l.Value))))));
            return string.Join("|", Uri.EscapeDataString(Handle), Kind, Ctx.ToText(), Uri.EscapeDataString(KeepSection), parts);
        }

        public static Link FromLine(string line)
        {
            var f = line.Split('|');
            var l = new Link { Handle = Uri.UnescapeDataString(f[0]), Kind = (PartKind)Enum.Parse(typeof(PartKind), f[1]), Ctx = BuildSettings.FromText(f[2]),
                KeepSection = Uri.UnescapeDataString(f[3]) };
            if (f.Length > 4 && f[4].Length > 0)
                foreach (var ps in f[4].Split(';'))
                {
                    var a = ps.Split('~');
                    var p = new Part { Kind = l.Kind, EtabsName = Uri.UnescapeDataString(a[0]), Section = Uri.UnescapeDataString(a[1]),
                        Angle = D(a[2]), Reversed = a[3] == "1" };
                    foreach (var q in a[4].Split('/')) { var c = q.Split(':'); p.Pts.Add(new Pt3(D(c[0]), D(c[1]), D(c[2]))); }
                    if (a.Length > 5 && a[5].Length > 0)
                        foreach (var kv in a[5].Split('&')) { var t = kv.Split('='); p.Loads.Add(new KeyValuePair<string, double>(Uri.UnescapeDataString(t[0]), D(t[1]))); }
                    l.Parts.Add(p);
                }
            return l;
        }
    }

    /// <summary>Bảng liên kết của một bản vẽ.</summary>
    public class LinkStore
    {
        public Dictionary<string, Link> ByHandle = new Dictionary<string, Link>();
        /// <summary>Liên kết của đối tượng CAD đã bị xoá (đã xoá bên ETABS): giữ lại để khôi phục khi Undo / Redo.</summary>
        public Dictionary<string, Link> Deleted = new Dictionary<string, Link>();

        public IEnumerable<string> WatchedHandles => ByHandle.Keys.Concat(Deleted.Keys);

        public string ToText() => string.Join("\n", ByHandle.Values.Select(l => l.ToLine()).Concat(Deleted.Values.Select(l => "#" + l.ToLine())));
        public static LinkStore FromText(string t)
        {
            var s = new LinkStore();
            foreach (var raw in (t ?? "").Split(new[] { '\n' }, StringSplitOptions.RemoveEmptyEntries))
            {
                var line = raw.Trim();
                if (line.StartsWith("#")) { var d = Link.FromLine(line.Substring(1)); s.Deleted[d.Handle] = d; }
                else { var l = Link.FromLine(line); s.ByHandle[l.Handle] = l; }
            }
            return s;
        }
        public bool OwnsEtabsName(string kindFrameOrArea, string name) =>
            ByHandle.Values.Any(l => l.Parts.Any(p => p.EtabsName == name));
    }
}
