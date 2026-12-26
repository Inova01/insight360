@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Installez Node.js 24 avant de lancer Insight360.
  pause
  exit /b 1
)
echo Serveur local uniquement. Gardez cette fenetre ouverte.
node build-worker.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
node local-server.mjs
pause
