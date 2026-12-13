namespace CC1Scaffold.Core;

/// <summary>
/// Luoi cay chong (toa do cuc bo da xoay ve truc luoi). Dung chung cho thong ke vat tu, kiem tra chiu luc va kich thuoc.
/// Lap tu ket qua CC1MB, hoac doc lai tu ban ve (nut + giang da ve, ke ca khi nguoi dung da sua tay).
/// </summary>
public class GridModel
{
    public double AngleDeg { get; }
    public double[] Xs { get; }
    public double[] Ys { get; }
    public bool[,] Node { get; }
    public bool[,] LedX { get; }   // giang giua (i,j)-(i+1,j)
    public bool[,] LedY { get; }   // giang giua (i,j)-(i,j+1)
    public int Nx => Xs.Length;
    public int Ny => Ys.Length;

    public GridModel(double angleDeg, double[] xs, double[] ys)
    {
        AngleDeg = angleDeg; Xs = xs; Ys = ys;
        Node = new bool[xs.Length, ys.Length];
        LedX = new bool[Math.Max(xs.Length - 1, 0), ys.Length];
        LedY = new bool[xs.Length, Math.Max(ys.Length - 1, 0)];
    }

    public Pt World(int i, int j) => new Pt(Xs[i], Ys[j]).Rotate(AngleDeg);
    public double BayX(int i) => Xs[i + 1] - Xs[i];
    public double BayY(int j) => Ys[j + 1] - Ys[j];

    public IEnumerable<(int I, int J)> Nodes()
    {
        for (int i = 0; i < Nx; i++) for (int j = 0; j < Ny; j++) if (Node[i, j]) yield return (i, j);
    }
    public int NodeCount => Nodes().Count();

    /// <summary>Doan giang ngang (toa do the gioi, tam nut den tam nut).</summary>
    public IEnumerable<(Pt A, Pt B)> LedgerSegments()
    {
        for (int j = 0; j < Ny; j++) for (int i = 0; i + 1 < Nx; i++) if (LedX[i, j]) yield return (World(i, j), World(i + 1, j));
        for (int i = 0; i < Nx; i++) for (int j = 0; j + 1 < Ny; j++) if (LedY[i, j]) yield return (World(i, j), World(i, j + 1));
    }

    /// <summary>Chuoi gon de luu vao ban ve (XRecord): goc|xs|ys|nut|giangX|giangY.</summary>
    public string Serialize()
    {
        var ci = System.Globalization.CultureInfo.InvariantCulture;
        string Bits(bool[,] a) { var sb = new System.Text.StringBuilder(); for (int i = 0; i < a.GetLength(0); i++) for (int j = 0; j < a.GetLength(1); j++) sb.Append(a[i, j] ? '1' : '0'); return sb.ToString(); }
        return string.Join("|", AngleDeg.ToString("R", ci), string.Join(",", Xs.Select(x => x.ToString("0.###", ci))), string.Join(",", Ys.Select(x => x.ToString("0.###", ci))), Bits(Node), Bits(LedX), Bits(LedY));
    }

    public static GridModel Deserialize(string s)
    {
        var ci = System.Globalization.CultureInfo.InvariantCulture;
        var p = s.Split('|');
        double[] Arr(string t) => t.Length == 0 ? Array.Empty<double>() : t.Split(',').Select(x => double.Parse(x, ci)).ToArray();
        var g = new GridModel(double.Parse(p[0], ci), Arr(p[1]), Arr(p[2]));
        void Fill(bool[,] a, string bits) { int k = 0; for (int i = 0; i < a.GetLength(0); i++) for (int j = 0; j < a.GetLength(1); j++) a[i, j] = k < bits.Length && bits[k++] == '1'; }
        Fill(g.Node, p[3]); Fill(g.LedX, p[4]); Fill(g.LedY, p[5]);
        return g;
    }

    /// <summary>Dat lai giang ngang theo nut: giang co khi 2 nut ke nhau deu co va chieu dai nhip co trong thu vien.</summary>
    public void RebuildLedgers(IEnumerable<int> ledgerLengths)
    {
        var lens = ledgerLengths.ToHashSet();
        bool Ok(double L) => lens.Contains((int)Math.Round(L));
        for (int i = 0; i + 1 < Nx; i++) for (int j = 0; j < Ny; j++) LedX[i, j] = Node[i, j] && Node[i + 1, j] && Ok(BayX(i));
        for (int i = 0; i < Nx; i++) for (int j = 0; j + 1 < Ny; j++) LedY[i, j] = Node[i, j] && Node[i, j + 1] && Ok(BayY(j));
    }

    /// <summary>Nut gan diem the gioi nhat (trong pham vi tol); null neu khong co.</summary>
    public (int I, int J)? Nearest(Pt world, double tol, bool onlyExisting)
    {
        var q = world.Rotate(-AngleDeg); (int, int)? best = null; double bd = tol;
        for (int i = 0; i < Nx; i++) for (int j = 0; j < Ny; j++)
        {
            if (onlyExisting && !Node[i, j]) continue;
            double d = Math.Sqrt((Xs[i] - q.X) * (Xs[i] - q.X) + (Ys[j] - q.Y) * (Ys[j] - q.Y));
            if (d <= bd) { bd = d; best = (i, j); }
        }
        return best;
    }

    /// <summary>So giang ngang tren mat bang theo chieu dai (mm, lam tron).</summary>
    public SortedDictionary<int, int> LedgerCounts()
    {
        var d = new SortedDictionary<int, int>();
        for (int i = 0; i < Nx - 1; i++) for (int j = 0; j < Ny; j++) if (LedX[i, j]) Inc(d, (int)Math.Round(BayX(i)));
        for (int i = 0; i < Nx; i++) for (int j = 0; j < Ny - 1; j++) if (LedY[i, j]) Inc(d, (int)Math.Round(BayY(j)));
        return d;
    }
    static void Inc(SortedDictionary<int, int> d, int k) => d[k] = d.GetValueOrDefault(k) + 1;

