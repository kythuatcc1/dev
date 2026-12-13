namespace CC1Scaffold.Core;

public readonly record struct Pt(double X, double Y)
{
    public Pt Rotate(double deg)
    {
        var a = deg * Math.PI / 180.0; var c = Math.Cos(a); var s = Math.Sin(a);
        return new Pt(X * c - Y * s, X * s + Y * c);
    }
    public static Pt operator +(Pt a, Pt b) => new(a.X + b.X, a.Y + b.Y);
    public static Pt operator -(Pt a, Pt b) => new(a.X - b.X, a.Y - b.Y);
}

/// <summary>Da giac phang (da duoc "duoi" cung thanh doan thang). Don vi mm.</summary>
public static class Geo
{
    public const double Eps = 1.0; // mm

    /// <summary>Diem nam trong hoac tren bien da giac.</summary>
    public static bool InsideOrOn(Pt p, IReadOnlyList<Pt> poly)
    {
        if (OnBoundary(p, poly)) return true;
        bool inside = false;
        for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++)
        {
            var a = poly[i]; var b = poly[j];
            if ((a.Y > p.Y) != (b.Y > p.Y) &&
                p.X < (b.X - a.X) * (p.Y - a.Y) / (b.Y - a.Y) + a.X)
                inside = !inside;
        }
        return inside;
    }

    public static bool OnBoundary(Pt p, IReadOnlyList<Pt> poly)
    {
        for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++)
            if (DistToSegment(p, poly[j], poly[i]) <= Eps) return true;
        return false;
    }

    /// <summary>Khoang cach tu diem toi bien da giac (0 neu nam tren bien).</summary>
    public static double DistToPolygon(Pt p, IReadOnlyList<Pt> poly)
    {
        double d = double.MaxValue;
        for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++) d = Math.Min(d, DistToSegment(p, poly[j], poly[i]));
        return d;
    }

    public static double DistToSegment(Pt p, Pt a, Pt b)
    {
        double dx = b.X - a.X, dy = b.Y - a.Y;
        double len2 = dx * dx + dy * dy;
        double t = len2 < 1e-12 ? 0 : Math.Clamp(((p.X - a.X) * dx + (p.Y - a.Y) * dy) / len2, 0, 1);
        double qx = a.X + t * dx, qy = a.Y + t * dy;
        return Math.Sqrt((p.X - qx) * (p.X - qx) + (p.Y - qy) * (p.Y - qy));
    }

    /// <summary>
    /// Doan a-b cat doan c-d that su. Bo qua truong hop cham nhau trong khoang Eps tinh tu hai dau mut cua a-b
    /// (nut tren bien thuong chi "cham" bien, sai so so thuc khong duoc coi la cat).
    /// </summary>
    public static bool ProperCross(Pt a, Pt b, Pt c, Pt d)
    {
        static double Cr(Pt o, Pt p, Pt q) => (p.X - o.X) * (q.Y - o.Y) - (p.Y - o.Y) * (q.X - o.X);
        double d1 = Cr(a, b, c), d2 = Cr(a, b, d), d3 = Cr(c, d, a), d4 = Cr(c, d, b);
        if (!(d1 * d2 < 0 && d3 * d4 < 0)) return false;
        double len = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
        if (len < 1e-9) return false;
        double t = d3 / (d3 - d4);                 // vi tri giao diem doc a-b (0..1)
        return t * len > Eps && (1 - t) * len > Eps;
    }

    /// <summary>Doan a-b nam tron trong da giac (khong cat bien that su).</summary>
    public static bool SegmentInside(Pt a, Pt b, IReadOnlyList<Pt> poly)
    {
        if (!InsideOrOn(a, poly) || !InsideOrOn(b, poly)) return false;
        for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++)
            if (ProperCross(a, b, poly[j], poly[i])) return false;
        return InsideOrOn(new Pt((a.X + b.X) / 2, (a.Y + b.Y) / 2), poly);
    }

    /// <summary>Doan a-b co di xuyen qua mien ngoai tru (cot/vach) khong.</summary>
    public static bool SegmentHitsRegion(Pt a, Pt b, IReadOnlyList<Pt> region)
    {
        if (InsideOrOn(a, region) || InsideOrOn(b, region)) return true;
        if (InsideOrOn(new Pt((a.X + b.X) / 2, (a.Y + b.Y) / 2), region)) return true;
        for (int i = 0, j = region.Count - 1; i < region.Count; j = i++)
            if (ProperCross(a, b, region[j], region[i])) return true;
        return false;
    }
}
