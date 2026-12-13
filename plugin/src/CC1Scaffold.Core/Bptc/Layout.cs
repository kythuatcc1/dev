namespace CC1Scaffold.Core.Bptc;

public enum LayoutKind { San, Dam }

/// <summary>Thong so rai giao (mot bo cho moi he). Mac dinh lay theo cach lam trong phan mem mau + chuan CC1.</summary>
public record LayoutOptions
{
    public ScaffoldSystem System { get; init; } = ScaffoldSystem.Ringlock;
    // ---- san ----
    public int PitchX { get; init; } = 1200;           // buoc cay chong theo phuong X luoi
    public int PitchY { get; init; } = 1200;
    public double EdgeOffset { get; init; } = 450;     // cay chong san cach mep o san (mep dam/vach)
    public double? AngleDeg { get; init; }             // null = theo canh dai nhat cua o san
    public int BlockX { get; init; } = 4;              // khoi giang cheo A x B nhip
    public int BlockY { get; init; } = 4;
    public int WalkBays { get; init; } = 1;            // so nhip loi di giua 2 khoi (khong giang cheo)
    public bool PrimaryAlongX { get; init; } = true;   // xa go chinh chay theo X luoi
    public bool DrawSecondary { get; init; } = true;   // ve xa go phu tren mat bang
    // ---- dam ----
    public int BeamAcross { get; init; } = 600;        // khoang 2 hang cay chong duoi dam (doi xung tim dam)
    public int BeamAlong { get; init; } = 1200;        // buoc doc dam
    public double BeamEnd { get; init; } = 200;        // cay chong dau tien cach dau dam
    // ---- cao do, coppha ----
    public SectionOptions Section { get; init; } = new();

    public static int[] Pitches(ScaffoldSystem s) => RinglockPlanner.Ledgers(s);
    public static LayoutOptions Default(ScaffoldSystem s) => s == ScaffoldSystem.Wedge
        ? new LayoutOptions { System = s, PitchX = 1200, PitchY = 1200, BeamAcross = 800, BeamAlong = 1200 }
        : new LayoutOptions { System = s };
}

/// <summary>Ky hieu giang cheo tren mat bang: nhip tu A den B (tam nut), lech ra phia ngoai khoi.</summary>
public record BraceMark(Pt A, Pt B, int Length, Pt Out);

/// <summary>Ket qua rai giao cho mot o san hoac mot dam. Luu vao ban ve de sua/ thong ke/ cat lai.</summary>
public class ShoreLayout
{
    public LayoutKind Kind { get; init; }
    public string OwnerId { get; init; } = "";
    public ScaffoldSystem System { get; init; }
    public GridModel Grid { get; set; } = null!;
    public double FloorHeight { get; init; }
    public double ConcreteT { get; init; }              // san: chieu day; dam: chieu cao dam
    public double BeamWidth { get; init; }
    public string Zone { get; init; } = "";
    public int BlockX { get; init; } = 4;
    public int BlockY { get; init; } = 4;
    public int WalkBays { get; init; } = 1;
    public bool PrimaryAlongX { get; init; } = true;
    public IReadOnlyList<Pt> Outline { get; init; } = Array.Empty<Pt>();   // vien o san / day dam
    public double Soffit => FloorHeight - ConcreteT;   // cao do day van
    public List<Placement> Placements { get; } = new();
    public List<BraceMark> Braces { get; } = new();
    public List<(Pt A, Pt B)> Primary { get; } = new();
    public List<(Pt A, Pt B)> Secondary { get; } = new();
    public List<string> Warnings { get; } = new();
    public List<string> Info { get; } = new();

    public string Title => Kind == LayoutKind.San ? $"O san D{ConcreteT:0}" : $"Dam {BeamWidth:0}x{ConcreteT:0}";
    public string SystemName => System == ScaffoldSystem.Wedge ? "Giao nem" : "Ringlock";

