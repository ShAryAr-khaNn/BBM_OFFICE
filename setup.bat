@echo off
rem Double-click this file. The first time it sets everything up, later it just starts BBM.
title BBM
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0local\setup.ps1"
echo.
pause
