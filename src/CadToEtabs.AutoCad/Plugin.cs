using System;
using System.Collections.Generic;
using System.IO;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Runtime;
using Autodesk.AutoCAD.Windows;
using CadToEtabs.Core;
using Exception = System.Exception;

[assembly: CommandClass(typeof(CadToEtabs.AutoCad.Plugin))]
[assembly: ExtensionApplication(typeof(CadToEtabs.AutoCad.Plugin))]

namespace CadToEtabs.AutoCad
{
    public class Plugin : IExtensionApplication
    {
        static PaletteSet _palette;
        static Panel _panel;
        static EtabsComGateway _gw;
        static readonly List<string> _log = new List<string>();

        public void Initialize()
        {
            ComInterop.Log = s => _log.Add(DateTime.Now.ToString("HH:mm:ss ") + s);
            Msg("CAD → ETABS đã nạp. Gõ CETABS để mở bảng điều khiển.");
        }
        public void Terminate() { }

        public static EtabsComGateway Gateway() => _gw ??= new EtabsComGateway();
        static Editor Ed => Application.DocumentManager.MdiActiveDocument.Editor;
        static void Msg(string s) { try { Ed.WriteMessage("\n" + s + "\n"); } catch { } }

        [CommandMethod("CETABS")]
        public void ShowPanel()
        {
            if (_palette == null)
            {
                _panel = new Panel();
                _palette = new PaletteSet("CAD → ETABS") { Size = new System.Drawing.Size(340, 780), DockEnabled = DockSides.Left | DockSides.Right };
                _palette.Add("Dựng mô hình", _panel);
            }
            _palette.Visible = true;
        }

        // ---------- lệnh gán ----------
        [CommandMethod("CE_COT")] public void Cot() => Run("Chọn cột (polyline kín / hình tròn / block)", "LWPOLYLINE,CIRCLE,INSERT,POINT", (b, e) => b.AssignColumns(e));
        [CommandMethod("CE_VACH")] public void Vach() => Run("Chọn đường vách (line / polyline)", "LINE,LWPOLYLINE,ARC", (b, e) => b.AssignWalls(e));
        [CommandMethod("CE_DAM")] public void Dam() => Run("Chọn đường dầm (line / polyline)", "LINE,LWPOLYLINE,ARC", (b, e) => b.AssignBeams(e));
        [CommandMethod("CE_SAN")] public void San() => Run("Chọn biên sàn (polyline kín)", "LWPOLYLINE", (b, e) => b.AssignSlabs(e));
        [CommandMethod("CE_LOXO")] public void Loxo() => Run("Chọn điểm đặt lò xo (point / circle / block / polyline kín)", "POINT,CIRCLE,INSERT,LWPOLYLINE", (b, e) => b.AssignPointSprings(e));
        [CommandMethod("CE_TAI")] public void Tai() => Run("Chọn đường dầm cần gán tải", "LINE,LWPOLYLINE", (b, e) => b.AssignFrameLoads(e));

        /// <summary>Ghi nhật ký các lời gọi ETABS API ra file để gửi lại khi cần chẩn đoán.</summary>
        [CommandMethod("CE_THAMDO")]
        public void Probe()
        {
            try
            {
                var g = Gateway(); var model = g.Connect();
                Msg($"Kết nối ETABS: {model}; tầng: {string.Join(", ", g.GetStories())}; vật liệu: {string.Join(", ", g.GetMaterials())}");
            }
            catch (Exception ex) { Msg("Lỗi: " + ex.Message); }
            var path = Path.Combine(Path.GetTempPath(), "CadToEtabs-nhatky.txt");
            File.WriteAllLines(path, _log);
            Msg("Nhật ký: " + path);
        }

        void Run(string prompt, string filterTypes, Func<ModelBuilder, List<CadEntity>, BuildResult> action)
        {
            if (_panel == null) ShowPanel();
            var doc = Application.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
            try
            {
                var settings = _panel.Read();
                var opts = new PromptSelectionOptions { MessageForAdding = "\n" + prompt + ": " };
                var res = ed.GetSelection(opts, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, filterTypes) }));
                if (res.Status != PromptStatus.OK) return;

                var warnings = new List<string>();
                List<CadEntity> ents;
                using (var tr = doc.TransactionManager.StartTransaction())
                { ents = EntityReader.Read(tr, res.Value, warnings); tr.Commit(); }

                var g = Gateway(); g.Connect();
                var result = action(new ModelBuilder(g, settings), ents);
                result.Messages.InsertRange(0, new HashSet<string>(warnings));
                _panel.SetStatus(result.ToString()); Msg(result.ToString());
            }
            catch (Exception ex) { _panel?.SetStatus("Lỗi: " + ex.Message); Msg("Lỗi: " + ex.Message); }
        }
    }
}
