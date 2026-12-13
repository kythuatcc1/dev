using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using CC1Scaffold.Core;
using CC1Scaffold.Core.Bptc;

namespace CC1Bptc.Acad
{
    /// <summary>
    /// Luu du lieu trong ban ve:
    ///  - O san / dam / zone: XData app CC1BPTC = [loai, thong so...].
    ///  - Ket qua rai giao: XRecord "CC1BPTC_LAYOUT" trong tu dien mo rong cua o san/dam.
    ///  - Moi doi tuong phat sinh (block, giang cheo, xa go, nhan): XData [ "GEN", handle o san/dam ] de xoa/ve lai khi sua.
    /// </summary>
    public static class Store
    {
        public const string App = "CC1BPTC", Key = "CC1BPTC_LAYOUT";

        public static void EnsureApp(Transaction tr, Database db)
        {
            var rat = (RegAppTable)tr.GetObject(db.RegAppTableId, OpenMode.ForRead);
            if (rat.Has(App)) return;
            rat.UpgradeOpen(); var r = new RegAppTableRecord { Name = App }; rat.Add(r); tr.AddNewlyCreatedDBObject(r, true);
        }

        public static void SetTag(Entity e, params TypedValue[] vals)
        {
            var all = new List<TypedValue> { new((int)DxfCode.ExtendedDataRegAppName, App) }; all.AddRange(vals);
            e.XData = new ResultBuffer(all.ToArray());
        }
        public static TypedValue S(string s) => new((int)DxfCode.ExtendedDataAsciiString, s);
        public static TypedValue R(double d) => new((int)DxfCode.ExtendedDataReal, d);

        public static object[]? Tag(DBObject o)
        {
            using var rb = o.GetXDataForApplication(App);
            if (rb == null) return null;
            return rb.AsArray().Skip(1).Select(t => t.Value).ToArray();
        }
        public static string? Kind(DBObject o) => Tag(o) is { Length: > 0 } t ? t[0] as string : null;

        // ---- cau kien ket cau ----
        public static double? SlabThickness(DBObject o, string layer)
        {
            var t = Tag(o);
            if (t is { Length: >= 2 } && (string)t[0] == "SAN") return Convert.ToDouble(t[1]);
            return StructLayers.ThicknessFromLayer(layer);
        }
        public static BeamSeg? Beam(Polyline pl)
        {
            var t = Tag(pl);
            if (t is { Length: >= 7 } && (string)t[0] == "DAM")
                return new BeamSeg(pl.Handle.ToString(), new Pt(Convert.ToDouble(t[3]), Convert.ToDouble(t[4])), new Pt(Convert.ToDouble(t[5]), Convert.ToDouble(t[6])), Convert.ToDouble(t[1]), Convert.ToDouble(t[2]));
            return null;
        }
        public static ZoneDef? Zone(Polyline pl)
        {
            var t = Tag(pl);
            if (t is { Length: >= 3 } && (string)t[0] == "ZONE") return new ZoneDef((string)t[1], Geo2.Flatten(pl), Convert.ToDouble(t[2]));
            return null;
        }

        // ---- ket qua rai ----
        public static void SaveLayout(Transaction tr, DBObject owner, ShoreLayout l)
        {
            if (owner.ExtensionDictionary.IsNull) { owner.UpgradeOpen(); owner.CreateExtensionDictionary(); }
            var dict = (DBDictionary)tr.GetObject(owner.ExtensionDictionary, OpenMode.ForWrite);
            var s = l.Serialize(); var vals = new List<TypedValue>();
            for (int i = 0; i < s.Length; i += 240) vals.Add(new TypedValue((int)DxfCode.Text, s.Substring(i, Math.Min(240, s.Length - i))));
            var xr = new Xrecord { Data = new ResultBuffer(vals.ToArray()) };
            if (dict.Contains(Key)) { var old = tr.GetObject(dict.GetAt(Key), OpenMode.ForWrite); old.Erase(); dict.Remove(Key); }
            dict.SetAt(Key, xr); tr.AddNewlyCreatedDBObject(xr, true);
        }

