namespace CC1Scaffold.Core;

public record Placement(string Block, double X, double Y, double RotDeg, string Layer, double ScaleX = 1);

public record PlanOptions
{
    public double AngleDeg { get; init; } = 0;                 // huong truc X cua luoi
    public int[] AllowedPitches { get; init; } = { 1200, 900, 600 };
    public int? TypicalX { get; init; }                        // buoc dien hinh; mac dinh = buoc lon nhat trong AllowedPitches
    public int? TypicalY { get; init; }
    public double EdgeOffset { get; init; } = 300;             // cay chong dau/cuoi cach mep
    public double? EdgeOffsetY { get; init; }                  // rieng phuong Y (null = EdgeOffset)
    public double MinGap { get; init; } = 600;                 // 2 cay chong khong bao gio gan nhau hon (= buoc nho nhat cua thu vien)
    public double ColumnClearance { get; init; } = 300;        // cay chong cach mep cot/vach (khong duoc de len mep cot)
    public EndMode EndMode { get; init; } = EndMode.Auto;
    public StartMode StartMode { get; init; } = StartMode.Corner;
    public Pt? StartPoint { get; init; }                       // toa do the gioi (dung khi StartMode = Point)
    public ScaffoldSystem System { get; init; } = ScaffoldSystem.Ringlock;
    public string LayerNode { get; init; } = CC1Layers.Current.Shoring.Name;
    public string LayerLedger { get; init; } = CC1Layers.Current.VatTu.Name;
}

public class PlanResult
{
    public List<Placement> Placements { get; } = new();
    public SortedDictionary<string, int> Bom { get; } = new();
    public List<string> Warnings { get; } = new();
    public List<string> Info { get; } = new();
    public List<Bay> BaysX { get; set; } = new();
    public List<Bay> BaysY { get; set; } = new();
    public double RemainderX { get; set; }
    public double RemainderY { get; set; }
    public int Nodes { get; set; }
    public List<(int I, int J)> Cells { get; } = new();        // cac o tu giac khep kin (4 chan + 4 giang)
    public int DroppedNodes { get; set; }
    public List<(Pt A, Pt B)> LedgerSegments { get; } = new();  // toa do the gioi, tam nut den tam nut
    public GridModel? Grid { get; set; }                        // luoi da rai (dung cho thong ke, kiem tra, kich thuoc)
    internal void Put(Placement p) { Placements.Add(p); Bom[p.Block] = Bom.GetValueOrDefault(p.Block) + 1; }
}

/// <summary>
/// Rai mat bang Ringlock: dia nut tai cac giao diem luoi + giang ngang giua cac nut.
/// Moi phuong: cay chong dau/cuoi cach mep EdgeOffset; giua dung buoc dien hinh; cac buoc cuoi nho hon buoc dien hinh,
/// hoac bo mot tay giang (khoang bo nho hon buoc dien hinh).
/// Quy uoc dat block rut ra tu cac khung mau trong thu vien (RL_P_FRAME_*):
///   giang X dai 1200 : RL_P_LEDGER_1200, chen (x0+42, y), xoay 0
///   giang X khac     : RL_P_LEDGER_L,    chen (x0+42, y), xoay 90
///   giang Y dai 1200 : RL_P_LEDGER_1200, chen (x, y0+L-42), xoay 270
///   giang Y khac     : RL_P_LEDGER_L,    chen (x, y0+L-42), xoay 0
/// </summary>
public static class RinglockPlanner
{
    const double Off = 42;
    /// <summary>Giang ngang co block mat bang trong thu vien CC1.</summary>
    public static int[] Ledgers(ScaffoldSystem s) => s == ScaffoldSystem.Wedge ? new[] { 1200, 800 } : new[] { 1200, 900, 600 };
    public static string NodeBlock(ScaffoldSystem s) => s == ScaffoldSystem.Wedge ? "NEM_P_NODE" : "RL_P_ROSETTE";
    // NEM_P_LEDGER_0800 trong thu vien co diem chen lech xa hinh ve: tam nut trai nam o (-656871.12, -1071683.20)
    static readonly Pt Nem800Node = new(-656871.1221164183, -1071683.198856598);