    /// <summary>Chuoi luu tru: cac thong so + luoi.</summary>
    public string Serialize()
    {
        var ci = global::System.Globalization.CultureInfo.InvariantCulture;
        string pts = string.Join(";", Outline.Select(p => p.X.ToString("0.###", ci) + "," + p.Y.ToString("0.###", ci)));
        return string.Join("~", "v1", Kind, OwnerId, System, FloorHeight.ToString(ci), ConcreteT.ToString(ci), BeamWidth.ToString(ci), Zone.Replace("~", "-"),
            BlockX, BlockY, WalkBays, PrimaryAlongX ? 1 : 0, pts, Grid.Serialize());
    }

    public static ShoreLayout Deserialize(string s)
    {
        var ci = global::System.Globalization.CultureInfo.InvariantCulture;
        var p = s.Split('~');
        if (p.Length < 14 || p[0] != "v1") throw new FormatException("Du lieu rai giao khong dung dinh dang.");
        var outline = p[12].Length == 0 ? new List<Pt>() : p[12].Split(';').Select(t => { var a = t.Split(','); return new Pt(double.Parse(a[0], ci), double.Parse(a[1], ci)); }).ToList();
        var l = new ShoreLayout
        {
            Kind = Enum.Parse<LayoutKind>(p[1]), OwnerId = p[2], System = Enum.Parse<ScaffoldSystem>(p[3]),
            FloorHeight = double.Parse(p[4], ci), ConcreteT = double.Parse(p[5], ci), BeamWidth = double.Parse(p[6], ci), Zone = p[7],
            BlockX = int.Parse(p[8], ci), BlockY = int.Parse(p[9], ci), WalkBays = int.Parse(p[10], ci), PrimaryAlongX = p[11] == "1",
            Outline = outline, Grid = GridModel.Deserialize(p[13]),
        };
        return l;
    }
}

public static class ShoreLayouts
{
    /// <summary>Rai giao san cho mot o: luoi cay chong + giang ngang, khoi giang cheo A x B, xa go chinh/phu.</summary>
    public static ShoreLayout Slab(SlabPanel panel, double floorHeight, string zone, LayoutOptions o)
    {
        var sup = LayoutOptions.Pitches(o.System);
        double ang = o.AngleDeg ?? Poly.LongestEdgeAngle(panel.Outline);
        var po = new PlanOptions
        {
            System = o.System, AngleDeg = ang, AllowedPitches = sup, TypicalX = o.PitchX, TypicalY = o.PitchY,
            EdgeOffset = o.EdgeOffset, LayerNode = CC1Layers.Current.Shoring.Name, LayerLedger = CC1Layers.Current.VatTu.Name,
        };
        var r = RinglockPlanner.Plan(panel.Outline, Array.Empty<IReadOnlyList<Pt>>(), po);
        // Neu phai bo giang (khoang le khong co giang) thi thu xe dich khoang cach mep 400..650 (buoc 50) rieng tung phuong
        // de chia chan buoc giang; giu khoang cach mep gan gia tri dat nhat.
        if (o.EdgeOffset >= 400)
        {
            var cand = Enumerable.Range(0, 6).Select(k => 400.0 + 50 * k).OrderBy(e => Math.Abs(e - o.EdgeOffset)).ToList();
            double ex = o.EdgeOffset, ey = o.EdgeOffset;
            if (r.BaysX.Any(b => !b.Ledger))
                foreach (var e in cand)
                {
                    var t = RinglockPlanner.Plan(panel.Outline, Array.Empty<IReadOnlyList<Pt>>(), po with { EdgeOffset = e, EdgeOffsetY = ey });
                    if (t.Nodes > 0 && t.BaysX.Count > 0 && !t.BaysX.Any(b => !b.Ledger)) { ex = e; break; }
                }
            if (r.BaysY.Any(b => !b.Ledger))
                foreach (var e in cand)
                {
                    var t = RinglockPlanner.Plan(panel.Outline, Array.Empty<IReadOnlyList<Pt>>(), po with { EdgeOffset = ex, EdgeOffsetY = e });
                    if (t.Nodes > 0 && t.BaysY.Count > 0 && !t.BaysY.Any(b => !b.Ledger)) { ey = e; break; }
                }
            if (ex != o.EdgeOffset || ey != o.EdgeOffset)
            {
                r = RinglockPlanner.Plan(panel.Outline, Array.Empty<IReadOnlyList<Pt>>(), po with { EdgeOffset = ex, EdgeOffsetY = ey });
                r.Info.Add($"Khoang cach mep o doi thanh {ex:0} (X) / {ey:0} (Y) mm de chia chan buoc giang.");
            }
        }
        var lay = new ShoreLayout
        {
            Kind = LayoutKind.San, OwnerId = panel.Id, System = o.System, Grid = r.Grid ?? new GridModel(ang, Array.Empty<double>(), Array.Empty<double>()),
            FloorHeight = floorHeight, ConcreteT = panel.Thickness, Zone = zone, BlockX = o.BlockX, BlockY = o.BlockY, WalkBays = o.WalkBays,
            PrimaryAlongX = o.PrimaryAlongX, Outline = panel.Outline.ToList(),
        };
        lay.Warnings.AddRange(r.Warnings); lay.Info.AddRange(r.Info);
        Finish(lay, o.Section, o.DrawSecondary);
        return lay;
    }

