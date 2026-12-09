using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Drawing;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using CadToEtabs.Core;

namespace CadToEtabs.AutoCad
{
    /// <summary>Phương án C: bảng HTML/CSS chạy trong WebView2, nói chuyện với C# bằng chuỗi văn bản.</summary>
    public class WebPanel : System.Windows.Forms.UserControl, IPanel
    {
        readonly WebView2 _web = new WebView2();
        readonly Dictionary<string, string> _v = new Dictionary<string, string>();
        readonly Label _fallback = new Label { Dock = DockStyle.Top, Height = 120, Padding = new Padding(12), ForeColor = Color.FromArgb(27, 39, 51), BackColor = Color.FromArgb(238, 241, 244) };
        bool _ready; readonly List<string> _pending = new List<string>();

        public event Action<bool> AutoSyncChanged;
        public bool AutoSync => B("auto");
        public bool AutoCreate => B("new");
        public bool DeleteInEtabs => B("del");
        public bool ZoomEtabs => B("zoom");
        bool B(string k) => _v.TryGetValue(k, out var s) && s == "1";

        public WebPanel()
        {
            BackColor = Color.FromArgb(238, 241, 244);
            _web.Dock = DockStyle.Fill; Controls.Add(_web); Controls.Add(_fallback);
            Seed(SettingsStore.Load());
            _fallback.Text = "Đang khởi tạo WebView2...";
            HandleCreated += async (s, e) => await InitAsync();
            VisibleChanged += async (s, e) => { if (Visible) await InitAsync(); };
        }

        async System.Threading.Tasks.Task InitAsync()
        {
            if (_ready || _initStarted) return; _initStarted = true;
            try
            {
                PreloadLoader();
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CadToEtabs", "webview2");
                var opt = new CoreWebView2EnvironmentOptions("--disable-gpu --disable-gpu-compositing --disable-features=msWebOOUI,msPdfOOUI");
                var env = await CoreWebView2Environment.CreateAsync(null, data, opt);
                _web.DefaultBackgroundColor = Color.FromArgb(238, 241, 244);
                await _web.EnsureCoreWebView2Async(env);
                _web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                _web.CoreWebView2.Settings.IsZoomControlEnabled = false;
                _web.CoreWebView2.WebMessageReceived += (o, a) => { try { OnMessage(a.TryGetWebMessageAsString()); } catch (Exception ex) { SetStatus("Lỗi: " + ex.Message); } };
                _web.CoreWebView2.ProcessFailed += (o, a) => Fail("Tiến trình WebView2 bị lỗi: " + a.ProcessFailedKind);
                _web.CoreWebView2.NavigationCompleted += (o, a) =>
                {
                    if (!a.IsSuccess) { Fail("Không tải được trang: " + a.WebErrorStatus); return; }
                    _fallback.Visible = false; _ready = true; Push("host.set", Encode(_v));
                    foreach (var p in _pending) _web.CoreWebView2.ExecuteScriptAsync(p); _pending.Clear();
                };
                _web.NavigateToString(LoadHtml());
            }
            catch (Exception ex)
            {
                _web.Visible = false; _fallback.Dock = DockStyle.Fill; _fallback.Visible = true;
                _fallback.Text = "Không khởi tạo được WebView2 (" + ex.Message + ").\nCài 'Microsoft Edge WebView2 Runtime' hoặc dùng lệnh CETABS_WPF / CETABS_CU.";
            }
        }
        bool _initStarted;

        [System.Runtime.InteropServices.DllImport("kernel32", CharSet = System.Runtime.InteropServices.CharSet.Unicode, SetLastError = true)]
        static extern IntPtr LoadLibrary(string path);

        /// <summary>DLL nạp bằng NETLOAD không có thư mục runtimes cạnh AutoCAD → nạp WebView2Loader.dll thủ công từ thư mục plugin.</summary>
        static void PreloadLoader()
        {
            var dir = Path.GetDirectoryName(typeof(WebPanel).Assembly.Location);
            var arch = Environment.Is64BitProcess ? "win-x64" : "win-x86";
            var folder = Path.Combine(dir, "runtimes", arch, "native");
            var file = Path.Combine(folder, "WebView2Loader.dll");
            if (!File.Exists(file)) file = Path.Combine(dir, "WebView2Loader.dll");
            if (!File.Exists(file)) throw new FileNotFoundException("Thiếu WebView2Loader.dll (cần thư mục runtimes\\" + arch + "\\native cạnh CadToEtabs.dll): " + file);
            if (LoadLibrary(file) == IntPtr.Zero) throw new InvalidOperationException("Không nạp được " + file + " (mã " + System.Runtime.InteropServices.Marshal.GetLastWin32Error() + "). File có thể chưa tải xong từ OneDrive hoặc bị chặn (Properties → Unblock).");
            try { CoreWebView2Environment.SetLoaderDllFolderPath(Path.GetDirectoryName(file)); } catch { }
        }
        void Fail(string msg)
        {
            BeginInvoke(new Action(() => { _web.Visible = false; _fallback.Dock = DockStyle.Fill; _fallback.Visible = true; _fallback.Text = msg + "\nDùng lệnh CETABS_WPF hoặc CETABS_CU."; }));
        }

