using System;
using System.Collections.Generic;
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
    /// <summary>Buoc 2: rai giao Ringlock / giao nem cho o san va dam da chon; sua o (them/bot cay chong).</summary>
    public class ShoreCommands
    {
        static BptcSettings S => BptcSettings.Current;

        [CommandMethod("CC1RLSAN", CommandFlags.Modal)] public void RlSlab() => Run(ScaffoldSystem.Ringlock, LayoutKind.San);
        [CommandMethod("CC1NEMSAN", CommandFlags.Modal)] public void NemSlab() => Run(ScaffoldSystem.Wedge, LayoutKind.San);
        [CommandMethod("CC1RLDAM", CommandFlags.Modal)] public void RlBeam() => Run(ScaffoldSystem.Ringlock, LayoutKind.Dam);
        [CommandMethod("CC1NEMDAM", CommandFlags.Modal)] public void NemBeam() => Run(ScaffoldSystem.Wedge, LayoutKind.Dam);

        internal static List<string> NeededBlocks(ScaffoldSystem s) => s == ScaffoldSystem.Wedge
            ? new() { "NEM_P_NODE", "NEM_P_LEDGER_1200", "NEM_P_LEDGER_0800" }
            : new() { "RL_P_ROSETTE", "RL_P_LEDGER_1200", "RL_P_LEDGER_0900", "RL_P_LEDGER_0600" };

        static void Run(ScaffoldSystem sys, LayoutKind kind)
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            string what = kind == LayoutKind.San ? "o san" : "dam";
            string sname = sys == ScaffoldSystem.Wedge ? "giao nem" : "Ringlock";
            var p = S.Of(sys);
            ed.WriteMessage(kind == LayoutKind.San
                ? $"\n{sname} san: buoc {p.PitchX}x{p.PitchY}, cach mep {p.EdgeOffset:0}, khoi giang cheo {p.BlockX}x{p.BlockY} nhip, loi di {p.WalkBays} nhip (sua tren bang CC1BPTC)."
                : $"\n{sname} dam: 2 hang cach {p.BeamAcross}, buoc doc dam {p.BeamAlong}, cach dau dam {p.BeamEnd:0}.");
            var filter = new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, "LWPOLYLINE"), new TypedValue((int)DxfCode.LayerName, kind == LayoutKind.San ? StructLayers.SlabPrefix + "*" : StructLayers.Beam) });
            var sel = ed.GetSelection(new PromptSelectionOptions { MessageForAdding = $"\nChon cac {what} can rai giao (quet chon ca mat bang duoc): " }, filter);
            if (sel.Status != PromptStatus.OK) return;
            using var lk = doc.LockDocument();
            Draw.Layers(db);
            var miss = Library.EnsureBlocks(db, NeededBlocks(sys));
            if (miss.Count > 0) ed.WriteMessage("\nThu vien thieu block: " + string.Join(", ", miss));
            var o = S.Layout(sys); var spec = Cc1Config.Current.Check;
            int ok = 0, bad = 0, n = 0;
            using (var tr = db.TransactionManager.StartTransaction())
            {
                var zones = Store.AllZones(tr, db);
                var handles = new HashSet<string>();
                foreach (SelectedObject so in sel.Value) handles.Add(so.ObjectId.Handle.ToString());
                Store.EraseGenerated(tr, db, handles);
                foreach (SelectedObject so in sel.Value)
                {
                    var pl = (Polyline)tr.GetObject(so.ObjectId, OpenMode.ForRead);
                    string h = pl.Handle.ToString();
                    ShoreLayout l;
                    try
                    {
                        if (kind == LayoutKind.San)
                        {
                            if (!pl.Closed) continue;
                            var t = Store.SlabThickness(pl, pl.Layer) ?? S.SlabThickness;
                            var outline = Geo2.Flatten(pl);
                            var z = Poly.ZoneOf(Poly.Centroid(outline), zones);
                            l = ShoreLayouts.Slab(new SlabPanel(h, outline, t), z?.FloorHeight ?? S.FloorHeight, z?.Name ?? "", o);
                        }
                        else
                        {
                            var b = Store.Beam(pl); if (b == null) continue;
                            b = b with { Id = h };
                            var z = Poly.ZoneOf(new Pt((b.A.X + b.B.X) / 2, (b.A.Y + b.B.Y) / 2), zones);
                            l = ShoreLayouts.Beam(b, z?.FloorHeight ?? S.FloorHeight, z?.Name ?? "", o);
                        }
                    }
                    catch (System.Exception ex) { ed.WriteMessage($"\n{what} {h}: {ex.Message}"); Store.RemoveLayout(tr, pl); continue; }
                    var chk = l.Grid.NodeCount > 0 ? ProjectCalc.Check(l, S.Section(), spec) : null;
                    Draw.Layout(doc, tr, l, h, chk);
                    Store.SaveLayout(tr, pl, l);
                    n++; if (chk?.Ok == true) ok++; else bad++;
                    foreach (var w in l.Warnings.Concat(chk?.Warnings ?? new())) ed.WriteMessage($"\n  ! {l.Title} ({h}): {w}");
                }
                var all = Store.AllLayouts(tr, db).Select(x => x.L).ToList();
                foreach (var c in ProjectCalc.Clashes(all)) ed.WriteMessage("\n  ! " + c);
                tr.Commit();
            }
            ed.WriteMessage($"\nDa rai {sname} cho {n} {what}: {ok} dat, {bad} can xem lai (chu do). Sua o: CC1SUAO; mat cat: CC1MATCAT; thong ke: CC1THONGKE.\n");
        }

        /// <summary>Sua o: click vao giao diem luoi de them/bot cay chong; giang ngang, giang cheo, xa go, nhan tu cap nhat.</summary>
        [CommandMethod("CC1SUAO", CommandFlags.Modal)]
        public void Edit()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            var r = ed.GetEntity("\nChon o san/dam da rai giao (hoac mot cay chong cua no): "); if (r.Status != PromptStatus.OK) return;
            using var lk = doc.LockDocument();
            ObjectId owner;
            using (var tr = db.TransactionManager.StartTransaction()) { owner = Store.OwnerOf(tr, db, r.ObjectId); tr.Commit(); }
            if (owner.IsNull) { ed.WriteMessage("\nDoi tuong nay chua co du lieu rai giao (rai bang CC1RLSAN/CC1NEMSAN... truoc)."); return; }
            int changed = 0;
            while (true)
            {
                var pr = ed.GetPoint(new PromptPointOptions("\nClick vi tri cay chong can bot (hoac giao diem luoi can them) [Xong]: ") { AllowNone = true });
                if (pr.Status != PromptStatus.OK) break;
                using var tr = db.TransactionManager.StartTransaction();
                var pl = (Polyline)tr.GetObject(owner, OpenMode.ForWrite);
                var l = Store.LoadLayout(tr, pl)!;
                var g = l.Grid; var q = new Pt(pr.Value.X, pr.Value.Y);
                var hit = g.Nearest(q, 300, false);
                if (hit == null) { ed.WriteMessage("\nKhong gan giao diem luoi nao (trong 300 mm)."); tr.Commit(); continue; }
                var (i, j) = hit.Value;
                g.Node[i, j] = !g.Node[i, j];
                ed.WriteMessage(g.Node[i, j] ? "\nDa them cay chong." : "\nDa bot cay chong.");
                g.RebuildLedgers(RinglockPlanner.Ledgers(l.System));
                ShoreLayouts.Finish(l, S.Section(), l.Kind == LayoutKind.San && S.Of(l.System).DrawSecondary);
                Store.EraseGenerated(tr, db, pl.Handle.ToString());
                var chk = g.NodeCount > 0 ? ProjectCalc.Check(l, S.Section(), Cc1Config.Current.Check) : null;
                Draw.Layout(doc, tr, l, pl.Handle.ToString(), chk);
                Store.SaveLayout(tr, pl, l);
                if (chk != null) ed.WriteMessage($" N/[N] = {chk.Util * 100:0}% {(chk.Ok ? "DAT" : "KHONG DAT")}.");
                tr.Commit(); changed++;
                ed.UpdateScreen();
            }
            ed.WriteMessage($"\nDa sua {changed} vi tri.\n");
        }

        [CommandMethod("CC1XOAGIAO", CommandFlags.Modal)]
        public void Clear()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
            var sel = ed.GetSelection(new PromptSelectionOptions { MessageForAdding = "\nChon o san/dam can xoa giao da rai: " });
            if (sel.Status != PromptStatus.OK) return;
            using var lk = doc.LockDocument();
            int n = 0;
            using var tr = db.TransactionManager.StartTransaction();
            var owners = new HashSet<ObjectId>();
            foreach (SelectedObject so in sel.Value) { var o = Store.OwnerOf(tr, db, so.ObjectId); if (!o.IsNull) owners.Add(o); }
            foreach (var id in owners)
            {
                var pl = tr.GetObject(id, OpenMode.ForWrite);
                Store.EraseGenerated(tr, db, pl.Handle.ToString()); Store.RemoveLayout(tr, pl); n++;
            }
            tr.Commit();
            ed.WriteMessage($"\nDa xoa giao cua {n} o san/dam.\n");
        }
    }
}