    /// <summary>Rai giao dam: 2 hang cay chong doi xung tim dam (khoang BeamAcross), buoc doc dam BeamAlong, cach dau dam BeamEnd.</summary>
    public static ShoreLayout Beam(BeamSeg beam, double floorHeight, string zone, LayoutOptions o)
    {
        var sup = LayoutOptions.Pitches(o.System);
        if (!sup.Contains(o.BeamAlong)) throw new ArgumentException($"Buoc doc dam {o.BeamAlong} khong co giang trong thu vien ({string.Join('/', sup)}).");
        double ang = beam.AngleDeg, L = beam.Length;
        AxisPlan ax;
        using (PitchPlanner.UseUnit(PitchPlanner.Gcd(sup)))
            ax = PitchPlanner.PlanAxis(L, o.BeamAlong, sup, o.BeamEnd, EndMode.Auto, StartMode.Corner, null, null, sup.Min());
        var a = beam.A.Rotate(-ang);
        var xs = new List<double> { a.X + ax.Start }; foreach (var b in ax.Bays) xs.Add(xs[^1] + b.Length);
        var ys = new[] { a.Y - o.BeamAcross / 2.0, a.Y + o.BeamAcross / 2.0 };
        var g = new GridModel(ang, xs.ToArray(), ys);
        for (int i = 0; i < g.Nx; i++) for (int j = 0; j < 2; j++) g.Node[i, j] = true;
        for (int i = 0; i < ax.Bays.Count; i++) { g.LedX[i, 0] = g.LedX[i, 1] = ax.Bays[i].Ledger; }
        bool across = sup.Contains(o.BeamAcross);
        for (int i = 0; i < g.Nx; i++) g.LedY[i, 0] = across;
        var lay = new ShoreLayout
        {
            Kind = LayoutKind.Dam, OwnerId = beam.Id, System = o.System, Grid = g, FloorHeight = floorHeight, ConcreteT = beam.Depth, BeamWidth = beam.Width,
            Zone = zone, BlockX = 1000, BlockY = 1000, WalkBays = 0, PrimaryAlongX = false, Outline = beam.Outline(),
        };
        if (!across) lay.Warnings.Add($"Khoang 2 hang cay chong duoi dam {o.BeamAcross} khong co giang ngang trong thu vien ({string.Join('/', sup)}).");
        if (o.BeamAcross < beam.Width) lay.Warnings.Add($"Dam rong {beam.Width:0} > khoang 2 hang cay chong {o.BeamAcross}: tang khoang hoac them hang giua.");
        if (ax.Remainder > 1) lay.Warnings.Add($"Doc dam con du {ax.Remainder:0} mm khong chia duoc.");
        lay.Info.Add("Doc dam: " + ax.Note);
        Finish(lay, o.Section, false);
        return lay;
    }