        static string LoadHtml()
        {
            using (var s = typeof(WebPanel).Assembly.GetManifestResourceStream("panel.html"))
            using (var r = new StreamReader(s, Encoding.UTF8)) return r.ReadToEnd();
        }

        // ---------- cầu nối ----------
        static string Enc(string s) => Uri.EscapeDataString(s ?? "");
        static string Dec(string s) => Uri.UnescapeDataString(s ?? "");
        static string Encode(IDictionary<string, string> d) => string.Join("\n", d.Select(kv => kv.Key + "\t" + Enc(kv.Value)));
        static Dictionary<string, string> Decode(string t)
        {
            var d = new Dictionary<string, string>();
            foreach (var line in t.Split('\n')) { var i = line.IndexOf('\t'); if (i > 0) d[line.Substring(0, i)] = Dec(line.Substring(i + 1)); }
            return d;
        }

        void Push(string fn, string arg)
        {
            var js = fn + "(\"" + Enc(arg) + "\")";
            if (_ready) { if (!InvokeRequired) _web.CoreWebView2.ExecuteScriptAsync(js); else BeginInvoke(new Action(() => _web.CoreWebView2.ExecuteScriptAsync(js))); }
            else _pending.Add(js);
        }

        void OnMessage(string m)
        {
            var i = m.IndexOf(':'); var kind = i < 0 ? m : m.Substring(0, i); var arg = i < 0 ? "" : m.Substring(i + 1);
            switch (kind)
            {
                case "save":
                    var prevAuto = AutoSync || AutoCreate;
                    foreach (var kv in Decode(arg)) _v[kv.Key] = kv.Value;
                    try { SettingsStore.Save(Read(false)); } catch { }
                    if ((AutoSync || AutoCreate) != prevAuto) AutoSyncChanged?.Invoke(AutoSync || AutoCreate);
                    break;
                case "cmd": Run(arg); break;
                case "refresh": RefreshFromEtabs(); break;
                case "layers": try { Plugin.RefreshLayers(); } catch { } break;
                case "story": _v["story"] = arg; LoadStory(); break;
            }
        }

        static void Run(string cmd)
        {
            var doc = Autodesk.AutoCAD.ApplicationServices.Application.DocumentManager.MdiActiveDocument;
            doc?.SendStringToExecute(cmd + " ", true, false, false);
        }

        void RefreshFromEtabs()
        {
            try
            {
                var l = PanelCommon.Connect();
                ComInterop.Log?.Invoke($"Danh sách ETABS: tầng [{string.Join(", ", l.Stories)}]; vật liệu [{string.Join(", ", l.Materials)}]; lò xo [{string.Join(", ", l.Springs)}]");
                Push("host.lists", Encode(new Dictionary<string, string>
                {
                    ["stories"] = string.Join("\n", l.Stories), ["mats"] = string.Join("\n", l.Materials), ["springs"] = string.Join("\n", l.Springs), ["model"] = l.Model,
                }));
                if (string.IsNullOrEmpty(V("story")) && l.Stories.Count > 0) _v["story"] = l.Stories[0];
                Push("host.conn", "1\t" + l.Model);
                LoadStory();
                Plugin.RefreshLayers();
            }
            catch (Exception ex) { Push("host.conn", "0\t" + ex.Message); SetStatus("Lỗi: " + ex.Message); }
        }

        void LoadStory()
        {
            var st = V("story"); if (string.IsNullOrEmpty(st)) return;
            try
            {
                var r = PanelCommon.LoadStory(st);
                if (r.OkZ) _v["elev"] = r.Z.ToString("0.###", CultureInfo.InvariantCulture);
                if (r.OkH) _v["height"] = r.H.ToString("0.###", CultureInfo.InvariantCulture);
                Push("host.set", Encode(new Dictionary<string, string> { ["story"] = st, ["elev"] = V("elev"), ["height"] = V("height"), ["_roH"] = r.OkH ? "1" : "0" }));
                SetStatus(r.Message);
            }
            catch (Exception ex) { SetStatus("Lỗi đọc tầng: " + ex.Message); }
        }

