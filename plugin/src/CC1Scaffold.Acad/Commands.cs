using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Geometry;
using Autodesk.AutoCAD.Runtime;
using CC1Scaffold.Core;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

namespace CC1Scaffold.Acad
{
    public class Commands
    {
        [CommandMethod("CC1LIB")]
        public void LoadLibrary()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            try
            {
                var names = Library.AllNames();
                using (doc.LockDocument()) Library.EnsureBlocks(doc.Database, names);
                ed.WriteMessage($"\nDa nap {names.Count} block tu thu vien CC1:\n  {string.Join(", ", names)}\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex.Message + "\n"); }
        }

        /// <summary>Rai mat bang giao Ringlock trong mot vung kin.</summary>
        [CommandMethod("CC1MB")]
        public void PlanRinglock()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            try
            {
                // 0) he giao
                var pkh = new PromptKeywordOptions($"\nHe giao [Ringlock/Nem] <{(Settings.Wedge ? "Nem" : "Ringlock")}>: ", "Ringlock Nem") { AllowNone = true };
                var pkhr = ed.GetKeywords(pkh);
                if (pkhr.Status == PromptStatus.Cancel) return;
                bool wedge = pkhr.Status == PromptStatus.OK ? pkhr.StringResult == "Nem" : Settings.Wedge;
                Settings.Wedge = wedge;
                var sys = wedge ? ScaffoldSystem.Wedge : ScaffoldSystem.Ringlock;
                string defP = wedge ? "1200,800" : "1200,900,600";

                // 1) bien
                var peo = new PromptEntityOptions("\nChon polyline kin la bien vung can chong: ");
                peo.SetRejectMessage("\nPhai la polyline.");
                peo.AddAllowedClass(typeof(Polyline), true);
                var per = ed.GetEntity(peo);
                if (per.Status != PromptStatus.OK) return;
                List<Pt> boundary; double defAngle;
                using (var tr = db.TransactionManager.StartTransaction())
                {
                    var pl = (Polyline)tr.GetObject(per.ObjectId, OpenMode.ForRead);
                    if (!pl.Closed) { ed.WriteMessage("\nPolyline phai kin (Closed)."); return; }
                    boundary = Flatten(pl);
                    defAngle = LongestEdgeAngleDeg(boundary);
                    tr.Commit();
                }

                // 2) cot / vach can ne (khong bat buoc)
                var exclusions = new List<IReadOnlyList<Pt>>();
                var pso = new PromptSelectionOptions { MessageForAdding = "\nChon polyline cot/vach can ne (Enter neu khong co): " };
                var psr = ed.GetSelection(pso, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, "LWPOLYLINE") }));
                if (psr.Status == PromptStatus.OK)
                    using (var tr = db.TransactionManager.StartTransaction())
                    {
                        foreach (var id in psr.Value.GetObjectIds())
                        {
                            if (id == per.ObjectId) continue;
                            var pl = (Polyline)tr.GetObject(id, OpenMode.ForRead);
                            exclusions.Add(Flatten(pl));
                        }
                        tr.Commit();
                    }

                // 3) goc luoi
                var pdo = new PromptDoubleOptions($"\nGoc truc X cua luoi (do) <{defAngle:0.##}>: ") { AllowNone = true };
                var pdr = ed.GetDouble(pdo);
                if (pdr.Status == PromptStatus.Cancel) return;
                double angle = pdr.Status == PromptStatus.OK ? pdr.Value : defAngle;

                // 4) buoc cot cho phep
                var pso2 = new PromptStringOptions($"\nCac buoc cot cho phep, buoc lon nhat la buoc dien hinh ({(wedge ? "800/1200" : "600/900/1200")}) <{defP}>: ") { AllowSpaces = true };
                var psr2 = ed.GetString(pso2);
                if (psr2.Status == PromptStatus.Cancel) return;
                var pitchText = string.IsNullOrWhiteSpace(psr2.StringResult) ? defP : psr2.StringResult;
                var allowed = PitchPlanner.Parse(pitchText).Distinct().ToArray();

                // 5) khoang cach cay chong dau/cuoi den mep
                var pdo2 = new PromptDoubleOptions("\nCay chong ngoai cung cach mep (mm) <300>: ") { AllowNone = true, AllowNegative = false };
                var pdr2 = ed.GetDouble(pdo2);
                if (pdr2.Status == PromptStatus.Cancel) return;
                double edge = pdr2.Status == PromptStatus.OK ? pdr2.Value : 300;

