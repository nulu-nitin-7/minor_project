@echo off
REM Health Buddy - one-click setup, build, test and start.
REM Double-click this file, or run it from a terminal.
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\setup-and-verify.ps1"
echo.
echo ==========================================================
echo Finished. Full log: scripts\setup-log.txt
echo ==========================================================
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\start-all.ps1"
echo.
echo You can close this window now.
pause