    public static PlanResult Plan(IReadOnlyList<Pt> boundary, IReadOnlyList<IReadOnlyList<Pt>> exclusions, PlanOptions o)
    {
        var sup = Ledgers(o.System);
        foreach (var p in o.AllowedPitches.Concat(new[] { o.TypicalX ?? sup.Min(), o.TypicalY ?? sup.Min() }))
            if (!sup.Contains(p)) throw new ArgumentException($"Thu vien {(o.System == ScaffoldSystem.Wedge ? "giao nem" : "Ringlock")} chi co giang ngang {string.Join('/', sup)}, khong co {p}.");
        using var unit = PitchPlanner.UseUnit(PitchPlanner.Gcd(o.AllowedPitches));
        o = o with { MinGap = Math.Max(o.MinGap, sup.Min()) };
        var res = new PlanResult();
        if (boundary.Count < 3) { res.Warnings.Add("Bien it hon 3 diem."); return res; }

        var b = boundary.Select(p => p.Rotate(-o.AngleDeg)).ToList();
        var ex = exclusions.Select(e => (IReadOnlyList<Pt>)e.Select(p => p.Rotate(-o.AngleDeg)).ToList()).ToList();
        double minX = b.Min(p => p.X), maxX = b.Max(p => p.X), minY = b.Min(p => p.Y), maxY = b.Max(p => p.Y);

        int maxP = o.AllowedPitches.Max();
        double? sx = null, sy = null;
        if (o.StartMode == StartMode.Point && o.StartPoint is Pt sp)
        {
            var q = sp.Rotate(-o.AngleDeg); sx = q.X - minX; sy = q.Y - minY;
            if (sx < o.EdgeOffset - 1 || sx > maxX - minX - o.EdgeOffset + 1 || sy < o.EdgeOffset - 1 || sy > maxY - minY - o.EdgeOffset + 1)
                res.Warnings.Add("Diem bat dau nam gan mep hon khoang cach cay chong-mep, da dich vao trong.");
        }
        double cc = o.ColumnClearance;
        var zonesX = ex.Select(e => (e.Min(p => p.X) - cc - minX, e.Max(p => p.X) + cc - minX)).ToList();
        var zonesY = ex.Select(e => (e.Min(p => p.Y) - cc - minY, e.Max(p => p.Y) + cc - minY)).ToList();
        var ax = PitchPlanner.PlanAxis(maxX - minX, o.TypicalX ?? maxP, o.AllowedPitches, o.EdgeOffset, o.EndMode, o.StartMode, sx, zonesX, o.MinGap);
        var ay = PitchPlanner.PlanAxis(maxY - minY, o.TypicalY ?? maxP, o.AllowedPitches, o.EdgeOffsetY ?? o.EdgeOffset, o.EndMode, o.StartMode, sy, zonesY, o.MinGap);
        res.BaysX = ax.Bays; res.BaysY = ay.Bays; res.RemainderX = ax.Remainder; res.RemainderY = ay.Remainder;
        res.Info.Add("Phuong X: " + ax.Note); res.Info.Add("Phuong Y: " + ay.Note);
        if (ax.Remainder > 1) res.Warnings.Add($"Phuong X con du {ax.Remainder:0} mm, khong chia duoc: hay doi buoc dien hinh/ buoc cho phep hoac khoang cach mep.");
        if (ay.Remainder > 1) res.Warnings.Add($"Phuong Y con du {ay.Remainder:0} mm, khong chia duoc: hay doi buoc dien hinh/ buoc cho phep hoac khoang cach mep.");
        if (o.StartMode == StartMode.Point)
        {
            if (ax.Bays.Count(b => !b.Ledger) > 1) res.Warnings.Add("Phuong X: diem chon lam ca hai phia deu phai bo giang. Nen chon diem cach mep bang boi so cua 300 (cong 300) de tranh bo giang.");
            if (ay.Bays.Count(b => !b.Ledger) > 1) res.Warnings.Add("Phuong Y: diem chon lam ca hai phia deu phai bo giang. Nen chon diem cach mep bang boi so cua 300 (cong 300) de tranh bo giang.");
        }

        double ox = minX + ax.Start, oy = minY + ay.Start;
        int nx = ax.Bays.Count, ny = ay.Bays.Count;
        var xs = new double[nx + 1]; var ys = new double[ny + 1];
        xs[0] = ox; for (int i = 0; i < nx; i++) xs[i + 1] = xs[i] + ax.Bays[i].Length;
        ys[0] = oy; for (int j = 0; j < ny; j++) ys[j + 1] = ys[j] + ay.Bays[j].Length;

        // nut hop le: trong bien, khong nam trong cot va cach mep cot >= ColumnClearance
        bool NodeOk(Pt p)
        {
            if (!Geo.InsideOrOn(p, b)) return false;
            foreach (var e in ex)
            {
                if (Geo.InsideOrOn(p, e)) return false;
                if (Geo.DistToPolygon(p, e) < cc - Geo.Eps) return false;
            }
            return true;
        }
        bool EdgeOk(Pt a, Pt c) => Geo.SegmentInside(a, c, b) && !ex.Any(e => Geo.SegmentHitsRegion(a, c, e));

        var okN = new bool[nx + 1, ny + 1];
        for (int i = 0; i <= nx; i++) for (int j = 0; j <= ny; j++) okN[i, j] = NodeOk(new Pt(xs[i], ys[j]));
        // canh X: (i,j)-(i+1,j) ; canh Y: (i,j)-(i,j+1)
        var okX = new bool[nx, ny + 1]; var okY = new bool[nx + 1, ny];
        for (int i = 0; i < nx; i++) for (int j = 0; j <= ny; j++)
            okX[i, j] = ax.Bays[i].Ledger && okN[i, j] && okN[i + 1, j] && EdgeOk(new Pt(xs[i], ys[j]), new Pt(xs[i + 1], ys[j]));
        for (int i = 0; i <= nx; i++) for (int j = 0; j < ny; j++)
            okY[i, j] = ay.Bays[j].Ledger && okN[i, j] && okN[i, j + 1] && EdgeOk(new Pt(xs[i], ys[j]), new Pt(xs[i], ys[j + 1]));

        // chi giu o tu giac khep kin: du 4 nut va 4 giang. Nut/giang khong thuoc o nao bi loai (khong de cay chong 2 chan, chu L...)
        var keepN = new HashSet<(int, int)>(); var keepX = new HashSet<(int, int)>(); var keepY = new HashSet<(int, int)>();
        for (int i = 0; i < nx; i++)
            for (int j = 0; j < ny; j++)
                if (okX[i, j] && okX[i, j + 1] && okY[i, j] && okY[i + 1, j])
                {
                    res.Cells.Add((i, j));
                    keepN.Add((i, j)); keepN.Add((i + 1, j)); keepN.Add((i, j + 1)); keepN.Add((i + 1, j + 1));
                    keepX.Add((i, j)); keepX.Add((i, j + 1)); keepY.Add((i, j)); keepY.Add((i + 1, j));
                }
        int valid = 0; for (int i = 0; i <= nx; i++) for (int j = 0; j <= ny; j++) if (okN[i, j]) valid++;
        res.DroppedNodes = valid - keepN.Count;
        if (res.DroppedNodes > 0) res.Warnings.Add($"Bo {res.DroppedNodes} cay chong le khong tao duoc o tu giac (4 chan).");
        if (res.Cells.Count == 0) res.Warnings.Add("Khong co o tu giac nao hop le trong vung.");

        var g = new GridModel(o.AngleDeg, xs, ys);
        foreach (var n in keepN) g.Node[n.Item1, n.Item2] = true;
        foreach (var e in keepX) g.LedX[e.Item1, e.Item2] = true;
        foreach (var e in keepY) g.LedY[e.Item1, e.Item2] = true;
        foreach (var p in Emit(g, o.System, o.LayerNode, o.LayerLedger)) res.Put(p);
        res.Nodes = keepN.Count;
        foreach (var (a, c) in g.LedgerSegments()) res.LedgerSegments.Add((a, c));
        res.Grid = g;
        return res;
    }

