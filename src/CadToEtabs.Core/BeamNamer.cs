using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace CadToEtabs.Core
{
    /// <summary>Một đoạn dầm (một thanh ETABS) để gán tên theo bản vẽ CAD. Toạ độ cùng đơn vị với text (đơn vị CAD).</summary>
    public class NamedBeam
    {
        public string Key = "";        // khoá nội bộ (Handle CAD + chỉ số part)
        public Pt2 A, B;
        public string Name = "";       // kết quả: tên dầm CAD
        public int Stt;                // kết quả: số thứ tự sắp xếp trong tầng (dầm liên tục liền nhau, dầm gần nhau liền số)
        public int Span;               // kết quả: thứ tự nhịp trong dầm (1, 2, ...)
        public bool Direct;            // true: có text đặt ngay cạnh; false: lấy theo nhịp liền kề cùng phương
    }

    /// <summary>Text tên dầm trên bản vẽ (TEXT / MTEXT).</summary>
    public class BeamLabelText
    {
        public string Text = "";
        public Pt2 Center;             // tâm hình bao của text
        public double AngleRad;        // góc xoay của text
        public string Id = "";         // Handle CAD (để báo text chưa gán được)
    }

    public class BeamNameResult
    {
        public List<BeamLabelText> Unmatched = new List<BeamLabelText>();
        public List<(BeamLabelText text, string reason)> Ambiguous = new List<(BeamLabelText, string)>();
        public int Direct, Propagated;
        public List<NamedBeam> Unnamed = new List<NamedBeam>();
    }

    /// <summary>
    /// Nhận dạng tên dầm: text đặt song song với dầm (sai góc ≤ angleTolDeg), cách trục dầm ≤ maxDist, hình chiếu tâm text
    /// rơi vào trong nhịp → gán cho nhịp đó. Các nhịp cùng phương nối tiếp (dầm liên tục) chưa có text riêng lấy tên nhịp
    /// gần nhất trên cùng dầm; STT đánh 1..n theo chiều tăng X (dầm đứng: tăng Y).
    /// </summary>
    public static class BeamNamer
    {
        static double Dist(Pt2 a, Pt2 b) => Geo.Dist(a, b);

        public static BeamNameResult Assign(IList<NamedBeam> beams, IList<BeamLabelText> texts, double maxDist,
            double angleTolDeg = 10, double nodeTol = 1, bool propagate = true)
        {
            var res = new BeamNameResult();
            foreach (var b in beams) { b.Name = ""; b.Stt = 0; b.Direct = false; }

            // 1. mỗi text → nhịp gần nhất song song với nó
            var claim = new Dictionary<NamedBeam, (BeamLabelText t, double d)>();
            foreach (var t in texts.Where(x => !string.IsNullOrWhiteSpace(x.Text)))
            {
                var cands = new List<(NamedBeam b, double d)>();
                foreach (var b in beams)
                {
                    double dx = b.B.X - b.A.X, dy = b.B.Y - b.A.Y, L = Math.Sqrt(dx * dx + dy * dy);
                    if (L < 1e-9) continue;
                    if (AngleDiffDeg(Math.Atan2(dy, dx), t.AngleRad) > angleTolDeg) continue;
                    double ux = dx / L, uy = dy / L;
                    double s = (t.Center.X - b.A.X) * ux + (t.Center.Y - b.A.Y) * uy;
                    if (s < -0.05 * L || s > 1.05 * L) continue;                 // tâm text phải nằm trong nhịp
                    double d = Math.Abs(-(t.Center.X - b.A.X) * uy + (t.Center.Y - b.A.Y) * ux);
                    if (d <= maxDist) cands.Add((b, d));
                }
                if (cands.Count == 0) { res.Unmatched.Add(t); continue; }
                var best = cands.OrderBy(c => c.d).First();
                var second = cands.Where(c => c.b != best.b).OrderBy(c => c.d).FirstOrDefault();
                if (second.b != null && Math.Abs(second.d - best.d) < 1e-6 * Math.Max(1, maxDist) && !Collinear(best.b, second.b, nodeTol))
                    res.Ambiguous.Add((t, "cách đều 2 dầm"));
                // 2 text cùng nhận 1 nhịp: giữ text gần hơn
                if (claim.TryGetValue(best.b, out var old) && old.d <= best.d) { res.Unmatched.Add(t); continue; }
                if (claim.TryGetValue(best.b, out old)) res.Unmatched.Add(old.t);
                claim[best.b] = (t, best.d);
            }
            foreach (var kv in claim) { kv.Key.Name = Clean(kv.Value.t.Text); kv.Key.Direct = true; res.Direct++; }

            res.Propagated = Number(beams, nodeTol, propagate);
            res.Unnamed = beams.Where(b => string.IsNullOrEmpty(b.Name)).ToList();
            return res;
        }

        /// <summary>
        /// Đánh Nhịp / STT cho các nhịp đã có tên (Name). propagate: nhịp chưa tên trong dầm liên tục lấy tên nhịp
        /// có text (Direct) gần nhất. Trả về số nhịp được lan tên.
        /// </summary>
        public static int Number(IList<NamedBeam> beams, double nodeTol = 1, bool propagate = false)
        {
            int propagated = 0;
            foreach (var b in beams) { b.Span = 0; b.Stt = 0; }
            // 2. chuỗi nhịp cùng phương nối nhau (dầm liên tục: ETABS chia đoạn tại nút cột / dầm phụ)
            var runs = new List<List<NamedBeam>>();
            foreach (var chain in Chains(beams, nodeTol))
            {
                if (propagate)
                {
                    var named = Enumerable.Range(0, chain.Count).Where(i => chain[i].Direct).ToList();
                    if (named.Count > 0)
                        for (int i = 0; i < chain.Count; i++)
                        {
                            if (chain[i].Direct) continue;
                            int j = named.OrderBy(n => Math.Abs(n - i)).ThenBy(n => n > i ? 1 : 0).First();
                            chain[i].Name = chain[j].Name; propagated++;
                        }
                }
                // mỗi đoạn liền nhau cùng tên trong chuỗi = một dầm; nhịp đánh 1..n
                List<NamedBeam> cur = null;
                foreach (var b in chain)
                {
                    if (string.IsNullOrEmpty(b.Name)) { cur = null; continue; }
                    if (cur == null || cur[0].Name != b.Name) { cur = new List<NamedBeam>(); runs.Add(cur); }
                    cur.Add(b); b.Span = cur.Count;
                }
            }
            // 3. STT toàn tầng: dầm ngang (theo X) trước, xếp theo trục Y rồi X; dầm dọc sau, theo trục X rồi Y
            int stt = 0;
            foreach (var run in runs.OrderBy(r => RunKey(r).group).ThenBy(r => RunKey(r).axis).ThenBy(r => RunKey(r).start))
                foreach (var b in run) b.Stt = ++stt;
            return propagated;
        }

        /// <summary>Vị trí đặt text: một text cho mỗi dầm liên tục (cùng tên, nối tiếp), giữa chiều dài, lệch lên trên / sang trái.</summary>
        public static List<(string name, Pt2 at, double angleRad, NamedBeam first)> RunLabels(IList<NamedBeam> beams, double gap, double nodeTol = 1)
        {
            var res = new List<(string, Pt2, double, NamedBeam)>();
            foreach (var chain in Chains(beams, nodeTol))
            {
                List<NamedBeam> cur = null;
                var runs = new List<List<NamedBeam>>();
                foreach (var b in chain)
                {
                    if (string.IsNullOrEmpty(b.Name)) { cur = null; continue; }
                    if (cur == null || cur[0].Name != b.Name) { cur = new List<NamedBeam>(); runs.Add(cur); }
                    cur.Add(b);
                }
                foreach (var run in runs)
                {
                    var (a0, _) = Oriented(run[0].A, run[0].B);
                    var (_, b1) = Oriented(run[run.Count - 1].A, run[run.Count - 1].B);
                    res.Add((run[0].Name, Offset(a0, b1, 0.5, gap, out var ang), ang, run[0]));
                }
            }
            return res;
        }

        /// <summary>Điểm tại tỉ lệ t trên đoạn a→b (đã định hướng), lệch gap về phía trái (dầm ngang: lên trên; dầm đứng: sang trái).</summary>
        public static Pt2 Offset(Pt2 a, Pt2 b, double t, double gap, out double angleRad)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y, L = Math.Sqrt(dx * dx + dy * dy);
            angleRad = Math.Atan2(dy, dx);
            if (L < 1e-12) return a;
            return new Pt2(a.X + dx * t - dy / L * gap, a.Y + dy * t + dx / L * gap);
        }

        static (int group, double axis, double start) RunKey(List<NamedBeam> run)
        {
            var (a, b) = Oriented(run[0].A, run[0].B);
            double dx = b.X - a.X, dy = b.Y - a.Y;
            bool horiz = Math.Abs(dx) >= Math.Abs(dy);
            return horiz ? (0, Math.Round(a.Y, 3), a.X) : (1, Math.Round(a.X, 3), a.Y);
        }

        /// <summary>Bỏ ký tự điều khiển / xuống dòng của MTEXT; giữ nguyên tên như trên bản vẽ.</summary>
        public static string Clean(string s) =>
            string.Join(" ", (s ?? "").Replace("\\P", " ").Split(new[] { '\r', '\n', '\t' }, StringSplitOptions.RemoveEmptyEntries)).Trim();

        static double AngleDiffDeg(double a, double b)
        {
            double d = Math.Abs(a - b) % Math.PI; if (d > Math.PI / 2) d = Math.PI - d;   // text xoay 180° vẫn coi là song song
            return d * 180 / Math.PI;
        }

        static bool Collinear(NamedBeam p, NamedBeam q, double tol)
        {
            double dx = p.B.X - p.A.X, dy = p.B.Y - p.A.Y, L = Math.Sqrt(dx * dx + dy * dy); if (L < 1e-9) return false;
            double D(Pt2 x) => Math.Abs(-(x.X - p.A.X) * dy / L + (x.Y - p.A.Y) * dx / L);
            return D(q.A) <= tol && D(q.B) <= tol;
        }

        /// <summary>Hướng chuẩn của nhịp: tăng X; nếu gần như đứng thì tăng Y.</summary>
        public static (Pt2 a, Pt2 b) Oriented(Pt2 a, Pt2 b)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y, L = Math.Sqrt(dx * dx + dy * dy);
            bool flip = L > 0 && (Math.Abs(dx / L) > 1e-6 ? dx < 0 : dy < 0);
            return flip ? (b, a) : (a, b);
        }

        /// <summary>Gom các nhịp thành chuỗi: hai nhịp cùng phương, chung đầu mút, và tại nút đó không rẽ nhánh cùng phương.</summary>
        public static List<List<NamedBeam>> Chains(IList<NamedBeam> beams, double nodeTol)
        {
            var o = beams.ToDictionary(b => b, b => Oriented(b.A, b.B));
            var used = new HashSet<NamedBeam>();
            var res = new List<List<NamedBeam>>();
            NamedBeam Next(NamedBeam b, bool forward)
            {
                var p = forward ? o[b].b : o[b].a;
                var hits = beams.Where(x => x != b && Collinear(b, x, nodeTol) && Dist(forward ? o[x].a : o[x].b, p) <= nodeTol).ToList();
                return hits.Count == 1 ? hits[0] : null;
            }
            foreach (var start in beams.OrderBy(b => o[b].a.X).ThenBy(b => o[b].a.Y))
            {
                if (used.Contains(start)) continue;
                var head = start;                                   // lùi về đầu chuỗi
                for (int guard = 0; guard < beams.Count; guard++) { var p = Next(head, false); if (p == null || used.Contains(p) || p == start) break; head = p; }
                var chain = new List<NamedBeam>();
                for (var cur = head; cur != null && !used.Contains(cur); cur = Next(cur, true)) { chain.Add(cur); used.Add(cur); }
                res.Add(chain);
            }
            return res;
        }

        /// <summary>Tên group ETABS ứng với tên dầm CAD.</summary>
        public const string GroupPrefix = "CAD-";
        public static string GroupName(string cadName) => GroupPrefix + cadName.Trim();

        // ---------- bảng CSV (Excel) ----------
        public static readonly string[] CsvHeader = { "Story", "Label", "UniqueName", "TenDamCAD", "STT", "Nhip", "Section", "L_m" };

        public static string CsvLine(IEnumerable<string> cells) =>
            string.Join(",", cells.Select(c => (c ?? "").IndexOfAny(new[] { ',', '"', '\n' }) >= 0 ? "\"" + c.Replace("\"", "\"\"") + "\"" : c ?? ""));

        public static List<string> ParseCsvLine(string line)
        {
            var res = new List<string>(); var cur = new System.Text.StringBuilder(); bool q = false;
            for (int i = 0; i < line.Length; i++)
            {
                char ch = line[i];
                if (q) { if (ch == '"') { if (i + 1 < line.Length && line[i + 1] == '"') { cur.Append('"'); i++; } else q = false; } else cur.Append(ch); }
                else if (ch == '"') q = true;
                else if (ch == ',' || ch == ';' || ch == '\t') { res.Add(cur.ToString()); cur.Clear(); }
                else cur.Append(ch);
            }
            res.Add(cur.ToString());
            return res;
        }

        public static string F(double v) => v.ToString("0.###", CultureInfo.InvariantCulture);
    }
}