                // 5b) khoang cach tu cay chong den mep cot/vach (chi hoi khi co cot)
                double colClear = 300;
                if (exclusions.Count > 0)
                {
                    var pdc = new PromptDoubleOptions("\nCay chong cach mep cot/vach toi thieu (mm) <300>: ") { AllowNone = true, AllowNegative = false };
                    var pdrc = ed.GetDouble(pdc);
                    if (pdrc.Status == PromptStatus.Cancel) return;
                    if (pdrc.Status == PromptStatus.OK) colClear = pdrc.Value;
                }

                // 6) cach xu ly cac buoc cuoi
                var pko = new PromptKeywordOptions("\nXu ly buoc cuoi [Tudong/Chigiang] <Tudong> (Tudong: giang nho hon, neu khong khop thi bo 1 tay giang): ", "Tudong Chigiang") { AllowNone = true };
                var pkr = ed.GetKeywords(pko);
                if (pkr.Status == PromptStatus.Cancel) return;
                var mode = pkr.Status == PromptStatus.OK && pkr.StringResult == "Chigiang" ? EndMode.LedgerOnly : EndMode.Auto;

                // 7) diem bat dau rai
                var pks = new PromptKeywordOptions("\nBat dau rai [Goc/Giua/Diem] <Goc> (Goc: tu mep trai-duoi; Giua: doi xung; Diem: tu mot diem chon): ", "Goc Giua Diem") { AllowNone = true };
                var pkrs = ed.GetKeywords(pks);
                if (pkrs.Status == PromptStatus.Cancel) return;
                var start = StartMode.Corner; Pt? startPt = null;
                if (pkrs.Status == PromptStatus.OK && pkrs.StringResult == "Giua") start = StartMode.Center;
                else if (pkrs.Status == PromptStatus.OK && pkrs.StringResult == "Diem")
                {
                    var ppr = ed.GetPoint("\nChon diem dat cay chong dau tien: ");
                    if (ppr.Status != PromptStatus.OK) return;
                    start = StartMode.Point; startPt = new Pt(ppr.Value.X, ppr.Value.Y);
                }

                // 8) ve them kich thuoc, xa go chinh
                var pkv = new PromptKeywordOptions("\nVe them [Kichthuoc/Xago/Ca2/Khong] <Ca2> (kich thuoc buoc cot; xa go chinh net khuat): ", "Kichthuoc Xago Ca2 Khong") { AllowNone = true };
                var pkvr = ed.GetKeywords(pkv);
                if (pkvr.Status == PromptStatus.Cancel) return;
                string extra = pkvr.Status == PromptStatus.OK ? pkvr.StringResult : "Ca2";

                var opt = new PlanOptions { System = sys, AngleDeg = angle, AllowedPitches = allowed, EdgeOffset = edge, ColumnClearance = colClear, EndMode = mode, StartMode = start, StartPoint = startPt };
                var res = RinglockPlanner.Plan(boundary, exclusions, opt);
                if (res.Placements.Count == 0) { ed.WriteMessage("\nKhong rai duoc cau kien nao."); return; }

                // thu vien + layer
                using var lk = doc.LockDocument();
                var missing = Library.EnsureBlocks(db, res.Placements.Select(p => p.Block).Distinct());
                if (missing.Count > 0) { ed.WriteMessage("\nThieu block trong thu vien: " + string.Join(", ", missing)); return; }
                Library.EnsureLayer(db, opt.LayerNode);
                Library.EnsureLayer(db, opt.LayerLedger);

                using (var tr = db.TransactionManager.StartTransaction())
                {
                    var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                    var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
                    foreach (var p in res.Placements)
                    {
                        var br = new BlockReference(new Point3d(p.X, p.Y, 0), bt[p.Block])
                        { Rotation = p.RotDeg * Math.PI / 180.0, Layer = p.Layer };
                        ms.AppendEntity(br); tr.AddNewlyCreatedDBObject(br, true);
                    }
                    tr.Commit();
                }
                if (res.Grid != null && (extra == "Kichthuoc" || extra == "Ca2")) PlanDraw.Dimensions(db, res.Grid);
                if (res.Grid != null && (extra == "Xago" || extra == "Ca2")) PlanDraw.PrimaryJoists(db, res.Grid, Cc1Config.Current.FormOverhang, !Settings.PrimaryPerpendicular);

