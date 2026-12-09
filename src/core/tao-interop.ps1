# Tao assembly interop .NET (Interop.ACSMCOMPONENTS*Lib.dll) tu type library Sheet Set cua AutoCAD.
# Plugin cc1sheetset.dll (lenh CC1TAOSS, chay trong AutoCAD/accoreconsole) dung assembly nay de goi API AcSm.
# Tham so: -OutDir <thu muc ghi dll> -AcadDir <thu muc AutoCAD> -Log <file log>
# Luu y: file nay chi chua ky tu ASCII (PowerShell 5.1 doc file khong BOM theo ma ANSI).
param([Parameter(Mandatory = $true)][string]$OutDir, [string]$AcadDir = '', [Parameter(Mandatory = $true)][string]$Log)
$ErrorActionPreference = 'Stop'
$logFile = $Log
function L([string]$m) { Add-Content -LiteralPath $logFile -Value $m -Encoding UTF8; [Console]::WriteLine($m) }
function Msg($e) { $m = $e.Exception; while ($m.InnerException) { $m = $m.InnerException }; ("$($m.GetType().Name): $($m.Message)" -split "`n")[0] }

try {
  # ------------------------------------------------------------ ProgID va thu muc AutoCAD
  $ver = $null
  foreach ($v in 60..18) { if ([type]::GetTypeFromProgID("AcSmComponents.AcSmSheetSetMgr.$v")) { $ver = ".$v"; break } }
  if ($null -eq $ver -and [type]::GetTypeFromProgID('AcSmComponents.AcSmSheetSetMgr')) { $ver = '' }
  if ($null -eq $ver) { L 'LOI: khong tim thay ProgID AcSmComponents.AcSmSheetSetMgr (AutoCAD chua dang ky COM Sheet Set?)'; exit 2 }
  L "ProgID: AcSmComponents.AcSmSheetSetMgr$ver"

  $acadDir = $AcadDir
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

  $work = $OutDir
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
  L "Interop: $interop"
  exit 0
}
catch {
  L "LOI: $(Msg $_)"
  L ($_.ScriptStackTrace)
  exit 1
}
