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
using System.Collections.Generic;
using System.Reflection;
using CC1AcSm;
// Goi API AcSm qua reflection tren cac interface cua interop (khong phu thuoc kieu tra ve/kieu tham so
// cu the cua tung ham: interop tra ve IAcSmSubset, IAcSmSheet... tuy ham).
public static class Cc1SheetSet {
  public static Action<string> Log;
  static List<Type> ifaces;
  static object C(object o, string m, params object[] a) {
    if (o == null) throw new Exception("Doi tuong rong khi goi " + m);
    if (ifaces == null) {
      ifaces = new List<Type>();
      foreach (Type t in typeof(AcSmSheetSetMgr).Assembly.GetTypes())
        if (t.IsInterface && t.Name.StartsWith("IAcSm") && !t.Name.Contains("_Internal")) ifaces.Add(t);
      foreach (Type t in typeof(AcSmSheetSetMgr).Assembly.GetTypes())
        if (t.IsInterface && !ifaces.Contains(t)) ifaces.Add(t);
    }
    Exception last = null;
    foreach (Type t in ifaces) {
      foreach (MethodInfo mi in t.GetMethods()) {
        if (mi.Name != m) continue;
        ParameterInfo[] ps = mi.GetParameters();
        if (ps.Length != a.Length) continue;
        if (!t.IsInstanceOfType(o)) break;
        object[] args = new object[a.Length];
        for (int i = 0; i < a.Length; i++) {
          Type pt = ps[i].ParameterType;
          object v = a[i];
          if (v != null && pt.IsEnum && !(v is Enum)) v = Enum.ToObject(pt, v);
          else if (v is IConvertible && pt.IsPrimitive && pt != v.GetType()) v = Convert.ChangeType(v, pt);
          args[i] = v;
        }
        try { return mi.Invoke(o, args); }
        catch (TargetInvocationException e) { throw e.InnerException ?? e; }
        catch (ArgumentException e) { last = e; }
      }
    }
    throw new Exception("Khong goi duoc " + m + (last != null ? ": " + last.Message : " (khong tim thay ham)"));
  }
  static void SetProp(object owner, string key, string val, int flag) {
    object bag = C(owner, "GetCustomPropertyBag");
    object pv = new AcSmCustomPropertyValue();
    C(pv, "InitNew", owner);
    C(pv, "SetFlags", flag);
    C(pv, "SetValue", val);
    C(bag, "SetProperty", key, pv);
  }
  public static bool Build(string dst, string name, string desc, string[] pk, string[] pv,
                           string[] subset, string[] subsetDesc, string[] dwg, string[] layout,
                           string[] number, string[] title, string[] sdesc, string[] skey, string[] sval) {
    string step = "AcSmSheetSetMgr";
    object mgr = null, db = null; bool ok = false;
    try {
      mgr = new AcSmSheetSetMgr();
      step = "CreateDatabase";
      db = C(mgr, "CreateDatabase", dst, "", true);
      step = "LockDb";
      C(db, "LockDb", db);
      step = "GetSheetSet";
      object ss = C(db, "GetSheetSet");
      step = "SetName/SetDesc";
      C(ss, "SetName", name);
      C(ss, "SetDesc", desc);
      Log("  Sheet Set: " + name);
      for (int i = 0; i < pk.Length; i++) {
        try { SetProp(ss, pk[i], pv[i], 1); Log("  thuoc tinh du an [" + pk[i] + "] = " + pv[i]); }
        catch (Exception e) { Log("  CANH BAO: thuoc tinh du an [" + pk[i] + "]: " + e.Message); }
      }
      // khai bao truoc cac thuoc tinh cua tung to (flag 2) o cap sheet set
      List<string> keys = new List<string>();
      foreach (string k in skey) foreach (string k1 in k.Split('|')) if (k1 != "" && !keys.Contains(k1)) keys.Add(k1);
      foreach (string k in keys) {
        try { SetProp(ss, k, "", 2); } catch (Exception e) { Log("  CANH BAO: khai bao thuoc tinh to [" + k + "]: " + e.Message); }
      }
      Dictionary<string, object> subs = new Dictionary<string, object>();
      for (int i = 0; i < dwg.Length; i++) {
        step = "CreateSubset [" + subset[i] + "]";
        object sub;
        if (!subs.TryGetValue(subset[i], out sub)) {
          sub = C(ss, "CreateSubset", subset[i], subsetDesc[i]);
          subs[subset[i]] = sub;
          Log("  Subset [" + subset[i] + "]");
        }
        step = "Layout [" + layout[i] + "]";
        object r = new AcSmAcDbLayoutReference();
        C(r, "InitNew", sub);
        C(r, "SetFileName", dwg[i]);
        C(r, "SetName", layout[i]);
        step = "ImportSheet [" + layout[i] + "]";
        object sh;
        try {
          sh = C(sub, "ImportSheet", r);
          step = "InsertComponent [" + layout[i] + "]";
          C(sub, "InsertComponent", sh, null);
        } catch (Exception e) {
          // du phong: tao to moi roi gan layout co san
          Log("  ImportSheet loi (" + e.Message + ") -> AddNewSheet + SetLayout");
          step = "AddNewSheet [" + layout[i] + "]";
          sh = C(sub, "AddNewSheet", layout[i], sdesc[i]);
          C(sub, "InsertComponent", sh, null);
          step = "SetLayout [" + layout[i] + "]";
          C(sh, "SetLayout", r);
        }
        step = "SetNumber/SetTitle [" + layout[i] + "]";
        C(sh, "SetNumber", number[i]);
        C(sh, "SetTitle", title[i]);
        try { C(sh, "SetDesc", sdesc[i]); } catch (Exception e) { Log("  CANH BAO: SetDesc: " + e.Message); }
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
        try { C(db, "UnlockDb", db, ok); } catch (Exception e) { Log("  (UnlockDb: " + e.Message + ")"); }
        try { C(mgr, "Close", db); } catch (Exception e) { Log("  (Close: " + e.Message + ")"); }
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
