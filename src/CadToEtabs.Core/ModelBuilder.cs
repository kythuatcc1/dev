using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace CadToEtabs.Core
{
    /// <summary>Chuyển đối tượng CAD đã chọn thành cấu kiện ETABS.</summary>
    public class ModelBuilder
    {
        readonly IEtabsGateway _g;
        readonly BuildSettings _s;
        readonly double _k; // CAD → m

        public ModelBuilder(IEtabsGateway gateway, BuildSettings settings)
        {
            _g = gateway; _s = settings; _k = settings.CadUnitToM;
        }

        static string N(double mm) => Math.Round(mm).ToString(CultureInfo.InvariantCulture);

        double Elevation(BuildResult r)
        {
            if (!double.IsNaN(_s.StoryElevation)) return _s.StoryElevation;
            if (!string.IsNullOrEmpty(_s.Story) && _g.TryGetStoryElevation(_s.Story, out var z)) return z;
            throw new InvalidOperationException("Chưa có cao độ tầng: nhập cao độ hoặc chọn tầng có trong ETABS.");
        }

        Pt3 P(Pt2 p, double z) => new Pt3(p.X * _k, p.Y * _k, z);

        // ---------------- Cột ----------------
        public BuildResult AssignColumns(IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            double top = Elevation(r), bot = top - _s.StoryHeight;
            if (_s.StoryHeight <= 0) throw new InvalidOperationException("Chiều cao tầng phải > 0.");
            foreach (var e in ents)
            {
                string section; double ang = 0; Pt2 c = e.Anchor();
                if (e.Kind == CadKind.Circle && _s.ColumnSizeFromCad)
                {
                    double dMm = 2 * e.Radius * _k * 1000;
                    section = "C" + N(dMm) + "D";
                    _g.EnsureFrameCircle(section, _s.ConcreteColumn, dMm / 1000);
                }
                else
                {
                    double b = _s.ColumnB, h = _s.ColumnH;
                    if (_s.ColumnSizeFromCad && e.Kind == CadKind.Polyline && e.Closed &&
                        Geo.TryRectangle(e.Vertices, 2, out var l1, out var l2, out var a))
                    {
                        b = l1 * _k * 1000; h = l2 * _k * 1000; ang = a;
                        if (Math.Abs(ang - 90) < 0.5) { ang = 0; var t = b; b = h; h = t; }
                        else if (ang < 0.5 || ang > 179.5) ang = 0;
                    }
                    else if (_s.ColumnSizeFromCad && e.Kind == CadKind.Polyline)
                        r.Messages.Add($"Cột tại {c}: không phải hình chữ nhật, dùng kích thước nhập tay {N(b)}x{N(h)}.");
                    section = "C" + N(b) + "x" + N(h);
                    // T2 (bề rộng, theo trục X khi góc 0) = b; T3 (chiều sâu, theo Y) = h
                    _g.EnsureFrameRect(section, _s.ConcreteColumn, h / 1000, b / 1000);
                }
                var name = _g.AddFrame(P(c, bot), P(c, top), section);
                if (Math.Abs(ang) > 1e-6) _g.SetFrameAngle(name, ang);
                r.Created++;
            }
            _g.Refresh();
            return r;
        }

        // ---------------- Vách ----------------
        public BuildResult AssignWalls(IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            double top = Elevation(r), bot = top - _s.StoryHeight;
            string section = "W" + N(_s.WallT);
            _g.EnsureWall(section, _s.ConcreteWall, _s.WallT / 1000);
            foreach (var e in ents)
                foreach (var (a, b) in e.Segments())
                {
                    if (Geo.Dist(a, b) * _k < 1e-3) { r.Skipped++; continue; }
                    var pts = new List<Pt3> { P(a, bot), P(b, bot), P(b, top), P(a, top) };
                    _g.AddArea(pts, section); r.Created++;
                }
            _g.Refresh();
            return r;
        }

        // ---------------- Dầm ----------------
        public BuildResult AssignBeams(IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            double z = Elevation(r);
            string section = "B" + N(_s.BeamB) + "x" + N(_s.BeamH);
            _g.EnsureFrameRect(section, _s.ConcreteBeamSlab, _s.BeamH / 1000, _s.BeamB / 1000);
            foreach (var e in ents)
                foreach (var (a, b) in e.Segments())
                {
                    if (Geo.Dist(a, b) * _k < 1e-3) { r.Skipped++; continue; }
                    _g.AddFrame(P(a, z), P(b, z), section); r.Created++;
                }
            _g.Refresh();
            return r;
        }

        // ---------------- Sàn ----------------
        public BuildResult AssignSlabs(IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            double z = Elevation(r);
            string section = "S" + N(_s.SlabT);
            _g.EnsureSlab(section, _s.ConcreteBeamSlab, _s.SlabT / 1000);
            foreach (var e in ents)
            {
                if (e.Kind != CadKind.Polyline || !e.Closed || e.Vertices.Count < 3)
                { r.Skipped++; r.Messages.Add("Sàn cần polyline kín (Closed) ≥ 3 đỉnh; đã bỏ qua 1 đối tượng."); continue; }
                var v = e.Vertices.ToList();
                if (Geo.SignedArea(v) < 0) v.Reverse(); // pháp tuyến hướng lên
                _g.AddArea(v.Select(p => P(p, z)).ToList(), section); r.Created++;
            }
            _g.Refresh();
            return r;
        }

        // ---------------- Lò xo điểm ----------------
        public BuildResult AssignPointSprings(IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            if (string.IsNullOrEmpty(_s.PointSpring)) throw new InvalidOperationException("Chưa chọn Point Spring.");
            double z = Elevation(r);
            var done = new HashSet<string>();
            foreach (var e in ents)
            {
                var p = P(e.Anchor(), z);
                string key = $"{Math.Round(p.X, 3)}|{Math.Round(p.Y, 3)}";
                if (!done.Add(key)) { r.Skipped++; continue; }
                var pt = _g.AddPoint(p);
                _g.SetPointSpring(pt, _s.PointSpring); r.Created++;
            }
            _g.Refresh();
            return r;
        }

        // ---------------- Tải phân bố lên dầm ----------------
        /// <summary>Tìm dầm ETABS nằm trên các đường CAD đã chọn (cùng cao độ tầng) rồi gán / thay / xoá tải.</summary>
        public BuildResult AssignFrameLoads(IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            double z = Elevation(r);
            if (string.IsNullOrWhiteSpace(_s.LoadPattern)) throw new InvalidOperationException("Chưa nhập tên tải (Load Pattern).");
            double w = _s.LoadValue * _s.LoadHeight * _s.LoadFactor;
            if (_s.LoadMode != LoadMode.Delete) _g.EnsureLoadPattern(_s.LoadPattern);

            var segs = ents.SelectMany(e => e.Segments())
                .Select(s => (a: new Pt2(s.a.X * _k, s.a.Y * _k), b: new Pt2(s.b.X * _k, s.b.Y * _k))).ToList();
            double tol = _s.MatchTolerance;
            var touched = new HashSet<string>();
            foreach (var f in _g.GetFrames())
            {
                if (Math.Abs(f.P1.Z - z) > tol || Math.Abs(f.P2.Z - z) > tol) continue; // chỉ dầm nằm ngang tại tầng
                var a = new Pt2(f.P1.X, f.P1.Y); var b = new Pt2(f.P2.X, f.P2.Y);
                bool onLine = segs.Any(s => Geo.DistToSegment(a, s.a, s.b) <= tol && Geo.DistToSegment(b, s.a, s.b) <= tol);
                if (!onLine || !touched.Add(f.Name)) continue;
                switch (_s.LoadMode)
                {
                    case LoadMode.Delete: _g.DeleteFrameLoad(f.Name, _s.LoadPattern); break;
                    case LoadMode.Replace: _g.SetFrameUniformLoad(f.Name, _s.LoadPattern, w, true); break;
                    default: _g.SetFrameUniformLoad(f.Name, _s.LoadPattern, w, false); break;
                }
                r.Created++;
            }
            if (r.Created == 0) r.Messages.Add("Không tìm thấy dầm ETABS nào trùng với các đường đã chọn ở tầng này.");
            _g.Refresh();
            return r;
        }
    }
}
