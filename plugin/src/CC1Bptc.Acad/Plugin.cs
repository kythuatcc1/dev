using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.Runtime;
using CC1Scaffold.Acad;
using AcApp = Autodesk.AutoCAD.ApplicationServices.Application;

[assembly: ExtensionApplication(typeof(CC1Bptc.Acad.Plugin))]
[assembly: CommandClass(typeof(CC1Bptc.Acad.Plugin))]
[assembly: CommandClass(typeof(CC1Bptc.Acad.StructCommands))]
[assembly: CommandClass(typeof(CC1Bptc.Acad.ShoreCommands))]
[assembly: CommandClass(typeof(CC1Bptc.Acad.OutputCommands))]

namespace CC1Bptc.Acad
{
    public class Plugin : IExtensionApplication
    {
        public const string Version = "0.3.0";
        public void Initialize()
        {
            string cfg; try { cfg = Library.LoadConfig(); } catch (System.Exception ex) { cfg = "khong doc duoc: " + ex.Message; }
            var ed = AcApp.DocumentManager.MdiActiveDocument?.Editor;
            ed?.WriteMessage($"\nCC1 BPTC {Version} da nap. Go CC1BPTC de mo bang lenh. Trinh tu: CC1SAN/CC1DAM/CC1ZONE -> CC1RLSAN, CC1RLDAM (Ringlock) hoac CC1NEMSAN, CC1NEMDAM (giao nem) -> CC1SUAO -> CC1MATCAT, CC1THONGKE, CC1KIEMTRA.");
            ed?.WriteMessage("\nCau hinh vat lieu/tai trong: " + cfg + "\n");
        }
        public void Terminate() { }

        [CommandMethod("CC1BPTC")] public void ShowPalette() => BptcPalette.Show();

        [CommandMethod("CC1LIB")]
        public void LoadLibrary()
        {
            var doc = AcApp.DocumentManager.MdiActiveDocument; if (doc == null) return;
            using var lk = doc.LockDocument();
            var names = Library.AllNames();
            var miss = Library.EnsureBlocks(doc.Database, names);
            doc.Editor.WriteMessage($"\nDa nap {names.Count - miss.Count} block thu vien CC1 vao ban ve.\n");
        }
    }
}
