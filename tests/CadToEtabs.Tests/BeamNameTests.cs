using System;
using System.Collections.Generic;
using System.Linq;
using CadToEtabs.Core;
using Xunit;

public class BeamNameTests
{
    static NamedBeam B(string k, double x1, double y1, double x2, double y2) => new NamedBeam { Key = k, A = new Pt2(x1, y1), B = new Pt2(x2, y2) };
    static BeamLabelText T(string s, double x, double y, double deg = 0) => new BeamLabelText { Text = s, Center = new Pt2(x, y), AngleRad = deg * Math.PI / 180 };

    [Fact]
    public void Text_song_song_ben_canh_gan_cho_dam_lien_tuc_va_danh_STT()
    {
        // dầm D1 liên tục 3 nhịp dọc trục X, text đặt trên nhịp giữa cách 400
        var bs = new List<NamedBeam> { B("a#0", 0, 0, 6000, 0), B("b#0", 12000, 0, 6000, 0), B("c#0", 12000, 0, 18000, 0) };
        var r = BeamNamer.Assign(bs, new[] { T("D1 (220x500)", 9000, 400) }, 1000);
        Assert.All(bs, b => Assert.Equal("D1 (220x500)", b.Name));
        Assert.Equal(new[] { 1, 2, 3 }, bs.Select(b => b.Span).ToArray());
        Assert.Equal(new[] { 1, 2, 3 }, bs.Select(b => b.Stt).ToArray());
        Assert.Equal(1, r.Direct); Assert.Equal(2, r.Propagated);
    }

    [Fact]
    public void Text_vuong_goc_hoac_qua_xa_khong_gan()
    {
        var bs = new List<NamedBeam> { B("a#0", 0, 0, 6000, 0) };
        var r = BeamNamer.Assign(bs, new[] { T("D1", 3000, 300, 90), T("D2", 3000, 3000) }, 1000);
        Assert.Equal("", bs[0].Name); Assert.Equal(2, r.Unmatched.Count);
    }

    [Fact]
    public void Text_xoay_180_va_dam_doc()
    {
        var bs = new List<NamedBeam> { B("v#0", 0, 0, 0, 5000), B("v#1", 0, 5000, 0, 9000) };
        BeamNamer.Assign(bs, new[] { T("D5", -350, 7000, 270) }, 1000);
        Assert.Equal("D5", bs[0].Name); Assert.Equal(1, bs[0].Span); Assert.Equal(2, bs[1].Span);   // đứng: nhịp theo Y tăng
    }

    [Fact]
    public void Hai_ten_tren_cung_truc_tach_dung_cho()
    {
        var bs = new List<NamedBeam> { B("1#0", 0, 0, 5000, 0), B("2#0", 5000, 0, 10000, 0), B("3#0", 10000, 0, 15000, 0), B("4#0", 15000, 0, 20000, 0) };
        BeamNamer.Assign(bs, new[] { T("D1", 2500, 300), T("D2", 17500, 300) }, 1000);
        Assert.Equal(new[] { "D1", "D1", "D2", "D2" }, bs.Select(b => b.Name).ToArray());
        Assert.Equal(new[] { 1, 2, 1, 2 }, bs.Select(b => b.Span).ToArray());
        Assert.Equal(new[] { 1, 2, 3, 4 }, bs.Select(b => b.Stt).ToArray());
    }

    [Fact]
    public void Dam_song_song_gan_nhau_chon_dam_gan_text_hon()
    {
        var bs = new List<NamedBeam> { B("a#0", 0, 0, 6000, 0), B("b#0", 0, 1500, 6000, 1500) };
        BeamNamer.Assign(bs, new[] { T("DA", 3000, 300), T("DB", 3000, 1200) }, 1000);
        Assert.Equal("DA", bs[0].Name); Assert.Equal("DB", bs[1].Name);
    }

