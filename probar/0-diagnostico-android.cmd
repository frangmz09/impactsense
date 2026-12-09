@echo off
set LOG=%~dp0diagnostico-android.log
set SDK=%LOCALAPPDATA%\Android\Sdk
echo --- system-images > "%LOG%"
dir /b /s /ad "%SDK%\system-images" >> "%LOG%" 2>&1
echo --- platforms >> "%LOG%"
dir /b "%SDK%\platforms" >> "%LOG%" 2>&1
echo --- build-tools >> "%LOG%"
dir /b "%SDK%\build-tools" >> "%LOG%" 2>&1
for %%A in ("%USERPROFILE%\.android\avd\*.ini") do (
  echo --- %%A >> "%LOG%"
  type "%%A" >> "%LOG%"
)
for /d %%D in ("%USERPROFILE%\.android\avd\*.avd") do (
  echo --- %%D\config.ini >> "%LOG%"
  type "%%D\config.ini" >> "%LOG%" 2>&1
)
echo --- hypervisor >> "%LOG%"
"%SDK%\emulator\emulator.exe" -accel-check >> "%LOG%" 2>&1
echo --- sdkmanager >> "%LOG%"
dir /b "%SDK%\cmdline-tools" >> "%LOG%" 2>&1
