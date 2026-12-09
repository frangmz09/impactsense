@echo off
rem Ejecuta cada linea de adb-comandos.txt como "adb <linea>" y guarda la salida en adb.log
set ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe
cd /d "%~dp0"
echo === %date% %time% > adb.log
for /f "usebackq delims=" %%L in ("adb-comandos.txt") do (
  echo ^> adb %%L >> adb.log
  "%ADB%" %%L >> adb.log 2>&1
)
