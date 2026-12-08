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

        /// <summary>Dựng các đối tượng ETABS cho từng đối tượng CAD và ghi lại liên kết (BuildResult.Links).</summary>
        BuildResult AssignKind(PartKind kind, IEnumerable<CadEntity> ents)
        {
            var r = new BuildResult();
            if (kind == PartKind.Spring && string.IsNullOrEmpty(_s.PointSpring)) throw new InvalidOperationException("Chưa chọn Point Spring.");
            if ((kind == PartKind.Column || kind == PartKind.Wall) && _s.StoryHeight <= 0) throw new InvalidOperationException("Chiều cao tầng phải > 0.");
            string mat = kind == PartKind.Column ? _s.ConcreteColumn : kind == PartKind.Wall ? _s.ConcreteWall
                : kind == PartKind.Spring ? "x" : _s.ConcreteBeamSlab;
            if (string.IsNullOrWhiteSpace(mat))
                throw new InvalidOperationException("Chưa chọn vật liệu: bấm \"Kết nối ETABS / làm mới\" rồi chọn vật liệu ở mục Vật liệu.");
            var ctx = _s.Clone(); ctx.StoryElevation = Elevation(r);
            var seen = new HashSet<string>();
            foreach (var e in ents)
            {
                if (kind == PartKind.Spring)
                {
                    var q = e.Anchor(); if (!seen.Add($"{Math.Round(q.X * _k, 3)}|{Math.Round(q.Y * _k, 3)}")) { r.Skipped++; continue; }
                }
                var parts = Planner.Plan(kind, e, ctx, null, r.Messages);
                if (parts.Count == 0)
                {
                    r.Skipped++;
                    if (kind == PartKind.Slab) r.Messages.Add("Sàn cần polyline kín (Closed) ≥ 3 đỉnh; đã bỏ qua 1 đối tượng.");
                    continue;
                }
                foreach (var p in parts) { Planner.Apply(_g, p); r.Created++; }
                if (!string.IsNullOrEmpty(e.Handle))
                    r.Links.Add(new Link { Handle = e.Handle, Kind = kind, Ctx = ctx, Parts = parts });
            }
            _g.Refresh();
            return r;
        }

        public BuildResult AssignColumns(IEnumerable<CadEntity> ents) => AssignKind(PartKind.Column, ents);
        public BuildResult AssignWalls(IEnumerable<CadEntity> ents) => AssignKind(PartKind.Wall, ents);
        public BuildResult AssignBeams(IEnumerable<CadEntity> ents) => AssignKind(PartKind.Beam, ents);
        public BuildResult AssignSlabs(IEnumerable<CadEntity> ents) => AssignKind(PartKind.Slab, ents);
        public BuildResult AssignPointSprings(IEnumerable<CadEntity> ents) => AssignKind(PartKind.Spring, ents);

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
