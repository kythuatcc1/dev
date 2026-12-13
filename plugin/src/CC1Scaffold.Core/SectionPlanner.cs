namespace CC1Scaffold.Core;

public record SectionOptions
{
    public double SoffitHeight { get; init; } = 3500;      // cao do day van so voi nen (mm)
    public double SlabThickness { get; init; } = 200;      // chieu day san be tong
    public int MaxLedgerStep { get; init; } = 1500;        // khoang cach lon nhat giua 2 tang giang (boi cua 500)
    public bool Wedge { get; init; } = false;              // false: Ringlock, true: giao nem
    public int BraceEvery { get; init; } = 3;               // giang cheo moi N nhip (0 = khong)
    public bool PrimaryPerpendicular { get; init; } = false; // xa go chinh vuong goc duong cat (hien thanh o vuong)
    public double PrimaryW { get; init; } = 50;
    public double PrimaryH { get; init; } = 100;
    public double SecondaryW { get; init; } = 50;
    public double SecondaryH { get; init; } = 100;
    public double SecondarySpacing { get; init; } = 300;
    public double PlyThickness { get; init; } = 18;
    public double Overhang { get; init; } = 300;           // van/xa go nhon ra ngoai cay chong ngoai cung
    public double PreferredBaseExt { get; init; } = 200;    // e1: cao cot tu de jack
    public double PreferredHeadIns { get; init; } = 275;
    public double MaxTopExt { get; init; } = 650;          // doan dau jack tu giang tren cung toi da (uu tien khi chon cot)    // e2: do cam dau jack vao cot
    public bool Notes { get; init; } = true;                // ghi chu co duong dan ben phai
    public bool HeightDim { get; init; } = true;            // kich thuoc cao do day van
}

/// <summary>Cau hinh chieu cao dung chung cho toan he (dung cho mat cat va thong ke).</summary>
public record VerticalConfig(List<int> Posts, double BaseExt, double HeadInsert, List<int> LedgerNodes, double PlateTop, double HeadY)
{
    public int PostStack => Posts.Sum();
    public int NodeCount => PostStack / 500;
}

public record Rect(double X0, double Y0, double X1, double Y1, string Layer, string Kind);
public record Seg(double X0, double Y0, double X1, double Y1, string Layer, string Kind = "");
public record Label(double X, double Y, string Text, string Layer);
public record DimSpec(double X0, double Y0, double X1, double Y1, double Offset, bool Vertical, string Layer);

public class SectionResult
{
    public VerticalConfig Config { get; init; } = null!;
    public List<Placement> Placements { get; } = new();
    public List<Rect> Rects { get; } = new();
    public List<Seg> Lines { get; } = new();
    public List<Label> Labels { get; } = new();
    public List<DimSpec> Dims { get; } = new();
    public SortedDictionary<string, int> Bom { get; } = new();
    public List<string> Warnings { get; } = new();
    internal void Put(string b, double x, double y, string layer) { Placements.Add(new Placement(b, x, y, 0, layer)); Bom[b] = Bom.GetValueOrDefault(b) + 1; }
}

public static class VerticalSolver
{
    public const double HeadHeight = 564;         // RL_E_HEADJACK_A
    public const double BaseExtMin = 50, BaseExtMax = 300, HeadInsMin = 50, HeadInsMax = 350;

