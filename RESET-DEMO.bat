@echo off
REM Health Buddy - put the demo accounts back to how they started.
REM Use it after showing the project to someone. Health Buddy must be running.
cd /d "%~dp0backend"
title Health Buddy
echo This puts the 8 demo accounts back to how they started.
echo Anything added to those accounts is removed.
echo Accounts that people made themselves are not touched.
echo.
choice /C YN /M "Reset the demo accounts now"
if errorlevel 2 exit /b 0
echo.
call npm run --silent demo:reset
if errorlevel 1 (
  echo.
  echo The reset did not finish. Double-click START-ALL.bat, wait for the browser
  echo to open, then try this again.
) else (
  echo.
  echo Done. Sign in again to see the demo accounts as they started.
)
pause
