@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.12 or newer first. & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd (
  call npm ci || (pause & exit /b 1)
)
call npm run build || (pause & exit /b 1)
echo Use the configured host and port shown below.
call npm start
pause
