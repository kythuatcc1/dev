using System;
using System.Collections.Generic;
using System.Linq;

namespace CadToEtabs.Core
{
    /// <summary>
    /// Khử sai số số thập phân CAD ↔ ETABS: làm tròn toạ độ (vd. 1.2345000000000002 → 1.2345) và gộp các điểm
    /// cách nhau dưới dung sai về cùng một điểm (kể cả điểm đã có sẵn trong ETABS), để hai dầm có chung đầu mút thì
    /// ETABS nhận đúng một nút.
    /// </summary>
    public class Snapper
    {
        /// <summary>Dung sai gộp mặc định (m); Plugin đặt theo thông số "Gộp điểm".</summary>
        public static double DefaultTolM = 0.001;
        public const int Decimals = 6;     // 1e-6 m: loại nhiễu dấu phẩy động

        readonly double _tol;
        readonly Func<IEnumerable<Pt3>> _seed;
        readonly List<Pt3> _pts = new List<Pt3>();
        bool _seeded;
        public int Merged;                 // số điểm đã bị kéo về điểm có sẵn

        public Snapper(double tolM, Func<IEnumerable<Pt3>> seed = null) { _tol = tolM; _seed = seed; }

        public static double R(double v) => Math.Round(v, Decimals);
        public static Pt3 Round(Pt3 p) => new Pt3(R(p.X), R(p.Y), R(p.Z));

        public Pt3 Snap(Pt3 p)
        {
            p = Round(p);
            if (!_seeded)
            {
                _seeded = true;
                if (_seed != null) { try { foreach (var q in _seed()) _pts.Add(Round(q)); } catch { } }
            }
            if (_tol > 0)
                foreach (var q in _pts)
                    if (Math.Abs(q.X - p.X) <= _tol && Math.Abs(q.Y - p.Y) <= _tol && Math.Abs(q.Z - p.Z) <= _tol)
                    {
                        if (q.X != p.X || q.Y != p.Y || q.Z != p.Z) Merged++;
                        return q;
                    }
            _pts.Add(p);
            return p;
        }

        /// <summary>Snapper nạp sẵn các đầu mút của mọi thanh đã có trong ETABS.</summary>
        public static Snapper ForModel(IEtabsGateway g, double tolM) =>
            new Snapper(tolM, () => g.GetFrames().SelectMany(f => new[] { f.P1, f.P2 }));
    }

    /// <summary>Kiểm tra nối dầm trong ETABS: đầu mút lệch nhau rất nhỏ, hoặc đầu dầm chạm giữa nhịp dầm khác mà chưa chia.</summary>
    public static class JointChecker
    {
        public class Issue { public string Kind, A, B; public double Gap; public override string ToString() => $"{Kind}: {A} – {B} (lệch {Gap * 1000:0.###} mm)"; }

        /// <param name="tolM">Dung sai coi là "định nối nhưng bị lệch" (m).</param>
        public static List<Issue> Check(IList<FrameInfo> frames, double elevation, double tolM, double zTol = 1e-3)
        {
            var res = new List<Issue>();
            var hs = frames.Where(f => Math.Abs(f.P1.Z - elevation) < zTol && Math.Abs(f.P2.Z - elevation) < zTol).ToList();
            double D(Pt3 a, Pt3 b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
            // 1. đầu mút gần nhau nhưng không trùng
            var ends = hs.SelectMany(f => new[] { (f, p: f.P1), (f, p: f.P2) }).ToList();
            for (int i = 0; i < ends.Count; i++)
                for (int j = i + 1; j < ends.Count; j++)
                {
                    if (ends[i].f == ends[j].f) continue;
                    double d = D(ends[i].p, ends[j].p);
                    if (d > 1e-6 && d <= tolM) res.Add(new Issue { Kind = "Đầu mút lệch", A = ends[i].f.Name, B = ends[j].f.Name, Gap = d });
                }
            // 2. đầu dầm chạm giữa nhịp dầm khác (cần chia dầm tại giao điểm)
            foreach (var (f, p) in ends)
                foreach (var g in hs)
                {
                    if (g == f) continue;
                    double ax = g.P1.X, ay = g.P1.Y, bx = g.P2.X, by = g.P2.Y, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
                    if (L2 < 1e-12) continue;
                    double t = ((p.X - ax) * dx + (p.Y - ay) * dy) / L2;
                    if (t <= 0 || t >= 1) continue;
                    double px = ax + t * dx, py = ay + t * dy, d = Math.Sqrt((p.X - px) * (p.X - px) + (p.Y - py) * (p.Y - py));
                    double toEnd = Math.Min(D(p, g.P1), D(p, g.P2));
                    if (d <= tolM && toEnd > tolM) res.Add(new Issue { Kind = d > 1e-6 ? "Chạm giữa nhịp (lệch)" : "Chạm giữa nhịp (chưa chia)", A = f.Name, B = g.Name, Gap = d });
                }
            return res;
        }
    }
}
