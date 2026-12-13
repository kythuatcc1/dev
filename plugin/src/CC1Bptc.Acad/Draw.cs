using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.Colors;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.Geometry;
using CC1Scaffold.Acad;
using CC1Scaffold.Core;
using CC1Scaffold.Core.Bptc;

namespace CC1Bptc.Acad
{
    public static class Draw
    {
        public static Point3d P(Pt p) => new(p.X, p.Y, 0);

        public static BlockTableRecord Ms(Transaction tr, Database db) => (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForWrite);

        public static ObjectId Add(Transaction tr, BlockTableRecord ms, Entity e, string? layer = null, string? owner = null)
        {
            if (layer != null) e.Layer = layer;
            var id = ms.AppendEntity(e); tr.AddNewlyCreatedDBObject(e, true);
            if (e is DBText dt && (dt.HorizontalMode != TextHorizontalMode.TextLeft || dt.VerticalMode != TextVerticalMode.TextBase)) dt.AdjustAlignment(ms.Database);
            if (owner != null) Store.SetTag(e, Store.S("GEN"), Store.S(owner));
            return id;
        }

        public static Polyline Pline(IEnumerable<Pt> pts, bool closed)
        {
            var pl = new Polyline(); int k = 0;
            foreach (var p in pts) pl.AddVertexAt(k++, new Point2d(p.X, p.Y), 0, 0, 0);
            pl.Closed = closed; return pl;
        }

        public static void Layers(Database db)
        {
            var L = CC1Layers.Current;
            foreach (var l in L.All()) Library.EnsureLayer(db, l.Name, l.Color);
            Library.EnsureLayer(db, StructLayers.Beam, StructLayers.BeamColor);
            Library.EnsureLayer(db, StructLayers.Zone, StructLayers.ZoneColor);
            Library.EnsureLayer(db, StructLayers.Brace, StructLayers.BraceColor);
        }

        /// <summary>Ve ket qua rai giao (block, giang cheo, xa go, nhan) va gan the chu.</summary>
        public static void Layout(Document doc, Transaction tr, ShoreLayout l, string owner, LayoutCheck? chk)
        {
            var db = doc.Database; var ms = Ms(tr, db); Store.EnsureApp(tr, db);
            var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
            var L = CC1Layers.Current;
            foreach (var p in l.Placements)
            {
                if (!bt.Has(p.Block)) continue;
                Add(tr, ms, new BlockReference(new Point3d(p.X, p.Y, 0), bt[p.Block]) { Rotation = p.RotDeg * Math.PI / 180, ScaleFactors = new Scale3d(p.ScaleX, 1, 1) }, p.Layer, owner);
            }
            // giang cheo: duong lech ra ngoai 120 + net cheo trong nhip (ky hieu, thu vien chua co block mat bang)
            foreach (var b in l.Braces)
            {
                var o = new Pt(b.Out.X * 120, b.Out.Y * 120);
                var a1 = b.A + o; var b1 = b.B + o;
                Add(tr, ms, Pline(new[] { b.A, a1, b1, b.B }, false), StructLayers.Brace, owner);
                Add(tr, ms, new Line(P(a1), P(b.B)), StructLayers.Brace, owner);
            }
            foreach (var (a, b) in l.Primary) Add(tr, ms, new Line(P(a), P(b)), L.NetKhuat.Name, owner);
            foreach (var (a, b) in l.Secondary) Add(tr, ms, new Line(P(a), P(b)) { ColorIndex = 8 }, L.NetKhuat.Name, owner);
            // nhan o san/dam
            var c = Poly.Centroid(l.Outline.Count > 2 ? l.Outline : l.Grid.Nodes().Select(n => l.Grid.World(n.I, n.J)).ToList());
            var g = l.Grid;
            string pitch = l.Kind == LayoutKind.San
                ? $"{(g.Nx > 1 ? g.Xs.Skip(1).Zip(g.Xs, (x, y) => (int)Math.Round(x - y)).GroupBy(v => v).OrderByDescending(v => v.Count()).First().Key : 0)}x{(g.Ny > 1 ? g.Ys.Skip(1).Zip(g.Ys, (x, y) => (int)Math.Round(x - y)).GroupBy(v => v).OrderByDescending(v => v.Count()).First().Key : 0)}"
                : $"{(int)Math.Round(g.Ys[^1] - g.Ys[0])}x{(g.Nx > 1 ? (int)Math.Round(g.Xs[1] - g.Xs[0]) : 0)}";
            string t1 = $"{l.SystemName} {pitch} - {l.Title} - day van +{l.Soffit:0}";
            string t2 = chk == null ? "" : $"Cot {chk.Posts} | N/[N] = {chk.Util * 100:0}% {(chk.Ok ? "DAT" : "KHONG DAT")}";
            double h = l.Kind == LayoutKind.San ? 150 : 100;
            double rot = l.Kind == LayoutKind.Dam ? NormalizeTextAngle(g.AngleDeg) : 0;
            var off = l.Kind == LayoutKind.Dam ? new Pt(0, 0) : new Pt(0, 0);
            Add(tr, ms, new DBText { Position = P(c + off), TextString = t1, Height = h, Rotation = rot * Math.PI / 180, HorizontalMode = TextHorizontalMode.TextCenter, AlignmentPoint = P(c), Layer = L.NetManh.Name }, null, owner);
            if (t2.Length > 0)
            {
                var d = new Pt(0, -h * 1.6).Rotate(rot);
                var t = new DBText { Position = P(c + d), TextString = t2, Height = h * 0.85, Rotation = rot * Math.PI / 180, HorizontalMode = TextHorizontalMode.TextCenter, AlignmentPoint = P(c + d), Layer = L.KiemTra.Name };
                if (!chk!.Ok) t.Color = Color.FromColorIndex(ColorMethod.ByAci, 1);
                Add(tr, ms, t, null, owner);
            }
        }

