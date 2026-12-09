# Tao Sheet Set (.dst) bang COM AcSmComponents cua AutoCAD (khong can mo AutoCAD).
# Tham so: -Config <file json UTF-8>. Moi buoc ghi vao file log trong cau hinh.
param([Parameter(Mandatory = $true)][string]$Config)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content -Raw -Encoding UTF8 -LiteralPath $Config | ConvertFrom-Json
$logFile = $cfg.log
function L([string]$m) { Add-Content -LiteralPath $logFile -Value $m -Encoding UTF8; Write-Output $m }
function Call($obj, [string]$name, $a) {
  [System.__ComObject].InvokeMember($name, [System.Reflection.BindingFlags]::InvokeMethod, $null, $obj, $a)
}

# ---- tim ProgID cua AcSmComponents: dang "AcSmComponents.<Lop>.<so phien ban>" (vd AcSmComponents.AcSmSheetSetMgr.26)
$ver = $null
foreach ($v in 60..18) {
  try { if ([type]::GetTypeFromProgID("AcSmComponents.AcSmSheetSetMgr.$v")) { $ver = ".$v"; break } } catch {}
}
if ($null -eq $ver) {
  try { if ([type]::GetTypeFromProgID('AcSmComponents.AcSmSheetSetMgr')) { $ver = '' } } catch {}
}
if ($null -eq $ver) {
  $names = @(Get-ChildItem 'Registry::HKEY_CLASSES_ROOT' -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like 'AcSm*Mgr*' -or $_.PSChildName -like 'AcSmComponents*SheetSet*' } | ForEach-Object { $_.PSChildName })
  L ("ProgID lien quan SheetSetMgr: " + ($names -join ', '))
  $hit = $names | Where-Object { $_ -match '^AcSmComponents\.AcSmSheetSetMgr(\.\d+)?$' } | Select-Object -First 1
  if ($hit) { $ver = $hit -replace '^AcSmComponents\.AcSmSheetSetMgr', '' }
}
if ($null -eq $ver) { L 'LOI: khong tim thay ProgID AcSmSheetSetMgr (AutoCAD chua dang ky COM Sheet Set?)'; exit 2 }
L "ProgID: AcSmComponents.<Lop>$ver"
function New-Sm([string]$cls) { New-Object -ComObject "AcSmComponents.$cls$ver" }

function SetProp($bag, [string]$key, [string]$val, [int]$flag) {
  $pv = New-Sm 'AcSmCustomPropertyValue'
  try { [void](Call $pv 'InitNew' @($bag)) } catch { L "  (InitNew gia tri thuoc tinh loi: $($_.Exception.Message))" }
  try { [void](Call $pv 'SetFlags' @($flag)) } catch { L "  (SetFlags loi: $($_.Exception.Message))" }
  [void](Call $pv 'SetValue' @($val))
  [void](Call $bag 'SetProperty' @($key, $pv))
}

$db = $null; $ok = $false
try {
  $mgr = New-Sm 'AcSmSheetSetMgr'
  L "Tao CSDL: $($cfg.dst)"
  $db = Call $mgr 'CreateDatabase' @([string]$cfg.dst, '', $true)
  [void](Call $db 'LockDb' @($db))
  $ss = Call $db 'GetSheetSet' @()
  [void](Call $ss 'SetName' @([string]$cfg.name))
  [void](Call $ss 'SetDesc' @([string]$cfg.desc))

  # thuoc tinh du an (CUSTOM_SHEETSET_PROP = 1)
  $bag = Call $ss 'GetCustomPropertyBag' @()
  foreach ($pr in $cfg.props) {
    try { SetProp $bag ([string]$pr.key) ([string]$pr.value) 1; L "  thuoc tinh [$($pr.key)] da dat" }
    catch { L "  CANH BAO: khong dat duoc thuoc tinh [$($pr.key)]: $($_.Exception.Message)" }
  }

  $subsets = @{}
  $n = 0
  foreach ($sh in $cfg.sheets) {
    $subName = [string]$sh.subset
    if (-not $subsets.ContainsKey($subName)) {
      $subsets[$subName] = Call $ss 'CreateSubset' @($subName, [string]$sh.subsetDesc)
      L "Subset [$subName]"
    }
    $sub = $subsets[$subName]
    $ref = New-Sm 'AcSmAcDbLayoutReference'
    try { [void](Call $ref 'InitNew' @($sub)) } catch { L "  (InitNew tham chieu layout loi: $($_.Exception.Message))" }
    [void](Call $ref 'SetFileName' @([string]$sh.dwg))
    [void](Call $ref 'SetName' @([string]$sh.layout))
    $sheet = Call $sub 'ImportSheet' @($ref)
    try { [void](Call $sheet 'SetNumber' @([string]$sh.number)) } catch { L "  CANH BAO: SetNumber loi: $($_.Exception.Message)" }
    try { [void](Call $sheet 'SetTitle' @([string]$sh.title)) } catch { L "  CANH BAO: SetTitle loi: $($_.Exception.Message)" }
    try { [void](Call $sheet 'SetDesc' @([string]$sh.desc)) } catch { L "  CANH BAO: SetDesc loi: $($_.Exception.Message)" }
    [void](Call $sub 'InsertComponent' @($sheet, $null))
    try {
      $sbag = Call $sheet 'GetCustomPropertyBag' @()
      foreach ($pr in $sh.props) { SetProp $sbag ([string]$pr.key) ([string]$pr.value) 2 }
    } catch { L "  CANH BAO: thuoc tinh to [$($sh.number)] loi: $($_.Exception.Message)" }
    $n++
    L "  To $($sh.number) | $($sh.title) | $($sh.layout)"
  }
  $ok = $true
  L "Da them $n to vao Sheet Set."
}
catch {
  L ('LOI: ' + $_.Exception.ToString())
}
finally {
  if ($db) { try { [void](Call $db 'UnlockDb' @($db, $ok)) } catch { L "  (UnlockDb loi: $($_.Exception.Message))" } }
}
if ($ok) { L 'XONG'; exit 0 } else { exit 1 }
