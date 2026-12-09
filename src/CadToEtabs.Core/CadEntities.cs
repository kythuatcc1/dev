using System.Collections.Generic;

namespace CadToEtabs.Core
{
    public enum CadKind { Point, Line, Polyline, Circle }

    /// <summary>Đối tượng CAD đã được đọc ra dạng trung lập (toạ độ theo đơn vị bản vẽ).</summary>
    public class CadEntity
    {
        public CadKind Kind;
        public List<Pt2> Vertices = new List<Pt2>(); // Point: 1 đỉnh; Line: 2; Polyline: n; Circle: tâm
        public bool Closed;
        public double Radius;      // Circle
        public string Layer = "";
        /// <summary>Mã định danh đối tượng trong bản vẽ (Handle AutoCAD), dùng để liên kết 2 chiều.</summary>
        public string Handle = "";

        public static CadEntity Point(double x, double y, string layer = "") =>
            new CadEntity { Kind = CadKind.Point, Vertices = { new Pt2(x, y) }, Layer = layer };
        public static CadEntity Line(double x1, double y1, double x2, double y2, string layer = "") =>
            new CadEntity { Kind = CadKind.Line, Vertices = { new Pt2(x1, y1), new Pt2(x2, y2) }, Layer = layer };
        public static CadEntity Poly(IEnumerable<Pt2> v, bool closed, string layer = "") =>
            new CadEntity { Kind = CadKind.Polyline, Vertices = new List<Pt2>(v), Closed = closed, Layer = layer };
        public static CadEntity Circle(double x, double y, double r, string layer = "") =>
            new CadEntity { Kind = CadKind.Circle, Vertices = { new Pt2(x, y) }, Radius = r, Layer = layer };

        /// <summary>Các đoạn thẳng của đối tượng (Line, Polyline); đóng thì thêm đoạn khép kín.</summary>
        public IEnumerable<(Pt2 a, Pt2 b)> Segments()
        {
            if (Kind == CadKind.Line) { yield return (Vertices[0], Vertices[1]); yield break; }
            if (Kind != CadKind.Polyline) yield break;
            for (int i = 0; i + 1 < Vertices.Count; i++) yield return (Vertices[i], Vertices[i + 1]);
            if (Closed && Vertices.Count > 2) yield return (Vertices[Vertices.Count - 1], Vertices[0]);
        }

        /// <summary>Điểm đại diện: điểm, tâm đường tròn, trọng tâm đa giác kín, trung điểm đường hở.</summary>
        public Pt2 Anchor()
        {
            if (Kind == CadKind.Polyline && Closed) return Geo.Centroid(Vertices);
            if (Kind == CadKind.Line || Kind == CadKind.Polyline)
            {
                var a = Vertices[0]; var b = Vertices[Vertices.Count - 1];
                return new Pt2((a.X + b.X) / 2, (a.Y + b.Y) / 2);
            }
            return Vertices[0];
        }
    }
}
