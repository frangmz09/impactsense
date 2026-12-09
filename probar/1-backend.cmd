@echo off
chcp 65001 >nul
title ImpactSense - Backend (Spring Boot)
cd /d "%~dp0..\backend-api"
echo ============================================================
echo  1/2  mvn test  (primera compilacion real del backend)
echo ============================================================
del /q "%~dp0backend-test.log" 2>nul
powershell -NoProfile -Command "cmd /c 'mvn -B test 2>&1' | ForEach-Object { $_; [IO.File]::AppendAllText('%~dp0backend-test.log', \"$_`r`n\") }; exit $LASTEXITCODE"
if errorlevel 1 (
  echo.
  echo *** Los tests fallaron. Ver probar\backend-test.log ***
  pause
  exit /b 1
)
echo.
echo ============================================================
echo  2/2  mvn spring-boot:run  (queda corriendo en :8080)
echo ============================================================
del /q "%~dp0backend-run.log" 2>nul
powershell -NoProfile -Command "cmd /c 'mvn -B spring-boot:run 2>&1' | ForEach-Object { $_; [IO.File]::AppendAllText('%~dp0backend-run.log', \"$_`r`n\") }"
pause
