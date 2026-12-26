@echo off
rem Double-click to play. Close this window to stop.
cd /d "%~dp0"
set "PATH=%PATH%;%USERPROFILE%\.local\node"
if not exist node_modules call npm install
start "" /min cmd /c "timeout /t 5 >nul & start http://localhost:5173"
node scripts\dev.mjs
pause
