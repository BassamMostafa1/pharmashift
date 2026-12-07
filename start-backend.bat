@echo off
title PharmaShift - Backend API
color 0A
echo.
echo  ==========================================
echo   PharmaShift Backend  ^|  localhost:5000
echo  ==========================================
echo.
cd /d "%~dp0backend"
dotnet run --project PharmaShift.API.csproj
pause
