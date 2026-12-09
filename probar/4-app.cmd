@echo off
chcp 65001 >nul
title ImpactSense - App (Expo, modo simulacion)
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
set PATH=%ANDROID_HOME%\platform-tools;%PATH%
cd /d "%~dp0..\app-mobile"
echo Dispositivos conectados:
adb devices
echo.
echo Compilando e instalando el dev client (la primera vez tarda varios minutos)...
del /q "%~dp0app.log" 2>nul
powershell -NoProfile -Command "cmd /c 'npx expo run:android 2>&1' | ForEach-Object { $_; [IO.File]::AppendAllText('%~dp0app.log', \"$_`r`n\") }"
pause
