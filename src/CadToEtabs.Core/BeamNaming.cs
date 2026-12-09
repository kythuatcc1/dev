using System;
using System.Collections.Generic;
using System.Linq;

namespace CadToEtabs.Core
{
    /// <summary>Gắn tên dầm CAD vào bảng liên kết, đẩy sang ETABS (group "CAD-&lt;tên&gt;") và xuất / nhập bảng CSV cho Excel.</summary>
    public static class BeamNaming
    {
        static IEnumerable<(Link l, int i, Part p)> BeamParts(LinkStore st, Func<Link, bool> filter) =>
            st.ByHandle.Values.Where(l => l.Kind == PartKind.Beam && (filter == null || filter(l)))
              .SelectMany(l => l.Parts.Select((p, i) => (l, i, p))).Where(x => x.p.Pts.Count >= 2);

        /// <summary>Các nhịp dầm đã liên kết, toạ độ theo đơn vị CAD (chia cho hệ số đổi đơn vị của liên kết).</summary>
        public static List<NamedBeam> FromLinks(LinkStore st, Func<Link, bool> filter = null) =>
            BeamParts(st, filter).Select(x =>
            {
                double k = x.l.Ctx.CadUnitToM > 0 ? x.l.Ctx.CadUnitToM : 0.001;
                return new NamedBeam { Key = x.l.Handle + "#" + x.i, A = new Pt2(x.p.Pts[0].X / k, x.p.Pts[0].Y / k), B = new Pt2(x.p.Pts[1].X / k, x.p.Pts[1].Y / k) };
            }).ToList();

        public static int ApplyToLinks(LinkStore st, IEnumerable<NamedBeam> beams)
        {
            int n = 0;
            foreach (var b in beams)
            {
                var k = b.Key.LastIndexOf('#'); if (k < 0) continue;
                if (!st.ByHandle.TryGetValue(b.Key.Substring(0, k), out var l)) continue;
                if (!int.TryParse(b.Key.Substring(k + 1), out var i) || i >= l.Parts.Count) continue;
                l.Parts[i].CadName = b.Name ?? ""; l.Parts[i].Stt = b.Stt; l.Parts[i].Span = b.Span; n++;
            }
            return n;
        }

        /// <summary>Đặt mỗi thanh vào đúng một group "CAD-&lt;tên&gt;" (bỏ khỏi group CAD- cũ). Trả về số thanh đã gán.</summary>
        public static int PushGroups(IEtabsGateway g, LinkStore st, Func<Link, bool> filter, List<string> msgs)
        {
            int n = 0;
            foreach (var (l, i, p) in BeamParts(st, filter))
            {
                if (string.IsNullOrEmpty(p.EtabsName) || g.GetFrame(p.EtabsName) == null) continue;
                string want = string.IsNullOrWhiteSpace(p.CadName) ? null : BeamNamer.GroupName(p.CadName);
                try
                {
                    foreach (var old in g.GetFrameGroups(p.EtabsName).Where(x => x.StartsWith(BeamNamer.GroupPrefix) && x != want).ToList())
                        g.SetFrameGroup(p.EtabsName, old, true);
                    if (want != null) { g.SetFrameGroup(p.EtabsName, want, false); n++; }
                }
                catch (Exception ex) { msgs?.Add($"Thanh {p.EtabsName}: {ex.Message}"); }
            }
            return n;
        }

        /// <summary>
        /// ETABS → CAD: đọc group "CAD-&lt;tên&gt;" của từng thanh đã liên kết, gán tên cho nhịp CAD rồi đánh lại Nhịp / STT.
        /// Thanh không nằm trong group CAD- nào thì giữ tên đang có (keepOld) hoặc xoá tên.
        /// Trả về các nhịp (toạ độ CAD) đã có tên mới, kèm số thanh lấy được tên từ ETABS.
        /// </summary>
        public static List<NamedBeam> PullGroups(IEtabsGateway g, LinkStore st, Func<Link, bool> filter, double nodeTolCad,
            out int fromEtabs, out int missing, bool keepOld = true)
        {
            var beams = FromLinks(st, filter);
            var parts = BeamParts(st, filter).ToList();
            fromEtabs = 0; missing = 0;
            for (int i = 0; i < beams.Count; i++)
            {
                var p = parts[i].p;
                string name = null;
                if (!string.IsNullOrEmpty(p.EtabsName) && g.GetFrame(p.EtabsName) != null)
                {
                    var grp = g.GetFrameGroups(p.EtabsName).FirstOrDefault(x => x.StartsWith(BeamNamer.GroupPrefix, StringComparison.OrdinalIgnoreCase));
                    if (grp != null) name = grp.Substring(BeamNamer.GroupPrefix.Length);
                }
                if (name != null) fromEtabs++; else missing++;
                beams[i].Name = name ?? (keepOld ? p.CadName ?? "" : "");
                beams[i].Direct = !string.IsNullOrEmpty(beams[i].Name);
            }
            BeamNamer.Number(beams, nodeTolCad);
            ApplyToLinks(st, beams);
            return beams;
        }

