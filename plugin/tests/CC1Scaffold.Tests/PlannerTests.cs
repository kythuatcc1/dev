using CC1Scaffold.Core;
using Xunit;

public class PlannerTests
{
    static List<Pt> Rect(double w, double h) => new() { new(0, 0), new(w, 0), new(w, h), new(0, h) };
    static readonly List<IReadOnlyList<Pt>> NoEx = new();
    static readonly int[] P = { 1200, 900, 600 };

    [Theory]
    [InlineData(6000, 0)]
    [InlineData(5100, 0)]
    [InlineData(1000, 100)]
    [InlineData(500, 500)]
    public void Fill_Remainder(double width, double rem)
    {
        var (p, r) = PitchPlanner.Fill(width, P);
        Assert.Equal(rem, r, 3);
        Assert.Equal(width - rem, p.Sum(), 3);
    }

    [Fact]
    public void Parse_Repeat() => Assert.Equal(new List<int> { 1200, 1200, 900 }, PitchPlanner.Parse("1200*2,900"));

    // ---------- PlanAxis ----------
    [Fact]
    public void Axis_ExactFill_UsesSmallerLedgersAtEnd_NoGap()
    {
        // 5700 - 2*300 = 5100 = 1200x3 + 900 + 600
        var a = PitchPlanner.PlanAxis(5700, 1200, P, 300, EndMode.Auto);
        Assert.All(a.Bays, b => Assert.True(b.Ledger));
        Assert.Equal(5100, a.Bays.Sum(b => b.Length));
        Assert.Equal(300, a.Start);
        Assert.Equal(1200, a.Bays[0].Length);
        Assert.True(a.Bays.Last().Length < 1200);
    }

    [Fact]
    public void Axis_Gap_WhenNotFillable_GapSmallerThanTypical_EndHasLedger()
    {
        // 5000 - 600 = 4400 -> khong chia het 300 -> bo giang
        var a = PitchPlanner.PlanAxis(5000, 1200, P, 300, EndMode.Auto);
        var gap = a.Bays.Single(b => !b.Ledger);
        Assert.True(a.Bays.First().Ledger);
        Assert.True(a.Bays.Last().Ledger);          // 2 chan chong cuoi luon co giang
        Assert.True(gap.Length < 1200 && gap.Length > 0);
        Assert.Single(a.Bays, b => !b.Ledger);
        Assert.Equal(4400, a.Bays.Sum(b => b.Length), 3);          // cay cuoi cach mep dung 300
        Assert.Equal(0, a.Remainder);
        // cac giang con lai deu <= buoc dien hinh, khong giang nao > 1200
        Assert.All(a.Bays, b => Assert.True(b.Length <= 1200));
    }

    [Theory]
    [InlineData(4437)]
    [InlineData(7000)]
    [InlineData(3333)]
    [InlineData(2150)]
    public void Axis_AlwaysEndsAtEdgeOffset_WhenAuto(double width)
    {
        var a = PitchPlanner.PlanAxis(width, 1200, P, 300, EndMode.Auto);
        double end = a.Start + a.Bays.Sum(b => b.Length);
        Assert.Equal(width - 300, end, 3);
        Assert.True(a.Bays.Count(b => !b.Ledger) <= 1);
        Assert.True(a.Bays.Last().Ledger);
        if (a.Bays.Count(b => b.Ledger) >= 2) Assert.True(a.Bays.First().Ledger);
        Assert.All(a.Bays.Where(b => !b.Ledger), b => Assert.True(b.Length < 1200));
    }

    [Theory]
    [InlineData(600)]     // U = 0
    [InlineData(900)]     // U = 300: khong lap duoc, khong duoc de 2 cay chong khong giang
    [InlineData(1100)]
    public void Axis_NeverLeavesEndWithoutLedger(double width)
    {
        var a = PitchPlanner.PlanAxis(width, 1200, P, 300, EndMode.Auto);
        if (a.Bays.Count > 0) { Assert.True(a.Bays.First().Ledger); Assert.True(a.Bays.Last().Ledger); }
    }

