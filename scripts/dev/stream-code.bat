@echo off
cd /d "%~dp0..\.."
start "Dev Stream" node scripts/dev/stream-dashboard.mjs
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4178"
