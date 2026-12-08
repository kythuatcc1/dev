using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace CadToEtabs.Core
{
    public enum SyncMode { Both, CadToEtabs, EtabsToCad }

    /// <summary>Đề nghị sửa một đối tượng CAD (danh sách đỉnh mới, đơn vị bản vẽ).</summary>
    public class CadEdit { public string Handle = ""; public List<Pt2> Vertices = new List<Pt2>(); }

    /// <summary>Đối tượng có bên ETABS mà chưa có bên CAD → cần vẽ vào CAD.</summary>
    public class NewCadObject
    {
        public PartKind Kind; public List<Pt2> Vertices = new List<Pt2>(); public bool Closed;
        public bool IsCircle; public double Radius; public Link Link;
        /// <summary>Vẽ vùng kín dạng hatch đặc (cột, vách) thay vì đường bao.</summary>
        public bool Solid;
    }

    public class SyncReport
    {
        public int Pushed, Pulled, DeletedInEtabs, Restored, Conflicts, Unchanged;
        public List<CadEdit> Edits = new List<CadEdit>();
        public List<string> Messages = new List<string>();
        public override string ToString() =>
            $"CAD→ETABS: {Pushed} | ETABS→CAD: {Pulled} | xoá bên ETABS: {DeletedInEtabs} | khôi phục (Undo): {Restored} | xung đột (CAD thắng): {Conflicts} | không đổi: {Unchanged}"
            + (Messages.Count > 0 ? "\n" + string.Join("\n", Messages) : "");
    }

    public static class Synchronizer
    {
        const double Tol = 1e-4; // m

        // ---------- so sánh hình học ----------
        static bool PtsMatch(IList<Pt3> a, IList<Pt3> b)
        {
            if (a == null || b == null || a.Count != b.Count) return false;
            bool Has(IList<Pt3> s, Pt3 p) => s.Any(q => Math.Abs(q.X - p.X) < Tol && Math.Abs(q.Y - p.Y) < Tol && Math.Abs(q.Z - p.Z) < Tol);
            return a.All(p => Has(b, p)) && b.All(p => Has(a, p));
        }

        static bool SamePart(Part d, Part o) =>
            d.Section == o.Section && Math.Abs(d.Angle - o.Angle) < 1e-6 && PtsMatch(d.Pts, o.Pts);

        /// <summary>Hình học hiện tại trong ETABS của part; null nếu đối tượng không còn.</summary>
        static List<Pt3> Read(IEtabsGateway g, Part p)
        {
            switch (p.Kind)
            {
                case PartKind.Column: case PartKind.Beam:
                    var f = g.GetFrame(p.EtabsName); return f == null ? null : new List<Pt3> { f.P1, f.P2 };
                case PartKind.Wall: case PartKind.Slab:
                    var a = g.GetArea(p.EtabsName); return a == null ? null : a.Pts.ToList();
                default:
                    return g.TryGetPoint(p.EtabsName, out var q) ? new List<Pt3> { q } : null;
            }
        }

        /// <summary>Sắp điểm mới theo thứ tự điểm cũ gần nhất (ETABS có thể đổi điểm đầu / chiều).</summary>
        static List<Pt3> Align(IList<Pt3> old, IList<Pt3> now)
        {
            var left = now.ToList(); var res = new List<Pt3>();
            foreach (var o in old)
            {
                var best = left.OrderBy(q => (q.X - o.X) * (q.X - o.X) + (q.Y - o.Y) * (q.Y - o.Y) + (q.Z - o.Z) * (q.Z - o.Z)).First();
                res.Add(best); left.Remove(best);
            }
            return res;
        }

        // ---------- đồng bộ ----------
        /// <param name="current">Đối tượng CAD hiện có theo Handle (thiếu = đã xoá).</param>
        /// <param name="onlyHandles">Chỉ xử lý các Handle này (đồng bộ tự động); null = tất cả.</param>
        public static SyncReport Run(IEtabsGateway g, LinkStore store, IDictionary<string, CadEntity> current,
            SyncMode mode, bool deleteMissing, ISet<string> onlyHandles = null, Func<PartKind, bool> kindFilter = null)
        {
            var rep = new SyncReport();
            List<FrameInfo> frameCache = null;
            Snapper SnapFor(Link l) => Snapper.ForModel(g, Snapper.DefaultTolM, () => frameCache ?? (frameCache = g.GetFrames().ToList()),
                new HashSet<string>(l.Parts.Where(p => p.Kind == PartKind.Beam || p.Kind == PartKind.Column).Select(p => p.EtabsName)));
            // Undo / Redo: đối tượng CAD từng bị xoá nay xuất hiện lại (cùng Handle) → dựng lại bên ETABS
            if (mode != SyncMode.EtabsToCad)
                foreach (var d in store.Deleted.Values.ToList())
                {
                    if (onlyHandles != null && !onlyHandles.Contains(d.Handle)) continue;
                    if (kindFilter != null && !kindFilter(d.Kind)) continue;
                    if (!current.TryGetValue(d.Handle, out var back)) continue;
                    var parts = Planner.Plan(d.Kind, back, d.Ctx, d.KeepSection, rep.Messages, SnapFor(d));
                    for (int i = 0; i < parts.Count; i++)
                    {
                        var old = i < d.Parts.Count ? d.Parts[i] : null;
                        if (parts[i].Def == null && old != null) parts[i].Def = old.Def;
                        Planner.ApplyKeepingName(g, parts[i], old != null && d.Kind != PartKind.Spring && g.GetFrame(old.EtabsName) == null && g.GetArea(old.EtabsName) == null ? old.EtabsName : null);
                        if (old != null) foreach (var l in old.Loads) g.SetFrameUniformLoad(parts[i].EtabsName, l.Key, l.Value, false);
                    }
                    frameCache = null; d.Parts = parts; store.Deleted.Remove(d.Handle); store.ByHandle[d.Handle] = d;
                    rep.Restored++; g.Refresh();
                }
            foreach (var link in store.ByHandle.Values.ToList())
            {
                if (onlyHandles != null && !onlyHandles.Contains(link.Handle)) continue;
                if (kindFilter != null && !kindFilter(link.Kind)) continue;
                if (!current.TryGetValue(link.Handle, out var ent))
                {
                    if (mode == SyncMode.EtabsToCad) continue;
                    if (deleteMissing)
                    {
                        foreach (var p in link.Parts)
                            if (Read(g, p) != null)
                            {
                                if (p.Kind == PartKind.Beam || p.Kind == PartKind.Column)
                                    p.Loads = g.GetFrameUniformLoads(p.EtabsName).ToList();   // nhớ tải để khôi phục khi Undo
                                Planner.Remove(g, p);
                            }
                        store.ByHandle.Remove(link.Handle); store.Deleted[link.Handle] = link; rep.DeletedInEtabs += link.Parts.Count;
                    }
                    else rep.Messages.Add($"Đối tượng CAD {link.Handle} đã xoá, giữ nguyên bên ETABS.");
                    continue;
                }

                var desired = Planner.Plan(link.Kind, ent, link.Ctx, link.KeepSection, rep.Messages, SnapFor(link));
                bool cadChanged = desired.Count != link.Parts.Count || desired.Where((d, i) => !SamePart(d, link.Parts[i])).Any();
                var reads = link.Parts.Select(p => Read(g, p)).ToList();
                bool missing = reads.Any(r => r == null);
                bool etabsMoved = reads.Where((r, i) => r != null && !PtsMatch(r, link.Parts[i].Pts)).Any();

                // CAD → ETABS một chiều: CAD là chuẩn. ETABS thiếu / lệch so với CAD (ví dụ sau Undo) thì đưa về đúng như CAD.
                bool forceFromCad = mode == SyncMode.CadToEtabs && !cadChanged && (missing || etabsMoved);
                if ((cadChanged && mode != SyncMode.EtabsToCad) || forceFromCad)
                {
                    if (forceFromCad) { Push(g, link, desired); frameCache = null; rep.Pushed++; continue; }
                    if (missing || etabsMoved) { rep.Conflicts++; rep.Messages.Add($"{link.Handle}: sửa cả hai phía, lấy theo CAD."); }
                    Push(g, link, desired); frameCache = null; rep.Pushed++;
                }
                else if (!cadChanged && mode != SyncMode.CadToEtabs && (missing || etabsMoved))
                {
                    if (reads.All(r => r == null))
                    {
                        store.ByHandle.Remove(link.Handle);
                        rep.Messages.Add($"{link.Handle}: đã bị xoá bên ETABS, huỷ liên kết (đối tượng CAD giữ nguyên).");
                        continue;
                    }
                    if (missing) rep.Messages.Add($"{link.Handle}: một phần bị xoá bên ETABS; chạy CAD → ETABS để dựng lại.");
                    var edit = Pull(link, ent, reads);
                    if (edit != null) { rep.Edits.Add(edit); rep.Pulled++; }
                }
                else rep.Unchanged++;
            }
            if (rep.Pushed + rep.Pulled + rep.DeletedInEtabs + rep.Restored > 0) g.Refresh();   // xoá cũng phải vẽ lại màn hình ETABS
            return rep;
        }

        static void Push(IEtabsGateway g, Link link, List<Part> desired)
        {
            var result = new List<Part>();
            for (int i = 0; i < desired.Count; i++)
            {
                var d = desired[i];
                if (i < link.Parts.Count)
                {
                    var o = link.Parts[i];
                    var now = Read(g, o);
                    if (now != null && PtsMatch(now, d.Pts))
                    {   // ETABS đã đúng như CAD muốn (bản ghi liên kết có thể cũ): chỉ cập nhật bản ghi
                        d.EtabsName = o.EtabsName; d.Def = d.Def ?? o.Def; result.Add(d); continue;
                    }
                    if (d.Def == null) d.Def = o.Def;
                    var loads = now != null && (o.Kind == PartKind.Beam || o.Kind == PartKind.Column)
                        ? g.GetFrameUniformLoads(o.EtabsName) : new List<KeyValuePair<string, double>>();
                    if (now != null) Planner.Remove(g, o);
                    Planner.ApplyKeepingName(g, d, o.Kind == PartKind.Spring ? null : o.EtabsName);
                    foreach (var l in loads) g.SetFrameUniformLoad(d.EtabsName, l.Key, l.Value, false);
                }
                else Planner.Apply(g, d);
                result.Add(d);
            }
            for (int i = desired.Count; i < link.Parts.Count; i++)
                if (Read(g, link.Parts[i]) != null) Planner.Remove(g, link.Parts[i]);
            link.Parts = result;
            g.Refresh();
        }

        /// <summary>Tính đỉnh CAD mới từ hình học ETABS đã đổi; cập nhật hình học đã đồng bộ của part.</summary>
        static CadEdit Pull(Link link, CadEntity ent, List<List<Pt3>> reads)
        {
            double k = link.Ctx.CadUnitToM;
            var v = ent.Vertices.Select(p => new Pt2(p.X, p.Y)).ToList();
            var aligned = new List<List<Pt3>>();
            for (int i = 0; i < link.Parts.Count; i++)
                aligned.Add(reads[i] == null ? link.Parts[i].Pts : Align(link.Parts[i].Pts, reads[i]));

            switch (link.Kind)
            {
                case PartKind.Column:
                case PartKind.Spring:
                {
                    var o = link.Parts[0].Pts[0]; var n = aligned[0][0];
                    double dx = (n.X - o.X) / k, dy = (n.Y - o.Y) / k;
                    v = v.Select(p => new Pt2(p.X + dx, p.Y + dy)).ToList();
                    break;
                }
                case PartKind.Wall when ent.Closed:
                {
                    // vách vẽ dạng vùng kín: ánh xạ affine từ đường tim cũ (A→B) sang đường tim mới (A'→B'), giữ nguyên bề dày
                    var A = link.Parts[0].Pts[0]; var B = link.Parts[0].Pts[1]; var A2 = aligned[0][0]; var B2 = aligned[0][1];
                    double L = Math.Sqrt((B.X - A.X) * (B.X - A.X) + (B.Y - A.Y) * (B.Y - A.Y)), L2 = Math.Sqrt((B2.X - A2.X) * (B2.X - A2.X) + (B2.Y - A2.Y) * (B2.Y - A2.Y));
                    if (L < 1e-9 || L2 < 1e-9) break;
                    double ux = (B.X - A.X) / L, uy = (B.Y - A.Y) / L, ux2 = (B2.X - A2.X) / L2, uy2 = (B2.Y - A2.Y) / L2;
                    v = v.Select(p =>
                    {
                        double dx = p.X * k - A.X, dy = p.Y * k - A.Y;
                        double s = (dx * ux + dy * uy) / L, off = -dx * uy + dy * ux; // off: theo pháp tuyến (-uy, ux)
                        double x = A2.X + s * L2 * ux2 + off * -uy2, y = A2.Y + s * L2 * uy2 + off * ux2;
                        return new Pt2(x / k, y / k);
                    }).ToList();
                    break;
                }
                case PartKind.Beam:
                case PartKind.Wall:
                {
                    // part i ↔ đoạn thứ i (bỏ đoạn suy biến) của đối tượng CAD
                    var segIdx = new List<int>(); int total = ent.Segments().Count(); int n = v.Count;
                    int j = 0;
                    foreach (var (a, b) in ent.Segments()) { if (Geo.Dist(a, b) * k >= 1e-3) segIdx.Add(j); j++; }
                    if (link.Parts.All(p => p.Seg >= 0))
                    {   // một đoạn CAD có thể gồm nhiều part (dầm chính bị chia tại dầm phụ): đầu = part đầu, cuối = part cuối
                        for (int si = 0; si < segIdx.Count; si++)
                        {
                            var idx = Enumerable.Range(0, link.Parts.Count).Where(i => link.Parts[i].Seg == si).ToList();
                            if (idx.Count == 0) continue;
                            int s = segIdx[si], e = (s + 1) % n;
                            var first = aligned[idx[0]]; var last = aligned[idx[idx.Count - 1]];
                            v[s] = new Pt2(first[0].X / k, first[0].Y / k);
                            v[e] = new Pt2(last[1].X / k, last[1].Y / k);
                        }
                    }
                    else
                        for (int i = 0; i < segIdx.Count && i < aligned.Count; i++)
                        {
                            int s = segIdx[i], e = (s + 1) % n;
                            v[s] = new Pt2(aligned[i][0].X / k, aligned[i][0].Y / k);
                            v[e] = new Pt2(aligned[i][1].X / k, aligned[i][1].Y / k);
                        }
                    break;
                }
                case PartKind.Slab:
                {
                    var pts = aligned[0]; int n = v.Count;
                    for (int kk = 0; kk < n && kk < pts.Count; kk++)
                    {
                        var q = pts[link.Parts[0].Reversed ? n - 1 - kk : kk];
                        v[kk] = new Pt2(q.X / k, q.Y / k);
                    }
                    break;
                }
            }
            for (int i = 0; i < link.Parts.Count; i++) link.Parts[i].Pts = aligned[i];
            return new CadEdit { Handle = link.Handle, Vertices = v };
        }

        // ---------- nhập đối tượng có sẵn trong ETABS ----------
        /// <summary>Liệt kê đối tượng ETABS thuộc tầng (cao độ = đỉnh) mà chưa có liên kết, để vẽ vào CAD.</summary>
        public static List<NewCadObject> FindNewInEtabs(IEtabsGateway g, LinkStore store, string story, double elevation, double cadUnitToM, Func<PartKind, bool> kindFilter = null)
        {
            double k = cadUnitToM, tol = 1e-3;
            var res = new List<NewCadObject>();
            var owned = new HashSet<string>(store.ByHandle.Values.SelectMany(l => l.Parts).Select(p => p.Kind + ":" + p.EtabsName));
            Pt2 C(Pt3 p) => new Pt2(p.X / k, p.Y / k);
            BuildSettings Ctx(double height) => new BuildSettings { CadUnitToM = k, Story = story, StoryElevation = elevation, StoryHeight = height };

            foreach (var f in g.GetFrames())
            {
                bool horizontal = Math.Abs(f.P1.Z - f.P2.Z) < tol, vertical = Math.Abs(f.P1.X - f.P2.X) < tol && Math.Abs(f.P1.Y - f.P2.Y) < tol;
                SectionInfo sec = null; try { sec = g.GetFrameSection(f.Section); } catch { }
                if (horizontal && Math.Abs(f.P1.Z - elevation) < tol)
                {
                    if (kindFilter != null && !kindFilter(PartKind.Beam)) continue;
                    if (owned.Contains(PartKind.Beam + ":" + f.Name)) continue;
                    var ctx = Ctx(0); ctx.ConcreteBeamSlab = sec?.Material ?? "";
                    if (sec != null) { ctx.BeamB = sec.Width * 1000; ctx.BeamH = sec.Depth * 1000; }
                    var part = new Part { Kind = PartKind.Beam, EtabsName = f.Name, Section = f.Section, Pts = { f.P1, f.P2 },
                        Def = sec == null ? null : new SectionDef { Type = sec.IsCircle ? SecType.Circle : SecType.Rect, Name = f.Section, Material = sec.Material, A = sec.Depth, B = sec.Width } };
                    res.Add(new NewCadObject { Kind = PartKind.Beam, Vertices = { C(f.P1), C(f.P2) },
                        Link = new Link { Kind = PartKind.Beam, Ctx = ctx, KeepSection = f.Section, Parts = { part } } });
                }
                else if (vertical && Math.Abs(Math.Max(f.P1.Z, f.P2.Z) - elevation) < tol)
                {
                    if (kindFilter != null && !kindFilter(PartKind.Column)) continue;
                    if (owned.Contains(PartKind.Column + ":" + f.Name)) continue;
                    double bot = Math.Min(f.P1.Z, f.P2.Z);
                    var ctx = Ctx(elevation - bot); ctx.ColumnSizeFromCad = true; ctx.ConcreteColumn = sec?.Material ?? "";
                    var c = new Pt2(f.P1.X, f.P1.Y);
                    var part = new Part { Kind = PartKind.Column, EtabsName = f.Name, Section = f.Section, Angle = f.Angle,
                        Pts = { new Pt3(c.X, c.Y, bot), new Pt3(c.X, c.Y, elevation) },
                        Def = sec == null ? null : new SectionDef { Type = sec.IsCircle ? SecType.Circle : SecType.Rect, Name = f.Section, Material = sec.Material, A = sec.Depth, B = sec.Width } };
                    var o = new NewCadObject { Kind = PartKind.Column, Link = new Link { Kind = PartKind.Column, Ctx = ctx, KeepSection = f.Section, Parts = { part } } };
                    double ang = f.Angle * Math.PI / 180, ca = Math.Cos(ang), sa = Math.Sin(ang);
                    if (sec != null && sec.IsCircle) { o.IsCircle = true; o.Radius = sec.Depth / 2 / k; o.Vertices.Add(C(new Pt3(c.X, c.Y, 0))); }
                    else
                    {
                        double b = (sec?.Width ?? 0.4) / 2, h = (sec?.Depth ?? 0.4) / 2; // b theo trục cục bộ 2 (X), h theo trục 3 (Y)
                        foreach (var (x, y) in new[] { (-b, -h), (b, -h), (b, h), (-b, h) })
                            o.Vertices.Add(new Pt2((c.X + x * ca - y * sa) / k, (c.Y + x * sa + y * ca) / k));
                        o.Closed = true; o.Solid = true;
                    }
                    res.Add(o);
                }
            }

            foreach (var a in g.GetAreas())
            {
                if (a.Pts.Count < 3) continue;
                double zmin = a.Pts.Min(p => p.Z), zmax = a.Pts.Max(p => p.Z);
                double thick = 0; string mat = ""; bool hasT = false;
                try { hasT = g.TryGetWallThickness(a.Section, out thick, out mat); } catch { }
                if (zmax - zmin < tol && Math.Abs(zmax - elevation) < tol)
                {
                    if (kindFilter != null && !kindFilter(PartKind.Slab)) continue;
                    if (owned.Contains(PartKind.Slab + ":" + a.Name)) continue;
                    var ctx = Ctx(0); ctx.ConcreteBeamSlab = mat; if (hasT) ctx.SlabT = thick * 1000;
                    var poly = a.Pts.Select(C).ToList();
                    var part = new Part { Kind = PartKind.Slab, EtabsName = a.Name, Section = a.Section, Reversed = Geo.SignedArea(poly) < 0, Pts = a.Pts.ToList(),
                        Def = hasT ? new SectionDef { Type = SecType.Slab, Name = a.Section, Material = mat, A = thick } : null };
                    res.Add(new NewCadObject { Kind = PartKind.Slab, Vertices = poly, Closed = true,
                        Link = new Link { Kind = PartKind.Slab, Ctx = ctx, KeepSection = a.Section, Parts = { part } } });
                }
                else if (a.Pts.Count == 4 && Math.Abs(zmax - elevation) < tol && zmax - zmin > tol)
                {
                    if (kindFilter != null && !kindFilter(PartKind.Wall)) continue;
                    if (owned.Contains(PartKind.Wall + ":" + a.Name)) continue;
                    var bottom = a.Pts.Where(p => Math.Abs(p.Z - zmin) < tol).ToList();
                    if (bottom.Count != 2) continue;
                    var ctx = Ctx(zmax - zmin); ctx.ConcreteWall = mat; if (hasT) ctx.WallT = thick * 1000;
                    var top = a.Pts.Where(p => Math.Abs(p.Z - zmax) < tol).ToList();
                    var part = new Part { Kind = PartKind.Wall, EtabsName = a.Name, Section = a.Section,
                        Pts = { bottom[0], bottom[1], new Pt3(bottom[1].X, bottom[1].Y, zmax), new Pt3(bottom[0].X, bottom[0].Y, zmax) },
                        Def = hasT ? new SectionDef { Type = SecType.Wall, Name = a.Section, Material = mat, A = thick } : null };
                    // vẽ vách thành vùng chữ nhật dài × dày quanh đường tim
                    double tw = (hasT ? thick : 0.2), dx = bottom[1].X - bottom[0].X, dy = bottom[1].Y - bottom[0].Y;
                    double len = Math.Sqrt(dx * dx + dy * dy); if (len < 1e-9) continue;
                    double nx = -dy / len * tw / 2, ny = dx / len * tw / 2;
                    var rect = new List<Pt2> { C(new Pt3(bottom[0].X + nx, bottom[0].Y + ny, 0)), C(new Pt3(bottom[1].X + nx, bottom[1].Y + ny, 0)),
                        C(new Pt3(bottom[1].X - nx, bottom[1].Y - ny, 0)), C(new Pt3(bottom[0].X - nx, bottom[0].Y - ny, 0)) };
                    res.Add(new NewCadObject { Kind = PartKind.Wall, Vertices = rect, Closed = true, Solid = true,
                        Link = new Link { Kind = PartKind.Wall, Ctx = ctx, KeepSection = a.Section, Parts = { part } } });
                }
            }
            return res;
        }
    }
}
