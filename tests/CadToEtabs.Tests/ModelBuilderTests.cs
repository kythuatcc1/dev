using System.Linq;
using CadToEtabs.Core;
using Xunit;

public class ModelBuilderTests
{
    static BuildSettings S() => new BuildSettings { ConcreteColumn = "4000Psi", ConcreteWall = "4000Psi", ConcreteBeamSlab = "4000Psi", Story = "L18", StoryHeight = 3.3, PointSpring = "PSpr1", LoadPattern = "BW" };

    [Fact]
    public void Cot_chu_nhat_lay_kich_thuoc_tu_CAD()
    {
        var g = new FakeGateway();
        // cột 400 (X) x 800 (Y), tâm (1000, 2000) mm
        var rect = CadEntity.Poly(new[] { new Pt2(800, 1600), new Pt2(1200, 1600), new Pt2(1200, 2400), new Pt2(800, 2400) }, true);
        var r = new ModelBuilder(g, S()).AssignColumns(new[] { rect });
        Assert.Equal(1, r.Created);
        var f = g.Frames.Single();
        Assert.Equal("C400x800", f.sec);
        Assert.Equal(1.0, f.a.X, 6); Assert.Equal(2.0, f.a.Y, 6);
        Assert.Equal(63.2 - 3.3, f.a.Z, 6); Assert.Equal(63.2, f.b.Z, 6);
        Assert.Empty(g.Angles);
    }

    [Fact]
    public void Cot_xoay_30_do_gan_goc_xoay()
    {
        var g = new FakeGateway();
        double c = System.Math.Cos(System.Math.PI / 6), s = System.Math.Sin(System.Math.PI / 6);
        Pt2 R(double x, double y) => new Pt2(x * c - y * s, x * s + y * c);
        var rect = CadEntity.Poly(new[] { R(-300, -500), R(300, -500), R(300, 500), R(-300, 500) }, true);
        new ModelBuilder(g, S()).AssignColumns(new[] { rect });
        Assert.Equal("C600x1000", g.Frames[0].sec);
        Assert.Equal(30.0, g.Angles["1"], 6);
    }

    [Fact]
    public void Cot_canh_dau_thang_dung_duoc_quy_ve_goc_0()
    {
        var g = new FakeGateway();
        // đi từ (0,0) lên (0,800) rồi sang (400,800): cạnh đầu dọc trục Y
        var rect = CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(0, 800), new Pt2(400, 800), new Pt2(400, 0) }, true);
        new ModelBuilder(g, S()).AssignColumns(new[] { rect });
        Assert.Equal("C400x800", g.Frames[0].sec); // b theo X = 400, h theo Y = 800
        Assert.Empty(g.Angles);
    }

    [Fact]
    public void Cot_tron()
    {
        var g = new FakeGateway();
        new ModelBuilder(g, S()).AssignColumns(new[] { CadEntity.Circle(0, 0, 300) });
        Assert.Equal("C600D", g.Frames[0].sec);
    }

    [Fact]
    public void Dam_tu_polyline_ho_tach_thanh_tung_doan_o_cao_do_tang()
    {
        var g = new FakeGateway();
        var pl = CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(5000, 0), new Pt2(5000, 4000) }, false);
        var r = new ModelBuilder(g, S()).AssignBeams(new[] { pl });
        Assert.Equal(2, r.Created);
        Assert.All(g.Frames, f => { Assert.Equal(63.2, f.a.Z); Assert.Equal(63.2, f.b.Z); Assert.Equal("B300x600", f.sec); });
        Assert.Equal(5.0, g.Frames[0].b.X, 6);
    }

    [Fact]
    public void Vach_la_mat_thang_dung()
    {
        var g = new FakeGateway();
        new ModelBuilder(g, S()).AssignWalls(new[] { CadEntity.Line(0, 0, 3000, 0) });
        var a = g.Areas.Single();
        Assert.Equal("W200", a.sec);
        Assert.Equal(new[] { 59.9, 59.9, 63.2, 63.2 }, a.pts.Select(p => System.Math.Round(p.Z, 6)));
    }

    [Fact]
    public void San_kin_huong_len_va_bo_qua_polyline_ho()
    {
        var g = new FakeGateway();
        var cw = CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(0, 3000), new Pt2(3000, 3000), new Pt2(3000, 0) }, true); // CW
        var open = CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(1, 1), new Pt2(2, 0) }, false);
        var r = new ModelBuilder(g, S()).AssignSlabs(new[] { cw, open });
        Assert.Equal(1, r.Created); Assert.Equal(1, r.Skipped);
        Assert.True(Geo.SignedArea(g.Areas[0].pts.Select(p => new Pt2(p.X, p.Y)).ToList()) > 0);
    }

    [Fact]
    public void Lo_xo_diem_khong_trung_lap()
    {
        var g = new FakeGateway();
        var r = new ModelBuilder(g, S()).AssignPointSprings(new[] { CadEntity.Point(1000, 1000), CadEntity.Circle(1000, 1000, 50), CadEntity.Point(2000, 0) });
        Assert.Equal(2, r.Created); Assert.Equal(1, r.Skipped);
        Assert.All(g.Springs, sp => Assert.Equal("PSpr1", sp.spring));
    }

    [Fact]
    public void Tai_phan_bo_chi_gan_cho_dam_nam_tren_duong_chon()
    {
        var g = new FakeGateway();
        var s = S(); s.LoadValue = 3; s.LoadHeight = 3.3; s.LoadFactor = 0.9;
        var b = new ModelBuilder(g, s);
        b.AssignBeams(new[] { CadEntity.Line(0, 0, 4000, 0), CadEntity.Line(0, 5000, 4000, 5000) });
        // chọn đường đầu tiên (dài hơn một chút để chắc chắn bao hết dầm)
        var r = b.AssignFrameLoads(new[] { CadEntity.Line(0, 0, 4000, 0) });
        Assert.Equal(1, r.Created);
        Assert.Equal(3 * 3.3 * 0.9, g.Loads[("1", "BW")], 9);
        Assert.False(g.Loads.ContainsKey(("2", "BW")));
        // Add lần nữa → cộng dồn; Replace → ghi đè; Delete → xoá
        b.AssignFrameLoads(new[] { CadEntity.Line(0, 0, 4000, 0) });
        Assert.Equal(2 * 3 * 3.3 * 0.9, g.Loads[("1", "BW")], 9);
        s.LoadMode = LoadMode.Replace; b.AssignFrameLoads(new[] { CadEntity.Line(0, 0, 4000, 0) });
        Assert.Equal(3 * 3.3 * 0.9, g.Loads[("1", "BW")], 9);
        s.LoadMode = LoadMode.Delete; b.AssignFrameLoads(new[] { CadEntity.Line(0, 0, 4000, 0) });
        Assert.Empty(g.Loads);
    }

    [Fact]
    public void Khong_co_cao_do_tang_thi_bao_loi_ro_rang()
    {
        var s = S(); s.Story = "KHONG_CO";
        Assert.Throws<System.InvalidOperationException>(() => new ModelBuilder(new FakeGateway(), s).AssignBeams(new[] { CadEntity.Line(0, 0, 1000, 0) }));
    }

    [Fact]
    public void Nhap_tay_cao_do_thi_khong_can_ETABS()
    {
        var g = new FakeGateway(); var s = S(); s.Story = ""; s.StoryElevation = 10;
        new ModelBuilder(g, s).AssignBeams(new[] { CadEntity.Line(0, 0, 1000, 0) });
        Assert.Equal(10, g.Frames[0].a.Z);
    }
}
