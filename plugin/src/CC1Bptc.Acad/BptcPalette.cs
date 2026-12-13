using System;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;
using Autodesk.AutoCAD.Runtime;
using Autodesk.AutoCAD.Windows;
using CC1Scaffold.Core;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;
using Label = System.Windows.Forms.Label;

namespace CC1Bptc.Acad
{
    /// <summary>
    /// Bang lenh dock ben phai, moi phan he mot the (Ket cau / Ringlock / Giao nem / Xa go - van / Mat cat - KL).
    /// Moi the: nhap thong so roi bam nut lenh, giong trinh tu trong phan mem mau (chuan hoa mat bang -> rai -> sua -> xuat).
    /// </summary>
    public static class BptcPalette
    {
        static PaletteSet? _ps;
        public static void Show()
        {
            if (_ps == null)
            {
                _ps = new PaletteSet("CC1 BPTC - Bien phap thi cong", new Guid("b3c9a7e2-5d41-4c1e-8f0a-2a6e9d4c7b10"))
                { Style = PaletteSetStyles.ShowCloseButton | PaletteSetStyles.ShowAutoHideButton | PaletteSetStyles.Snappable | PaletteSetStyles.ShowPropertiesMenu, MinimumSize = new Size(300, 450) };
                _ps.Add("Kết cấu", StructPage());
                _ps.Add("Ringlock", SystemPage(ScaffoldSystem.Ringlock));
                _ps.Add("Giáo nêm", SystemPage(ScaffoldSystem.Wedge));
                _ps.Add("Xà gồ - ván", FormPage());
                _ps.Add("Mặt cắt - KL", OutputPage());
                _ps.Size = new Size(340, 760);
                _ps.Dock = DockSides.Right;
            }
            _ps.Visible = true;
        }

        static void Run(string cmd)
        {
            BptcSettings.Save();
            var d = AcApp.DocumentManager.MdiActiveDocument; if (d == null) return;
            d.SendStringToExecute("\x03\x03" + cmd + " ", true, false, false);
        }

        /// <summary>Trang cuon, dat control tu tren xuong.</summary>
        sealed class Page : Panel
        {
            int _y = 8;
            public Page() { AutoScroll = true; BackColor = SystemColors.Control; }
            public void Title(string t) { Controls.Add(new Label { Text = t, Left = 8, Top = _y, Width = 300, Height = 22, Font = new Font(Font.FontFamily, 9.5f, FontStyle.Bold) }); _y += 26; }
            public void Note(string t, int h = 34) { Controls.Add(new Label { Text = t, Left = 8, Top = _y, Width = 300, Height = h, ForeColor = Color.DimGray }); _y += h + 2; }
            public void Btn(string t, string cmd) { var b = new Button { Text = t, Left = 8, Top = _y, Width = 290, Height = 30, TextAlign = ContentAlignment.MiddleLeft }; b.Click += (_, _) => Run(cmd); Controls.Add(b); _y += 34; }
            public void Num(string label, Func<double> get, Action<double> set)
            {
                Controls.Add(new Label { Text = label, Left = 8, Top = _y + 4, Width = 190 });
                var tb = new TextBox { Left = 200, Top = _y, Width = 96, Text = get().ToString("0.###", CultureInfo.InvariantCulture) };
                tb.Leave += (_, _) => { if (double.TryParse(tb.Text.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v) && v >= 0) { set(v); BptcSettings.Save(); } else tb.Text = get().ToString("0.###", CultureInfo.InvariantCulture); };
                Controls.Add(tb); _y += 28;
            }
            public void Pick(string label, int[] values, Func<int> get, Action<int> set)
            {
                Controls.Add(new Label { Text = label, Left = 8, Top = _y + 4, Width = 190 });
                var cb = new ComboBox { Left = 200, Top = _y, Width = 96, DropDownStyle = ComboBoxStyle.DropDownList };
                foreach (var v in values) cb.Items.Add(v);
                cb.SelectedItem = values.Contains(get()) ? get() : values[0];
                cb.SelectedIndexChanged += (_, _) => { set((int)cb.SelectedItem!); BptcSettings.Save(); };
                Controls.Add(cb); _y += 28;
            }
            public void Check(string label, Func<bool> get, Action<bool> set)
            {
                var c = new CheckBox { Text = label, Left = 8, Top = _y, Width = 290, Checked = get() };
                c.CheckedChanged += (_, _) => { set(c.Checked); BptcSettings.Save(); };
                Controls.Add(c); _y += 26;
            }
            public void Gap(int h = 8) => _y += h;
        }

        static BptcSettings S => BptcSettings.Current;

        static Control StructPage()
        {
            var p = new Page();
            p.Title("1. Mặt bằng kết cấu");
            p.Note("Ô sàn = polyline kín trên layer \"!CC1 KC SAN D<dày>\". Dầm = hình chữ nhật có b×h. Zone = vùng cùng chiều cao tầng.", 48);
            p.Num("Chiều dày sàn mặc định (mm)", () => S.SlabThickness, v => S.SlabThickness = v);
            p.Num("Chiều cao tầng mặc định (mm)", () => S.FloorHeight, v => S.FloorHeight = v);
            p.Btn("Ô sàn: click trong ô (CC1SAN)", "CC1SAN  Diemtrong");
            p.Btn("Ô sàn: quét cả mặt bằng", "CC1SAN  Quet");
            p.Btn("Ô sàn: vẽ đa giác", "CC1SAN  Dagiac");
            p.Btn("Ô sàn: 2 góc", "CC1SAN  2goc");
            p.Btn("Ô sàn: chọn polyline có sẵn", "CC1SAN  Chon");
            p.Gap();
            p.Btn("Dầm: vẽ theo tim 2 điểm (CC1DAM)", "CC1DAM");
            p.Btn("Zone chiều cao tầng (CC1ZONE)", "CC1ZONE");
            p.Btn("Xem thông số cấu kiện (CC1XEM)", "CC1XEM");
            return p;
        }