    /// <summary>Sau khi co luoi (moi rai hoac vua sua): phat sinh block, giang cheo theo khoi, xa go.</summary>
    public static void Finish(ShoreLayout lay, SectionOptions so, bool drawSecondary)
    {
        lay.Placements.Clear(); lay.Braces.Clear(); lay.Primary.Clear(); lay.Secondary.Clear();
        var g = lay.Grid;
        if (g.Nx == 0 || g.Ny == 0 || g.NodeCount == 0) { lay.Warnings.Add("Khong rai duoc cay chong nao."); return; }
        lay.Placements.AddRange(RinglockPlanner.Emit(g, lay.System));
        foreach (var (a, b, L, side) in BraceBays(g, lay.BlockX, lay.BlockY, lay.WalkBays))
        {
            var oo = side.Rotate(g.AngleDeg);
            lay.Braces.Add(new BraceMark(a, b, L, oo));
        }
        double ov = so.Overhang;
        // xa go chinh: moi hang cay chong (theo phuong chinh) mot tuyen lien tuc, nhon 2 dau
        bool alongX = lay.PrimaryAlongX;
        int nl = alongX ? g.Ny : g.Nx, na = alongX ? g.Nx : g.Ny;
        for (int k = 0; k < nl; k++)
        {
            int start = -1, prev = -1;
            void Close()
            {
                if (start < 0) return;
                var A = alongX ? new Pt(g.Xs[start] - ov, g.Ys[k]) : new Pt(g.Xs[k], g.Ys[start] - ov);
                var B = alongX ? new Pt(g.Xs[prev] + ov, g.Ys[k]) : new Pt(g.Xs[k], g.Ys[prev] + ov);
                lay.Primary.Add((A.Rotate(g.AngleDeg), B.Rotate(g.AngleDeg))); start = -1;
            }
            for (int m = 0; m < na; m++)
            {
                bool on = alongX ? g.Node[m, k] : g.Node[k, m];
                if (!on) { Close(); prev = -1; continue; }
                if (!(prev >= 0 && prev == m - 1 && start >= 0)) { Close(); start = m; }
                prev = m;
            }
            Close();
        }
        if (drawSecondary && lay.Kind == LayoutKind.San)
        {   // xa go phu vuong goc xa go chinh, buoc SecondarySpacing, cat theo vien o san
            var loc = lay.Outline.Select(p => p.Rotate(-g.AngleDeg)).ToList();
            if (loc.Count >= 3)
            {
                double x0 = g.Xs.Where((_, i) => Enumerable.Range(0, g.Ny).Any(j => g.Node[i, j])).Min() - ov;
                double x1 = g.Xs.Where((_, i) => Enumerable.Range(0, g.Ny).Any(j => g.Node[i, j])).Max() + ov;
                double y0 = g.Ys.Where((_, j) => Enumerable.Range(0, g.Nx).Any(i => g.Node[i, j])).Min() - ov;
                double y1 = g.Ys.Where((_, j) => Enumerable.Range(0, g.Nx).Any(i => g.Node[i, j])).Max() + ov;
                double s = Math.Max(100, so.SecondarySpacing);
                if (alongX)
                    for (double x = x0 + so.SecondaryW / 2; x <= x1 + 1e-6; x += s)
                        foreach (var (p, q) in Clip(new Pt(x, y0), new Pt(x, y1), loc)) lay.Secondary.Add((p.Rotate(g.AngleDeg), q.Rotate(g.AngleDeg)));
                else
                    for (double y = y0 + so.SecondaryW / 2; y <= y1 + 1e-6; y += s)
                        foreach (var (p, q) in Clip(new Pt(x0, y), new Pt(x1, y), loc)) lay.Secondary.Add((p.Rotate(g.AngleDeg), q.Rotate(g.AngleDeg)));
            }
        }
    }