    /// <summary>Chon tong chieu dai cot S (boi cua 500, &gt;= 1000), do chinh jack chan e1 va jack dau e2 sao cho
    /// dinh ban dau jack = plateTop. Cong thuc: plateTop = e1 + S - e2 + 564.</summary>
    public static VerticalConfig Solve(double plateTop, SectionOptions o, out string? error, double headHeight = HeadHeight)
    {
        error = null;
        double bestScore = double.MaxValue; int bestS = 0; double bestE1 = 0, bestE2 = 0;
        for (int S = 1000; S <= 30000; S += 500)
        {
            double delta = plateTop - headHeight - S;                       // = e1 - e2
            if (delta < BaseExtMin - HeadInsMax - 1e-6 || delta > BaseExtMax - HeadInsMin + 1e-6) continue;
            for (double e1 = BaseExtMin; e1 <= BaseExtMax + 1e-6; e1 += 25)
            {
                double e2 = e1 - delta;
                if (e2 < HeadInsMin - 1e-6 || e2 > HeadInsMax + 1e-6) continue;
                double score = Math.Abs(e1 - o.PreferredBaseExt) + Math.Abs(e2 - o.PreferredHeadIns);
                // doan dau tu giang tren cung: a = head + 500 - noff - e2 (noff: tam nut dau tien tren chan cot)
                double aTop = headHeight + 500 - (o.Wedge ? 200 : 250) - e2;
                if (aTop > o.MaxTopExt) score += 10000 + (aTop - o.MaxTopExt);
                if (score < bestScore) { bestScore = score; bestS = S; bestE1 = e1; bestE2 = e2; }
            }
        }
        if (bestS == 0)
        {
            error = $"Khong chon duoc cot/jack cho chieu cao dinh dau jack {plateTop:0} mm (can >= {1000 + headHeight + BaseExtMin - HeadInsMax:0}).";
            return new VerticalConfig(new List<int>(), 0, 0, new List<int>(), plateTop, 0);
        }
        var posts = new List<int>(); int rem = bestS;
        while (rem > 0)
        {   // to hop tu lon den nho: chon cot lon nhat sao cho phan con lai bang 0 hoac >= 1000
            int take = new[] { 2500, 2000, 1500, 1000 }.First(c => c <= rem && (rem - c == 0 || rem - c >= 1000));
            posts.Add(take); rem -= take;
        }
        int K = bestS / 500 - 1, step = Math.Max(1, o.MaxLedgerStep / 500);
        var nodes = new List<int> { 0 };
        for (int k = step; k < K; k += step) nodes.Add(k);
        if (nodes[^1] != K) nodes.Add(K);
        double headY = bestE1 + bestS - bestE2;
        return new VerticalConfig(posts, bestE1, bestE2, nodes, plateTop, headY);
    }
}

public static class SectionPlanner
{
    static string LCol => CC1Layers.Current.VatTu.Name; static string LLed => LCol; static string LJack => LCol; static string LBrace => LCol; static string LForm => LCol;
    static string LSlab => CC1Layers.Current.NetThay.Name; static string LGnd => LSlab; static string LDim => CC1Layers.Current.NetManh.Name;
    public const double SetBraceOffset = 113;   // RL_E_BRACE_SET (cheo 1200) lech 113 so voi 900/600

    public static string? RingBrace(int L) => L switch { 600 => "RL_E_BRACE_600", 900 => "RL_E_BRACE_900", 1200 => "RL_E_BRACE_SET", _ => null };

