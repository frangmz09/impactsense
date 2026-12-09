@echo off
rem Lista en el backend las ultimas sesiones del corredor de prueba "empeora" (para ver la que subio la app).
cd /d "%~dp0"
powershell -NoProfile -Command "$t=(Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/auth/login -ContentType 'application/json' -Body '{\"email\":\"corredor.empeora@sim.impactsense.test\",\"password\":\"simulacion-1234\"}').token; $r=Invoke-RestMethod -Uri 'http://localhost:8080/api/sesiones?pagina=0&tamanio=3' -Headers @{Authorization=\"Bearer $t\"}; $r.contenido | ForEach-Object { '{0} | {1} | {2} | {3}s | SI={4} | {5}' -f $_.id,$_.inicio,$_.modo,$_.duracionSegundos,$_.indiceSimetriaPct,$_.etiqueta; $_.lados | ForEach-Object { '    {0}: {1} zancadas, PTA prom {2:N2} g, max {3:N2} g' -f $_.lado,$_.zancadas,$_.ptaPromedio,$_.ptaMax } } | Out-File -Encoding utf8 sesiones.txt; Get-Content -Encoding utf8 sesiones.txt"
pause
