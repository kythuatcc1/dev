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
                var pso2 = new PromptStringOptions("\nCac buoc cot cho phep, buoc lon nhat la buoc dien hinh (600/900/1200) <1200,900,600>: ") { AllowSpaces = true };
                var psr2 = ed.GetString(pso2);
                if (psr2.Status == PromptStatus.Cancel) return;
                var pitchText = string.IsNullOrWhiteSpace(psr2.StringResult) ? "1200,900,600" : psr2.StringResult;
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

                var opt = new PlanOptions { AngleDeg = angle, AllowedPitches = allowed, EdgeOffset = edge, ColumnClearance = colClear, EndMode = mode, StartMode = start, StartPoint = startPt };
                var res = RinglockPlanner.Plan(boundary, exclusions, opt);
                if (res.Placements.Count == 0) { ed.WriteMessage("\nKhong rai duoc cau kien nao."); return; }

                // thu vien + layer
                using var lk = doc.LockDocument();
                var missing = Library.EnsureBlocks(db, res.Placements.Select(p => p.Block).Distinct());
                if (missing.Count > 0) { ed.WriteMessage("\nThieu block trong thu vien: " + string.Join(", ", missing)); return; }
                Library.EnsureLayer(db, opt.LayerNode, 1);
                Library.EnsureLayer(db, opt.LayerLedger, 7);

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
