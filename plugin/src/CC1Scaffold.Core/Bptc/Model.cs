using System.Globalization;
using System.Text.RegularExpressions;
namespace CC1Scaffold.Core.Bptc;

/// <summary>O san tren mat bang ket cau (polyline kin, toa do the gioi, mm) va chieu day.</summary>
public record SlabPanel(string Id, IReadOnlyList<Pt> Outline, double Thickness);

/// <summary>Dam: tim dam tu A den B, be rong b, chieu cao h (tinh ca san).</summary>
public record BeamSeg(string Id, Pt A, Pt B, double Width, double Depth)
{
    public double Length => Math.Sqrt((B.X - A.X) * (B.X - A.X) + (B.Y - A.Y) * (B.Y - A.Y));
    public double AngleDeg => Math.Atan2(B.Y - A.Y, B.X - A.X) * 180 / Math.PI;
    /// <summary>Hinh chu nhat day dam tren mat bang.</summary>
    public List<Pt> Outline()
    {
        double L = Math.Max(Length, 1e-9), ux = (B.X - A.X) / L, uy = (B.Y - A.Y) / L, nx = -uy * Width / 2, ny = ux * Width / 2;
        return new List<Pt> { new(A.X + nx, A.Y + ny), new(B.X + nx, B.Y + ny), new(B.X - nx, B.Y - ny), new(A.X - nx, A.Y - ny) };
    }
}

/// <summary>Zone: vung co cung chieu cao tang (tu mat nen/san duoi den mat san tren, mm).</summary>
public record ZoneDef(string Name, IReadOnlyList<Pt> Outline, double FloorHeight);

/// <summary>Quy uoc ten layer mat bang ket cau CC1 (chieu day san nam trong ten layer, nhu ban mat bang chuan hoa).</summary>
public static class StructLayers
{
    public const string SlabPrefix = "!CC1 KC SAN D";   // + chieu day, vd "!CC1 KC SAN D200"
    public const string Beam = "!CC1 KC DAM";
    public const string Zone = "!CC1 ZONE";
    public const string Brace = "!CC1 GIANG CHEO";
    public const short SlabColor = 4, BeamColor = 1, ZoneColor = 6, BraceColor = 30;
    public static string SlabLayer(double t) => SlabPrefix + Math.Round(t).ToString(CultureInfo.InvariantCulture);

    /// <summary>Doc chieu day tu ten layer: "...SAN D200", "SAN_200", "S150"... Lay so cuoi cung trong ten.</summary>
    public static double? ThicknessFromLayer(string layer)
    {
        var m = Regex.Matches(layer, @"(\d{2,4})");
        if (m.Count == 0) return null;
        double t = double.Parse(m[^1].Value, CultureInfo.InvariantCulture);
        return t is >= 60 and <= 1500 ? t : null;
    }

    /// <summary>Doc "300x700" / "300X700" / "D300x700" -> (b,h).</summary>
    public static (double B, double H)? ParseBeamSize(string s)
    {
        var m = Regex.Match(s ?? "", @"(\d{2,4})\s*[xX\*]\s*(\d{2,4})");
        if (!m.Success) return null;
        return (double.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture), double.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture));
    }
}

public static class Poly
{
    public static Pt Centroid(IReadOnlyList<Pt> p)
    {
        double a = 0, cx = 0, cy = 0;
        for (int i = 0; i < p.Count; i++)
        {
            var q = p[i]; var r = p[(i + 1) % p.Count]; double c = q.X * r.Y - r.X * q.Y;
            a += c; cx += (q.X + r.X) * c; cy += (q.Y + r.Y) * c;
        }
        if (Math.Abs(a) < 1e-9) return new Pt(p.Average(t => t.X), p.Average(t => t.Y));
        return new Pt(cx / (3 * a), cy / (3 * a));
    }
    public static double Area(IReadOnlyList<Pt> p)
    {
        double a = 0; for (int i = 0; i < p.Count; i++) { var q = p[i]; var r = p[(i + 1) % p.Count]; a += q.X * r.Y - r.X * q.Y; }
        return Math.Abs(a) / 2;
    }
    /// <summary>Goc canh dai nhat, quy ve 0..90 (luoi vuong goc).</summary>
    public static double LongestEdgeAngle(IReadOnlyList<Pt> poly)
    {
        double best = -1, ang = 0;
        for (int i = 0; i < poly.Count; i++)
        {
            var a = poly[i]; var b = poly[(i + 1) % poly.Count];
            double l = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
            if (l > best + 1e-6) { best = l; ang = Math.Atan2(b.Y - a.Y, b.X - a.X) * 180 / Math.PI; }
        }
        ang %= 90; if (ang < 0) ang += 90; if (ang > 89.999) ang = 0;
        return Math.Round(ang, 4);
    }
    /// <summary>Zone chua diem; khong co thi null.</summary>
    public static ZoneDef? ZoneOf(Pt p, IEnumerable<ZoneDef> zones) => zones.FirstOrDefault(z => Geo.InsideOrOn(p, z.Outline));
}