    /// <param name="postT">vi tri cac cay chong tren duong cat, da sap xep</param>
    /// <param name="bayHasLedger">bayHasLedger[i]: giang giua postT[i] va postT[i+1] ton tai</param>
    public static SectionResult Plan(IReadOnlyList<double> postT, IReadOnlyList<bool> bayHasLedger, SectionOptions o)
    {
        double plateTop = o.SoffitHeight - o.PrimaryH - o.SecondaryH;
        double headH = o.Wedge ? 551 : VerticalSolver.HeadHeight;
        var cfg = VerticalSolver.Solve(plateTop, o, out var err, headH);
        var r = new SectionResult { Config = cfg };
        if (err != null) { r.Warnings.Add(err); return r; }
        if (postT.Count == 0) { r.Warnings.Add("Duong cat khong di qua cay chong nao."); return r; }
        double x0 = postT[0], x1 = postT[^1];
        double nodeY0 = cfg.BaseExt + (o.Wedge ? 200 : 250);       // day tam nut dau tien (nem: day cup; ringlock: tam rosette)
        double Ny(int k) => nodeY0 + 500 * k;

        // ---- cot, jack, dau ----
        foreach (var x in postT)
        {
            if (o.Wedge)
            {
                r.Put("NEM_E_BASEJACK", x, 0, LJack);
                r.Rects.Add(new Rect(x - 25, cfg.BaseExt, x + 25, cfg.BaseExt + cfg.PostStack, LCol, "cot nem"));
                for (int k = 0; k < cfg.NodeCount; k++) r.Rects.Add(new Rect(x - 60, Ny(k), x + 60, Ny(k) + 50, LCol, "cup nem"));
                r.Put("NEM_E_UHEAD_500", x, cfg.HeadY, LJack);
            }
            else
            {
                r.Put("RL_E_BASEJACK_A", x, 0, LJack);
                double b = cfg.BaseExt;
                foreach (var p in cfg.Posts) { r.Put($"RL_E_POST_{p:D4}", x, b, LCol); b += p; }
                r.Put("RL_E_HEADJACK_A", x, cfg.HeadY, LJack);
            }
        }
        // ---- giang ngang ----
        for (int i = 0; i + 1 < postT.Count; i++)
        {
            if (i >= bayHasLedger.Count || !bayHasLedger[i]) continue;
            int L = (int)Math.Round(postT[i + 1] - postT[i]);
            if (o.Wedge)
            {
                if (L != 600 && L != 800 && L != 1200) { r.Warnings.Add($"Khoang {L} mm khong co giang nem (600/800/1200), bo qua."); continue; }
                foreach (int k in cfg.LedgerNodes)
                {
                    double y = Ny(k), xl = postT[i] + 25, xr = postT[i + 1] - 25;
                    r.Rects.Add(new Rect(xl, y, xr, y + 50, LLed, "giang nem"));
                    r.Rects.Add(new Rect(xl, y - 50, xl + 35, y, LLed, "giang nem"));
                    r.Rects.Add(new Rect(xr - 35, y - 50, xr, y, LLed, "giang nem"));
                    r.Bom[$"NEM_LEDGER_{L}"] = r.Bom.GetValueOrDefault($"NEM_LEDGER_{L}") + 1;
                }
            }
            else
            {
                if (L != 600 && L != 900 && L != 1200) { r.Warnings.Add($"Khoang {L} mm khong co giang trong thu vien, bo qua."); continue; }
                string name = L == 1200 ? "RL_E_LEDGER_1200" : $"RL_E_LEDGER_{L:D4}";
                foreach (int k in cfg.LedgerNodes) r.Put(name, postT[i + 1] - 60, Ny(k), LLed);
            }
        }
        // ---- giang cheo: cac tang cach nhau dung 1500 giua 2 tang giang, xen ke chieu ----
        if (o.BraceEvery > 0)
        {
            for (int i = 0; i + 1 < postT.Count; i += o.BraceEvery)
            {
                if (i >= bayHasLedger.Count || !bayHasLedger[i]) continue;
                int L = (int)Math.Round(postT[i + 1] - postT[i]);
                int tier = 0;
                for (int j = 0; j + 1 < cfg.LedgerNodes.Count; j++, tier++)
                {
                    int k0 = cfg.LedgerNodes[j], k1 = cfg.LedgerNodes[j + 1];
                    if (k1 - k0 != 3) continue;
                    bool mirror = tier % 2 == 1;
                    if (o.Wedge)
                    {
                        double ya = Ny(k0) + 25, yb = Ny(k1) + 25, xl = postT[i] + 25, xr = postT[i + 1] - 25;
                        r.Lines.Add(mirror ? new Seg(xl, ya, xr, yb, LBrace, "cheo") : new Seg(xr, ya, xl, yb, LBrace, "cheo"));
                        r.Bom["NEM_BRACE_" + L] = r.Bom.GetValueOrDefault("NEM_BRACE_" + L) + 1;
                    }
                    else
                    {
                        var b = RingBrace(L); if (b == null) continue;
                        double off = L == 1200 ? SetBraceOffset : 0;
                        double ins = mirror ? postT[i] - off : postT[i + 1] + off;
                        r.Placements.Add(new Placement(b, ins, Ny(k0), 0, LBrace, mirror ? -1 : 1));
                        r.Bom[b] = r.Bom.GetValueOrDefault(b) + 1;
                    }
                }
            }
        }
        // ---- coppha: xa go chinh, xa go phu, van, be tong ----
        double yp = cfg.PlateTop, a = x0 - o.Overhang, bnd = x1 + o.Overhang;
        double yHp = yp + o.PrimaryH, ySoffit = yHp + o.SecondaryH, yTop = ySoffit + o.PlyThickness, yBt = yTop + o.SlabThickness;
        void Cross(double xa, double ya, double xb, double yb) { r.Lines.Add(new Seg(xa, ya, xb, yb, LForm)); r.Lines.Add(new Seg(xa, yb, xb, ya, LForm)); }
        string mainTxt = $"Xa go chinh {o.PrimaryW:0}x{o.PrimaryH:0}", secTxt = $"Xa go phu {o.SecondaryW:0}x{o.SecondaryH:0}";
        if (o.PrimaryPerpendicular)
        {   // cat vuong goc xa go chinh: chinh = o vuong (co gach cheo) tai dau cot; phu = dai lien tuc
            foreach (var x in postT) { r.Rects.Add(new Rect(x - o.PrimaryW / 2, yp, x + o.PrimaryW / 2, yHp, LForm, "xa go chinh")); Cross(x - o.PrimaryW / 2, yp, x + o.PrimaryW / 2, yHp); }
            r.Rects.Add(new Rect(a, yHp, bnd, ySoffit, LForm, "xa go phu"));
            mainTxt += " (o vuong)"; secTxt += " (doc)";
        }
        else
        {   // cat vuong goc xa go phu: chinh = dam lien tuc tren dau cot; phu = o vuong (co gach cheo) theo buoc
            r.Rects.Add(new Rect(a, yp, bnd, yHp, LForm, "xa go chinh"));
            for (double x = a + o.SecondaryW / 2; x <= bnd - o.SecondaryW / 2 + 1e-6; x += o.SecondarySpacing)
            { r.Rects.Add(new Rect(x - o.SecondaryW / 2, yHp, x + o.SecondaryW / 2, ySoffit, LForm, "xa go phu")); Cross(x - o.SecondaryW / 2, yHp, x + o.SecondaryW / 2, ySoffit); }
            secTxt += $" a{o.SecondarySpacing:0}";
        }
        r.Rects.Add(new Rect(a, ySoffit, bnd, yTop, LForm, "van"));
        r.Rects.Add(new Rect(a, yTop, bnd, yBt, LSlab, "be tong san"));
        // ghi chu co duong dan, xep tu tren xuong, cach nhau 200
        double lx = bnd + 250, ly = yBt + 100;
        if (o.Notes) {
        void Note(string t, double ty) { r.Labels.Add(new Label(lx + 20, ty - 40, t, LDim)); r.Lines.Add(new Seg(bnd - 100, ty, lx, ty, LDim)); }
        Note($"San BT {o.SlabThickness:0}", yTop + o.SlabThickness / 2 + 150);
        Note($"Van {o.PlyThickness:0}", yTop + 40); r.Lines.Add(new Seg(bnd - 100, ySoffit + o.PlyThickness / 2, bnd - 100, yTop + 40, LDim));
        Note(secTxt, yHp + o.SecondaryH / 2 - 120);
        Note(mainTxt, yp + o.PrimaryH / 2 - 300);
        }
        r.Lines.Add(new Seg(a - 500, 0, bnd + 500, 0, LGnd));
        // ---- kich thuoc ----
        for (int i = 0; i + 1 < postT.Count; i++) r.Dims.Add(new DimSpec(postT[i], 0, postT[i + 1], 0, -350, false, LDim));
        if (o.HeightDim) r.Dims.Add(new DimSpec(bnd, 0, bnd, ySoffit, 2600, true, LDim));
        r.Labels.Add(new Label(x0, ySoffit + o.PlyThickness + o.SlabThickness + 120,
            (o.Wedge ? "Giao nem" : "Ringlock") + $" | cot {string.Join('+', cfg.Posts)} | jack chan {cfg.BaseExt:0} | dau jack cam {cfg.HeadInsert:0}", LDim));
        return r;
    }
}
