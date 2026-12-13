using System;
using System.Collections.Generic;
using System.Globalization;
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
    /// <summary>Doc mat bang giao da ve (nut + giang) tu ban ve thanh GridModel.</summary>
    public static class PlanReader
    {
        public static Pt Center(BlockReference br)
        {
            try { var e = br.GeometricExtents; return new Pt((e.MinPoint.X + e.MaxPoint.X) / 2, (e.MinPoint.Y + e.MaxPoint.Y) / 2); }
            catch { return new Pt(br.Position.X, br.Position.Y); }
        }

        public record Plan(GridModel Grid, ScaffoldSystem System, int Nodes, int Ledgers);

        /// <summary>Yeu cau quet chon mat bang, tra ve luoi. null neu huy / khong co nut.</summary>
        public static Plan? Select(Editor ed, Database db, string prompt)
        {
            var pso = new PromptSelectionOptions { MessageForAdding = prompt };
            var psr = ed.GetSelection(pso, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, "INSERT") }));
            if (psr.Status != PromptStatus.OK) return null;
            var rl = new List<(Pt P, double Rot)>(); var nem = new List<(Pt P, double Rot)>();
            var midsRl = new List<Pt>(); var midsNem = new List<Pt>();
            using (var tr = db.TransactionManager.StartTransaction())
            {
                foreach (var id in psr.Value.GetObjectIds())
                {
                    if (tr.GetObject(id, OpenMode.ForRead) is not BlockReference br) continue;
                    string n = br.Name.ToUpperInvariant();
                    var p = new Pt(br.Position.X, br.Position.Y); double rot = br.Rotation * 180 / Math.PI;
                    if (n == "RL_P_ROSETTE") rl.Add((p, rot));
                    else if (n == "NEM_P_NODE") nem.Add((p, rot));
                    else if (n.StartsWith("RL_P_LEDGER_")) midsRl.Add(Center(br));
                    else if (n.StartsWith("NEM_P_LEDGER_")) midsNem.Add(Center(br));
                }
                tr.Commit();
            }
            if (rl.Count == 0 && nem.Count == 0) { ed.WriteMessage("\nKhong thay nut giao (RL_P_ROSETTE / NEM_P_NODE) trong vung chon. Ve mat bang bang CC1MB truoc."); return null; }
            bool wedge = nem.Count > rl.Count;
            if (rl.Count > 0 && nem.Count > 0) ed.WriteMessage($"\n! Vung chon co ca Ringlock ({rl.Count}) va giao nem ({nem.Count}); chi tinh he {(wedge ? "giao nem" : "Ringlock")}.");
            var nodes = wedge ? nem : rl; var mids = wedge ? midsNem : midsRl;
            // goc luoi: goc xoay pho bien nhat cua nut, quy ve 0..90
            double ang = nodes.GroupBy(t => Math.Round(((t.Rot % 90) + 90) % 90, 2)).OrderByDescending(g => g.Count()).First().Key;
            var sys = wedge ? ScaffoldSystem.Wedge : ScaffoldSystem.Ringlock;
            var grid = GridModel.FromNodes(nodes.Select(t => t.P).ToList(), ang, mids.Count > 0 ? mids : null, RinglockPlanner.Ledgers(sys));
            if (mids.Count == 0) ed.WriteMessage("\n! Khong co block giang trong vung chon: coi moi khoang dung chieu dai giang la co giang.");
            return new Plan(grid, sys, grid.NodeCount, grid.LedgerCounts().Values.Sum());
        }
    }

    /// <summary>Ve phu tren mat bang: kich thuoc buoc cot, xa go chinh.</summary>
    public static class PlanDraw
    {
        public static void Dimensions(Database db, GridModel g)
        {
            if (g.Nx == 0 || g.Ny == 0) return;
            var L = CC1Layers.Current.NetManh.Name; Library.EnsureLayer(db, L);
            double rot = g.AngleDeg * Math.PI / 180, off = 900;
            Point3d W(double x, double y) { var p = new Pt(x, y).Rotate(g.AngleDeg); return new Point3d(p.X, p.Y, 0); }
            using var tr = db.TransactionManager.StartTransaction();
            var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
            var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
            void Add(Entity e) { e.Layer = L; ms.AppendEntity(e); tr.AddNewlyCreatedDBObject(e, true); }
            double y0 = g.Ys[0] - off, x0 = g.Xs[0] - off;
            for (int i = 0; i + 1 < g.Nx; i++)
                Add(new RotatedDimension(rot, W(g.Xs[i], g.Ys[0]), W(g.Xs[i + 1], g.Ys[0]), W(g.Xs[i], y0), "", db.Dimstyle));
            if (g.Nx > 2) Add(new RotatedDimension(rot, W(g.Xs[0], g.Ys[0]), W(g.Xs[^1], g.Ys[0]), W(g.Xs[0], y0 - 500), "", db.Dimstyle));
            for (int j = 0; j + 1 < g.Ny; j++)
                Add(new RotatedDimension(rot + Math.PI / 2, W(g.Xs[0], g.Ys[j]), W(g.Xs[0], g.Ys[j + 1]), W(x0, g.Ys[j]), "", db.Dimstyle));
            if (g.Ny > 2) Add(new RotatedDimension(rot + Math.PI / 2, W(g.Xs[0], g.Ys[0]), W(g.Xs[0], g.Ys[^1]), W(x0 - 500, g.Ys[0]), "", db.Dimstyle));
            tr.Commit();
        }

        /// <summary>Xa go chinh: moi hang cay chong mot tuyen, nhon 2 dau, net khuat.</summary>
        public static void PrimaryJoists(Database db, GridModel g, double overhang, bool alongX)
        {
            var L = CC1Layers.Current.NetKhuat.Name; Library.EnsureLayer(db, L);
            using var tr = db.TransactionManager.StartTransaction();
            var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
            var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
            Point3d W(double x, double y) { var p = new Pt(x, y).Rotate(g.AngleDeg); return new Point3d(p.X, p.Y, 0); }
            int nl = alongX ? g.Ny : g.Nx, na = alongX ? g.Nx : g.Ny;
            for (int a = 0; a < nl; a++)
            {
                int start = -1, prev = -1;
                void Close()
                {
                    if (start < 0) return;
                    var ln = alongX ? new Line(W(g.Xs[start] - overhang, g.Ys[a]), W(g.Xs[prev] + overhang, g.Ys[a]))
                                    : new Line(W(g.Xs[a], g.Ys[start] - overhang), W(g.Xs[a], g.Ys[prev] + overhang));
                    ln.Layer = L; ms.AppendEntity(ln); tr.AddNewlyCreatedDBObject(ln, true); start = -1;
                }
                for (int b = 0; b < na; b++)
                {
                    bool on = alongX ? g.Node[b, a] : g.Node[a, b];
                    if (!on) { Close(); prev = -1; continue; }
                    if (!(prev >= 0 && prev == b - 1 && start >= 0)) { Close(); start = b; }
                    prev = b;
                }
                Close();
            }
            tr.Commit();
        }
    }

    public class PlanCommands
    {
        static readonly CultureInfo Ci = CultureInfo.InvariantCulture;

        static double AskDouble(Editor ed, string msg, double def, out bool cancel)
        {
            var o = new PromptDoubleOptions($"\n{msg} <{def.ToString("0.##", Ci)}>: ") { AllowNone = true, AllowNegative = false, AllowZero = false };
            var r = ed.GetDouble(o); cancel = r.Status == PromptStatus.Cancel;
            return r.Status == PromptStatus.OK ? r.Value : def;
        }

        static string CsvDir(Document doc) =>
            System.IO.Path.GetDirectoryName(doc.Name) is { Length: > 0 } dir && System.IO.Directory.Exists(dir) ? dir : System.IO.Path.GetTempPath();

        /// <summary>Khoi luong vat tu that tu mat bang + cao do.</summary>
        [CommandMethod("CC1KL")]
        public void TakeOff()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            try
            {
                var plan = PlanReader.Select(ed, db, "\nQuet chon mat bang giao can thong ke: ");
                if (plan == null) return;
                ed.WriteMessage($"\nHe {(plan.System == ScaffoldSystem.Wedge ? "giao nem" : "Ringlock")}: {plan.Nodes} cay chong, {plan.Ledgers} giang mat bang, goc luoi {plan.Grid.AngleDeg:0.##} do.");
                double soffit = AskDouble(ed, "Cao do day van so voi mat nen (mm)", Settings.SoffitHeight, out var c1); if (c1) return;
                Settings.SoffitHeight = soffit;
                var cfg = Cc1Config.Current;
                var res = BomCalculator.Compute(plan.Grid, new BomCalculator.Options
                {
                    System = plan.System, Section = Settings.ToSectionOptions(), BraceEveryBay = Settings.BraceEvery > 0 ? Settings.BraceEvery : cfg.BraceEveryBay,
                    BraceEveryLine = cfg.BraceEveryLine, Overhang = cfg.FormOverhang, PrimaryAlongX = !Settings.PrimaryPerpendicular,
                });
                foreach (var w in res.Warnings) ed.WriteMessage("\n! " + w);
                if (res.Lines.Count == 0) return;
                if (res.Config != null) ed.WriteMessage($"\nCot {string.Join("+", res.Config.Posts)} mm; {res.Config.LedgerNodes.Count} tang giang; {res.BraceTiers} tang giang cheo.");
                var csv = System.IO.Path.Combine(CsvDir(doc), "CC1_KhoiLuong.csv");
                var sb = new System.Text.StringBuilder("STT,Nhom,Ma,Ten vat tu,Don vi,So luong,Ghi chu\n");
                int i = 0; foreach (var l in res.Lines) sb.Append($"{++i},{l.Group},{l.Code},\"{l.Name}\",{l.Unit},{l.Qty.ToString(Ci)},\"{l.Note}\"\n");
                System.IO.File.WriteAllText(csv, sb.ToString(), new System.Text.UTF8Encoding(true));
                foreach (var l in res.Lines) ed.WriteMessage($"\n  {l.Code,-18} {l.Qty,8:0.##} {l.Unit,-5} {l.Name}");

                var ppr = ed.GetPoint("\nDiem dat bang khoi luong (Enter de chi xuat CSV): ");
                if (ppr.Status == PromptStatus.OK)
                {
                    var head = $"BANG KHOI LUONG {(plan.System == ScaffoldSystem.Wedge ? "GIAO NEM" : "RINGLOCK")} - {plan.Nodes} cay chong, cao do day van {soffit:0}";
                    var rows = res.Lines.Select(l => new[] { l.Code, l.Name, l.Unit, l.Qty.ToString("0.##", Ci), l.Note }).ToList();
                    DrawTable(doc, ppr.Value, head, new[] { "STT", "Ma", "Ten vat tu", "DV", "SL", "Ghi chu" }, rows, new double[] { 450, 2200, 4200, 600, 900, 2600 });
                }
                ed.WriteMessage($"\nDa xuat {csv}. Khoi luong (kg) chua tinh: thu vien chua co trong luong tung cau kien.\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex.Message + "\n"); }
        }

        /// <summary>Kiem tra chiu luc cay chong theo dien chiu tai.</summary>
        [CommandMethod("CC1KT")]
        public void Check()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            try
            {
                var plan = PlanReader.Select(ed, db, "\nQuet chon mat bang giao can kiem tra: ");
                if (plan == null) return;
                bool c;
                double soffit = AskDouble(ed, "Cao do day van so voi mat nen (mm)", Settings.SoffitHeight, out c); if (c) return;
                double slab = AskDouble(ed, "Chieu day san (mm)", Settings.SlabThickness, out c); if (c) return;
                Settings.SoffitHeight = soffit; Settings.SlabThickness = slab;
                var beams = new List<BeamZone>();
                var pso = new PromptSelectionOptions { MessageForAdding = "\nChon polyline kin bao dam (Enter neu khong co dam): " };
                var psr = ed.GetSelection(pso, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, "LWPOLYLINE") }));
                if (psr.Status == PromptStatus.OK)
                {
                    double depth = AskDouble(ed, "Chieu cao dam (mm, tinh ca san)", 700, out c); if (c) return;
                    using var tr = db.TransactionManager.StartTransaction();
                    foreach (var id in psr.Value.GetObjectIds())
                    {
                        var pl = (Polyline)tr.GetObject(id, OpenMode.ForRead);
                        var pts = Enumerable.Range(0, pl.NumberOfVertices).Select(k => { var q = pl.GetPoint2dAt(k); return new Pt(q.X, q.Y); }).ToList();
                        if (pts.Count >= 3) beams.Add(new BeamZone(pts, depth));
                    }
                    tr.Commit();
                }
                var pkl = new PromptKeywordOptions("\nGhi luc doc tung cay chong len mat bang [Co/Khong] <Co>: ", "Co Khong") { AllowNone = true };
                var pklr = ed.GetKeywords(pkl); if (pklr.Status == PromptStatus.Cancel) return;
                bool labels = !(pklr.Status == PromptStatus.OK && pklr.StringResult == "Khong");

                var r = ShoreCheck.Run(plan.Grid, plan.System, Settings.ToSectionOptions(), Cc1Config.Current.Check, slab, beams);
                foreach (var w in r.Warnings) ed.WriteMessage("\n! " + w);
                if (r.Posts.Count == 0) return;
                foreach (var l in r.Lines) ed.WriteMessage("\n" + l);

                var csv = System.IO.Path.Combine(CsvDir(doc), "CC1_KiemTra.csv");
                var sb = new System.Text.StringBuilder("STT,X,Y,Dien chiu tai (m2),Be tong TB (mm),N (kN),[N] (kN),N/[N],Ket qua\n");
                int k = 0;
                foreach (var p in r.Posts.OrderByDescending(p => p.Util))
                    sb.Append($"{++k},{p.World.X.ToString("0", Ci)},{p.World.Y.ToString("0", Ci)},{p.TribArea.ToString("0.000", Ci)},{p.ConcreteAvg.ToString("0", Ci)},{p.N.ToString("0.00", Ci)},{r.NAllow.ToString("0.00", Ci)},{p.Util.ToString("0.000", Ci)},{(p.Util <= 1 ? "Dat" : "Khong dat")}\n");
                sb.Append("\n"); foreach (var l in r.Lines) sb.Append('"').Append(l.Replace("\"", "'")).Append("\"\n");
                foreach (var w in r.Warnings) sb.Append("\"! ").Append(w).Append("\"\n");
                System.IO.File.WriteAllText(csv, sb.ToString(), new System.Text.UTF8Encoding(true));

                using var lk = doc.LockDocument();
                var lay = CC1Layers.Current.KiemTra.Name; Library.EnsureLayer(db, lay);
                if (labels)
                    using (var tr = db.TransactionManager.StartTransaction())
                    {
                        var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
                        var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
                        foreach (var p in r.Posts)
                        {
                            short col = (short)(p.Util > 1 ? 1 : p.Util > 0.85 ? 2 : 3);
                            var t = new DBText { Position = new Point3d(p.World.X + 90, p.World.Y + 90, 0), Height = 80, TextString = p.N.ToString("0.0", Ci), Layer = lay, ColorIndex = col };
                            ms.AppendEntity(t); tr.AddNewlyCreatedDBObject(t, true);
                        }
                        tr.Commit();
                    }
                var ppr = ed.GetPoint("\nDiem dat bang ket qua kiem tra (Enter de bo qua): ");
                if (ppr.Status == PromptStatus.OK)
                {
                    var w = r.Worst!;
                    var rows = new List<string[]>
                    {
                        new[] { "Ong", r.Tube.Name },
                        new[] { "Buoc giang h / tren cung h' / doan dau a", $"{r.Step:0} / {r.TopStep:0} / {r.TopExt:0} mm" },
                        new[] { "Chieu dai tinh toan l0", $"{r.L0:0} mm" },
                        new[] { "Do manh lambda / he so phi", $"{r.Lambda:0.0} / {r.Phi:0.000}" },
                        new[] { "Suc chiu tai [N]", $"{r.NAllow:0.0} kN" + (r.Tube.AllowableCatalog > 0 ? " (min voi catalogue)" : " (theo cong thuc, chua co catalogue)") },
                        new[] { "Tai tinh toan san", $"{r.QSlab:0.00} kN/m2 (san {slab:0})" },
                        new[] { "Cay bat loi nhat", $"N = {w.N:0.0} kN; dien tich {w.TribArea:0.00} m2; BT TB {w.ConcreteAvg:0} mm" },
                        new[] { "N / [N]", $"{w.Util * 100:0} %  ->  {(w.Util <= 1 ? "DAT" : "KHONG DAT")}" },
                        new[] { "So cay khong dat", $"{r.Posts.Count(p => p.Util > 1)} / {r.Posts.Count}" },
                    };
                    foreach (var x in r.Warnings) rows.Add(new[] { "Canh bao", x });
                    DrawTable(doc, ppr.Value, $"KIEM TRA CAY CHONG {(plan.System == ScaffoldSystem.Wedge ? "GIAO NEM" : "RINGLOCK")}", new[] { "STT", "Hang muc", "Gia tri" }, rows, new double[] { 450, 3800, 6200 });
                }
                ed.WriteMessage($"\nKet qua: N max = {r.Worst!.N:0.0} kN / [N] = {r.NAllow:0.0} kN -> {(r.Ok ? "DAT" : "KHONG DAT")}. Chi tiet: {csv}\n");
            }
            catch (System.Exception ex) { ed.WriteMessage("\nLoi: " + ex.Message + "\n"); }
        }

        /// <summary>Bang AutoCAD: dong tieu de + dong ten cot + du lieu (cot STT tu danh so).</summary>
        static void DrawTable(Document doc, Point3d at, string title, string[] head, List<string[]> rows, double[] widths)
        {
            var db = doc.Database;
            using var lk = doc.LockDocument();
            var lay = CC1Layers.Current.NetManh.Name; Library.EnsureLayer(db, lay);
            using var tr = db.TransactionManager.StartTransaction();
            var bt = (BlockTable)tr.GetObject(db.BlockTableId, OpenMode.ForRead);
            var ms = (BlockTableRecord)tr.GetObject(bt[BlockTableRecord.ModelSpace], OpenMode.ForWrite);
            var tb = new Table { Position = at, Layer = lay };
            tb.SetSize(rows.Count + 2, head.Length);
            tb.SetRowHeight(300);
            for (int c = 0; c < head.Length; c++) tb.Columns[c].Width = widths[c];
            tb.Cells[0, 0].TextString = title; tb.Cells[0, 0].TextHeight = 140;
            for (int c = 0; c < head.Length; c++) { tb.Cells[1, c].TextString = head[c]; tb.Cells[1, c].TextHeight = 110; }
            for (int r = 0; r < rows.Count; r++)
            {
                tb.Cells[r + 2, 0].TextString = (r + 1).ToString(); tb.Cells[r + 2, 0].TextHeight = 100;
                for (int c = 1; c < head.Length && c - 1 < rows[r].Length; c++) { tb.Cells[r + 2, c].TextString = rows[r][c - 1]; tb.Cells[r + 2, c].TextHeight = 100; }
            }
            ms.AppendEntity(tb); tr.AddNewlyCreatedDBObject(tb, true);
            tr.Commit();
        }
    }
}
