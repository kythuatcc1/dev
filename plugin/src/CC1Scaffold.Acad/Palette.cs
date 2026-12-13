using System;
using System.Collections.Generic;
using System.Linq;
using CC1Scaffold.Core;
using Label = System.Windows.Forms.Label;
using System.Drawing;
using System.Globalization;
using System.Windows.Forms;
using Autodesk.AutoCAD.Windows;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

namespace CC1Scaffold.Acad
{
    public static class Palette
    {
        static PaletteSet? _ps;
        public static void Show()
        {
            if (_ps == null)
            {
                _ps = new PaletteSet("CC1 Scaffold", new Guid("6c1f6d1e-3b0a-4f6e-9a55-0c1c5a7d2b11"))
                { Style = PaletteSetStyles.ShowCloseButton | PaletteSetStyles.ShowAutoHideButton | PaletteSetStyles.Snappable, MinimumSize = new Size(330, 400) };
                _ps.Add("Mặt bằng", new PlanPanel());
                _ps.Add("Mặt cắt", new SectionPanel());
                _ps.Add("Thống kê", new BomPanel());
                _ps.Size = new Size(360, 700);
                _ps.Dock = DockSides.Right;
            }
            _ps.Visible = true;
        }

        internal static void Run(string cmd)
        {
            var d = AcApp.DocumentManager.MdiActiveDocument; if (d == null) return;
            d.SendStringToExecute(cmd + " ", true, false, false);
        }

        internal static Button Btn(string text, string cmd, int y)
        {
            var b = new Button { Text = text, Left = 10, Top = y, Width = 250, Height = 32 };
            b.Click += (_, _) => Run(cmd); return b;
        }
    }

    class PlanPanel : UserControl
    {
        public PlanPanel()
        {
            Controls.Add(new Label { Text = "Mặt bằng Ringlock / giáo nêm", Left = 10, Top = 10, Width = 280, Font = new Font(Font, FontStyle.Bold) });
            Controls.Add(Palette.Btn("Nạp thư viện CC1 (CC1LIB)", "CC1LIB", 40));
            Controls.Add(Palette.Btn("Rải mặt bằng trong vùng kín (CC1MB)", "CC1MB", 80));
            Controls.Add(new Label { Text = "Chọn hệ Ringlock/Nêm, polyline kín, polyline cột\n(nếu có), góc lưới, bước (RL 1200/900/600,\nnêm 1200/800), cách mép 300, điểm bắt đầu.", Left = 10, Top = 120, Width = 280, Height = 54 });
            Controls.Add(Palette.Btn("Kiểm tra chịu lực cây chống (CC1KT)", "CC1KT", 180));
            Controls.Add(new Label { Text = "Quét chọn mặt bằng giáo đã rải, nhập cao độ\nđáy ván, dày sàn, chọn dầm (nếu có).\nThông số vật liệu, tải: library\\cc1_config.json", Left = 10, Top = 220, Width = 280, Height = 54 });
            Controls.Add(Palette.Btn("Thống kê vật tư thật (CC1KL)", "CC1KL", 280));
        }
    }

