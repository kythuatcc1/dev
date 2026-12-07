using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Geometry;
using Autodesk.AutoCAD.Runtime;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

[assembly: CommandClass(typeof(VpAnnoScale.Commands))]

namespace VpAnnoScale
{
    /// <summary>
    /// Gán annotation scale cho các đối tượng annotative trong Model theo tỷ lệ các viewport
    /// (ở mọi layout) mà đối tượng nằm TRỌN trong vùng nhìn.
    ///   VPANNO    : thực hiện.
    ///   VPANNOCHK : chỉ báo cáo, không sửa bản vẽ.
    /// </summary>
    public class Commands
    {
        private const string ScaleCollectionName = "ACDB_ANNOTATIONSCALES";

        [CommandMethod("VPANNO", CommandFlags.Modal)]
        public void Apply() { Run(apply: true); }

        [CommandMethod("VPANNOCHK", CommandFlags.Modal)]
        public void Check() { Run(apply: false); }

        // ------------------------------------------------------------------
        private sealed class VpInfo
        {
            public string Layout;
            public long Number;
            public double ScaleKey;          // đơn vị model trên 1 đơn vị giấy (100 = 1:100)
            public Matrix3d Wcs2Dcs;
            public List<Point2d> Poly;       // vùng nhìn, trong hệ DCS của viewport
        }

