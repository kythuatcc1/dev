using System.IO.Compression;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Windows.Forms;

static class Program
{
    static string Plugins => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Autodesk", "ApplicationPlugins");
    static string Target => Path.Combine(Plugins, "CC1BPTC.bundle");
    static string OldTarget => Path.Combine(Plugins, "CC1Scaffold.bundle");   // ban 0.2: go bo khi cai 0.3

    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if (args.Contains("/silent")) { Run(args.Contains("/uninstall") ? Uninstall() : Install()); return; }
        Application.Run(new SetupForm());
    }

    static void Run(string r) { }

    public static string Version()
    {
        try
        {
            using var z = new ZipArchive(Payload(), ZipArchiveMode.Read);
            var e = z.GetEntry("PackageContents.xml"); if (e == null) return "";
            using var sr = new StreamReader(e.Open());
            var m = Regex.Match(sr.ReadToEnd(), "AppVersion=\"([^\"]+)\""); return m.Success ? m.Groups[1].Value : "";
        }
        catch { return ""; }
    }

    static Stream Payload()
    {
        var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")!;
        var ms = new MemoryStream(); s.CopyTo(ms); ms.Position = 0; return ms;
    }

    public static bool IsInstalled => Directory.Exists(Target);

    public static string Install()
    {
        try
        {
            if (Directory.Exists(OldTarget)) Directory.Delete(OldTarget, true);
            if (Directory.Exists(Target)) Directory.Delete(Target, true);
            Directory.CreateDirectory(Target);
            using var z = new ZipArchive(Payload(), ZipArchiveMode.Read);
            foreach (var e in z.Entries)
            {
                if (string.IsNullOrEmpty(e.Name)) continue;
                var dest = Path.GetFullPath(Path.Combine(Target, e.FullName));
                if (!dest.StartsWith(Target + Path.DirectorySeparatorChar)) continue;
                Directory.CreateDirectory(Path.GetDirectoryName(dest)!);
                e.ExtractToFile(dest, true);
            }
            return "OK";
        }
        catch (Exception ex) { return "Lỗi: " + ex.Message + "\r\nHãy đóng AutoCAD rồi chạy lại bộ cài."; }
    }

    public static string Uninstall()
    {
        try { if (Directory.Exists(Target)) Directory.Delete(Target, true); return "OK"; }
        catch (Exception ex) { return "Lỗi: " + ex.Message + "\r\nHãy đóng AutoCAD rồi chạy lại."; }
    }

    public static string TargetPath => Target;
}

class SetupForm : Form
{
    readonly Label info = new() { Left = 20, Top = 70, Width = 440, Height = 90 };
    readonly Label status = new() { Left = 20, Top = 165, Width = 440, Height = 44, ForeColor = System.Drawing.Color.DarkGreen };
    readonly Button install = new() { Left = 20, Top = 220, Width = 140, Height = 34 };
    readonly Button remove = new() { Left = 170, Top = 220, Width = 140, Height = 34, Text = "Gỡ cài đặt" };
    readonly Button close = new() { Left = 340, Top = 220, Width = 120, Height = 34, Text = "Đóng" };

    public SetupForm()
    {
        Text = "CC1 BPTC - Bộ cài đặt"; ClientSize = new System.Drawing.Size(480, 270); StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; Font = new System.Drawing.Font("Segoe UI", 9.5f);
        Controls.Add(new Label { Text = "CC1 BPTC", Left = 20, Top = 15, Width = 440, Height = 30, Font = new System.Drawing.Font("Segoe UI", 16f, System.Drawing.FontStyle.Bold) });
        Controls.Add(new Label { Text = "Biện pháp giáo chống sàn, dầm Ringlock / giáo nêm cho AutoCAD 2025 - 2027" + (Program.Version() != "" ? "   (phiên bản " + Program.Version() + ")" : ""), Left = 20, Top = 45, Width = 440, Height = 22 });
        Controls.AddRange(new Control[] { info, status, install, remove, close });
        install.Click += (_, _) => { var r = Program.Install(); Refresh2(r == "OK" ? "Đã cài đặt xong (bản 0.2 cũ đã được gỡ). Khởi động lại AutoCAD, rồi gõ CC1BPTC." : r, r == "OK"); };
        remove.Click += (_, _) => { var r = Program.Uninstall(); Refresh2(r == "OK" ? "Đã gỡ cài đặt." : r, r == "OK"); };
        close.Click += (_, _) => Close();
        Refresh2("", true);
    }

    void Refresh2(string msg, bool ok)
    {
        install.Text = Program.IsInstalled ? "Cài đặt lại / Cập nhật" : "Cài đặt";
        remove.Enabled = Program.IsInstalled;
        info.Text = "Thư mục cài đặt:\r\n" + Program.TargetPath + "\r\n\r\nKhông cần quyền quản trị. Đóng AutoCAD trước khi cài. Bản 0.2 (CC1Scaffold) sẽ được gỡ.";
        status.ForeColor = ok ? System.Drawing.Color.DarkGreen : System.Drawing.Color.Firebrick; status.Text = msg;
    }
}
