# Pruebas sin hardware: nodos emulados + backend + app en el emulador de Android

Sirve para probar todo el software (app, sincronización, backend, panel del profesional) mientras los dos nodos
no están armados. Cuando lleguen los componentes, se apaga la simulación con una línea del `.env` y se repiten los
mismos casos con los nodos reales.

> **Los datos simulados no van al paper.** Sirven para probar el software, no como resultados experimentales.
> Por eso cada sesión que sube la app en modo simulación lleva la etiqueta `[SIMULADO]`, y la app muestra
> "SIMULACIÓN" en la pantalla de inicio y "SIMULADO" en el encabezado mientras mide.

## Qué se emula

```
 Corredor virtual           MPU6050 virtual                Firmware (traducido)            App / Backend
 ───────────────────        ─────────────────────          ─────────────────────           ─────────────
 85 zancadas/min por   →    x, y, z cada 5 ms (200 Hz) →   calibra gravedad_base,     →    recibe "6.23"
 pierna, PTA según el       ruido, inclinación,            umbral 1,5 g, histéresis,       por BLE (base64),
 escenario, vibración,      saturación ±16 g por eje,      cooldown 200 ms                 igual que con el
 fase de apoyo y balanceo   2048 LSB/g                     → un pico por zancada           nodo real
```

- `app-mobile/src/ble/gemeloFirmware.js`: el "gemelo" del nodo. La detección de picos es una traducción línea por
  línea de `loop()` en `firmware-nodo/src/main.cpp`. **Si se cambia el firmware, hay que cambiar esto también.**
- `app-mobile/src/ble/BleManagerSimulado.js`: reemplaza a `BleManager` de react-native-ble-plx con la misma API
  que usa `App.js` (escaneo, conexión, notificaciones). El resto de la app no se entera de que es una simulación.
- `backend-api/scripts/emular-corredor.mjs`: corredores virtuales que le suben dos semanas de sesiones al backend
  y verifican el panel semanal, los consejos y el portal del profesional.

Qué **no** se emula: la radio Bluetooth (alcance, cortes de conexión, interferencia), la latencia real del
biofeedback ni el consumo de batería. Eso se prueba sí o sí con los nodos.

## 1. Backend

En `backend-api/` (necesita JDK 17 o superior):

```powershell
mvn test              # primera compilación real del backend: si falla, avisá con el error
mvn spring-boot:run   # queda escuchando en http://localhost:8080 (base H2 en memoria)
```

O desde IntelliJ: abrir `backend-api/pom.xml`, correr `ImpactSenseApiApplication`.
Comprobar que responde: <http://localhost:8080/actuator/health> → `{"status":"UP"}`.

## 2. Corredores emulados contra el backend

Con el backend corriendo, en otra terminal, también en `backend-api/`:

```powershell
node scripts/emular-corredor.mjs
```

Crea una kinesióloga y seis atletas, uno por historia, con entre dos y cuatro semanas de sesiones de 10 minutos:

| Historia | Qué simula | Tiene que disparar |
|---|---|---|
| `estable` | Dos nodos, carrera normal las dos semanas | `TODO_EN_RANGO`, semáforo verde |
| `empeora` | Semana anterior normal, esta semana PTA ≈ 8,7 g | `PTA_EN_ZONA_DE_RIESGO`, `ZONA_DE_RIESGO_SOSTENIDA`, `VILR_EN_SUBIDA`, semáforo rojo |
| `asimetria` | Dos nodos, la derecha impacta ≈ 25 % más | `ASIMETRIA_ENTRE_PIERNAS` (Opción A) |
| `un-sensor` | Un nodo alternando de pierna en cada salida | `ASIMETRIA_ENTRE_SESIONES` (Opción B) |
| `sobrecarga` | Una salida por semana durante 3 semanas y 3 esta semana | `CARGA_EN_SUBIDA` (relación aguda:crónica ≈ 2,00) |
| `reentrenamiento` | Evaluación del plan a ≈ 8,7 g y 6 sesiones en las que el PTA baja | Plan 6/8, objetivo ≈ 4,4 g, reducción ≈ 35 % |