    /// <summary>Phat sinh block mat bang (nut + giang ngang) tu luoi da rai/da sua. Dung chung cho san, dam va lenh sua o.</summary>
    public static List<Placement> Emit(GridModel g, ScaffoldSystem sys, string? layerNode = null, string? layerLedger = null)
    {
        layerNode ??= CC1Layers.Current.Shoring.Name; layerLedger ??= CC1Layers.Current.VatTu.Name;
        var res = new List<Placement>();
        void Put(string block, double x, double y, double rot, string layer)
        {
            var w = new Pt(x, y).Rotate(g.AngleDeg); res.Add(new Placement(block, w.X, w.Y, rot + g.AngleDeg, layer));
        }
        bool wedge = sys == ScaffoldSystem.Wedge;
        void PutNem(int L, double x, double y, double rot)
        {
            if (L == 1200) { Put("NEM_P_LEDGER_1200", x, y, rot, layerLedger!); return; }
            var c = Nem800Node.Rotate(rot); Put("NEM_P_LEDGER_0800", x - c.X, y - c.Y, rot, layerLedger!);
        }
        var xs = g.Xs; var ys = g.Ys;
        for (int i = 0; i < g.Nx; i++) for (int j = 0; j < g.Ny; j++) if (g.Node[i, j]) Put(NodeBlock(sys), xs[i], ys[j], 0, layerNode);
        for (int j = 0; j < g.Ny; j++) for (int i = 0; i + 1 < g.Nx; i++)
        {
            if (!g.LedX[i, j]) continue;
            int L = (int)Math.Round(g.BayX(i));
            if (wedge) PutNem(L, xs[i], ys[j], 0);
            else if (L == 1200) Put("RL_P_LEDGER_1200", xs[i] + Off, ys[j], 0, layerLedger);
            else Put($"RL_P_LEDGER_{L:D4}", xs[i] + Off, ys[j], 90, layerLedger);
        }
        for (int i = 0; i < g.Nx; i++) for (int j = 0; j + 1 < g.Ny; j++)
        {
            if (!g.LedY[i, j]) continue;
            int L = (int)Math.Round(g.BayY(j));
            if (wedge) PutNem(L, xs[i], ys[j], 90);
            else if (L == 1200) Put("RL_P_LEDGER_1200", xs[i], ys[j] + L - Off, 270, layerLedger);
            else Put($"RL_P_LEDGER_{L:D4}", xs[i], ys[j] + L - Off, 0, layerLedger);
        }
        return res;
    }
}
