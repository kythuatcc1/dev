using System.Collections.Generic;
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

public class SnapTests
{
    [Fact]
    public void Lam_tron_khu_nhieu_dau_phay_dong()
    {
        var p = Snapper.Round(new Pt3(1234.5 * 0.001, 0.1 + 0.2, 3.3000000000000003));
        Assert.Equal(1.2345, p.X); Assert.Equal(0.3, p.Y); Assert.Equal(3.3, p.Z);
    }

    [Fact]
    public void Gop_diem_lech_nho_va_diem_co_san_trong_ETABS()
    {
        var g = new FakeGateway();
        g.AddFrame(new Pt3(0, 0, 3), new Pt3(5, 0, 3), "X");                 // dầm đã có
        var sn = Snapper.ForModel(g, 0.001);
        var a = sn.Snap(new Pt3(5.0004, 0.0003, 3));                          // lệch 0.4 mm so với đầu dầm cũ
        Assert.Equal(5.0, a.X); Assert.Equal(0.0, a.Y);
        var b = sn.Snap(new Pt3(5.0004, 4, 3)); Assert.Equal(5.0004, b.X);    // điểm khác: giữ nguyên
        Assert.Equal(1, sn.Merged);
    }

    [Fact]
    public void Hai_dam_chung_dau_mut_cho_ra_cung_toa_do()
    {
        var g = new FakeGateway();
        var s = new BuildSettings { CadUnitToM = 0.001, StoryElevation = 3, StoryHeight = 3, ConcreteBeamSlab = "4000Psi", BeamB = 300, BeamH = 600, SnapTolMm = 1 };
        var b = new ModelBuilder(g, s);
        // CAD: hai đầu mút lệch 3e-9 do tính toán trước đó
        var r = b.AssignBeams(new[] { CadEntity.Line(0, 0, 4999.9999999, 0), CadEntity.Line(5000.0000001, 0, 5000, 4000) });
        var fr = g.FramesByName.Values.ToList();
        Assert.Equal(fr[0].P2.X, fr[1].P1.X); Assert.Equal(fr[0].P2.Y, fr[1].P1.Y);
    }

    [Fact]
    public void Kiem_tra_noi_dam_phat_hien_lech_va_cham_giua_nhip()
    {
        var fs = new List<FrameInfo>
        {
            new FrameInfo { Name = "1", P1 = new Pt3(0, 0, 3), P2 = new Pt3(5, 0, 3) },
            new FrameInfo { Name = "2", P1 = new Pt3(5.002, 0, 3), P2 = new Pt3(5.002, 4, 3) },   // lệch 2 mm đầu mút
            new FrameInfo { Name = "3", P1 = new Pt3(2.5, 0, 3), P2 = new Pt3(2.5, -3, 3) },      // chạm giữa nhịp dầm 1
            new FrameInfo { Name = "4", P1 = new Pt3(9, 9, 3), P2 = new Pt3(9, 12, 3) },
        };
        var issues = JointChecker.Check(fs, 3, 0.005);
        Assert.Contains(issues, i => i.Kind == "Đầu mút lệch");
        Assert.Contains(issues, i => i.Kind.StartsWith("Chạm giữa nhịp") && i.B == "1");
        Assert.DoesNotContain(issues, i => i.A == "4" || i.B == "4");
    }
}

public class TJunctionTests
{
    static BuildSettings S() => new BuildSettings { CadUnitToM = 0.001, StoryElevation = 3, StoryHeight = 3, ConcreteBeamSlab = "4000Psi", BeamB = 300, BeamH = 600, SnapTolMm = 1 };

    [Fact]
    public void Dam_phu_chan_giua_dam_chinh_thi_dam_chinh_bi_chia_tai_nut_chung()
    {
        var g = new FakeGateway();
        var main = CadEntity.Line(0, 0, 8000, 0); main.Handle = "M";
        var sec = CadEntity.Line(3000, 0.0004, 3000, 5000); sec.Handle = "S";   // đầu dầm phụ lệch 0.4 mm so với trục dầm chính
        var r = new ModelBuilder(g, S()).AssignBeams(new[] { main, sec });
        var lm = r.Links.Single(l => l.Handle == "M"); var ls = r.Links.Single(l => l.Handle == "S");
        Assert.Equal(2, lm.Parts.Count); Assert.Single(ls.Parts);
        var node = ls.Parts[0].Pts[0];
        Assert.Equal(node.X, lm.Parts[0].Pts[1].X); Assert.Equal(node.Y, lm.Parts[0].Pts[1].Y);
        Assert.Equal(node.X, lm.Parts[1].Pts[0].X); Assert.Equal(node.Y, lm.Parts[1].Pts[0].Y);
        Assert.Equal(3, g.FramesByName.Count);
    }

    [Fact]
    public void Dam_phu_dung_sau_van_chia_duoc_dam_chinh_khi_dong_bo_lai()
    {
        var g = new FakeGateway(); var st = new LinkStore();
        var main = CadEntity.Line(0, 0, 8000, 0); main.Handle = "M";
        var r1 = new ModelBuilder(g, S()).AssignBeams(new[] { main });
        foreach (var l in r1.Links) st.ByHandle[l.Handle] = l;
        Assert.Single(st.ByHandle["M"].Parts);
        var sec = CadEntity.Line(3000, 0, 3000, 5000); sec.Handle = "S";
        var r2 = new ModelBuilder(g, S()).AssignBeams(new[] { sec });
        foreach (var l in r2.Links) st.ByHandle[l.Handle] = l;
        var cad = new Dictionary<string, CadEntity> { ["M"] = main, ["S"] = sec };
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(2, st.ByHandle["M"].Parts.Count);                       // dầm chính được chia lại
        var again = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);   // ổn định, không làm lại
        Assert.Equal(0, again.Pushed);
        var back = LinkStore.FromText(st.ToText());                           // lưu / đọc lại
        Assert.Equal(new[] { 0, 0 }, back.ByHandle["M"].Parts.Select(p => p.Seg).ToArray());
        Assert.Equal(0, Synchronizer.Run(g, back, cad, SyncMode.CadToEtabs, true).Pushed);
    }

    [Fact]
    public void Keo_dam_chinh_tu_ETABS_ve_CAD_van_dung_khi_bi_chia()
    {
        var g = new FakeGateway(); var st = new LinkStore();
        var main = CadEntity.Line(0, 0, 8000, 0); main.Handle = "M";
        var sec = CadEntity.Line(3000, 0, 3000, 5000); sec.Handle = "S";
        var r = new ModelBuilder(g, S()).AssignBeams(new[] { main, sec });
        foreach (var l in r.Links) st.ByHandle[l.Handle] = l;
        var cad = new Dictionary<string, CadEntity> { ["M"] = main, ["S"] = sec };
        // dời toàn bộ dầm chính +1 m theo Y bên ETABS (cả hai đoạn)
        foreach (var p in st.ByHandle["M"].Parts) { var f = g.FramesByName[p.EtabsName]; f.P1 = new Pt3(f.P1.X, f.P1.Y + 1, f.P1.Z); f.P2 = new Pt3(f.P2.X, f.P2.Y + 1, f.P2.Z); }
        var rep = Synchronizer.Run(g, st, cad, SyncMode.EtabsToCad, true, new HashSet<string> { "M" });
        var edit = rep.Edits.Single(x => x.Handle == "M");
        Assert.Equal(0, edit.Vertices[0].X, 3); Assert.Equal(1000, edit.Vertices[0].Y, 3);
        Assert.Equal(8000, edit.Vertices[1].X, 3); Assert.Equal(1000, edit.Vertices[1].Y, 3);
    }
}
