@echo off
REM Health Buddy - restart only the AI service (port 8001) so code changes take effect.
REM Use this after editing anything in ai-service. Do NOT run as administrator.
cd /d "%~dp0"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":8001 .*LISTENING"') do taskkill /PID %%p /F >nul 2>&1
timeout /t 2 /nobreak >nul
start "Health Buddy service" /min cmd /c "cd /d "%~dp0ai-service" && .venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 > "%~dp0scripts\ai-service.log" 2>&1"
timeout /t 8 /nobreak >nul
echo AI service restarted on port 8001.
