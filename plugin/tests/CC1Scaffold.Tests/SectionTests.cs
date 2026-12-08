using CC1Scaffold.Core;
using Xunit;

public class SectionTests
{
    [Theory]
    [InlineData(2000)] [InlineData(2500)] [InlineData(3300)] [InlineData(4100)] [InlineData(6000)] [InlineData(9000)]
    public void Vertical_closes_exactly(double top)
    {
        var c = VerticalSolver.Solve(top, new SectionOptions(), out var err);
        Assert.Null(err);
        Assert.InRange(c.BaseExt, 50, 300);
        Assert.InRange(c.HeadInsert, 50, 350);
        Assert.Equal(top, c.BaseExt + c.PostStack - c.HeadInsert + 564, 3);
        Assert.All(c.Posts, p => Assert.Contains(p, new[] { 1000, 1500, 2000, 2500 }));
    }

    [Fact]
    public void Too_low_gives_error()
    {
        VerticalSolver.Solve(800, new SectionOptions(), out var err);
        Assert.NotNull(err);
    }

    [Fact]
    public void Section_counts()
    {
        var r = SectionPlanner.Plan(new double[] { 0, 1200, 2400 }, new[] { true, true }, new SectionOptions());
        Assert.Equal(3, r.Bom["RL_E_BASEJACK_A"]);
        Assert.Equal(3, r.Bom["RL_E_HEADJACK_A"]);
        Assert.Equal(2 * r.Config.LedgerNodes.Count, r.Bom["RL_E_LEDGER_1200"]);
    }
}

public class PostStackTests
{
    [Theory]
    [InlineData(3300, new[] { 2000, 1000 })]
    [InlineData(4300, new[] { 2500, 1500 })]
    [InlineData(6300, new[] { 2500, 2500, 1000 })]
    public void Largest_first(double top, int[] expect)
    {
        var c = VerticalSolver.Solve(top, new SectionOptions(), out _);
        Assert.Equal(c.PostStack, c.Posts.Sum());
        Assert.Equal(c.Posts.OrderByDescending(x => x), c.Posts);
    }
}

public class SpanParserTests
{
    [Fact] public void Parses()
    {
        var r = SpanParser.Parse("1200*3, 900 600", out var e);
        Assert.Null(e); Assert.Equal(new double[] { 1200, 1200, 1200, 900, 600 }, r);
    }
    [Fact] public void Bad() { SpanParser.Parse("12a", out var e); Assert.NotNull(e); }
}

public class UiTests
{
    [Fact] public void Handle_ok()
    {
        var j = SectionUi.Handle("{\"step\":900,\"count\":3,\"soffit\":4300}");
        Assert.Contains("\"ok\":true", j); Assert.Contains("svg", j);
    }
    [Fact] public void Handle_bad_spans() => Assert.Contains("\"ok\":false", SectionUi.Handle("{\"custom\":\"abc\"}"));
    [Fact] public void Handle_low() => Assert.Contains("\"ok\":false", SectionUi.Handle("{\"soffit\":800}"));
}

public class BraceWedgeTests
{
    static readonly double[] P = { 0, 1200, 2400, 3600, 4800 };
    static readonly bool[] L = { true, true, true, true };

    [Fact] public void Ringlock_has_braces_mirrored_and_formwork()
    {
        var r = SectionPlanner.Plan(P, L, new SectionOptions { SoffitHeight = 4300 });
        Assert.True(r.Bom.GetValueOrDefault("RL_E_BRACE_SET") >= 2);
        Assert.Contains(r.Placements, p => p.Block == "RL_E_BRACE_SET" && p.ScaleX < 0);
        Assert.Contains(r.Rects, q => q.Kind == "xa go chinh"); Assert.Contains(r.Rects, q => q.Kind == "xa go phu"); Assert.Contains(r.Rects, q => q.Kind == "van");
    }
    [Fact] public void No_braces_when_disabled()
        => Assert.DoesNotContain(SectionPlanner.Plan(P, L, new SectionOptions { SoffitHeight = 4300, BraceEvery = 0 }).Placements, p => p.Block.Contains("BRACE"));
    [Fact] public void Wedge_section()
    {
        var r = SectionPlanner.Plan(P, new[] { true, true, true, true }, new SectionOptions { SoffitHeight = 4300, Wedge = true });
        Assert.Equal(5, r.Bom["NEM_E_BASEJACK"]); Assert.Equal(5, r.Bom["NEM_E_UHEAD_500"]);
        Assert.Contains(r.Rects, q => q.Kind == "giang nem"); Assert.Contains(r.Lines, l => l.Layer.EndsWith("CHEO"));
    }
}
