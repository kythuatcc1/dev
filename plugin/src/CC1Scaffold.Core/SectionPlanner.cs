namespace CC1Scaffold.Core;

public record SectionOptions
{
    public double SoffitHeight { get; init; } = 3500;      // cao do day van so voi nen (mm)
    public double SlabThickness { get; init; } = 200;      // chieu day san be tong
    public int MaxLedgerStep { get; init; } = 1500;        // khoang cach lon nhat giua 2 tang giang (boi cua 500)
    public bool PrimaryPerpendicular { get; init; } = true; // xa go chinh vuong goc duong cat (hien thanh o vuong)
    public double PrimaryW { get; init; } = 50;
    public double PrimaryH { get; init; } = 100;
    public double SecondaryW { get; init; } = 50;
    public double SecondaryH { get; init; } = 100;
    public double SecondarySpacing { get; init; } = 300;
    public double PlyThickness { get; init; } = 18;
    public double Overhang { get; init; } = 300;           // van/xa go nhon ra ngoai cay chong ngoai cung
    public double PreferredBaseExt { get; init; } = 200;    // e1: cao cot tu de jack
    public double PreferredHeadIns { get; init; } = 275;    // e2: do cam dau jack vao cot
}

/// <summary>Cau hinh chieu cao dung chung cho toan he (dung cho mat cat va thong ke).</summary>
public record VerticalConfig(List<int> Posts, double BaseExt, double HeadInsert, List<int> LedgerNodes, double PlateTop, double HeadY)
{
    public int PostStack => Posts.Sum();
    public int NodeCount => PostStack / 500;
}