        string V(string k) => _v.TryGetValue(k, out var s) ? s : "";

        // ---------- IPanel ----------
        public BuildSettings Read(bool refreshStory = true)
        {
            if (refreshStory && !string.IsNullOrEmpty(V("story"))) LoadStory();
            double D(string k, string f) => PanelCommon.D(V(k), f);
            var s = new BuildSettings
            {
                CadUnitToM = D("unit", "1 đơn vị CAD = m"), SnapTolMm = D("snap", "Gộp điểm"), BeamNameMaxDistMm = V("nameDist") == "" ? 1000 : D("nameDist", "Khoảng cách text tên dầm"), Story = V("story"), StoryElevation = PanelCommon.DOrNaN(V("elev")), StoryHeight = D("height", "Cao tầng H"),
                ConcreteColumn = V("matCol"), ConcreteWall = V("matWall"), ConcreteBeamSlab = V("matBeam"),
                ColumnB = D("colB", "Cột b"), ColumnH = D("colH", "Cột h"), WallT = D("wall", "Vách dày"), BeamB = D("beamB", "Dầm b"), BeamH = D("beamH", "Dầm h"), SlabT = D("slab", "Sàn dày"),
                ColumnSizeFromCad = B("fromCad"), PointSpring = V("spring"),
                LoadPattern = V("pat").Trim(), LoadMode = (LoadMode)Math.Max(0, new[] { "Add", "Replace", "Delete" }.ToList().IndexOf(V("mode"))),
                LoadValue = D("val", "Giá trị tải"), LoadHeight = D("loadH", "Chiều cao tải"), LoadFactor = D("fac", "Hệ số"),
                AutoPush = B("auto"), DeleteInEtabs = B("del"), AutoNew = B("new"),
                SyncColumn = B("kCol"), SyncWall = B("kWall"), SyncBeam = B("kBeam"), SyncSlab = B("kSlab"), SyncSpring = B("kSpring"),
                LayerColumn = V("lyCol"), LayerBeam = V("lyBeam"), LayerWall = V("lyWall"), LayerSlab = V("lySlab"), LayerSpring = V("lySpring"),
            };
            if (refreshStory) SettingsStore.Save(s);
            return s;
        }

        void Seed(BuildSettings s)
        {
            string N(double d) => d.ToString(CultureInfo.InvariantCulture); string F(bool b) => b ? "1" : "0";
            var d = new Dictionary<string, string>
            {
                ["unit"] = N(s.CadUnitToM), ["snap"] = N(s.SnapTolMm), ["nameDist"] = N(s.BeamNameMaxDistMm), ["story"] = s.Story ?? "", ["elev"] = double.IsNaN(s.StoryElevation) ? "" : N(s.StoryElevation), ["height"] = N(s.StoryHeight),
                ["matCol"] = s.ConcreteColumn ?? "", ["matWall"] = s.ConcreteWall ?? "", ["matBeam"] = s.ConcreteBeamSlab ?? "", ["spring"] = s.PointSpring ?? "",
                ["colB"] = N(s.ColumnB), ["colH"] = N(s.ColumnH), ["wall"] = N(s.WallT), ["beamB"] = N(s.BeamB), ["beamH"] = N(s.BeamH), ["slab"] = N(s.SlabT),
                ["fromCad"] = F(s.ColumnSizeFromCad), ["pat"] = s.LoadPattern ?? "", ["mode"] = new[] { "Add", "Replace", "Delete" }[(int)s.LoadMode],
                ["val"] = N(s.LoadValue), ["loadH"] = N(s.LoadHeight), ["fac"] = N(s.LoadFactor),
                ["auto"] = F(s.AutoPush), ["del"] = F(s.DeleteInEtabs), ["new"] = F(s.AutoNew), ["zoom"] = "1",
                ["kCol"] = F(s.SyncColumn), ["kWall"] = F(s.SyncWall), ["kBeam"] = F(s.SyncBeam), ["kSlab"] = F(s.SyncSlab), ["kSpring"] = F(s.SyncSpring),
                ["lyCol"] = s.LayerColumn ?? "", ["lyBeam"] = s.LayerBeam ?? "", ["lyWall"] = s.LayerWall ?? "", ["lySlab"] = s.LayerSlab ?? "", ["lySpring"] = s.LayerSpring ?? "",
            };
            foreach (var kv in d) _v[kv.Key] = kv.Value;
        }

        public void SetStatus(string text) => Push("host.status", text);
        public void SetHeartbeat(string text) => Push("host.hb", text);
        public void FillLayers(IEnumerable<string> layers) => Push("host.layers", string.Join("\n", layers.OrderBy(x => x, StringComparer.OrdinalIgnoreCase)));
    }
}
