using System;
using System.Collections.Generic;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Đọc các đối tượng AutoCAD đã chọn thành CadEntity trung lập (toạ độ WCS, đơn vị bản vẽ).</summary>
    public static class EntityReader
    {
        public static List<CadEntity> Read(Transaction tr, SelectionSet set, List<string> warnings)
        {
            var list = new List<CadEntity>();
            foreach (SelectedObject so in set)
            {
                var e = ReadOne(tr.GetObject(so.ObjectId, OpenMode.ForRead), warnings);
                if (e != null) list.Add(e);
            }
            return list;
        }

        /// <summary>Đọc các đối tượng theo Handle (đã bị xoá hoặc không đọc được thì không có trong kết quả).</summary>
        public static Dictionary<string, CadEntity> ReadHandles(Database db, Transaction tr, IEnumerable<string> handles, List<string> warnings)
        {
            var res = new Dictionary<string, CadEntity>();
            foreach (var h in handles)
            {
                if (!long.TryParse(h, System.Globalization.NumberStyles.HexNumber, System.Globalization.CultureInfo.InvariantCulture, out var n)) continue;
                if (!db.TryGetObjectId(new Handle(n), out var id) || id.IsErased) continue;
                var e = ReadOne(tr.GetObject(id, OpenMode.ForRead), warnings);
                if (e != null) res[h] = e;
            }
            return res;
        }

        public static CadEntity ReadOne(DBObject obj, List<string> warnings)
        {
            CadEntity e = null;
            switch (obj)
            {
                case Line l:
                    e = CadEntity.Line(l.StartPoint.X, l.StartPoint.Y, l.EndPoint.X, l.EndPoint.Y, l.Layer);
                    break;
                case Autodesk.AutoCAD.DatabaseServices.Polyline pl:
                    var v = new List<Pt2>();
                    bool hasArc = false;
                    for (int i = 0; i < pl.NumberOfVertices; i++)
                    {
                        var p = pl.GetPoint2dAt(i); v.Add(new Pt2(p.X, p.Y));
                        if (i < pl.NumberOfVertices - 1 || pl.Closed) if (pl.GetBulgeAt(i) != 0) hasArc = true;
                    }
                    if (hasArc) warnings?.Add("Polyline có cung tròn: đã thay bằng dây cung giữa các đỉnh.");
                    e = CadEntity.Poly(v, pl.Closed, pl.Layer);
                    break;
                case Arc a:
                    e = CadEntity.Line(a.StartPoint.X, a.StartPoint.Y, a.EndPoint.X, a.EndPoint.Y, a.Layer);
                    warnings?.Add("Arc được thay bằng dây cung (không đồng bộ ngược về CAD).");
                    break;
                case Circle c:
                    e = CadEntity.Circle(c.Center.X, c.Center.Y, c.Radius, c.Layer);
                    break;
                case DBPoint pt:
                    e = CadEntity.Point(pt.Position.X, pt.Position.Y, pt.Layer);
                    break;
                case BlockReference br:
                    e = ReadBlock(br, warnings);
                    break;
                case Hatch h:
                    e = ReadHatch(h, warnings);
                    break;
                case Solid so:
                    e = ReadSolid(so);
                    break;
            }
            if (e != null) e.Handle = obj.Handle.ToString();
            return e;
        }
    
        static CadEntity Rect(Extents3d x, string layer) =>
            CadEntity.Poly(new[] { new Pt2(x.MinPoint.X, x.MinPoint.Y), new Pt2(x.MaxPoint.X, x.MinPoint.Y),
                new Pt2(x.MaxPoint.X, x.MaxPoint.Y), new Pt2(x.MinPoint.X, x.MaxPoint.Y) }, true, layer);

        /// <summary>Block cột/vách: lấy khung bao hình học làm hình chữ nhật (block rỗng thì coi là điểm chèn).</summary>
        static CadEntity ReadBlock(BlockReference br, List<string> warnings)
        {
            try
            {
                var x = br.GeometricExtents;
                if (x.MaxPoint.X - x.MinPoint.X > 1e-9 && x.MaxPoint.Y - x.MinPoint.Y > 1e-9)
                {
                    double rot = Math.Abs(br.Rotation * 180 / Math.PI) % 90;
                    if (rot > 0.5 && rot < 89.5) warnings?.Add("Block xoay xiên: dùng khung bao song song trục (không theo góc xoay).");
                    return Rect(x, br.Layer);
                }
            }
            catch { /* không có hình học */ }
            return CadEntity.Point(br.Position.X, br.Position.Y, br.Layer);
        }

        /// <summary>SOLID 2D: 4 đỉnh theo thứ tự 0,1,3,2.</summary>
        static CadEntity ReadSolid(Solid so)
        {
            var pts = new List<Pt2>();
            foreach (short i in new short[] { 0, 1, 3, 2 })
            {
                var p = so.GetPointAt(i); var q = new Pt2(p.X, p.Y);
                if (pts.Count == 0 || Geo.Dist(pts[pts.Count - 1], q) > 1e-9) pts.Add(q);
            }
            if (pts.Count > 1 && Geo.Dist(pts[0], pts[pts.Count - 1]) < 1e-9) pts.RemoveAt(pts.Count - 1);
            return CadEntity.Poly(pts, true, so.Layer);
        }

        /// <summary>Hatch: lấy vòng biên có diện tích lớn nhất làm hình đa giác (cung → dây cung).</summary>
        static CadEntity ReadHatch(Hatch h, List<string> warnings)
        {
            List<Pt2> best = null; double bestA = -1;
            for (int i = 0; i < h.NumberOfLoops; i++)
            {
                var loop = h.GetLoopAt(i); var pts = new List<Pt2>();
                if (loop.IsPolyline)
                    foreach (BulgeVertex bv in loop.Polyline) pts.Add(new Pt2(bv.Vertex.X, bv.Vertex.Y));
                else
                    foreach (Autodesk.AutoCAD.Geometry.Curve2d c in loop.Curves)
                    { var sp = c.StartPoint; pts.Add(new Pt2(sp.X, sp.Y)); }
                if (pts.Count > 1 && Geo.Dist(pts[0], pts[pts.Count - 1]) < 1e-9) pts.RemoveAt(pts.Count - 1);
                if (pts.Count < 3) continue;
                double a = Math.Abs(Geo.SignedArea(pts));
                if (a > bestA) { bestA = a; best = pts; }
            }
            if (best == null) return null;
            if (h.NumberOfLoops > 1) warnings?.Add("Hatch có nhiều vòng biên: lấy vòng ngoài (lớn nhất).");
            return CadEntity.Poly(best, true, h.Layer);
        }
    }
}
