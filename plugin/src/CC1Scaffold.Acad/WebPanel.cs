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
        static WebForm? _inst;
        readonly WebView2 _wv = new() { Dock = DockStyle.Fill };

        public static void ShowUi()
        {
            if (_inst != null && !_inst.IsDisposed) { _inst.Show(); _inst.Activate(); return; }
            var dir = Library.FindUiDir();
            if (dir == null) { Palette.Show(); AcApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\nKhong thay thu muc giao dien 'ui' - dung bang CC1PAL.\n"); return; }
            _inst = new WebForm(dir);
            AcApp.ShowModelessDialog(_inst);
        }

        WebForm(string uiDir)
        {
            Text = "CC1 Scaffold"; Size = new Size(1100, 760); StartPosition = FormStartPosition.CenterScreen; ShowInTaskbar = false;
            Controls.Add(_wv);
            Load += async (_, _) => await InitAsync(uiDir);
        }

        async System.Threading.Tasks.Task InitAsync(string uiDir)
        {
            try
            {
                var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CC1Scaffold", "webview2");
                var env = await CoreWebView2Environment.CreateAsync(null, data);
                await _wv.EnsureCoreWebView2Async(env);
                var c = _wv.CoreWebView2;
                c.SetVirtualHostNameToFolderMapping("cc1.local", uiDir, CoreWebView2HostResourceAccessKind.Allow);
                c.Settings.AreDevToolsEnabled = true; c.Settings.IsStatusBarEnabled = false;
                c.WebMessageReceived += OnMessage;
                c.Navigate("https://cc1.local/index.html");
            }
            catch (Exception ex)
            {
                AcApp.DocumentManager.MdiActiveDocument?.Editor.WriteMessage("\nKhong mo duoc WebView2 (" + ex.Message + ") - chuyen sang bang CC1PAL. Cai WebView2 Runtime tu microsoft.com/edge/webview2 neu thieu.\n");
                Close(); Palette.Show();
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
            try
            {
                var m = JsonNode.Parse(e.WebMessageAsJson)!;
                switch ((string?)m["type"])
                {
                    case "ready": _wv.CoreWebView2.PostWebMessageAsJson(InitJson()); break;
                    case "compute":
                        var r = JsonNode.Parse(SectionUi.Handle(m["params"]!.ToJsonString()))!.AsObject();
                        r["type"] = "preview"; _wv.CoreWebView2.PostWebMessageAsJson(r.ToJsonString()); break;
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
