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
    public void Doi_sang_mo_hinh_ETABS_moi_van_dung_lai_tiet_dien()
    {
        var (g, st, cad, news) = Imported();
        st = LinkStore.FromText(st.ToText());                         // ghi / đọc lại như khi lưu DWG
        Assert.All(st.ByHandle.Values.SelectMany(l => l.Parts), p => Assert.NotNull(p.Def));
        var g2 = new FakeGateway();                                   // mô hình ETABS mới, trống
        var rep = Synchronizer.Run(g2, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(st.ByHandle.Count, rep.Pushed);
        Assert.Contains(g2.Sections, x => x.StartsWith("B250x500"));
        Assert.Contains(g2.Sections, x => x.StartsWith("C300x600"));
        Assert.Equal(st.ByHandle.Count, g2.FramesByName.Count + g2.AreasByName.Count);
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

    [Fact]
    public void Lien_ket_bi_lui_theo_Undo_thi_CAD_to_ETABS_van_dua_ETABS_ve_dung_nhu_CAD()
    {
        // Undo xoá: bảng liên kết còn nguyên (không có tombstone) nhưng ETABS đã mất đối tượng
        var (g, st, cad, news) = Imported();
        var h = H(news, PartKind.Beam); var name = st.ByHandle[h].Parts[0].EtabsName;
        g.DeleteFrame(name);
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true, new HashSet<string> { h });
        Assert.Equal(1, rep.Pushed); Assert.True(g.FramesByName.ContainsKey(name));

        // Undo di chuyển: bản ghi liên kết ở vị trí cũ, ETABS còn ở vị trí mới, CAD đã về vị trí cũ
        var h2 = H(news, PartKind.Column); var p2 = st.ByHandle[h2].Parts[0];
        var f = g.FramesByName[p2.EtabsName]; f.P1 = new Pt3(5, 5, f.P1.Z); f.P2 = new Pt3(5, 5, f.P2.Z);
        Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true, new HashSet<string> { h2 });
        Assert.Equal(1.0, g.FramesByName[p2.EtabsName].P1.X, 6);
        // chế độ 2 chiều vẫn coi "ETABS bị xoá" là thao tác của người dùng bên ETABS (không tự dựng lại)
        g.DeleteFrame(name);
        Synchronizer.Run(g, st, cad, SyncMode.Both, true, new HashSet<string> { h });
        Assert.False(g.FramesByName.ContainsKey(name));
    }

    [Fact]
    public void Xoa_cung_phai_ve_lai_man_hinh_ETABS()
    {
        var (g, st, cad, news) = Imported();
        cad.Remove(H(news, PartKind.Beam));
        int before = g.Refreshes;
        Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.True(g.Refreshes > before);
    }

    [Fact]
    public void Khoi_phuc_dam_van_duoc_du_ETABS_khong_nhan_ten_cu()
    {
        var (g, st, cad, news) = Imported();
        var h = H(news, PartKind.Beam); var ent = cad[h]; var name = st.ByHandle[h].Parts[0].EtabsName;
        cad.Remove(h);
        Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        g.RejectUserNames = true;
        cad[h] = ent;                                                   // Undo
        var rep = Synchronizer.Run(g, st, cad, SyncMode.CadToEtabs, true);
        Assert.Equal(1, rep.Restored);
        var now = st.ByHandle[h].Parts[0].EtabsName;                    // tên mới được ghi lại vào liên kết
        Assert.True(g.FramesByName.ContainsKey(now));
        Assert.Equal(4.0, g.FramesByName[now].P2.X, 6);
    }
}
