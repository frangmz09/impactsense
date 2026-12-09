@echo off
chcp 65001 >nul
title ImpactSense - Portal profesional (http://localhost:5173)
cd /d "%~dp0..\portal-web"
if not exist node_modules (
  echo Instalando dependencias del portal (solo la primera vez^)...
  call npm install --no-audit --no-fund
)
echo Abriendo http://localhost:5173 ... (el backend tiene que estar corriendo: 1-backend.cmd^)
call npm run dev -- --open
pause
