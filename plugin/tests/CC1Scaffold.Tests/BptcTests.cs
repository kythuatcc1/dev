using CC1Scaffold.Core;
using CC1Scaffold.Core.Bptc;
using Xunit;

public class BptcTests
{
    static List<Pt> Rect(double x0, double y0, double x1, double y1) => new() { new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1) };

    [Theory]
    [InlineData("!CC1 KC SAN D200", 200)]
    [InlineData("KC_SAN_150", 150)]
    [InlineData("S-120", 120)]
    public void ThicknessFromLayerName(string layer, double t) => Assert.Equal(t, StructLayers.ThicknessFromLayer(layer));

    [Fact]
    public void ThicknessMissing() => Assert.Null(StructLayers.ThicknessFromLayer("0"));

    [Fact]
    public void BeamSizeParse() => Assert.Equal((300.0, 700.0), StructLayers.ParseBeamSize("D300x700"));

    [Fact]
    public void RangesBlocksAndWalkways()
    {
        Assert.Equal(new List<(int, int)> { (0, 3), (5, 7) }, ShoreLayouts.Ranges(8, 4, 1));
        Assert.Equal(new List<(int, int)> { (0, 4) }, ShoreLayouts.Ranges(5, 4, 1));   // con 1 nhip: gop vao khoi
        Assert.Equal(new List<(int, int)> { (0, 3), (4, 7) }, ShoreLayouts.Ranges(8, 4, 0));
    }

    [Fact]
    public void SlabLayoutBlocksAndBraces()
    {
        var p = new SlabPanel("A", Rect(0, 0, 9900, 7500), 200);
        var l = ShoreLayouts.Slab(p, 3700, "Z1", LayoutOptions.Default(ScaffoldSystem.Ringlock) with { AngleDeg = 0 });
        Assert.True(l.Grid.NodeCount > 20);
        Assert.Equal(3500, l.Soffit);
        Assert.NotEmpty(l.Braces);
        Assert.NotEmpty(l.Primary);
        Assert.NotEmpty(l.Secondary);
        // giang cheo chi o mat ngoai cua khoi: moi doan la mot nhip co giang ngang
        foreach (var b in l.Braces) Assert.Contains(b.Length, new[] { 600, 900, 1200 });
        // tat ca cay chong cach mep o san >= khoang cach mep
        foreach (var (i, j) in l.Grid.Nodes()) { var q = l.Grid.World(i, j); Assert.True(q.X >= 449 && q.Y >= 449 && q.X <= 9451 && q.Y <= 7051); }
    }

    [Fact]
    public void LayoutRoundTrip()
    {
        var l = ShoreLayouts.Slab(new SlabPanel("1A2", Rect(0, 0, 6000, 4800), 150), 3600, "Tang 2", LayoutOptions.Default(ScaffoldSystem.Wedge) with { AngleDeg = 0 });
        var s = l.Serialize();
        var b = ShoreLayout.Deserialize(s);
        Assert.Equal(l.Grid.NodeCount, b.Grid.NodeCount);
        Assert.Equal(l.Grid.LedgerCounts(), b.Grid.LedgerCounts());
        Assert.Equal("Tang 2", b.Zone); Assert.Equal(ScaffoldSystem.Wedge, b.System); Assert.Equal(3450, b.Soffit);
        Assert.Equal(4, b.Outline.Count);
    }

    [Fact]
    public void EditRemovesPostAndLedgers()
    {
        var l = ShoreLayouts.Slab(new SlabPanel("A", Rect(0, 0, 6000, 6000), 200), 3700, "", LayoutOptions.Default(ScaffoldSystem.Ringlock) with { AngleDeg = 0 });
        int n0 = l.Grid.NodeCount, led0 = l.Grid.LedgerCounts().Values.Sum();
        var hit = l.Grid.Nearest(l.Grid.World(2, 2), 100, true)!.Value;
        l.Grid.Node[hit.I, hit.J] = false; l.Grid.RebuildLedgers(RinglockPlanner.Ledgers(ScaffoldSystem.Ringlock));
        ShoreLayouts.Finish(l, new SectionOptions(), true);
        Assert.Equal(n0 - 1, l.Grid.NodeCount);
        Assert.Equal(led0 - 4, l.Grid.LedgerCounts().Values.Sum());
        Assert.Equal(n0 - 1, l.Placements.Count(p => p.Block == "RL_P_ROSETTE"));
    }

    [Fact]
    public void BeamLayoutTwoRowsEndOffset()
    {
        var beam = new BeamSeg("D1", new Pt(0, 0), new Pt(7200, 0), 300, 700);
        var l = ShoreLayouts.Beam(beam, 3700, "", LayoutOptions.Default(ScaffoldSystem.Ringlock));
        Assert.Equal(2, l.Grid.Ny);
        Assert.Equal(-300, l.Grid.Ys[0], 3); Assert.Equal(300, l.Grid.Ys[1], 3);
        Assert.Equal(200, l.Grid.Xs[0], 3); Assert.Equal(7000, l.Grid.Xs[^1], 3);
        Assert.Equal(3000, l.Soffit);
        var c = ProjectCalc.CheckBeam(l, ProjectCalc.SectionFor(l, new SectionOptions()), new CheckSpec());
        Assert.True(c.NMax > 0 && c.NAllow > 0);
    }

    [Fact]
    public void BeamLayoutRotated()
    {
        var beam = new BeamSeg("D2", new Pt(1000, 1000), new Pt(1000, 6000), 300, 600);
        var l = ShoreLayouts.Beam(beam, 3700, "", LayoutOptions.Default(ScaffoldSystem.Wedge));
        foreach (var (i, j) in l.Grid.Nodes()) { var p = l.Grid.World(i, j); Assert.Equal(400, Math.Abs(p.X - 1000), 1); Assert.InRange(p.Y, 1199, 5801); }
    }

    [Fact]
    public void BomByZoneSumsToTotal()
    {
        var o = LayoutOptions.Default(ScaffoldSystem.Ringlock) with { AngleDeg = 0 };
        var ls = new List<ShoreLayout>
        {
            ShoreLayouts.Slab(new SlabPanel("A", Rect(0, 0, 6000, 6000), 200), 3700, "Z1", o),
            ShoreLayouts.Slab(new SlabPanel("B", Rect(7000, 0, 13000, 6000), 200), 4200, "Z2", o),
            ShoreLayouts.Beam(new BeamSeg("D", new Pt(6500, 0), new Pt(6500, 6000), 300, 700), 3700, "Z1", o),
        };
        var z = ProjectCalc.BomByZone(ls, new SectionOptions(), new Cc1Config());
        Assert.Equal(new[] { "Z1", "Z2", "TONG" }, z.Select(x => x.Zone));
        double J(ZoneBom b) => b.Lines.Where(x => x.Code == "RL_E_BASEJACK_A").Sum(x => x.Qty);
        Assert.Equal(J(z[0]) + J(z[1]), J(z[2]));
        Assert.Equal(ls.Sum(l => l.Grid.NodeCount), J(z[2]));
        Assert.Contains(z[2].Lines, x => x.Code.StartsWith("RL_E_BRACE"));
        var x = ProjectCalc.Xlsx(z);
        Assert.True(x.Length > 500 && x[0] == (byte)'P' && x[1] == (byte)'K');
    }

    [Fact]
    public void CutThroughSlabAndBeam()
    {
        var o = LayoutOptions.Default(ScaffoldSystem.Ringlock) with { AngleDeg = 0 };
        var ls = new List<ShoreLayout>
        {
            ShoreLayouts.Slab(new SlabPanel("A", Rect(0, 0, 6000, 6000), 200), 3700, "", o),
            ShoreLayouts.Beam(new BeamSeg("D", new Pt(6150, 0), new Pt(6150, 6000), 300, 700), 3700, "", o),
            ShoreLayouts.Slab(new SlabPanel("B", Rect(6300, 0, 12300, 6000), 200), 3700, "", o),
        };
        var yRow = ls[0].Grid.World(0, 1).Y;
        var r = ProjectCalc.Cut(ls, new Pt(-500, yRow), new Pt(13000, yRow), new SectionOptions());
        Assert.Equal(3, r.Groups.Count);
        Assert.Contains(r.Section.Placements, p => p.Block.StartsWith("RL_E_POST"));
        Assert.NotEmpty(r.Legend);
        Assert.Contains(r.Section.Rects, q => q.Kind == "be tong san" && Math.Abs(q.Y1 - q.Y0 - 700) < 1);
    }

    [Fact]
    public void ClashBetweenSlabAndBeamPosts()
    {
        var o = LayoutOptions.Default(ScaffoldSystem.Ringlock) with { AngleDeg = 0, EdgeOffset = 200 };
        var ls = new List<ShoreLayout>
        {
            ShoreLayouts.Slab(new SlabPanel("A", Rect(0, 0, 6000, 6000), 200), 3700, "", o),
            ShoreLayouts.Beam(new BeamSeg("D", new Pt(6150, 0), new Pt(6150, 6000), 300, 700), 3700, "", o),
        };
        Assert.NotEmpty(ProjectCalc.Clashes(ls));
    }
}
