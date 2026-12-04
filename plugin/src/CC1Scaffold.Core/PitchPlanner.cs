namespace CC1Scaffold.Core;

public record Bay(double Length, bool Ledger);

public enum EndMode { Auto, LedgerOnly }

/// <summary>Kieu bat dau rai: tu goc vung, doi xung o giua, hoac tu mot diem nguoi dung chon.</summary>
public enum StartMode { Corner, Center, Point }

public record AxisPlan(List<Bay> Bays, double Start, double Remainder, string Note);

public static class PitchPlanner
{
    public const int Unit = 300; // tat ca buoc deu la boi cua 300 mm

    /// <summary>
    /// Chia chieu dai <paramref name="width"/> thanh cac buoc cot lay tu <paramref name="allowed"/>,
    /// tong khong vuot width. Uu tien: it du nhat, roi it buoc nhat, roi nhieu buoc lon nhat.
    /// Buoc lon xep truoc, buoc nho xep sau.
    /// </summary>
    public static (List<int> Pitches, double Remainder) Fill(double width, IEnumerable<int> allowed)
    {
        var opts = allowed.Distinct().OrderByDescending(x => x).ToList();
        if (opts.Count == 0 || opts.Any(o => o <= 0 || o % Unit != 0))
            throw new ArgumentException($"Buoc cot phai la boi so cua {Unit} mm.");
        int total = (int)Math.Floor((width + Geo.Eps) / Unit);
        if (total <= 0) return (new List<int>(), width);

        // dp[u] = (so buoc, tong "diem phat" khi dung buoc nho) toi thieu de phu dung u don vi
        const int INF = int.MaxValue / 4;
        var cnt = new int[total + 1]; var pen = new int[total + 1]; var prev = new int[total + 1];
        for (int u = 1; u <= total; u++) { cnt[u] = INF; pen[u] = INF; }
        for (int u = 1; u <= total; u++)
            foreach (var o in opts)
            {
                int k = o / Unit; if (k > u || cnt[u - k] >= INF) continue;
                int c = cnt[u - k] + 1;
                int p = pen[u - k] + (opts[0] - o);   // phat khi khong dung buoc lon nhat
                if (c < cnt[u] || (c == cnt[u] && p < pen[u])) { cnt[u] = c; pen[u] = p; prev[u] = o; }
            }
        int best = total;
        while (best > 0 && cnt[best] >= INF) best--;       // co the khong phu het
        var list = new List<int>();
        for (int u = best; u > 0; u -= prev[u] / Unit) list.Add(prev[u]);
        list.Sort((a, b) => b.CompareTo(a));
        return (list, width - list.Sum());
    }

