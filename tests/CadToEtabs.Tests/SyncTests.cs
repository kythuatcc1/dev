using System.Collections.Generic;
using System.Linq;
using CadToEtabs.Core;
using Xunit;

public class SyncTests
{
    static BuildSettings S() => new BuildSettings { ConcreteColumn = "4000Psi", ConcreteWall = "4000Psi", ConcreteBeamSlab = "4000Psi", Story = "L18", StoryHeight = 3.3, PointSpring = "PSpr1", LoadPattern = "BW" };

    static CadEntity H(CadEntity e, string h) { e.Handle = h; return e; }

    static (FakeGateway g, LinkStore store, Dictionary<string, CadEntity> cad) Setup(PartKind kind, CadEntity e)
    {
        var g = new FakeGateway(); var store = new LinkStore();
        var b = new ModelBuilder(g, S());
        var r = kind switch
        {
            PartKind.Beam => b.AssignBeams(new[] { e }),
            PartKind.Column => b.AssignColumns(new[] { e }),
            PartKind.Slab => b.AssignSlabs(new[] { e }),
            PartKind.Wall => b.AssignWalls(new[] { e }),
            _ => b.AssignPointSprings(new[] { e }),
        };
        foreach (var l in r.Links) store.ByHandle[l.Handle] = l;
        return (g, store, new Dictionary<string, CadEntity> { [e.Handle] = e });
    }