        public static ShoreLayout? LoadLayout(Transaction tr, DBObject owner)
        {
            if (owner.ExtensionDictionary.IsNull) return null;
            var dict = (DBDictionary)tr.GetObject(owner.ExtensionDictionary, OpenMode.ForRead);
            if (!dict.Contains(Key)) return null;
            var xr = (Xrecord)tr.GetObject(dict.GetAt(Key), OpenMode.ForRead);
            var sb = new StringBuilder(); foreach (var tv in xr.Data.AsArray()) sb.Append(tv.Value as string);
            try { return ShoreLayout.Deserialize(sb.ToString()); } catch { return null; }
        }

        public static void RemoveLayout(Transaction tr, DBObject owner)
        {
            if (owner.ExtensionDictionary.IsNull) return;
            var dict = (DBDictionary)tr.GetObject(owner.ExtensionDictionary, OpenMode.ForWrite);
            if (!dict.Contains(Key)) return;
            tr.GetObject(dict.GetAt(Key), OpenMode.ForWrite).Erase(); dict.Remove(Key);
        }

        /// <summary>Tat ca o san/dam da rai trong khong gian mo hinh (id doi tuong chu, ket qua).</summary>
        public static List<(ObjectId Owner, ShoreLayout L)> AllLayouts(Transaction tr, Database db, Func<ObjectId, bool>? filter = null)
        {
            var res = new List<(ObjectId, ShoreLayout)>();
            var ms = (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForRead);
            foreach (ObjectId id in ms)
            {
                if (id.ObjectClass.DxfName != "LWPOLYLINE" || (filter != null && !filter(id))) continue;
                var pl = (Polyline)tr.GetObject(id, OpenMode.ForRead);
                var l = LoadLayout(tr, pl); if (l != null) res.Add((id, l));
            }
            return res;
        }

        public static List<ZoneDef> AllZones(Transaction tr, Database db)
        {
            var res = new List<ZoneDef>();
            var ms = (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForRead);
            foreach (ObjectId id in ms)
            {
                if (id.ObjectClass.DxfName != "LWPOLYLINE") continue;
                var z = Zone((Polyline)tr.GetObject(id, OpenMode.ForRead)); if (z != null) res.Add(z);
            }
            return res;
        }

        /// <summary>Xoa cac doi tuong phat sinh cua mot o san/dam (de ve lai).</summary>
        public static int EraseGenerated(Transaction tr, Database db, string ownerHandle) => EraseGenerated(tr, db, new HashSet<string> { ownerHandle });

        public static int EraseGenerated(Transaction tr, Database db, ISet<string> owners)
        {
            int n = 0;
            var ms = (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForRead);
            foreach (ObjectId id in ms)
            {
                if (id.IsErased) continue;
                var o = tr.GetObject(id, OpenMode.ForRead);
                var t = Tag(o);
                if (t is { Length: >= 2 } && (string)t[0] == "GEN" && owners.Contains((string)t[1])) { o.UpgradeOpen(); o.Erase(); n++; }
            }
            return n;
        }

        /// <summary>Tu mot doi tuong bat ky (o san, dam, block phat sinh): tim doi tuong chu da co ket qua rai.</summary>
        public static ObjectId OwnerOf(Transaction tr, Database db, ObjectId picked)
        {
            var o = tr.GetObject(picked, OpenMode.ForRead);
            if (o is Polyline && LoadLayout(tr, o) != null) return picked;
            var t = Tag(o);
            if (t is { Length: >= 2 } && (string)t[0] == "GEN")
            {
                try { var h = new Handle(Convert.ToInt64((string)t[1], 16)); if (db.TryGetObjectId(h, out var id) && !id.IsErased) return id; } catch { }
            }
            return ObjectId.Null;
        }
    }

    public static class Geo2
    {
        public static List<Pt> Flatten(Polyline pl)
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
                for (int k = 1; k < steps; k++) { double a = a0 + theta * k / steps; pts.Add(new Pt(cx + r * Math.Cos(a), cy + r * Math.Sin(a))); }
            }
            // bo diem trung lap cuoi
            if (pts.Count > 1 && Math.Abs(pts[0].X - pts[^1].X) < 1e-6 && Math.Abs(pts[0].Y - pts[^1].Y) < 1e-6) pts.RemoveAt(pts.Count - 1);
            return pts;
        }
    }
}
