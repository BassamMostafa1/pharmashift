@echo off
title PharmaShift - Frontend UI
color 0B
echo.
echo  ==========================================
echo   PharmaShift Frontend  ^|  localhost:5173
echo  ==========================================
echo.
cd /d "%~dp0frontend"

:: Install dependencies if node_modules missing
if not exist "node_modules\" (
    echo  [*] Installing dependencies for the first time...
    npm install --legacy-peer-deps
    echo.
)

echo  [*] Starting frontend...
npm run dev
pause
