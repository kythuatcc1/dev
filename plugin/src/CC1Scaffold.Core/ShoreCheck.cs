namespace CC1Scaffold.Core;

/// <summary>Vung dam tren mat bang (da giac, toa do the gioi) va chieu cao dam (mm, tinh ca san).</summary>
public record BeamZone(IReadOnlyList<Pt> Outline, double Depth);

public record PostLoad(int I, int J, Pt World, double TribArea, double ConcreteAvg, double N, double Util);

public class CheckResult
{
    public List<PostLoad> Posts { get; } = new();
    public List<string> Lines { get; } = new();     // thuyet minh ngan, tung buoc
    public List<string> Warnings { get; } = new();
    public TubeSpec Tube { get; set; } = new();
    public double L0, Lambda, LambdaBar, Phi, NFormula, NAllow, A, R, TopExt, Step, TopStep, QSlab;
    public PostLoad? Worst => Posts.OrderByDescending(p => p.Util).FirstOrDefault();
    public bool Ok => Posts.Count > 0 && Posts.All(p => p.Util <= 1.0) && Lambda <= LambdaMaxUsed;
    public double LambdaMaxUsed;
}

/// <summary>
/// Kiem tra on dinh cay chong (cot dung giao) chiu nen dung tam.
///  - Tai: dien chiu tai cua tung cay chong x (1,2 gamma_bt t + 1,1 g_cp + 1,3 (p_nguoi + p_do)) + 1,1 g_giao H.
///    Chieu day be tong lay theo san, cho nao nam trong vung dam thi lay chieu cao dam.
///  - Chieu dai tinh toan (JGJ 231-2010, giao chong dang dia/khoa): l0 = max(eta.h ; h' + 2k.a).
///  - He so on dinh phi theo TCVN 5575:2012 (cong thuc thanh chiu nen dung tam).
///  - [N] = phi.f.A.gamma_c, lay nho hon gia tri catalogue neu co.
/// </summary>
public static class ShoreCheck
{
    public static double Phi(double lambdaBar, double f, double E)
    {
        double lb = lambdaBar;
        if (lb <= 2.5) return Math.Min(1, 1 - (0.073 - 5.53 * f / E) * lb * Math.Sqrt(lb));
        if (lb <= 4.5) return 1.47 - 13 * f / E - (0.371 - 27.3 * f / E) * lb + (0.0275 - 5.53 * f / E) * lb * lb;
        return 332 / (lb * lb * (51 - lb));
    }

    /// <summary>Suc chiu tai cua mot cay chong tai cao do day van cho truoc (dung chung cho san va dam).</summary>
    public record Capacity(VerticalConfig Config, double PlateTop, double Step, double TopStep, double A, double Eta, double L0,
                           double Lambda, double LambdaBar, double Phi, double NFormula, double NAllow, TubeSpec Tube, string? Error);

    public static Capacity CapacityAt(ScaffoldSystem sys, SectionOptions so, CheckSpec spec)
    {
        bool wedge = sys == ScaffoldSystem.Wedge; var tube = wedge ? spec.Wedge : spec.Ringlock;
        so = so with { Wedge = wedge };
        double plateTop = so.SoffitHeight - so.PrimaryH - so.SecondaryH;
        var cfg = VerticalSolver.Solve(plateTop, so, out var err, wedge ? 551 : VerticalSolver.HeadHeight);
        if (err != null) return new Capacity(cfg, plateTop, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, tube, err);
        double nodeY0 = cfg.BaseExt + (wedge ? 200 : 250);
        var lv = cfg.LedgerNodes.Select(k => nodeY0 + 500 * k).ToList();
        double step = 0; for (int k = 0; k + 1 < lv.Count; k++) step = Math.Max(step, lv[k + 1] - lv[k]);
        double topStep = lv.Count >= 2 ? lv[^1] - lv[^2] : step;
        double a = plateTop - lv[^1];
        double eta = step >= 1499 ? spec.Eta15 : spec.Eta10;
        double l0 = Math.Max(eta * step, topStep + 2 * spec.K * a);
        double lam = l0 / tube.R, lamBar = lam * Math.Sqrt(tube.F / tube.E);
        double phi = Phi(lamBar, tube.F, tube.E);
        double nForm = phi * tube.F * tube.A * spec.GammaC / 1000;
        double nAllow = tube.AllowableCatalog > 0 ? Math.Min(nForm, tube.AllowableCatalog) : nForm;
        return new Capacity(cfg, plateTop, step, topStep, a, eta, l0, lam, lamBar, phi, nForm, nAllow, tube, null);
    }