                foreach (var inf in res.Info) ed.WriteMessage("\n" + inf);
                foreach (var w in res.Warnings) ed.WriteMessage("\n! " + w);
                ed.WriteMessage($"\nSo o tu giac khep kin: {res.Cells.Count}");
                ed.WriteMessage($"\nSo nut (cot): {res.Nodes}");
                foreach (var kv in res.Bom) ed.WriteMessage($"\n  {kv.Key,-22} {kv.Value}");
                ed.WriteMessage("\nXong. Dung UNDO de huy ca lan rai.\n");
                if (db.Insunits != UnitsValue.Millimeters && db.Insunits != UnitsValue.Undefined)
                    ed.WriteMessage("\n! Don vi ban ve khong phai mm - kiem tra lai ty le block.\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex.Message + "\n"); }
        }

        /// <summary>Ve mat cat Ringlock + coppha san theo duong cat tren mat bang.</summary>
        [CommandMethod("CC1MC")]
        public void Section()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            try
            {
                var p1 = ed.GetPoint("\nDiem dau duong cat: "); if (p1.Status != PromptStatus.OK) return;
                var p2o = new PromptPointOptions("\nDiem cuoi duong cat: ") { BasePoint = p1.Value, UseBasePoint = true };
                var p2 = ed.GetPoint(p2o); if (p2.Status != PromptStatus.OK) return;
                var d = new Vector2d(p2.Value.X - p1.Value.X, p2.Value.Y - p1.Value.Y);
                double len = d.Length; if (len < 1) return; d = d / len;

                var so = Settings.ToSectionOptions();

                // tim cac nut (RL_P_ROSETTE / NEM_P_NODE) nam tren duong cat (sai so 250 mm) va tam cac giang mat bang
                var tpos = new List<double>(); int nemCount = 0, rlCount = 0; var ledMid = new List<double>();
                using (var tr = db.TransactionManager.StartTransaction())
                {
                    var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                    var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForRead);
                    foreach (ObjectId id in ms)
                    {
                        if (tr.GetObject(id, OpenMode.ForRead) is not BlockReference br) continue;
                        string bn = br.Name.ToUpperInvariant();
                        if (bn.StartsWith("RL_P_LEDGER_") || bn.StartsWith("NEM_P_LEDGER_"))
                        {
                            var c = PlanReader.Center(br);
                            double ldx = c.X - p1.Value.X, ldy = c.Y - p1.Value.Y;
                            if (Math.Abs(-ldx * d.Y + ldy * d.X) <= 150) ledMid.Add(ldx * d.X + ldy * d.Y);
                            continue;
                        }
                        if (!(bn == "RL_P_ROSETTE" || bn == "NEM_P_NODE" || bn == "NEM_P_POST")) continue;
                        double dx = br.Position.X - p1.Value.X, dy = br.Position.Y - p1.Value.Y;
                        double along = dx * d.X + dy * d.Y, perp = Math.Abs(-dx * d.Y + dy * d.X);
                        if (perp <= 250 && along >= -250 && along <= len + 250) { tpos.Add(Math.Round(along)); if (bn[0] == 'N') nemCount++; else rlCount++; }
                    }
                    tr.Commit();
                }
                tpos = tpos.OrderBy(x => x).ToList();
                var uniq = new List<double>();
                foreach (var x in tpos) if (uniq.Count == 0 || x - uniq[^1] > 100) uniq.Add(x);
                if (uniq.Count == 0) { ed.WriteMessage("\nDuong cat khong di qua cay chong nao (khong thay block RL_P_ROSETTE cach duong cat <= 250 mm). Hay ve mat bang bang CC1MB truoc, roi keo duong cat qua hang cay chong."); return; }
                ed.WriteMessage($"\nTim thay {uniq.Count} cay chong tren duong cat, khoang cach: {string.Join(", ", uniq.Zip(uniq.Skip(1), (a, b) => (b - a).ToString("0")))}");
                bool wedgeSec = nemCount > rlCount;
                so = so with { Wedge = wedgeSec };
                var ledger = new List<bool>();
                for (int i = 0; i + 1 < uniq.Count; i++)
                {   // co giang khi co block giang mat bang o giua nhip; ban ve cu khong co block giang thi xet theo chieu dai
                    double g = uniq[i + 1] - uniq[i], mid = (uniq[i] + uniq[i + 1]) / 2;
                    bool byLen = wedgeSec ? (Math.Abs(g - 800) < 20 || Math.Abs(g - 1200) < 20) : (Math.Abs(g - 600) < 20 || Math.Abs(g - 900) < 20 || Math.Abs(g - 1200) < 20);
                    ledger.Add(ledMid.Count == 0 ? byLen : byLen && ledMid.Any(m => Math.Abs(m - mid) <= 150));
                }
                ed.WriteMessage($"\nHe: {(wedgeSec ? "giao nem" : "Ringlock")}.");