        static Control SystemPage(ScaffoldSystem sys)
        {
            var p = new Page(); var sp = S.Of(sys); bool nem = sys == ScaffoldSystem.Wedge;
            int[] pitches = RinglockPlanner.Ledgers(sys);
            string pre = nem ? "CC1NEM" : "CC1RL";
            p.Title(nem ? "2. Giáo nêm - Sàn" : "2. Ringlock - Sàn");
            p.Pick("Bước cây chống X (mm)", pitches, () => sp.PitchX, v => sp.PitchX = v);
            p.Pick("Bước cây chống Y (mm)", pitches, () => sp.PitchY, v => sp.PitchY = v);
            p.Num("Cách mép ô sàn (mm)", () => sp.EdgeOffset, v => sp.EdgeOffset = v);
            p.Check("Hướng lưới theo cạnh dài nhất của ô", () => sp.AutoAngle, v => sp.AutoAngle = v);
            p.Num("Khối giằng chéo: số nhịp X", () => sp.BlockX, v => sp.BlockX = Math.Max(1, (int)v));
            p.Num("Khối giằng chéo: số nhịp Y", () => sp.BlockY, v => sp.BlockY = Math.Max(1, (int)v));
            p.Num("Lối đi giữa 2 khối (nhịp)", () => sp.WalkBays, v => sp.WalkBays = (int)v);
            p.Check("Xà gồ chính chạy theo phương X", () => sp.PrimaryAlongX, v => sp.PrimaryAlongX = v);
            p.Check("Vẽ xà gồ phụ trên mặt bằng", () => sp.DrawSecondary, v => sp.DrawSecondary = v);
            p.Btn("Rải giáo sàn - chọn ô sàn (" + pre + "SAN)", pre + "SAN");
            p.Gap();
            p.Title(nem ? "Giáo nêm - Dầm" : "Ringlock - Dầm");
            p.Pick("Khoảng 2 hàng cây chống (mm)", pitches, () => sp.BeamAcross, v => sp.BeamAcross = v);
            p.Pick("Bước dọc dầm (mm)", pitches, () => sp.BeamAlong, v => sp.BeamAlong = v);
            p.Num("Cách đầu dầm (mm)", () => sp.BeamEnd, v => sp.BeamEnd = v);
            p.Btn("Rải giáo dầm - chọn dầm (" + pre + "DAM)", pre + "DAM");
            p.Gap();
            p.Title("Sửa");
            p.Btn("Sửa ô: thêm/bớt cây chống (CC1SUAO)", "CC1SUAO");
            p.Btn("Xóa giáo đã rải (CC1XOAGIAO)", "CC1XOAGIAO");
            p.Note("Rải lại ô đã rải sẽ thay giáo cũ. Đổi thông số rồi rải lại để cập nhật.", 34);
            return p;
        }

        static Control FormPage()
        {
            var p = new Page();
            p.Title("Xà gồ, ván, giằng đứng");
            p.Num("Xà gồ chính rộng (mm)", () => S.PrimaryW, v => S.PrimaryW = v);
            p.Num("Xà gồ chính cao (mm)", () => S.PrimaryH, v => S.PrimaryH = v);
            p.Num("Xà gồ phụ rộng (mm)", () => S.SecondaryW, v => S.SecondaryW = v);
            p.Num("Xà gồ phụ cao (mm)", () => S.SecondaryH, v => S.SecondaryH = v);
            p.Num("Bước xà gồ phụ (mm)", () => S.SecondarySpacing, v => S.SecondarySpacing = v);
            p.Num("Ván dày (mm)", () => S.PlyThickness, v => S.PlyThickness = v);
            p.Num("Ván/xà gồ nhô ra (mm)", () => S.Overhang, v => S.Overhang = v);
            p.Pick("Bước giằng ngang đứng (mm)", new[] { 1500, 1000, 500 }, () => S.MaxLedgerStep, v => S.MaxLedgerStep = v);
            p.Note("Cây đứng, kích chân, kích U tự tổ hợp theo cao độ đáy ván = chiều cao tầng - dày sàn (hoặc - cao dầm). Vật liệu ống, tải trọng: library\\cc1_config.json.", 62);
            return p;
        }

        static Control OutputPage()
        {
            var p = new Page();
            p.Title("3. Mặt cắt, thống kê, kiểm tra");
            p.Btn("Mặt cắt qua 2 điểm (CC1MATCAT)", "CC1MATCAT");
            p.Btn("Thống kê vật tư - bảng CAD + Excel (CC1THONGKE)", "CC1THONGKE");
            p.Btn("Kiểm tra cây chống (CC1KIEMTRA)", "CC1KIEMTRA");
            p.Gap();
            p.Title("Lệnh tắt");
            p.Btn("Dim cây chống - mép bê tông (CC1DIMCOT)", "CC1DIMCOT");
            p.Btn("Dim bước cây chống (CC1DIMBUOC)", "CC1DIMBUOC");
            p.Btn("Ghi chú thông số (CC1GHICHU)", "CC1GHICHU");
            p.Btn("Xem thông số cấu kiện (CC1XEM)", "CC1XEM");
            p.Btn("Nạp thư viện block CC1 (CC1LIB)", "CC1LIB");
            p.Note("Excel/CSV/thuyết minh lưu cạnh file bản vẽ (chưa lưu bản vẽ thì vào Documents).", 34);
            return p;
        }
    }
}