    /// <summary>Hinh minh hoa mat cat, ve bang GDI+ tu cung bo giai (SectionPlanner) voi lenh CC1MX.</summary>
    public class SectionPreview : Panel
    {
        SectionResult? _res; string? _msg;
        public SectionPreview() { DoubleBuffered = true; BackColor = Color.FromArgb(34, 40, 49); ResizeRedraw = true; }
        public void Set(SectionResult? r, string? msg) { _res = r; _msg = msg; Invalidate(); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            if (_res == null || _res.Placements.Count == 0)
            {
                using var f = new Font("Segoe UI", 9f);
                g.DrawString(_msg ?? "Chưa có dữ liệu", f, Brushes.Orange, new RectangleF(8, 8, Width - 16, Height - 16)); return;
            }
            double minX = double.MaxValue, maxX = double.MinValue, maxY = 0;
            foreach (var p in _res.Placements) { minX = Math.Min(minX, p.X); maxX = Math.Max(maxX, p.X); }
            foreach (var q in _res.Rects) { minX = Math.Min(minX, q.X0); maxX = Math.Max(maxX, q.X1); maxY = Math.Max(maxY, q.Y1); }
            double wd = Math.Max(1, maxX - minX), ht = Math.Max(1, maxY);
            float m = 14f; double sc = Math.Min((Width - 2 * m) / wd, (Height - 2 * m) / ht);
            float X(double x) => (float)(m + (x - minX) * sc);
            float Y(double y) => (float)(Height - m - y * sc);
            RectangleF R(double x0, double y0, double x1, double y1) => new RectangleF(X(x0), Y(y1), Math.Max(1f, (float)((x1 - x0) * sc)), Math.Max(1f, (float)((y1 - y0) * sc)));
            using var slab = new SolidBrush(Color.FromArgb(120, 150, 150, 150)); using var ply = new SolidBrush(Color.FromArgb(200, 214, 170, 100)); using var tim = new SolidBrush(Color.FromArgb(200, 190, 140, 80));
            using var post = new SolidBrush(Color.FromArgb(230, 70, 130, 230)); using var jack = new SolidBrush(Color.FromArgb(230, 200, 70, 50));
            using var led = new Pen(Color.FromArgb(230, 90, 220, 120), 2f); using var brace = new Pen(Color.FromArgb(240, 242, 182, 50), 2f); using var timMain = new SolidBrush(Color.FromArgb(220, 160, 110, 60)); using var ledB = new SolidBrush(Color.FromArgb(230, 66, 194, 107)); using var gnd = new Pen(Color.Gray, 1.5f); using var edge = new Pen(Color.FromArgb(60, 255, 255, 255));
            Brush KindBrush(string k) => k switch { "be tong san" => slab, "van" => ply, "xa go chinh" => timMain, "cot nem" => post, "cup nem" => jack, "giang nem" => ledB, _ => tim };
            foreach (var q in _res.Rects)
            {
                var rc = R(q.X0, q.Y0, q.X1, q.Y1);
                g.FillRectangle(KindBrush(q.Kind), rc); g.DrawRectangle(edge, rc.X, rc.Y, rc.Width, rc.Height);
            }
            foreach (var l in _res.Lines) g.DrawLine(l.Kind == "cheo" ? brace : gnd, X(l.X0), Y(l.Y0), X(l.X1), Y(l.Y1));
            foreach (var p in _res.Placements)
            {
                if (p.Block.StartsWith("RL_E_POST_") && int.TryParse(p.Block[10..], out var h)) g.FillRectangle(post, R(p.X - 24, p.Y, p.X + 24, p.Y + h + 75));
                else if (p.Block == "RL_E_BASEJACK_A" || p.Block == "NEM_E_BASEJACK") g.FillRectangle(jack, R(p.X - 18, p.Y, p.X + 18, p.Y + (p.Block[0] == 'N' ? 500 : 300)));
                else if (p.Block == "RL_E_HEADJACK_A" || p.Block == "NEM_E_UHEAD_500") g.FillRectangle(jack, R(p.X - 18, p.Y, p.X + 18, p.Y + (p.Block[0] == 'N' ? 551 : 564)));
                else if (p.Block.StartsWith("RL_E_LEDGER_") && int.TryParse(p.Block[12..], out var L)) g.DrawLine(led, X(p.X + 60 - L), Y(p.Y), X(p.X + 60), Y(p.Y));
                else if (p.Block.StartsWith("RL_E_BRACE_"))
                {
                    int bl = p.Block.EndsWith("SET") ? 1200 : int.Parse(p.Block[11..]);
                    double anchor = p.X - (bl == 1200 ? SectionPlanner.SetBraceOffset : 0) * p.ScaleX;
                    g.DrawLine(brace, X(anchor), Y(p.Y), X(anchor - bl * p.ScaleX), Y(p.Y + 1500));
                }
            }
            using var tf = new Font("Segoe UI", 8f);
            var c = _res.Config;
            g.DrawString($"Cột {string.Join("+", c.Posts)} | jack chân {c.BaseExt:0} | jack đầu cắm {c.HeadInsert:0}", tf, Brushes.White, 6, 4);
            g.DrawString($"Giằng tại nút: {string.Join(", ", c.LedgerNodes)}", tf, Brushes.LightGray, 6, 20);
        }
    }