    [Fact]
    public void Ten_vao_lien_ket_day_sang_group_ETABS_va_xuat_nhap_CSV()
    {
        var g = new FakeGateway(); var st = new LinkStore();
        var s = new BuildSettings { CadUnitToM = 0.001, StoryElevation = 3, StoryHeight = 3, ConcreteBeamSlab = "4000Psi", BeamB = 220, BeamH = 500 };
        var e1 = CadEntity.Line(0, 0, 6000, 0); e1.Handle = "E1";
        var e2 = CadEntity.Line(6000, 0, 12000, 0); e2.Handle = "E2";
        foreach (var l in new ModelBuilder(g, s).AssignBeams(new[] { e1, e2 }).Links) st.ByHandle[l.Handle] = l;

        var bs = BeamNaming.FromLinks(st);
        BeamNamer.Assign(bs, new[] { T("D1", 3000, 350) }, 1000);
        Assert.Equal(2, BeamNaming.ApplyToLinks(st, bs));
        st = LinkStore.FromText(st.ToText());                                    // lưu DWG
        Assert.Equal("D1", st.ByHandle["E2"].Parts[0].CadName); Assert.Equal(2, st.ByHandle["E2"].Parts[0].Stt); Assert.Equal(2, st.ByHandle["E2"].Parts[0].Span);

        Assert.Equal(2, BeamNaming.PushGroups(g, st, null, null));
        Assert.Equal(2, g.Groups["CAD-D1"].Count);
        st.ByHandle["E2"].Parts[0].CadName = "D2";                               // đổi tên → chuyển group
        BeamNaming.PushGroups(g, st, null, null);
        Assert.Single(g.Groups["CAD-D1"]); Assert.Single(g.Groups["CAD-D2"]);

        var rows = BeamNaming.ExportRows(g, st);
        Assert.Equal(2, rows.Count); Assert.StartsWith("B", rows[0][1]);
        var csv = rows.Select(r => BeamNamer.ParseCsvLine(BeamNamer.CsvLine(r))).ToList();
        csv[0][3] = "D9, nhịp biên"; csv[0][4] = "7";                             // sửa trong Excel (có dấu phẩy)
        csv = csv.Select(r => BeamNamer.ParseCsvLine(BeamNamer.CsvLine(r))).ToList();
        Assert.Equal(2, BeamNaming.ImportRows(g, st, csv, null));
        Assert.Contains(st.ByHandle.Values.SelectMany(l => l.Parts), p => p.CadName == "D9, nhịp biên" && p.Stt == 7);
    }

    [Fact]
    public void STT_toan_tang_dam_lien_tuc_lien_nhau_va_dam_gan_nhau_lien_so()
    {
        // trục Y=0: D1 2 nhịp; trục Y=6000: D2 2 nhịp (cùng tên D1 lặp lại ở trục khác vẫn tách riêng); dầm dọc X=0: D3
        var bs = new List<NamedBeam>
        {
            B("y6a", 0, 6000, 5000, 6000), B("y0b", 5000, 0, 10000, 0), B("x0", 0, 0, 0, 6000),
            B("y6b", 5000, 6000, 10000, 6000), B("y0a", 0, 0, 5000, 0),
        };
        BeamNamer.Assign(bs, new[] { T("D1", 2500, 300), T("D1", 2500, 6300), T("D3", -300, 3000, 90) }, 1000);
        var order = bs.OrderBy(b => b.Stt).Select(b => b.Key + ":" + b.Name + "/" + b.Span).ToArray();
        Assert.Equal(new[] { "y0a:D1/1", "y0b:D1/2", "y6a:D1/1", "y6b:D1/2", "x0:D3/1" }, order);
    }

    [Fact]
    public void Lay_ten_tu_group_ETABS_ve_CAD_va_vi_tri_text()
    {
        var g = new FakeGateway(); var st = new LinkStore();
        var s = new BuildSettings { CadUnitToM = 0.001, StoryElevation = 3, StoryHeight = 3, ConcreteBeamSlab = "4000Psi", BeamB = 220, BeamH = 500 };
        var e1 = CadEntity.Line(6000, 0, 12000, 0); e1.Handle = "E1";              // vẽ không theo thứ tự
        var e2 = CadEntity.Line(0, 0, 6000, 0); e2.Handle = "E2";
        var e3 = CadEntity.Line(0, 0, 0, 5000); e3.Handle = "E3";
        foreach (var l in new ModelBuilder(g, s).AssignBeams(new[] { e1, e2, e3 }).Links) st.ByHandle[l.Handle] = l;
        st.ByHandle["E3"].Parts[0].CadName = "CU";                                // tên cũ, ETABS không có group
        foreach (var h in new[] { "E1", "E2" }) g.SetFrameGroup(st.ByHandle[h].Parts[0].EtabsName, "CAD-D7", false);

        var bs = BeamNaming.PullGroups(g, st, null, 1, out int got, out int miss);
        Assert.Equal(2, got); Assert.Equal(1, miss);
        Assert.Equal("D7", st.ByHandle["E1"].Parts[0].CadName);
        Assert.Equal(1, st.ByHandle["E2"].Parts[0].Span); Assert.Equal(2, st.ByHandle["E1"].Parts[0].Span);
        Assert.Equal(1, st.ByHandle["E2"].Parts[0].Stt); Assert.Equal(3, st.ByHandle["E3"].Parts[0].Stt);
        Assert.Equal("CU", st.ByHandle["E3"].Parts[0].CadName);

        var lab = BeamNamer.RunLabels(bs, 100);
        Assert.Equal(2, lab.Count);
        var d7 = lab.Single(x => x.name == "D7");
        Assert.Equal(6000, d7.at.X, 6); Assert.Equal(100, d7.at.Y, 6); Assert.Equal(0, d7.angleRad, 6);
        var cu = lab.Single(x => x.name == "CU");
        Assert.Equal(-100, cu.at.X, 6); Assert.Equal(2500, cu.at.Y, 6);              // dầm đứng: text bên trái, đọc từ dưới lên

        Assert.Equal(3, BeamNaming.Labels(g, st, null).Count);
    }
}
