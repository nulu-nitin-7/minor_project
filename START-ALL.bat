@echo off
REM Health Buddy - start everything and open it in the browser.
REM STOP-ALL.bat closes it again. Do NOT run as administrator.
cd /d "%~dp0"
title Health Buddy
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\start-all.ps1"
echo.
echo You can close this window now.
pause
