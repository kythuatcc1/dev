using System;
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
                { Style = PaletteSetStyles.ShowCloseButton | PaletteSetStyles.ShowAutoHideButton | PaletteSetStyles.Snappable, MinimumSize = new Size(260, 300) };
                _ps.Add("Mat bang", new PlanPanel());
                _ps.Add("Mat cat", new SectionPanel());
                _ps.Add("Thong ke", new BomPanel());
                _ps.Size = new Size(300, 520);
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
            Controls.Add(new Label { Text = "Rai mat bang Ringlock", Left = 10, Top = 10, Width = 250, Font = new Font(Font, FontStyle.Bold) });
            Controls.Add(Palette.Btn("Nap thu vien CC1 (CC1LIB)", "CC1LIB", 40));
            Controls.Add(Palette.Btn("Rai mat bang trong vung kin (CC1MB)", "CC1MB", 80));
            Controls.Add(new Label { Text = "Chon polyline kin, polyline cot (neu co), goc luoi,\nbuoc cho phep (1200,900,600), cach mep 300,\nchon diem bat dau: Tudong/Giua/Diem.", Left = 10, Top = 125, Width = 250, Height = 70 });
        }
    }

    class SectionPanel : UserControl
    {
        readonly TextBox spans = new(), soffit = new(), slab = new(), ply = new(), pw = new(), ph = new(), sw = new(), sh = new(), ss = new(), step = new();
        readonly CheckBox perp = new() { Text = "Xa go chinh vuong goc mat cat (hien o vuong)", Left = 10, Width = 260, Checked = true };
        int y = 10;
        void Row(string label, TextBox tb, string val)
        {
            Controls.Add(new Label { Text = label, Left = 10, Top = y + 3, Width = 170 });
            tb.Left = 185; tb.Top = y; tb.Width = 80; tb.Text = val; Controls.Add(tb); y += 28;
        }
        public SectionPanel()
        {
            Controls.Add(new Label { Text = "Khoang cach cay chong (mm), vd 1200*4,900,600", Left = 10, Top = y, Width = 260 }); y += 20;
            spans.Left = 10; spans.Top = y; spans.Width = 255; spans.Text = Settings.Spans; Controls.Add(spans); y += 32;
            var ci = CultureInfo.InvariantCulture;
            Row("Cao do day van (mm)", soffit, Settings.SoffitHeight.ToString(ci));
            Row("Day san be tong (mm)", slab, Settings.SlabThickness.ToString(ci));
            Row("Day van (mm)", ply, Settings.PlyThickness.ToString(ci));
            Row("Xa go chinh: rong", pw, Settings.PrimaryW.ToString(ci));
            Row("Xa go chinh: cao", ph, Settings.PrimaryH.ToString(ci));
            Row("Xa go phu: rong", sw, Settings.SecondaryW.ToString(ci));
            Row("Xa go phu: cao", sh, Settings.SecondaryH.ToString(ci));
            Row("Xa go phu: buoc", ss, Settings.SecondarySpacing.ToString(ci));
            Row("Giang: cach tang max (mm)", step, Settings.MaxLedgerStep.ToString(ci));
            perp.Top = y; perp.Checked = Settings.PrimaryPerpendicular; Controls.Add(perp); y += 32;
            var b1 = Palette.Btn("Ve mat cat tu do (CC1MX)", "CC1MX", y); b1.Click += (_, _) => Apply(); Controls.Add(b1); y += 38;
            var b2 = Palette.Btn("Ve mat cat theo duong cat tren mat bang (CC1MC)", "CC1MC", y); b2.Click += (_, _) => Apply(); Controls.Add(b2);
        }
        void Apply()
        {
            double D(TextBox t, double def) => double.TryParse(t.Text.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v) && v > 0 ? v : def;
            Settings.Spans = spans.Text;
            Settings.SoffitHeight = D(soffit, Settings.SoffitHeight); Settings.SlabThickness = D(slab, Settings.SlabThickness);
            Settings.PlyThickness = D(ply, Settings.PlyThickness);
            Settings.PrimaryW = D(pw, Settings.PrimaryW); Settings.PrimaryH = D(ph, Settings.PrimaryH);
            Settings.SecondaryW = D(sw, Settings.SecondaryW); Settings.SecondaryH = D(sh, Settings.SecondaryH);
            Settings.SecondarySpacing = D(ss, Settings.SecondarySpacing);
            Settings.MaxLedgerStep = (int)Math.Max(500, Math.Round(D(step, Settings.MaxLedgerStep) / 500) * 500);
            Settings.PrimaryPerpendicular = perp.Checked;
        }
    }

    class BomPanel : UserControl
    {
        public BomPanel()
        {
            Controls.Add(new Label { Text = "Thong ke vat tu", Left = 10, Top = 10, Width = 250, Font = new Font(Font, FontStyle.Bold) });
            Controls.Add(Palette.Btn("Lap bang thong ke + CSV (CC1TK)", "CC1TK", 40));
            Controls.Add(new Label { Text = "Dem cac block RL_/NEM_/SHORE_/FORM_ trong\nmodel space, ve bang tren ban ve va xuat\nCC1_ThongKe.csv (mo bang Excel).", Left = 10, Top = 85, Width = 250, Height = 60 });
        }
    }
}
