using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Phương án B: bảng WPF (tab Thiết lập / Dựng / Đồng bộ, thẻ màu theo loại cấu kiện).</summary>
    public class WpfPanel : UserControl, IPanel
    {
        const string Xaml = @"<ResourceDictionary xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml'>
  <Style x:Key='Btn' TargetType='Button'>
    <Setter Property='Foreground' Value='White'/><Setter Property='FontWeight' Value='SemiBold'/><Setter Property='FontSize' Value='12'/>
    <Setter Property='Padding' Value='12,6'/><Setter Property='Cursor' Value='Hand'/><Setter Property='BorderThickness' Value='0'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' Background='{TemplateBinding Background}' CornerRadius='5' Padding='{TemplateBinding Padding}'>
        <ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border>
      <ControlTemplate.Triggers>
        <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Opacity' Value='0.88'/></Trigger>
        <Trigger Property='IsPressed' Value='True'><Setter TargetName='b' Property='Opacity' Value='0.72'/></Trigger>
        <Trigger Property='IsEnabled' Value='False'><Setter TargetName='b' Property='Opacity' Value='0.4'/></Trigger>
      </ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter>
  </Style>
  <Style TargetType='TabItem'>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='TabItem'>
      <Border x:Name='bd' Padding='6,10' Background='White' BorderThickness='0,0,0,3' BorderBrush='Transparent'>
        <ContentPresenter ContentSource='Header' HorizontalAlignment='Center' TextElement.Foreground='#556270' TextElement.FontSize='13'/></Border>
      <ControlTemplate.Triggers>
        <Trigger Property='IsSelected' Value='True'><Setter TargetName='bd' Property='BorderBrush' Value='#1F6FB5'/><Setter Property='TextElement.Foreground' Value='#1F6FB5'/><Setter Property='TextElement.FontWeight' Value='SemiBold'/></Trigger>
      </ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter>
  </Style>
  <Style TargetType='TextBox'><Setter Property='Padding' Value='6,5'/><Setter Property='BorderBrush' Value='#B8C0C9'/><Setter Property='VerticalContentAlignment' Value='Center'/></Style>
  <Style TargetType='ComboBox'><Setter Property='Padding' Value='6,5'/><Setter Property='BorderBrush' Value='#B8C0C9'/></Style>
</ResourceDictionary>";

        static readonly Brush Ink = Br("#1B2733"), Muted = Br("#556270"), Line = Br("#D9DEE4"), Blue = Br("#1F6FB5"), Ground = Br("#EEF1F4");
        static Brush Br(string hex) { var b = (Brush)new BrushConverter().ConvertFromString(hex); b.Freeze(); return b; }
        static Brush Br(string hex, byte alpha) { var c = (Color)ColorConverter.ConvertFromString(hex); c.A = alpha; var b = new SolidColorBrush(c); b.Freeze(); return b; }

        readonly ComboBox _story = Combo(false), _matCol = Combo(false), _matWall = Combo(false), _matBeam = Combo(false), _spring = Combo(false), _mode = Combo(false);
        readonly ComboBox _lyCol = Combo(true), _lyBeam = Combo(true), _lyWall = Combo(true), _lySlab = Combo(true), _lySpring = Combo(true);
        readonly TextBox _elev = Tx("", true), _height = Tx("3"), _unit = Tx("0.001"), _snap = Tx("1"), _nameDist = Tx("1000"), _colB = Tx("400"), _colH = Tx("400"), _wall = Tx("200"),
            _beamB = Tx("300"), _beamH = Tx("600"), _slab = Tx("150"), _pat = Tx("BW"), _val = Tx("3"), _loadH = Tx("1"), _fac = Tx("1");
        readonly CheckBox _fromCad = new CheckBox { Content = "Lấy kích thước cột từ hình CAD", IsChecked = true, Margin = new Thickness(0, 6, 0, 0) };
        readonly CheckBox _auto = new CheckBox { Content = "Tự cập nhật ETABS khi sửa / di chuyển / xoá trong CAD", IsChecked = true },
            _del = new CheckBox { Content = "Xoá ở CAD thì xoá bên ETABS", IsChecked = true },
            _new = new CheckBox { Content = "Vẽ MỚI trên layer đã chọn → tự dựng bên ETABS" },
            _zoom = new CheckBox { Content = "Sau mỗi cập nhật, làm mới và zoom vừa khít ETABS", IsChecked = true };
        readonly CheckBox _kCol = new CheckBox { Content = "Cột", IsChecked = true }, _kWall = new CheckBox { Content = "Vách", IsChecked = true },
            _kBeam = new CheckBox { Content = "Dầm", IsChecked = true }, _kSlab = new CheckBox { Content = "Sàn", IsChecked = true }, _kSpring = new CheckBox { Content = "Lò xo", IsChecked = true };
        readonly TextBlock _model = new TextBlock { Foreground = Brushes.White, FontSize = 12 };
        readonly Ellipse_ _dot = new Ellipse_();
        readonly TextBlock _status = new TextBlock { TextWrapping = TextWrapping.Wrap, Foreground = Br("#0B3D6B"), Margin = new Thickness(0, 0, 0, 4) };
        readonly TextBlock _hb = new TextBlock { TextWrapping = TextWrapping.Wrap, Foreground = Muted, FontSize = 11 };
        bool _loading;

        public event Action<bool> AutoSyncChanged;
        public bool AutoSync => _auto.IsChecked == true;
        public bool AutoCreate => _new.IsChecked == true;
        public bool DeleteInEtabs => _del.IsChecked == true;
        public bool ZoomEtabs => _zoom.IsChecked == true;

        // hình tròn trạng thái
        sealed class Ellipse_ : System.Windows.Shapes.Shape
        {
            protected override Geometry DefiningGeometry => new EllipseGeometry(new Point(5, 5), 5, 5);
            public Ellipse_() { Width = 10; Height = 10; Fill = Br("#34D399"); VerticalAlignment = VerticalAlignment.Center; Margin = new Thickness(0, 0, 6, 0); }
        }

        static ComboBox Combo(bool editable) => new ComboBox { IsEditable = editable, MinWidth = 60 };
        static TextBox Tx(string t, bool ro = false) => new TextBox { Text = t, IsReadOnly = ro, Background = ro ? Br("#F4F6F8") : Brushes.White };

        public WpfPanel()
        {
            Resources.MergedDictionaries.Add((ResourceDictionary)XamlReader.Parse(Xaml));
            FontFamily = new FontFamily("Segoe UI"); FontSize = 13; Foreground = Ink;
            _mode.Items.Add("Add"); _mode.Items.Add("Replace"); _mode.Items.Add("Delete"); _mode.SelectedIndex = 0;

            var root = new DockPanel { Background = Ground, LastChildFill = true };
            // đầu bảng
            var head = new DockPanel { Background = Br("#1B2733") };
            var title = new TextBlock { Text = "CAD → ETABS", Foreground = Brushes.White, FontWeight = FontWeights.Bold, FontSize = 15, Margin = new Thickness(14, 12, 0, 12) };
            var chip = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 0, 14, 0), VerticalAlignment = VerticalAlignment.Center, HorizontalAlignment = HorizontalAlignment.Right };
            _dot.Fill = Br("#9CA3AF"); chip.Children.Add(_dot); chip.Children.Add(_model); _model.Text = "chưa kết nối";
            DockPanel.SetDock(chip, Dock.Right); head.Children.Add(chip); head.Children.Add(title);
            DockPanel.SetDock(head, Dock.Top); root.Children.Add(head);

            // chân bảng
            var foot = new Border { Background = Brushes.White, BorderBrush = Line, BorderThickness = new Thickness(0, 1, 0, 0), Padding = new Thickness(14, 8, 14, 8), Child = new StackPanel { Children = { _status, _hb } } };
            DockPanel.SetDock(foot, Dock.Bottom); root.Children.Add(foot);

            var tabs = new TabControl { BorderThickness = new Thickness(0), Background = Ground, Padding = new Thickness(0) };
            tabs.Items.Add(new TabItem { Header = "Thiết lập", Content = Scroll(SetupTab()) });
            tabs.Items.Add(new TabItem { Header = "Dựng", Content = Scroll(BuildTab()) });
            tabs.Items.Add(new TabItem { Header = "Đồng bộ", Content = Scroll(SyncTab()) });
            root.Children.Add(tabs);
            Content = root;

            _story.SelectionChanged += (s, e) => { if (!_loading) LoadStory(); };
            _auto.Click += (s, e) => { AutoSyncChanged?.Invoke(AutoSync || AutoCreate); Save(); };
            _new.Click += (s, e) => { AutoSyncChanged?.Invoke(AutoSync || AutoCreate); Save(); };
            _del.Click += (s, e) => Save();
            foreach (var c in new[] { _lyCol, _lyBeam, _lyWall, _lySlab, _lySpring }) c.DropDownOpened += (s2, e2) => { try { Plugin.RefreshLayers(); } catch { } };
            Apply(SettingsStore.Load());
        }

        // ---------- dựng giao diện ----------
        static ScrollViewer Scroll(UIElement c) => new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Content = c };

        static Border Card(params UIElement[] children)
        {
            var sp = new StackPanel();
            foreach (var c in children) sp.Children.Add(c);
            return new Border { Background = Brushes.White, BorderBrush = Line, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(6), Padding = new Thickness(12), Margin = new Thickness(0, 0, 0, 10), Child = sp };
        }

        static TextBlock Head(string t) => new TextBlock { Text = t, FontWeight = FontWeights.SemiBold, Margin = new Thickness(0, 0, 0, 8) };
        static TextBlock Lbl(string t) => new TextBlock { Text = t, Foreground = Muted, FontSize = 11, Margin = new Thickness(0, 6, 0, 2) };

        static UIElement Labeled(string label, UIElement c) { var sp = new StackPanel(); sp.Children.Add(Lbl(label)); sp.Children.Add(c); return sp; }

        static Grid Cols(params UIElement[] cells)
        {
            var g = new Grid();
            for (int i = 0; i < cells.Length; i++)
            {
                g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                var el = cells[i]; if (i > 0 && el is FrameworkElement fe) fe.Margin = new Thickness(8, 0, 0, 0);
                Grid.SetColumn(el, i); g.Children.Add(el);
            }
            return g;
        }

        UIElement SetupTab()
        {
            var refresh = new Button { Content = "Kết nối ETABS / làm mới danh sách", Background = Blue, Style = (Style)FindResource("Btn"), Margin = new Thickness(0, 0, 0, 10) };
            refresh.Click += (s, e) => RefreshFromEtabs();
            var sp = new StackPanel { Margin = new Thickness(14) };
            sp.Children.Add(refresh);
            sp.Children.Add(Card(Head("Tầng (theo ETABS)"), _story, Cols(Labeled("Cao độ (m)", _elev), Labeled("Cao tầng H (m)", _height))));
            sp.Children.Add(Card(Head("Vật liệu bê tông"), Cols(Labeled("Cột", _matCol), Labeled("Vách", _matWall), Labeled("Dầm / sàn", _matBeam))));
            sp.Children.Add(Card(Head("Đơn vị bản vẽ"), Labeled("1 đơn vị CAD = ... m (mm → 0.001)", _unit), Labeled("Gộp điểm lệch ≤ ... mm (khử sai số thập phân)", _snap)));
            var chk = new Button { Content = "Kiểm tra nối dầm trong ETABS", Background = Br("#4B5563"), Style = (Style)FindResource("Btn") }; chk.Click += (s2, e2) => Run("CE_NOIDAM"); sp.Children.Add(chk);
            return sp;
        }

        Border Tile(string name, string colorHex, string badge, UIElement body, string cmd, string btnText = "Chọn & dựng")
        {
            var icon = new Border { Width = 32, Height = 32, CornerRadius = new CornerRadius(6), Background = Br(colorHex, 40), VerticalAlignment = VerticalAlignment.Top,
                Child = new TextBlock { Text = badge, Foreground = Br(colorHex), FontWeight = FontWeights.Bold, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center } };
            var btn = new Button { Content = btnText, Background = Br(colorHex), Style = (Style)FindResource("Btn"), Margin = new Thickness(0, 10, 0, 0) };
            btn.Click += (s, e) => Run(cmd);
            var right = new StackPanel { Margin = new Thickness(10, 0, 0, 0) };
            right.Children.Add(new TextBlock { Text = name, FontWeight = FontWeights.SemiBold, FontSize = 14 });
            right.Children.Add(body); right.Children.Add(btn);
            var dp = new DockPanel(); DockPanel.SetDock(icon, Dock.Left); dp.Children.Add(icon); dp.Children.Add(right);
            return new Border { Background = Brushes.White, BorderBrush = Line, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(6), Padding = new Thickness(12), Margin = new Thickness(0, 0, 0, 10), Child = dp };
        }

        UIElement BuildTab()
        {
            var sp = new StackPanel { Margin = new Thickness(14) };
            sp.Children.Add(Tile("Cột", "#C2410C", "C", new StackPanel { Children = { Cols(Labeled("b (mm)", _colB), Labeled("h (mm)", _colH)), _fromCad, Labeled("Layer tự dựng", _lyCol) } }, "CE_COT"));
            sp.Children.Add(Tile("Vách", "#4B5563", "V", new StackPanel { Children = { Labeled("Dày (mm)", _wall), Labeled("Layer tự dựng", _lyWall) } }, "CE_VACH"));
            sp.Children.Add(Tile("Dầm", "#1D4ED8", "D", new StackPanel { Children = { Cols(Labeled("b (mm)", _beamB), Labeled("h (mm)", _beamH)), Labeled("Layer tự dựng", _lyBeam) } }, "CE_DAM"));
            sp.Children.Add(Tile("Sàn", "#0F766E", "S", new StackPanel { Children = { Labeled("Dày (mm)", _slab), Labeled("Layer tự dựng", _lySlab) } }, "CE_SAN"));
            sp.Children.Add(Tile("Lò xo điểm", "#7C3AED", "L", new StackPanel { Children = { Labeled("Point Spring", _spring), Labeled("Layer tự dựng", _lySpring) } }, "CE_LOXO"));
            sp.Children.Add(Tile("Tải phân bố lên dầm", "#B45309", "T",
                new StackPanel { Children = { Cols(Labeled("Tên tải", _pat), Labeled("Chế độ", _mode)), Cols(Labeled("Giá trị (kN/m²)", _val), Labeled("Cao (m)", _loadH), Labeled("Hệ số", _fac)) } }, "CE_TAI", "Chọn dầm & gán tải"));
            return sp;
        }

        UIElement SyncTab()
        {
            Button B(string text, string cmd, string color) { var b = new Button { Content = text, Background = Br(color), Style = (Style)FindResource("Btn"), Margin = new Thickness(0, 0, 0, 6) }; b.Click += (s, e) => Run(cmd); return b; }
            var kinds = new WrapPanel(); foreach (var k in new[] { _kCol, _kWall, _kBeam, _kSlab, _kSpring }) { k.Margin = new Thickness(0, 0, 14, 4); kinds.Children.Add(k); k.Click += (s, e) => Save(); }
            var sp = new StackPanel { Margin = new Thickness(14) };
            sp.Children.Add(Card(Head("Loại cần đồng bộ"), kinds));
            sp.Children.Add(Card(Head("Tự động"), _auto, Spacer(), _del, Spacer(), _new, Spacer(), _zoom));
            sp.Children.Add(Card(Head("Đồng bộ thủ công"), B("⇄ Đồng bộ 2 chiều", "CE_DONGBO", "#1F6FB5"), B("CAD → ETABS", "CE_DAY", "#1D4ED8"),
                B("ETABS → CAD (sửa hình đã liên kết)", "CE_LAY", "#0F766E"), B("Nhập đối tượng có sẵn của tầng từ ETABS", "CE_NHAP", "#4B5563"),
                B("Xoá liên kết các đối tượng đã chọn", "CE_XOALK", "#9CA3AF")));
            sp.Children.Add(Card(Head("Tên dầm theo bản vẽ CAD"), Labeled("Text cách trục dầm tối đa (mm)", _nameDist),
                B("Chọn text tên dầm → gán + đưa vào ETABS", "CE_TENDAM", "#0F172A"), B("Xuất Excel (CSV)", "CE_XUATTEN", "#4B5563"),
                B("Nạp lại từ Excel", "CE_NHAPTEN", "#4B5563"), B("Đưa lại tên vào ETABS", "CE_TENDAM_ETABS", "#4B5563"),
                B("Lấy tên từ ETABS về CAD (ghi text lên bản vẽ)", "CE_TENDAM_LAY", "#0F766E")));
            return sp;
        }

        static UIElement Spacer() => new Border { Height = 6 };

        // ---------- logic ----------
        static void Run(string cmd)
        {
            var doc = Autodesk.AutoCAD.ApplicationServices.Application.DocumentManager.MdiActiveDocument;
            doc?.SendStringToExecute(cmd + " ", true, false, false);
        }

        void Save() { try { SettingsStore.Save(Read(false)); } catch { } }

        void RefreshFromEtabs()
        {
            try
            {
                var l = PanelCommon.Connect();
                _loading = true;
                try
                {
                    string Keep(ComboBox c) => c.Text;
                    var keepStory = _story.Text;
                    void Fill(ComboBox c, IEnumerable<string> items, string keep)
                    { c.Items.Clear(); foreach (var i in items) c.Items.Add(i); c.Text = !string.IsNullOrEmpty(keep) ? keep : (c.Items.Count > 0 ? (string)c.Items[0] : ""); }
                    Fill(_story, l.Stories, keepStory); Fill(_matCol, l.Materials, Keep(_matCol)); Fill(_matWall, l.Materials, Keep(_matWall));
                    Fill(_matBeam, l.Materials, Keep(_matBeam)); Fill(_spring, l.Springs, Keep(_spring));
                    if (_story.SelectedItem == null && l.Stories.Contains(keepStory)) _story.SelectedItem = keepStory;
                }
                finally { _loading = false; }
                _model.Text = l.Model; _dot.Fill = Br("#34D399");
                LoadStory();
                Plugin.RefreshLayers();
            }
            catch (Exception ex) { _dot.Fill = Br("#F87171"); _model.Text = "mất kết nối"; SetStatus("Lỗi: " + ex.Message); }
        }

        void LoadStory()
        {
            if (string.IsNullOrEmpty(_story.Text)) return;
            try
            {
                var r = PanelCommon.LoadStory(_story.Text);
                if (r.OkZ) _elev.Text = r.Z.ToString("0.###", CultureInfo.InvariantCulture);
                if (r.OkH) _height.Text = r.H.ToString("0.###", CultureInfo.InvariantCulture);
                _elev.IsReadOnly = r.OkZ; _height.IsReadOnly = r.OkH;
                _height.Background = r.OkH ? Br("#F4F6F8") : Brushes.White;
                SetStatus(r.Message);
            }
            catch (Exception ex) { SetStatus("Lỗi đọc tầng: " + ex.Message); }
        }

        public BuildSettings Read(bool refreshStory = true)
        {
            if (refreshStory && !string.IsNullOrEmpty(_story.Text)) LoadStory();
            bool C(CheckBox c) => c.IsChecked == true;
            var s = new BuildSettings
            {
                CadUnitToM = PanelCommon.D(_unit.Text, "1 đơn vị CAD = m"), SnapTolMm = PanelCommon.D(_snap.Text, "Gộp điểm"), BeamNameMaxDistMm = PanelCommon.D(_nameDist.Text, "Khoảng cách text tên dầm"), Story = _story.Text, StoryElevation = PanelCommon.DOrNaN(_elev.Text),
                StoryHeight = PanelCommon.D(_height.Text, "Cao tầng H"),
                ConcreteColumn = _matCol.Text, ConcreteWall = _matWall.Text, ConcreteBeamSlab = _matBeam.Text,
                ColumnB = PanelCommon.D(_colB.Text, "Cột b"), ColumnH = PanelCommon.D(_colH.Text, "Cột h"), WallT = PanelCommon.D(_wall.Text, "Vách dày"),
                BeamB = PanelCommon.D(_beamB.Text, "Dầm b"), BeamH = PanelCommon.D(_beamH.Text, "Dầm h"), SlabT = PanelCommon.D(_slab.Text, "Sàn dày"),
                ColumnSizeFromCad = C(_fromCad), PointSpring = _spring.Text,
                LoadPattern = _pat.Text.Trim(), LoadMode = (LoadMode)Math.Max(0, _mode.SelectedIndex),
                LoadValue = PanelCommon.D(_val.Text, "Giá trị tải"), LoadHeight = PanelCommon.D(_loadH.Text, "Chiều cao tải"), LoadFactor = PanelCommon.D(_fac.Text, "Hệ số"),
                AutoPush = C(_auto), DeleteInEtabs = C(_del), AutoNew = C(_new),
                SyncColumn = C(_kCol), SyncWall = C(_kWall), SyncBeam = C(_kBeam), SyncSlab = C(_kSlab), SyncSpring = C(_kSpring),
                LayerColumn = _lyCol.Text, LayerBeam = _lyBeam.Text, LayerWall = _lyWall.Text, LayerSlab = _lySlab.Text, LayerSpring = _lySpring.Text,
            };
            if (refreshStory) SettingsStore.Save(s);
            return s;
        }

        void Apply(BuildSettings s)
        {
            string N(double d) => d.ToString(CultureInfo.InvariantCulture);
            _loading = true;
            try
            {
                if (!string.IsNullOrEmpty(s.Story)) { _story.Items.Add(s.Story); _story.SelectedIndex = 0; }
                foreach (var (c, v) in new[] { (_matCol, s.ConcreteColumn), (_matWall, s.ConcreteWall), (_matBeam, s.ConcreteBeamSlab), (_spring, s.PointSpring) })
                    if (!string.IsNullOrEmpty(v)) { c.Items.Add(v); c.SelectedIndex = 0; }
            }
            finally { _loading = false; }
            _unit.Text = N(s.CadUnitToM); _snap.Text = N(s.SnapTolMm); _nameDist.Text = N(s.BeamNameMaxDistMm); _height.Text = N(s.StoryHeight); _colB.Text = N(s.ColumnB); _colH.Text = N(s.ColumnH); _wall.Text = N(s.WallT);
            _beamB.Text = N(s.BeamB); _beamH.Text = N(s.BeamH); _slab.Text = N(s.SlabT); _pat.Text = s.LoadPattern; _mode.SelectedIndex = (int)s.LoadMode;
            _val.Text = N(s.LoadValue); _loadH.Text = N(s.LoadHeight); _fac.Text = N(s.LoadFactor);
            _fromCad.IsChecked = s.ColumnSizeFromCad; _auto.IsChecked = s.AutoPush; _del.IsChecked = s.DeleteInEtabs; _new.IsChecked = s.AutoNew;
            _kCol.IsChecked = s.SyncColumn; _kWall.IsChecked = s.SyncWall; _kBeam.IsChecked = s.SyncBeam; _kSlab.IsChecked = s.SyncSlab; _kSpring.IsChecked = s.SyncSpring;
            _lyCol.Text = s.LayerColumn; _lyBeam.Text = s.LayerBeam; _lyWall.Text = s.LayerWall; _lySlab.Text = s.LayerSlab; _lySpring.Text = s.LayerSpring;
        }

        public void SetStatus(string text) => _status.Text = text;
        public void SetHeartbeat(string text) => _hb.Text = text;

        public void FillLayers(IEnumerable<string> layers)
        {
            var arr = layers.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ToList();
            foreach (var c in new[] { _lyCol, _lyBeam, _lyWall, _lySlab, _lySpring })
            { var keep = c.Text; c.Items.Clear(); foreach (var l in arr) c.Items.Add(l); c.Text = keep; }
        }
    }
}