    [Fact]
    public void Khong_doi_gi_thi_khong_lam_gi()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Line(0, 0, 4000, 0), "A1"));
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Equal(1, rep.Unchanged); Assert.Equal(0, rep.Pushed + rep.Pulled);
    }

    [Fact]
    public void Dich_dam_trong_CAD_thi_ETABS_doi_theo_giu_ten_va_tai()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Line(0, 0, 4000, 0), "A1"));
        var name = st.ByHandle["A1"].Parts[0].EtabsName;
        g.SetFrameUniformLoad(name, "BW", 9.9, true);
        cad["A1"].Vertices[1] = new Pt2(6000, 0); // kéo dài dầm
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Equal(1, rep.Pushed);
        var f = g.FramesByName[name];                       // vẫn cùng tên
        Assert.Equal(6.0, f.P2.X, 6);
        Assert.Equal(9.9, g.Loads[(name, "BW")], 9);          // tải được giữ
        Assert.Single(g.FramesByName);
        Assert.Equal(0, Synchronizer.Run(g, st, cad, SyncMode.Both, true).Pushed); // lần sau không đổi
    }

    [Fact]
    public void Them_doan_vao_polyline_dam_thi_them_dam_moi()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(4000, 0) }, false), "A2"));
        cad["A2"].Vertices.Add(new Pt2(4000, 3000));
        Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Equal(2, g.FramesByName.Count);
        cad["A2"].Vertices.RemoveAt(2);
        Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Single(g.FramesByName);
    }

    [Fact]
    public void Xoa_trong_CAD_xoa_trong_ETABS_neu_bat_tuy_chon()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Line(0, 0, 4000, 0), "A1"));
        cad.Clear();
        Synchronizer.Run(g, st, cad, SyncMode.Both, false);
        Assert.Single(g.FramesByName); Assert.Single(st.ByHandle);
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Empty(g.FramesByName); Assert.Empty(st.ByHandle); Assert.Equal(1, rep.DeletedInEtabs);
    }

    [Fact]
    public void Sua_dam_trong_ETABS_thi_CAD_doi_theo()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Line(0, 0, 4000, 0), "A1"));
        var name = st.ByHandle["A1"].Parts[0].EtabsName;
        g.FramesByName[name].P2 = new Pt3(5, 2, 63.2); // ETABS: đầu cuối dời tới (5 m, 2 m)
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Equal(1, rep.Pulled);
        var edit = rep.Edits.Single();
        Assert.Equal(0, edit.Vertices[0].X, 6); Assert.Equal(5000, edit.Vertices[1].X, 6); Assert.Equal(2000, edit.Vertices[1].Y, 6);
        // áp dụng sửa vào CAD rồi chạy lại: ổn định
        cad["A1"].Vertices = edit.Vertices;
        Assert.Equal(1, Synchronizer.Run(g, st, cad, SyncMode.Both, true).Unchanged);
    }

    [Fact]
    public void Che_do_mot_chieu_khong_di_nguoc()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Line(0, 0, 4000, 0), "A1"));
        g.FramesByName[st.ByHandle["A1"].Parts[0].EtabsName].P2 = new Pt3(5, 2, 63.2);
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Empty(rep.Edits); Assert.Equal(0, rep.Pulled);
    }

    [Fact]
    public void Sua_ca_hai_phia_CAD_thang()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Line(0, 0, 4000, 0), "A1"));
        var name = st.ByHandle["A1"].Parts[0].EtabsName;
        g.FramesByName[name].P2 = new Pt3(9, 9, 63.2);
        cad["A1"].Vertices[1] = new Pt2(6000, 0);
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Equal(1, rep.Conflicts);
        Assert.Equal(6.0, g.FramesByName[name].P2.X, 6); Assert.Equal(0.0, g.FramesByName[name].P2.Y, 6);
    }

    [Fact]
    public void Doi_cot_trong_ETABS_thi_hinh_cot_CAD_tinh_tien()
    {
        var rect = H(CadEntity.Poly(new[] { new Pt2(800, 1600), new Pt2(1200, 1600), new Pt2(1200, 2400), new Pt2(800, 2400) }, true), "C1");
        var (g, st, cad) = Setup(PartKind.Column, rect);
        var f = g.FramesByName.Values.Single();
        f.P1 = new Pt3(2.0, 2.0, f.P1.Z); f.P2 = new Pt3(2.0, 2.0, f.P2.Z); // dời tâm (1,2) → (2,2)
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        var v = rep.Edits.Single().Vertices;
        Assert.Equal(1800, v[0].X, 6); Assert.Equal(1600, v[0].Y, 6); Assert.Equal(2200, v[2].X, 6);
    }

    [Fact]
    public void Doi_san_nguoc_chieu_kim_dong_ho_van_dung()
    {
        var cw = H(CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(0, 3000), new Pt2(3000, 3000), new Pt2(3000, 0) }, true), "S1");
        var (g, st, cad) = Setup(PartKind.Slab, cw);
        Assert.True(st.ByHandle["S1"].Parts[0].Reversed);
        var a = g.AreasByName.Values.Single();
        a.Pts = a.Pts.Select(p => p.X > 2 ? new Pt3(p.X + 1, p.Y, p.Z) : p).ToList(); // mở rộng cạnh phải thêm 1 m
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        var v = rep.Edits.Single().Vertices;
        Assert.Equal(new[] { 0.0, 0, 4000, 4000 }, v.Select(p => p.X));
        Assert.Equal(new[] { 0.0, 3000, 3000, 0 }, v.Select(p => p.Y));
    }

    [Fact]
    public void Bang_lien_ket_luu_va_doc_lai_y_nguyen()
    {
        var (g, st, cad) = Setup(PartKind.Beam, H(CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(4000, 0), new Pt2(4000, 3000) }, false), "2F|x"));
        var text = st.ToText();
        var st2 = LinkStore.FromText(text);
        Assert.Equal(text, st2.ToText());
        Assert.Equal(2, st2.ByHandle["2F|x"].Parts.Count);
    }

    [Fact]
    public void Nhap_doi_tuong_co_san_trong_ETABS_vao_CAD()
    {
        var g = new FakeGateway();
        g.EnsureFrameRect("C300x600", "4000Psi", 0.6, 0.3);
        var col = g.AddFrame(new Pt3(1, 2, 59.9), new Pt3(1, 2, 63.2), "C300x600");
        g.EnsureFrameRect("B250x500", "4000Psi", 0.5, 0.25);
        g.AddFrame(new Pt3(0, 0, 63.2), new Pt3(4, 0, 63.2), "B250x500");
        g.AddFrame(new Pt3(0, 0, 40), new Pt3(4, 0, 40), "B250x500"); // tầng khác → bỏ qua
        g.AddArea(new[] { new Pt3(0, 0, 63.2), new Pt3(4, 0, 63.2), new Pt3(4, 3, 63.2), new Pt3(0, 3, 63.2) }, "S150");
        g.AddArea(new[] { new Pt3(0, 0, 59.9), new Pt3(4, 0, 59.9), new Pt3(4, 0, 63.2), new Pt3(0, 0, 63.2) }, "W200");
        g.WallThickness["W200"] = 0.2; g.WallThickness["S150"] = 0.15;

        var st = new LinkStore();
        var news = Synchronizer.FindNewInEtabs(g, st, "L18", 63.2, 0.001);
        Assert.Equal(new[] { PartKind.Column, PartKind.Beam, PartKind.Wall, PartKind.Slab }, news.Select(n => n.Kind).OrderBy(k => k));
        var c = news.Single(n => n.Kind == PartKind.Column);
        Assert.True(c.Closed); Assert.Equal(4, c.Vertices.Count);
        Assert.Equal(850, c.Vertices[0].X, 6);   // tâm 1000 ± b/2=150
        Assert.Equal(1700, c.Vertices[0].Y, 6);  // 2000 − h/2=300

        // đăng ký liên kết rồi đồng bộ: không có gì đổi, và lần nhập sau không trùng
        int i = 0;
        var cad = new Dictionary<string, CadEntity>();
        foreach (var n in news)
        {
            n.Link.Handle = "N" + i++;
            st.ByHandle[n.Link.Handle] = n.Link;
            cad[n.Link.Handle] = n.IsCircle ? CadEntity.Circle(n.Vertices[0].X, n.Vertices[0].Y, n.Radius)
                : n.Vertices.Count == 2 && !n.Closed ? CadEntity.Line(n.Vertices[0].X, n.Vertices[0].Y, n.Vertices[1].X, n.Vertices[1].Y)
                : CadEntity.Poly(n.Vertices, n.Closed);
            cad[n.Link.Handle].Handle = n.Link.Handle;
        }
        var rep = Synchronizer.Run(g, st, cad, SyncMode.Both, true);
        Assert.Equal(0, rep.Pushed + rep.Pulled);
        Assert.Empty(Synchronizer.FindNewInEtabs(g, st, "L18", 63.2, 0.001));
    }

    [Fact]
    public void Tu_dung_theo_layer_chi_dung_dung_loai_va_hinh_dang()
    {
        var g = new FakeGateway(); var s = S();
        s.LayerColumn = "COT"; s.LayerBeam = "dam"; s.LayerSlab = "SAN";
        var ents = new[] {
            H(CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(400, 0), new Pt2(400, 400), new Pt2(0, 400) }, true, "COT"), "1"),
            H(CadEntity.Line(0, 0, 4000, 0, "DAM"), "2"),                    // khác hoa thường vẫn nhận
            H(CadEntity.Line(0, 0, 4000, 0, "SAN"), "3"),                    // line ở layer sàn → bỏ qua
            H(CadEntity.Line(0, 0, 4000, 0, "TEXT"), "4"),                   // layer lạ → bỏ qua
        };
        var r = new ModelBuilder(g, s).AssignAuto(ents);
        Assert.Equal(2, r.Created); Assert.Equal(1, r.Skipped);
        Assert.Equal(new[] { "1", "2" }, r.Links.Select(l => l.Handle).OrderBy(x => x));
        Assert.Equal(2, g.FramesByName.Count);
    }

    [Fact]
    public void Vach_ve_dang_vung_chu_nhat_la_mot_vach_theo_duong_tim()
    {
        // vách dài 3000 (X), dày 250 (Y) — hatch / solid đọc ra polyline kín
        var rect = H(CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(3000, 0), new Pt2(3000, 250), new Pt2(0, 250) }, true), "V1");
        var (g, st, cad) = Setup(PartKind.Wall, rect);
        var a = g.AreasByName.Values.Single();            // chỉ 1 vách, không phải 4
        Assert.Equal("W250", a.Section);
        Assert.Equal(new[] { 0.0, 3.0 }, a.Pts.Where(p => p.Z < 63).Select(p => p.X).OrderBy(x => x));
        Assert.All(a.Pts.Where(p => p.Z < 63), p => Assert.Equal(0.125, p.Y, 9));
        Assert.Equal(1, Synchronizer.Run(g, st, cad, SyncMode.Both, true).Unchanged);

        // ETABS kéo dài vách thêm 1 m về phía +X → hình CAD dài thêm, dày không đổi
        var area = g.AreasByName.Values.Single();
        area.Pts = area.Pts.Select(p => p.X > 2 ? new Pt3(4, p.Y, p.Z) : p).ToList();
        var v = Synchronizer.Run(g, st, cad, SyncMode.Both, true).Edits.Single().Vertices;
        Assert.Equal(new[] { 0.0, 4000, 4000, 0 }, v.Select(p => p.X));
        Assert.Equal(new[] { 0.0, 0, 250, 250 }, v.Select(p => System.Math.Round(p.Y, 6)));
    }

    [Fact]
    public void Vach_vung_kin_khong_phai_chu_nhat_bi_bo_qua()
    {
        var l = H(CadEntity.Poly(new[] { new Pt2(0, 0), new Pt2(3000, 0), new Pt2(3000, 250), new Pt2(250, 250), new Pt2(250, 2000), new Pt2(0, 2000) }, true), "V2");
        var g = new FakeGateway();
        var r = new ModelBuilder(g, S()).AssignWalls(new[] { l });
        Assert.Equal(0, r.Created); Assert.Empty(g.AreasByName); Assert.NotEmpty(r.Messages);
    }

    [Fact]
    public void Nhap_vach_tu_ETABS_ve_thanh_vung_chu_nhat_dac_va_cot_cung_dac()
    {
        var g = new FakeGateway();
        g.AddArea(new[] { new Pt3(0, 0, 59.9), new Pt3(4, 0, 59.9), new Pt3(4, 0, 63.2), new Pt3(0, 0, 63.2) }, "W200");
        g.WallThickness["W200"] = 0.2;
        g.EnsureFrameRect("C300x600", "4000Psi", 0.6, 0.3);
        g.AddFrame(new Pt3(1, 2, 59.9), new Pt3(1, 2, 63.2), "C300x600");
        var news = Synchronizer.FindNewInEtabs(g, new LinkStore(), "L18", 63.2, 0.001);
        Assert.All(news, n => { Assert.True(n.Solid); Assert.True(n.Closed); Assert.Equal(4, n.Vertices.Count); });
        var wall = news.Single(n => n.Kind == PartKind.Wall);
        Assert.Equal(4000, wall.Vertices.Max(p => p.X) - wall.Vertices.Min(p => p.X), 6);
        Assert.Equal(200, wall.Vertices.Max(p => p.Y) - wall.Vertices.Min(p => p.Y), 6);
    }

    [Fact]
    public void Chon_loai_dong_bo_bo_qua_loai_khong_chon()
    {
        var g = new FakeGateway(); var store = new LinkStore();
        var b = new ModelBuilder(g, S());
        var beam = H(CadEntity.Line(0, 0, 4000, 0), "B"); var col = H(CadEntity.Circle(0, 0, 200), "C");
        foreach (var l in b.AssignBeams(new[] { beam }).Links.Concat(b.AssignColumns(new[] { col }).Links)) store.ByHandle[l.Handle] = l;
        var cad = new Dictionary<string, CadEntity> { ["B"] = beam, ["C"] = col };
        beam.Vertices[1] = new Pt2(6000, 0); col.Vertices[0] = new Pt2(1000, 1000);
        var rep = Synchronizer.Run(g, store, cad, SyncMode.Both, true, null, k => k == PartKind.Beam);
        Assert.Equal(1, rep.Pushed);                                  // chỉ dầm
        Assert.Equal(0.0, g.FramesByName.Values.Single(f => f.P1.Z != f.P2.Z).P1.X, 6); // cột chưa dịch
        // loại đã tắt cũng không được nhập từ ETABS
        Assert.Empty(Synchronizer.FindNewInEtabs(g, new LinkStore(), "L18", 63.2, 0.001, k => false));
    }
}
