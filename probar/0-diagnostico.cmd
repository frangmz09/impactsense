@echo off
chcp 65001 >nul
cd /d "%~dp0"
set LOG=%~dp0diagnostico.log
echo === Diagnostico del entorno (%date% %time%) > "%LOG%"
for %%T in (java mvn node npx adb emulator idea64 git) do (
  echo --- where %%T >> "%LOG%"
  where %%T >> "%LOG%" 2>&1
)
echo --- java -version >> "%LOG%"
java -version >> "%LOG%" 2>&1
echo --- mvn -v >> "%LOG%"
call mvn -v >> "%LOG%" 2>&1
echo --- node -v >> "%LOG%"
node -v >> "%LOG%" 2>&1
echo --- variables >> "%LOG%"
echo JAVA_HOME=%JAVA_HOME% >> "%LOG%"
echo ANDROID_HOME=%ANDROID_HOME% >> "%LOG%"
echo ANDROID_SDK_ROOT=%ANDROID_SDK_ROOT% >> "%LOG%"
echo --- SDK >> "%LOG%"
dir /b "%LOCALAPPDATA%\Android\Sdk" >> "%LOG%" 2>&1
echo --- AVDs >> "%LOG%"
"%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe" -list-avds >> "%LOG%" 2>&1
dir /b "%USERPROFILE%\.android\avd" >> "%LOG%" 2>&1
echo --- JDKs >> "%LOG%"
dir /b "%USERPROFILE%\.jdks" >> "%LOG%" 2>&1
dir /b "%ProgramFiles%\Java" >> "%LOG%" 2>&1
dir /b "%ProgramFiles%\Android" >> "%LOG%" 2>&1
dir /b "%ProgramFiles%\Eclipse Adoptium" >> "%LOG%" 2>&1
echo --- JetBrains / Maven >> "%LOG%"
dir /b "%ProgramFiles%\JetBrains" >> "%LOG%" 2>&1
dir /b "%LOCALAPPDATA%\Programs" >> "%LOG%" 2>&1
dir /b "%USERPROFILE%\.m2\wrapper\dists" >> "%LOG%" 2>&1
dir /b /s "%USERPROFILE%\.m2\wrapper\dists\*mvn.cmd" >> "%LOG%" 2>&1
echo --- puertos 8080 / 8081 >> "%LOG%"
netstat -ano | findstr ":8080 :8081" >> "%LOG%" 2>&1
echo === fin >> "%LOG%"
type "%LOG%"
echo.
echo Listo. Podes cerrar esta ventana.
timeout /t 30
