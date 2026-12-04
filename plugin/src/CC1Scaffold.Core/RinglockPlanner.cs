namespace CC1Scaffold.Core;

public record Placement(string Block, double X, double Y, double RotDeg, string Layer);

public record PlanOptions
{
    public double AngleDeg { get; init; } = 0;                 // huong truc X cua luoi
    public int[] AllowedPitches { get; init; } = { 1200, 900, 600, 300 };
    public List<int>? PitchesX { get; init; }                  // neu co -> dung thang, bo qua tu chia
    public List<int>? PitchesY { get; init; }
    public bool CenterGrid { get; init; } = false;             // can giua phan du hai ben
    public string LayerNode { get; init; } = "!CC1 RL COT";
    public string LayerLedger { get; init; } = "!CC1 RL NGANG";
}

public class PlanResult
{
    public List<Placement> Placements { get; } = new();
    public SortedDictionary<string, int> Bom { get; } = new();
    public List<string> Warnings { get; } = new();
    public List<int> PitchesX { get; set; } = new();
    public List<int> PitchesY { get; set; } = new();
    public double RemainderX { get; set; }
    public double RemainderY { get; set; }
    public int Nodes { get; set; }
    void Add(Placement p) { Placements.Add(p); Bom[p.Block] = Bom.GetValueOrDefault(p.Block) + 1; }
    internal void Put(Placement p) => Add(p);
}

/// <summary>
/// Rai mat bang Ringlock: dia nut tai cac giao diem luoi + giang ngang giua cac nut.
/// Quy uoc dat block rut ra tu cac khung mau trong thu vien (RL_P_FRAME_*):
///   giang X dai 1200 : RL_P_LEDGER_1200, chen (x0+42, y), xoay 0
///   giang X khac     : RL_P_LEDGER_L,    chen (x0+42, y), xoay 90
///   giang Y dai 1200 : RL_P_LEDGER_1200, chen (x, y0+L-42), xoay 270
///   giang Y khac     : RL_P_LEDGER_L,    chen (x, y0+L-42), xoay 0
/// </summary>
public static class RinglockPlanner
{
    static readonly HashSet<int> Supported = new() { 300, 600, 900, 1200 };
    const double Off = 42;

    public static PlanResult Plan(IReadOnlyList<Pt> boundary, IReadOnlyList<IReadOnlyList<Pt>> exclusions, PlanOptions o)
    {
        foreach (var p in o.AllowedPitches.Concat(o.PitchesX ?? new()).Concat(o.PitchesY ?? new()))
            if (!Supported.Contains(p)) throw new ArgumentException($"Thu vien chi co giang ngang 300/600/900/1200, khong co {p}.");
        var res = new PlanResult();
        if (boundary.Count < 3) { res.Warnings.Add("Bien it hon 3 diem."); return res; }

        // dua ve he toa do luoi (xoay -angle)
        var b = boundary.Select(p => p.Rotate(-o.AngleDeg)).ToList();
        var ex = exclusions.Select(e => (IReadOnlyList<Pt>)e.Select(p => p.Rotate(-o.AngleDeg)).ToList()).ToList();
        double minX = b.Min(p => p.X), maxX = b.Max(p => p.X), minY = b.Min(p => p.Y), maxY = b.Max(p => p.Y);

        double remX, remY;
        List<int> px, py;
        if (o.PitchesX != null) { px = o.PitchesX; remX = (maxX - minX) - px.Sum(); }
        else (px, remX) = PitchPlanner.Fill(maxX - minX, o.AllowedPitches);
        if (o.PitchesY != null) { py = o.PitchesY; remY = (maxY - minY) - py.Sum(); }
        else (py, remY) = PitchPlanner.Fill(maxY - minY, o.AllowedPitches);
        res.PitchesX = px; res.PitchesY = py; res.RemainderX = remX; res.RemainderY = remY;
        if (remX > 1) res.Warnings.Add($"Phuong X con du {remX:0} mm (nho hon buoc nho nhat), can xu ly bang jack/van/xa go.");
        if (remY > 1) res.Warnings.Add($"Phuong Y con du {remY:0} mm (nho hon buoc nho nhat), can xu ly bang jack/van/xa go.");
        if (remX < -1 || remY < -1) res.Warnings.Add("Luoi nhap tay vuot ra ngoai bien.");

        double ox = minX + (o.CenterGrid ? Math.Max(remX, 0) / 2 : 0);
        double oy = minY + (o.CenterGrid ? Math.Max(remY, 0) / 2 : 0);
        var xs = new double[px.Count + 1]; var ys = new double[py.Count + 1];
        xs[0] = ox; for (int i = 0; i < px.Count; i++) xs[i + 1] = xs[i] + px[i];
        ys[0] = oy; for (int j = 0; j < py.Count; j++) ys[j + 1] = ys[j] + py[j];

        var ok = new bool[xs.Length, ys.Length];
        for (int i = 0; i < xs.Length; i++)
            for (int j = 0; j < ys.Length; j++)
            {
                var p = new Pt(xs[i], ys[j]);
                ok[i, j] = Geo.InsideOrOn(p, b) && !ex.Any(e => Geo.InsideOrOn(p, e));
            }

        Pt W(double x, double y) => new Pt(x, y).Rotate(o.AngleDeg);
        void Put(string block, double x, double y, double rot, string layer)
        {
            var w = W(x, y); res.Put(new Placement(block, w.X, w.Y, rot + o.AngleDeg, layer));
        }

        for (int i = 0; i < xs.Length; i++)
            for (int j = 0; j < ys.Length; j++)
            {
                if (!ok[i, j]) continue;
                res.Nodes++; Put("RL_P_ROSETTE", xs[i], ys[j], 0, o.LayerNode);
            }

        bool EdgeOk(Pt a, Pt c) => Geo.SegmentInside(a, c, b) && !ex.Any(e => Geo.SegmentHitsRegion(a, c, e));

        for (int j = 0; j < ys.Length; j++)           // giang theo X
            for (int i = 0; i < px.Count; i++)
            {
                if (!ok[i, j] || !ok[i + 1, j]) continue;
                if (!EdgeOk(new Pt(xs[i], ys[j]), new Pt(xs[i + 1], ys[j]))) continue;
                int L = px[i];
                if (L == 1200) Put("RL_P_LEDGER_1200", xs[i] + Off, ys[j], 0, o.LayerLedger);
                else Put($"RL_P_LEDGER_{L:D4}", xs[i] + Off, ys[j], 90, o.LayerLedger);
            }
        for (int i = 0; i < xs.Length; i++)           // giang theo Y
            for (int j = 0; j < py.Count; j++)
            {
                if (!ok[i, j] || !ok[i, j + 1]) continue;
                if (!EdgeOk(new Pt(xs[i], ys[j]), new Pt(xs[i], ys[j + 1]))) continue;
                int L = py[j];
                if (L == 1200) Put("RL_P_LEDGER_1200", xs[i], ys[j] + L - Off, 270, o.LayerLedger);
                else Put($"RL_P_LEDGER_{L:D4}", xs[i], ys[j] + L - Off, 0, o.LayerLedger);
            }
        res.Bom["_NODES"] = res.Nodes; res.Bom.Remove("_NODES");
        return res;
    }
}
