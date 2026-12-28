@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "REPO_NAME=diet-guide"
echo Deploy diet-guide PWA to GitHub Pages...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\IPad主屏幕应用-方程求解\doc\deploy-github-pages.ps1" -ProjectDir "%~dp0." -RepoName "%REPO_NAME%"
if errorlevel 1 (
  echo Deploy failed.
  if not defined DEPLOY_NO_PAUSE pause
  exit /b 1
)
echo Done: https://jasonapp-2025.github.io/%REPO_NAME%/
if not defined DEPLOY_NO_PAUSE pause
exit /b 0
