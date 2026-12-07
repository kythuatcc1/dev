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
            ed?.WriteMessage("\nCC1 Scaffold da nap. Lenh: CC1UI (giao dien chinh), CC1BANG (bang mat cat), CC1PAL (bang du phong), CC1MB, CC1MC, CC1MX, CC1TK, CC1LIB.\n");
            
        }
        public void Terminate() { }
    }
}
