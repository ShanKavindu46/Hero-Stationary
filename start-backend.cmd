@echo off
setlocal
set "NODE_HOME=%~dp0.tools\node-v24.14.1-win-x64"
set "PATH=%NODE_HOME%;%PATH%"
cd /d "%~dp0backend"
"%NODE_HOME%\node.exe" src\server.js
if errorlevel 1 (
  echo.
  echo Backend failed to start.
  pause
)
