@echo off
chcp 65001 >nul
title ImpactSense - Corredores emulados
cd /d "%~dp0..\backend-api"
del /q "%~dp0corredores.log" 2>nul
powershell -NoProfile -Command "cmd /c 'node --no-warnings scripts\emular-corredor.mjs 2>&1' | ForEach-Object { $_; [IO.File]::AppendAllText('%~dp0corredores.log', \"$_`r`n\") }"
echo.
pause
