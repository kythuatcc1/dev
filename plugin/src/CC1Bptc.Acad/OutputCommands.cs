using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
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
    /// <summary>Buoc 3: mat cat, thong ke vat tu, kiem tra, cac lenh tat (dim, ghi chu, xem thong so).</summary>
    public class OutputCommands
    {
        static BptcSettings S => BptcSettings.Current;

        /// <summary>Cac o/dam da rai: chon (Enter = tat ca).</summary>
        static List<(ObjectId Id, ShoreLayout L)> Pick(Document doc, string msg)
        {
            var ed = doc.Editor; var db = doc.Database;
            var sel = ed.GetSelection(new PromptSelectionOptions { MessageForAdding = msg + " (Enter = ca ban ve): " });
            using var tr = db.TransactionManager.StartTransaction();
            List<(ObjectId, ShoreLayout)> res;
            if (sel.Status == PromptStatus.OK)
            {
                var owners = new HashSet<ObjectId>();
                foreach (SelectedObject so in sel.Value) { var o = Store.OwnerOf(tr, db, so.ObjectId); if (!o.IsNull) owners.Add(o); }
                res = Store.AllLayouts(tr, db, id => owners.Contains(id));
            }
            else if (sel.Status == PromptStatus.Error || sel.Status == PromptStatus.None) res = Store.AllLayouts(tr, db);
            else res = new();
            tr.Commit();
            return res;
        }

        static string OutDir(Document doc)
        {
            var f = doc.Database.Filename;
            var d = !string.IsNullOrEmpty(f) && File.Exists(f) && !f.EndsWith(".dwt", StringComparison.OrdinalIgnoreCase) ? Path.GetDirectoryName(f)! : Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            return d;
        }
        static string BaseName(Document doc) { var f = doc.Database.Filename; return string.IsNullOrEmpty(f) ? "BanVe" : Path.GetFileNameWithoutExtension(f); }

        [CommandMethod("CC1MATCAT", CommandFlags.Modal)]
        public void Cut()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            var a = ed.GetPoint("\nDiem dau duong cat: "); if (a.Status != PromptStatus.OK) return;
            var b = ed.GetPoint(new PromptPointOptions("\nDiem cuoi duong cat: ") { UseBasePoint = true, BasePoint = a.Value }); if (b.Status != PromptStatus.OK) return;
            var nr = ed.GetString(new PromptStringOptions("\nTen mat cat <1-1>: ") { AllowSpaces = false });
            string name = nr.Status == PromptStatus.OK && !string.IsNullOrWhiteSpace(nr.StringResult) ? nr.StringResult : "1-1";
            var at = ed.GetPoint("\nDiem dat mat cat (goc trai duoi, cot +0.000): "); if (at.Status != PromptStatus.OK) return;
            List<ShoreLayout> ls;
            using (var tr = db.TransactionManager.StartTransaction()) { ls = Store.AllLayouts(tr, db).Select(x => x.L).ToList(); tr.Commit(); }
            var A = new Pt(a.Value.X, a.Value.Y); var B = new Pt(b.Value.X, b.Value.Y);
            var r = ProjectCalc.Cut(ls, A, B, S.Section());
            foreach (var w in r.Section.Warnings) ed.WriteMessage("\n! " + w);
            if (r.Groups.Count == 0) { ed.WriteMessage("\nDuong cat khong di qua cay chong nao. Ve duong cat di qua hang cay chong."); return; }
            using var lk = doc.LockDocument();
            Draw.Layers(db);
            Draw.Section(doc, r.Section, at.Value.X, at.Value.Y, $"MAT CAT {name}");
            // ky hieu duong cat tren mat bang
            using (var tr = db.TransactionManager.StartTransaction())
            {
                var ms = Draw.Ms(tr, db); var L = CC1Layers.Current.NetManh.Name;
                Draw.Add(tr, ms, new Line(a.Value, b.Value) { ColorIndex = 1, LinetypeScale = 1 }, L);
                foreach (var (p, q) in new[] { (a.Value, b.Value), (b.Value, a.Value) })
                    Draw.Add(tr, ms, new DBText { Position = p + (p - q).GetNormal() * 250, TextString = name.Split('-')[0], Height = 300 }, L);
                tr.Commit();
            }
            // bang chu thich vat tu canh mat cat
            double maxX = r.Section.Rects.Count > 0 ? r.Section.Rects.Max(q => q.X1) : 0, maxY = r.Section.Rects.Count > 0 ? r.Section.Rects.Max(q => q.Y1) : 3000;
            Draw.Table(doc, new Point3d(at.Value.X + maxX + 1500, at.Value.Y + maxY, 0), "CHU THICH VAT TU - MAT CAT " + name, new[] { "STT", "Vat tu", "Quy cach" }, r.Legend, new[] { 500.0, 2600, 3200 });
            foreach (var g in r.Groups) ed.WriteMessage("\n  " + g);
            ed.WriteMessage($"\nDa ve mat cat {name}. ZOOM E de xem.\n");
        }

        [CommandMethod("CC1THONGKE", CommandFlags.Modal)]
        public void TakeOff()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            var ls = Pick(doc, "\nChon vung/o san/dam can thong ke");
            if (ls.Count == 0) { ed.WriteMessage("\nChua co o san/dam nao duoc rai giao."); return; }
            var zs = ProjectCalc.BomByZone(ls.Select(x => x.L).ToList(), S.Section(), Cc1Config.Current);
            var checks = ls.Select(x => ProjectCalc.Check(x.L, S.Section(), Cc1Config.Current.Check)).ToList();
            foreach (var z in zs) foreach (var w in z.Warnings.Distinct()) ed.WriteMessage("\n! " + w);
            string dir = OutDir(doc), bn = BaseName(doc), stamp = DateTime.Now.ToString("yyyyMMdd-HHmm");
            string xlsx = Path.Combine(dir, $"{bn}_ThongKeBPTC_{stamp}.xlsx"), csv = Path.ChangeExtension(xlsx, ".csv");
            try { File.WriteAllBytes(xlsx, ProjectCalc.Xlsx(zs, checks)); File.WriteAllText(csv, ProjectCalc.Csv(zs), new UTF8Encoding(true)); }
            catch (System.Exception ex) { ed.WriteMessage("\nKhong ghi duoc file: " + ex.Message); xlsx = csv = ""; }
            var at = ed.GetPoint("\nDiem dat bang thong ke tren ban ve (Enter = khong ve bang): ");
            if (at.Status == PromptStatus.OK)
            {
                using var lk = doc.LockDocument();
                double x = at.Value.X;
                foreach (var z in zs)
                {
                    var rows = ProjectCalc.Rows(z).Select((r, i) => new[] { (i + 1).ToString() }.Concat(r).ToArray()).ToList();
                    Draw.Table(doc, new Point3d(x, at.Value.Y, 0), "THONG KE VAT TU - " + (z.Zone == "TONG" ? "TONG CONG" : "ZONE " + z.Zone), new[] { "STT", "Ma", "Ten vat tu", "Don vi", "So luong", "Ghi chu" }, rows, new[] { 500.0, 2200, 4200, 800, 1000, 2000 });
                    x += 11500;
                }
            }
            ed.WriteMessage($"\nThong ke {ls.Count} o san/dam, {zs.Count(z => z.Zone != "TONG")} zone.");
            if (xlsx.Length > 0) ed.WriteMessage($"\nExcel: {xlsx}\nCSV:   {csv}\n");
        }

        [CommandMethod("CC1KIEMTRA", CommandFlags.Modal)]
        public void Check()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            var ls = Pick(doc, "\nChon o san/dam can kiem tra");
            if (ls.Count == 0) { ed.WriteMessage("\nChua co o san/dam nao duoc rai giao."); return; }
            var sb = new StringBuilder("KIEM TRA CAY CHONG - " + BaseName(doc) + " - " + DateTime.Now.ToString("dd/MM/yyyy HH:mm") + "\r\n");
            var spec = Cc1Config.Current.Check;
            sb.AppendLine($"Tai trong (TCVN 4453): BT {spec.Loads.ConcreteGamma} kN/m3 x{spec.Loads.ConcreteFactor}; coppha {spec.Loads.Formwork} kN/m2 x{spec.Loads.FormworkFactor}; nguoi {spec.Loads.LivePeople} + do BT {spec.Loads.LivePour} kN/m2 x{spec.Loads.LiveFactor}.");
            int bad = 0;
            foreach (var (_, l) in ls)
            {
                var c = ProjectCalc.Check(l, S.Section(), spec);
                string line = $"{(string.IsNullOrEmpty(l.Zone) ? "" : l.Zone + " | ")}{l.Title} | {l.SystemName} | day van +{l.Soffit:0} | cot {c.Posts} | N = {c.NMax:0.0} / [N] = {c.NAllow:0.0} kN = {c.Util * 100:0}% -> {(c.Ok ? "DAT" : "KHONG DAT")}";
                ed.WriteMessage("\n" + line); sb.AppendLine().AppendLine(line);
                foreach (var x in c.Lines) sb.AppendLine("   " + x);
                foreach (var w in c.Warnings) { sb.AppendLine("   ! " + w); ed.WriteMessage("\n   ! " + w); }
                if (!c.Ok) bad++;
            }
            foreach (var c in ProjectCalc.Clashes(ls.Select(x => x.L).ToList())) { sb.AppendLine("! " + c); ed.WriteMessage("\n! " + c); }
            string path = Path.Combine(OutDir(doc), $"{BaseName(doc)}_KiemTraBPTC_{DateTime.Now:yyyyMMdd-HHmm}.txt");
            try { File.WriteAllText(path, sb.ToString(), new UTF8Encoding(true)); ed.WriteMessage($"\nThuyet minh: {path}"); } catch { }
            ed.WriteMessage($"\n{ls.Count - bad}/{ls.Count} dat.\n");
        }

        // ===================== lenh tat =====================
        /// <summary>Dim tu tam cay chong den mep be tong (dam/vach/o san).</summary>
        [CommandMethod("CC1DIMCOT", CommandFlags.Modal)]
        public void DimPost()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            using var lk = doc.LockDocument();
            while (true)
            {
                var o = new PromptEntityOptions("\nChon cay chong (block nut) [Xong]: "); o.SetRejectMessage("\nChon block."); o.AddAllowedClass(typeof(BlockReference), false); o.AllowNone = true;
                var r = ed.GetEntity(o); if (r.Status != PromptStatus.OK) break;
                var e = ed.GetEntity("\nChon mep be tong (net dam/vach/o san): "); if (e.Status != PromptStatus.OK) break;
                using var tr = db.TransactionManager.StartTransaction();
                var br = (BlockReference)tr.GetObject(r.ObjectId, OpenMode.ForRead);
                if (tr.GetObject(e.ObjectId, OpenMode.ForRead) is not Curve cv) { tr.Commit(); continue; }
                var c = br.Position; var q = cv.GetClosestPointTo(c, false);
                var dim = new AlignedDimension(c, q, c + (q - c).GetPerpendicularVector() * 300 + (q - c) * 0.5, "", db.Dimstyle);
                Draw.Add(tr, Draw.Ms(tr, db), dim, CC1Layers.Current.NetManh.Name);
                tr.Commit();
                ed.WriteMessage($"  = {c.DistanceTo(q):0} mm");
            }
        }

        /// <summary>Dim buoc cay chong cua o san/dam (hang dau va cot dau, ca tong).</summary>
        [CommandMethod("CC1DIMBUOC", CommandFlags.Modal)]
        public void DimPitch()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            var r = ed.GetEntity("\nChon o san/dam da rai giao: "); if (r.Status != PromptStatus.OK) return;
            using var lk = doc.LockDocument();
            using var tr = db.TransactionManager.StartTransaction();
            var owner = Store.OwnerOf(tr, db, r.ObjectId); if (owner.IsNull) { ed.WriteMessage("\nChua rai giao."); return; }
            var pl = tr.GetObject(owner, OpenMode.ForRead); var l = Store.LoadLayout(tr, pl)!; var g = l.Grid;
            var ms = Draw.Ms(tr, db); string L = CC1Layers.Current.NetManh.Name, h = pl.Handle.ToString();
            double rot = g.AngleDeg * Math.PI / 180, off = 700;
            Point3d W(double x, double y) => Draw.P(new Pt(x, y).Rotate(g.AngleDeg));
            int j0 = Enumerable.Range(0, g.Ny).First(j => Enumerable.Range(0, g.Nx).Any(i => g.Node[i, j]));
            int i0 = Enumerable.Range(0, g.Nx).First(i => Enumerable.Range(0, g.Ny).Any(j => g.Node[i, j]));
            var xi = Enumerable.Range(0, g.Nx).Where(i => Enumerable.Range(0, g.Ny).Any(j => g.Node[i, j])).ToList();
            var yj = Enumerable.Range(0, g.Ny).Where(j => Enumerable.Range(0, g.Nx).Any(i => g.Node[i, j])).ToList();
            double y0 = g.Ys[j0] - off, x0 = g.Xs[i0] - off;
            for (int k = 0; k + 1 < xi.Count; k++) Draw.Add(tr, ms, new RotatedDimension(rot, W(g.Xs[xi[k]], g.Ys[j0]), W(g.Xs[xi[k + 1]], g.Ys[j0]), W(g.Xs[xi[k]], y0), "", db.Dimstyle), L, h);
            if (xi.Count > 2) Draw.Add(tr, ms, new RotatedDimension(rot, W(g.Xs[xi[0]], g.Ys[j0]), W(g.Xs[xi[^1]], g.Ys[j0]), W(g.Xs[xi[0]], y0 - 450), "", db.Dimstyle), L, h);
            for (int k = 0; k + 1 < yj.Count; k++) Draw.Add(tr, ms, new RotatedDimension(rot + Math.PI / 2, W(g.Xs[i0], g.Ys[yj[k]]), W(g.Xs[i0], g.Ys[yj[k + 1]]), W(x0, g.Ys[yj[k]]), "", db.Dimstyle), L, h);
            if (yj.Count > 2) Draw.Add(tr, ms, new RotatedDimension(rot + Math.PI / 2, W(g.Xs[i0], g.Ys[yj[0]]), W(g.Xs[i0], g.Ys[yj[^1]]), W(x0 - 450, g.Ys[yj[0]]), "", db.Dimstyle), L, h);
            tr.Commit();
        }

        /// <summary>Ghi chu co duong dan: thong so o san/dam (he, buoc, cot, day van, ket qua kiem tra).</summary>
        [CommandMethod("CC1GHICHU", CommandFlags.Modal)]
        public void Note()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            var r = ed.GetEntity("\nChon cau kien can ghi chu: "); if (r.Status != PromptStatus.OK) return;
            var t = ed.GetPoint(new PromptPointOptions("\nVi tri chu: ") { UseBasePoint = true, BasePoint = r.PickedPoint }); if (t.Status != PromptStatus.OK) return;
            using var lk = doc.LockDocument();
            using var tr = db.TransactionManager.StartTransaction();
            string text = Describe(tr, db, r.ObjectId, oneLine: false);
            var ms = Draw.Ms(tr, db); string L = CC1Layers.Current.NetManh.Name;
            Draw.Add(tr, ms, Draw.Pline(new[] { new Pt(r.PickedPoint.X, r.PickedPoint.Y), new Pt(t.Value.X, t.Value.Y), new Pt(t.Value.X + 1500, t.Value.Y) }, false), L);
            Draw.Add(tr, ms, new MText { Location = new Point3d(t.Value.X + 50, t.Value.Y + 450, 0), Contents = text.Replace("\n", "\\P"), TextHeight = 120, Width = 4000 }, L);
            tr.Commit();
        }

        /// <summary>Xem thong so cau kien: block (ten, vat tu), o san/dam (thong so rai, kiem tra).</summary>
        [CommandMethod("CC1XEM", CommandFlags.Modal)]
        public void Inspect()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            var r = ed.GetEntity("\nChon cau kien: "); if (r.Status != PromptStatus.OK) return;
            using var tr = db.TransactionManager.StartTransaction();
            ed.WriteMessage("\n" + Describe(tr, db, r.ObjectId, false).Replace("\n", "\n  ") + "\n");
            tr.Commit();
        }

        static string Describe(Transaction tr, Database db, ObjectId id, bool oneLine)
        {
            var sb = new StringBuilder(); var o = tr.GetObject(id, OpenMode.ForRead);
            if (o is BlockReference br) sb.AppendLine($"Cau kien: {br.Name}");
            var owner = Store.OwnerOf(tr, db, id);
            if (!owner.IsNull)
            {
                var l = Store.LoadLayout(tr, tr.GetObject(owner, OpenMode.ForRead))!;
                var c = ProjectCalc.Check(l, S.Section(), Cc1Config.Current.Check);
                var g = l.Grid; var led = g.LedgerCounts();
                sb.AppendLine($"{l.Title} - {l.SystemName}{(string.IsNullOrEmpty(l.Zone) ? "" : " - zone " + l.Zone)}");
                sb.AppendLine($"Day van +{l.Soffit:0} (H tang {l.FloorHeight:0}); cot {c.Posts}");
                sb.AppendLine($"{g.NodeCount} cay chong; giang ngang mat bang: {string.Join(", ", led.Select(kv => $"{kv.Key}x{kv.Value}"))}");
                sb.AppendLine($"N max {c.NMax:0.0} kN / [N] {c.NAllow:0.0} kN = {c.Util * 100:0}% {(c.Ok ? "DAT" : "KHONG DAT")}");
            }
            else
            {
                var t = Store.Tag(o);
                if (t is { Length: > 0 } && (string)t[0] == "SAN") sb.AppendLine($"O san day {Convert.ToDouble(t[1]):0} (chua rai giao)");
                else if (t is { Length: > 0 } && (string)t[0] == "DAM") sb.AppendLine($"Dam {Convert.ToDouble(t[1]):0}x{Convert.ToDouble(t[2]):0} (chua rai giao)");
                else if (t is { Length: > 0 } && (string)t[0] == "ZONE") sb.AppendLine($"Zone {t[1]}: H tang {Convert.ToDouble(t[2]):0}");
                else if (o is Entity en) sb.AppendLine($"{o.GetType().Name} tren layer {en.Layer}");
            }
            return sb.ToString().TrimEnd();
        }
    }
}