    /// <summary>
    /// Doc luoi tu toa do nut tren ban ve. Nut duoc gom vao hang/cot theo toa do da xoay (sai so <paramref name="tol"/>).
    /// ledgerMids: tam cac block giang tren ban ve; neu null thi coi moi khoang giua 2 nut ke nhau co chieu dai trong
    /// <paramref name="ledgerLengths"/> la co giang.
    /// </summary>
    public static GridModel FromNodes(IReadOnlyList<Pt> nodes, double angleDeg, IReadOnlyList<Pt>? ledgerMids, IEnumerable<int> ledgerLengths, double tol = 60)
    {
        var loc = nodes.Select(p => p.Rotate(-angleDeg)).ToList();
        double[] Cluster(IEnumerable<double> v)
        {
            var s = v.OrderBy(x => x).ToList(); var r = new List<(double Sum, int N)>();
            foreach (var x in s)
                if (r.Count > 0 && x - r[^1].Sum / r[^1].N <= tol) r[^1] = (r[^1].Sum + x, r[^1].N + 1);
                else r.Add((x, 1));
            return r.Select(t => Math.Round(t.Sum / t.N, 1)).ToArray();
        }
        var xs = Cluster(loc.Select(p => p.X)); var ys = Cluster(loc.Select(p => p.Y));
        var g = new GridModel(angleDeg, xs, ys);
        int Idx(double[] a, double v) { int b = 0; for (int k = 1; k < a.Length; k++) if (Math.Abs(a[k] - v) < Math.Abs(a[b] - v)) b = k; return b; }
        foreach (var p in loc) g.Node[Idx(xs, p.X), Idx(ys, p.Y)] = true;
        var lens = ledgerLengths.ToHashSet();
        var mids = ledgerMids?.Select(p => p.Rotate(-angleDeg)).ToList();
        bool Has(Pt a, Pt b)
        {
            double L = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
            if (mids == null) return lens.Any(l => Math.Abs(l - L) <= 15);
            var m = new Pt((a.X + b.X) / 2, (a.Y + b.Y) / 2);
            return mids.Any(q => Math.Abs(q.X - m.X) <= 120 && Math.Abs(q.Y - m.Y) <= 120);
        }
        for (int j = 0; j < g.Ny; j++)
        {
            int last = -1;
            for (int i = 0; i < g.Nx; i++)
            {
                if (!g.Node[i, j]) continue;
                if (last >= 0 && i == last + 1 && Has(new Pt(xs[last], ys[j]), new Pt(xs[i], ys[j]))) g.LedX[last, j] = true;
                last = i;
            }
        }
        for (int i = 0; i < g.Nx; i++)
        {
            int last = -1;
            for (int j = 0; j < g.Ny; j++)
            {
                if (!g.Node[i, j]) continue;
                if (last >= 0 && j == last + 1 && Has(new Pt(xs[i], ys[last]), new Pt(xs[i], ys[j]))) g.LedY[i, last] = true;
                last = j;
            }
        }
        return g;
    }

    /// <summary>
    /// Dien chiu tai cua nut (i,j) trong toa do cuc bo: [x0,x1] x [y0,y1]. Moi phia lay nua khoang toi nut ke ben;
    /// phia khong co nut ke ben (bien) lay <paramref name="edge"/>.
    /// </summary>
    public (double X0, double X1, double Y0, double Y1) Tributary(int i, int j, double edge)
    {
        double Left() { for (int k = i - 1; k >= 0; k--) if (Node[k, j]) return (Xs[i] - Xs[k]) / 2; return edge; }
        double Right() { for (int k = i + 1; k < Nx; k++) if (Node[k, j]) return (Xs[k] - Xs[i]) / 2; return edge; }
        double Down() { for (int k = j - 1; k >= 0; k--) if (Node[i, k]) return (Ys[j] - Ys[k]) / 2; return edge; }
        double Up() { for (int k = j + 1; k < Ny; k++) if (Node[i, k]) return (Ys[k] - Ys[j]) / 2; return edge; }
        return (Xs[i] - Left(), Xs[i] + Right(), Ys[j] - Down(), Ys[j] + Up());
    }

    /// <summary>Vung van khuon (m2): hop cac o 4 chan + phan nhon ra <paramref name="overhang"/> quanh cay chong bien. Tinh bang luoi 50 mm.</summary>
    public double FormworkArea(double overhang)
    {
        var rects = new List<(double X0, double X1, double Y0, double Y1)>();
        foreach (var (i, j) in Nodes()) rects.Add(Tributary(i, j, overhang));
        return RasterArea(rects) / 1e6;
    }

    internal static double RasterArea(List<(double X0, double X1, double Y0, double Y1)> rects, double step = 50)
    {
        if (rects.Count == 0) return 0;
        double x0 = rects.Min(r => r.X0), y0 = rects.Min(r => r.Y0);
        int nx = (int)Math.Ceiling((rects.Max(r => r.X1) - x0) / step), ny = (int)Math.Ceiling((rects.Max(r => r.Y1) - y0) / step);
        var on = new bool[nx + 1, ny + 1];
        foreach (var r in rects)
            for (int a = (int)Math.Round((r.X0 - x0) / step); a < (int)Math.Round((r.X1 - x0) / step); a++)
                for (int b = (int)Math.Round((r.Y0 - y0) / step); b < (int)Math.Round((r.Y1 - y0) / step); b++) on[a, b] = true;
        int c = 0; foreach (var v in on) if (v) c++;
        return c * step * step;
    }
}
