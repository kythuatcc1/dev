#!/usr/bin/env bash
# Dong goi CC1BPTC.bundle (ban 0.3, lam viec theo phan he: ket cau -> rai giao -> mat cat/thong ke) cho AutoCAD 2025 / 2026 / 2027.
# Can .NET SDK 8 va 10.
set -euo pipefail
cd "$(dirname "$0")"
OUT=dist/CC1BPTC.bundle
rm -rf "$OUT"; mkdir -p "$OUT/Contents/library"
build() { # nam tfm goi
  rm -rf src/CC1Bptc.Acad/obj src/CC1Bptc.Acad/bin
  dotnet build src/CC1Bptc.Acad -c Release -p:AcadTfm=$2 -p:AcadPkgVer=$3 -o "$OUT/Contents/$1" -v q
  rm -f "$OUT/Contents/$1"/*.pdb "$OUT/Contents/$1"/*.deps.json
}
build 2025 net8.0-windows  25.0.1
build 2026 net10.0-windows 25.1.1
build 2027 net10.0-windows 26.0.0
cp ../library/CC1_Library.dxf "$OUT/Contents/library/"
cp ../library/catalog.json    "$OUT/Contents/library/"
dotnet run --project src/CC1Scaffold.Cli -c Release -- config "$OUT/Contents/library/cc1_config.json"
comp() { cat <<X
  <Components Description="AutoCAD $1">
    <RuntimeRequirements OS="Win64" Platform="AutoCAD*" SeriesMin="$2" SeriesMax="$2" />
    <ComponentEntry AppName="CC1BPTC" Version="0.3.0" ModuleName="./Contents/$1/CC1BPTC.dll"
                    AppDescription="CC1 BPTC - Bien phap giao chong san, dam" LoadOnAutoCADStartup="True" LoadOnCommandInvocation="False" />
  </Components>
X
}
{
cat <<X
<?xml version="1.0" encoding="utf-8"?>
<ApplicationPackage SchemaVersion="1.0" AutoLoadGroup="" Name="CC1 BPTC" Description="Bien phap giao chong Ringlock / giao nem - CC1"
                    AppVersion="0.3.0" Author="CC1" ProductCode="{3C7E9A41-2B6D-4F18-9E53-7A0C4D21B8F6}" UpgradeCode="{8D24F0B9-61C3-4A7E-B5D2-0F9E3A6C1B47}">
  <CompanyDetails Name="CC1" />
X
comp 2025 R25.0; comp 2026 R25.1; comp 2027 R26.0
echo "</ApplicationPackage>"
} > "$OUT/PackageContents.xml"
echo "OK -> $OUT"