Para cada sesión compara las métricas que calcula el servidor (PTA, VILR, % en riesgo, índice de simetría,
cadencia) con un cálculo independiente hecho en el script con la misma fórmula, y lo mismo con el panel semanal,
la carga acumulada de las últimas 4 semanas y el progreso del plan. Un `planSesion` fuera de 0–8 tiene que dar 400. Después prueba
que la kinesióloga vea el mismo panel, el historial y el CSV, y las reglas de acceso: 401 sin token, 403 de un
atleta en rutas de profesional, 404 sin vínculo, 400 con una muestra de 45 g o una contraseña corta.
Termina con `N OK, 0 fallas`; cada `FALLA` dice qué se esperaba.

Opciones: `--historia empeora` (una sola), `--minutos 30`, `--semilla 7`, `--url http://...`.
La base es en memoria: **reiniciá el backend antes de volver a correrlo** para que los números den de cero.

Las cuentas quedan creadas para usarlas desde la app: `corredor.empeora@sim.impactsense.test`,
`corredor.asimetria@sim.impactsense.test`, etc., y `kinesiologa@sim.impactsense.test`, todas con la clave
`simulacion-1234`.

## 3. La app en el emulador de Android

### `.env` de `app-mobile/`

Agregar (o cambiar) estas líneas:

```ini
EXPO_PUBLIC_SIMULAR_NODOS=2          # 0 o vacío = Bluetooth real | 1 o IZQ | DER | 2 (bilateral)
EXPO_PUBLIC_SIM_ESCENARIO=normal     # normal | riesgo | asimetrico | fatiga | caida
EXPO_PUBLIC_SIM_VELOCIDAD=1          # 1 = tiempo real; 5 = cinco veces más rápido (máx. 20)
EXPO_PUBLIC_SIM_CORTE=               # LADO:N:M apaga ese nodo a los N s de conectarlo y lo prende M s después
EXPO_PUBLIC_API_URL=http://10.0.2.2:8080
```

`10.0.2.2` es la dirección con la que el emulador de Android ve a tu PC (`localhost` adentro del emulador es el
propio emulador). En un teléfono real va la IP de la PC en el Wi-Fi, por ejemplo `http://192.168.0.15:8080`.
El HTTP sin TLS ya está permitido en los builds de desarrollo (`android/app/src/debug/AndroidManifest.xml`).

Las variables `EXPO_PUBLIC_*` se fijan al armar el bundle: **después de cambiar el `.env`, reiniciá Metro con
`npx expo start -c`** (el `-c` limpia la caché).

### Emulador

1. Android Studio → *Device Manager* → crear un dispositivo (por ejemplo Pixel 7, imagen API 34 o 35) y encenderlo.
2. La primera vez, en `app-mobile/`: `npx expo run:android` (compila el dev client y lo instala en el emulador).
   Expo Go no sirve: el log de Expo ya mostró que el proyecto es incompatible con esa versión, y además no trae
   react-native-ble-plx.
3. Las siguientes veces alcanza con `npx expo start -c` y apretar `a`.

La pantalla de inicio tiene que mostrar el cartel rojo `SIMULACIÓN · 2 nodos · normal`. En la consola de Metro
aparece `[SIM] Nodo IZQ conectado. gravedad_base = 1.00xx g`, igual que el monitor serie del nodo real.

### Casos de prueba

Marcar cada uno. Los que dicen "regresión" cubren errores que ya se corrigieron una vez.

