using System.Collections.Generic;
using System.Linq;
using CadToEtabs.Core;
using Xunit;

public class ImportedSyncTests
{
    // Mô phỏng: nhập từ ETABS → "vẽ" vào CAD (đúng như CE_NHAP) → sửa / xoá trong CAD → đồng bộ
    static (FakeGateway g, LinkStore st, Dictionary<string, CadEntity> cad, List<NewCadObject> news) Imported()
    {
        var g = new FakeGateway();
        g.EnsureFrameRect("C300x600", "B30", 0.6, 0.3);
        g.AddFrame(new Pt3(1, 2, 59.9), new Pt3(1, 2, 63.2), "C300x600");
        g.EnsureFrameRect("B250x500", "B30", 0.5, 0.25);
        g.AddFrame(new Pt3(0, 0, 63.2), new Pt3(4, 0, 63.2), "B250x500");
        g.AddArea(new[] { new Pt3(0, 5, 59.9), new Pt3(4, 5, 59.9), new Pt3(4, 5, 63.2), new Pt3(0, 5, 63.2) }, "W200");
        g.AddArea(new[] { new Pt3(0, 0, 63.2), new Pt3(4, 0, 63.2), new Pt3(4, 3, 63.2), new Pt3(0, 3, 63.2) }, "S150");
        g.WallThickness["W200"] = 0.2; g.WallThickness["S150"] = 0.15;
        var st = new LinkStore(); var cad = new Dictionary<string, CadEntity>();
        var news = Synchronizer.FindNewInEtabs(g, st, "T1", 63.2, 0.001);
        int i = 0;
        foreach (var n in news)
        {
            n.Link.Handle = "H" + i++; st.ByHandle[n.Link.Handle] = n.Link;
            cad[n.Link.Handle] = n.IsCircle ? CadEntity.Circle(n.Vertices[0].X, n.Vertices[0].Y, n.Radius)
                : !n.Closed && n.Vertices.Count == 2 ? CadEntity.Line(n.Vertices[0].X, n.Vertices[0].Y, n.Vertices[1].X, n.Vertices[1].Y)
                : CadEntity.Poly(n.Vertices, n.Closed);
            cad[n.Link.Handle].Handle = n.Link.Handle;
        }
        // lưu / nạp lại như khi ghi vào DWG
        st = LinkStore.FromText(st.ToText());
        return (g, st, cad, news);
    }

    static string H(List<NewCadObject> news, PartKind k) => "H" + news.FindIndex(n => n.Kind == k);

    static void Move(CadEntity e, double dx, double dy)
    { for (int i = 0; i < e.Vertices.Count; i++) e.Vertices[i] = new Pt2(e.Vertices[i].X + dx, e.Vertices[i].Y + dy); }

    [Theory]
    [InlineData(PartKind.Column)]
    [InlineData(PartKind.Beam)]
    [InlineData(PartKind.Wall)]
    [InlineData(PartKind.Slab)]
    public void Di_chuyen_trong_CAD_thi_ETABS_doi_theo(PartKind k)
    {
        var (g, st, cad, news) = Imported();
        var h = H(news, k);
        var before = st.ByHandle[h].Parts[0].EtabsName;
        Move(cad[h], 1000, 0);
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(1, rep.Pushed);
        // đối tượng ETABS tương ứng đã dịch +1 m theo X
        var p = st.ByHandle[h].Parts[0];
        double x = k == PartKind.Column || k == PartKind.Beam ? g.FramesByName[p.EtabsName].P1.X : g.AreasByName[p.EtabsName].Pts.Min(q => q.X);
        double x0 = k == PartKind.Column ? 1 : 0;
        Assert.Equal(x0 + 1, x, 6);
    }

    [Theory]
    [InlineData(PartKind.Column)]
    [InlineData(PartKind.Beam)]
    [InlineData(PartKind.Wall)]
    [InlineData(PartKind.Slab)]
    public void Xoa_trong_CAD_thi_ETABS_xoa_theo(PartKind k)
    {
        var (g, st, cad, news) = Imported();
        var h = H(news, k); var part = st.ByHandle[h].Parts[0];
        cad.Remove(h);
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(1, rep.DeletedInEtabs);
        Assert.False(g.FramesByName.ContainsKey(part.EtabsName) && (k == PartKind.Column || k == PartKind.Beam));
        Assert.False(g.AreasByName.ContainsKey(part.EtabsName) && (k == PartKind.Wall || k == PartKind.Slab));
    }

    [Theory]
    [InlineData(PartKind.Column)]
    [InlineData(PartKind.Beam)]
    [InlineData(PartKind.Wall)]
    [InlineData(PartKind.Slab)]
    public void Undo_xoa_trong_CAD_thi_ETABS_duoc_khoi_phuc_cung_ten_va_tai(PartKind k)
    {
        var (g, st, cad, news) = Imported();
        var h = H(news, k); var ent = cad[h]; var name = st.ByHandle[h].Parts[0].EtabsName;
        if (k == PartKind.Beam) g.SetFrameUniformLoad(name, "BW", 7.5, true);
        cad.Remove(h);
        Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.False(g.FramesByName.ContainsKey(name) || g.AreasByName.ContainsKey(name));
        Assert.Single(st.Deleted);
        st = LinkStore.FromText(st.ToText());                        // qua DWG: tombstone vẫn còn
        Assert.Single(st.Deleted);

        cad[h] = ent;                                                // UNDO: đối tượng CAD xuất hiện lại, cùng Handle
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(1, rep.Restored); Assert.Empty(st.Deleted);
        Assert.True(g.FramesByName.ContainsKey(name) || g.AreasByName.ContainsKey(name));   // đúng tên cũ
        if (k == PartKind.Beam) Assert.Equal(7.5, g.Loads[(name, "BW")], 9);
        Assert.Equal(0, Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true).Pushed);   // ổn định, không dựng lại nữa
    }

    [Fact]
    public void Undo_di_chuyen_dua_ETABS_ve_cho_cu()
    {
        var (g, st, cad, news) = Imported();
        var h = H(news, PartKind.Beam); var name = st.ByHandle[h].Parts[0].EtabsName;
        Move(cad[h], 0, 2000); Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(2.0, g.FramesByName[name].P1.Y, 6);
        Move(cad[h], 0, -2000);                                      // UNDO
        Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(0.0, g.FramesByName[name].P1.Y, 6);
    }
}
