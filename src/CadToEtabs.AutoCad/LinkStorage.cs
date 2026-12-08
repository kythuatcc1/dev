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

        public static LinkStore Load(Database db)
        {
            using var tr = db.TransactionManager.StartTransaction();
            var nod = (DBDictionary)tr.GetObject(db.NamedObjectsDictionaryId, OpenMode.ForRead);
            if (!nod.Contains(Key)) return new LinkStore();
            var xr = (Xrecord)tr.GetObject(nod.GetAt(Key), OpenMode.ForRead);
            var sb = new StringBuilder();
            if (xr.Data != null) foreach (var tv in xr.Data) sb.Append((string)tv.Value);
            return LinkStore.FromText(sb.ToString());
        }

        public static void Save(Database db, LinkStore store)
        {
            var text = store.ToText();
            var vals = new List<TypedValue>();
            for (int i = 0; i < text.Length; i += Chunk)
                vals.Add(new TypedValue((int)DxfCode.Text, text.Substring(i, Math.Min(Chunk, text.Length - i))));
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
                    case Circle c: c.Center = new Point3d(v[0].X, v[0].Y, c.Center.Z); break;
                    case DBPoint p: p.Position = new Point3d(v[0].X, v[0].Y, p.Position.Z); break;
                    case BlockReference b: b.Position = new Point3d(v[0].X, v[0].Y, b.Position.Z); break;
                    default: msgs.Add($"Không sửa được đối tượng {ed.Handle} ({obj.GetType().Name})."); continue;
                }
                n++;
            }
            return n;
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
