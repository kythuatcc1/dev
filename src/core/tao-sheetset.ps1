# Tao Sheet Set (.dst) bang COM AcSmComponents cua AutoCAD.
# Tham so: -Config <file json UTF-8>. Moi buoc ghi vao file log trong cau hinh.
#
# Doi tuong AcSm KHONG ho tro goi muon (IDispatch) tu PowerShell, nen:
#  1) tim thu vien kieu (type library) AcSmComponents (trong AcSmComponents.dll / .tlb / registry)
#  2) chuyen thanh assembly interop .NET (TypeLibConverter) trong thu muc lam viec
#  3) bien dich doan C# goi API theo dung mau .NET chinh thuc cua Autodesk va chay no
# Luu y: file nay chi chua ky tu ASCII (PowerShell 5.1 doc file khong BOM theo ma ANSI).
param([Parameter(Mandatory = $true)][string]$Config)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content -Raw -Encoding UTF8 -LiteralPath $Config | ConvertFrom-Json
$logFile = [string]$cfg.log
function L([string]$m) { Add-Content -LiteralPath $logFile -Value $m -Encoding UTF8; [Console]::WriteLine($m) }
function Msg($e) { $m = $e.Exception; while ($m.InnerException) { $m = $m.InnerException }; ("$($m.GetType().Name): $($m.Message)" -split "`n")[0] }

