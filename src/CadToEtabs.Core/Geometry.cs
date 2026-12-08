using System;
using System.Collections.Generic;

namespace CadToEtabs.Core
{
    public struct Pt2
    {
        public double X, Y;
        public Pt2(double x, double y) { X = x; Y = y; }
        public override string ToString() => $"({X:0.###}, {Y:0.###})";
    }

    public struct Pt3
    {
        public double X, Y, Z;
        public Pt3(double x, double y, double z) { X = x; Y = y; Z = z; }
        public override string ToString() => $"({X:0.###}, {Y:0.###}, {Z:0.###})";
    }

    /// <summary>Hình học phẳng dùng chung (đơn vị bất kỳ, miễn nhất quán).</summary>
    public static class Geo
    {
        public static double Dist(Pt2 a, Pt2 b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));

        /// <summary>Diện tích có dấu (CCW dương).</summary>
        public static double SignedArea(IList<Pt2> p)
        {
            double s = 0;
            for (int i = 0; i < p.Count; i++)
            {
                var a = p[i]; var b = p[(i + 1) % p.Count];
                s += a.X * b.Y - b.X * a.Y;
            }
            return s / 2;
        }

        /// <summary>Trọng tâm đa giác; suy biến thì lấy trung bình đỉnh.</summary>
        public static Pt2 Centroid(IList<Pt2> p)
        {
            double a = SignedArea(p);
            if (Math.Abs(a) < 1e-12)
            {
                double sx = 0, sy = 0;
                foreach (var q in p) { sx += q.X; sy += q.Y; }
                return new Pt2(sx / p.Count, sy / p.Count);
            }
            double cx = 0, cy = 0;
            for (int i = 0; i < p.Count; i++)
            {
                var u = p[i]; var v = p[(i + 1) % p.Count];
                double f = u.X * v.Y - v.X * u.Y;
                cx += (u.X + v.X) * f; cy += (u.Y + v.Y) * f;
            }
            return new Pt2(cx / (6 * a), cy / (6 * a));
        }

        /// <summary>Khoảng cách từ điểm p tới đoạn ab.</summary>
        public static double DistToSegment(Pt2 p, Pt2 a, Pt2 b)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y;
            double l2 = dx * dx + dy * dy;
            if (l2 < 1e-18) return Dist(p, a);
            double t = ((p.X - a.X) * dx + (p.Y - a.Y) * dy) / l2;
            t = Math.Max(0, Math.Min(1, t));
            return Dist(p, new Pt2(a.X + t * dx, a.Y + t * dy));
        }

        /// <summary>Hình chữ nhật? Trả về chiều dài cạnh 1, cạnh 2 và góc cạnh 1 (độ, 0..180).</summary>
        public static bool TryRectangle(IList<Pt2> p, double angTolDeg, out double len1, out double len2, out double angDeg)
        {
            len1 = len2 = angDeg = 0;
            var v = new List<Pt2>(p);
            if (v.Count == 5 && Dist(v[0], v[4]) < 1e-9) v.RemoveAt(4); // đỉnh lặp lại
            if (v.Count != 4) return false;
            for (int i = 0; i < 4; i++)
            {
                var a = v[i]; var b = v[(i + 1) % 4]; var c = v[(i + 2) % 4];
                double ux = b.X - a.X, uy = b.Y - a.Y, wx = c.X - b.X, wy = c.Y - b.Y;
                double lu = Math.Sqrt(ux * ux + uy * uy), lw = Math.Sqrt(wx * wx + wy * wy);
                if (lu < 1e-12 || lw < 1e-12) return false;
                double cos = (ux * wx + uy * wy) / (lu * lw);
                if (Math.Abs(cos) > Math.Sin(angTolDeg * Math.PI / 180)) return false;
            }
            len1 = Dist(v[0], v[1]); len2 = Dist(v[1], v[2]);
            angDeg = Math.Atan2(v[1].Y - v[0].Y, v[1].X - v[0].X) * 180 / Math.PI;
            angDeg = ((angDeg % 180) + 180) % 180;
            return true;
        }
    }
}
