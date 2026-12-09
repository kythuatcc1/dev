# Tao Sheet Set (.dst) bang COM AcSmComponents cua AutoCAD.
# Tham so: -Config <file json UTF-8>. Moi buoc ghi vao file log trong cau hinh.
# Goi COM bang cu phap PowerShell thuong ($obj.Method(...)) theo mau VBA cua Autodesk:
#   mgr.CreateDatabase(file, "", True) -> db.LockDb(db) -> db.GetSheetSet() -> ss.CreateSubset(name, desc)
#   ref = AcSmAcDbLayoutReference: InitNew(subset), SetFileName, SetName -> subset.ImportSheet(ref)
#   -> subset.InsertComponent(sheet, Nothing) -> sheet.SetNumber/SetTitle/SetDesc
#   AcSmCustomPropertyValue: InitNew(owner), SetFlags, SetValue -> owner.GetCustomPropertyBag().SetProperty(name, value)
#   db.UnlockDb(db, True) -> mgr.Close(db)
# Cach 1: tao COM truc tiep. Neu loi o bat ky buoc nao: Cach 2 qua AutoCAD.Application.GetInterfaceObject.
# Luu y: file nay chi chua ky tu ASCII (PowerShell 5.1 doc file khong BOM theo ma ANSI).
param([Parameter(Mandatory = $true)][string]$Config)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content -Raw -Encoding UTF8 -LiteralPath $Config | ConvertFrom-Json
$logFile = [string]$cfg.log
# Khong dung Write-Output: se lan vao gia tri tra ve cua ham
function L([string]$m) { Add-Content -LiteralPath $logFile -Value $m -Encoding UTF8; [Console]::WriteLine($m) }
function Msg($e) { $m = $e.Exception; while ($m.InnerException) { $m = $m.InnerException }; ("$($m.GetType().Name): $($m.Message)" -split "`n")[0] }

# ---------------------------------------------------------------- ProgID: AcSmComponents.<Lop>.<phien ban>
$ver = $null
foreach ($v in 60..18) {
  if ([type]::GetTypeFromProgID("AcSmComponents.AcSmSheetSetMgr.$v")) { $ver = ".$v"; break }
}
if ($null -eq $ver -and [type]::GetTypeFromProgID('AcSmComponents.AcSmSheetSetMgr')) { $ver = '' }
if ($null -eq $ver) { L 'LOI: khong tim thay ProgID AcSmComponents.AcSmSheetSetMgr (AutoCAD chua dang ky COM Sheet Set?)'; exit 2 }
L "ProgID: AcSmComponents.<Lop>$ver"

# AcSmComponents.dll nam trong thu muc AutoCAD va can cac DLL khac cung thu muc
$acadDir = [string]$cfg.acadDir
if ($acadDir -and (Test-Path -LiteralPath $acadDir)) {
  $env:Path = "$acadDir;$env:Path"
  [Environment]::CurrentDirectory = $acadDir
  try {
    Add-Type -Name K32 -Namespace CC1 -MemberDefinition '[DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)] public static extern bool SetDllDirectory(string p);'
    $null = [CC1.K32]::SetDllDirectory($acadDir)
  } catch { L "  (SetDllDirectory: $(Msg $_))" }
  L "Thu muc AutoCAD: $acadDir"
}

# Tham so COM 'Nothing' (VT_DISPATCH null) cho InsertComponent
$nothing = $null
try { $nothing = [System.Runtime.InteropServices.DispatchWrapper]::new($null) } catch {}

$script:acad = $null
$script:acadStarted = $false
$script:built = $false

function New-Sm([string]$cls) {
  $id = "AcSmComponents.$cls$ver"
  if ($script:acad) { $o = $script:acad.GetInterfaceObject($id) } else { $o = New-Object -ComObject $id }
  if ($null -eq $o) { throw "Khong tao duoc $id" }
  return $o
}

# Dat thuoc tinh tuy bien. owner = sheet set hoac to; flag 1 = cua sheet set, 2 = cua tung to
function Set-Prop($owner, [string]$key, [string]$val, [int]$flag) {
  $bag = $owner.GetCustomPropertyBag()
  $pv = New-Sm 'AcSmCustomPropertyValue'
  $null = $pv.InitNew($owner)
  $null = $pv.SetFlags($flag)
  $null = $pv.SetValue($val)
  $null = $bag.SetProperty($key, $pv)
}

function Insert-Sheet($sub, $sheet) {
  if ($null -ne $nothing) {
    try { $null = $sub.InsertComponent($sheet, $nothing); return } catch {}
  }
  $null = $sub.InsertComponent($sheet, $null)
}