try {
  # ------------------------------------------------------------ ProgID va thu muc AutoCAD
  $ver = $null
  foreach ($v in 60..18) { if ([type]::GetTypeFromProgID("AcSmComponents.AcSmSheetSetMgr.$v")) { $ver = ".$v"; break } }
  if ($null -eq $ver -and [type]::GetTypeFromProgID('AcSmComponents.AcSmSheetSetMgr')) { $ver = '' }
  if ($null -eq $ver) { L 'LOI: khong tim thay ProgID AcSmComponents.AcSmSheetSetMgr (AutoCAD chua dang ky COM Sheet Set?)'; exit 2 }
  L "ProgID: AcSmComponents.AcSmSheetSetMgr$ver"

  $acadDir = [string]$cfg.acadDir
  if ($acadDir -and (Test-Path -LiteralPath $acadDir)) {
    $env:Path = "$acadDir;$env:Path"
    [Environment]::CurrentDirectory = $acadDir
    L "Thu muc AutoCAD: $acadDir"
  }

  # ------------------------------------------------------------ cong cu chuyen type library -> assembly
  Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Reflection;
using System.Reflection.Emit;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
namespace CC1 {
  public class TlbConv : ITypeLibImporterNotifySink {
    public string Dir;
    public System.Collections.Generic.List<string> Msgs = new System.Collections.Generic.List<string>();
    [DllImport("oleaut32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void LoadTypeLibEx(string file, int regKind, out ITypeLib tl);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool SetDllDirectory(string p);
    public string Convert(string path, string ns) {
      ITypeLib tl; LoadTypeLibEx(path, 2, out tl);
      return ConvertTl(tl, ns);
    }
    string ConvertTl(object tl, string ns) {
      string name = Marshal.GetTypeLibName((ITypeLib)tl);
      string file = Path.Combine(Dir, "Interop." + name + ".dll");
      if (File.Exists(file)) return file;
      TypeLibConverter conv = new TypeLibConverter();
      AssemblyBuilder ab = conv.ConvertTypeLibToAssembly(tl, file, TypeLibImporterFlags.None, this, null, null, ns, null);
      ab.Save(Path.GetFileName(file));
      Msgs.Add("Da tao interop: " + file);
      return file;
    }
    // nap cac assembly interop da luu trong Dir khi CLR can (theo ten)
    public static void Hook(string dir) {
      AppDomain.CurrentDomain.AssemblyResolve += delegate(object s, ResolveEventArgs e) {
        string f = Path.Combine(dir, new AssemblyName(e.Name).Name + ".dll");
        return File.Exists(f) ? Assembly.LoadFrom(f) : null;
      };
    }
    public void ReportEvent(ImporterEventKind kind, int code, string msg) { if (kind != ImporterEventKind.NOTIF_TYPECONVERTED) Msgs.Add("  tlb: " + msg); }
    public Assembly ResolveRef(object tl) { return Assembly.LoadFrom(ConvertTl(tl, null)); }
  }
}
'@
  if ($acadDir) { $null = [CC1.TlbConv]::SetDllDirectory($acadDir) }

  $work = Join-Path (Split-Path -Parent $logFile) ("interop-" + $PID)
  $null = New-Item -ItemType Directory -Force -Path $work
  $conv = New-Object CC1.TlbConv
  $conv.Dir = $work
  [Environment]::CurrentDirectory = $work   # AssemblyBuilder.Save ghi vao day (thu muc AutoCAD khong ghi duoc)
  [CC1.TlbConv]::Hook($work)

  # ------------------------------------------------------------ tim type library
  $cands = New-Object System.Collections.Generic.List[string]
  try {
    $clsid = (Get-ItemProperty -LiteralPath "Registry::HKEY_CLASSES_ROOT\AcSmComponents.AcSmSheetSetMgr$ver\CLSID").'(default)'
    $libid = (Get-ItemProperty -LiteralPath "Registry::HKEY_CLASSES_ROOT\CLSID\$clsid\TypeLib" -ErrorAction SilentlyContinue).'(default)'
    if ($libid) {
      foreach ($k in (Get-ChildItem -LiteralPath "Registry::HKEY_CLASSES_ROOT\TypeLib\$libid" -ErrorAction SilentlyContinue)) {
        foreach ($plat in 'win64', 'win32') {
          $p = (Get-ItemProperty -LiteralPath "$($k.PSPath)\0\$plat" -ErrorAction SilentlyContinue).'(default)'
          if ($p) { $cands.Add($p) }
        }
      }
    }
    $dll = (Get-ItemProperty -LiteralPath "Registry::HKEY_CLASSES_ROOT\CLSID\$clsid\InprocServer32" -ErrorAction SilentlyContinue).'(default)'
    if ($dll) { if (-not [IO.Path]::IsPathRooted($dll) -and $acadDir) { $dll = Join-Path $acadDir $dll }; $cands.Add($dll) }
  } catch { L "  (doc registry: $(Msg $_))" }
  if ($acadDir) {
    $cands.Add((Join-Path $acadDir 'AcSmComponents.dll'))
    foreach ($f in (Get-ChildItem -LiteralPath $acadDir -Filter 'AcSm*.tlb' -ErrorAction SilentlyContinue)) { $cands.Add($f.FullName) }
  }
  foreach ($d in @("$env:CommonProgramFiles\Autodesk Shared")) {
    foreach ($f in (Get-ChildItem -LiteralPath $d -Filter 'AcSm*.tlb' -ErrorAction SilentlyContinue)) { $cands.Add($f.FullName) }
  }
  $interop = $null
  foreach ($c in ($cands | Select-Object -Unique)) {
    if (-not (Test-Path -LiteralPath $c)) { L "  bo qua (khong co file): $c"; continue }
    try { $interop = $conv.Convert($c, 'CC1AcSm'); L "Type library: $c"; break }
    catch { L "  type library loi [$c]: $(Msg $_)" }
  }
  foreach ($m in $conv.Msgs) { L $m }
  if (-not $interop) { L 'LOI: khong tim duoc type library AcSmComponents.'; exit 3 }

  # ------------------------------------------------------------ doan C# theo mau .NET cua Autodesk
  $code = @'
using System;
using CC1AcSm;
public static class Cc1SheetSet {
  public static Action<string> Log;
  static void SetProp(IAcSmPersist owner, string key, string val, int flag) {
    AcSmCustomPropertyBag bag;
    if (owner.GetTypeName() == "AcSmSheet") bag = ((AcSmSheet)owner).GetCustomPropertyBag();
    else bag = ((AcSmSheetSet)owner).GetCustomPropertyBag();
    AcSmCustomPropertyValue pv = new AcSmCustomPropertyValue();
    pv.InitNew(owner);
    pv.SetFlags((PropertyFlags)flag);
    pv.SetValue(val);
    bag.SetProperty(key, pv);
  }
  public static bool Build(string dst, string name, string desc, string[] pk, string[] pv,
                           string[] subset, string[] subsetDesc, string[] dwg, string[] layout,
                           string[] number, string[] title, string[] sdesc, string[] skey, string[] sval) {
    string step = "AcSmSheetSetMgr";
    AcSmSheetSetMgr mgr = null; AcSmDatabase db = null; bool ok = false;
    try {
      mgr = new AcSmSheetSetMgr();
      step = "CreateDatabase";
      db = mgr.CreateDatabase(dst, "", true);
      step = "LockDb";
      db.LockDb(db);
      step = "GetSheetSet";
      AcSmSheetSet ss = db.GetSheetSet();
      ss.SetName(name);
      ss.SetDesc(desc);
      Log("  Sheet Set: " + name);
      for (int i = 0; i < pk.Length; i++) {
        try { SetProp(ss, pk[i], pv[i], 1); Log("  thuoc tinh du an [" + pk[i] + "] = " + pv[i]); }
        catch (Exception e) { Log("  CANH BAO: thuoc tinh du an [" + pk[i] + "]: " + e.Message); }
      }
      // khai bao truoc cac thuoc tinh cua tung to (flag 2) o cap sheet set
      var keys = new System.Collections.Generic.List<string>();
      foreach (string k in skey) foreach (string k1 in k.Split('|')) if (k1 != "" && !keys.Contains(k1)) keys.Add(k1);
      foreach (string k in keys) {
        try { SetProp(ss, k, "", 2); } catch (Exception e) { Log("  CANH BAO: khai bao thuoc tinh to [" + k + "]: " + e.Message); }
      }
      var subs = new System.Collections.Generic.Dictionary<string, AcSmSubset>();
      for (int i = 0; i < dwg.Length; i++) {
        step = "CreateSubset [" + subset[i] + "]";
        AcSmSubset sub;
        if (!subs.TryGetValue(subset[i], out sub)) {
          sub = ss.CreateSubset(subset[i], subsetDesc[i]);
          subs[subset[i]] = sub;
          Log("  Subset [" + subset[i] + "]");
        }
        step = "Layout [" + layout[i] + "]";
        AcSmAcDbLayoutReference r = new AcSmAcDbLayoutReference();
        r.InitNew(sub);
        r.SetFileName(dwg[i]);
        r.SetName(layout[i]);
        step = "ImportSheet [" + layout[i] + "]";
        AcSmSheet sh;
        try {
          sh = sub.ImportSheet(r);
          step = "InsertComponent [" + layout[i] + "]";
          sub.InsertComponent(sh, null);
        } catch (Exception e) {
          // du phong: tao to moi roi gan layout co san
          Log("  ImportSheet loi (" + e.Message + ") -> AddNewSheet + SetLayout");
          step = "AddNewSheet [" + layout[i] + "]";
          sh = sub.AddNewSheet(layout[i], sdesc[i]);
          sub.InsertComponent(sh, null);
          step = "SetLayout [" + layout[i] + "]";
          sh.SetLayout(r);
        }
        step = "SetNumber/SetTitle [" + layout[i] + "]";
        sh.SetNumber(number[i]);
        sh.SetTitle(title[i]);
        try { sh.SetDesc(sdesc[i]); } catch (Exception e) { Log("  CANH BAO: SetDesc: " + e.Message); }
        string[] ks = skey[i].Split('|'), vs = sval[i].Split('|');
        for (int j = 0; j < ks.Length; j++) {
          if (ks[j] == "") continue;
          try { SetProp(sh, ks[j], j < vs.Length ? vs[j] : "", 2); } catch (Exception e) { Log("  CANH BAO: thuoc tinh to [" + ks[j] + "]: " + e.Message); }
        }
        Log("  To " + number[i] + " | " + title[i]);
      }
      ok = true;
      Log("  Da them " + dwg.Length + " to.");
    } catch (Exception e) {
      Log("  LOI o buoc [" + step + "]: " + e.GetType().Name + ": " + e.Message);
    } finally {
      if (db != null) {
        try { db.UnlockDb(db, ok); } catch (Exception e) { Log("  (UnlockDb: " + e.Message + ")"); }
        try { mgr.Close(db); } catch (Exception e) { Log("  (Close: " + e.Message + ")"); }
      }
    }
    return ok;
  }
}
'@
  $null = [Reflection.Assembly]::LoadFrom($interop)
  try { Add-Type -TypeDefinition $code -ReferencedAssemblies $interop }
  catch {
    L "LOI bien dich: $(Msg $_)"
    foreach ($er in $_.Exception.Errors) { L "  $er" }
    try {
      $asm = [Reflection.Assembly]::LoadFrom($interop)
      L ('  Kieu trong interop: ' + (($asm.GetExportedTypes() | ForEach-Object { $_.Name } | Sort-Object) -join ', '))
    } catch {}
    exit 4
  }
  [Cc1SheetSet]::Log = [Action[string]] { param($m) L $m }

  # ------------------------------------------------------------ du lieu
  $pk = @($cfg.props | ForEach-Object { [string]$_.key })
  $pv = @($cfg.props | ForEach-Object { [string]$_.value })
  $S = @($cfg.sheets)
  $col = { param($f) , [string[]]@($S | ForEach-Object $f) }
  L "Tao CSDL: $($cfg.dst)"
  if (Test-Path -LiteralPath $cfg.dst) { Remove-Item -LiteralPath $cfg.dst -Force }
  $ok = [Cc1SheetSet]::Build([string]$cfg.dst, [string]$cfg.name, [string]$cfg.desc, [string[]]$pk, [string[]]$pv,
    (& $col { [string]$_.subset }), (& $col { [string]$_.subsetDesc }), (& $col { [string]$_.dwg }), (& $col { [string]$_.layout }),
    (& $col { [string]$_.number }), (& $col { [string]$_.title }), (& $col { [string]$_.desc }),
    (& $col { (@($_.props) | ForEach-Object { [string]$_.key }) -join '|' }),
    (& $col { (@($_.props) | ForEach-Object { ([string]$_.value) -replace '\|', '/' }) -join '|' }))
  if ($ok -and (Test-Path -LiteralPath $cfg.dst)) { L 'XONG'; exit 0 }
  L 'LOI: khong tao duoc Sheet Set.'
  exit 1
}
catch {
  L "LOI: $(Msg $_)"
  L ($_.ScriptStackTrace)
  exit 1
}
