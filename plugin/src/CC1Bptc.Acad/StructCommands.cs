using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Geometry;
using Autodesk.AutoCAD.Runtime;
using CC1Scaffold.Acad;
using CC1Scaffold.Core;
using CC1Scaffold.Core.Bptc;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

namespace CC1Bptc.Acad
{
    /// <summary>Buoc 1: chuan hoa mat bang ket cau (o san co chieu day, dam co b x h, zone co chieu cao tang).</summary>
    public class StructCommands
    {
        static BptcSettings S => BptcSettings.Current;
        internal static readonly CultureInfo Ci = CultureInfo.InvariantCulture;

        internal static bool AskDouble(Editor ed, string msg, ref double v)
        {
            var o = new PromptDoubleOptions($"\n{msg} <{v.ToString("0.###", Ci)}>: ") { AllowNone = true, AllowNegative = false, AllowZero = false };
            var r = ed.GetDouble(o);
            if (r.Status == PromptStatus.None) return true;
            if (r.Status != PromptStatus.OK) return false;
            v = r.Value; return true;
        }
        internal static string? AskKey(Editor ed, string msg, string def, params string[] keys)
        {
            var o = new PromptKeywordOptions($"\n{msg}") { AllowNone = true };
            foreach (var k in keys) o.Keywords.Add(k);
            o.Keywords.Default = def;
            var r = ed.GetKeywords(o);
            return r.Status == PromptStatus.OK ? r.StringResult : r.Status == PromptStatus.None ? def : null;
        }

        static ObjectId AddSlab(Document doc, List<Pt> pts, double t)
        {
            var db = doc.Database; string layer = StructLayers.SlabLayer(t);
            Library.EnsureLayer(db, layer, StructLayers.SlabColor);
            using var tr = db.TransactionManager.StartTransaction();
            Store.EnsureApp(tr, db);
            var pl = Draw.Pline(pts, true); pl.Layer = layer;
            var id = Draw.Add(tr, Draw.Ms(tr, db), pl);
            Store.SetTag(pl, Store.S("SAN"), Store.R(t));
            tr.Commit(); return id;
        }

        static bool PanelOk(List<Pt> p)
        {
            if (p.Count < 3) return false;
            double w = p.Max(q => q.X) - p.Min(q => q.X), h = p.Max(q => q.Y) - p.Min(q => q.Y);
            return Poly.Area(p) >= 1.0e6 && Math.Min(w, h) >= 900;
        }

        static List<Pt>? Trace(Editor ed, Point3d at)
        {
            try
            {
                var objs = ed.TraceBoundary(at, false);
                List<Pt>? best = null;
                foreach (DBObject o in objs)
                {
                    if (o is Polyline pl) { var pts = Geo2.Flatten(pl); if (best == null || Poly.Area(pts) < Poly.Area(best)) best = pts; }
                    o.Dispose();
                }
                return best;
            }
            catch { return null; }
        }

        [CommandMethod("CC1SAN", CommandFlags.Modal)]
        public void Slab()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            double t = S.SlabThickness;
            if (!AskDouble(ed, "Chieu day san (mm)", ref t)) return;
            S.SlabThickness = t; BptcSettings.Save();
            var mode = AskKey(ed, "Cach tao o san [Diemtrong/Quet/Dagiac/2goc/Chon]", "Diemtrong", "Diemtrong", "Quet", "Dagiac", "2goc", "Chon");
            if (mode == null) return;
            int n = 0;
            using var lk = doc.LockDocument();
            switch (mode)
            {
                case "Diemtrong":
                    while (true)
                    {
                        var r = ed.GetPoint("\nClick vao trong o san (Enter de xong): ");
                        if (r.Status != PromptStatus.OK) break;
                        var pts = Trace(ed, r.Value);
                        if (pts == null || pts.Count < 3) { ed.WriteMessage("\nKhong tim thay vung kin quanh diem nay (phong to de thay du net dam/vach)."); continue; }
                        AddSlab(doc, pts, t); n++;
                    }
                    break;
                case "Quet":
                    {
                        ed.WriteMessage("\nPhong to de thay het vung can quet (lenh do theo net dang hien tren man hinh).");
                        var a = ed.GetPoint("\nGoc thu nhat vung mat bang: "); if (a.Status != PromptStatus.OK) return;
                        var b = ed.GetCorner("\nGoc doi dien: ", a.Value); if (b.Status != PromptStatus.OK) return;
                        double x0 = Math.Min(a.Value.X, b.Value.X), x1 = Math.Max(a.Value.X, b.Value.X), y0 = Math.Min(a.Value.Y, b.Value.Y), y1 = Math.Max(a.Value.Y, b.Value.Y);
                        double step = Math.Max(500, Math.Min(x1 - x0, y1 - y0) / 40);
                        var found = new List<List<Pt>>();
                        using (var tr = doc.Database.TransactionManager.StartTransaction())
                        {   // o san da co thi bo qua
                            var ms = (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(doc.Database), OpenMode.ForRead);
                            foreach (ObjectId id in ms)
                                if (id.ObjectClass.DxfName == "LWPOLYLINE") { var pl = (Polyline)tr.GetObject(id, OpenMode.ForRead); if (Store.Kind(pl) == "SAN") found.Add(Geo2.Flatten(pl)); }
                            tr.Commit();
                        }
                        int existing = found.Count;
                        for (double x = x0 + step / 2; x < x1; x += step)
                            for (double y = y0 + step / 2; y < y1; y += step)
                            {
                                var q = new Pt(x, y);
                                if (found.Any(f => Geo.InsideOrOn(q, f))) continue;
                                var pts = Trace(ed, new Point3d(x, y, 0));
                                if (pts == null || !PanelOk(pts) || Poly.Area(pts) > (x1 - x0) * (y1 - y0) * 0.95) { found.Add(new List<Pt> { new(x - 1, y - 1), new(x + 1, y - 1), new(x + 1, y + 1), new(x - 1, y + 1) }); continue; }
                                found.Add(pts); AddSlab(doc, pts, t); n++;
                            }
                        break;
                    }
                case "Dagiac":
                    {
                        var pts = new List<Pt>(); Point3d? last = null;
                        while (true)
                        {
                            var o = new PromptPointOptions(pts.Count < 3 ? "\nDiem tiep theo: " : "\nDiem tiep theo (Enter de dong): ") { AllowNone = pts.Count >= 3 };
                            if (last != null) { o.UseBasePoint = true; o.BasePoint = last.Value; }
                            var r = ed.GetPoint(o); if (r.Status != PromptStatus.OK) break;
                            pts.Add(new Pt(r.Value.X, r.Value.Y)); last = r.Value;
                        }
                        if (pts.Count >= 3) { AddSlab(doc, pts, t); n++; }
                        break;
                    }
                case "2goc":
                    while (true)
                    {
                        var a = ed.GetPoint("\nGoc thu nhat o san (Enter de xong): "); if (a.Status != PromptStatus.OK) break;
                        var b = ed.GetCorner("\nGoc doi dien: ", a.Value); if (b.Status != PromptStatus.OK) break;
                        double x0 = Math.Min(a.Value.X, b.Value.X), x1 = Math.Max(a.Value.X, b.Value.X), y0 = Math.Min(a.Value.Y, b.Value.Y), y1 = Math.Max(a.Value.Y, b.Value.Y);
                        AddSlab(doc, new List<Pt> { new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1) }, t); n++;
                    }
                    break;
                case "Chon":
                    {
                        var sel = ed.GetSelection(new PromptSelectionOptions { MessageForAdding = "\nChon cac polyline kin lam o san: " }, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, "LWPOLYLINE") }));
                        if (sel.Status != PromptStatus.OK) return;
                        var list = new List<(List<Pt>, double)>();
                        using (var tr = doc.Database.TransactionManager.StartTransaction())
                        {
                            foreach (SelectedObject so in sel.Value)
                            {
                                var pl = (Polyline)tr.GetObject(so.ObjectId, OpenMode.ForRead);
                                if (!pl.Closed || Store.Kind(pl) != null) continue;
                                list.Add((Geo2.Flatten(pl), StructLayers.ThicknessFromLayer(pl.Layer) ?? t));
                            }
                            tr.Commit();
                        }
                        foreach (var (p, th) in list) { AddSlab(doc, p, th); n++; }
                        break;
                    }
            }
            ed.WriteMessage($"\nDa tao {n} o san (layer {StructLayers.SlabPrefix}...). Tiep theo: CC1DAM (dam), CC1ZONE (chieu cao tang), roi rai giao CC1RLSAN / CC1NEMSAN.\n");
        }

        internal static ObjectId AddBeam(Document doc, Pt a, Pt b, double w, double h)
        {
            var db = doc.Database; Library.EnsureLayer(db, StructLayers.Beam, StructLayers.BeamColor);
            var beam = new BeamSeg("", a, b, w, h);
            using var tr = db.TransactionManager.StartTransaction();
            Store.EnsureApp(tr, db);
            var ms = Draw.Ms(tr, db);
            var pl = Draw.Pline(beam.Outline(), true);
            var id = Draw.Add(tr, ms, pl, StructLayers.Beam);
            Store.SetTag(pl, Store.S("DAM"), Store.R(w), Store.R(h), Store.R(a.X), Store.R(a.Y), Store.R(b.X), Store.R(b.Y));
            var mid = new Pt((a.X + b.X) / 2, (a.Y + b.Y) / 2); double rot = Draw.NormalizeTextAngle(beam.AngleDeg);
            var lbl = new DBText { TextString = $"D{w:0}x{h:0}", Height = 150, Rotation = rot * Math.PI / 180, HorizontalMode = TextHorizontalMode.TextCenter, VerticalMode = TextVerticalMode.TextBottom };
            var p = Draw.P(mid + new Pt(0, w / 2 + 60).Rotate(rot)); lbl.Position = p; lbl.AlignmentPoint = p;
            Draw.Add(tr, ms, lbl, StructLayers.Beam);
            tr.Commit(); return id;
        }

        [CommandMethod("CC1DAM", CommandFlags.Modal)]
        public void Beam()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            var sr = ed.GetString(new PromptStringOptions($"\nKich thuoc dam b x h <{S.BeamSize}>: ") { AllowSpaces = false });
            if (sr.Status != PromptStatus.OK) return;
            string size = string.IsNullOrWhiteSpace(sr.StringResult) ? S.BeamSize : sr.StringResult;
            var bh = StructLayers.ParseBeamSize(size);
            if (bh == null) { ed.WriteMessage("\nNhap dang 300x700."); return; }
            S.BeamSize = size; BptcSettings.Save();
            var mode = AskKey(ed, "Cach tao dam [2diem/Chon]", "2diem", "2diem", "Chon"); if (mode == null) return;
            int n = 0;
            using var lk = doc.LockDocument();
            if (mode == "2diem")
                while (true)
                {
                    var a = ed.GetPoint("\nDiem dau tim dam (Enter de xong): "); if (a.Status != PromptStatus.OK) break;
                    var b = ed.GetPoint(new PromptPointOptions("\nDiem cuoi tim dam: ") { UseBasePoint = true, BasePoint = a.Value }); if (b.Status != PromptStatus.OK) break;
                    AddBeam(doc, new Pt(a.Value.X, a.Value.Y), new Pt(b.Value.X, b.Value.Y), bh.Value.B, bh.Value.H); n++;
                }
            else
            {
                var sel = ed.GetSelection(new PromptSelectionOptions { MessageForAdding = "\nChon duong tim dam (Line/Polyline) hoac hinh chu nhat day dam: " },
                    new SelectionFilter(new[] { new TypedValue(-4, "<OR"), new TypedValue(0, "LINE"), new TypedValue(0, "LWPOLYLINE"), new TypedValue(-4, "OR>") }));
                if (sel.Status != PromptStatus.OK) return;
                var segs = new List<(Pt, Pt, double)>();
                using (var tr = doc.Database.TransactionManager.StartTransaction())
                {
                    foreach (SelectedObject so in sel.Value)
                    {
                        var o = tr.GetObject(so.ObjectId, OpenMode.ForRead);
                        if (Store.Kind(o) != null) continue;
                        if (o is Line ln) segs.Add((new Pt(ln.StartPoint.X, ln.StartPoint.Y), new Pt(ln.EndPoint.X, ln.EndPoint.Y), bh.Value.B));
                        else if (o is Polyline pl)
                        {
                            var p = Geo2.Flatten(pl);
                            if (pl.Closed && p.Count == 4)
                            {   // hinh chu nhat: tim = noi trung diem 2 canh ngan, b = canh ngan
                                double l01 = Dist(p[0], p[1]), l12 = Dist(p[1], p[2]);
                                if (l01 < l12) segs.Add((Mid(p[0], p[1]), Mid(p[2], p[3]), l01)); else segs.Add((Mid(p[1], p[2]), Mid(p[3], p[0]), l12));
                            }
                            else for (int i = 0; i + 1 < p.Count; i++) segs.Add((p[i], p[i + 1], bh.Value.B));
                        }
                    }
                    tr.Commit();
                }
                foreach (var (a, b, w) in segs) { AddBeam(doc, a, b, Math.Round(w), bh.Value.H); n++; }
            }
            ed.WriteMessage($"\nDa tao {n} dam (layer {StructLayers.Beam}). Rai giao dam: CC1RLDAM / CC1NEMDAM.\n");
        }
        static double Dist(Pt a, Pt b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y));
        static Pt Mid(Pt a, Pt b) => new((a.X + b.X) / 2, (a.Y + b.Y) / 2);

        [CommandMethod("CC1ZONE", CommandFlags.Modal)]
        public void Zone()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            var nr = ed.GetString(new PromptStringOptions("\nTen zone <Z1>: ") { AllowSpaces = true });
            if (nr.Status != PromptStatus.OK) return;
            string name = string.IsNullOrWhiteSpace(nr.StringResult) ? "Z1" : nr.StringResult.Trim();
            double h = S.FloorHeight;
            if (!AskDouble(ed, "Chieu cao tang (tu mat nen/san duoi den mat san tren, mm)", ref h)) return;
            S.FloorHeight = h; BptcSettings.Save();
            var mode = AskKey(ed, "Vung zone [Chon/2goc]", "2goc", "Chon", "2goc"); if (mode == null) return;
            List<Pt>? pts = null;
            if (mode == "2goc")
            {
                var a = ed.GetPoint("\nGoc thu nhat: "); if (a.Status != PromptStatus.OK) return;
                var b = ed.GetCorner("\nGoc doi dien: ", a.Value); if (b.Status != PromptStatus.OK) return;
                double x0 = Math.Min(a.Value.X, b.Value.X), x1 = Math.Max(a.Value.X, b.Value.X), y0 = Math.Min(a.Value.Y, b.Value.Y), y1 = Math.Max(a.Value.Y, b.Value.Y);
                pts = new List<Pt> { new(x0, y0), new(x1, y0), new(x1, y1), new(x0, y1) };
            }
            else
            {
                var r = ed.GetEntity("\nChon polyline kin lam zone: "); if (r.Status != PromptStatus.OK) return;
                using var tr0 = doc.Database.TransactionManager.StartTransaction();
                if (tr0.GetObject(r.ObjectId, OpenMode.ForRead) is Polyline pl && pl.Closed) pts = Geo2.Flatten(pl);
                tr0.Commit();
                if (pts == null) { ed.WriteMessage("\nCan polyline kin."); return; }
            }
            using var lk = doc.LockDocument();
            var db = doc.Database; Library.EnsureLayer(db, StructLayers.Zone, StructLayers.ZoneColor);
            using var tr = db.TransactionManager.StartTransaction();
            Store.EnsureApp(tr, db);
            var ms = Draw.Ms(tr, db);
            var z = Draw.Pline(pts, true); z.ConstantWidth = 30; Draw.Add(tr, ms, z, StructLayers.Zone);
            Store.SetTag(z, Store.S("ZONE"), Store.S(name), Store.R(h));
            double tx = pts.Min(p => p.X) + 200, ty = pts.Max(p => p.Y) - 400;
            Draw.Add(tr, ms, new DBText { Position = new Point3d(tx, ty, 0), TextString = $"ZONE {name}: H tang = {h:0}", Height = 250 }, StructLayers.Zone);
            tr.Commit();
            ed.WriteMessage($"\nZone {name}: o san/dam nam trong zone lay day van = {h:0} - chieu day san (hoac chieu cao dam). Rai lai giao neu doi chieu cao.\n");
        }
    }
}
