@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js first from https://nodejs.org then run this again. & pause & exit /b)
if not exist node_modules\sharp call npm install --no-audit --no-fund
start "" /b cmd /c "timeout /t 12 /nobreak >nul & start http://localhost:4000"
node core/serve.js
pause