    [Fact]
    public void Axis_TypicalNinehundred_NoLedgerLongerThanTypical()
    {
        var a = PitchPlanner.PlanAxis(6000, 900, new[] { 900, 600 }, 300, EndMode.Auto);
        Assert.All(a.Bays, b => Assert.True(b.Length <= 900));
        Assert.Equal(5400, a.Bays.Sum(b => b.Length), 3);
    }

    [Fact]
    public void Axis_LedgerOnly_ReportsRemainder()
    {
        var a = PitchPlanner.PlanAxis(5000, 1200, P, 300, EndMode.LedgerOnly);
        Assert.All(a.Bays, b => Assert.True(b.Ledger));
        Assert.True(a.Remainder > 0);
    }

    // ---------- kieu bat dau ----------
    static double[] Posts(AxisPlan a) { var r = new List<double> { a.Start }; foreach (var b in a.Bays) r.Add(r[^1] + b.Length); return r.ToArray(); }

    [Theory]
    [InlineData(5700)]
    [InlineData(5000)]
    [InlineData(7000)]
    [InlineData(6000)]
    public void Center_SameEndsAsCorner_TypicalInMiddle_EndsHaveLedger(double width)
    {
        var c = PitchPlanner.PlanAxis(width, 1200, P, 300, EndMode.Auto, StartMode.Corner);
        var m = PitchPlanner.PlanAxis(width, 1200, P, 300, EndMode.Auto, StartMode.Center);
        Assert.Equal(c.Bays.Count, m.Bays.Count);
        Assert.Equal(c.Bays.Sum(b => b.Length), m.Bays.Sum(b => b.Length), 3);
        Assert.Equal(300, m.Start);
        Assert.Equal(width - 300, Posts(m).Last(), 3);
        Assert.True(m.Bays.First().Ledger); Assert.True(m.Bays.Last().Ledger);
        Assert.True(m.Bays.Count(b => !b.Ledger) <= 1);
        Assert.Contains(1200.0, m.Bays.Skip(1).Take(m.Bays.Count - 2).Select(b => b.Length));   // phan giua co buoc dien hinh
    }

    [Fact]
    public void Center_TailsSplitOnBothSides()
    {
        // 5700 -> U=5100 = 1200x3 + 900 + 600 : 900 mot dau, 600 dau kia
        var m = PitchPlanner.PlanAxis(5700, 1200, P, 300, EndMode.Auto, StartMode.Center);
        Assert.NotEqual(1200, m.Bays.First().Length);
        Assert.NotEqual(1200, m.Bays.Last().Length);
    }

    [Theory]
    [InlineData(6000, 3000)]
    [InlineData(5000, 2000)]
    [InlineData(7000, 4100)]
    public void Point_PostExactlyAtPoint_AndEdgesKept(double width, double pt)
    {
        var a = PitchPlanner.PlanAxis(width, 1200, P, 300, EndMode.Auto, StartMode.Point, pt);
        var posts = Posts(a);
        Assert.Contains(posts, x => Math.Abs(x - pt) < 0.5);
        Assert.Equal(300, posts.First(), 3);
        Assert.Equal(width - 300, posts.Last(), 3);
        Assert.Equal(0, a.Remainder);
    }

    [Fact]
    public void Point_ClampedInsideEdgeOffset()
    {
        var a = PitchPlanner.PlanAxis(6000, 1200, P, 300, EndMode.Auto, StartMode.Point, 50);
        Assert.Equal(300, Posts(a).First(), 3);
    }