public record Rect(double X0, double Y0, double X1, double Y1, string Layer, string Kind);
public record Seg(double X0, double Y0, double X1, double Y1, string Layer);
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
    public static VerticalConfig Solve(double plateTop, SectionOptions o, out string? error)
    {
        error = null;
        double bestScore = double.MaxValue; int bestS = 0; double bestE1 = 0, bestE2 = 0;
        for (int S = 1000; S <= 30000; S += 500)
        {
            double delta = plateTop - HeadHeight - S;                       // = e1 - e2
            if (delta < BaseExtMin - HeadInsMax - 1e-6 || delta > BaseExtMax - HeadInsMin + 1e-6) continue;
            for (double e1 = BaseExtMin; e1 <= BaseExtMax + 1e-6; e1 += 25)
            {
                double e2 = e1 - delta;
                if (e2 < HeadInsMin - 1e-6 || e2 > HeadInsMax + 1e-6) continue;
                double score = Math.Abs(e1 - o.PreferredBaseExt) + Math.Abs(e2 - o.PreferredHeadIns);
                if (score < bestScore) { bestScore = score; bestS = S; bestE1 = e1; bestE2 = e2; }
            }
        }
        if (bestS == 0)
        {
            error = $"Khong chon duoc cot/jack cho chieu cao dinh dau jack {plateTop:0} mm (can >= {1000 + HeadHeight + BaseExtMin - HeadInsMax:0}).";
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
    const string LCol = "!CC1 MC COT", LLed = "!CC1 MC NGANG", LJack = "!CC1 MC JACK", LForm = "!CC1 MC COPPHA", LSlab = "!CC1 MC BETONG", LGnd = "!CC1 MC NEN", LDim = "!CC1 MC KICHTHUOC";

    /// <param name="postT">vi tri cac cay chong nam tren duong cat (khoang cach tu diem dau), da sap xep</param>
    /// <param name="bayHasLedger">bayHasLedger[i]: giang giua postT[i] va postT[i+1] ton tai tren mat bang</param>
    public static SectionResult Plan(IReadOnlyList<double> postT, IReadOnlyList<bool> bayHasLedger, SectionOptions o)
    {
        double plateTop = o.SoffitHeight - o.PrimaryH - o.SecondaryH;
        var cfg = VerticalSolver.Solve(plateTop, o, out var err);
        var r = new SectionResult { Config = cfg };
        if (err != null) { r.Warnings.Add(err); return r; }
        if (postT.Count == 0) { r.Warnings.Add("Duong cat khong di qua cay chong nao."); return r; }

        double x0 = postT[0], x1 = postT[^1];
        // ---- cot, jack ----
        foreach (var x in postT)
        {
            r.Put("RL_E_BASEJACK_A", x, 0, LJack);
            double b = cfg.BaseExt;
            foreach (var p in cfg.Posts) { r.Put($"RL_E_POST_{p:D4}", x, b, LCol); b += p; }
            r.Put("RL_E_HEADJACK_A", x, cfg.HeadY, LJack);
        }
        // ---- giang ngang: neo o cot ben phai cua khoang, tai cac nut da chon ----
        for (int i = 0; i + 1 < postT.Count; i++)
        {
            if (i >= bayHasLedger.Count || !bayHasLedger[i]) continue;
            int L = (int)Math.Round(postT[i + 1] - postT[i]);
            if (L != 600 && L != 900 && L != 1200) { r.Warnings.Add($"Khoang {L} mm khong co giang trong thu vien, bo qua."); continue; }
            string name = L == 1200 ? "RL_E_LEDGER_1200" : $"RL_E_LEDGER_{L:D4}";
            foreach (int k in cfg.LedgerNodes) r.Put(name, postT[i + 1] - 60, cfg.BaseExt + 250 + 500 * k, LLed);
        }
        // ---- coppha ----
        double yp = cfg.PlateTop, a = x0 - o.Overhang, bnd = x1 + o.Overhang;
        double yHp = yp + o.PrimaryH, ySoffit = yHp + o.SecondaryH;
        if (o.PrimaryPerpendicular)
        {
            foreach (var x in postT) r.Rects.Add(new Rect(x - o.PrimaryW / 2, yp, x + o.PrimaryW / 2, yHp, LForm, "xa go chinh"));
            r.Rects.Add(new Rect(a, yHp, bnd, ySoffit, LForm, "xa go phu"));
        }
        else
        {
            r.Rects.Add(new Rect(a, yp, bnd, yHp, LForm, "xa go chinh"));
            for (double x = a + o.SecondaryW / 2; x <= bnd - o.SecondaryW / 2 + 1e-6; x += o.SecondarySpacing)
                r.Rects.Add(new Rect(x - o.SecondaryW / 2, yHp, x + o.SecondaryW / 2, ySoffit, LForm, "xa go phu"));
        }
        r.Rects.Add(new Rect(a, ySoffit, bnd, ySoffit + o.PlyThickness, LForm, "van"));
        r.Rects.Add(new Rect(a, ySoffit + o.PlyThickness, bnd, ySoffit + o.PlyThickness + o.SlabThickness, LSlab, "be tong san"));
        r.Lines.Add(new Seg(a - 500, 0, bnd + 500, 0, LGnd));
        // ---- kich thuoc ----
        for (int i = 0; i + 1 < postT.Count; i++) r.Dims.Add(new DimSpec(postT[i], 0, postT[i + 1], 0, -350, false, LDim));
        r.Dims.Add(new DimSpec(bnd, 0, bnd, ySoffit, 500, true, LDim));
        r.Labels.Add(new Label(bnd + 150, ySoffit, $"Day van +{ySoffit:0}", LDim));
        r.Labels.Add(new Label(x0, ySoffit + o.PlyThickness + o.SlabThickness + 120,
            $"Cot {string.Join('+', cfg.Posts)} | jack chan {cfg.BaseExt:0} | dau jack cam {cfg.HeadInsert:0}", LDim));
        // ---- thong ke ----
        r.Bom["RL_E_BASEJACK_A"] = r.Bom.GetValueOrDefault("RL_E_BASEJACK_A");
        return r;
    }
}
