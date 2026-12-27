@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (
  echo Please install Node.js 22 or newer, or use the standalone HTML preview.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:4173/showroom in Chrome or Edge.
echo Keep this window open while reviewing. Press Ctrl+C to stop.
node preview.mjs
if errorlevel 1 pause