        private static void Run(bool apply)
        {
            Document doc = AcApp.DocumentManager.MdiActiveDocument;
            if (doc == null) return;
            Database db = doc.Database;
            Editor ed = doc.Editor;

            int nWanted = 0, nVp = 0, nSkippedVp = 0, nCand = 0, nNoExt = 0, nOutside = 0, nChanged = 0, nFail = 0;
            var newScales = new List<string>();
            var perLayout = new Dictionary<string, int>();
            var layoutLog = new List<string>();

            WarmUpLayouts(db, ed);

            using (Transaction tr = db.TransactionManager.StartTransaction())
            {
                // 1. Thu thập viewport ở mọi layout
                var vps = new List<VpInfo>();
                var layouts = (DBDictionary)tr.GetObject(db.LayoutDictionaryId, OpenMode.ForRead);
                foreach (DBDictionaryEntry e in layouts)
                {
                    var lay = (Layout)tr.GetObject(e.Value, OpenMode.ForRead);
                    if (lay.ModelType) continue;
                    var btr = (BlockTableRecord)tr.GetObject(lay.BlockTableRecordId, OpenMode.ForRead);
                    int found = 0, used = 0;
                    var skipLog = new List<string>();
                    foreach (ObjectId id in btr)
                    {
                        if (id.ObjectClass != RXObject.GetClass(typeof(Viewport))) continue;
                        found++;
                        var vp = (Viewport)tr.GetObject(id, OpenMode.ForRead);
                        string why;
                        VpInfo info = BuildInfo(tr, vp, lay.LayoutName, out why);
                        if (info == null)
                        {
                            nSkippedVp++;
                            if (why != "viewport tổng") skipLog.Add(vp.Handle + ": " + why);
                            continue;
                        }
                        vps.Add(info);
                        nVp++; used++;
                    }
                    layoutLog.Add(string.Format("Layout \"{0}\": {1} viewport, dùng {2}{3}",
                        lay.LayoutName, found, used,
                        skipLog.Count > 0 ? "  | bỏ qua: " + string.Join("; ", skipLog) : ""));
                }

                // 2. Gom đối tượng annotative trong Model
                var ms = (BlockTableRecord)tr.GetObject(
                    SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForRead);
                var wanted = new Dictionary<ObjectId, SortedSet<double>>();
                foreach (ObjectId id in ms)
                {
                    if (!IsTargetClass(id)) continue;
                    var ent = tr.GetObject(id, OpenMode.ForRead) as Entity;
                    if (ent == null || ent.Annotative != AnnotativeStates.True) continue;
                    nCand++;

                    Extents3d ext;
                    try { ext = ent.GeometricExtents; }
                    catch { nNoExt++; continue; }

                    Point3d[] corners = Corners(ext);
                    bool any = false;
                    foreach (VpInfo v in vps)
                    {
                        if (!FullyInside(v, corners)) continue;
                        any = true;
                        if (!wanted.TryGetValue(id, out SortedSet<double> set))
                            wanted[id] = set = new SortedSet<double>();
                        set.Add(v.ScaleKey);
                        perLayout[v.Layout] = perLayout.TryGetValue(v.Layout, out int c) ? c + 1 : 1;
                    }
                    if (!any) nOutside++;
                }

                nWanted = wanted.Count;

                // 3. Đảm bảo scale tồn tại trong bản vẽ
                ObjectContextManager ocm = db.ObjectContextManager;
                ObjectContextCollection occ = ocm.GetContextCollection(ScaleCollectionName);
                var scaleByKey = new Dictionary<double, ObjectContext>();
                foreach (double key in wanted.Values.SelectMany(s => s).Distinct())
                {
                    ObjectContext sc = FindScale(occ, key);
                    if (sc == null)
                    {
                        newScales.Add(ScaleName(key));
                        if (apply) sc = CreateScale(occ, key);
                    }
                    if (sc != null) scaleByKey[key] = sc;
                }

                // 4. Gán scale
                if (apply)
                {
                    var all = occ.Cast<ObjectContext>().ToList();
                    foreach (var kv in wanted)
                    {
                        try
                        {
                            // mở ghi, bỏ qua khóa layer
                            var ent = (Entity)tr.GetObject(kv.Key, OpenMode.ForWrite, false, true);
                            var keep = kv.Value.Select(k => scaleByKey[k]).ToList();
                            ApplyScales(ent, all, keep);
                            if (ent is BlockReference br)
                            {
                                foreach (ObjectId aid in br.AttributeCollection)
                                {
                                    var att = (AttributeReference)tr.GetObject(aid, OpenMode.ForWrite, false, true);
                                    if (att.Annotative == AnnotativeStates.True)
                                    {
                                        try { ApplyScales(att, all, keep); } catch { /* attribute theo block */ }
                                    }
                                }
                            }
                            nChanged++;
                        }
                        catch (System.Exception ex)
                        {
                            nFail++;
                            ed.WriteMessage("\n  Lỗi {0}: {1}", kv.Key.Handle, ex.Message);
                        }
                    }
                }
                tr.Commit();
            }

            if (apply) ed.Regen();

            ed.WriteMessage("\n=== VPANNO{0} ===", apply ? "" : "CHK (chỉ kiểm tra)");
            ed.WriteMessage("\nViewport xử lý: {0}  (bỏ qua: {1})", nVp, nSkippedVp);
            ed.WriteMessage("\nĐối tượng annotative trong Model: {0}", nCand);
            ed.WriteMessage("\n{0}: {1}", apply ? "Đã gán scale" : "Sẽ gán scale", apply ? nChanged : nWanted);
            ed.WriteMessage("\nKhông nằm trọn viewport nào (giữ nguyên): {0}", nOutside);
            if (nNoExt > 0) ed.WriteMessage("\nKhông tính được extents (bỏ qua): {0}", nNoExt);
            if (nFail > 0) ed.WriteMessage("\nLỗi: {0}", nFail);
            if (newScales.Count > 0)
                ed.WriteMessage("\nScale {0}: {1}", apply ? "mới tạo" : "sẽ tạo", string.Join(", ", newScales.Distinct()));
            foreach (string l in layoutLog) ed.WriteMessage("\n  " + l);
            foreach (var kv in perLayout.OrderBy(k => k.Key))
                ed.WriteMessage("\n  Layout {0}: {1} lượt đối tượng-viewport", kv.Key, kv.Value);
            ed.WriteMessage("\n");
        }

        // Kích hoạt lần lượt từng layout (rồi trả về layout ban đầu) để AutoCAD nạp đủ dữ liệu viewport
        private static void WarmUpLayouts(Database db, Editor ed)
        {
            try
            {
                LayoutManager lm = LayoutManager.Current;
                string original = lm.CurrentLayout;
                var names = new List<string>();
                using (Transaction tr = db.TransactionManager.StartTransaction())
                {
                    var d = (DBDictionary)tr.GetObject(db.LayoutDictionaryId, OpenMode.ForRead);
                    foreach (DBDictionaryEntry e in d)
                    {
                        var lay = (Layout)tr.GetObject(e.Value, OpenMode.ForRead);
                        if (!lay.ModelType) names.Add(lay.LayoutName);
                    }
                    tr.Commit();
                }
                foreach (string n in names)
                {
                    try { lm.CurrentLayout = n; } catch { }
                }
                try { lm.CurrentLayout = original; } catch { }
            }
            catch (System.Exception ex)
            {
                ed.WriteMessage("\nKhông kích hoạt được layout: {0}", ex.Message);
            }
        }

