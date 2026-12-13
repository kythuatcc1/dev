namespace CC1Scaffold.Core;

public record Bay(double Length, bool Ledger);

public enum EndMode { Auto, LedgerOnly }

/// <summary>Kieu bat dau rai: tu goc vung, doi xung o giua, hoac tu mot diem nguoi dung chon.</summary>
public enum StartMode { Corner, Center, Point }

public record AxisPlan(List<Bay> Bays, double Start, double Remainder, string Note);

public static class PitchPlanner
{
    // Don vi luoi buoc: Ringlock 300 (600/900/1200), giao nem 400 (800/1200). Dat bang UseUnit() trong pham vi mot lan rai.
    [ThreadStatic] static int _unit;
    public static int Unit => _unit == 0 ? 300 : _unit;
    public static IDisposable UseUnit(int unit) { int old = _unit; _unit = unit; return new Restore(() => _unit = old); }
    sealed class Restore : IDisposable { readonly Action _a; public Restore(Action a) => _a = a; public void Dispose() => _a(); }
    public static int Gcd(IEnumerable<int> xs) { int g = 0; foreach (var x in xs) { int a = g, b = x; while (b != 0) (a, b) = (b, a % b); g = a; } return g; }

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
                                    StartMode start = StartMode.Corner, double? point = null,
                                    IEnumerable<(double A, double B)>? zones = null, double minGap = 600)
    {
        var zl = (zones ?? Enumerable.Empty<(double A, double B)>()).ToList();
        // thu lan luot: day du rang buoc cot -> chi cam cot hep -> khong rang buoc cot (nut sat cot van bi loai o buoc 2D)
        for (int relax = 0; relax <= 2; relax++)
        {
            var dp = TryDp(width, typical, pieces, edge, start, point, zl, minGap, relax, mode == EndMode.Auto);
            if (dp != null) return dp with { Note = dp.Note + (relax > 0 ? " (noi long rang buoc quanh cot)" : "") };
        }
        if (mode == EndMode.LedgerOnly && zl.Count == 0) return PlanAxisLegacy(width, typical, pieces, edge, mode, start, point, zl);
        double U = width - 2 * edge;
        return new AxisPlan(new List<Bay>(), edge, Math.Max(U, 0),
            "khong chia duoc theo buoc cho phep (moi khoang cay chong phai >= " + minGap + " mm)");
    }

    static AxisPlan? TryDp(double width, int typical, IEnumerable<int> pieces, double edge, StartMode start, double? point, List<(double A, double B)> zones, double minGap, int relax, bool allowGap)
    {
        var pcs = pieces.Where(p => p <= typical).Concat(new[] { typical }).Distinct().OrderByDescending(x => x).ToList();
        double lo = edge, hi = width - edge, U = hi - lo;
        if (U < Geo.Eps) return null;
        // vung cam: chi cac cot "bac cau duoc" (rong + 2 khoang cach <= buoc dien hinh); cot rong hon thi de luoi vao trong, nut sat cot bi loai
        var forbid = new List<(double A, double B)>(); var wideZ = new List<(double A, double B)>();
        foreach (var z in relax >= 2 ? new List<(double A, double B)>() : zones)
        {
            if (z.B - z.A > typical + Geo.Eps) { if (relax == 0 && z.B > lo + Geo.Eps && z.A < hi - Geo.Eps) wideZ.Add((z.A - lo, z.B - lo)); continue; }
            if (z.B <= lo + Geo.Eps || z.A >= hi - Geo.Eps) continue;
            if ((lo > z.A + Geo.Eps && lo < z.B - Geo.Eps) || (hi > z.A + Geo.Eps && hi < z.B - Geo.Eps)) continue;
            forbid.Add((z.A - lo, z.B - lo));
        }
        List<Bay>? bays;
        string tag = "";
        if (start == StartMode.Point && point.HasValue)
        {
            double p = Math.Clamp(point.Value, lo, hi) - lo;
            if (forbid.Any(f => p > f.A + Geo.Eps && p < f.B - Geo.Eps)) return null;
            List<Bay>? left = new(), right = new();
            if (p > Geo.Eps)
            {
                var fl = forbid.Select(f => (p - f.B, p - f.A)).Where(f => f.Item2 > 0 && f.Item1 < p).ToList();
                var wl = wideZ.Select(f => (p - f.B, p - f.A)).Where(f => f.Item2 > 0 && f.Item1 < p).ToList();
                left = SolveDp(p, typical, pcs, fl, wl, 0, null, minGap, allowGap);
                if (left == null) return null;
                left.Reverse();
            }
            if (U - p > Geo.Eps)
            {
                var fr = forbid.Select(f => (f.A - p, f.B - p)).Where(f => f.Item2 > 0 && f.Item1 < U - p).ToList();
                var wr = wideZ.Select(f => (f.A - p, f.B - p)).Where(f => f.Item2 > 0 && f.Item1 < U - p).ToList();
                right = SolveDp(U - p, typical, pcs, fr, wr, 0, null, minGap, allowGap);
                if (right == null) return null;
            }
            bays = left.Concat(right).ToList();
            tag = $"tu diem {p + lo:0}: ";
        }
        else
        {
            bays = SolveDp(U, typical, pcs, forbid, wideZ, start == StartMode.Center ? 1 : 0, null, minGap, allowGap);
            if (bays == null) return null;
            if (start == StartMode.Center) tag = "doi xung: ";
        }
        return new AxisPlan(bays, lo, 0, tag + DescribeBays(bays));
    }

    static string DescribeBays(List<Bay> bays)
    {
        var parts = new List<string>(); int i = 0;
        while (i < bays.Count)
        {
            int j = i; while (j < bays.Count && bays[j].Ledger == bays[i].Ledger && Math.Abs(bays[j].Length - bays[i].Length) < 0.5) j++;
            parts.Add(bays[i].Ledger ? $"{bays[i].Length:0}x{j - i}" : $"bo giang {bays[i].Length:0}");
            i = j;
        }
        return string.Join(" + ", parts);
    }

    static AxisPlan PlanAxisLegacy(double width, int typical, IEnumerable<int> pieces, double edge, EndMode mode,
                                    StartMode start, double? point, List<(double A, double B)> zones)
    {
        var pcs = pieces.Where(p => p <= typical).Concat(new[] { typical }).Distinct().ToList();
        double lo = edge, hi = width - edge;
        if (hi - lo < Geo.Eps) return new AxisPlan(new List<Bay>(), Math.Max(width / 2, 0), 0, "Vung hep: chi dat mot hang cay chong o giua.");

        // ---- cac "vung cam" (cot/vach): 2 hang cay chong phai nam o hai dau vung, cach mep cot dung khoang quy dinh ----
        var zs = new List<(double A, double B, bool IsPoint)>();
        foreach (var z in zones)
        {
            if (z.B <= lo || z.A >= hi) continue;
            zs.Add((Math.Max(z.A, lo), Math.Min(z.B, hi), false));
        }
        var notes = new List<string>();
        for (int iter = 0; iter < 8; iter++)
        {
            zs = Merge(zs);
            bool changed = false;
            for (int k = 0; k < zs.Count; k++)
            {
                var z = zs[k]; double len = z.B - z.A;
                double need = Math.Max(2 * Unit, Math.Ceiling((len - Geo.Eps) / Unit) * Unit);   // boi cua 300, >= 600
                if (Math.Abs(need - len) <= Geo.Eps) continue;
                double d = need - len, a2 = z.A, b2 = z.B + d;
                if (b2 > hi) { b2 = hi; a2 = hi - need; }
                if (a2 < lo) { a2 = lo; b2 = Math.Min(hi, lo + need); }
                zs[k] = (a2, b2, false); changed = true;
            }
            if (!changed) break;
        }
        if (start == StartMode.Point && point.HasValue)
        {
            double p = Math.Clamp(point.Value, lo, hi);
            if (zs.Any(z => p > z.A + Geo.Eps && p < z.B - Geo.Eps)) notes.Add("diem chon nam trong vung gan cot, bo qua");
            else { zs.Add((p, p, true)); zs.Sort((x, y) => x.A.CompareTo(y.A)); }
        }

        // ---- noi cac doan: [doan tu do][vung cot][doan tu do]... ----
        var bays = new List<Bay>(); var desc = new List<string>(); double rem = 0; double cur = lo;
        void Span(double from, double to, bool endsAtPoint)
        {
            double L = to - from; if (L < Geo.Eps) return;
            var sg = Segment(L, typical, pcs, mode);
            var sb = sg.Bays;
            if (endsAtPoint) { sb = Enumerable.Reverse(sb).ToList(); }
            else if (start == StartMode.Center) sb = Symmetric(sb, typical);
            bays.AddRange(sb);
            if (sg.Remainder > Geo.Eps) { rem += sg.Remainder; if (to < hi - Geo.Eps && sg.Remainder >= 2 * Unit) bays.Add(new Bay(sg.Remainder, false)); }   // giu dung vi tri cac hang cay chong phia sau
            desc.Add(sg.Note);
        }
        foreach (var z in zs)
        {
            Span(cur, z.A, z.IsPoint);
            if (!z.IsPoint)
            {
                var zb = Segment(z.B - z.A, typical, pcs, EndMode.LedgerOnly);       // vung cot: chia tron bang giang
                bays.AddRange(zb.Bays);
                if (zb.Remainder > Geo.Eps) { bays.Add(new Bay(zb.Remainder, false)); rem += zb.Remainder; }
                desc.Add($"[quanh cot {z.A:0}-{z.B:0}: {zb.Note}]");
            }
            cur = z.B;
        }
        Span(cur, hi, false);
        string note = string.Join(" | ", desc) + (notes.Count > 0 ? " (" + string.Join("; ", notes) + ")" : "")
                      + (start == StartMode.Center && zs.Count == 0 ? " (doi xung)" : "");
        return new AxisPlan(bays, lo, rem, note);
    }


    // =====================================================================================
    //  Quy hoach dong cho mot doan [0, L]: chon day buoc giang (600/900/1200 <= dien hinh) + toi da 1 khoang bo giang
    //  sao cho: it buoc nhat, uu tien buoc dien hinh, dau/cuoi luon co giang, khong co cay chong ROI VAO vung cam (a,b).
    //  pref: 0 = buoc nho dom ve cuoi doan (L); 1 = doi xung (buoc nho dom ra hai dau).
    // =====================================================================================
    static List<Bay>? SolveDp(double L, int typical, List<int> pcs, List<(double A, double B)> forbid, List<(double A, double B)> wide, int pref, double? mustPost, double minGap, bool allowGap)
    {
        double m = L - Unit * Math.Floor((L + Geo.Eps) / Unit);
        if (m > Unit - Geo.Eps || m < Geo.Eps) m = 0;
        var gaps = new List<double?>();
        if (m == 0) gaps.Add(null);                                          // chia khit bang giang, khong can bo giang
        if (allowGap)
            for (double g = m == 0 ? Unit : m; g < typical - Geo.Eps; g += Unit)  // hoac bo 1 tay giang: g = m + 300j, khong nho hon minGap
                if (g >= Math.Max(minGap, Unit) - Geo.Eps) gaps.Add(g);

        List<Bay>? best = null; double bestCost = double.MaxValue;
        foreach (var g in gaps)
        {
            var r = SolveDpFixedGap(L, typical, pcs, forbid, wide, pref, mustPost, g, out double cost);
            if (r != null && cost < bestCost) { best = r; bestCost = cost; }
        }
        return best;
    }

    static List<Bay>? SolveDpFixedGap(double L, int typical, List<int> pcs, List<(double A, double B)> forbid, List<(double A, double B)> wide, int pref, double? mustPost, double? gap, out double cost)
    {
        cost = double.MaxValue;
        double g = gap ?? 0;
        double ku = (L - g) / Unit; int K = (int)Math.Round(ku);
        if (Math.Abs(ku - K) > 1e-6 || K < 0) return null;
        if (K == 0 && gap == null) return null;
        int S = gap.HasValue ? 2 : 1;
        double Pos(int k, int u) => Unit * k + (u == 1 ? g : 0);
        bool Allowed(double x) => !forbid.Any(f => x > f.A + Geo.Eps && x < f.B - Geo.Eps);
        // cot rong hon buoc dien hinh: bat buoc co hang cay chong o vi tri luoi <= mep truoc va >= mep sau (khong cho giang "nhay qua")
        var must = new List<(double P, int U)>();
        foreach (var w in wide)
            for (int u = 0; u < S; u++)
            {
                double sh = u == 1 ? g : 0;
                must.Add((sh + Unit * Math.Floor((w.A - sh + Geo.Eps) / Unit), u));
                must.Add((sh + Unit * Math.Ceiling((w.B - sh - Geo.Eps) / Unit), u));
            }
        bool Crosses(double x1, double x2, int u1, int u2)
        {
            if (mustPost.HasValue && x1 < mustPost.Value - Geo.Eps && x2 > mustPost.Value + Geo.Eps) return true;
            foreach (var (mp, mu) in must)
                if ((mu == u1 || mu == u2) && x1 < mp - Geo.Eps && x2 > mp + Geo.Eps) return true;
            return false;
        }
        double W(double x1, double x2)                                      // trong so vi tri cho buoc khong dien hinh (0..1)
        {
            double c = (x1 + x2) / 2;
            return pref == 1 ? 1 - Math.Abs(c - L / 2) / (L / 2) : (L - c) / L;
        }
        var best = new double[K + 1, S]; var prev = new (int K, int U, int Len)[K + 1, S];
        for (int k = 0; k <= K; k++) for (int u = 0; u < S; u++) best[k, u] = double.MaxValue;
        if (!Allowed(0)) return null;
        best[0, 0] = 0;
        for (int k = 0; k <= K; k++)
            for (int u = 0; u < S; u++)
            {
                double cur = best[k, u]; if (cur == double.MaxValue) continue;
                double x1 = Pos(k, u);
                foreach (var Lp in pcs)
                {
                    int k2 = k + Lp / Unit; if (k2 > K) continue;
                    double x2 = Pos(k2, u);
                    if (!Allowed(x2) || Crosses(x1, x2, u, u)) continue;
                    double c = 1000 + (typical - Lp) * 0.5 + (Lp != typical ? 300 * W(x1, x2) : 0);
                    if (cur + c < best[k2, u]) { best[k2, u] = cur + c; prev[k2, u] = (k, u, Lp); }
                }
                if (gap.HasValue && u == 0 && k > 0 && k < K)              // khoang bo giang: khong o dau/cuoi
                {
                    double x2 = Pos(k, 1);
                    if (Allowed(x2) && !Crosses(x1, x2, 0, 1))
                    {
                        double c = 4000 + (typical - g) * 2 + 300 * W(x1, x2);
                        if (cur + c < best[k, 1]) { best[k, 1] = cur + c; prev[k, 1] = (k, 0, -1); }
                    }
                }
            }
        int endU = gap.HasValue ? 1 : 0;
        if (best[K, endU] == double.MaxValue) return null;
        cost = best[K, endU];
        var rev = new List<Bay>(); int ck = K, cu = endU;
        while (ck > 0 || cu > 0)
        {
            var (pk, pu, len) = prev[ck, cu];
            rev.Add(len < 0 ? new Bay(g, false) : new Bay(len, true));
            ck = pk; cu = pu;
        }
        rev.Reverse();
        return rev;
    }

    static List<(double A, double B, bool IsPoint)> Merge(List<(double A, double B, bool IsPoint)> zs)
    {
        var r = new List<(double A, double B, bool IsPoint)>();
        foreach (var z in zs.OrderBy(z => z.A))
        {
            if (r.Count > 0 && z.A <= r[^1].B + Geo.Eps) r[^1] = (r[^1].A, Math.Max(r[^1].B, z.B), false);
            else r.Add(z);
        }
        return r;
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
