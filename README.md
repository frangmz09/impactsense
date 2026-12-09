# ImpactSense

[![CI](https://github.com/frangmz09/impactsense/actions/workflows/ci.yml/badge.svg)](https://github.com/frangmz09/impactsense/actions/workflows/ci.yml)

Plataforma IoT wearable de bajo costo para medir el impacto tibial en corredores y ayudar a prevenir el síndrome de estrés tibial medial (MTSS). Dos nodos, uno por tibia, miden el pico de aceleración tibial (PTA) en cada zancada; la app lo muestra en vivo, avisa cuando supera un umbral y calcula el índice de simetría entre piernas. Un backend guarda el historial y un portal web permite que el kinesiólogo o entrenador siga a sus atletas.

Trabajo Final de Grado de Franco Gómez Delgado · Licenciatura en Tecnología de la Información · Universidad de Palermo (2026).

## Componentes

| Carpeta | Qué es |
|---|---|
| [`firmware-nodo/`](firmware-nodo) | Firmware del nodo (ESP32-C3 SuperMini + acelerómetro GY-521), PlatformIO. Detecta cada zancada y envía un PTA por Bluetooth LE. |
| [`app-mobile/`](app-mobile) | App en React Native (Expo): conexión a uno o dos nodos, asignación de lados, alerta, reporte con índice de simetría, CSV, plan de reentrenamiento y sincronización con el backend. |
| [`backend-api/`](backend-api) | API en Java 17 + Spring Boot: usuarios con JWT, historial de sesiones, comparación semanal, motor de recomendaciones y vínculo atleta–profesional. |
| [`portal-web/`](portal-web) | Portal del profesional en React + Vite: atletas por prioridad, panel semanal, evolución del PTA, indicaciones y sesiones revisadas. |
| [`hardware-3d/`](hardware-3d) | Carcasa del nodo en OpenSCAD y STL (la versión final es `v2b-plana/final`). |
| [`docs/`](docs) | Guía de fabricación de los nodos, pruebas con emulador y despliegue. |
| [`probar/`](probar) | Scripts de Windows para levantar el backend, el portal y las pruebas en una PC. |

## Pruebas automáticas

Cada push corre en GitHub Actions ([`ci.yml`](.github/workflows/ci.yml)):

- **Backend**: `mvn test` (dominio y API completa).
- **Punta a punta**: levanta el backend y corre `backend-api/scripts/emular-corredor.mjs`, que simula corredores con el gemelo digital del firmware y compara cada métrica del servidor con un cálculo independiente.
- **App**: `probar-simulador.mjs` (gemelo del nodo, BLE simulado, reconexión) y `probar-plan.mjs` (cadencia y plan).
- **Portal**: build de producción.

Los datos simulados solo sirven para verificar el software; las sesiones generadas así quedan marcadas y no se usan como resultados experimentales.
