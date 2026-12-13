using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Windows.Forms;
using CC1Scaffold.Core;
using Label = System.Windows.Forms.Label;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

namespace CC1Scaffold.Acad
{
    /// <summary>Cua so rieng (WinForms) kieu KATA: 4 buoc, bang mat cat, hinh xem truoc.</summary>
    public class SectionsForm : Form
    {
        class Row
        {
            public bool Checked { get; set; } = true;
            public string Name { get; set; } = "MC1";
            public string Spans { get; set; } = "1200*4";
            public string Soffit { get; set; } = "3500";
            public string Slab { get; set; } = "200";
            public string System { get; set; } = "Ringlock";
            public string Cot { get; set; } = "";
            public string Jack { get; set; } = "";
            public string Giang { get; set; } = "";
            public SectionResult? Res; public string? Err;
        }

        static SectionsForm? _inst;
        static string RowsFile => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CC1Scaffold", "rows.json");
        readonly BindingList<Row> rows = new();
        readonly DataGridView grid = new();
        readonly SectionPreview prev = new() { Dock = DockStyle.Fill };
        readonly Label title = new() { Dock = DockStyle.Top, Height = 26, Font = new Font("Segoe UI", 10f, FontStyle.Bold), Padding = new Padding(6, 4, 0, 0) };
        readonly Label info = new() { Dock = DockStyle.Bottom, Height = 54, Padding = new Padding(6, 4, 6, 0), ForeColor = Color.FromArgb(60, 70, 80) };
        readonly Label status = new() { AutoSize = true, ForeColor = Color.DimGray, Margin = new Padding(8, 8, 0, 0) };
        readonly TextBox nName = new() { Text = "MC1", Width = 70 }, nH = new() { Text = "3500", Width = 150 }, nSlab = new() { Text = "200", Width = 50 }, nCustom = new() { Width = 130 };
        readonly ComboBox nStep = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 70 };
        readonly NumericUpDown nCount = new() { Minimum = 1, Maximum = 60, Value = 4, Width = 55 };
        readonly TextBox ply = new() { Text = "18", Width = 44 }, pw = new() { Text = "50", Width = 40 }, ph = new() { Text = "100", Width = 40 },
            sw = new() { Text = "50", Width = 40 }, sh = new() { Text = "100", Width = 40 }, ss = new() { Text = "300", Width = 44 }, gap = new() { Text = "1500", Width = 60 };
        readonly ComboBox ledger = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 70 }, dir = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 80 };
        readonly CheckBox perp = new() { Text = "XG chính ⟂ cắt", Checked = false, AutoSize = true };
        readonly ComboBox nSys = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 90 }, brace = new() { DropDownStyle = ComboBoxStyle.DropDownList, Width = 100 };
        bool busy;

        public static void ShowIt()
        {
            if (_inst != null && !_inst.IsDisposed) { _inst.Show(); _inst.Activate(); return; }
            _inst = new SectionsForm();
            AcApp.ShowModelessDialog(_inst);
        }

        static Label Head(string t) => new Label { Text = t, AutoSize = true, Font = new Font("Segoe UI", 9f, FontStyle.Bold), ForeColor = Color.FromArgb(23, 64, 127), Margin = new Padding(0, 10, 0, 3) };
        static Label Lb(string t) => new Label { Text = t, AutoSize = true, Margin = new Padding(8, 6, 3, 0) };
        static FlowLayoutPanel Flow(params Control[] c)
        {
            var f = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Top, WrapContents = true, BorderStyle = BorderStyle.FixedSingle, Padding = new Padding(4), BackColor = Color.FromArgb(250, 251, 253) };
            f.Controls.AddRange(c); return f;
        }
        static Button Btn(string t, EventHandler h, bool primary = false)
        {
            var b = new Button { Text = t, AutoSize = true, Padding = new Padding(6, 1, 6, 1), Margin = new Padding(3) };
            if (primary) { b.BackColor = Color.FromArgb(31, 95, 191); b.ForeColor = Color.White; b.FlatStyle = FlatStyle.Flat; }
            b.Click += h; return b;
        }

        SectionsForm()
        {
            Text = "CC1 | Bảng mặt cắt giàn giáo"; Size = new Size(1320, 820); StartPosition = FormStartPosition.CenterScreen;
            Font = new Font("Segoe UI", 9f); ShowInTaskbar = false; MinimumSize = new Size(1000, 640);
            nSys.Items.AddRange(new object[] { "Ringlock", "Giáo nêm" }); nSys.SelectedIndex = 0; brace.Items.AddRange(new object[] { "Không", "Mọi nhịp", "Cách 1 nhịp", "Cách 2 nhịp" }); brace.SelectedIndex = 3;
            foreach (var v in new[] { "600", "800", "900", "1200" }) nStep.Items.Add(v); nStep.SelectedItem = "1200";
            foreach (var v in new[] { "500", "1000", "1500", "2000" }) ledger.Items.Add(v); ledger.SelectedItem = "1500";
            dir.Items.AddRange(new object[] { "Ngang", "Dọc" }); dir.SelectedIndex = 0;

            var split = new SplitContainer { Dock = DockStyle.Fill, FixedPanel = FixedPanel.Panel1, SplitterDistance = 650 };
            Controls.Add(split);

            // ---- trai ----
            var left = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true, Padding = new Padding(8, 0, 8, 8) };
            split.Panel1.Controls.Add(left);
            int W = 620;
            void AddL(Control c) { c.Width = W; left.Controls.Add(c); }

            AddL(Head("1  THÊM MẶT CẮT"));
            var f1 = Flow(Lb("Tên"), nName, Lb("Hệ"), nSys, Lb("Bước"), nStep, Lb("Số nhịp"), nCount, Lb("Hoặc dãy tùy ý"), nCustom,
                Lb("Cao độ đáy ván (cách nhau dấu phẩy)"), nH, Lb("Sàn"), nSlab);
            var b1 = Btn("+ Thêm", (_, _) => AddRows(), true); var b2 = Btn("Nhân bản dòng chọn", (_, _) => Dup());
            var b3 = Btn("Xóa đã chọn", (_, _) => DelSel()); var b4 = Btn("Xóa hết", (_, _) => { rows.Clear(); Changed(); });
            f1.Controls.AddRange(new Control[] { b1, b2, b3, b4 }); AddL(f1);

            AddL(Head("2  THÔNG SỐ CHUNG (cốp pha, giằng)"));
            AddL(Flow(Lb("Dày ván"), ply, Lb("XG chính r×c"), pw, ph, Lb("XG phụ r×c"), sw, sh, Lb("bước"), ss,
                Lb("Giằng cách tầng"), ledger, Lb("Giằng chéo"), brace, perp));

            AddL(Head("3  KIỂM TRA VÀ CHỈNH SỬA KẾT QUẢ"));
            var bar = new FlowLayoutPanel { AutoSize = true, Width = W };
            bar.Controls.AddRange(new Control[] { Btn("Check tất cả", (_, _) => SetAll(true)), Btn("Bỏ check", (_, _) => SetAll(false)), status });
            left.Controls.Add(bar);

            grid.AutoGenerateColumns = false; grid.AllowUserToAddRows = false; grid.AllowUserToDeleteRows = false; grid.RowHeadersVisible = false;
            grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect; grid.MultiSelect = false; grid.BackgroundColor = Color.White;
            grid.Width = W; grid.Height = 330; grid.EnableHeadersVisualStyles = false; grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(233, 238, 246);
            grid.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(31, 95, 191); grid.DefaultCellStyle.SelectionForeColor = Color.White;
            grid.Columns.Add(new DataGridViewCheckBoxColumn { DataPropertyName = "Checked", HeaderText = "Đã check", Width = 58 });
            Col("Name", "Tên", 66, false); Col("System", "Hệ", 70, true); Col("Spans", "Dãy bước (mm)", 120, false); Col("Soffit", "Đáy ván", 62, false); Col("Slab", "Sàn", 44, false);
            Col("Cot", "Bộ cột", 100, true); Col("Jack", "Jack C/Đ", 70, true); Col("Giang", "Giằng ở nút", 80, true);
            grid.DataSource = rows;
            grid.CellValueChanged += (_, e) => { if (e.RowIndex >= 0 && !busy) Changed(); };
            grid.CurrentCellDirtyStateChanged += (_, _) => { if (grid.IsCurrentCellDirty) grid.CommitEdit(DataGridViewDataErrorContexts.Commit); };
            grid.SelectionChanged += (_, _) => ShowPrev();
            left.Controls.Add(grid);

            AddL(Head("4  GHI KẾT QUẢ VỀ BẢN VẼ"));
            AddL(Flow(Lb("Xếp"), dir, Lb("Cách nhau"), gap, Btn("Ghi các dòng đã check vào bản vẽ", (_, _) => Draw(), true), Btn("Đóng", (_, _) => Close())));

            foreach (var t in new[] { ply, pw, ph, sw, sh, ss }) t.TextChanged += (_, _) => Changed();
            ledger.SelectedIndexChanged += (_, _) => Changed(); brace.SelectedIndexChanged += (_, _) => Changed(); perp.CheckedChanged += (_, _) => Changed();

            // ---- phai ----
            split.Panel2.Controls.Add(prev); split.Panel2.Controls.Add(info); split.Panel2.Controls.Add(title);
            title.Text = "Chọn một dòng để xem mặt cắt";
            Load += (_, _) => { LoadRows(); Changed(); };
            FormClosed += (_, _) => { SaveRows(); if (ReferenceEquals(_inst, this)) _inst = null; };
        }

        void Col(string prop, string head, int w, bool ro) =>
            grid.Columns.Add(new DataGridViewTextBoxColumn { DataPropertyName = prop, HeaderText = head, Width = w, ReadOnly = ro, SortMode = DataGridViewColumnSortMode.NotSortable });

        static double Num(string? s, double def) => double.TryParse((s ?? "").Replace(',', '.'), NumberStyles.Float, CultureInfo.InvariantCulture, out var v) && v > 0 ? v : def;

        UiParams ParamsFor(Row r) => new UiParams
        {
            Spans = r.Spans, SoffitHeight = Num(r.Soffit, 3500), SlabThickness = Num(r.Slab, 200), PlyThickness = Num(ply.Text, 18),
            PrimaryW = Num(pw.Text, 50), PrimaryH = Num(ph.Text, 100), SecondaryW = Num(sw.Text, 50), SecondaryH = Num(sh.Text, 100),
            SecondarySpacing = Num(ss.Text, 300), MaxLedgerStep = int.Parse(ledger.SelectedItem?.ToString() ?? "1500"), PrimaryPerpendicular = perp.Checked, Wedge = r.System == "Giáo nêm", BraceEvery = Math.Max(0, brace.SelectedIndex),
        };

        void Changed()
        {
            busy = true;
            try
            {
                foreach (var r in rows)
                {
                    var (res, err) = SectionUi.Compute(ParamsFor(r));
                    r.Res = res; r.Err = err;
                    if (res != null) { var c = res.Config; r.Cot = string.Join(" + ", c.Posts); r.Jack = $"{c.BaseExt:0} / {c.HeadInsert:0}"; r.Giang = string.Join(",", c.LedgerNodes); }
                    else { r.Cot = "lỗi"; r.Jack = ""; r.Giang = ""; }
                }
                rows.ResetBindings();
            }
            finally { busy = false; }
            status.Text = $"{rows.Count} mặt cắt · {rows.Count(r => r.Checked)} đã check" + (rows.Any(r => r.Err != null) ? $" · {rows.Count(r => r.Err != null)} lỗi" : "");
            ShowPrev(); SaveRows();
        }

        Row? Current => grid.CurrentRow != null && grid.CurrentRow.Index >= 0 && grid.CurrentRow.Index < rows.Count ? rows[grid.CurrentRow.Index] : null;

        void ShowPrev()
        {
            var r = Current;
            if (r == null) { title.Text = "Chọn một dòng để xem mặt cắt"; prev.Set(null, "Chưa có mặt cắt"); info.Text = ""; return; }
            title.Text = $"{r.Name} — nhịp {r.Spans} — đáy ván +{r.Soffit}";
            prev.Set(r.Res, r.Err);
            if (r.Res != null)
            {
                var c = r.Res.Config;
                info.Text = $"Bộ cột {string.Join(" + ", c.Posts)} = {c.PostStack}   |   Jack chân {c.BaseExt:0}   |   Jack đầu cắm {c.HeadInsert:0}\\nGiằng ở nút: {string.Join(", ", c.LedgerNodes)}   |   Tổng chiều dài {SpanParser.Parse(r.Spans, out _).Sum():0} mm".Replace("\\n", Environment.NewLine);
            }
            else info.Text = r.Err ?? "";
        }

        void AddRows()
        {
            var hs = nH.Text.Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries);
            if (hs.Length == 0) return;
            string sp = string.IsNullOrWhiteSpace(nCustom.Text) ? $"{nStep.SelectedItem}*{(int)nCount.Value}" : nCustom.Text.Trim();
            string bn = string.IsNullOrWhiteSpace(nName.Text) ? "MC" : nName.Text.Trim();
            for (int i = 0; i < hs.Length; i++)
                rows.Add(new Row { Name = hs.Length > 1 ? $"{bn}-{i + 1}" : bn, System = nSys.SelectedItem?.ToString() ?? "Ringlock", Spans = sp, Soffit = hs[i], Slab = nSlab.Text });
            var m = System.Text.RegularExpressions.Regex.Match(bn, @"^(.*?)(\d+)$");
            if (m.Success) nName.Text = m.Groups[1].Value + (int.Parse(m.Groups[2].Value) + 1);
            Changed();
            if (rows.Count > 0) { grid.ClearSelection(); grid.CurrentCell = grid.Rows[rows.Count - 1].Cells[1]; }
        }
        void Dup() { var r = Current; if (r == null) return; rows.Add(new Row { Name = r.Name + "b", System = r.System, Spans = r.Spans, Soffit = r.Soffit, Slab = r.Slab, Checked = r.Checked }); Changed(); }
        void DelSel() { var r = Current; if (r == null) return; rows.Remove(r); Changed(); }
        void SetAll(bool v) { foreach (var r in rows) r.Checked = v; Changed(); }

        void Draw()
        {
            Settings.PendingRows.Clear();
            foreach (var r in rows.Where(r => r.Checked)) Settings.PendingRows.Add((r.Name, ParamsFor(r)));
            if (Settings.PendingRows.Count == 0) { MessageBox.Show(this, "Chưa có dòng nào được check.", "CC1"); return; }
            Settings.RowGap = Num(gap.Text, 1500); Settings.RowVertical = dir.SelectedIndex == 1;
            var d = AcApp.DocumentManager.MdiActiveDocument; if (d == null) return;
            d.SendStringToExecute("CC1BANGVE ", true, false, false);
            try { AcApp.MainWindow.Focus(); } catch { }
        }

        void SaveRows()
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(RowsFile)!);
                File.WriteAllText(RowsFile, JsonSerializer.Serialize(rows.Select(r => new { name = r.Name, system = r.System, spans = r.Spans, soffit = r.Soffit, slab = r.Slab, @checked = r.Checked })));
            }
            catch { }
        }
        void LoadRows()
        {
            try
            {
                if (!File.Exists(RowsFile)) return;
                using var d = JsonDocument.Parse(File.ReadAllText(RowsFile));
                foreach (var e in d.RootElement.EnumerateArray())
                    rows.Add(new Row
                    {
                        Name = e.GetProperty("name").GetString() ?? "MC", System = e.TryGetProperty("system", out var sy) ? (sy.GetString() ?? "Ringlock") : "Ringlock", Spans = e.GetProperty("spans").GetString() ?? "1200*4",
                        Soffit = e.GetProperty("soffit").ToString(), Slab = e.GetProperty("slab").ToString(),
                        Checked = !e.TryGetProperty("checked", out var c) || c.ValueKind != JsonValueKind.False,
                    });
            }
            catch { }
        }
    }
}
