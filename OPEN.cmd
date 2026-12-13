@echo off
setlocal
cd /d "%~dp0"
if not exist ".env" (
 echo Copy .env.example to .env and configure your own service credentials.
 pause
 exit /b 1
)
if not exist "node_modules" (
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node agent.js
if errorlevel 1 pause
