namespace CC1Scaffold.Core;

public record BomLine(string Group, string Code, string Name, string Unit, double Qty, string Note = "");

/// <summary>
/// Thong ke vat tu that (so cau kien de dat hang/van chuyen), khong phai so block tren ban ve:
/// mat bang (luoi nut + giang) x so tang giang + cau hinh chieu cao (cot, jack) + giang cheo + xa go, van.
/// </summary>
public static class BomCalculator
{
    public record Options
    {
        public ScaffoldSystem System { get; init; } = ScaffoldSystem.Ringlock;
        public SectionOptions Section { get; init; } = new();
        public int BraceEveryBay { get; init; } = 3;
        public int BraceEveryLine { get; init; } = 3;
        public double Overhang { get; init; } = 300;
        public bool PrimaryAlongX { get; init; } = true;   // xa go chinh chay theo truc X cua luoi
        public SortedDictionary<int, int>? BracesOverride { get; init; }   // so nhip co giang cheo moi tang (theo khoi)
    }

    public record Result(List<BomLine> Lines, VerticalConfig? Config, List<string> Warnings, int BraceTiers, double FormArea);

    public static Result Compute(GridModel g, Options o)
    {
        var lines = new List<BomLine>(); var warn = new List<string>();
        bool wedge = o.System == ScaffoldSystem.Wedge;
        var so = o.Section with { Wedge = wedge };
        double plateTop = so.SoffitHeight - so.PrimaryH - so.SecondaryH;
        var cfg = VerticalSolver.Solve(plateTop, so, out var err, wedge ? 551 : VerticalSolver.HeadHeight);
        int n = g.NodeCount;
        if (n == 0) { warn.Add("Khong co cay chong nao."); return new Result(lines, null, warn, 0, 0); }
        if (err != null) { warn.Add(err); return new Result(lines, null, warn, 0, 0); }
        int levels = cfg.LedgerNodes.Count;
        int tiers = 0; for (int k = 0; k + 1 < cfg.LedgerNodes.Count; k++) if (cfg.LedgerNodes[k + 1] - cfg.LedgerNodes[k] == 3) tiers++;

        // ---- cot, jack ----
        const string G1 = "1. Giao chong";
        if (wedge)
        {
            lines.Add(new(G1, "NEM_E_BASEJACK", "Chan kich (kich chan) giao nem", "cai", n));
            foreach (var grp in cfg.Posts.GroupBy(p => p).OrderByDescending(x => x.Key))
                lines.Add(new(G1, $"NEM_COT_{grp.Key}", $"Cot giao nem {grp.Key / 1000.0:0.0#} m", "cay", n * grp.Count(), "chua co block mat dung"));
            lines.Add(new(G1, "NEM_E_UHEAD_500", "Kich dau U giao nem", "cai", n));
        }
        else
        {
            lines.Add(new(G1, "RL_E_BASEJACK_A", "Kich chan Ringlock", "cai", n));
            foreach (var grp in cfg.Posts.GroupBy(p => p).OrderByDescending(x => x.Key))
                lines.Add(new(G1, $"RL_E_POST_{grp.Key:D4}", $"Cot dung Ringlock {grp.Key / 1000.0:0.0#} m", "cay", n * grp.Count()));
            lines.Add(new(G1, "RL_E_HEADJACK_A", "Kich dau U Ringlock", "cai", n));
        }
        // ---- giang ngang: so giang mat bang x so tang giang ----
        foreach (var kv in g.LedgerCounts().Reverse())
        {
            string code = wedge ? $"NEM_LEDGER_{kv.Key}" : (kv.Key == 1200 ? "RL_E_LEDGER_1200" : $"RL_E_LEDGER_{kv.Key:D4}");
            lines.Add(new(G1, code, $"Giang ngang {(wedge ? "giao nem" : "Ringlock")} {kv.Key / 1000.0:0.0#} m", "thanh", kv.Value * levels, $"{kv.Value} x {levels} tang"));
        }
        // ---- giang cheo ----
        var braces = o.BracesOverride ?? CountBraces(g, o.BraceEveryBay, o.BraceEveryLine);
        if (tiers == 0 && braces.Count > 0) warn.Add("Khong co tang giang nao cach nhau 1500 mm nen khong dat giang cheo (block cheo trong thu vien cao 1500).");
        if (wedge)
        {
            double m = 0; int pcs = 0;
            foreach (var kv in braces) { pcs += kv.Value * tiers; m += kv.Value * tiers * (Math.Sqrt(kv.Key * kv.Key + 1500.0 * 1500.0) + 300) / 1000; }
            if (pcs > 0)
            {
                lines.Add(new(G1, "ONG_D49", "Ong thep D49 giang cheo (cat theo nhip, +150 moi dau)", "m", Math.Round(m, 1), $"{pcs} thanh"));
                lines.Add(new(G1, "KHOA_XOAY", "Khoa xoay giang cheo", "cai", pcs * 2, "2 khoa / thanh (gia dinh)"));
            }
        }
        else
            foreach (var kv in braces.Reverse())
            {
                string code = kv.Key switch { 600 => "RL_E_BRACE_600", 900 => "RL_E_BRACE_900", 1200 => "RL_E_BRACE_1200", _ => $"RL_E_BRACE_{kv.Key}" };
                string note = kv.Key == 1200 ? "thu vien chi co bo RL_E_BRACE_SET" : "";
                if (tiers > 0) lines.Add(new(G1, code, $"Giang cheo Ringlock {kv.Key / 1000.0:0.0#} x 1.5 m", "thanh", kv.Value * tiers, note));
            }

        // ---- coppha ----
        const string G2 = "2. Coppha san";
        double area = g.FormworkArea(o.Overhang);
        double prim = PrimaryLength(g, o.PrimaryAlongX, o.Overhang) / 1000;
        lines.Add(new(G2, "XG_CHINH", $"Xa go chinh {so.PrimaryW:0}x{so.PrimaryH:0}", "m", Math.Round(prim, 1), o.PrimaryAlongX ? "doc truc X luoi" : "doc truc Y luoi"));
        lines.Add(new(G2, "XG_PHU", $"Xa go phu {so.SecondaryW:0}x{so.SecondaryH:0} a{so.SecondarySpacing:0}", "m", Math.Round(area / (so.SecondarySpacing / 1000), 1)));
        lines.Add(new(G2, "VAN", $"Van khuon day {so.PlyThickness:0}", "m2", Math.Round(area, 2)));
        return new Result(lines, cfg, warn, tiers, area);
    }

