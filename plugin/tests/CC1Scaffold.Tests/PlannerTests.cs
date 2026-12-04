using CC1Scaffold.Core;
using Xunit;

public class PlannerTests
{
    static List<Pt> Rect(double w, double h) => new() { new(0, 0), new(w, 0), new(w, h), new(0, h) };

    [Theory]
    [InlineData(6000, 0)]      // 5 x 1200
    [InlineData(5100, 0)]      // 1200*3 + 900 + 600
    [InlineData(1000, 100)]    // 900 + du 100
    [InlineData(500, 500)]     // khong du 600
    public void Fill_Remainder(double width, double rem)
    {
        var (p, r) = PitchPlanner.Fill(width, new[] { 1200, 900, 600 });
        Assert.Equal(rem, r, 3);
        Assert.Equal(width - rem, p.Sum(), 3);
    }

    [Fact]
    public void Fill_PrefersLargePitchFirst()
    {
        var (p, _) = PitchPlanner.Fill(5100, new[] { 600, 1200, 900 });
        Assert.Equal(1200, p[0]);
        Assert.True(p.SequenceEqual(p.OrderByDescending(x => x)));
    }

    [Fact]
    public void Parse_Repeat() => Assert.Equal(new List<int> { 1200, 1200, 900 }, PitchPlanner.Parse("1200*2,900"));

    [Fact]
    public void Rect_6000x4800_Counts()
    {
        var r = RinglockPlanner.Plan(Rect(6000, 4800), new List<IReadOnlyList<Pt>>(), new PlanOptions());
        Assert.Equal(6 * 5, r.Nodes);
        Assert.Equal(30, r.Bom["RL_P_ROSETTE"]);
        Assert.Equal(5 * 5 + 6 * 4, r.Bom["RL_P_LEDGER_1200"]);   // 25 theo X + 24 theo Y
        Assert.Empty(r.Warnings);
    }

    [Fact]
    public void Rotation_DoesNotChangeCounts()
    {
        var a = RinglockPlanner.Plan(Rect(6000, 4800), new List<IReadOnlyList<Pt>>(), new PlanOptions());
        var rot = Rect(6000, 4800).Select(p => p.Rotate(37)).ToList();
        var b = RinglockPlanner.Plan(rot, new List<IReadOnlyList<Pt>>(), new PlanOptions { AngleDeg = 37 });
        Assert.Equal(a.Nodes, b.Nodes);
        Assert.Equal(a.Placements.Count, b.Placements.Count);
    }

    [Fact]
    public void Exclusion_RemovesNodesAndEdges()
    {
        var col = new List<Pt> { new(1100, 1100), new(1300, 1100), new(1300, 1300), new(1100, 1300) }; // quanh nut (1200,1200)
        var r = RinglockPlanner.Plan(Rect(2400, 2400), new List<IReadOnlyList<Pt>> { col }, new PlanOptions());
        Assert.Equal(8, r.Nodes);                 // 9 - 1
        Assert.Equal(8 - 0, r.Bom["RL_P_LEDGER_1200"]);   // 12 canh - 4 canh cham nut bi bo
    }

    [Fact]
    public void LShape_NoLedgerOutsideBoundary()
    {
        var L = new List<Pt> { new(0, 0), new(4800, 0), new(4800, 2400), new(2400, 2400), new(2400, 4800), new(0, 4800) };
        var r = RinglockPlanner.Plan(L, new List<IReadOnlyList<Pt>>(), new PlanOptions());
        Assert.DoesNotContain(r.Placements, p => p.Block == "RL_P_ROSETTE" && p.X > 2400 + 1 && p.Y > 2400 + 1);
        Assert.Equal(21, r.Nodes);   // luoi 5x5 tru 4 nut o goc bi cat
    }

    [Fact]
    public void Unsupported_Pitch_Throws() =>
        Assert.Throws<ArgumentException>(() => RinglockPlanner.Plan(Rect(3000, 3000), new List<IReadOnlyList<Pt>>(), new PlanOptions { AllowedPitches = new[] { 1500 } }));
}
