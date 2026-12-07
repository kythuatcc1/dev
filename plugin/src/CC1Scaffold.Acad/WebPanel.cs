using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Windows.Forms;
using CC1Scaffold.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

namespace CC1Scaffold.Acad
{
    /// <summary>Cua so rieng chua giao dien HTML (WebView2).</summary>
    public class WebForm : Form
    {
        static WebForm? _inst, _inst2;
        readonly string _page;
        static string RowsFile => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CC1Scaffold", "rows.json");
        readonly WebView2 _wv = new() { Dock = DockStyle.Fill };

        public static void ShowTable()
        {
            if (_inst2 != null && !_inst2.IsDisposed) { _inst2.Show(); _inst2.Activate(); return; }
            var dir = Library.FindUiDir();
            if (dir == null) { AcApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\nKhong thay thu muc giao dien 'ui'.\n"); return; }
            _inst2 = new WebForm(dir, "sections.html", "CC1 | Bang mat cat", new Size(1350, 820));
            AcApp.ShowModelessDialog(_inst2);
        }

        public static void ShowUi()
        {
            if (_inst != null && !_inst.IsDisposed) { _inst.Show(); _inst.Activate(); return; }
            var dir = Library.FindUiDir();
            if (dir == null) { Palette.Show(); AcApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\nKhong thay thu muc giao dien 'ui' - dung bang CC1PAL.\n"); return; }
            _inst = new WebForm(dir, "index.html", "CC1 Scaffold", new Size(1100, 760));
            AcApp.ShowModelessDialog(_inst);
        }

        WebForm(string uiDir, string page, string title, Size size)
        {
            _page = page; Text = title; Size = size; StartPosition = FormStartPosition.CenterScreen; ShowInTaskbar = false;
            Controls.Add(_wv);
            Shown += async (_, _) => await InitAsync(uiDir);
            FormClosed += (_, _) => { if (ReferenceEquals(_inst, this)) _inst = null; if (ReferenceEquals(_inst2, this)) _inst2 = null; };
        }

        async System.Threading.Tasks.Task InitAsync(string uiDir)
        {
            try
            {
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CC1Scaffold", "webview2");
                var env = await CoreWebView2Environment.CreateAsync(null, data);
                if (IsDisposed || _wv.IsDisposed) return;
                await _wv.EnsureCoreWebView2Async(env);
                if (IsDisposed || _wv.IsDisposed) return;
                var c = _wv.CoreWebView2;
                c.SetVirtualHostNameToFolderMapping("cc1.local", uiDir, CoreWebView2HostResourceAccessKind.Allow);
                c.Settings.AreDevToolsEnabled = true; c.Settings.IsStatusBarEnabled = false;
                c.WebMessageReceived += OnMessage;
                c.Navigate("https://cc1.local/" + _page);
            }
            catch (Exception ex)
            {
                AcApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\nKhong mo duoc WebView2 (" + ex.Message + ") - chuyen sang bang CC1PAL. Cai WebView2 Runtime tu microsoft.com/edge/webview2 neu thieu.\n");
                if (!IsDisposed) BeginInvoke(new Action(() => { try { Close(); } catch { } }));
                Palette.Show();
            }
        }

        static string InitJson()
        {
            var sp = SpanParser.Parse(Settings.Spans, out _);
            bool uni = sp.Count > 0 && sp.All(x => x == sp[0]) && (sp[0] == 600 || sp[0] == 900 || sp[0] == 1200);
            var o = new JsonObject
            {
                ["step"] = uni ? sp[0] : 1200, ["count"] = uni ? sp.Count : 4, ["custom"] = uni ? "" : Settings.Spans,
                ["soffit"] = Settings.SoffitHeight, ["slab"] = Settings.SlabThickness, ["ply"] = Settings.PlyThickness,
                ["pw"] = Settings.PrimaryW, ["ph"] = Settings.PrimaryH, ["sw"] = Settings.SecondaryW, ["sh"] = Settings.SecondaryH,
                ["ss"] = Settings.SecondarySpacing, ["ledgerStep"] = Settings.MaxLedgerStep, ["perp"] = Settings.PrimaryPerpendicular,
            };
            return new JsonObject { ["type"] = "init", ["params"] = o }.ToJsonString();
        }

        void OnMessage(object? s, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (IsDisposed || _wv.IsDisposed || _wv.CoreWebView2 == null) return;
            try
            {
                var m = JsonNode.Parse(e.WebMessageAsJson)!;
                switch ((string?)m["type"])
                {
                    case "ready":
                        if (_page == "sections.html")
                        {
                            var rows = File.Exists(RowsFile) ? File.ReadAllText(RowsFile) : "[]";
                            _wv.CoreWebView2.PostWebMessageAsJson("{\"type\":\"init\",\"rows\":" + rows + "}");
                        }
                        else _wv.CoreWebView2.PostWebMessageAsJson(InitJson());
                        break;
                    case "save":
                        Directory.CreateDirectory(Path.GetDirectoryName(RowsFile)!);
                        File.WriteAllText(RowsFile, m["rows"]!.ToJsonString()); break;
                    case "draw":
                        {
                            Settings.PendingRows.Clear();
                            foreach (var row in m["rows"]!.AsArray())
                            {
                                if (row == null || row["checked"]?.GetValue<bool>() != true) continue;
                                using var jd = JsonDocument.Parse(row["params"]!.ToJsonString());
                                Settings.PendingRows.Add(((string?)row["name"] ?? "MC", UiParams.FromJson(jd.RootElement)));
                            }
                            Settings.RowGap = m["gap"]?.GetValue<double>() ?? 1500; Settings.RowVertical = m["vertical"]?.GetValue<bool>() ?? false;
                            var dc = AcApp.DocumentManager.MdiActiveDocument;
                            if (dc != null) { dc.SendStringToExecute("CC1BANGVE ", true, false, false); try { AcApp.MainWindow.Focus(); } catch { } }
                            break;
                        }
                    case "compute":
                        var r = JsonNode.Parse(SectionUi.Handle(m["params"]!.ToJsonString()))!.AsObject();
                        r["type"] = "preview"; if (m["id"] != null) r["id"] = m["id"]!.DeepClone(); _wv.CoreWebView2.PostWebMessageAsJson(r.ToJsonString()); break;
                    case "run":
                        using (var d = JsonDocument.Parse(m["params"]!.ToJsonString())) Settings.ApplyFrom(UiParams.FromJson(d.RootElement));
                        var cmd = (string?)m["cmd"];
                        var doc = AcApp.DocumentManager.MdiActiveDocument;
                        if (doc != null && cmd != null && cmd.StartsWith("CC1") && cmd.All(char.IsLetterOrDigit))
                        {
                            doc.SendStringToExecute(cmd + " ", true, false, false);
                            try { AcApp.MainWindow.Focus(); } catch { }
                        }
                        break;
                }
            }
            catch (Exception ex) { AcApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\nLoi giao dien: " + ex.Message + "\n"); }
        }
    }
}
