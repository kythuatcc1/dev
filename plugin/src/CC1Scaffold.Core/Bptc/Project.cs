using System.Globalization;
namespace CC1Scaffold.Core.Bptc;

public record LayoutCheck(ShoreLayout Layout, double NMax, double NAllow, double Util, double L0, double Lambda, string Posts, List<string> Lines, List<string> Warnings)
{
    public bool Ok => NAllow > 0 && Util <= 1.0 && Warnings.Count == 0;
}

public record ZoneBom(string Zone, List<BomLine> Lines, List<string> Warnings);

/// <summary>Kiem tra, thong ke, mat cat cho tap hop cac o san/dam da rai.</summary>
public static class ProjectCalc
{
    static readonly CultureInfo Ci = CultureInfo.InvariantCulture;
    static string F(double v, string f = "0.0") => v.ToString(f, Ci);

    public static SectionOptions SectionFor(ShoreLayout l, SectionOptions baseO) =>
        baseO with { SoffitHeight = l.Soffit, SlabThickness = l.ConcreteT, Wedge = l.System == ScaffoldSystem.Wedge };

    // ===================== kiem tra =====================
    public static LayoutCheck Check(ShoreLayout l, SectionOptions baseO, CheckSpec spec)
    {
        var so = SectionFor(l, baseO);
        if (l.Kind == LayoutKind.San)
        {
            var r = ShoreCheck.Run(l.Grid, l.System, so, spec, l.ConcreteT);
            var w = r.Worst;
            var cap = ShoreCheck.CapacityAt(l.System, so, spec);
            var warns = r.Warnings.ToList();
            if (w != null && w.Util > 1) warns.Add($"N = {F(w.N)} kN > [N] = {F(r.NAllow)} kN: giam buoc cay chong.");
            return new LayoutCheck(l, w?.N ?? 0, r.NAllow, w?.Util ?? 0, r.L0, r.Lambda, string.Join("+", cap.Config.Posts), r.Lines, warns);
        }
        return CheckBeam(l, so, spec);
    }

