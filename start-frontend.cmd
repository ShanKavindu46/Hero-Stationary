@echo off
setlocal
set "NODE_HOME=%~dp0.tools\node-v24.14.1-win-x64"
set "PATH=%NODE_HOME%;%PATH%"
cd /d "%~dp0frontend"
call "%NODE_HOME%\npm.cmd" run dev

