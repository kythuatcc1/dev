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
        static IPanel _panel;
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

        public static EtabsComGateway Gateway()
        {
            _gw ??= new EtabsComGateway();
            if (_panel != null)
            {
                _gw.ZoomAfterRefresh = _panel.ZoomEtabs;
                try { Snapper.DefaultTolM = Math.Max(0, _panel.Read(false).SnapTolMm) / 1000; } catch { }
            }
            return _gw;
        }
        static Editor Ed => Application.DocumentManager.MdiActiveDocument.Editor;
        static void Msg(string s) { try { Ed.WriteMessage("\n" + s + "\n"); } catch { } }

        [CommandMethod("CETABS")] public void ShowPanel() => EnsurePanel(LoadUi());
#if !WEBONLY
        [CommandMethod("CETABS_WPF")] public void ShowWpf() => EnsurePanel("wpf");
        [CommandMethod("CETABS_CU")] public void ShowOld() => EnsurePanel("old");
#endif
        [CommandMethod("CETABS_WEB")] public void ShowWeb() => EnsurePanel("web");

        static string _ui;
        static string UiFile => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "CadToEtabs", "ui.txt");
        static string LoadUi() { try { var t = File.ReadAllText(UiFile).Trim(); if (t == "wpf" || t == "web" || t == "old") return t; } catch { } return "wpf"; }
        static void SaveUi(string m) { try { Directory.CreateDirectory(Path.GetDirectoryName(UiFile)); File.WriteAllText(UiFile, m); } catch { } }

        static void EnsurePanel(string mode = null)
        {
            mode ??= LoadUi();
            if (_palette != null && _ui != mode)
            {
                try { _palette.Visible = false; _palette.Dispose(); } catch { }
                _palette = null; _panel = null;
            }
            if (_palette == null)
            {
                _palette = new PaletteSet("CAD → ETABS") { Size = new System.Drawing.Size(mode == "old" ? 340 : 420, mode == "old" ? 900 : 780), DockEnabled = DockSides.Left | DockSides.Right };
                try
                {
#if WEBONLY
                    mode = "web";
                    var w = new WebPanel(); _panel = w; _palette.Add("Dựng mô hình", w);
                    _ui = mode;
                }
                catch (Exception ex)
                {
                    try { _palette.Dispose(); } catch { }
                    _palette = null; _panel = null;
                    Msg("Không mở được bảng WebView2: " + ex.Message);
                    return;
                }
#else
                    if (mode == "web") { var w = new WebPanel(); _panel = w; _palette.Add("Dựng mô hình", w); }
                    else if (mode == "wpf") { var w = new WpfPanel(); _panel = w; _palette.AddVisual("Dựng mô hình", w); }
                    else { var w = new Panel(); _panel = w; _palette.Add("Dựng mô hình", w); }
                    _ui = mode;
                }
                catch (Exception ex)
                {
                    Msg("Không mở được giao diện '" + mode + "': " + ex.Message + " → dùng bảng cũ.");
                    _palette.Dispose(); _palette = new PaletteSet("CAD → ETABS") { Size = new System.Drawing.Size(340, 900), DockEnabled = DockSides.Left | DockSides.Right };
                    var w = new Panel(); _panel = w; _palette.Add("Dựng mô hình", w); _ui = mode = "old";
                }
#endif
                SaveUi(mode);
                _panel.AutoSyncChanged += SetAutoSync;
                if (!_docHooked) { _docHooked = true; Application.DocumentManager.DocumentActivated += (o, e) => { if (_panel != null) { SetAutoSync(_panel.AutoSync || _panel.AutoCreate); try { RefreshLayers(); } catch { } } }; }
                SetAutoSync(_panel.AutoSync || _panel.AutoCreate);
            }
            _palette.Visible = true;
            try { RefreshLayers(); } catch { }
            if (_ui != "old")
            {   // mở dạng cửa sổ nổi đủ rộng để thấy trọn bảng (không bị che / không cuộn ngang); người dùng vẫn có thể neo lại
                try { _palette.Dock = DockSides.None; _palette.Size = new System.Drawing.Size(420, 780); _palette.Location = new System.Drawing.Point(80, 140); } catch { }
            }
        }
        static bool _docHooked;

        // ---------- lệnh gán ----------
        [CommandMethod("CE_COT")] public void Cot() => Assign("Chọn cột (hatch / solid / block / polyline kín / hình tròn)", "LWPOLYLINE,CIRCLE,INSERT,POINT,HATCH,SOLID", (b, e) => b.AssignColumns(e));
        [CommandMethod("CE_VACH")] public void Vach() => Assign("Chọn vách (hatch / solid / block / polyline kín hoặc line tim)", "LINE,LWPOLYLINE,ARC,HATCH,SOLID,INSERT", (b, e) => b.AssignWalls(e));
        [CommandMethod("CE_DAM")] public void Dam() => Assign("Chọn đường dầm (line / polyline)", "LINE,LWPOLYLINE,ARC", (b, e) => b.AssignBeams(e));
        [CommandMethod("CE_SAN")] public void San() => Assign("Chọn biên sàn (polyline kín)", "LWPOLYLINE", (b, e) => b.AssignSlabs(e));
        [CommandMethod("CE_LOXO")] public void Loxo() => Assign("Chọn điểm đặt lò xo (point / circle / block / polyline kín)", "POINT,CIRCLE,INSERT,LWPOLYLINE,HATCH,SOLID", (b, e) => b.AssignPointSprings(e));
        [CommandMethod("CE_TAI")] public void Tai() => Assign("Chọn đường dầm cần gán tải", "LINE,LWPOLYLINE", (b, e) => b.AssignFrameLoads(e), noLink: true);

        // ---------- đồng bộ ----------
        [CommandMethod("CE_DONGBO")] public void Dongbo() => Sync(SyncMode.Both);
        [CommandMethod("CE_DAY")] public void Day() => Sync(SyncMode.CadToEtabs);
        [CommandMethod("CE_LAY")] public void Lay() => Sync(SyncMode.EtabsToCad);

        /// <summary>Tìm các chỗ hai dầm trong ETABS đáng lẽ nối nhau nhưng bị lệch số thập phân hoặc chạm giữa nhịp.</summary>
        [CommandMethod("CE_NOIDAM")]
        public void NoiDam()
        {
            Guard(() =>
            {
                var s = _panel.Read(); var g = Gateway(); g.Connect();
                double elev = s.StoryElevation;
                if (double.IsNaN(elev) && !g.TryGetStoryElevation(s.Story, out elev)) throw new InvalidOperationException("Chưa chọn tầng / cao độ.");
                double tol = Math.Max(5, s.SnapTolMm * 5) / 1000;
                var issues = JointChecker.Check(g.GetFrames(), elev, tol);
                if (issues.Count == 0) { Report($"Kiểm tra nối dầm tầng {s.Story}: không thấy chỗ lệch nào (dung sai {tol * 1000:0.#} mm)."); return; }
                var sb = new System.Text.StringBuilder($"Kiểm tra nối dầm tầng {s.Story}: {issues.Count} chỗ cần xem (dung sai {tol * 1000:0.#} mm)\n");
                foreach (var i in issues.Take(20)) sb.AppendLine("  • " + i);
                if (issues.Count > 20) sb.AppendLine($"  … và {issues.Count - 20} chỗ nữa");
                sb.AppendLine("Cách xử lý: (1) tăng ô \"Gộp điểm\" rồi chạy lại CE_DAY; (2) trong ETABS: Edit > Edit Points > Merge Points, hoặc chọn dầm > Edit > Edit Lines > Divide Frames (chia tại giao điểm).");
                Report(sb.ToString());
            });
        }

        // ---------- tên dầm theo bản vẽ CAD ----------
        static Func<Link, bool> StoryFilter(LinkStore store, string story)
        {
            if (string.IsNullOrEmpty(story) || !store.ByHandle.Values.Any(l => l.Kind == PartKind.Beam && l.Ctx.Story == story)) return null;
            return l => l.Ctx.Story == story;
        }

        static BeamLabelText ReadText(Entity ent)
        {
            string txt; double ang; Autodesk.AutoCAD.Geometry.Point3d pos;
            switch (ent)
            {
                case DBText t: txt = t.TextString; ang = t.Rotation; pos = t.Position; break;
                case MText m: txt = m.Text; ang = m.Rotation; pos = m.Location; break;
                default: return null;
            }
            try { var ex = ent.GeometricExtents; pos = new Autodesk.AutoCAD.Geometry.Point3d((ex.MinPoint.X + ex.MaxPoint.X) / 2, (ex.MinPoint.Y + ex.MaxPoint.Y) / 2, 0); } catch { }
            return new BeamLabelText { Text = txt, AngleRad = ang, Center = new Pt2(pos.X, pos.Y), Id = ent.Handle.ToString() };
        }

        /// <summary>Chọn các text tên dầm (đặt song song cạnh dầm) → gán tên cho dầm ETABS đã liên kết → đưa vào ETABS (group CAD-tên).</summary>
        [CommandMethod("CE_TENDAM")]
        public void TenDam()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
                var s = _panel.Read(false);
                var store = LinkStorage.Load(db);
                var filter = StoryFilter(store, s.Story);
                var beams = BeamNaming.FromLinks(store, filter);
                if (beams.Count == 0) { Report("Chưa có dầm nào liên kết với ETABS. Nhập dầm từ ETABS (CE_NHAP) hoặc dựng dầm trước."); return; }

                var opts = new PromptSelectionOptions { MessageForAdding = "\nChọn các text tên dầm (quét cả mặt bằng được, chỉ lấy TEXT/MTEXT): " };
                var res = ed.GetSelection(opts, new SelectionFilter(new[] { new TypedValue((int)DxfCode.Start, "TEXT,MTEXT") }));
                if (res.Status != PromptStatus.OK) return;
                var texts = new List<BeamLabelText>();
                using (var tr = db.TransactionManager.StartTransaction())
                {
                    foreach (var id in res.Value.GetObjectIds()) { var t = ReadText((Entity)tr.GetObject(id, OpenMode.ForRead)); if (t != null) texts.Add(t); }
                    tr.Commit();
                }
                double k = s.CadUnitToM > 0 ? s.CadUnitToM : 0.001;
                var r = BeamNamer.Assign(beams, texts, s.BeamNameMaxDistMm / 1000 / k, 10, Math.Max(1e-3, s.SnapTolMm / 1000) / k);
                BeamNaming.ApplyToLinks(store, beams);
                using (doc.LockDocument()) LinkStorage.Save(db, store);

                var msg = new List<string>
                {
                    $"Tên dầm: {beams.Count - r.Unnamed.Count}/{beams.Count} nhịp đã có tên ({r.Direct} nhịp có text cạnh, {r.Propagated} nhịp theo dầm liên tục).",
                };
                if (r.Unmatched.Count > 0) msg.Add($"{r.Unmatched.Count} text không gán được (không song song / quá {s.BeamNameMaxDistMm:0} mm / trùng nhịp): " + string.Join(", ", r.Unmatched.Take(15).Select(t => BeamNamer.Clean(t.Text))));
                if (r.Ambiguous.Count > 0) msg.Add($"{r.Ambiguous.Count} text nằm cách đều 2 dầm, kiểm tra lại: " + string.Join(", ", r.Ambiguous.Take(10).Select(a => BeamNamer.Clean(a.text.Text))));
                try
                {
                    var g = Gateway(); g.Connect();
                    var gm = new List<string>();
                    int n = BeamNaming.PushGroups(g, store, filter, gm); g.Refresh();
                    msg.Add($"Đã đưa tên vào ETABS: {n} thanh trong các group \"{BeamNamer.GroupPrefix}<tên>\"."); msg.AddRange(gm.Take(5));
                }
                catch (Exception ex) { msg.Add("Chưa đưa sang ETABS (" + ex.Message + "). Mở ETABS rồi chạy CE_TENDAM_ETABS."); }
                if (r.Unnamed.Count > 0)
                {
                    msg.Add($"{r.Unnamed.Count} nhịp chưa có tên: đã chọn sẵn trên bản vẽ để xem.");
                    var ids = new List<ObjectId>();
                    foreach (var h in r.Unnamed.Select(b => b.Key.Substring(0, b.Key.LastIndexOf('#'))).Distinct())
                        if (long.TryParse(h, System.Globalization.NumberStyles.HexNumber, null, out var hv) && db.TryGetObjectId(new Handle(hv), out var oid) && !oid.IsErased) ids.Add(oid);
                    try { ed.SetImpliedSelection(ids.ToArray()); } catch { }
                }
                Report(string.Join("\n", msg));
            });
        }

        /// <summary>Đưa tên dầm CAD (đã gán) vào ETABS: mỗi thanh nằm trong group "CAD-&lt;tên&gt;".</summary>
        [CommandMethod("CE_TENDAM_ETABS")]
        public void TenDamEtabs()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument;
                var store = LinkStorage.Load(doc.Database);
                var g = Gateway(); g.Connect(); var msgs = new List<string>();
                int n = BeamNaming.PushGroups(g, store, null, msgs); g.Refresh();
                Report($"Đã đưa tên dầm CAD vào ETABS: {n} thanh (group \"{BeamNamer.GroupPrefix}<tên>\")." + (msgs.Count > 0 ? "\n" + string.Join("\n", msgs.Take(10)) : ""));
            });
        }

        const string LabelApp = "CE_TENDAM";
        static double _labelHeightMm = 250;

        /// <summary>
        /// ETABS → CAD: lấy tên dầm từ group "CAD-&lt;tên&gt;" trong ETABS gán cho dầm đã liên kết (đánh lại Nhịp / STT),
        /// tuỳ chọn ghi text lên bản vẽ: tên CAD (1 text cho mỗi dầm liên tục) hoặc Label ETABS (1 text mỗi nhịp).
        /// Chạy lại thì text cũ do lệnh này tạo (cùng loại, cùng các dầm) được xoá và ghi lại.
        /// </summary>
        [CommandMethod("CE_TENDAM_LAY")]
        public void TenDamLay()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument; var ed = doc.Editor; var db = doc.Database;
                var s = _panel.Read(false);
                var store = LinkStorage.Load(db);
                var filter = StoryFilter(store, s.Story);
                if (BeamNaming.FromLinks(store, filter).Count == 0) { Report("Chưa có dầm nào liên kết với ETABS. Nhập dầm từ ETABS (CE_NHAP) hoặc dựng dầm trước."); return; }
                var g = Gateway(); g.Connect();

                var pk = new PromptKeywordOptions("\nGhi lên bản vẽ [TenCAD/LabelETABS/Khong] <TenCAD>: ") { AllowNone = true };
                pk.Keywords.Add("TenCAD"); pk.Keywords.Add("LabelETABS"); pk.Keywords.Add("Khong"); pk.Keywords.Default = "TenCAD";
                var kr = ed.GetKeywords(pk);
                if (kr.Status != PromptStatus.OK && kr.Status != PromptStatus.None) return;
                string mode = kr.Status == PromptStatus.OK && !string.IsNullOrEmpty(kr.StringResult) ? kr.StringResult : "TenCAD";
                double k = s.CadUnitToM > 0 ? s.CadUnitToM : 0.001;
                double h = 0;
                if (mode != "Khong")
                {
                    var pd = new PromptDoubleOptions($"\nChiều cao chữ (mm) <{_labelHeightMm:0}>: ") { AllowNone = true, AllowNegative = false, AllowZero = false };
                    var dr = ed.GetDouble(pd);
                    if (dr.Status == PromptStatus.Cancel) return;
                    if (dr.Status == PromptStatus.OK) _labelHeightMm = dr.Value;
                    h = _labelHeightMm / 1000 / k;
                }
                double nodeTol = Math.Max(1e-3, s.SnapTolMm / 1000) / k;
                var beams = BeamNaming.PullGroups(g, store, filter, nodeTol, out int got, out int miss);
                int drawn = 0;
                using (doc.LockDocument())
                {
                    LinkStorage.Save(db, store);
                    if (mode != "Khong")
                    {
                        List<(string text, Pt2 at, double ang, string key)> items;
                        if (mode == "TenCAD")
                            items = BeamNamer.RunLabels(beams, h * 0.5, nodeTol).Select(x => (x.name, x.at, x.angleRad, x.first.Key)).ToList();
                        else
                            items = BeamNaming.Labels(g, store, filter).Select(x =>
                            {
                                var (a, b) = BeamNamer.Oriented(x.beam.A, x.beam.B);
                                var at = BeamNamer.Offset(a, b, 0.5, h * 0.5, out var ang);
                                return (x.label, at, ang, x.beam.Key);
                            }).ToList();
                        drawn = DrawLabels(db, items, mode, h, new HashSet<string>(beams.Select(b => b.Key)));
                    }
                }
                var named = beams.Count(b => !string.IsNullOrEmpty(b.Name));
                var msg = new List<string>
                {
                    $"Lấy tên từ ETABS: {got}/{beams.Count} nhịp có group \"{BeamNamer.GroupPrefix}<tên>\"" + (miss > 0 ? $", {miss} nhịp không có (giữ tên đang có)" : "") + ".",
                    $"Đã có tên: {named}/{beams.Count} nhịp; đã đánh lại Nhịp / STT.",
                };
                if (mode == "TenCAD") msg.Add($"Đã ghi {drawn} text tên dầm (layer CE-TENDAM, cao {_labelHeightMm:0} mm).");
                if (mode == "LabelETABS") msg.Add($"Đã ghi {drawn} text Label ETABS (layer CE-LABEL-ETABS, cao {_labelHeightMm:0} mm).");
                if (got == 0) msg.Add("ETABS chưa có group CAD-: gán tên trong CAD (CE_TENDAM) hoặc nạp từ Excel (CE_NHAPTEN) trước.");
                Report(string.Join("\n", msg));
            });
        }

        /// <summary>Ghi text song song dầm; xoá text cũ (XData CE_TENDAM) cùng loại thuộc các dầm đang xét.</summary>
        static int DrawLabels(Database db, List<(string text, Pt2 at, double ang, string key)> items, string mode, double height, HashSet<string> keys)
        {
            string layer = mode == "TenCAD" ? "CE-TENDAM" : "CE-LABEL-ETABS";
            short color = (short)(mode == "TenCAD" ? 2 : 3);
            int n = 0;
            using (var tr = db.TransactionManager.StartTransaction())
            {
                var rat = (RegAppTable)tr.GetObject(db.RegAppTableId, OpenMode.ForRead);
                if (!rat.Has(LabelApp))
                {
                    rat.UpgradeOpen();
                    var ra = new RegAppTableRecord { Name = LabelApp };
                    rat.Add(ra); tr.AddNewlyCreatedDBObject(ra, true);
                }
                var lt = (LayerTable)tr.GetObject(db.LayerTableId, OpenMode.ForRead);
                if (!lt.Has(layer))
                {
                    lt.UpgradeOpen();
                    var lr = new LayerTableRecord { Name = layer, Color = Autodesk.AutoCAD.Colors.Color.FromColorIndex(Autodesk.AutoCAD.Colors.ColorMethod.ByAci, color) };
                    lt.Add(lr); tr.AddNewlyCreatedDBObject(lr, true);
                }
                var ms = (BlockTableRecord)tr.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db), OpenMode.ForWrite);
                var txtClass = RXObject.GetClass(typeof(DBText));
                foreach (ObjectId id in ms)
                {
                    if (id.IsErased || !id.ObjectClass.IsDerivedFrom(txtClass)) continue;
                    var t = (DBText)tr.GetObject(id, OpenMode.ForRead);
                    var rb = t.GetXDataForApplication(LabelApp);
                    if (rb == null) continue;
                    var v = rb.AsArray();
                    if (v.Length >= 3 && (string)v[1].Value == mode && keys.Contains((string)v[2].Value)) { t.UpgradeOpen(); t.Erase(); }
                }
                foreach (var it in items)
                {
                    if (string.IsNullOrWhiteSpace(it.text)) continue;
                    var p = new Autodesk.AutoCAD.Geometry.Point3d(it.at.X, it.at.Y, 0);
                    var t = new DBText
                    {
                        TextString = it.text, Height = height, Rotation = it.ang, Layer = layer, TextStyleId = db.Textstyle,
                        HorizontalMode = TextHorizontalMode.TextCenter, VerticalMode = TextVerticalMode.TextBottom,
                        Position = p, AlignmentPoint = p,
                    };
                    ms.AppendEntity(t); tr.AddNewlyCreatedDBObject(t, true);
                    t.XData = new ResultBuffer(new TypedValue((int)DxfCode.ExtendedDataRegAppName, LabelApp),
                        new TypedValue((int)DxfCode.ExtendedDataAsciiString, mode), new TypedValue((int)DxfCode.ExtendedDataAsciiString, it.key));
                    try { t.AdjustAlignment(db); } catch { }
                    n++;
                }
                tr.Commit();
            }
            return n;
        }

        static string NameCsvPath(Document doc)
        {
            var dwg = doc.Database.Filename; string dir, name;
            if (!string.IsNullOrEmpty(dwg) && File.Exists(dwg)) { dir = Path.GetDirectoryName(dwg); name = Path.GetFileNameWithoutExtension(dwg); }
            else { dir = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments); name = "BanVe"; }
            return Path.Combine(dir, name + "_TenDam.csv");
        }

        /// <summary>Xuất bảng tên dầm (Story, Label, UniqueName, TenDamCAD, STT...) ra CSV mở bằng Excel.</summary>
        [CommandMethod("CE_XUATTEN")]
        public void XuatTen()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument;
                var store = LinkStorage.Load(doc.Database);
                IEtabsGateway g = null;
                try { var gw = Gateway(); gw.Connect(); g = gw; } catch (Exception ex) { Msg("Không nối được ETABS, cột Label sẽ trống: " + ex.Message); }
                var rows = BeamNaming.ExportRows(g, store);
                if (rows.Count == 0) { Report("Chưa có dầm nào liên kết với ETABS."); return; }
                var path = NameCsvPath(doc);
                var lines = new List<string> { BeamNamer.CsvLine(BeamNamer.CsvHeader) };
                lines.AddRange(rows.Select(BeamNamer.CsvLine));
                try { File.WriteAllLines(path, lines, new System.Text.UTF8Encoding(true)); }
                catch (IOException) { path = Path.Combine(Path.GetTempPath(), Path.GetFileName(path)); File.WriteAllLines(path, lines, new System.Text.UTF8Encoding(true)); }
                Report($"Đã xuất {rows.Count} dầm: {path}\nSửa cột TenDamCAD / STT rồi lưu (CSV UTF-8), chạy CE_NHAPTEN để nạp lại.");
                try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(path) { UseShellExecute = true }); } catch { }
            });
        }

        /// <summary>Nạp lại bảng tên dầm đã sửa trong Excel, rồi đưa sang ETABS.</summary>
        [CommandMethod("CE_NHAPTEN")]
        public void NhapTen()
        {
            Guard(() =>
            {
                var doc = Application.DocumentManager.MdiActiveDocument; var ed = doc.Editor;
                var po = new PromptOpenFileOptions("Chọn file CSV tên dầm") { Filter = "CSV (*.csv)|*.csv|Tất cả (*.*)|*.*", InitialFileName = NameCsvPath(doc) };
                var pr = ed.GetFileNameForOpen(po);
                if (pr.Status != PromptStatus.OK) return;
                var bytes = File.ReadAllBytes(pr.StringResult);
                string text;
                try { text = new System.Text.UTF8Encoding(false, true).GetString(bytes); }
                catch { text = System.Text.Encoding.Default.GetString(bytes); }   // Excel lưu CSV thường (ANSI)
                text = text.TrimStart('\uFEFF');
                var rows = text.Replace("\r", "").Split('\n').Where(l => l.Trim().Length > 0).Select(l => (IList<string>)BeamNamer.ParseCsvLine(l)).ToList();
                var store = LinkStorage.Load(doc.Database);
                IEtabsGateway g = null;
                try { var gw = Gateway(); gw.Connect(); g = gw; } catch { }
                var msgs = new List<string>();
                int n = BeamNaming.ImportRows(g, store, rows, msgs);
                using (doc.LockDocument()) LinkStorage.Save(doc.Database, store);
                if (g != null) { int m = BeamNaming.PushGroups(g, store, null, msgs); g.Refresh(); msgs.Insert(0, $"Đã đưa vào ETABS: {m} thanh."); }
                else msgs.Insert(0, "Chưa nối ETABS: mở ETABS rồi chạy CE_TENDAM_ETABS.");
                Report($"Đã nạp tên cho {n} nhịp dầm từ {Path.GetFileName(pr.StringResult)}.\n" + string.Join("\n", msgs.Take(10)));
            });
        }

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
                    var news = Synchronizer.FindNewInEtabs(g, store, s.Story, elev, s.CadUnitToM, s.Allows);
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

        static void RunSync(SyncMode mode, ISet<string> only, bool quiet = false)
        {
            if (_panel == null) throw new InvalidOperationException("Mở bảng điều khiển trước (CETABS).");
            var doc = Application.DocumentManager.MdiActiveDocument; var db = doc.Database;
            using (doc.LockDocument())
            {
                var store = LinkStorage.Load(db);
                if (store.ByHandle.Count == 0 && store.Deleted.Count == 0) { Report("Chưa có đối tượng nào được liên kết (dựng bằng Assign hoặc Nhập từ ETABS trước)."); return; }
                var warnings = new List<string>();
                Dictionary<string, CadEntity> current;
                using (var tr = db.TransactionManager.StartTransaction())
                { current = EntityReader.ReadHandles(db, tr, store.WatchedHandles, warnings); tr.Commit(); }

                var g = Gateway(); g.Connect();
                var rep = Synchronizer.Run(g, store, current, mode, _panel.DeleteInEtabs, only, _panel.Read(false).Allows);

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
                LinkStorage.Save(db, store, defer: quiet); RefreshLinked(store);
                rep.Messages.InsertRange(0, new HashSet<string>(warnings));
                if (!quiet || rep.Pushed + rep.Pulled + rep.DeletedInEtabs + rep.Restored + rep.Conflicts > 0 || rep.Messages.Count > 0) Report(rep.ToString());
            }
        }

        public static void RefreshLayers()
        {
            var doc = Application.DocumentManager.MdiActiveDocument; if (doc == null || _panel == null) return;
            using var tr = doc.Database.TransactionManager.StartTransaction();
            var lt = (LayerTable)tr.GetObject(doc.Database.LayerTableId, OpenMode.ForRead);
            var names = new List<string>();
            foreach (ObjectId id in lt) names.Add(((LayerTableRecord)tr.GetObject(id, OpenMode.ForRead)).Name);
            _panel.FillLayers(names);
        }

        // ---------- đồng bộ tự động CAD → ETABS ----------
        /// <summary>Cập nhật danh sách đối tượng đã liên kết và chụp lại "chữ ký" hình học của chúng.</summary>
        static void RefreshLinked(LinkStore store)
        {
            _linked = new HashSet<string>(store.WatchedHandles);   // gồm cả đối tượng đã xoá (để bắt Undo)
            var doc = Application.DocumentManager.MdiActiveDocument;
            _sig = doc == null ? new Dictionary<string, string>() : TakeSnapshot(doc.Database, _linked);
        }

        static Dictionary<string, string> _sig = new Dictionary<string, string>();

        static string Sig(CadEntity e) => e.Kind + ":" + e.Closed + ":" + Math.Round(e.Radius, 6) + ":" +
            string.Join(";", e.Vertices.Select(v => Math.Round(v.X, 6).ToString(System.Globalization.CultureInfo.InvariantCulture) + "," +
                Math.Round(v.Y, 6).ToString(System.Globalization.CultureInfo.InvariantCulture)));

        static Dictionary<string, string> TakeSnapshot(Database db, ICollection<string> handles)
        {
            var res = new Dictionary<string, string>();
            if (handles.Count == 0) return res;
            using (var tr = db.TransactionManager.StartTransaction())
            {
                foreach (var kv in EntityReader.ReadHandles(db, tr, handles, null)) res[kv.Key] = Sig(kv.Value);
                tr.Commit();
            }
            return res;
        }

        /// <summary>So hình học hiện tại với lần chụp trước: đối tượng liên kết nào đã đổi / bị xoá (không phụ thuộc sự kiện của AutoCAD).</summary>
        static HashSet<string> DetectChanges(Database db)
        {
            var changed = new HashSet<string>();
            var now = TakeSnapshot(db, _linked);
            foreach (var h in _linked)
            {
                bool had = _sig.TryGetValue(h, out var before);
                if (!now.TryGetValue(h, out var cur)) { if (had) changed.Add(h); }      // vừa bị xoá (kể cả do Undo việc vừa vẽ)
                else if (!had || before != cur) changed.Add(h);                           // vừa đổi
            }
            return changed;
        }

        static void SetAutoSync(bool on)
        {
            var doc = Application.DocumentManager.MdiActiveDocument;
            if (_watched != null)
            {
                _watched.Database.ObjectModified -= OnModified; _watched.Database.ObjectErased -= OnErased; _watched.Database.ObjectAppended -= OnAppended;
                _watched.CommandWillStart -= OnWillStart; _watched.CommandEnded -= OnCommandEnded; _watched.CommandCancelled -= OnCommandEnded; _watched = null;
            }
            if (!on || doc == null) return;
            RefreshLinked(LinkStorage.Load(doc.Database));
            _watched = doc;
            doc.Database.ObjectModified += OnModified; doc.Database.ObjectErased += OnErased; doc.Database.ObjectAppended += OnAppended; doc.CommandWillStart += OnWillStart; doc.CommandEnded += OnCommandEnded; doc.CommandCancelled += OnCommandEnded;
            Msg($"Đồng bộ tự động đang bật: theo dõi {_linked.Count} đối tượng đã liên kết (sửa / di chuyển / xoá trong CAD → ETABS cập nhật theo).");
            _panel?.SetStatus($"Tự cập nhật đang bật, theo dõi {_linked.Count} đối tượng đã liên kết.");
        }

        static readonly HashSet<string> _pending = new HashSet<string>();   // đối tượng mới vẽ, chờ tự dựng

        static void Touch(DBObject o)
        {
            if (_busy || o == null) return;
            var h = o.Handle.ToString();
            if (_linked.Contains(h)) { _dirty.Add(h); return; }
            MaybePending(o);
        }

        /// <summary>Đối tượng chưa liên kết nằm trên layer đã ánh xạ → chờ tự dựng cuối lệnh.</summary>
        static void MaybePending(DBObject o)
        {
            if (_busy || _panel == null || !_panel.AutoCreate || !(o is Entity ent) || ent.IsErased) return;
            var h = ent.Handle.ToString();
            if (_linked.Contains(h)) return;
            if (!(o is Line || o is Autodesk.AutoCAD.DatabaseServices.Polyline || o is Circle || o is DBPoint || o is BlockReference || o is Hatch || o is Solid)) return;
            try { var cfg = _panel.Read(false); var kd = cfg.KindForLayer(ent.Layer); if (kd != null && cfg.Allows(kd.Value)) _pending.Add(h); } catch { }
        }

        static void OnAppended(object s, ObjectEventArgs e) => MaybePending(e.DBObject);
        static void OnModified(object s, ObjectEventArgs e) => Touch(e.DBObject);
        static void OnErased(object s, ObjectErasedEventArgs e) { if (e.Erased) Touch(e.DBObject); else MaybePending(e.DBObject); }

        static string _lastEvent = "(chưa có)", _lastResult = "(chưa chạy)";
        static int _checks;
        static bool _queued;

        static readonly HashSet<string> _saveCmds = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        { "QSAVE", "SAVE", "SAVEAS", "SAVEALL", "CLOSE", "CLOSEALL", "QUIT", "EXIT", "WBLOCK", "EXPORT", "PUBLISH", "CE_DONGBO", "CE_DAY", "CE_LAY" };
        /// <summary>Bảng liên kết chỉ ghi vào DWG khi lưu / đóng bản vẽ (ghi giữa chừng làm hỏng Undo).</summary>
        static void OnWillStart(object s, CommandEventArgs e)
        {
            if (!_saveCmds.Contains(e.GlobalCommandName)) return;
            try { LinkStorage.Flush(((Document)s).Database); } catch { }
        }

        static void OnCommandEnded(object s, CommandEventArgs e)
        {
            _lastEvent = $"{DateTime.Now:HH:mm:ss} {e.GlobalCommandName}";
            ComInterop.Log("Sự kiện lệnh kết thúc: " + e.GlobalCommandName);
            if (_busy || _panel == null) return;
            if (e.GlobalCommandName.StartsWith("CE_", StringComparison.OrdinalIgnoreCase)) { _dirty.Clear(); _pending.Clear(); return; }
            // Làm việc khi AutoCAD rảnh (Idle), không làm ngay trong sự kiện lệnh (đang giữ nhóm Undo / khoá tài liệu)
            if (_queued) return;
            _queued = true; Application.Idle += OnIdle;
        }

        static void OnIdle(object s, EventArgs e)
        {
            Application.Idle -= OnIdle; _queued = false;
            if (_busy || _panel == null) return;
            var doc = Application.DocumentManager.MdiActiveDocument; if (doc == null) return;
            try
            {
                using (doc.LockDocument())
                {
                    if (_pending.Count > 0 && _panel.AutoCreate)
                    { var n = new HashSet<string>(_pending); _pending.Clear(); AutoCreate(n); }
                    if (_panel.AutoSync && _linked.Count > 0)
                    {
                        _checks++;
                        var only = DetectChanges(doc.Database);
                        foreach (var h in _dirty) only.Add(h);   // thêm các đối tượng sự kiện đã báo
                        _dirty.Clear();
                        _lastResult = $"{DateTime.Now:HH:mm:ss}: phát hiện {only.Count} thay đổi / {_linked.Count} đối tượng theo dõi";
                        ComInterop.Log("Tự cập nhật: " + _lastResult);
                        _panel.SetHeartbeat($"Tự cập nhật (lần {_checks}) lệnh {_lastEvent}: {only.Count} thay đổi / {_linked.Count} theo dõi");
                        if (only.Count > 0) RunSync(SyncMode.CadToEtabs, only, true);
                    }
                    else _panel.SetHeartbeat($"Tự cập nhật: {(_panel.AutoSync ? "chưa có đối tượng liên kết" : "đang TẮT")} (lệnh {_lastEvent})");
                }
            }
            catch (Exception ex) { _busy = false; _lastResult = "LỖI: " + ex.Message; Report("Tự đồng bộ lỗi: " + ex.Message); }
            _dirty.Clear();
        }

        /// <summary>Kiểm tra tình trạng tự cập nhật (để chẩn đoán nhanh).</summary>
        [CommandMethod("CE_KIEMTRA")]
        public void KiemTra()
        {
            if (_panel == null) EnsurePanel();
            var doc = Application.DocumentManager.MdiActiveDocument;
            Msg($"Tự cập nhật: {(_panel.AutoSync ? "BẬT" : "TẮT")} | xoá theo: {(_panel.DeleteInEtabs ? "BẬT" : "TẮT")} | " +
                $"theo dõi {_linked.Count} đối tượng, chữ ký {_sig.Count} | đang theo dõi bản vẽ: {(_watched != null && _watched == doc ? "đúng" : "KHÔNG (mở lại CETABS)")}\n" +
                $"Lệnh cuối nhận được: {_lastEvent} | Kết quả cuối: {_lastResult}");
        }

        /// <summary>Dựng bên ETABS các đối tượng mới vẽ trên layer đã ánh xạ.</summary>
        static void AutoCreate(ISet<string> handles)
        {
            var doc = Application.DocumentManager.MdiActiveDocument; var db = doc.Database;
            var settings = _panel.Read();
            using (doc.LockDocument())
            {
                var store = LinkStorage.Load(db);
                var warnings = new List<string>();
                Dictionary<string, CadEntity> found;
                using (var tr = db.TransactionManager.StartTransaction())
                { found = EntityReader.ReadHandles(db, tr, handles.Where(h => !store.ByHandle.ContainsKey(h)), warnings); tr.Commit(); }
                var ents = found.Values.Where(x => settings.KindForLayer(x.Layer) != null).ToList();
                if (ents.Count == 0) return;
                var g = Gateway(); g.Connect();
                var result = new ModelBuilder(g, settings).AssignAuto(ents);
                foreach (var l in result.Links) store.ByHandle[l.Handle] = l;
                if (result.Links.Count > 0) { LinkStorage.Save(db, store, defer: true); RefreshLinked(store); }
                result.Messages.InsertRange(0, new HashSet<string>(warnings));
                Report("Tự dựng đối tượng mới vẽ: " + result);
            }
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
