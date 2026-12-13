#!/usr/bin/env bash
# Dong goi CC1Scaffold.bundle cho AutoCAD 2025 / 2026 / 2027.  Can .NET SDK 8 va 10.
set -euo pipefail
cd "$(dirname "$0")"
OUT=dist/CC1Scaffold.bundle
rm -rf "$OUT"; mkdir -p "$OUT/Contents/library"
build() { # nam tfm goi
  rm -rf src/CC1Scaffold.Acad/obj src/CC1Scaffold.Acad/bin
  dotnet build src/CC1Scaffold.Acad -c Release -p:AcadTfm=$2 -p:AcadPkgVer=$3 -o "$OUT/Contents/$1" -v q
  rm -f "$OUT/Contents/$1"/*.pdb "$OUT/Contents/$1"/*.deps.json
}
build 2025 net8.0-windows  25.0.1
build 2026 net10.0-windows 25.1.1
build 2027 net10.0-windows 26.0.0
cp ../library/CC1_Library.dxf "$OUT/Contents/library/"
cp -r ui "$OUT/Contents/ui"
cp ../library/catalog.json    "$OUT/Contents/library/"
dotnet run --project src/CC1Scaffold.Cli -c Release -- config "$OUT/Contents/library/cc1_config.json"
comp() { cat <<X
  <Components Description="AutoCAD $1">
    <RuntimeRequirements OS="Win64" Platform="AutoCAD*" SeriesMin="$2" SeriesMax="$2" />
    <ComponentEntry AppName="CC1Scaffold" Version="0.2.0" ModuleName="./Contents/$1/CC1Scaffold.dll"
                    AppDescription="CC1 - Giao Ringlock / giao nem" LoadOnAutoCADStartup="True" LoadOnCommandInvocation="False" />
  </Components>
X
}
{
cat <<X
<?xml version="1.0" encoding="utf-8"?>
<ApplicationPackage SchemaVersion="1.0" AutoLoadGroup="" Name="CC1 Scaffold" Description="Bo tri giao Ringlock / giao nem - CC1"
                    AppVersion="0.2.0" Author="CC1" ProductCode="{6F1A2B3C-4D5E-4F60-8A7B-9C0D1E2F3A4B}" UpgradeCode="{0A1B2C3D-4E5F-4061-9283-A4B5C6D7E8F9}">
  <CompanyDetails Name="CC1" />
X
comp 2025 R25.0; comp 2026 R25.1; comp 2027 R26.0
echo "</ApplicationPackage>"
} > "$OUT/PackageContents.xml"
echo "OK -> $OUT"
