@echo off
REM Health Buddy - close the website, the server, the AI service and the database.
REM Accounts and reports are kept. START-ALL.bat starts it again.
cd /d "%~dp0"
title Health Buddy
echo Closing Health Buddy...
powershell -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\stop-all.ps1"
if errorlevel 1 (
  echo.
  echo Something is still open. Restart the laptop to close it.
  pause
  exit /b 1
)
echo.
echo Everything is closed. Your data is kept.
timeout /t 8
