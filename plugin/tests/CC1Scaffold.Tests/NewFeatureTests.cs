using CC1Scaffold.Core;
using Xunit;

public class NewFeatureTests
{
    static List<Pt> Rect(double w, double h) => new() { new(0, 0), new(w, 0), new(w, h), new(0, h) };
    static readonly List<IReadOnlyList<Pt>> NoEx = new();
    static PlanOptions Nem => new() { System = ScaffoldSystem.Wedge, AllowedPitches = new[] { 1200, 800 } };

    [Fact]
    public void Wedge_Plan_UsesOnly800And1200_AndNemBlocks()
    {
        var r = RinglockPlanner.Plan(Rect(6000, 4400), NoEx, Nem);
        Assert.DoesNotContain(r.Warnings, w => w.Contains("du"));
        Assert.All(r.BaysX.Concat(r.BaysY).Where(b => b.Ledger), b => Assert.Contains((int)b.Length, new[] { 800, 1200 }));
        Assert.All(r.Placements, p => Assert.StartsWith("NEM_P_", p.Block));
        Assert.Equal(r.Nodes, r.Placements.Count(p => p.Block == "NEM_P_NODE"));
        // moi buoc la boi cua 400; cay chong dau cach mep 300
        Assert.All(r.BaysX.Where(b => b.Ledger), b => Assert.Equal(0, b.Length % 400, 3));
        Assert.All(r.BaysX, b => Assert.True(b.Length >= 800 - 1e-6));
        Assert.Equal(300, r.Grid!.Xs[0], 3);
    }

    [Fact]
    public void Ringlock_Unit_RestoredAfterWedge()
    {
        RinglockPlanner.Plan(Rect(6000, 4400), NoEx, Nem);
        Assert.Equal(300, PitchPlanner.Unit);
        Assert.Throws<ArgumentException>(() => RinglockPlanner.Plan(Rect(6000, 4400), NoEx, Nem with { AllowedPitches = new[] { 1200, 900 } }));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(90)]
    [InlineData(30)]
    public void Wedge800_InsertPutsLeftNodeOnGrid(double angle)
    {
        // nut trai cua NEM_P_LEDGER_0800 trong toa do block = (-656871.12, -1071683.20); sau khi chen phai trung mot nut luoi
        var r = RinglockPlanner.Plan(Rect(4000, 3200).Select(p => p.Rotate(angle)).ToList(), NoEx, Nem with { AngleDeg = angle });
        var nodes = r.Placements.Where(p => p.Block == "NEM_P_NODE").Select(p => new Pt(p.X, p.Y)).ToList();
        var c = new Pt(-656871.1221164183, -1071683.198856598);
        var l800 = r.Placements.Where(p => p.Block == "NEM_P_LEDGER_0800").ToList();
        Assert.NotEmpty(l800);
        foreach (var p in l800)
        {
            var q = c.Rotate(p.RotDeg); var w = new Pt(p.X + q.X, p.Y + q.Y);
            Assert.Contains(nodes, n => Math.Abs(n.X - w.X) < 0.5 && Math.Abs(n.Y - w.Y) < 0.5);
            var e = new Pt(800, 0).Rotate(p.RotDeg) + w;      // nut phai cung phai la nut luoi
            Assert.Contains(nodes, n => Math.Abs(n.X - e.X) < 0.5 && Math.Abs(n.Y - e.Y) < 0.5);
        }
    }

    [Fact]
    public void Grid_FromNodes_RoundTrip()
    {
        var r = RinglockPlanner.Plan(Rect(5000, 4800).Select(p => p.Rotate(25)).ToList(), NoEx, new PlanOptions { AngleDeg = 25 });
        var nodes = r.Placements.Where(p => p.Block == "RL_P_ROSETTE").Select(p => new Pt(p.X, p.Y)).ToList();
        var mids = r.LedgerSegments.Select(s => new Pt((s.A.X + s.B.X) / 2, (s.A.Y + s.B.Y) / 2)).ToList();
        var g = GridModel.FromNodes(nodes, 25, mids, new[] { 600, 900, 1200 });
        Assert.Equal(r.Grid!.NodeCount, g.NodeCount);
        Assert.Equal(r.Grid.LedgerCounts(), g.LedgerCounts());
        // 5000 co khoang bo giang: khong duoc tinh la co giang khi doc tu ban ve
        Assert.Equal(r.LedgerSegments.Count, g.LedgerCounts().Values.Sum());
    }

