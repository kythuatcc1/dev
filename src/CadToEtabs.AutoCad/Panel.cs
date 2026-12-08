using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Bảng điều khiển trong AutoCAD (PaletteSet). Mỗi nút "Assign" gọi một lệnh CAD để chọn đối tượng.</summary>
    public class Panel : UserControl
    {
        readonly ComboBox _story = Combo(true), _matCol = Combo(), _matWall = Combo(), _matBeam = Combo(),
            _spring = Combo(), _mode = Combo();
        readonly TextBox _elev = Txt("(đọc từ ETABS)"), _height = Txt("3.3"), _unit = Txt("0.001"),
            _colB = Txt("400"), _colH = Txt("800"), _wall = Txt("200"), _beamB = Txt("300"), _beamH = Txt("600"),
            _slab = Txt("150"), _pat = Txt("BW"), _val = Txt("3"), _loadH = Txt("1"), _fac = Txt("1");
        readonly CheckBox _fromCad = new CheckBox { Text = "Cột: lấy kích thước từ hình CAD", Checked = true, AutoSize = true };
        readonly CheckBox _auto = new CheckBox { Text = "Tự đẩy CAD → ETABS khi sửa bản vẽ", AutoSize = true };
        readonly CheckBox _delEtabs = new CheckBox { Text = "Xoá ở CAD thì xoá luôn bên ETABS", AutoSize = true };
        public event Action<bool> AutoSyncChanged;
        public bool AutoSync => _auto.Checked;
        public bool DeleteInEtabs => _delEtabs.Checked;
        readonly Label _status = new Label { AutoSize = false, Height = 90, Dock = DockStyle.Top, ForeColor = Color.DarkBlue };

        static ComboBox Combo(bool editable = false) =>
            new ComboBox { Dock = DockStyle.Fill, DropDownStyle = editable ? ComboBoxStyle.DropDown : ComboBoxStyle.DropDownList };
        static TextBox Txt(string t) => new TextBox { Text = t, Dock = DockStyle.Fill };

        public Panel()
        {
            AutoScroll = true; Dock = DockStyle.Fill;
            var t = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 4 };
            t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 28)); t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20));
            t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20)); t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 32));
            void Head(string s)
            {
                int r = t.RowCount++;
                var l = new Label { Text = s, Font = new Font(Font, FontStyle.Bold), AutoSize = true, Margin = new Padding(0, 10, 0, 2) };
                t.Controls.Add(l, 0, r); t.SetColumnSpan(l, 4);
            }
            // nhãn | ô 1 | ô 2 (tuỳ chọn) | nút (tuỳ chọn). Chỉ có ô 1 thì ô 1 chiếm cả cột ô 2.
            void Row(string s, Control c1, Control c2 = null, Button b = null)
            {
                int r = t.RowCount++;
                t.Controls.Add(new Label { Text = s, AutoSize = true, Anchor = AnchorStyles.Left, Margin = new Padding(3, 6, 3, 0) }, 0, r);
                t.Controls.Add(c1, 1, r);
                if (c2 != null) t.Controls.Add(c2, 2, r);
                else if (b != null) t.SetColumnSpan(c1, 2);
                else t.SetColumnSpan(c1, 3);
                if (b != null) t.Controls.Add(b, 3, r);
            }
            Button Btn(string text, string cmd) { var b = new Button { Text = text, Dock = DockStyle.Fill, Height = 26 }; b.Click += (s, e) => Run(cmd); return b; }

            var refresh = new Button { Text = "Kết nối ETABS / làm mới danh sách", Dock = DockStyle.Top, Height = 30 };
            refresh.Click += (s, e) => RefreshFromEtabs();
            _mode.Items.AddRange(new object[] { "Add", "Replace", "Delete" }); _mode.SelectedIndex = 0;

            Head("Tầng & đơn vị");
            Row("Tầng", _story); Row("Cao độ (m)", _elev); Row("Cao tầng H (m)", _height); Row("1 đơn vị CAD = m", _unit);
            Head("Vật liệu"); Row("Cột", _matCol); Row("Vách", _matWall); Row("Dầm / sàn", _matBeam);
            Head("Tiết diện (mm)");
            Row("Cột b × h", _colB, _colH, Btn("Assign", "CE_COT"));
            { int r = t.RowCount++; t.Controls.Add(_fromCad, 0, r); t.SetColumnSpan(_fromCad, 4); }
            Row("Vách dày", _wall, null, Btn("Assign", "CE_VACH"));
            Row("Dầm b × h", _beamB, _beamH, Btn("Assign", "CE_DAM"));
            Row("Sàn dày", _slab, null, Btn("Assign", "CE_SAN"));
            Head("Point Spring"); Row("Spring", _spring, null, Btn("Assign", "CE_LOXO"));
            Head("Tải phân bố lên dầm");
            Row("Tên tải (pattern)", _pat); Row("Add / Replace / Delete", _mode);
            Row("Giá trị (kN/m²)", _val); Row("Chiều cao (m)", _loadH); Row("Hệ số", _fac);
            Row("", new Label(), null, Btn("Gán tải", "CE_TAI"));
            Head("Đồng bộ CAD ↔ ETABS");
            void Wide(Control c) { int r = t.RowCount++; c.Dock = DockStyle.Fill; t.Controls.Add(c, 0, r); t.SetColumnSpan(c, 4); }
            Wide(Btn("⇄ Đồng bộ 2 chiều", "CE_DONGBO"));
            Wide(Btn("CAD → ETABS", "CE_DAY"));
            Wide(Btn("ETABS → CAD (sửa hình đã liên kết)", "CE_LAY"));
            Wide(Btn("Nhập đối tượng có sẵn của tầng từ ETABS", "CE_NHAP"));
            Wide(Btn("Xoá liên kết các đối tượng đã chọn", "CE_XOALK"));
            _auto.CheckedChanged += (s2, e2) => AutoSyncChanged?.Invoke(_auto.Checked);
            Wide(_auto); Wide(_delEtabs);

            Controls.Add(t); Controls.Add(_status); Controls.Add(refresh);
            Apply(SettingsStore.Load());
        }

        // ---- đọc / ghi giữa giao diện và BuildSettings ----
        static double D(string s, string field)
        {
            if (!double.TryParse(s.Trim().Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v))
                throw new FormatException($"Ô \"{field}\" không phải số: \"{s}\"");
            return v;
        }

        public BuildSettings Read()
        {
            var s = new BuildSettings
            {
                CadUnitToM = D(_unit.Text, "1 đơn vị CAD = m"),
                Story = _story.Text,
                StoryElevation = double.TryParse(_elev.Text.Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var z) ? z : double.NaN,
                StoryHeight = D(_height.Text, "Cao tầng H"),
                ConcreteColumn = _matCol.Text, ConcreteWall = _matWall.Text, ConcreteBeamSlab = _matBeam.Text,
                ColumnB = D(_colB.Text, "Cột b"), ColumnH = D(_colH.Text, "Cột h"), WallT = D(_wall.Text, "Vách dày"),
                BeamB = D(_beamB.Text, "Dầm b"), BeamH = D(_beamH.Text, "Dầm h"), SlabT = D(_slab.Text, "Sàn dày"),
                ColumnSizeFromCad = _fromCad.Checked, PointSpring = _spring.Text,
                LoadPattern = _pat.Text.Trim(), LoadMode = (LoadMode)_mode.SelectedIndex,
                LoadValue = D(_val.Text, "Giá trị tải"), LoadHeight = D(_loadH.Text, "Chiều cao tải"), LoadFactor = D(_fac.Text, "Hệ số"),
            };
            SettingsStore.Save(s);
            return s;
        }

        void Apply(BuildSettings s)
        {
            _unit.Text = s.CadUnitToM.ToString(CultureInfo.InvariantCulture);
            _story.Text = s.Story; _height.Text = s.StoryHeight.ToString(CultureInfo.InvariantCulture);
            _matCol.Text = s.ConcreteColumn; _matWall.Text = s.ConcreteWall; _matBeam.Text = s.ConcreteBeamSlab;
            _colB.Text = s.ColumnB.ToString(CultureInfo.InvariantCulture); _colH.Text = s.ColumnH.ToString(CultureInfo.InvariantCulture);
            _wall.Text = s.WallT.ToString(CultureInfo.InvariantCulture);
            _beamB.Text = s.BeamB.ToString(CultureInfo.InvariantCulture); _beamH.Text = s.BeamH.ToString(CultureInfo.InvariantCulture);
            _slab.Text = s.SlabT.ToString(CultureInfo.InvariantCulture);
            _fromCad.Checked = s.ColumnSizeFromCad; _spring.Text = s.PointSpring; _pat.Text = s.LoadPattern;
            _mode.SelectedIndex = (int)s.LoadMode;
            _val.Text = s.LoadValue.ToString(CultureInfo.InvariantCulture);
            _loadH.Text = s.LoadHeight.ToString(CultureInfo.InvariantCulture);
            _fac.Text = s.LoadFactor.ToString(CultureInfo.InvariantCulture);
        }

        public void SetStatus(string text) { _status.Text = text; }

        void Run(string cmd)
        {
            var doc = Autodesk.AutoCAD.ApplicationServices.Application.DocumentManager.MdiActiveDocument;
            if (doc == null) return;
            doc.SendStringToExecute(cmd + " ", true, false, false);
        }

        void RefreshFromEtabs()
        {
            try
            {
                var g = Plugin.Gateway();
                var model = g.Connect();
                void Fill(ComboBox c, IEnumerable<string> items)
                {
                    var keep = c.Text; c.Items.Clear(); c.Items.AddRange(items.Cast<object>().ToArray());
                    c.Text = string.IsNullOrEmpty(keep) && c.Items.Count > 0 ? (string)c.Items[0] : keep;
                }
                var mats = g.GetMaterials();
                Fill(_story, g.GetStories()); Fill(_matCol, mats); Fill(_matWall, mats); Fill(_matBeam, mats);
                Fill(_spring, g.GetPointSprings());
                if (g.TryGetStoryElevation(_story.Text, out var z)) _elev.Text = z.ToString("0.###", CultureInfo.InvariantCulture);
                SetStatus("Đã kết nối ETABS: " + model);
            }
            catch (Exception ex) { SetStatus("Lỗi: " + ex.Message); }
        }
    }
}
