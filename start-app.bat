@echo off
cd /d "%~dp0"
echo Starting the server and the website in two windows...
start "Academic Tracker - server" /D "%~dp0server" cmd /k npm run dev
start "Academic Tracker - website" /D "%~dp0client" cmd /k npm run dev
timeout /t 8 >nul
start "" http://localhost:5173
