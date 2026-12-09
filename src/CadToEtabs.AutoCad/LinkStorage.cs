using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.Geometry;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Lưu bảng liên kết CAD↔ETABS ngay trong file DWG (Named Objects Dictionary → Xrecord).</summary>
    public static class LinkStorage
    {
        const string Key = "CADTOETABS_LINKS";
        const int Chunk = 250;

        static readonly Dictionary<Database, LinkStore> Cache = new Dictionary<Database, LinkStore>();
        static readonly HashSet<Database> Dirty = new HashSet<Database>();

        public static LinkStore Load(Database db)
        {
            if (Cache.TryGetValue(db, out var cached)) return cached;
            var st = ReadFromDwg(db); Cache[db] = st; return st;
        }

        /// <summary>Ghi bảng liên kết còn chờ vào DWG (gọi trước khi lưu / đóng bản vẽ).</summary>
        public static void Flush(Database db)
        {
            if (!Dirty.Remove(db) || !Cache.TryGetValue(db, out var st)) return;
            WriteToDwg(db, st);
        }

        static LinkStore ReadFromDwg(Database db)
        {
            using var tr = db.TransactionManager.StartTransaction();
            var nod = (DBDictionary)tr.GetObject(db.NamedObjectsDictionaryId, OpenMode.ForRead);
            if (!nod.Contains(Key)) return new LinkStore();
            var xr = (Xrecord)tr.GetObject(nod.GetAt(Key), OpenMode.ForRead);
            var sb = new StringBuilder();
            if (xr.Data != null) foreach (var tv in xr.Data) sb.Append((string)tv.Value);
            return LinkStore.FromText(sb.ToString());
        }

        /// <param name="defer">true: chỉ giữ trong bộ nhớ, KHÔNG đụng vào DWG (để không phá lịch sử Undo của CAD); sẽ ghi khi Flush.</param>
        public static void Save(Database db, LinkStore store, bool defer = false)
        {
            Cache[db] = store;
            if (defer) { Dirty.Add(db); return; }
            Dirty.Remove(db);
            WriteToDwg(db, store);
        }

        static void WriteToDwg(Database db, LinkStore store)
        {
            var text = store.ToText();
            var vals = new List<TypedValue>();
            for (int i = 0; i < text.Length; i += Chunk)
                vals.Add(new TypedValue((int)DxfCode.Text, text.Substring(i, Math.Min(Chunk, text.Length - i))));
            // Bảng liên kết phản ánh trạng thái ETABS nên KHÔNG đưa vào lịch sử Undo của CAD
            // (nếu không, Undo sẽ lùi cả bảng liên kết, và việc ghi sau Undo sẽ xoá luôn Redo).
            bool prev = db.UndoRecording;
            db.DisableUndoRecording(true);
            try { SaveCore(db, vals); }
            finally { db.DisableUndoRecording(!prev); }
        }

        static void SaveCore(Database db, List<TypedValue> vals)
        {
            using var tr = db.TransactionManager.StartTransaction();
            var nod = (DBDictionary)tr.GetObject(db.NamedObjectsDictionaryId, OpenMode.ForWrite);
            Xrecord xr;
            if (nod.Contains(Key)) xr = (Xrecord)tr.GetObject(nod.GetAt(Key), OpenMode.ForWrite);
            else { xr = new Xrecord(); nod.SetAt(Key, xr); tr.AddNewlyCreatedDBObject(xr, true); }
            xr.Data = new ResultBuffer(vals.ToArray());
            tr.Commit();
        }
    }

    /// <summary>Ghi các sửa đổi từ ETABS ngược vào bản vẽ và vẽ đối tượng nhập từ ETABS.</summary>
    public static class CadWriter
    {
        public static int ApplyEdits(Database db, Transaction tr, IEnumerable<CadEdit> edits, List<string> msgs)
        {
            int n = 0;
            foreach (var ed in edits)
            {
                if (!long.TryParse(ed.Handle, System.Globalization.NumberStyles.HexNumber, System.Globalization.CultureInfo.InvariantCulture, out var h)) continue;
                if (!db.TryGetObjectId(new Handle(h), out var id) || id.IsErased) continue;
                var obj = tr.GetObject(id, OpenMode.ForWrite);
                var v = ed.Vertices;
                switch (obj)
                {
                    case Line l:
                        l.StartPoint = new Point3d(v[0].X, v[0].Y, l.StartPoint.Z); l.EndPoint = new Point3d(v[1].X, v[1].Y, l.EndPoint.Z); break;
                    case Autodesk.AutoCAD.DatabaseServices.Polyline pl:
                        for (int i = 0; i < pl.NumberOfVertices && i < v.Count; i++) pl.SetPointAt(i, new Point2d(v[i].X, v[i].Y));
                        break;
                    case Hatch ht: RebuildHatch(ht, v); break;
                    case Solid so:
                        for (short i = 0; i < 4; i++)
                        {
                            var q = v[Math.Min(new[] { 0, 1, 3, 2 }[i], v.Count - 1)]; // SOLID: đỉnh 0,1,3,2
                            so.SetPointAt(i, new Point3d(q.X, q.Y, so.GetPointAt(i).Z));
                        }
                        break;
                    case Circle c: c.Center = new Point3d(v[0].X, v[0].Y, c.Center.Z); break;
                    case DBPoint p: p.Position = new Point3d(v[0].X, v[0].Y, p.Position.Z); break;
                    case BlockReference b:
                    {
                        // block chỉ dịch được (không đổi kích thước): dịch theo tâm hình mới
                        var old = EntityReader.ReadOne(b, null);
                        if (old != null && old.Kind == CadKind.Polyline && v.Count >= 3)
                        {
                            var c0 = Geo.Centroid(old.Vertices); var c1 = Geo.Centroid(v);
                            b.Position = new Point3d(b.Position.X + c1.X - c0.X, b.Position.Y + c1.Y - c0.Y, b.Position.Z);
                            if (Math.Abs(Math.Abs(Geo.SignedArea(old.Vertices)) - Math.Abs(Geo.SignedArea(v))) > 1e-6 * Math.Abs(Geo.SignedArea(old.Vertices)))
                                msgs.Add($"Block {ed.Handle}: chỉ dịch được vị trí, kích thước đổi bên ETABS không áp vào block.");
                        }
                        else b.Position = new Point3d(v[0].X, v[0].Y, b.Position.Z);
                        break;
                    }
                    default: msgs.Add($"Không sửa được đối tượng {ed.Handle} ({obj.GetType().Name})."); continue;
                }
                n++;
            }
            return n;
        }

        static void RebuildHatch(Hatch h, IList<Pt2> v)
        {
            h.Associative = false;
            while (h.NumberOfLoops > 0) h.RemoveLoopAt(0);
            AppendLoop(h, v);
            h.EvaluateHatch(true);
        }

        static void AppendLoop(Hatch h, IList<Pt2> v)
        {
            var pts = new Point2dCollection(); var bulges = new DoubleCollection();
            foreach (var p in v) { pts.Add(new Point2d(p.X, p.Y)); bulges.Add(0); }
            pts.Add(new Point2d(v[0].X, v[0].Y)); bulges.Add(0); // khép kín
            h.AppendLoop(HatchLoopTypes.Default, pts, bulges);
        }

        static string Layer(PartKind k) => k switch
        {
            PartKind.Column => "ETABS_COT", PartKind.Beam => "ETABS_DAM", PartKind.Wall => "ETABS_VACH",
            PartKind.Slab => "ETABS_SAN", _ => "ETABS_KHAC"
        };

        static void EnsureLayer(Database db, Transaction tr, string name)
        {
            var lt = (LayerTable)tr.GetObject(db.LayerTableId, OpenMode.ForRead);
            if (lt.Has(name)) return;
            lt.UpgradeOpen();
            var rec = new LayerTableRecord { Name = name };
            lt.Add(rec); tr.AddNewlyCreatedDBObject(rec, true);
        }

        /// <summary>Vẽ đối tượng nhập từ ETABS vào Model Space, gán Handle cho liên kết.</summary>
        public static void Draw(Database db, Transaction tr, IEnumerable<NewCadObject> objs, LinkStore store)
        {
            var ms = (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForWrite);
            foreach (var o in objs)
            {
                var layer = Layer(o.Kind); EnsureLayer(db, tr, layer);
                Entity ent;
                if (o.Solid && o.Closed)
                {
                    // cột / vách: hatch đặc (không phải đường bao)
                    var h = new Hatch(); h.SetHatchPattern(HatchPatternType.PreDefined, "SOLID");
                    h.Layer = layer; ms.AppendEntity(h); tr.AddNewlyCreatedDBObject(h, true);
                    h.Associative = false; AppendLoop(h, o.Vertices); h.EvaluateHatch(true);
                    o.Link.Handle = h.Handle.ToString(); store.ByHandle[o.Link.Handle] = o.Link;
                    continue;
                }
                if (o.IsCircle) ent = new Circle(new Point3d(o.Vertices[0].X, o.Vertices[0].Y, 0), Vector3d.ZAxis, o.Radius);
                else if (!o.Closed && o.Vertices.Count == 2)
                    ent = new Line(new Point3d(o.Vertices[0].X, o.Vertices[0].Y, 0), new Point3d(o.Vertices[1].X, o.Vertices[1].Y, 0));
                else
                {
                    var pl = new Autodesk.AutoCAD.DatabaseServices.Polyline();
                    for (int i = 0; i < o.Vertices.Count; i++) pl.AddVertexAt(i, new Point2d(o.Vertices[i].X, o.Vertices[i].Y), 0, 0, 0);
                    pl.Closed = o.Closed; ent = pl;
                }
                ent.Layer = layer;
                ms.AppendEntity(ent); tr.AddNewlyCreatedDBObject(ent, true);
                o.Link.Handle = ent.Handle.ToString();
                store.ByHandle[o.Link.Handle] = o.Link;
            }
        }
    }
}
