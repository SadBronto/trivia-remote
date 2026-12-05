@echo off
setlocal

cd /d "%~dp0\.."
set MODE=%~1

where node >nul 2>nul
if errorlevel 1 (
  call :NeedsNode
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  call :NeedsNode
  exit /b 1
)

node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" >nul 2>nul
if errorlevel 1 (
  call :NeedsNode
  exit /b 1
)

if not exist "node_modules\qrcode" (
  if /i "%MODE%"=="hidden" (
    start "Trivia Remote Setup" cmd /k ""%~f0" visible"
    exit /b 0
  )

  echo Installing Trivia Remote dependencies...
  npm install
  if errorlevel 1 (
    echo.
    echo Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

npm run host
exit /b %errorlevel%

:NeedsNode
if /i "%MODE%"=="hidden" (
  start "Trivia Remote Setup" cmd /k ""%~f0" visible"
  exit /b 1
)

echo Trivia Remote needs Node.js 20 or newer.
echo.
echo Install the LTS version from:
echo https://nodejs.org/
echo.
echo After installing Node.js, run this launcher again.
start "" "https://nodejs.org/"
pause
exit /b 1
