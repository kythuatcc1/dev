using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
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
        static bool _busy;                                       // đang tự sửa bản vẽ → bỏ qua sự kiện
        static readonly HashSet<string> _dirty = new HashSet<string>();
        static HashSet<string> _linked = new HashSet<string>();  // Handle đã liên kết (cho đồng bộ tự động)
        static Document _watched;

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
        public void ShowPanel() => EnsurePanel();

        static void EnsurePanel()
        {
            if (_palette == null)
            {
                _panel = new Panel();
                _panel.AutoSyncChanged += SetAutoSync;
                _palette = new PaletteSet("CAD → ETABS") { Size = new System.Drawing.Size(340, 900), DockEnabled = DockSides.Left | DockSides.Right };
                _palette.Add("Dựng mô hình", _panel);
            }
            _palette.Visible = true;
        }

        // ---------- lệnh gán ----------
        [CommandMethod("CE_COT")] public void Cot() => Assign("Chọn cột (polyline kín / hình tròn / block)", "LWPOLYLINE,CIRCLE,INSERT,POINT", (b, e) => b.AssignColumns(e));
        [CommandMethod("CE_VACH")] public void Vach() => Assign("Chọn đường vách (line / polyline)", "LINE,LWPOLYLINE,ARC", (b, e) => b.AssignWalls(e));
        [CommandMethod("CE_DAM")] public void Dam() => Assign("Chọn đường dầm (line / polyline)", "LINE,LWPOLYLINE,ARC", (b, e) => b.AssignBeams(e));
        [CommandMethod("CE_SAN")] public void San() => Assign("Chọn biên sàn (polyline kín)", "LWPOLYLINE", (b, e) => b.AssignSlabs(e));
        [CommandMethod("CE_LOXO")] public void Loxo() => Assign("Chọn điểm đặt lò xo (point / circle / block / polyline kín)", "POINT,CIRCLE,INSERT,LWPOLYLINE", (b, e) => b.AssignPointSprings(e));
        [CommandMethod("CE_TAI")] public void Tai() => Assign("Chọn đường dầm cần gán tải", "LINE,LWPOLYLINE", (b, e) => b.AssignFrameLoads(e), noLink: true);

        // ---------- đồng bộ ----------
        [CommandMethod("CE_DONGBO")] public void Dongbo() => Sync(SyncMode.Both);
        [CommandMethod("CE_DAY")] public void Day() => Sync(SyncMode.CadToEtabs);
        [CommandMethod("CE_LAY")] public void Lay() => Sync(SyncMode.EtabsToCad);

        /// <summary>Nhập các đối tượng ETABS của tầng đang chọn mà bản vẽ chưa có.</summary>
        [CommandMethod("CE_NHAP")]
        public void Nhap()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument; var s = _panel.Read();
                var g = Gateway(); g.Connect();
                double elev = s.StoryElevation;
                if (double.IsNaN(elev) && !g.TryGetStoryElevation(s.Story, out elev)) throw new InvalidOperationException("Chưa chọn tầng / cao độ.");
                using (doc.LockDocument())
                {
                    var store = LinkStorage.Load(doc.Database);
                    var news = Synchronizer.FindNewInEtabs(g, store, s.Story, elev, s.CadUnitToM);
                    _busy = true;
                    try
                    {
                        using (var tr = doc.TransactionManager.StartTransaction()) { CadWriter.Draw(doc.Database, tr, news, store); tr.Commit(); }
                    }
                    finally { _busy = false; }
                    LinkStorage.Save(doc.Database, store); RefreshLinked(store);
                    Report($"Đã nhập {news.Count} đối tượng từ ETABS (tầng {s.Story}) vào layer ETABS_*.");
                }
            });
        }

        [CommandMethod("CE_XOALK")]
        public void XoaLienKet()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument;
                var res = doc.Editor.GetSelection();
                if (res.Status != PromptStatus.OK) return;
                var store = LinkStorage.Load(doc.Database); int n = 0;
                foreach (var id in res.Value.GetObjectIds()) if (store.ByHandle.Remove(id.Handle.ToString())) n++;
                LinkStorage.Save(doc.Database, store); RefreshLinked(store);
                Report($"Đã xoá {n} liên kết (đối tượng ETABS giữ nguyên).");
            });
        }

        void Sync(SyncMode mode) => Guard(() => RunSync(mode, null));

        static void RunSync(SyncMode mode, ISet<string> only)
        {
            if (_panel == null) throw new InvalidOperationException("Mở bảng điều khiển trước (CETABS).");
            var doc = Application.DocumentManager.MdiActiveDocument; var db = doc.Database;
            using (doc.LockDocument())
            {
                var store = LinkStorage.Load(db);
                if (store.ByHandle.Count == 0) { Report("Chưa có đối tượng nào được liên kết (dựng bằng Assign hoặc Nhập từ ETABS trước)."); return; }
                var warnings = new List<string>();
                Dictionary<string, CadEntity> current;
                using (var tr = db.TransactionManager.StartTransaction())
                { current = EntityReader.ReadHandles(db, tr, store.ByHandle.Keys, warnings); tr.Commit(); }

                var g = Gateway(); g.Connect();
                var rep = Synchronizer.Run(g, store, current, mode, _panel.DeleteInEtabs, only);

                if (rep.Edits.Count > 0)
                {
                    _busy = true;
                    try
                    {
                        using (var tr = db.TransactionManager.StartTransaction())
                        { CadWriter.ApplyEdits(db, tr, rep.Edits, rep.Messages); tr.Commit(); }
                    }
                    finally { _busy = false; }
                }
                LinkStorage.Save(db, store); RefreshLinked(store);
                rep.Messages.InsertRange(0, new HashSet<string>(warnings));
                Report(rep.ToString());
            }
        }

        // ---------- đồng bộ tự động CAD → ETABS ----------
        static void RefreshLinked(LinkStore store) => _linked = new HashSet<string>(store.ByHandle.Keys);

        static void SetAutoSync(bool on)
        {
            var doc = Application.DocumentManager.MdiActiveDocument;
            if (_watched != null)
            {
                _watched.Database.ObjectModified -= OnModified; _watched.Database.ObjectErased -= OnErased;
                _watched.CommandEnded -= OnCommandEnded; _watched = null;
            }
            if (!on || doc == null) return;
            RefreshLinked(LinkStorage.Load(doc.Database));
            _watched = doc;
            doc.Database.ObjectModified += OnModified; doc.Database.ObjectErased += OnErased; doc.CommandEnded += OnCommandEnded;
            Msg("Đã bật tự đẩy CAD → ETABS.");
        }

        static void Touch(DBObject o)
        {
            if (_busy || o == null) return;
            var h = o.Handle.ToString();
            if (_linked.Contains(h)) _dirty.Add(h);
        }
        static void OnModified(object s, ObjectEventArgs e) => Touch(e.DBObject);
        static void OnErased(object s, ObjectErasedEventArgs e) => Touch(e.DBObject);

        static void OnCommandEnded(object s, CommandEventArgs e)
        {
            if (_busy || _dirty.Count == 0 || _panel == null || !_panel.AutoSync) return;
            if (e.GlobalCommandName.StartsWith("CE_", StringComparison.OrdinalIgnoreCase)) { _dirty.Clear(); return; }
            var only = new HashSet<string>(_dirty); _dirty.Clear();
            try { RunSync(SyncMode.CadToEtabs, only); }
            catch (Exception ex) { Report("Tự đồng bộ lỗi: " + ex.Message); }
        }

        // ---------- chung ----------
        static void Report(string text) { _panel?.SetStatus(text); Msg(text); }

        static void Guard(Action a)
        {
            if (_panel == null) EnsurePanel();
            try { a(); }
            catch (Exception ex) { _busy = false; Report("Lỗi: " + ex.Message); }
        }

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

        void Assign(string prompt, string filterTypes, Func<ModelBuilder, List<CadEntity>, BuildResult> action, bool noLink = false)
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
                var settings = _panel.Read();
                var opts = new PromptSelectionOptions { MessageForAdding = "\n" + prompt + ": " };
                var res = ed.GetSelection(opts, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, filterTypes) }));
                if (res.Status != PromptStatus.OK) return;

                var warnings = new List<string>();
                List<CadEntity> ents;
                using (var tr = doc.TransactionManager.StartTransaction())
                { ents = EntityReader.Read(tr, res.Value, warnings); tr.Commit(); }

                var store = LinkStorage.Load(doc.Database);
                if (!noLink)
                {
                    int before = ents.Count;
                    ents = ents.Where(x => !store.ByHandle.ContainsKey(x.Handle)).ToList();
                    if (ents.Count < before) warnings.Add($"Bỏ qua {before - ents.Count} đối tượng đã liên kết với ETABS (dùng Đồng bộ để cập nhật).");
                }

                var g = Gateway(); g.Connect();
                var result = action(new ModelBuilder(g, settings), ents);
                foreach (var l in result.Links) store.ByHandle[l.Handle] = l;
                if (result.Links.Count > 0) { using (doc.LockDocument()) LinkStorage.Save(doc.Database, store); RefreshLinked(store); }
                result.Messages.InsertRange(0, new HashSet<string>(warnings));
                Report(result.ToString());
            });
        }
    }
}