                var org = ed.GetPoint("\nDiem dat mat cat (goc trai tren nen): ");
                if (org.Status != PromptStatus.OK) return;
                var res = SectionPlanner.Plan(uniq, ledger, so);
                DrawSection(doc, res, org.Value.X - uniq[0], org.Value.Y);
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex + "\n"); }
        }

        /// <summary>Ve mat cat khong can mat bang: nhap khoang cach cac cay chong (Settings.Spans).</summary>
        [CommandMethod("CC1MX")]
        public void SectionFree()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            try
            {
                var spans = SpanParser.Parse(Settings.Spans, out var perr);
                if (perr != null) { ed.WriteMessage("\nKhoang cach cay chong khong hop le: " + perr + " (vi du 1200*4,900,600)"); return; }
                var pos = new List<double> { 0 }; foreach (var sp in spans) pos.Add(pos[^1] + sp);
                var ledger = spans.Select(g => Settings.Wedge ? (g == 600 || g == 800 || g == 1200) : (g == 600 || g == 900 || g == 1200)).ToList();
                var org = ed.GetPoint("\nDiem dat mat cat (goc trai tren nen): ");
                if (org.Status != PromptStatus.OK) return;
                var res = SectionPlanner.Plan(pos, ledger, Settings.ToSectionOptions());
                DrawSection(doc, res, org.Value.X, org.Value.Y);
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex + "\n"); }
        }

        /// <summary>Hien bang cong cu CC1.</summary>
        /// <summary>Chon vung chu nhat tren mat cat da ve, sao chep ra cho moi kem khung va kich thuoc vung.</summary>
        [CommandMethod("CC1VC")]
        public void SectionRegion()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            try
            {
                var c1 = ed.GetPoint("\nGoc thu nhat cua vung mat cat can lay: "); if (c1.Status != PromptStatus.OK) return;
                var c2o = new PromptCornerOptions("\nGoc doi dien: ", c1.Value); var c2 = ed.GetCorner(c2o); if (c2.Status != PromptStatus.OK) return;
                var sel = ed.SelectWindow(c1.Value, c2.Value);
                if (sel.Status != PromptStatus.OK || sel.Value.Count == 0) { ed.WriteMessage("\nKhong co doi tuong nao nam tron trong vung chon."); return; }
                double x0 = Math.Min(c1.Value.X, c2.Value.X), y0 = Math.Min(c1.Value.Y, c2.Value.Y);
                double x1 = Math.Max(c1.Value.X, c2.Value.X), y1 = Math.Max(c1.Value.Y, c2.Value.Y);
                var dest = ed.GetPoint("\nDiem dat vung sao chep (goc trai duoi): "); if (dest.Status != PromptStatus.OK) return;
                var disp = Matrix3d.Displacement(new Vector3d(dest.Value.X - x0, dest.Value.Y - y0, 0));
                using var lk = doc.LockDocument();
                Library.EnsureLayer(db, CC1Layers.Current.NetManh.Name);
                using var tr = db.TransactionManager.StartTransaction();
                var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
                var ids = new ObjectIdCollection(sel.Value.GetObjectIds());
                var map = new IdMapping();
                db.DeepCloneObjects(ids, ms.ObjectId, map, false);
                int n = 0;
                foreach (IdPair pr in map)
                {
                    if (!pr.IsPrimary || !pr.IsCloned) continue;
                    if (tr.GetObject(pr.Value, OpenMode.ForWrite) is Entity en) { en.TransformBy(disp); n++; }
                }
                double w = x1 - x0, h = y1 - y0;
                var fr = new Polyline();
                fr.AddVertexAt(0, new Point2d(dest.Value.X, dest.Value.Y), 0, 0, 0);
                fr.AddVertexAt(1, new Point2d(dest.Value.X + w, dest.Value.Y), 0, 0, 0);
                fr.AddVertexAt(2, new Point2d(dest.Value.X + w, dest.Value.Y + h), 0, 0, 0);
                fr.AddVertexAt(3, new Point2d(dest.Value.X, dest.Value.Y + h), 0, 0, 0);
                fr.Closed = true; fr.Layer = CC1Layers.Current.NetManh.Name; ms.AppendEntity(fr); tr.AddNewlyCreatedDBObject(fr, true);
                var tx = new DBText { Position = new Point3d(dest.Value.X, dest.Value.Y - 220, 0), Height = 120, Layer = CC1Layers.Current.NetManh.Name, TextString = $"Vung mat cat {w:0} x {h:0} mm" };
                ms.AppendEntity(tx); tr.AddNewlyCreatedDBObject(tx, true);
                tr.Commit();
                ed.WriteMessage($"\nDa sao chep {n} doi tuong, vung {w:0} x {h:0} mm. Dung UNDO de huy.\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex + "\n"); }
        }

        /// <summary>Ghi cac dong da check trong bang mat cat (CC1BANG) vao ban ve.</summary>
        [CommandMethod("CC1BANGVE")]
        public void DrawRows()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            try
            {
                if (Settings.PendingRows.Count == 0) { ed.WriteMessage("\nChua co dong nao duoc check."); return; }
                var org = ed.GetPoint("\nDiem dat mat cat dau tien (goc trai tren nen): ");
                if (org.Status != PromptStatus.OK) return;
                double x = org.Value.X, y = org.Value.Y; int ok = 0;
                foreach (var (name, p) in Settings.PendingRows)
                {
                    var (res, err) = SectionUi.Compute(p);
                    if (res == null) { ed.WriteMessage($"\n! {name}: {err}"); continue; }
                    DrawSection(doc, res, x, y, name + "  " + p.Spans + "  +" + (res.Rects.Max(r => r.Y1) - p.SlabThickness - p.PlyThickness).ToString("0"));
                    double w = res.Rects.Max(r => r.X1) - res.Rects.Min(r => r.X0), h = res.Rects.Max(r => r.Y1);
                    if (Settings.RowVertical) y -= h + Settings.RowGap + 1500; else x += w + Settings.RowGap + 800;
                    ok++;
                }
                ed.WriteMessage($"\nDa ghi {ok}/{Settings.PendingRows.Count} mat cat.\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex + "\n"); }
        }

        [CommandMethod("CC1BANG")]
        public void ShowTableUi() => SectionsForm.ShowIt();

        [CommandMethod("CC1BANGW")]
        public void ShowTableWeb() => WebForm.ShowTable();

        [CommandMethod("CC1UI")]
        public void ShowWebUi() => WebForm.ShowUi();

        [CommandMethod("CC1PAL")]
        public void ShowPalette() => Palette.Show();

        static void DrawSection(Document doc, SectionResult res, double ox, double oy, string? title = null)
        {
            var ed = doc.Editor; var db = doc.Database;
            foreach (var w in res.Warnings) ed.WriteMessage("\n! " + w);
            if (res.Placements.Count == 0) return;
            var uniq0 = 0.0;
                using var lk = doc.LockDocument();
                var miss = Library.EnsureBlocks(db, res.Placements.Select(p => p.Block).Distinct());
                if (miss.Count > 0) { ed.WriteMessage("\nThieu block: " + string.Join(", ", miss)); return; }
                foreach (var l in res.Placements.Select(p => p.Layer).Concat(res.Rects.Select(r => r.Layer)).Concat(res.Lines.Select(r => r.Layer)).Concat(res.Dims.Select(r => r.Layer)).Append(CC1Layers.Current.Hatch.Name).Append(CC1Layers.Current.NetManh.Name).Distinct())
                    Library.EnsureLayer(db, l);
                using (var tr = db.TransactionManager.StartTransaction())
                {
                    var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                    var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
                    void Add(Entity e) { ms.AppendEntity(e); tr.AddNewlyCreatedDBObject(e, true); }
                    foreach (var p in res.Placements)
                        Add(new BlockReference(new Point3d(ox + p.X, oy + p.Y, 0), bt[p.Block]) { Rotation = p.RotDeg * Math.PI / 180.0, Layer = p.Layer, ScaleFactors = new Scale3d(p.ScaleX, 1, 1) });
                    foreach (var r in res.Rects)
                    {
                        var pl = new Polyline();
                        pl.AddVertexAt(0, new Point2d(ox + r.X0, oy + r.Y0), 0, 0, 0);
                        pl.AddVertexAt(1, new Point2d(ox + r.X1, oy + r.Y0), 0, 0, 0);
                        pl.AddVertexAt(2, new Point2d(ox + r.X1, oy + r.Y1), 0, 0, 0);
                        pl.AddVertexAt(3, new Point2d(ox + r.X0, oy + r.Y1), 0, 0, 0);
                        pl.Closed = true; pl.Layer = r.Layer; Add(pl);
                        if (r.Kind == "be tong san")
                            try
                            {
                                var h = new Hatch { Layer = CC1Layers.Current.Hatch.Name }; Add(h);
                                h.SetHatchPattern(HatchPatternType.PreDefined, "AR-CONC"); h.PatternScale = 1;
                                h.Associative = false; h.AppendLoop(HatchLoopTypes.Outermost, new ObjectIdCollection { pl.ObjectId }); h.EvaluateHatch(true);
                            }
                            catch { /* thieu mau hatch: bo qua */ }
                    }
                    foreach (var l in res.Lines)
                        Add(new Line(new Point3d(ox + l.X0, oy + l.Y0, 0), new Point3d(ox + l.X1, oy + l.Y1, 0)) { Layer = l.Layer });
                    foreach (var dm in res.Dims)
                    {
                        var a = new Point3d(ox + dm.X0, oy + dm.Y0, 0); var b = new Point3d(ox + dm.X1, oy + dm.Y1, 0);
                        var rd = dm.Vertical
                            ? new RotatedDimension(Math.PI / 2, a, b, new Point3d(a.X + dm.Offset, a.Y, 0), "", db.Dimstyle)
                            : new RotatedDimension(0, a, b, new Point3d(a.X, a.Y + dm.Offset, 0), "", db.Dimstyle);
                        rd.Layer = dm.Layer; Add(rd);
                    }
                    if (title != null)
                        Add(new DBText { Position = new Point3d(ox, oy - 750, 0), TextString = title, Height = 160, Layer = CC1Layers.Current.NetManh.Name });
                    foreach (var lb in res.Labels)
                        Add(new DBText { Position = new Point3d(ox + lb.X, oy + lb.Y, 0), TextString = lb.Text, Height = 100, Layer = lb.Layer });
                    tr.Commit();
                }
                var c = res.Config;
                ed.WriteMessage($"\nCot {string.Join("+", c.Posts)} mm; jack chan {c.BaseExt:0}; dau jack cam {c.HeadInsert:0}; giang tai nut {string.Join(",", c.LedgerNodes)}.");
                foreach (var kv in res.Bom) ed.WriteMessage($"\n  {kv.Key,-22} {kv.Value}");
                ed.WriteMessage($"\nMat cat ve tai ({ox + uniq0:0},{oy:0}) - go ZOOM E de xem. Dung UNDO de huy.\n");
        }

        /// <summary>Thong ke block CC1 trong ban ve: bang tren CAD + file CSV.</summary>
        [CommandMethod("CC1TK")]
        public void Bom()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            try
            {
                var cnt = new SortedDictionary<string, int>();
                using (var tr = db.TransactionManager.StartTransaction())
                {
                    var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                    var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForRead);
                    foreach (ObjectId id in ms)
                        if (tr.GetObject(id, OpenMode.ForRead) is BlockReference br)
                        {
                            var n = br.Name.ToUpperInvariant();
                            if (n.StartsWith("RL_") || n.StartsWith("NEM_") || n.StartsWith("SHORE_") || n.StartsWith("FORM_"))
                                cnt[br.Name] = cnt.GetValueOrDefault(br.Name) + 1;
                        }
                    tr.Commit();
                }
                if (cnt.Count == 0) { ed.WriteMessage("\nKhong co block CC1 nao trong ban ve."); return; }
                // chi thong ke cau kien dung (bo block mat bang khung / rosette neu la phan phu)
                var csv = System.IO.Path.Combine(System.IO.Path.GetDirectoryName(doc.Name) is { Length: > 0 } dir && System.IO.Directory.Exists(dir) ? dir : System.IO.Path.GetTempPath(), "CC1_ThongKe.csv");
                var sb = new System.Text.StringBuilder("STT,Block,So luong\n");
                int i = 0; foreach (var kv in cnt) sb.Append(++i).Append(',').Append(kv.Key).Append(',').Append(kv.Value).Append('\n');
                System.IO.File.WriteAllText(csv, sb.ToString(), new System.Text.UTF8Encoding(true));

                var ppr = ed.GetPoint("\nDiem dat bang thong ke (Enter de chi xuat CSV): ");
                if (ppr.Status == PromptStatus.OK)
                    using (var lk = doc.LockDocument())
                    using (var tr = db.TransactionManager.StartTransaction())
                    {
                        var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                        var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
                        var tb = new Table { Position = ppr.Value };
                        tb.SetSize(cnt.Count + 2, 3);
                        tb.SetRowHeight(300); tb.Columns[0].Width = 500; tb.Columns[1].Width = 2500; tb.Columns[2].Width = 1000;
                        tb.Cells[0, 0].TextString = "BANG THONG KE VAT TU"; tb.Cells[0, 0].TextHeight = 120;
                        tb.Cells[1, 0].TextString = "STT"; tb.Cells[1, 1].TextString = "Block"; tb.Cells[1, 2].TextString = "So luong";
                        int r = 2, k = 0;
                        foreach (var kv in cnt) { tb.Cells[r, 0].TextString = (++k).ToString(); tb.Cells[r, 1].TextString = kv.Key; tb.Cells[r, 2].TextString = kv.Value.ToString(); r++; }
                        ms.AppendEntity(tb); tr.AddNewlyCreatedDBObject(tb, true); tr.Commit();
                    }
                ed.WriteMessage($"\nDa xuat {csv} ({cnt.Count} loai, {cnt.Values.Sum()} cau kien). Mo bang Excel duoc.\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex.Message + "\n"); }
        }

        // ---- tien ich ----
        static List<Pt> Flatten(Polyline pl)
        {
            var pts = new List<Pt>(); int n = pl.NumberOfVertices;
            for (int i = 0; i < n; i++)
            {
                var p = pl.GetPoint2dAt(i); pts.Add(new Pt(p.X, p.Y));
                if (i == n - 1 && !pl.Closed) break;
                double bulge = pl.GetBulgeAt(i);
                if (Math.Abs(bulge) < 1e-9) continue;
                var q = pl.GetPoint2dAt((i + 1) % n);
                double theta = 4 * Math.Atan(bulge);
                double dx = q.X - p.X, dy = q.Y - p.Y, chord = Math.Sqrt(dx * dx + dy * dy);
                if (chord < 1e-9) continue;
                double h = chord / 2 / Math.Tan(theta / 2);
                double cx = (p.X + q.X) / 2 - dy / chord * h, cy = (p.Y + q.Y) / 2 + dx / chord * h;
                double r = Math.Sqrt((p.X - cx) * (p.X - cx) + (p.Y - cy) * (p.Y - cy));
                double a0 = Math.Atan2(p.Y - cy, p.X - cx);
                int steps = Math.Max(4, (int)Math.Ceiling(Math.Abs(theta) / (Math.PI / 18)));
                for (int k = 1; k < steps; k++)
                {
                    double a = a0 + theta * k / steps;
                    pts.Add(new Pt(cx + r * Math.Cos(a), cy + r * Math.Sin(a)));
                }
            }
            return pts;
        }

        static double LongestEdgeAngleDeg(List<Pt> poly)
        {
            double best = -1, ang = 0;
            for (int i = 0; i < poly.Count; i++)
            {
                var a = poly[i]; var b = poly[(i + 1) % poly.Count];
                double l = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                if (l > best) { best = l; ang = Math.Atan2(b.Y - a.Y, b.X - a.X) * 180 / Math.PI; }
            }
            ang %= 90; if (ang < 0) ang += 90;           // luoi vuong goc -> chi can 0..90
            return Math.Round(ang, 4);
        }
    }
}
