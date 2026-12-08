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
                var obj = tr.GetObject(so.ObjectId, OpenMode.ForRead);
                switch (obj)
                {
                    case Line l:
                        list.Add(CadEntity.Line(l.StartPoint.X, l.StartPoint.Y, l.EndPoint.X, l.EndPoint.Y, l.Layer));
                        break;
                    case Autodesk.AutoCAD.DatabaseServices.Polyline pl:
                        var v = new List<Pt2>();
                        bool hasArc = false;
                        for (int i = 0; i < pl.NumberOfVertices; i++)
                        {
                            var p = pl.GetPoint2dAt(i); v.Add(new Pt2(p.X, p.Y));
                            if (i < pl.NumberOfVertices - 1 || pl.Closed) if (pl.GetBulgeAt(i) != 0) hasArc = true;
                        }
                        if (hasArc) warnings.Add("Polyline có cung tròn: đã thay bằng dây cung giữa các đỉnh.");
                        list.Add(CadEntity.Poly(v, pl.Closed, pl.Layer));
                        break;
                    case Arc a:
                        list.Add(CadEntity.Line(a.StartPoint.X, a.StartPoint.Y, a.EndPoint.X, a.EndPoint.Y, a.Layer));
                        warnings.Add("Arc được thay bằng dây cung.");
                        break;
                    case Circle c:
                        list.Add(CadEntity.Circle(c.Center.X, c.Center.Y, c.Radius, c.Layer));
                        break;
                    case DBPoint pt:
                        list.Add(CadEntity.Point(pt.Position.X, pt.Position.Y, pt.Layer));
                        break;
                    case BlockReference br:
                        list.Add(CadEntity.Point(br.Position.X, br.Position.Y, br.Layer));
                        break;
                }
            }
            return list;
        }
    }
}