        public static double NormalizeTextAngle(double a) { a %= 360; if (a < 0) a += 360; if (a > 90.5 && a <= 270.5) a -= 180; return a; }

        /// <summary>Ve mat cat (ket qua SectionPlanner/ProjectCalc.Cut) tai goc (ox, oy).</summary>
        public static void Section(Document doc, SectionResult res, double ox, double oy, string? title)
        {
            var db = doc.Database;
            var miss = Library.EnsureBlocks(db, res.Placements.Select(p => p.Block).Distinct());
            foreach (var l in res.Placements.Select(p => p.Layer).Concat(res.Rects.Select(r => r.Layer)).Concat(res.Lines.Select(r => r.Layer)).Concat(res.Dims.Select(r => r.Layer)).Concat(res.Labels.Select(r => r.Layer)).Distinct())
                Library.EnsureLayer(db, l);
            Draw.Layers(db);
            using var tr = db.TransactionManager.StartTransaction();
            var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
            var ms = Ms(tr, db);
            foreach (var p in res.Placements)
                if (bt.Has(p.Block)) Add(tr, ms, new BlockReference(new Point3d(ox + p.X, oy + p.Y, 0), bt[p.Block]) { Rotation = p.RotDeg * Math.PI / 180.0, ScaleFactors = new Scale3d(p.ScaleX, 1, 1) }, p.Layer);
            foreach (var r in res.Rects)
            {
                var pl = Pline(new[] { new Pt(ox + r.X0, oy + r.Y0), new Pt(ox + r.X1, oy + r.Y0), new Pt(ox + r.X1, oy + r.Y1), new Pt(ox + r.X0, oy + r.Y1) }, true);
                Add(tr, ms, pl, r.Layer);
                if (r.Kind == "be tong san")
                    try
                    {
                        var h = new Hatch(); Add(tr, ms, h, CC1Layers.Current.Hatch.Name);
                        h.SetHatchPattern(HatchPatternType.PreDefined, "AR-CONC"); h.PatternScale = 1; h.Associative = false;
                        h.AppendLoop(HatchLoopTypes.Outermost, new ObjectIdCollection { pl.ObjectId }); h.EvaluateHatch(true);
                    }
                    catch { }
            }
            foreach (var l in res.Lines) Add(tr, ms, new Line(new Point3d(ox + l.X0, oy + l.Y0, 0), new Point3d(ox + l.X1, oy + l.Y1, 0)), l.Layer);
            foreach (var dm in res.Dims)
            {
                var a = new Point3d(ox + dm.X0, oy + dm.Y0, 0); var b = new Point3d(ox + dm.X1, oy + dm.Y1, 0);
                var rd = dm.Vertical ? new RotatedDimension(Math.PI / 2, a, b, new Point3d(a.X + dm.Offset, a.Y, 0), "", db.Dimstyle)
                                     : new RotatedDimension(0, a, b, new Point3d(a.X, a.Y + dm.Offset, 0), "", db.Dimstyle);
                Add(tr, ms, rd, dm.Layer);
            }
            foreach (var lb in res.Labels) Add(tr, ms, new DBText { Position = new Point3d(ox + lb.X, oy + lb.Y, 0), TextString = lb.Text, Height = 100 }, lb.Layer);
            if (title != null) Add(tr, ms, new DBText { Position = new Point3d(ox, oy - 1000, 0), TextString = title, Height = 200 }, CC1Layers.Current.NetManh.Name);
            tr.Commit();
            if (miss.Count > 0) doc.Editor.WriteMessage("\nThu vien thieu block: " + string.Join(", ", miss));
        }

        /// <summary>Bang AutoCAD: tieu de + ten cot + du lieu.</summary>
        public static void Table(Document doc, Point3d at, string title, string[] head, List<string[]> rows, double[] widths)
        {
            var db = doc.Database; var lay = CC1Layers.Current.NetManh.Name; Library.EnsureLayer(db, lay);
            using var tr = db.TransactionManager.StartTransaction();
            var ms = Ms(tr, db);
            var tb = new Table { Position = at, Layer = lay };
            tb.SetSize(rows.Count + 2, head.Length); tb.SetRowHeight(300);
            for (int c = 0; c < head.Length; c++) tb.Columns[c].Width = widths[c];
            tb.Cells[0, 0].TextString = title; tb.Cells[0, 0].TextHeight = 140;
            for (int c = 0; c < head.Length; c++) { tb.Cells[1, c].TextString = head[c]; tb.Cells[1, c].TextHeight = 110; }
            for (int r = 0; r < rows.Count; r++)
                for (int c = 0; c < head.Length && c < rows[r].Length; c++) { tb.Cells[r + 2, c].TextString = rows[r][c] ?? ""; tb.Cells[r + 2, c].TextHeight = 100; }
            ms.AppendEntity(tb); tr.AddNewlyCreatedDBObject(tb, true);
            tr.Commit();
        }

        public static double TableHeight(int rows) => (rows + 2) * 300;
    }
}