# Ket qua o $script:built (khong dung gia tri tra ve cua ham)
function Build-SheetSet {
  $script:built = $false
  $step = 'tao AcSmSheetSetMgr'
  $mgr = $null; $db = $null; $ok = $false
  try {
    $mgr = New-Sm 'AcSmSheetSetMgr'
    $step = 'CreateDatabase'
    if (Test-Path -LiteralPath $cfg.dst) { Remove-Item -LiteralPath $cfg.dst -Force }
    $db = $mgr.CreateDatabase([string]$cfg.dst, '', $true)
    if ($null -eq $db) { throw 'CreateDatabase tra ve rong' }
    $step = 'LockDb'
    $null = $db.LockDb($db)
    $step = 'GetSheetSet'
    $ss = $db.GetSheetSet()
    if ($null -eq $ss) { throw 'GetSheetSet tra ve rong' }
    $step = 'SetName/SetDesc'
    $null = $ss.SetName([string]$cfg.name)
    $null = $ss.SetDesc([string]$cfg.desc)
    L "  Sheet Set: $($cfg.name)"

    # thuoc tinh du an (cua sheet set)
    foreach ($pr in $cfg.props) {
      try { Set-Prop $ss ([string]$pr.key) ([string]$pr.value) 1; L "  thuoc tinh du an [$($pr.key)] = $($pr.value)" }
      catch { L "  CANH BAO: thuoc tinh du an [$($pr.key)]: $(Msg $_)" }
    }
    # khai bao thuoc tinh cua tung to (dinh nghia o sheet set voi flag 2)
    $sheetKeys = @()
    foreach ($sh in $cfg.sheets) { foreach ($pr in $sh.props) { if ($sheetKeys -notcontains [string]$pr.key) { $sheetKeys += [string]$pr.key } } }
    foreach ($k in $sheetKeys) {
      try { Set-Prop $ss $k '' 2 } catch { L "  CANH BAO: khai bao thuoc tinh to [$k]: $(Msg $_)" }
    }

    $subsets = @{}
    $n = 0
    foreach ($sh in $cfg.sheets) {
      $subName = [string]$sh.subset
      $step = "CreateSubset [$subName]"
      if (-not $subsets.ContainsKey($subName)) {
        $subsets[$subName] = $ss.CreateSubset($subName, [string]$sh.subsetDesc)
        if ($null -eq $subsets[$subName]) { throw 'CreateSubset tra ve rong' }
        L "  Subset [$subName]"
      }
      $sub = $subsets[$subName]
      $step = "tham chieu layout [$($sh.layout)]"
      $ref = New-Sm 'AcSmAcDbLayoutReference'
      $null = $ref.InitNew($sub)
      $null = $ref.SetFileName([string]$sh.dwg)
      $null = $ref.SetName([string]$sh.layout)
      $step = "ImportSheet [$($sh.layout)]"
      $sheet = $sub.ImportSheet($ref)
      if ($null -eq $sheet) { throw 'ImportSheet tra ve rong' }
      $step = "InsertComponent [$($sh.layout)]"
      Insert-Sheet $sub $sheet
      $step = "SetNumber/SetTitle [$($sh.layout)]"
      $null = $sheet.SetNumber([string]$sh.number)
      $null = $sheet.SetTitle([string]$sh.title)
      try { $null = $sheet.SetDesc([string]$sh.desc) } catch { L "  CANH BAO: SetDesc: $(Msg $_)" }
      foreach ($pr in $sh.props) {
        try { Set-Prop $sheet ([string]$pr.key) ([string]$pr.value) 2 } catch { L "  CANH BAO: thuoc tinh to [$($pr.key)]: $(Msg $_)" }
      }
      $n++
      L "  To $($sh.number) | $($sh.title)"
    }
    $ok = $true
    L "  Da them $n to."
  }
  catch {
    L "  LOI o buoc [$step]: $(Msg $_)"
  }
  finally {
    if ($db) {
      try { $null = $db.UnlockDb($db, $ok) } catch { L "  (UnlockDb: $(Msg $_))" }
      if ($mgr) { try { $null = $mgr.Close($db) } catch { L "  (Close: $(Msg $_))" } }
    }
  }
  $script:built = $ok
}

# ---------------------------------------------------------------- Cach 1: truc tiep
L "Tao CSDL: $($cfg.dst)"
L 'Cach 1: COM truc tiep'
Build-SheetSet

# ---------------------------------------------------------------- Cach 2: qua AutoCAD
if (-not $script:built) {
  L 'Cach 2: qua AutoCAD.Application'
  try {
    try { $script:acad = [Runtime.InteropServices.Marshal]::GetActiveObject("AutoCAD.Application$ver"); L '  Dung AutoCAD dang mo' } catch {}
    if (-not $script:acad) { try { $script:acad = [Runtime.InteropServices.Marshal]::GetActiveObject('AutoCAD.Application'); L '  Dung AutoCAD dang mo' } catch {} }
    if (-not $script:acad) {
      L '  Dang khoi dong AutoCAD an (co the mat 1-2 phut)...'
      try { $script:acad = New-Object -ComObject "AutoCAD.Application$ver" } catch { $script:acad = New-Object -ComObject 'AutoCAD.Application' }
      $script:acadStarted = $true
      for ($i = 0; $i -lt 240; $i++) { try { if ($script:acad.GetAcadState().IsQuiescent) { break } } catch {}; Start-Sleep -Milliseconds 500 }
    }
    Build-SheetSet
  } catch { L "  LOI khoi dong AutoCAD: $(Msg $_)" }
  finally { if ($script:acadStarted -and $script:acad) { try { $script:acad.Quit() } catch {} } }
}

if ($script:built -and (Test-Path -LiteralPath $cfg.dst)) { L 'XONG'; exit 0 }
L 'LOI: khong tao duoc Sheet Set.'
exit 1