    /// <summary>Cay chong duoi dam: tai phan bo theo chieu dai dam chia cho cac cay chong theo dien chiu tai doc dam.</summary>
    public static LayoutCheck CheckBeam(ShoreLayout l, SectionOptions so, CheckSpec spec)
    {
        var L = spec.Loads; var g = l.Grid; var lines = new List<string>(); var warns = new List<string>();
        var cap = ShoreCheck.CapacityAt(l.System, so, spec);
        if (cap.Error != null) return new LayoutCheck(l, 0, 0, 0, 0, 0, "", lines, new List<string> { cap.Error });
        double b = l.BeamWidth / 1000, h = l.ConcreteT / 1000;
        double q = L.ConcreteFactor * L.ConcreteGamma * b * h + L.FormworkFactor * L.Formwork * (b + 2 * h) + L.LiveFactor * (L.LivePeople + L.LivePour) * b;  // kN/m
        double self = L.ScaffoldFactor * L.ScaffoldSelf * cap.PlateTop / 1000;
        int rows = Math.Max(1, Enumerable.Range(0, g.Ny).Count(j => Enumerable.Range(0, g.Nx).Any(i => g.Node[i, j])));
        double worst = 0;
        for (int i = 0; i < g.Nx; i++)
        {
            double left = i > 0 ? (g.Xs[i] - g.Xs[i - 1]) / 2 : 200, right = i + 1 < g.Nx ? (g.Xs[i + 1] - g.Xs[i]) / 2 : 200;
            worst = Math.Max(worst, q * (left + right) / 1000 / rows + self);
        }
        lines.Add($"Dam {l.BeamWidth:0}x{l.ConcreteT:0}: q = {F(L.ConcreteFactor, "0.0#")}x{F(L.ConcreteGamma, "0")}x{F(b, "0.00")}x{F(h, "0.00")} + {F(L.FormworkFactor, "0.0#")}x{F(L.Formwork, "0.0#")}x({F(b, "0.00")}+2x{F(h, "0.00")}) + {F(L.LiveFactor, "0.0#")}x({F(L.LivePeople, "0.0#")}+{F(L.LivePour, "0.0#")})x{F(b, "0.00")} = {F(q, "0.00")} kN/m.");
        lines.Add($"Day van dam +{l.Soffit:0}; cot {string.Join('+', cap.Config.Posts)}; l0 = {F(cap.L0, "0")} mm; lambda = {F(cap.Lambda)}; phi = {F(cap.Phi, "0.000")}; [N] = {F(cap.NAllow)} kN.");
        lines.Add($"Cay chong bat loi nhat: N = {F(worst)} kN ({rows} hang) -> {F(worst / cap.NAllow * 100, "0")}% {(worst <= cap.NAllow ? "DAT" : "KHONG DAT")}.");
        if (worst > cap.NAllow) warns.Add($"Dam {l.BeamWidth:0}x{l.ConcreteT:0}: N = {F(worst)} kN > [N] = {F(cap.NAllow)} kN: giam buoc doc dam.");
        if (cap.Lambda > spec.LambdaMax) warns.Add($"Do manh {F(cap.Lambda, "0")} > {F(spec.LambdaMax, "0")}.");
        if (cap.A > spec.MaxTopExtension) warns.Add($"Doan dau jack a = {F(cap.A, "0")} > {F(spec.MaxTopExtension, "0")} mm.");
        return new LayoutCheck(l, worst, cap.NAllow, worst / cap.NAllow, cap.L0, cap.Lambda, string.Join("+", cap.Config.Posts), lines, warns);
    }

    /// <summary>Cay chong san va cay chong dam qua gan nhau (thuong do mep o san trung mep dam).</summary>
    public static List<string> Clashes(IReadOnlyList<ShoreLayout> ls, double min = 200)
    {
        var res = new List<string>();
        var pts = ls.SelectMany((l, k) => l.Grid.Nodes().Select(n => (K: k, P: l.Grid.World(n.I, n.J)))).ToList();
        int cnt = 0; Pt? first = null;
        for (int a = 0; a < pts.Count; a++)
            for (int b = a + 1; b < pts.Count; b++)
            {
                if (pts[a].K == pts[b].K) continue;
                double dx = pts[a].P.X - pts[b].P.X, dy = pts[a].P.Y - pts[b].P.Y;
                if (dx * dx + dy * dy < min * min) { cnt++; first ??= pts[a].P; }
            }
        if (cnt > 0) res.Add($"{cnt} cap cay chong cua 2 o/dam khac nhau gan nhau duoi {min:0} mm (vd tai {first!.Value.X:0},{first.Value.Y:0}) (thuong o goc cot, noi 2 dam gap nhau): dung CC1SUAO bo bot 1 cay, hoac tang khoang cach mep o san.");
        return res;
    }

    // ===================== thong ke =====================
    public static List<BomLine> LayoutBom(ShoreLayout l, SectionOptions baseO, Cc1Config cfg, List<string> warn)
    {
        var so = SectionFor(l, baseO);
        var braces = new SortedDictionary<int, int>();
        foreach (var bm in ShoreLayouts.BraceBays(l.Grid, l.BlockX, l.BlockY, l.WalkBays)) braces[bm.L] = braces.GetValueOrDefault(bm.L) + 1;
        var r = BomCalculator.Compute(l.Grid, new BomCalculator.Options
        {
            System = l.System, Section = so, Overhang = cfg.FormOverhang, PrimaryAlongX = l.PrimaryAlongX, BracesOverride = braces,
        });
        warn.AddRange(r.Warnings.Select(w => $"{l.Title}: {w}"));
        var lines = r.Lines.ToList();
        if (l.Kind == LayoutKind.Dam)
        {   // coppha dam: van day + 2 thanh, xa go phu doc dam
            double len = l.Grid.Xs.Length > 0 ? l.Grid.Xs[^1] - l.Grid.Xs[0] + 2 * cfg.FormOverhang : 0;
            int nSec = (int)Math.Ceiling(l.BeamWidth / Math.Max(100, so.SecondarySpacing)) + 1;
            for (int k = 0; k < lines.Count; k++)
            {
                var x = lines[k];
                if (x.Code == "VAN") lines[k] = x with { Name = $"Van khuon day {so.PlyThickness:0} (day + 2 thanh dam)", Qty = Math.Round((l.BeamWidth + 2 * l.ConcreteT) * len / 1e6, 2) };
                if (x.Code == "XG_PHU") lines[k] = x with { Name = $"Xa go phu {so.SecondaryW:0}x{so.SecondaryH:0} doc dam", Qty = Math.Round(nSec * len / 1000, 1), Note = $"{nSec} thanh" };
            }
        }
        return lines;
    }

    /// <summary>Gom vat tu theo zone (va tong). Cong cac dong cung ma.</summary>
    public static List<ZoneBom> BomByZone(IReadOnlyList<ShoreLayout> ls, SectionOptions baseO, Cc1Config cfg)
    {
        var res = new List<ZoneBom>(); var all = new List<BomLine>(); var allW = new List<string>();
        foreach (var grp in ls.GroupBy(l => string.IsNullOrWhiteSpace(l.Zone) ? "Chung" : l.Zone).OrderBy(g => g.Key, StringComparer.Ordinal))
        {
            var w = new List<string>(); var lines = new List<BomLine>();
            foreach (var l in grp) lines.AddRange(LayoutBom(l, baseO, cfg, w));
            var merged = Merge(lines); res.Add(new ZoneBom(grp.Key, merged, w)); all.AddRange(merged); allW.AddRange(w);
        }
        if (res.Count > 1) res.Add(new ZoneBom("TONG", Merge(all), allW));
        return res;
    }

    public static List<BomLine> Merge(IEnumerable<BomLine> lines) =>
        lines.GroupBy(x => (x.Group, x.Code, x.Name, x.Unit))
             .Select(g => new BomLine(g.Key.Group, g.Key.Code, g.Key.Name, g.Key.Unit, Math.Round(g.Sum(x => x.Qty), 2), g.Count() == 1 ? g.First().Note : ""))
             .OrderBy(x => x.Group, StringComparer.Ordinal).ThenBy(x => Order(x.Code)).ThenBy(x => x.Code, StringComparer.Ordinal).ToList();

    static int Order(string code) => code.Contains("BASEJACK") ? 0 : code.Contains("POST") || code.Contains("COT") ? 1 : code.Contains("HEAD") || code.Contains("UHEAD") ? 2
        : code.Contains("LEDGER") ? 3 : code.Contains("BRACE") || code.Contains("ONG_D49") || code.Contains("KHOA") ? 4 : 5;

    /// <summary>Bang thong ke: ma, ten, don vi, so luong cho mot zone.</summary>
    public static List<string[]> Rows(ZoneBom z) => z.Lines.Select(x => new[] { x.Code, x.Name, x.Unit, x.Qty.ToString("0.##", Ci), x.Note }).ToList();

    public static string Csv(IReadOnlyList<ZoneBom> zs)
    {
        var sb = new System.Text.StringBuilder();
        string Q(string s) => "\"" + (s ?? "").Replace("\"", "\"\"") + "\"";
        sb.AppendLine(string.Join(",", new[] { "Zone", "Nhom", "Ma", "Ten vat tu", "Don vi", "So luong", "Ghi chu" }.Select(Q)));
        foreach (var z in zs) foreach (var x in z.Lines)
            sb.AppendLine(string.Join(",", Q(z.Zone), Q(x.Group), Q(x.Code), Q(x.Name), Q(x.Unit), x.Qty.ToString("0.##", Ci), Q(x.Note)));
        return sb.ToString();
    }

    /// <summary>File Excel: moi zone mot sheet + sheet tong.</summary>
    public static byte[] Xlsx(IReadOnlyList<ZoneBom> zs, IReadOnlyList<LayoutCheck>? checks = null)
    {
        var sheets = new List<(string, List<object[]>)>();
        foreach (var z in zs)
        {
            var rows = new List<object[]> { new object[] { "BANG THONG KE VAT TU BIEN PHAP - " + z.Zone }, new object[] { "STT", "Nhom", "Ma", "Ten vat tu", "Don vi", "So luong", "Ghi chu" } };
            int k = 1; foreach (var x in z.Lines) rows.Add(new object[] { k++, x.Group, x.Code, x.Name, x.Unit, x.Qty, x.Note });
            foreach (var w in z.Warnings) rows.Add(new object[] { "", "Luu y", w });
            sheets.Add((z.Zone, rows));
        }
        if (checks != null && checks.Count > 0)
        {
            var rows = new List<object[]> { new object[] { "KIEM TRA CAY CHONG" }, new object[] { "STT", "Zone", "Cau kien", "He", "Day van", "Cot", "N max (kN)", "[N] (kN)", "N/[N]", "Ket qua" } };
            int k = 1; foreach (var c in checks) rows.Add(new object[] { k++, c.Layout.Zone, c.Layout.Title, c.Layout.SystemName, Math.Round(c.Layout.Soffit), c.Posts, Math.Round(c.NMax, 1), Math.Round(c.NAllow, 1), Math.Round(c.Util, 3), c.Ok ? "DAT" : "KHONG DAT" });
            sheets.Add(("Kiem tra", rows));
        }
        return XlsxWriter.Write(sheets);
    }

    // ===================== mat cat qua 2 diem =====================
    public record CutResult(SectionResult Section, List<string[]> Legend, List<string> Groups);

    /// <summary>
    /// Mat cat theo duong AB: lay cay chong cua tung o/dam nam gan duong cat (sai so tol), moi o/dam giai cau hinh
    /// chieu cao rieng (day van khac nhau), ghep lai theo vi tri tren duong cat. Bang chu thich vat tu kem theo.
    /// </summary>
    public static CutResult Cut(IReadOnlyList<ShoreLayout> ls, Pt A, Pt B, SectionOptions baseO, double tol = 250)
    {
        double len = Math.Sqrt((B.X - A.X) * (B.X - A.X) + (B.Y - A.Y) * (B.Y - A.Y));
        var all = new SectionResult { Config = new VerticalConfig(new(), 0, 0, new(), 0, 0) };
        var legend = new List<string[]>(); var groups = new List<string>(); var legendGroups = new List<string[]>();
        if (len < 1) { all.Warnings.Add("Hai diem cat trung nhau."); return new CutResult(all, legend, groups); }
        double ux = (B.X - A.X) / len, uy = (B.Y - A.Y) / len;
        var segs = new List<(double T0, double T1, ShoreLayout L, List<double> Ts)>();
        foreach (var l in ls)
        {
            var ts = new List<double>();
            foreach (var (i, j) in l.Grid.Nodes())
            {
                var p = l.Grid.World(i, j); double dx = p.X - A.X, dy = p.Y - A.Y;
                double t = dx * ux + dy * uy, d = Math.Abs(-dx * uy + dy * ux);
                if (d <= tol && t >= -1 && t <= len + 1) ts.Add(t);
            }
            ts.Sort(); var u = new List<double>(); foreach (var t in ts) if (u.Count == 0 || t - u[^1] > 50) u.Add(t);
            if (u.Count > 0) segs.Add((u[0], u[^1], l, u));
        }
        if (segs.Count == 0) { all.Warnings.Add("Duong cat khong di qua cay chong nao (sai so " + tol.ToString("0", Ci) + " mm)."); return new CutResult(all, legend, groups); }
        segs = segs.OrderBy(s => s.T0).ToList();
        double origin = segs[0].T0;
        VerticalConfig? first = null;
        var lens = new HashSet<int> { 600, 800, 900, 1200 };
        for (int k = 0; k < segs.Count; k++)
        {
            var (t0, _, l, ts) = segs[k];
            double cutAng = Math.Atan2(uy, ux) * 180 / Math.PI - l.Grid.AngleDeg;
            bool cutAlongX = Math.Abs(Math.Cos(cutAng * Math.PI / 180)) > 0.7;
            var so = SectionFor(l, baseO) with { Notes = false, HeightDim = false, PrimaryPerpendicular = cutAlongX != l.PrimaryAlongX };
            var sup = RinglockPlanner.Ledgers(l.System).Concat(l.System == ScaffoldSystem.Wedge ? new[] { 600 } : Array.Empty<int>()).ToHashSet();
            var rel = ts.Select(t => t - t0).ToList();
            var has = new List<bool>(); for (int i = 0; i + 1 < rel.Count; i++) has.Add(sup.Contains((int)Math.Round(rel[i + 1] - rel[i])));
            var r = SectionPlanner.Plan(rel, has, so);
            all.Warnings.AddRange(r.Warnings.Select(w => $"{l.Title}: {w}"));
            if (r.Placements.Count == 0 && r.Rects.Count == 0) continue;
            first ??= r.Config;
            double off = t0 - origin;
            foreach (var p in r.Placements) all.Placements.Add(p with { X = p.X + off });
            foreach (var q in r.Rects) all.Rects.Add(q with { X0 = q.X0 + off, X1 = q.X1 + off, Kind = l.Kind == LayoutKind.Dam && q.Kind == "be tong san" ? "be tong san" : q.Kind });
            foreach (var q in r.Lines) all.Lines.Add(q with { X0 = q.X0 + off, X1 = q.X1 + off });
            foreach (var q in r.Dims) all.Dims.Add(q with { X0 = q.X0 + off, X1 = q.X1 + off });
            foreach (var kv in r.Bom) all.Bom[kv.Key] = all.Bom.GetValueOrDefault(kv.Key) + kv.Value;
            double top = l.Soffit + so.PlyThickness;
            string tag = GroupTag(groups.Count);
            all.Labels.Add(new Label(off + (rel[^1] - rel[0]) / 2 - 60, top + l.ConcreteT + 250, tag, CC1Layers.Current.NetManh.Name));
            all.Dims.Add(new DimSpec(off - so.Overhang, 0, off - so.Overhang, l.Soffit, -900, true, CC1Layers.Current.NetManh.Name));
            if (k > 0)
            {
                double prevEnd = segs[k - 1].T1 - origin;
                if (off - prevEnd > 1) all.Dims.Add(new DimSpec(prevEnd, 0, off, 0, -350, false, CC1Layers.Current.NetManh.Name));
            }
            groups.Add($"{tag}: {l.Title} ({l.SystemName}{(string.IsNullOrEmpty(l.Zone) ? "" : ", " + l.Zone)}) - day van +{l.Soffit:0}; {ts.Count} cay chong, cot {string.Join('+', r.Config.Posts)}, jack chan {r.Config.BaseExt:0}, dau jack cam {r.Config.HeadInsert:0}");
            legendGroups.Add(new[] { tag, $"{l.Title} - {l.SystemName}" + (string.IsNullOrEmpty(l.Zone) ? "" : $" ({l.Zone})"), $"Day van +{l.Soffit:0}; cot {string.Join('+', r.Config.Posts)}; jack chan {r.Config.BaseExt:0}" });
        }
        all = new SectionResult { Config = first ?? all.Config }.Also(all);
        // ---- bang chu thich vat tu ----
        int n = 1;
        void Leg(string name, string spec) => legend.Add(new[] { (n++).ToString(Ci), name, spec });
        bool anyRl = segs.Any(s => s.L.System == ScaffoldSystem.Ringlock), anyNem = segs.Any(s => s.L.System == ScaffoldSystem.Wedge);
        var so0 = baseO;
        if (anyRl) { Leg("Kich chan Ringlock", "RL_E_BASEJACK_A"); Leg("Cot dung Ringlock", string.Join(", ", all.Bom.Keys.Where(k => k.StartsWith("RL_E_POST")).Select(k => k.Replace("RL_E_POST_", "") + " mm"))); Leg("Kich dau U Ringlock", "RL_E_HEADJACK_A"); Leg("Giang ngang Ringlock", string.Join(", ", all.Bom.Keys.Where(k => k.StartsWith("RL_E_LEDGER")).Select(k => k.Replace("RL_E_LEDGER_", "") + " mm"))); Leg("Giang cheo Ringlock", string.Join(", ", all.Bom.Keys.Where(k => k.StartsWith("RL_E_BRACE")).Select(k => k.Replace("RL_E_BRACE_", "").Replace("SET", "1200"))) + " x 1500"); }
        if (anyNem) { Leg("Kich chan giao nem", "NEM_E_BASEJACK"); Leg("Cot giao nem", "1000/1500/2000/2500"); Leg("Kich dau U giao nem", "NEM_E_UHEAD_500"); Leg("Giang ngang giao nem", string.Join(", ", all.Bom.Keys.Where(k => k.StartsWith("NEM_LEDGER")).Select(k => k.Replace("NEM_LEDGER_", "") + " mm"))); Leg("Giang cheo giao nem", "Ong D49 + khoa xoay"); }
        Leg("Xa go chinh", $"{so0.PrimaryW:0}x{so0.PrimaryH:0}");
        Leg("Xa go phu", $"{so0.SecondaryW:0}x{so0.SecondaryH:0} a{so0.SecondarySpacing:0}");
        Leg("Van khuon", $"Day {so0.PlyThickness:0}");
        legend.AddRange(legendGroups);
        return new CutResult(all, legend, groups);
    }

    static string GroupTag(int i) => i < 26 ? ((char)('A' + i)).ToString() : "A" + (i - 25).ToString(Ci);

    static SectionResult Also(this SectionResult dst, SectionResult src)
    {
        dst.Placements.AddRange(src.Placements); dst.Rects.AddRange(src.Rects); dst.Lines.AddRange(src.Lines); dst.Labels.AddRange(src.Labels);
        dst.Dims.AddRange(src.Dims); dst.Warnings.AddRange(src.Warnings); foreach (var kv in src.Bom) dst.Bom[kv.Key] = kv.Value;
        return dst;
    }
}
