@echo off
setlocal
start "Hero Backend" "%~dp0start-backend.cmd"
timeout /t 3 /nobreak >nul
start "Hero Frontend" "%~dp0start-frontend.cmd"