    [Fact]
    public void Tributary_InteriorAndEdge()
    {
        var g = new GridModel(0, new double[] { 0, 1200, 2400 }, new double[] { 0, 1200, 2400 });
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) g.Node[i, j] = true;
        var t = g.Tributary(1, 1, 300);
        Assert.Equal(1.44, (t.X1 - t.X0) * (t.Y1 - t.Y0) / 1e6, 6);
        var c = g.Tributary(0, 0, 300);
        Assert.Equal(0.9 * 0.9, (c.X1 - c.X0) * (c.Y1 - c.Y0) / 1e6, 6);
        Assert.Equal(3.0 * 3.0, g.FormworkArea(300), 6);
    }

    [Fact]
    public void Phi_MatchesHandCalc()
    {
        // Ringlock D48.3x3.2, f=300, l0=1800: lambda_ngang = 4.297 -> phi = 0.387 (tinh tay)
        var t = new TubeSpec { D = 48.3, T = 3.2, F = 300 };
        double lb = 1800 / t.R * Math.Sqrt(300 / 2.06e5);
        Assert.Equal(4.297, lb, 2);
        Assert.Equal(0.387, ShoreCheck.Phi(lb, 300, 2.06e5), 2);
        Assert.Equal(453.4, t.A, 1);
        // nhanh lambda_ngang <= 2.5 va > 4.5 lien tuc tai bien
        Assert.Equal(ShoreCheck.Phi(2.5, 300, 2.06e5), ShoreCheck.Phi(2.5001, 300, 2.06e5), 2);
        Assert.Equal(ShoreCheck.Phi(4.5, 300, 2.06e5), ShoreCheck.Phi(4.5001, 300, 2.06e5), 2);
    }

    [Fact]
    public void Check_InteriorPostLoad()
    {
        var g = new GridModel(0, new double[] { 0, 1200, 2400 }, new double[] { 0, 1200, 2400 });
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) g.Node[i, j] = true;
        var spec = new CheckSpec();
        var r = ShoreCheck.Run(g, ScaffoldSystem.Ringlock, new SectionOptions { SoffitHeight = 3500 }, spec, 200);
        Assert.Empty(r.Warnings);
        var mid = r.Posts.Single(p => p.I == 1 && p.J == 1);
        double q = 1.2 * 25 * 0.2 + 1.1 * 0.4 + 1.3 * (2.5 + 4.0);
        double self = 1.1 * 0.15 * (3500 - 200) / 1000;
        Assert.Equal(1.44 * q + self, mid.N, 3);
        Assert.True(r.NAllow > 30 && r.NAllow < 70);
        Assert.True(r.Ok);
        // dam 400x800 phu het dien chiu tai -> tai tang
        var beam = new BeamZone(new List<Pt> { new(600, 0), new(1800, 0), new(1800, 2400), new(600, 2400) }, 800);
        var rb = ShoreCheck.Run(g, ScaffoldSystem.Ringlock, new SectionOptions { SoffitHeight = 3500 }, spec, 200, new[] { beam });
        var midB = rb.Posts.Single(p => p.I == 1 && p.J == 1);
        Assert.Equal(800, midB.ConcreteAvg, 0);
        Assert.Equal(1.44 * (q + 1.2 * 25 * 0.6) + self, midB.N, 2);
    }

    [Fact]
    public void Bom_CountsMatchGridTimesLevels()
    {
        var r = RinglockPlanner.Plan(Rect(6000, 4800), NoEx, new PlanOptions());
        var b = BomCalculator.Compute(r.Grid!, new BomCalculator.Options { Section = new SectionOptions { SoffitHeight = 3500 } });
        Assert.Empty(b.Warnings);
        int n = r.Nodes, lv = b.Config!.LedgerNodes.Count;
        Assert.Equal(n, b.Lines.Single(l => l.Code == "RL_E_BASEJACK_A").Qty);
        Assert.Equal(n * b.Config.Posts.Count, b.Lines.Where(l => l.Code.StartsWith("RL_E_POST")).Sum(l => l.Qty));
        Assert.Equal(r.LedgerSegments.Count * lv, b.Lines.Where(l => l.Code.StartsWith("RL_E_LEDGER")).Sum(l => l.Qty));
        Assert.Contains(b.Lines, l => l.Code.StartsWith("RL_E_BRACE"));
        Assert.True(b.FormArea > 20 && b.FormArea <= 6.0 * 4.8 + 1e-6, b.FormArea.ToString());
    }

    [Fact]
    public void Wedge_Bom_HasTubeBraces()
    {
        var r = RinglockPlanner.Plan(Rect(6000, 4400), NoEx, Nem);
        var b = BomCalculator.Compute(r.Grid!, new BomCalculator.Options { System = ScaffoldSystem.Wedge, Section = new SectionOptions { SoffitHeight = 4000 } });
        Assert.Contains(b.Lines, l => l.Code == "NEM_E_UHEAD_500" && l.Qty == r.Nodes);
        Assert.Contains(b.Lines, l => l.Code == "ONG_D49");
    }

    [Fact]
    public void Config_RoundTrip()
    {
        var c = new Cc1Config();
        var c2 = Cc1Config.Parse(c.ToJson());
        Assert.Equal(c.Layers.VatTu, c2.Layers.VatTu);
        Assert.Equal(c.Check.Ringlock.D, c2.Check.Ringlock.D);
        Assert.Equal(c.Check.Loads.LivePour, c2.Check.Loads.LivePour);
    }
}
