@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. Install Node.js, then run this file again.
  pause
  exit /b 1
)

node -e "process.exit(Number(process.versions.node.split('.')[0]) < 22 || (Number(process.versions.node.split('.')[0]) === 22 && Number(process.versions.node.split('.')[1]) < 13) ? 1 : 0)"
if errorlevel 1 (
  echo Update Node.js to version 22.13 or newer.
  pause
  exit /b 1
)

if not exist "node_modules\express\package.json" (
  echo Installing project dependencies. Internet is needed for this first step.
  call npm ci
  if errorlevel 1 (
    echo Dependency installation failed. Check your internet connection.
    pause
    exit /b 1
  )
)

set "DEMO_MODE=1"
set "TRANSLATE_AUTO_START=0"
set "MYSQL_URL="
set "REPORT_STANDALONE=0"
set "PORT=3000"
echo Starting Avenue Cars at http://localhost:3000
echo Keep this window open while reviewing the site. Press Ctrl+C to stop.
node scripts\demo-launch.js
if errorlevel 1 (
  echo Could not start Avenue Cars. Check whether port 3000 is already in use.
  pause
  exit /b 1
)
