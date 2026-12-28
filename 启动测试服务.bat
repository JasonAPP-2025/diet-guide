@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo Starting local test server: http://127.0.0.1:8766/
echo Press Ctrl+C to stop.
start "" "http://127.0.0.1:8766/"
python serve.py 8766
if errorlevel 1 (
  echo.
  echo Failed to start. Please install Python 3 and make sure "python" is in PATH.
  if not defined DEPLOY_NO_PAUSE pause
  exit /b 1
)
exit /b 0
