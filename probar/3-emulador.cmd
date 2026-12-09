@echo off
title ImpactSense - Emulador Android
set ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk
"%ANDROID_HOME%\emulator\emulator.exe" -avd truco -netdelay none -netspeed full > "%~dp0emulador.log" 2>&1