        // ------------------------------------------------------------------
        private static bool IsTargetClass(ObjectId id)
        {
            RXClass c = id.ObjectClass;
            return c.IsDerivedFrom(RXObject.GetClass(typeof(DBText)))
                || c.IsDerivedFrom(RXObject.GetClass(typeof(MText)))
                || c.IsDerivedFrom(RXObject.GetClass(typeof(Dimension)))
                || c.IsDerivedFrom(RXObject.GetClass(typeof(Leader)))
                || c.IsDerivedFrom(RXObject.GetClass(typeof(MLeader)))
                || c.IsDerivedFrom(RXObject.GetClass(typeof(FeatureControlFrame)))
                || c.IsDerivedFrom(RXObject.GetClass(typeof(BlockReference)));
        }

        private static void ApplyScales(Entity ent, List<ObjectContext> all, List<ObjectContext> keep)
        {
            // thêm scale cần có trước (đối tượng phải luôn còn ít nhất 1 scale)
            foreach (ObjectContext sc in keep)
                if (!ent.HasContext(sc)) ent.AddContext(sc);
            // rồi xóa các scale còn lại
            foreach (ObjectContext sc in all)
            {
                if (keep.Any(k => k.Name == sc.Name)) continue;
                if (ent.HasContext(sc)) ent.RemoveContext(sc);
            }
        }

        // ------------------------------------------------------------------
        private static VpInfo BuildInfo(Transaction tr, Viewport vp, string layout, out string why)
        {
            why = null;
            // bỏ viewport tổng của layout (Number = 1), viewport tắt, tỷ lệ lỗi, perspective
            if (vp.Number == 1) { why = "viewport tổng"; return null; }
            if (!vp.On) { why = "viewport đang tắt"; return null; }
            if (vp.CustomScale <= 1e-12) { why = "tỷ lệ = 0"; return null; }
            if (vp.PerspectiveOn) { why = "perspective"; return null; }
            if (vp.Width < 1e-9 || vp.Height < 1e-9) { why = "kích thước = 0"; return null; }

            double scale = vp.CustomScale;
            Matrix3d dcs2wcs =
                Matrix3d.Rotation(-vp.TwistAngle, vp.ViewDirection, vp.ViewTarget) *
                Matrix3d.Displacement(vp.ViewTarget - Point3d.Origin) *
                Matrix3d.PlaneToWorld(vp.ViewDirection);

            // vùng nhìn trên giấy
            var paper = new List<Point2d>();
            if (vp.NonRectClipOn && !vp.NonRectClipEntityId.IsNull)
            {
                var crv = tr.GetObject(vp.NonRectClipEntityId, OpenMode.ForRead) as Curve;
                if (crv != null) paper = SamplePolygon(crv);
            }
            if (paper.Count < 3)
            {
                double hw = vp.Width / 2.0, hh = vp.Height / 2.0;
                Point3d c = vp.CenterPoint;
                paper = new List<Point2d>
                {
                    new Point2d(c.X - hw, c.Y - hh), new Point2d(c.X + hw, c.Y - hh),
                    new Point2d(c.X + hw, c.Y + hh), new Point2d(c.X - hw, c.Y + hh)
                };
            }

            // giấy -> DCS:  dcs = ViewCenter + (p - CenterPoint) / scale
            Point3d cp = vp.CenterPoint;
            Point2d vc = vp.ViewCenter;
            var poly = paper.Select(p => new Point2d(
                vc.X + (p.X - cp.X) / scale,
                vc.Y + (p.Y - cp.Y) / scale)).ToList();

            return new VpInfo
            {
                Layout = layout,
                Number = vp.Number,
                ScaleKey = Math.Round(1.0 / scale, 4),
                Wcs2Dcs = dcs2wcs.Inverse(),
                Poly = poly
            };
        }