    /// <summary>So nhip co giang cheo (moi tang) theo chieu dai nhip: hang bien + cu N hang ben trong, cu N nhip dat 1.</summary>
    public static SortedDictionary<int, int> CountBraces(GridModel g, int everyBay, int everyLine)
    {
        var d = new SortedDictionary<int, int>();
        if (everyBay <= 0) return d;
        void Line(IEnumerable<(bool Has, double L)> bays)
        {
            int k = 0;
            foreach (var (has, L) in bays) { if (!has) { k = 0; continue; } if (k % everyBay == 0) { int key = (int)Math.Round(L); d[key] = d.GetValueOrDefault(key) + 1; } k++; }
        }
        IEnumerable<int> Pick(IEnumerable<int> idx)
        {
            var l = idx.ToList(); if (l.Count == 0) yield break;
            for (int t = 0; t < l.Count; t++) if (t == 0 || t == l.Count - 1 || (everyLine > 0 && t % everyLine == 0)) yield return l[t];
        }
        foreach (int j in Pick(Enumerable.Range(0, g.Ny).Where(j => Enumerable.Range(0, Math.Max(g.Nx - 1, 0)).Any(i => g.LedX[i, j]))))
            Line(Enumerable.Range(0, g.Nx - 1).Select(i => (g.LedX[i, j], g.BayX(i))));
        foreach (int i in Pick(Enumerable.Range(0, g.Nx).Where(i => Enumerable.Range(0, Math.Max(g.Ny - 1, 0)).Any(j => g.LedY[i, j]))))
            Line(Enumerable.Range(0, g.Ny - 1).Select(j => (g.LedY[i, j], g.BayY(j))));
        return d;
    }

    /// <summary>Tong chieu dai xa go chinh (mm): moi hang cay chong mot tuyen, dai tu cay dau den cay cuoi + nhon 2 dau.</summary>
    public static double PrimaryLength(GridModel g, bool alongX, double overhang)
    {
        double sum = 0;
        int nl = alongX ? g.Ny : g.Nx, na = alongX ? g.Nx : g.Ny;
        for (int a = 0; a < nl; a++)
        {
            int start = -1, prev = -1;
            void Close() { if (start >= 0) sum += (alongX ? g.Xs[prev] - g.Xs[start] : g.Ys[prev] - g.Ys[start]) + 2 * overhang; start = -1; }
            for (int b = 0; b < na; b++)
            {
                bool on = alongX ? g.Node[b, a] : g.Node[a, b];
                bool linked = prev >= 0 && prev == b - 1 && start >= 0;
                if (!on) { Close(); prev = -1; continue; }
                if (!linked) { Close(); start = b; }
                prev = b;
            }
            Close();
        }
        return sum;
    }
}