    public static CheckResult Run(GridModel g, ScaffoldSystem sys, SectionOptions so, CheckSpec spec, double slabT, IReadOnlyList<BeamZone>? beams = null)
    {
        var r = new CheckResult { LambdaMaxUsed = spec.LambdaMax };
        var L = spec.Loads; bool wedge = sys == ScaffoldSystem.Wedge;
        so = so with { Wedge = wedge, SlabThickness = slabT };
        var cap = CapacityAt(sys, so, spec);
        var tube = cap.Tube; r.Tube = tube;
        if (cap.Error != null) { r.Warnings.Add(cap.Error); return r; }
        var cfg = cap.Config; double plateTop = cap.PlateTop, step = cap.Step, topStep = cap.TopStep, a = cap.A, eta = cap.Eta, l0 = cap.L0;
        double A = tube.A, i = tube.R, lam = cap.Lambda, lamBar = cap.LambdaBar, phi = cap.Phi, nForm = cap.NFormula, nAllow = cap.NAllow;
        r.L0 = l0; r.Lambda = lam; r.LambdaBar = lamBar; r.Phi = phi; r.NFormula = nForm; r.NAllow = nAllow; r.A = A; r.R = i; r.TopExt = a; r.Step = step; r.TopStep = topStep;

        // ---- tai tren 1 m2 (tru phan be tong) ----
        double qOther = L.FormworkFactor * L.Formwork + L.LiveFactor * (L.LivePeople + L.LivePour);
        double QConc(double tMm) => L.ConcreteFactor * L.ConcreteGamma * tMm / 1000;
        r.QSlab = QConc(slabT) + qOther;
        double selfN = L.ScaffoldFactor * L.ScaffoldSelf * plateTop / 1000;
        var bz = (beams ?? Array.Empty<BeamZone>()).Select(b => (Poly: (IReadOnlyList<Pt>)b.Outline.Select(p => p.Rotate(-g.AngleDeg)).ToList(), b.Depth)).ToList();

        foreach (var (ii, jj) in g.Nodes())
        {
            var t = g.Tributary(ii, jj, L.EdgeTributary);
            double area = (t.X1 - t.X0) * (t.Y1 - t.Y0) / 1e6;
            double tAvg = slabT;
            if (bz.Count > 0)
            {   // tich phan chieu day be tong tren dien chiu tai, luoi 50 mm
                const double s = 50; double sum = 0; int cnt = 0;
                for (double x = t.X0 + s / 2; x < t.X1; x += s)
                    for (double y = t.Y0 + s / 2; y < t.Y1; y += s)
                    {
                        var p = new Pt(x, y); double th = slabT;
                        foreach (var b in bz) if (Geo.InsideOrOn(p, b.Poly)) th = Math.Max(th, b.Depth);
                        sum += th; cnt++;
                    }
                if (cnt > 0) tAvg = sum / cnt;
            }
            double N = area * (QConc(tAvg) + qOther) + selfN;
            r.Posts.Add(new PostLoad(ii, jj, g.World(ii, jj), area, tAvg, N, N / nAllow));
        }

        // ---- thuyet minh ----
        string F(double v, string f = "0.00") => v.ToString(f, System.Globalization.CultureInfo.InvariantCulture);
        r.Lines.Add($"He: {(wedge ? "Giao nem" : "Ringlock")}; ong {tube.Name}: D={F(tube.D, "0.0")} t={F(tube.T, "0.0")} mm, A={F(A / 100, "0.000")} cm2, i={F(i / 10, "0.000")} cm, f={F(tube.F, "0")} MPa, E={F(tube.E, "0")} MPa.");
        r.Lines.Add($"Cao do day van {F(so.SoffitHeight, "0")} mm; cot {string.Join('+', cfg.Posts)}; jack chan {F(cfg.BaseExt, "0")}; buoc giang lon nhat h={F(step, "0")} mm; buoc tren cung h'={F(topStep, "0")} mm; doan dau a={F(a, "0")} mm.");
        r.Lines.Add($"l0 = max(eta.h ; h'+2k.a) = max({F(eta, "0.0#")}x{F(step, "0")} ; {F(topStep, "0")}+2x{F(spec.K, "0.0#")}x{F(a, "0")}) = {F(l0, "0")} mm.");
        r.Lines.Add($"lambda = l0/i = {F(lam, "0.0")}; lambda_ngang = {F(lamBar, "0.000")}; phi = {F(phi, "0.000")} (TCVN 5575:2012).");
        r.Lines.Add($"[N] = phi.f.A.gamma_c = {F(phi, "0.000")}x{F(tube.F, "0")}x{F(A, "0.0")}x{F(spec.GammaC, "0.0#")} = {F(nForm, "0.0")} kN" + (tube.AllowableCatalog > 0 ? $"; catalogue {F(tube.AllowableCatalog, "0.0")} kN -> lay {F(nAllow, "0.0")} kN." : " (chua co gia tri catalogue)."));
        r.Lines.Add($"Tai 1 m2 san day {F(slabT, "0")}: {F(L.ConcreteFactor, "0.0#")}x{F(L.ConcreteGamma, "0")}x{F(slabT / 1000, "0.000")} + {F(L.FormworkFactor, "0.0#")}x{F(L.Formwork, "0.0#")} + {F(L.LiveFactor, "0.0#")}x({F(L.LivePeople, "0.0#")}+{F(L.LivePour, "0.0#")}) = {F(r.QSlab)} kN/m2; ban than giao {F(selfN)} kN/cay.");
        if (r.Posts.Count > 0)
        {
            var w = r.Worst!;
            r.Lines.Add($"Cay chong bat loi nhat: dien chiu tai {F(w.TribArea, "0.000")} m2, be tong day TB {F(w.ConcreteAvg, "0")} mm, N = {F(w.N, "0.0")} kN; N/[N] = {F(w.Util * 100, "0")}% -> {(w.Util <= 1 ? "DAT" : "KHONG DAT")}.");
            r.Lines.Add($"So cay chong: {r.Posts.Count}; khong dat: {r.Posts.Count(p => p.Util > 1)}.");
        }
        if (lam > spec.LambdaMax) r.Warnings.Add($"Do manh lambda = {F(lam, "0")} > [lambda] = {F(spec.LambdaMax, "0")}: giam buoc giang.");
        if (a > spec.MaxTopExtension) r.Warnings.Add($"Doan dau jack tu giang tren cung a = {F(a, "0")} mm > {F(spec.MaxTopExtension, "0")} mm: them tang giang hoac doi cot.");
        return r;
    }
}
