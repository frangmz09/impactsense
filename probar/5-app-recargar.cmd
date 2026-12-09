@echo off
chcp 65001 >nul
title ImpactSense - Metro (recarga con cache limpia)
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
set PATH=%ANDROID_HOME%\platform-tools;%PATH%
cd /d "%~dp0..\app-mobile"
del /q "%~dp0metro.log" 2>nul
powershell -NoProfile -Command "cmd /c 'npx expo start -c --android 2>&1' | ForEach-Object { $_; [IO.File]::AppendAllText('%~dp0metro.log', \"$_`r`n\") }"
pause