    /// <summary>Doc chuoi kieu "1200*4,900,600" thanh danh sach buoc.</summary>
    public static List<int> Parse(string text)
    {
        var r = new List<int>();
        foreach (var part in text.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries))
        {
            var t = part.Split('*', 'x', 'X');
            int v = int.Parse(t[0]); int n = t.Length > 1 ? int.Parse(t[1]) : 1;
            for (int i = 0; i < n; i++) r.Add(v);
        }
        return r;
    }

    /// <summary>
    /// Chia mot phuong cua vung: cay chong dau/cuoi cach mep <paramref name="edge"/>.
    /// Phan giua dung buoc dien hinh (<paramref name="typical"/>), cac buoc cuoi dung giang NHO HON buoc dien hinh cho khop.
    /// Neu khong khop duoc (Auto) thi bo mot tay giang o cac buoc cuoi: hai cay chong van co nhung khong co giang,
    /// khoang bo nho hon buoc dien hinh. Cay chong ngoai cung LUON co giang noi voi cay ke ben (khoang bo lui vao mot buoc).
    /// start: Corner = tu mep dau; Center = doi xung (buoc dien hinh o giua, buoc cuoi chia 2 dau);
    ///        Point  = cay chong dat dung tai <paramref name="point"/> (khoang cach tu mep dau), rai ra hai phia.
    /// </summary>
    public static AxisPlan PlanAxis(double width, int typical, IEnumerable<int> pieces, double edge, EndMode mode,
                                    StartMode start = StartMode.Corner, double? point = null)
    {
        var pcs = pieces.Where(p => p <= typical).Concat(new[] { typical }).Distinct().ToList();
        double U = width - 2 * edge;
        if (U < Geo.Eps) return new AxisPlan(new List<Bay>(), Math.Max(width / 2, 0), 0, "Vung hep: chi dat mot hang cay chong o giua.");

        if (start == StartMode.Point && point.HasValue)
        {
            double p = Math.Clamp(point.Value, edge, width - edge);
            var r = Segment(width - edge - p, typical, pcs, mode);          // phia sau diem
            var l = Segment(p - edge, typical, pcs, mode);                  // phia truoc diem
            var bays = Enumerable.Reverse(l.Bays).Concat(r.Bays).ToList();
            double first = p - l.Bays.Sum(x => x.Length);
            string note = $"tu diem {p:0}: [truoc] {l.Note} | [sau] {r.Note}";
            return new AxisPlan(bays, first, l.Remainder + r.Remainder, note);
        }

        var seg = Segment(U, typical, pcs, mode);
        var res = seg.Bays;
        if (start == StartMode.Center) res = Symmetric(res, typical);
        return new AxisPlan(res, edge, seg.Remainder, seg.Note + (start == StartMode.Center ? " (doi xung)" : ""));
    }

    sealed record Seg(List<Bay> Bays, double Remainder, string Note);

    /// <summary>Lap day doan dai U: buoc dien hinh truoc, giang nho hon sau; neu khong khit thi bo 1 tay giang.</summary>
    static Seg Segment(double U, int typical, List<int> pcs, EndMode mode)
    {
        if (U < Geo.Eps) return new Seg(new List<Bay>(), 0, "-");
        var (fill, rem) = Fill(U, pcs);
        if (rem <= Geo.Eps)
            return new Seg(fill.Select(x => new Bay(x, true)).ToList(), 0, Describe(fill, 0));

        if (mode == EndMode.Auto)
        {
            double m = U - Unit * Math.Floor((U + Geo.Eps) / Unit);                // du khi chia cho 300
            double s = m + Unit * Math.Floor((typical - m - 1e-6) / Unit);          // s lon nhat < typical
            // luot 1: can ca 2 dau mut deu co giang (it nhat 2 giang) va khoang bo >= 300; luot 2: chi can dau cuoi co giang
            for (int pass = 1; pass <= 2; pass++)
                for (double g = s; g > Geo.Eps; g -= Unit)
                {
                    if (pass == 1 && g < Unit) break;
                    var (f2, r2) = Fill(U - g, pcs);
                    if (r2 > Geo.Eps || f2.Count < (pass == 1 ? 2 : 1)) continue;
                    var bays = f2.Select(x => new Bay(x, true)).ToList();
                    bays.Insert(bays.Count - 1, new Bay(g, false));    // khoang bo lui vao 1 buoc: cay chong cuoi luon co giang
                    return new Seg(bays, 0, Describe(f2, g));
                }
        }
        return new Seg(fill.Select(x => new Bay(x, true)).ToList(), rem, Describe(fill, 0) + $" (con du {rem:0} mm)");
    }

    /// <summary>Doi xung: buoc dien hinh o giua, cac buoc khac chia xen ke ra hai dau (nho nam ngoai cung).</summary>
    static List<Bay> Symmetric(List<Bay> bays, int typical)
    {
        var gap = bays.FirstOrDefault(b => !b.Ledger);
        var led = bays.Where(b => b.Ledger).ToList();
        var typ = led.Where(b => Math.Abs(b.Length - typical) < 0.5).ToList();
        var oth = led.Where(b => Math.Abs(b.Length - typical) >= 0.5).OrderByDescending(b => b.Length).ToList();
        var left = new List<Bay>(); var right = new List<Bay>();           // trong -> ngoai
        for (int i = 0; i < oth.Count; i++) (i % 2 == 0 ? left : right).Add(oth[i]);
        if (gap != null)
        {
            // khoang bo di cung phia co it buoc cuoi hon, lui vao 1 buoc so voi mep (mep luon co giang)
            var side = right.Count <= left.Count ? right : left;
            if (side.Count == 0 && typ.Count > 0) { side.Add(typ[^1]); typ.RemoveAt(typ.Count - 1); }
            if (side.Count > 0) side.Insert(side.Count - 1, gap);
            else typ.Add(gap);
        }
        left.Reverse();
        return left.Concat(typ).Concat(right).ToList();
    }

    static string Describe(List<int> fill, double gap)
    {
        var parts = fill.GroupBy(x => x).OrderByDescending(g => g.Key).Select(g => $"{g.Key}x{g.Count()}").ToList();
        if (gap > 0) parts.Add($"bo giang {gap:0}");
        return string.Join(" + ", parts);
    }
}
