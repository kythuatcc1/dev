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
                    e = CadEntity.Point(br.Position.X, br.Position.Y, br.Layer);
                    break;
            }
            if (e != null) e.Handle = obj.Handle.ToString();
            return e;
        }
    }
}
