@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Thu Vien Bien Phap CC1
node src\app\server.js
if errorlevel 1 pause
