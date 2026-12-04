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
            ed?.WriteMessage("\nCC1 Scaffold da nap. Lenh: CC1MB (rai mat bang Ringlock), CC1LIB (nap thu vien).\n");
        }
        public void Terminate() { }
    }
}
