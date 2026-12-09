using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace CadToEtabs.Core
{
    /// <summary>Từ một đối tượng CAD + thông số, lập danh sách đối tượng ETABS cần có (hàm thuần, không gọi ETABS).</summary>
    public static class Planner
    {
        static string N(double mm) => Math.Round(mm).ToString(CultureInfo.InvariantCulture);

        /// <param name="s">Thông số, <c>StoryElevation</c> đã phải có giá trị.</param>
        public static List<Part> Plan(PartKind kind, CadEntity e, BuildSettings s, string keepSection, List<string> msgs, Snapper snap = null)
        {
            double k = s.CadUnitToM, top = s.StoryElevation, bot = top - s.StoryHeight;
            Pt3 P(Pt2 p, double z) { var q = new Pt3(p.X * k, p.Y * k, z); return snap != null ? snap.Snap(q) : Snapper.Round(q); }
            var list = new List<Part>();
            string Sec(string auto) => string.IsNullOrEmpty(keepSection) ? auto : keepSection;
            SectionDef Def(SectionDef d) => string.IsNullOrEmpty(keepSection) ? d : null;

            switch (kind)
            {
                case PartKind.Column:
                {
                    Pt2 c = e.Anchor(); double ang = 0; string name; SectionDef def;
                    if (e.Kind == CadKind.Circle && s.ColumnSizeFromCad)
                    {
                        double d = 2 * e.Radius * k * 1000;
                        name = "C" + N(d) + "D";
                        def = new SectionDef { Type = SecType.Circle, Name = name, Material = s.ConcreteColumn, A = d / 1000 };
                    }
                    else
                    {
                        double b = s.ColumnB, h = s.ColumnH;
                        if (s.ColumnSizeFromCad && e.Kind == CadKind.Polyline && e.Closed &&
                            Geo.TryRectangle(e.Vertices, 2, out var l1, out var l2, out var a))
                        {
                            b = l1 * k * 1000; h = l2 * k * 1000; ang = a;
                            if (Math.Abs(ang - 90) < 0.5) { ang = 0; var t = b; b = h; h = t; }
                            else if (ang < 0.5 || ang > 179.5) ang = 0;
                        }
                        else if (s.ColumnSizeFromCad && e.Kind == CadKind.Polyline)
                            msgs?.Add($"Cột tại {c}: không phải hình chữ nhật, dùng kích thước nhập tay {N(b)}x{N(h)}.");
                        name = "C" + N(b) + "x" + N(h);
                        // T2 (bề rộng, theo X khi góc 0) = b; T3 (chiều sâu, theo Y) = h
                        def = new SectionDef { Type = SecType.Rect, Name = name, Material = s.ConcreteColumn, A = h / 1000, B = b / 1000 };
                    }
                    list.Add(new Part { Kind = kind, Section = Sec(name), Angle = ang, Def = Def(def),
                        Pts = { P(c, bot), P(c, top) } });
                    break;
                }
                case PartKind.Beam:
                {
                    string name = "B" + N(s.BeamB) + "x" + N(s.BeamH);
                    var def = new SectionDef { Type = SecType.Rect, Name = name, Material = s.ConcreteBeamSlab, A = s.BeamH / 1000, B = s.BeamB / 1000 };
                    int segNo = 0;
                    foreach (var (a, b) in e.Segments())
                    {
                        if (Geo.Dist(a, b) * k < 1e-3) continue;
                        var pa = P(a, top); var pb = P(b, top);
                        snap?.AddBeamEnd(pa); snap?.AddBeamEnd(pb);
                        // dầm chính bị đầu dầm phụ chạm vào giữa nhịp → chia tại đó để ETABS có chung một nút
                        var chain = new List<Pt3> { pa };
                        if (snap != null) chain.AddRange(snap.BeamEndsOnSpan(pa, pb));
                        chain.Add(pb);
                        for (int i = 0; i + 1 < chain.Count; i++)
                            list.Add(new Part { Kind = kind, Section = Sec(name), Def = Def(def), Seg = segNo, Pts = { chain[i], chain[i + 1] } });
                        segNo++;
                    }
                    break;
                }
                case PartKind.Wall:
                {
                    string name = "W" + N(s.WallT);
                    var def = new SectionDef { Type = SecType.Wall, Name = name, Material = s.ConcreteWall, A = s.WallT / 1000 };
                    if (e.Kind == CadKind.Polyline && e.Closed)
                    {
                        // Vách vẽ dạng vùng (hatch / solid / block / polyline kín): hình chữ nhật dày × dài → một vách theo đường tim
                        if (!TryWallRect(e.Vertices, out var wa, out var wb, out var thick))
                        { msgs?.Add($"Vách tại {e.Anchor()}: vùng kín không phải hình chữ nhật, đã bỏ qua."); break; }
                        double tmm = thick * k * 1000;
                        name = "W" + N(tmm);
                        def = new SectionDef { Type = SecType.Wall, Name = name, Material = s.ConcreteWall, A = tmm / 1000 };
                        list.Add(new Part { Kind = kind, Section = Sec(name), Def = Def(def), Pts = { P(wa, bot), P(wb, bot), P(wb, top), P(wa, top) } });
                        break;
                    }
                    foreach (var (a, b) in e.Segments())
                    {
                        if (Geo.Dist(a, b) * k < 1e-3) continue;
                        list.Add(new Part { Kind = kind, Section = Sec(name), Def = Def(def),
                            Pts = { P(a, bot), P(b, bot), P(b, top), P(a, top) } });
                    }
                    break;
                }
                case PartKind.Slab:
                {
                    if (e.Kind != CadKind.Polyline || !e.Closed || e.Vertices.Count < 3) break;
                    string name = "S" + N(s.SlabT);
                    var v = e.Vertices.ToList(); bool rev = Geo.SignedArea(v) < 0;
                    if (rev) v.Reverse(); // pháp tuyến hướng lên
                    list.Add(new Part { Kind = kind, Section = Sec(name), Reversed = rev,
                        Def = Def(new SectionDef { Type = SecType.Slab, Name = name, Material = s.ConcreteBeamSlab, A = s.SlabT / 1000 }),
                        Pts = v.Select(p => P(p, top)).ToList() });
                    break;
                }
                case PartKind.Spring:
                    list.Add(new Part { Kind = kind, Section = s.PointSpring, Pts = { P(e.Anchor(), top) } });
                    break;
            }
            return list;
        }

        /// <summary>Hình chữ nhật dài × dày → hai đầu đường tim (trung điểm hai cạnh ngắn) và bề dày (đơn vị bản vẽ).</summary>
        public static bool TryWallRect(IList<Pt2> poly, out Pt2 a, out Pt2 b, out double thickness)
        {
            a = b = default(Pt2); thickness = 0;
            if (!Geo.TryRectangle(poly, 2, out var l1, out var l2, out _)) return false;
            var v = poly.ToList();
            if (v.Count == 5 && Geo.Dist(v[0], v[4]) < 1e-9) v.RemoveAt(4);
            Pt2 p0 = v[0], p1 = v[1], p2 = v[2], p3 = v[3];
            // cạnh dài là (p0p1, p2p3) hay (p1p2, p3p0)
            Pt2 a1, a2, b1, b2;
            if (l1 >= l2) { a1 = p0; a2 = p3; b1 = p1; b2 = p2; thickness = l2; }
            else { a1 = p1; a2 = p0; b1 = p2; b2 = p3; thickness = l1; }
            a = new Pt2((a1.X + a2.X) / 2, (a1.Y + a2.Y) / 2); b = new Pt2((b1.X + b2.X) / 2, (b1.Y + b2.Y) / 2);
            return thickness > 0;
        }

        /// <summary>Tạo đối tượng ETABS cho part (ghi lại EtabsName). userName: giữ tên cũ khi dựng lại.</summary>
        /// <summary>Như Apply nhưng nếu ETABS không nhận tên cũ thì dựng bằng tên tự đặt.</summary>
        public static void ApplyKeepingName(IEtabsGateway g, Part p, string userName)
        {
            if (string.IsNullOrEmpty(userName)) { Apply(g, p); return; }
            try { Apply(g, p, userName); }
            catch (InvalidOperationException) { Apply(g, p); }
        }

        public static void Apply(IEtabsGateway g, Part p, string userName = null)
        {
            p.Def?.Ensure(g);
            switch (p.Kind)
            {
                case PartKind.Column:
                case PartKind.Beam:
                    p.EtabsName = g.AddFrame(p.Pts[0], p.Pts[1], p.Section, userName);
                    if (Math.Abs(p.Angle) > 1e-6) g.SetFrameAngle(p.EtabsName, p.Angle);
                    break;
                case PartKind.Wall:
                case PartKind.Slab:
                    p.EtabsName = g.AddArea(p.Pts, p.Section, userName);
                    break;
                case PartKind.Spring:
                    p.EtabsName = g.AddPoint(p.Pts[0]);
                    g.SetPointSpring(p.EtabsName, p.Section);
                    break;
            }
        }

        public static void Remove(IEtabsGateway g, Part p)
        {
            switch (p.Kind)
            {
                case PartKind.Column: case PartKind.Beam: g.DeleteFrame(p.EtabsName); break;
                case PartKind.Wall: case PartKind.Slab: g.DeleteArea(p.EtabsName); break;
                case PartKind.Spring: g.ClearPointSpring(p.EtabsName); break;
            }
        }
    }
}
