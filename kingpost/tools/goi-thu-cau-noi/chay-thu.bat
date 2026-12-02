@echo off
rem Chay thu cau noi ETABS - module Kingpost (lenh kingpost-doc). Bam dup de chay.
cd /d "%~dp0"
set "DOTNET=C:\Program Files\dotnet\dotnet.exe"
if not exist "%DOTNET%" goto thieudotnet

echo ============================================================
echo  THU CAU NOI ETABS - KINGPOST
echo  Truoc khi chay: ETABS 23 dang mo mo hinh kingpost, da chay phan tich.
echo ============================================================
echo.
echo Chon cach lay cot kingpost:
echo   G = theo GROUP trong ETABS
echo   C = theo cac cot DANG CHON tren ETABS
set "CACH=G"
set /p CACH=Nhap G hoac C (Enter = G): 
if /i "%CACH%"=="C" goto cotdangchon

set "GROUP=KINGPOST"
set /p GROUP=Nhap ten group kingpost (Enter = KINGPOST): 
echo.
echo ===== BUOC A: doc danh sach tang, group, to hop, tiet dien =====
"%DOTNET%" MctEtabs.dll --lenh kingpost-doc --group "%GROUP%" --ghi "%~dp0ket-qua-1.json"
echo.
echo Xem dong "toHopCo = ..." o tren de biet ten cac to hop.
set "TOHOP="
set /p TOHOP=Nhap ten to hop can lay, nhieu to hop cach nhau dau phay (Enter = bo qua): 
if "%TOHOP%"=="" goto xong
echo.
echo ===== BUOC B: lay noi luc =====
"%DOTNET%" MctEtabs.dll --lenh kingpost-doc --group "%GROUP%" --to-hop "%TOHOP%" --ghi "%~dp0ket-qua-2.json"
goto xong

:cotdangchon
echo.
echo ===== BUOC A: doc danh sach (cot dang chon) =====
"%DOTNET%" MctEtabs.dll --lenh kingpost-doc --chon --ghi "%~dp0ket-qua-1.json"
echo.
echo Xem dong "toHopCo = ..." o tren de biet ten cac to hop.
set "TOHOP="
set /p TOHOP=Nhap ten to hop can lay, nhieu to hop cach nhau dau phay (Enter = bo qua): 
if "%TOHOP%"=="" goto xong
echo.
echo ===== BUOC B: lay noi luc (cot dang chon) =====
"%DOTNET%" MctEtabs.dll --lenh kingpost-doc --chon --to-hop "%TOHOP%" --ghi "%~dp0ket-qua-3.json"
goto xong

:thieudotnet
echo Khong tim thay "%DOTNET%".
echo ETABS 22 tro len thuong da cai san .NET 8. Neu thieu, hay cai ".NET 8 Desktop Runtime" cua Microsoft roi chay lai.
pause
exit /b 1

:xong
echo.
echo ============================================================
echo  DA XONG. Hay chup man hinh cua so nay (Windows + Shift + S)
echo  va gui lai cac file ket-qua-*.json trong thu muc vua mo.
echo ============================================================
start "" explorer "%~dp0"
pause