    /// <summary>
    /// Chia luoi thanh khoi A x B nhip, giua cac khoi co WalkBays nhip loi di. Moi mat ngoai cua khoi dat giang cheo
    /// o nhip dau va nhip cuoi cua mat (mat 1 nhip thi 1 cay). Tra ve doan (the gioi), chieu dai nhip va phia ngoai (cuc bo).
    /// </summary>
    public static List<(Pt A, Pt B, int L, Pt Side)> BraceBays(GridModel g, int bx, int by, int walk)
    {
        var res = new List<(Pt, Pt, int, Pt)>(); var seen = new HashSet<(char, int, int)>();
        var rx = Ranges(g.Nx - 1, bx, walk); var ry = Ranges(g.Ny - 1, by, walk);
        void Face(char d, int i, int j, Pt side)
        {
            if (!seen.Add((d, i, j))) return;
            if (d == 'x' && !g.LedX[i, j]) return;
            if (d == 'y' && !g.LedY[i, j]) return;
            var a = d == 'x' ? (i, j) : (i, j); var b = d == 'x' ? (i + 1, j) : (i, j + 1);
            int L = (int)Math.Round(d == 'x' ? g.BayX(i) : g.BayY(j));
            res.Add((g.World(a.Item1, a.Item2), g.World(b.Item1, b.Item2), L, side));
        }
        foreach (var (x0, x1) in rx)
            foreach (var (y0, y1) in ry)
            {
                // mat duoi/tren: hang j = y0 va y1+1, nhip x0..x1
                foreach (var (j, s) in new[] { (y0, new Pt(0, -1)), (y1 + 1, new Pt(0, 1)) })
                    foreach (var i in Ends(x0, x1)) if (j < g.Ny) Face('x', i, j, s);
                foreach (var (i, s) in new[] { (x0, new Pt(-1, 0)), (x1 + 1, new Pt(1, 0)) })
                    foreach (var j in Ends(y0, y1)) if (i < g.Nx) Face('y', i, j, s);
            }
        return res;
    }
    static IEnumerable<int> Ends(int a, int b) => a == b ? new[] { a } : new[] { a, b };

    /// <summary>Chia n nhip thanh cac doan khoi [a,b] (chi so nhip), cach nhau 'walk' nhip.</summary>
    public static List<(int A, int B)> Ranges(int n, int block, int walk)
    {
        var r = new List<(int, int)>(); if (n <= 0) return r;
        block = Math.Max(1, block); walk = Math.Max(0, walk);
        int k = 0;
        while (k < n)
        {
            int e = Math.Min(n - 1, k + block - 1);
            if (n - 1 - e > 0 && n - 1 - e <= walk) e = n - 1;   // phan con lai qua ngan: gop vao khoi cuoi
            r.Add((k, e)); k = e + 1 + walk;
        }
        return r;
    }

    /// <summary>Cat doan PQ theo da giac (phan nam trong).</summary>
    public static List<(Pt, Pt)> Clip(Pt p, Pt q, IReadOnlyList<Pt> poly)
    {
        var ts = new List<double> { 0, 1 };
        double dx = q.X - p.X, dy = q.Y - p.Y;
        for (int i = 0; i < poly.Count; i++)
        {
            var a = poly[i]; var b = poly[(i + 1) % poly.Count];
            double ex = b.X - a.X, ey = b.Y - a.Y, den = dx * ey - dy * ex;
            if (Math.Abs(den) < 1e-12) continue;
            double t = ((a.X - p.X) * ey - (a.Y - p.Y) * ex) / den, u = ((a.X - p.X) * dy - (a.Y - p.Y) * dx) / den;
            if (t > 0 && t < 1 && u >= -1e-9 && u <= 1 + 1e-9) ts.Add(t);
        }
        ts.Sort(); var res = new List<(Pt, Pt)>();
        for (int k = 0; k + 1 < ts.Count; k++)
        {
            if (ts[k + 1] - ts[k] < 1e-6) continue;
            double tm = (ts[k] + ts[k + 1]) / 2;
            if (Geo.InsideOrOn(new Pt(p.X + dx * tm, p.Y + dy * tm), poly))
                res.Add((new Pt(p.X + dx * ts[k], p.Y + dy * ts[k]), new Pt(p.X + dx * ts[k + 1], p.Y + dy * ts[k + 1])));
        }
        return res;
    }
}
