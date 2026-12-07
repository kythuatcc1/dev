using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.Runtime;

[assembly: ExtensionApplication(typeof(CC1Scaffold.Acad.Plugin))]
[assembly: CommandClass(typeof(CC1Scaffold.Acad.Commands))]

namespace CC1Scaffold.Acad
{
    public class Plugin : IExtensionApplication
    {
        public void Initialize()
        {
            var ed = Application.DocumentManager.MdiActiveDocument?.Editor;
            ed?.WriteMessage("\nCC1 Scaffold da nap. Lenh: CC1PAL (bang cong cu), CC1MB, CC1MC, CC1MX, CC1TK, CC1LIB.\n");
            try { Palette.Show(); } catch (System.Exception ex) { ed?.WriteMessage("\nKhong mo duoc bang CC1: " + ex.Message + "\n"); }
        }
        public void Terminate() { }
    }
}