| # | `.env` | Qué hacer | Qué tiene que pasar |
|---|---|---|---|
| 1 | `NODOS=1`, `normal` | Conectar, elegir pierna, ensayo de 1 min, finalizar | Pregunta "¿en qué pierna lo llevás hoy?"; valores en vivo entre 4 y 7,5 g; ≈ 85 zancadas por minuto en el reporte |
| 2 | `NODOS=DER`, `normal` | Conectar, elegir **pierna izquierda**, ensayo, finalizar | El ensayo NO queda vacío y el reporte dice pierna izquierda (regresión del fix `6c10f69`) |
| 3 | `NODOS=2`, `normal` | Conectar, ensayo de 2 min | Entra en modo bilateral solo, dos valores y dos series en el gráfico; índice de simetría entre −5 y +5 % |
| 4 | `NODOS=2`, `asimetrico` | Ensayo de 2 min | Índice de simetría ≈ +25 % en rojo (supera el umbral de 15 %) y "Pierna derecha con más impacto" |
| 5 | `NODOS=1`, `riesgo` | Ensayo de 2 min con el umbral en 10 g | Notificación de impacto crítico con sonido, como mucho una cada 15 s; reporte con PTA máximo > 10 g |
| 6 | `NODOS=1`, `fatiga`, `VELOCIDAD=5` | Ensayo de 2 min reales (= 10 de carrera) | El gráfico en vivo sube de ≈ 5,5 a ≈ 8,5 g |
| 7 | `NODOS=1`, `caida` | Ensayo de 1 min | Un golpe cada 2 s, de ≈ 25 g (más que los ±16 g por eje: la magnitud 3D sí lo mide) |
| 8 | Cualquiera, con API | Iniciar sesión con `corredor.empeora@sim.impactsense.test` → "Mi progreso" | Semáforo rojo y los consejos de la historia `empeora` (correr antes el paso 2) |
| 9 | Igual que 8 | Hacer un ensayo y finalizar | Se sube solo; en el backend queda con etiqueta `[SIMULADO] …` (`GET /api/sesiones`) |
| 10 | Igual que 8 | Apagar el backend, hacer un ensayo, volver a prender el backend y reabrir la app | Mientras está apagado queda pendiente en la cola; al volver se sube y no se pierde nada |
| 11 | Cualquiera | Exportar CSV y compartir resumen | El CSV tiene `Lado,Muestra,PTA_Aceleracion_g,VILR_Instantaneo_g_ms` y una fila por zancada |
| 12 | Cualquiera | Desconectar y volver a conectar | Vuelve a la pantalla inicial y reconecta sin reiniciar la app |
| 13 | `NODOS=0` (o borrar la línea) | Abrir la app | Sin cartel de simulación; pide permisos de Bluetooth como siempre (regresión: el modo real no cambió) |
| 14 | Con API, sesión iniciada | Cuenta → Compartir con mi profesional → `kinesiologa@sim.impactsense.test` | "Listo: Kinesióloga (simulada) ya puede ver tu progreso" y aparece en la lista |
| 15 | Igual que 14 | Compartir con un email que no es de profesional (por ejemplo otro corredor) | "No hay un profesional registrado con ese email." |
| 16 | Igual que 14 | Dejar de compartir | Desaparece de la lista y deja de verse en el portal al tocar «Actualizar» |
| 17 | `NODOS=2`, `normal` | Ensayo de 2 min, finalizar | El reporte muestra cadencia ≈ 170 ppm (85 zancadas por pierna) y la carga de impacto acumulada |
| 18 | `NODOS=1`, `riesgo` | Header → «Plan» → empezar la evaluación (5 min, sin feedback) | Al terminar, el plan muestra el objetivo = 50 % del PTA de la evaluación |
| 19 | Igual que 18 | Sesión 1 del plan | Banner con el tiempo que falta; vibración corta en cada zancada por encima del objetivo y una larga al cumplir el tiempo |
| 20 | Igual que 18, `VELOCIDAD=5` | Avanzar hasta la sesión 5 | El feedback aparece solo en los bloques indicados (inicio, mitad, fin) y el banner dice cuándo está apagado |
| 21 | Con API, después de 18 | Iniciar sesión y subir las sesiones del plan | En el portal, el atleta muestra la tarjeta del plan con barras por sesión y la línea del objetivo |
| 22 | `NODOS=2`, `SIM_CORTE=DER:20:15` | Conectar, iniciar el ensayo enseguida y esperar | A los 20 s: vibración, notificación «El sensor derecho se desconectó» y banda roja «Reconectando solo…»; a los ~35 s vuelve solo («volvió»). El reporte muestra «Cortes de conexión: Pierna derecha: 1 corte, ~15 s sin datos» |
| 23 | `NODOS=2`, `SIM_CORTE=DER:10:300` | Conectar y esperar más de 3 min | Pasados 3 min de intentos, la banda dice «No responde» con el botón «Reintentar» (el nodo sigue apagado: el reintento vuelve a fallar) |
| 24 | `NODOS=2`, `SIM_CORTE=DER:10:15` | Desconectar a mano mientras está «Reconectando» | No vuelve a conectar solo ni avisa: queda en la pantalla inicial (regresión: desconectar a mano no dispara la reconexión) |
| 25 | Con API, portal abierto como `kinesiologa@sim…` | Copiar el código de la barra del portal; en la app: Cuenta → Compartir con mi profesional → pegar el código (en minúsculas o sin guion también anda) | «Listo: … ya puede ver tu progreso» y el atleta aparece en el portal al tocar «Actualizar» |
| 26 | Igual que 25 | En el portal, dejarle una nota y un límite de 7,5 g; en la app, volver a la pantalla en reposo | Tarjeta «Indicación de …» con la nota; el slider queda en 7,5 g; si se mueve, aparece «Usar este límite» |
| 27 | Igual que 25 | Hacer un ensayo en la app; en el portal, «Actualizar» | El atleta muestra «1 nueva» y la fila se resalta; al tildarla o con «Marcar todas como revisadas» el contador baja a 0 |