    class SectionPanel : UserControl
    {
        readonly SectionPreview prev = new() { Dock = DockStyle.Fill, Height = 240, Margin = new Padding(0, 0, 0, 6) };
        readonly ComboBox step = new() { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly NumericUpDown count = new() { Minimum = 1, Maximum = 60, Value = 4 };
        readonly TextBox custom = new();
        readonly ComboBox ledgerStep = new() { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly TextBox soffit = new(), slab = new(), ply = new(), pw = new(), ph = new(), sw = new(), sh = new(), ss = new();
        readonly CheckBox perp = new() { Text = "Xà gồ chính ⟂ mặt cắt (chính hiện ô vuông)", AutoSize = true, Checked = false };
        readonly ComboBox system = new() { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly ComboBox brace = new() { DropDownStyle = ComboBoxStyle.DropDownList };
        readonly Label lblSpans = new() { AutoSize = true, ForeColor = Color.DimGray };
        TableLayoutPanel grid = null!; bool loading = true;

        void Row(string label, Control c)
        {
            int r = grid.RowCount++; grid.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            grid.Controls.Add(new Label { Text = label, AutoSize = true, Anchor = AnchorStyles.Left, Margin = new Padding(0, 6, 4, 6) }, 0, r);
            c.Dock = DockStyle.Fill; c.Margin = new Padding(0, 3, 0, 3); grid.Controls.Add(c, 1, r);
        }
        void Header(string t)
        {
            int r = grid.RowCount++; grid.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            var l = new Label { Text = t, AutoSize = true, Font = new Font(Font, FontStyle.Bold), Margin = new Padding(0, 10, 0, 2) };
            grid.Controls.Add(l, 0, r); grid.SetColumnSpan(l, 2);
        }
        void Full(Control c)
        {
            int r = grid.RowCount++; grid.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            c.Dock = DockStyle.Fill; c.Margin = new Padding(0, 4, 0, 4); grid.Controls.Add(c, 0, r); grid.SetColumnSpan(c, 2);
        }

        public SectionPanel()
        {
            AutoScroll = true; Padding = new Padding(8);
            var ci = CultureInfo.InvariantCulture;
            var root = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 1 };
            root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            root.Controls.Add(prev, 0, 0);
            grid = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 2 };
            grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 62)); grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 38));
            root.Controls.Add(grid, 0, 1);
            Controls.Add(root);

            foreach (var v in new[] { 600, 900, 1200 }) step.Items.Add(v.ToString());
            foreach (var v in new[] { 500, 1000, 1500, 2000 }) ledgerStep.Items.Add(v.ToString());

            system.Items.AddRange(new object[] { "Ringlock", "Giáo nêm" }); brace.Items.AddRange(new object[] { "Không", "Mọi nhịp", "Cách 1 nhịp", "Cách 2 nhịp" });
            Header("Hệ giàn giáo");
            Row("Hệ", system);
            Row("Giằng chéo", brace);
            Header("Bước chống");
            Row("Bước chống (mm)", step);
            Row("Số nhịp", count);
            Row("Hoặc nhập dãy tùy ý", custom);
            Full(lblSpans);
            Header("Chiều cao");
            Row("Cao độ đáy ván (mm)", soffit);
            Row("Dày sàn bê tông (mm)", slab);
            Row("Giằng: cách tầng tối đa", ledgerStep);
            Header("Cốp pha");
            Row("Dày ván (mm)", ply);
            Row("Xà gồ chính: rộng", pw); Row("Xà gồ chính: cao", ph);
            Row("Xà gồ phụ: rộng", sw); Row("Xà gồ phụ: cao", sh); Row("Xà gồ phụ: bước", ss);
            Full(perp);
            var b1 = Palette.Btn("Vẽ mặt cắt tự do (CC1MX)", "CC1MX", 0); b1.Click += (_, _) => Apply(); b1.Dock = DockStyle.Fill; b1.Height = 34; Full(b1);
            var b2 = Palette.Btn("Vẽ mặt cắt theo đường cắt trên mặt bằng (CC1MC)", "CC1MC", 0); b2.Click += (_, _) => Apply(); b2.Dock = DockStyle.Fill; b2.Height = 34; Full(b2);
            var b3 = Palette.Btn("Chọn vùng mặt cắt để xuất (CC1VC)", "CC1VC", 0); b3.Dock = DockStyle.Fill; b3.Height = 34; Full(b3);

            // gia tri ban dau
            var sp = SpanParser.Parse(Settings.Spans, out _);
            bool uniform = sp.Count > 0 && sp.All(x => x == sp[0]) && (sp[0] == 600 || sp[0] == 900 || sp[0] == 1200);
            step.SelectedItem = (uniform ? sp[0] : 1200).ToString("0"); count.Value = uniform ? Math.Min(60, sp.Count) : 4;
            custom.Text = uniform ? "" : Settings.Spans;
            ledgerStep.SelectedItem = Settings.MaxLedgerStep.ToString();
            if (ledgerStep.SelectedIndex < 0) ledgerStep.SelectedItem = "1500";
            soffit.Text = Settings.SoffitHeight.ToString(ci); slab.Text = Settings.SlabThickness.ToString(ci); ply.Text = Settings.PlyThickness.ToString(ci);
            pw.Text = Settings.PrimaryW.ToString(ci); ph.Text = Settings.PrimaryH.ToString(ci); sw.Text = Settings.SecondaryW.ToString(ci);
            sh.Text = Settings.SecondaryH.ToString(ci); ss.Text = Settings.SecondarySpacing.ToString(ci); perp.Checked = Settings.PrimaryPerpendicular;
            system.SelectedIndex = Settings.Wedge ? 1 : 0; brace.SelectedIndex = Math.Min(3, Settings.BraceEvery);
            loading = false;

            foreach (var t in new[] { custom, soffit, slab, ply, pw, ph, sw, sh, ss }) t.TextChanged += (_, _) => Apply();
            step.SelectedIndexChanged += (_, _) => Apply(); system.SelectedIndexChanged += (_, _) => Apply(); brace.SelectedIndexChanged += (_, _) => Apply(); ledgerStep.SelectedIndexChanged += (_, _) => Apply();
            count.ValueChanged += (_, _) => Apply(); perp.CheckedChanged += (_, _) => Apply();
            Apply();
        }

        void Apply()
        {
            if (loading) return;
            double D(TextBox t, double def) => double.TryParse(t.Text.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v) && v > 0 ? v : def;
            Settings.Spans = string.IsNullOrWhiteSpace(custom.Text) ? $"{step.SelectedItem}*{(int)count.Value}" : custom.Text.Trim();
            Settings.SoffitHeight = D(soffit, Settings.SoffitHeight); Settings.SlabThickness = D(slab, Settings.SlabThickness);
            Settings.PlyThickness = D(ply, Settings.PlyThickness);
            Settings.PrimaryW = D(pw, Settings.PrimaryW); Settings.PrimaryH = D(ph, Settings.PrimaryH);
            Settings.SecondaryW = D(sw, Settings.SecondaryW); Settings.SecondaryH = D(sh, Settings.SecondaryH);
            Settings.SecondarySpacing = D(ss, Settings.SecondarySpacing);
            if (int.TryParse(ledgerStep.SelectedItem?.ToString(), out var ls)) Settings.MaxLedgerStep = ls;
            Settings.PrimaryPerpendicular = perp.Checked; Settings.Wedge = system.SelectedIndex == 1; Settings.BraceEvery = Math.Max(0, brace.SelectedIndex);
            Refresh2();
        }

        void Refresh2()
        {
            try
            {
                var spans = SpanParser.Parse(Settings.Spans, out var err);
                if (err != null) { lblSpans.Text = "Dãy bước không hợp lệ: " + err; prev.Set(null, "Dãy bước không hợp lệ (ví dụ 1200*4,900,600)"); return; }
                var pos = new List<double> { 0 }; foreach (var s in spans) pos.Add(pos[^1] + s);
                lblSpans.Text = $"Dãy: {Settings.Spans}  →  tổng {pos[^1]:0} mm, {pos.Count} cây chống";
                var res = SectionPlanner.Plan(pos, spans.Select(g => Settings.Wedge ? (g == 600 || g == 800 || g == 1200) : (g == 600 || g == 900 || g == 1200)).ToList(), Settings.ToSectionOptions());
                prev.Set(res, res.Warnings.Count > 0 ? string.Join("\n", res.Warnings) : null);
            }
            catch (System.Exception ex) { prev.Set(null, ex.Message); }
        }
    }

    class BomPanel : UserControl
    {
        public BomPanel()
        {
            Controls.Add(new Label { Text = "Thong ke vat tu", Left = 10, Top = 10, Width = 250, Font = new Font(Font, FontStyle.Bold) });
            Controls.Add(Palette.Btn("Khối lượng theo mặt bằng (CC1KL)", "CC1KL", 40));
            Controls.Add(new Label { Text = "Quét mặt bằng giáo -> kích, cột, giằng ngang\n(x số tầng giằng), giằng chéo, xà gồ, ván.\nBảng trên CAD + CC1_KhoiLuong.csv.", Left = 10, Top = 80, Width = 280, Height = 54 });
            Controls.Add(Palette.Btn("Đếm block CC1 trong bản vẽ (CC1TK)", "CC1TK", 140));
        }
    }
}
