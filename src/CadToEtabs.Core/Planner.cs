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
        public static List<Part> Plan(PartKind kind, CadEntity e, BuildSettings s, string keepSection, List<string> msgs)
        {
            double k = s.CadUnitToM, top = s.StoryElevation, bot = top - s.StoryHeight;
            Pt3 P(Pt2 p, double z) => new Pt3(p.X * k, p.Y * k, z);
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
                    foreach (var (a, b) in e.Segments())
                    {
                        if (Geo.Dist(a, b) * k < 1e-3) continue;
                        list.Add(new Part { Kind = kind, Section = Sec(name), Def = Def(def), Pts = { P(a, top), P(b, top) } });
                    }
                    break;
                }
                case PartKind.Wall:
                {
                    string name = "W" + N(s.WallT);
                    var def = new SectionDef { Type = SecType.Wall, Name = name, Material = s.ConcreteWall, A = s.WallT / 1000 };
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

        /// <summary>Tạo đối tượng ETABS cho part (ghi lại EtabsName). userName: giữ tên cũ khi dựng lại.</summary>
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
            p.Def = null;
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