## 4. Portal web del profesional

Con el backend prendido: doble clic en `probar\6-portal.cmd` (la primera vez instala dependencias) o, en
`portal-web/`, `npm install` y `npm run dev`. Se abre <http://localhost:5173>.

Entrar con `kinesiologa@sim.impactsense.test` (clave `simulacion-1234`, creada por el paso 2). Tiene que mostrar:

- Los cuatro corredores ordenados por prioridad: `empeora` primero, en rojo y con 3 alertas.
- Al elegir uno: últimos 7 días vs. los 7 anteriores, variación semanal, consejos, gráfico del PTA por pierna sobre
  las bandas del paper, historial y botón CSV en cada sesión.
- Una cuenta de atleta no puede entrar al portal. Una cuenta de profesional nueva, sin vínculos, ve cómo pedirle
  al atleta que comparta.
- Si en la app el atleta deja de compartir (caso 16), al tocar «Actualizar» desaparece de la lista.
- `corredor.sobrecarga…`: tarjeta de carga con relación aguda:crónica ≈ 2,00 y el consejo `CARGA_EN_SUBIDA`.
- `corredor.reentrenamiento…`: tarjeta del plan con 6 de 8 sesiones, objetivo ≈ 4,4 g y reducción ≈ 35 %; en el
  historial, la columna de cadencia y el chip «plan N».

## 5. Chequeo rápido del simulador (sin emulador)

En `app-mobile/`:

```powershell
node scripts/probar-simulador.mjs
```

47 chequeos: calibración ≈ 1,000 g, 85 zancadas/min sin dobles conteos, nunca dos picos dentro del cooldown,
cada escenario en su rango, magnitud 3D > 16 g en el drop test, y que `BleManagerSimulado` entregue los valores
igual que el nodo real (base64 → texto → `parseFloat`), recalibración por BLE, y la reconexión automática (reintentos,
límite, cancelar, cortes del reporte, apagar y prender un nodo simulado). Tiene que terminar con `47 OK, 0 fallas`.

Y para la cadencia y el plan de reentrenamiento (sesiones, objetivo, feedback que se retira, vibración):

```powershell
node scripts/probar-plan.mjs
```

Tiene que terminar con `20 OK, 0 fallas`.

## Para la defensa

Si preguntan cómo se probó el software antes de tener los nodos: con un **gemelo digital del nodo** que genera la
señal cruda del acelerómetro y la pasa por el mismo algoritmo de detección del firmware, conectado a la app a
través de una implementación simulada de la interfaz BLE (inyección de dependencias: la app no cambia, cambia el
proveedor de datos), y un script de pruebas de punta a punta contra la API. Los resultados del paper salen
únicamente de los nodos reales.
