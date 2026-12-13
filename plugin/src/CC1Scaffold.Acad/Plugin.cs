using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.Runtime;

[assembly: ExtensionApplication(typeof(CC1Scaffold.Acad.Plugin))]
[assembly: CommandClass(typeof(CC1Scaffold.Acad.Commands))]
[assembly: CommandClass(typeof(CC1Scaffold.Acad.PlanCommands))]

namespace CC1Scaffold.Acad
{
    public class Plugin : IExtensionApplication
    {
        public void Initialize()
        {
            var ed = Application.DocumentManager.MdiActiveDocument?.Editor;
            string cfg; try { cfg = Library.LoadConfig(); } catch (System.Exception ex) { cfg = "khong doc duoc: " + ex.Message; }
            ed?.WriteMessage("\nCC1 Scaffold 0.2 da nap. Lenh: CC1MB (mat bang Ringlock/nem), CC1MC/CC1MX/CC1BANG (mat cat), CC1KL (khoi luong), CC1KT (kiem tra chiu luc), CC1TK (dem block), CC1PAL (bang lenh), CC1LIB.");
            ed?.WriteMessage("\nCau hinh layer/vat lieu/tai trong: " + cfg + "\n");
            
        }
        public void Terminate() { }
    }
}