        private static List<Point2d> SamplePolygon(Curve crv)
        {
            var pts = new List<Point2d>();
            if (crv is Polyline pl)
            {
                int n = pl.NumberOfVertices;
                int segs = pl.Closed ? n : n - 1;
                for (int i = 0; i < segs; i++)
                {
                    pts.Add(pl.GetPoint2dAt(i));
                    if (Math.Abs(pl.GetBulgeAt(i)) > 1e-9)
                        for (int k = 1; k < 16; k++)
                        {
                            Point3d p = pl.GetPointAtParameter(i + k / 16.0);
                            pts.Add(new Point2d(p.X, p.Y));
                        }
                }
                if (!pl.Closed) pts.Add(pl.GetPoint2dAt(n - 1));
            }
            else
            {
                double s = crv.StartParam, e = crv.EndParam;
                for (int k = 0; k < 128; k++)
                {
                    Point3d p = crv.GetPointAtParameter(s + (e - s) * k / 128.0);
                    pts.Add(new Point2d(p.X, p.Y));
                }
            }
            return pts;
        }

        private static Point3d[] Corners(Extents3d e)
        {
            Point3d a = e.MinPoint, b = e.MaxPoint;
            return new[]
            {
                new Point3d(a.X, a.Y, a.Z), new Point3d(b.X, a.Y, a.Z),
                new Point3d(b.X, b.Y, a.Z), new Point3d(a.X, b.Y, a.Z),
                new Point3d(a.X, a.Y, b.Z), new Point3d(b.X, a.Y, b.Z),
                new Point3d(b.X, b.Y, b.Z), new Point3d(a.X, b.Y, b.Z)
            };
        }

        private static bool FullyInside(VpInfo v, Point3d[] corners)
        {
            foreach (Point3d c in corners)
            {
                Point3d d = c.TransformBy(v.Wcs2Dcs);
                if (!InPolygon(v.Poly, d.X, d.Y)) return false;
            }
            return true;
        }

        // điểm trong đa giác, tính cả điểm sát biên (dung sai 1e-4)
        private static bool InPolygon(List<Point2d> poly, double x, double y)
        {
            const double tol = 1e-4;
            bool inside = false;
            int n = poly.Count;
            for (int i = 0, j = n - 1; i < n; j = i++)
            {
                Point2d a = poly[i], b = poly[j];
                if (DistToSeg(x, y, a, b) <= tol) return true;
                if ((a.Y > y) != (b.Y > y) &&
                    x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X)
                    inside = !inside;
            }
            return inside;
        }

        private static double DistToSeg(double x, double y, Point2d a, Point2d b)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y;
            double l2 = dx * dx + dy * dy;
            double t = l2 < 1e-24 ? 0 : ((x - a.X) * dx + (y - a.Y) * dy) / l2;
            t = Math.Max(0, Math.Min(1, t));
            double px = a.X + t * dx - x, py = a.Y + t * dy - y;
            return Math.Sqrt(px * px + py * py);
        }

        // ------------------------------------------------------------------
        // key = đơn vị model / 1 đơn vị giấy
        private static ObjectContext FindScale(ObjectContextCollection occ, double key)
        {
            foreach (ObjectContext oc in occ)
            {
                var s = oc as AnnotationScale;
                if (s == null || s.PaperUnits <= 0) continue;
                double k = s.DrawingUnits / s.PaperUnits;
                if (Math.Abs(k - key) <= 1e-6 * Math.Max(1.0, key)) return s;
            }
            return null;
        }

        private static string ScaleName(double key)
        {
            var inv = CultureInfo.InvariantCulture;
            return key >= 1
                ? "1:" + key.ToString("0.####", inv)
                : (1.0 / key).ToString("0.####", inv) + ":1";
        }

        private static ObjectContext CreateScale(ObjectContextCollection occ, double key)
        {
            var s = new AnnotationScale
            {
                Name = ScaleName(key),
                PaperUnits = key >= 1 ? 1.0 : Math.Round(1.0 / key, 4),
                DrawingUnits = key >= 1 ? key : 1.0
            };
            occ.AddContext(s);
            return occ.GetContext(s.Name);
        }
    }
}