    [Fact]
    public void Plan_PointMode_PlacesRosetteAtPickedPoint()
    {
        var r = RinglockPlanner.Plan(Rect(6000, 4800), NoEx, new PlanOptions { StartMode = StartMode.Point, StartPoint = new Pt(2700, 2100) });
        Assert.Contains(r.Placements, p => p.Block == "RL_P_ROSETTE" && Math.Abs(p.X - 2700) < 1 && Math.Abs(p.Y - 2100) < 1);
        var rot = RinglockPlanner.Plan(Rect(6000, 4800).Select(p => p.Rotate(30)).ToList(), NoEx,
            new PlanOptions { AngleDeg = 30, StartMode = StartMode.Point, StartPoint = new Pt(2700, 2100).Rotate(30) });
        var q = new Pt(2700, 2100).Rotate(30);
        Assert.Contains(rot.Placements, p => p.Block == "RL_P_ROSETTE" && Math.Abs(p.X - q.X) < 1 && Math.Abs(p.Y - q.Y) < 1);
    }

    // ---------- mat bang ----------
    [Fact]
    public void Rect_FirstAndLastPostAre300FromEdge()
    {
        var r = RinglockPlanner.Plan(Rect(5000, 4800), NoEx, new PlanOptions());
        var nodes = r.Placements.Where(p => p.Block == "RL_P_ROSETTE").ToList();
        Assert.Equal(300, nodes.Min(n => n.X), 3); Assert.Equal(4700, nodes.Max(n => n.X), 3);
        Assert.Equal(300, nodes.Min(n => n.Y), 3); Assert.Equal(4500, nodes.Max(n => n.Y), 3);
    }

    [Fact]
    public void Gap_HasNodesButNoLedger()
    {
        var r = RinglockPlanner.Plan(Rect(5000, 2400), NoEx, new PlanOptions());
        Assert.True(r.BaysX.Last().Ledger);
        int gi = r.BaysX.FindIndex(b => !b.Ledger);
        var gap = r.BaysX[gi];
        double xStart = 300 + r.BaysX.Take(gi).Sum(b => b.Length), xEnd = xStart + gap.Length;
        Assert.Contains(r.Placements, p => p.Block == "RL_P_ROSETTE" && Math.Abs(p.X - xStart) < 1);
        Assert.Contains(r.Placements, p => p.Block == "RL_P_ROSETTE" && Math.Abs(p.X - xEnd) < 1);
        // khong co giang X nao nam trong khoang bo
        Assert.DoesNotContain(r.Placements, p => p.Block.StartsWith("RL_P_LEDGER") && Math.Abs(p.RotDeg % 360) < 1 && p.X > xStart && p.X < xEnd);
    }

    [Fact]
    public void Rotation_DoesNotChangeCounts()
    {
        var a = RinglockPlanner.Plan(Rect(6000, 4800), NoEx, new PlanOptions());
        var b = RinglockPlanner.Plan(Rect(6000, 4800).Select(p => p.Rotate(37)).ToList(), NoEx, new PlanOptions { AngleDeg = 37 });
        Assert.Equal(a.Nodes, b.Nodes);
        Assert.Equal(a.Placements.Count, b.Placements.Count);
    }

    [Fact]
    public void Exclusion_RemovesNodesAndEdges()
    {
        var col = new List<Pt> { new(1100, 1100), new(1300, 1100), new(1300, 1300), new(1100, 1300) };
        var r = RinglockPlanner.Plan(Rect(2400, 2400), new List<IReadOnlyList<Pt>> { col }, new PlanOptions { EdgeOffset = 0 });
        Assert.Equal(8, r.Nodes);
        Assert.Equal(8, r.Bom["RL_P_LEDGER_1200"]);
    }

    [Fact]
    public void LShape_NoNodeInNotch()
    {
        var L = new List<Pt> { new(0, 0), new(4800, 0), new(4800, 2400), new(2400, 2400), new(2400, 4800), new(0, 4800) };
        var r = RinglockPlanner.Plan(L, NoEx, new PlanOptions { EdgeOffset = 0 });
        Assert.Equal(21, r.Nodes);
    }

    [Fact]
    public void Unsupported_Pitch_Throws() =>
        Assert.Throws<ArgumentException>(() => RinglockPlanner.Plan(Rect(3000, 3000), NoEx, new PlanOptions { AllowedPitches = new[] { 1500 } }));
}
