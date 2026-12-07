#!/usr/bin/env bash
# Tao bo cai CC1Scaffold-Setup.exe (khong can quyen admin, cai vao %APPDATA%\Autodesk\ApplicationPlugins).
set -euo pipefail
cd "$(dirname "$0")"
./build-bundle.sh
rm -f dist/CC1Scaffold.bundle/Contents/*/*.xml
python3 - <<'P'
import zipfile,os
root='dist/CC1Scaffold.bundle'
with zipfile.ZipFile('installer/CC1Setup/payload.zip','w',zipfile.ZIP_DEFLATED) as z:
    for d,_,fs in os.walk(root):
        for f in fs:
            p=os.path.join(d,f); z.write(p,os.path.relpath(p,root).replace(os.sep,'/'))
P
rm -rf installer/CC1Setup/obj installer/CC1Setup/bin
dotnet publish installer/CC1Setup -c Release -r win-x64 --self-contained ${SELF_CONTAINED:-false} -p:PublishSingleFile=true -p:EnableCompressionInSingleFile=${SELF_CONTAINED:-false} -p:IncludeNativeLibrariesForSelfExtract=true -o dist/installer -v q
cp dist/installer/CC1Scaffold-Setup.exe dist/CC1Scaffold-Setup.exe
rm -rf dist/installer
ls -la dist/CC1Scaffold-Setup.exe
