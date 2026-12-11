@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.12 or newer first. & pause & exit /b 1)
call npm install || (pause & exit /b 1)
call npm run build || (pause & exit /b 1)
echo Open http://127.0.0.1:18765 after the server starts.
call npm start
pause