        /// <summary>Label ETABS của từng nhịp (để ghi lên bản vẽ).</summary>
        public static List<(NamedBeam beam, string label, string story)> Labels(IEtabsGateway g, LinkStore st, Func<Link, bool> filter)
        {
            var beams = FromLinks(st, filter);
            var parts = BeamParts(st, filter).ToList();
            var res = new List<(NamedBeam, string, string)>();
            for (int i = 0; i < beams.Count; i++)
            {
                var p = parts[i].p;
                if (string.IsNullOrEmpty(p.EtabsName)) continue;
                if (g.TryGetFrameLabel(p.EtabsName, out var label, out var story) && !string.IsNullOrEmpty(label)) res.Add((beams[i], label, story));
            }
            return res;
        }

        /// <summary>Bảng tên dầm: Story, Label, UniqueName, TenDamCAD, STT, Nhip, Section, L_m.</summary>
        public static List<string[]> ExportRows(IEtabsGateway g, LinkStore st, Func<Link, bool> filter = null)
        {
            var rows = new List<string[]>();
            foreach (var (l, i, p) in BeamParts(st, filter))
            {
                string label = "", story = l.Ctx.Story ?? "";
                if (g != null && !string.IsNullOrEmpty(p.EtabsName)) g.TryGetFrameLabel(p.EtabsName, out label, out story);
                double L = Math.Sqrt(Math.Pow(p.Pts[1].X - p.Pts[0].X, 2) + Math.Pow(p.Pts[1].Y - p.Pts[0].Y, 2));
                rows.Add(new[] { story ?? "", label ?? "", p.EtabsName ?? "", p.CadName ?? "", p.Stt > 0 ? p.Stt.ToString() : "", p.Span > 0 ? p.Span.ToString() : "", p.Section ?? "", BeamNamer.F(L) });
            }
            // theo tầng, rồi STT (dầm liên tục liền nhau); dầm chưa có tên xuống cuối
            return rows.OrderBy(r => r[0]).ThenBy(r => int.TryParse(r[4], out var s) && s > 0 ? s : int.MaxValue).ThenBy(r => r[2]).ToList();
        }

        /// <summary>Nhập lại bảng đã sửa trong Excel: khớp theo UniqueName, nếu trống thì theo Story|Label.</summary>
        public static int ImportRows(IEtabsGateway g, LinkStore st, IEnumerable<IList<string>> rows, List<string> msgs)
        {
            var byUnique = new Dictionary<string, (string name, int stt, int span)>(StringComparer.OrdinalIgnoreCase);
            var byLabel = new Dictionary<string, (string name, int stt, int span)>(StringComparer.OrdinalIgnoreCase);
            foreach (var r in rows)
            {
                if (r.Count < 4) continue;
                string story = r[0].Trim(), label = r[1].Trim(), uniq = r[2].Trim(), name = BeamNamer.Clean(r[3]);
                int.TryParse(r.Count > 4 ? r[4].Trim() : "", out var stt);
                int.TryParse(r.Count > 7 ? r[5].Trim() : "", out var span);      // bảng cũ (7 cột) không có cột Nhip
                if (uniq.Equals("UniqueName", StringComparison.OrdinalIgnoreCase)) continue;   // dòng tiêu đề
                if (uniq.Length > 0) byUnique[uniq] = (name, stt, span);
                else if (label.Length > 0) byLabel[story + "|" + label] = (name, stt, span);
            }
            int n = 0;
            foreach (var (l, i, p) in BeamParts(st, null))
            {
                (string name, int stt, int span) v;
                bool hit = byUnique.TryGetValue(p.EtabsName ?? "", out v);
                if (!hit && byLabel.Count > 0 && g != null && g.TryGetFrameLabel(p.EtabsName, out var lab, out var sto))
                    hit = byLabel.TryGetValue(sto + "|" + lab, out v);
                if (!hit) continue;
                p.CadName = v.name; p.Stt = v.stt; p.Span = v.span; n++;
            }
            int total = byUnique.Count + byLabel.Count;
            if (n < total) msgs?.Add($"{total - n} dòng trong bảng không khớp dầm nào đã liên kết trong bản vẽ.");
            return n;
        }
    }
}
