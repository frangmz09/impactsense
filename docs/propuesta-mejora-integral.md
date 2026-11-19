# Propuesta de Mejora Integral — ImpactSense

Nov 7, 2026 · Fran

> Copia en el repo del documento vivo: https://claude.ai/artifact/N9eJfW59fwSZzfTg7hJcYx (copiada el 19/11/2026). Es el análisis del 7/11: decisiones posteriores la actualizan. El 16/11 se decidió **no fabricar la PCB** (se presenta como diseño con BOM validado) y el 17/11 que los dos nodos se arman en placa perforada con el hardware del prototipo (ver `guia-fabricacion-nodos.md`).

## Resumen ejecutivo

Conviene incorporar la medición bilateral (un nodo por pierna, para un índice de simetría/balance) como mejora de esta entrega, pero construyendo un segundo nodo del MISMO diseño de PCB en vez de duplicar el trabajo de diseño: los fabricantes (JLCPCB/PCBWay) tienen pedidos mínimos de 5 a 10 placas de cualquier forma, así que el costo real de la segunda unidad es solo su set de componentes (\~USD 15 más) y una correa/carcasa extra — no una segunda PCB desde cero.

Lo que sí suma trabajo nuevo: firmware que identifique cada nodo como izquierdo/derecho, la app manejando dos conexiones BLE simultáneas (confirmado que `react-native-ble-plx` lo soporta) y el cálculo del índice de simetría. Nada de esto es grande, pero compite por el mismo tiempo que el resto de la hoja de ruta (backend, portal) antes del 7/12.

Si llegado el momento no alcanza para tener las DOS unidades armadas y validadas, la Opción B de este documento da casi el mismo valor narrativo ("el sistema ya contempla el balance entre piernas") con una sola unidad y cero riesgo de fabricación adicional.

De paso, la validación del BOM contra datasheets reales encontró un hallazgo concreto que conviene corregir ya: el regulador `AMS1117-3.3` previsto no es buena opción para alimentarse de una LiPo de una celda — ver la sección BOM.

## Contexto y motivación

El dispositivo actual mide PTA y VILR en UNA sola pierna. Eso deja un punto ciego relevante para MTSS: hay trabajos académicos que estudian la asimetría entre piernas como factor en lesiones por sobreuso en corredores, entre ellos un estudio retrospectivo sobre diferencias lado a lado en susceptibilidad a lesiones por sobreuso, y trabajos más recientes que buscan predecir lesiones óseas por estrés a partir de variables biomecánicas y asimetría ([Side-to-side differences in overuse running injury susceptibility](https://www.researchgate.net/publication/51414088_Side-to-side_differences_in_overuse_running_injury_susceptibility_A_retrospective_study); [Can biomechanical variables and asymmetry predict bone stress injuries in collegiate distance runners?](https://www.researchgate.net/publication/392106771_Can_biomechanical_variables_and_asymmetry_predict_bone_stress_injuries_in_collegiate_distance_runners)). Corrección (16/11): verificado el estudio de Zifchock et al. (Human Movement Science, 2008), la asimetría NO fue mayor en los corredores lesionados que en los sanos, así que cierta asimetría es normal. Por eso el paper v3 presenta el índice de simetría como herramienta de seguimiento individual (por ejemplo, para la vuelta a correr después de una lesión), no como predictor de lesión.

Es además directamente relevante a la historia personal que ya está en el paper: una lesión unilateral (como la periostitis que tuvo Fran) típicamente genera compensación — la pierna sana absorbe más carga mientras la lesionada se protege, o al revés al volver a correr. Un sistema que solo mide una pierna no puede detectar eso, y es justamente el tipo de hallazgo que un índice de simetría podría mostrarle al propio Fran sobre su recuperación.

Restricción de tiempo real: entrega de material el 7/12/2026, defensa el 17/12/2026, con la hoja de ruta completa (PCB + backend + el resto) ya definida como parte de esta entrega desde hoy. Cualquier mejora nueva entra en ese mismo presupuesto de tiempo, no aparte.

## Opción A — Sistema bilateral (dos nodos, uno por pierna)

Cada nodo es el mismo diseño de PCB; un puente de soldadura o un GPIO con pull-up fijo en firmware decide si arranca como "izquierdo" o "derecho". Los dos se conectan por BLE directo al teléfono (no entre sí) y la app/backend combinan ambas señales para calcular el índice de simetría.

**Precedente comercial**: RunScribe vende exactamente este esquema — se comercializa como par (un pod por zapatilla), con un modo "Symmetry" en el dashboard que compara métricas L/R en simultáneo y marca los desbalances. Cada pod sincroniza por Bluetooth directo con la app del teléfono, igual que se plantea aquí ([RunScribe Plus Review](https://the5krunner.com/2018/01/05/runscribe-plus-review-running-power-meter/)). Esto no es una idea especulativa: ya existe como producto validado en el mercado del running, lo cual es un buen argumento para la defensa.

**Factibilidad BLE confirmada**: en el repositorio de `react-native-ble-plx` (la librería que ya usa la app), el mantenedor confirma explícitamente que conectar a dos dispositivos BLE en paralelo es posible, con el patrón de conectarse a cada uno por separado y después leer notificaciones de ambos de forma independiente; la limitación real son los límites de conexiones simultáneas del sistema operativo (iOS/Android), no de la librería ([GitHub issue #611](https://github.com/dotintent/react-native-ble-plx/issues/611)).

**Sincronización entre nodos**: no hace falta un protocolo de sincronización de reloj fino entre los dos ESP32-C3 — alinear por el timestamp de recepción en el teléfono alcanza, porque un ciclo de zancada dura \~250-400 ms y no se necesita precisión de microsegundos para comparar PTA/VILR entre piernas. Existe literatura específica sobre sincronización de sensores biomédicos por BLE a nivel de aplicación que puede citarse si Diego pide fundamentar esto ([Application-Layer Time Synchronization and Data Alignment Method for Multichannel Biosignal Sensors Using BLE Protocol](https://www.mdpi.com/1424-8220/23/8/3954)).

**Costo real de la segunda unidad**: no es una segunda PCB desde cero — es la misma placa, pedida en la cantidad mínima que ya exige el fabricante (típicamente 5-10 unidades), armada dos veces. El costo marginal es un segundo set de componentes (\~USD 15) y una segunda carcasa/correa.

**Lo que sí hay que construir de cero**: firmware con identidad izq/der, la app manejando dos `Device` de BLE en paralelo, y el cálculo del índice de simetría (diferencia % de PTA/VILR entre ambas piernas por sesión). Es trabajo acotado pero real, y compite con el tiempo que queda hasta el 7/12.

![Arquitectura bilateral: 2 nodos + app + backend](../../Entrega/figuras/arquitectura_extendida.png)

Los dos nodos se conectan directo al teléfono, no entre sí; el índice de simetría se calcula ya en la app/backend comparando ambas señales.

## Opción B — aproximar el balance sin duplicar hardware

Si el tiempo no da para armar y validar dos nodos antes del 7/12: mantener UN solo nodo, pero agregar en la app un toggle simple ("¿en qué pierna llevás hoy el dispositivo?") y guardar esa pierna junto con cada sesión. Con eso se puede comparar PTA/VILR de la pierna izquierda vs. la derecha semana a semana (no zancada a zancada dentro de la misma carrera, pero sí tendencia por pierna en el tiempo).

Costo de implementación: prácticamente cero — ningún cambio de hardware ni firmware, solo un campo nuevo en la app y en el modelo de sesión del backend. Pierde la comparación simultánea dentro de una misma corrida, que es el valor fuerte de la Opción A, pero deja instalada la idea de "balance entre piernas" en el producto sin ningún riesgo de fabricación.

Esta opción tiene sentido como piso garantizado: se puede anunciar ahora mismo sin esperar a ver si la PCB bilateral llega a tiempo, y upgrade natural a la Opción A cuando (o si) el segundo nodo quede armado y validado.

## Validación del BOM contra datasheets reales

**Hallazgo principal: cambiar el regulador.** El `AMS1117-3.3` previsto tiene un dropout de hasta 1.3V y consume \~5 mA de cuadratura todo el tiempo que el dispositivo esté encendido ([LCSC C6186](https://www.lcsc.com/product-detail/C6186.html)). Con una LiPo de una celda (3.0-4.2V), ese dropout deja casi sin margen para sostener 3.3V apenas la batería empieza a descargarse — y esos \~5 mA constantes son comparables al consumo del propio BMI270 en modo normal, lo cual acorta bastante la autonomía de un wearable chico. Reemplazarlo por `AP2112K-3.3` (Diodes Inc., SOT25): dropout típico de solo 125-250 mV según la corriente, hasta 600 mA de salida, y cuadratura de apenas 55 µA — casi 100 veces menos consumo en reposo ([datasheet AP2112](https://cdn.sparkfun.com/assets/2/e/d/f/2/AP2112_datasheet.pdf)). Es, de hecho, el regulador que usan la mayoría de las placas ESP32 justamente por este motivo.

| Componente | Parte confirmada | Dato clave validado | Fuente |
| --- | --- | --- | --- |
| MCU/BLE | ESP32-C3-MINI-1(-N4) | Módulo SMD de bordes castellados, 13.2 × 16.6 × 2.4 mm. El módulo NO trae regulador propio — confirma la necesidad del AP2112K/AMS1117 en la placa | [mischianti.org](https://mischianti.org/esp32c3-mini-dk-high-resolution-pinout-and-specs/) |
| IMU | BMI270 (Bosch, I2C/SPI) | LGA-14, 2.5 × 3.0 mm, altura 0.83 mm. Consumo confirmado: 685 µA modo normal (accel+gyro), 970 µA modo performance — coincide con lo que ya cita el paper. VDD 1.71-3.6V, VDDIO 1.2-3.6V | [datasheet Bosch BST-BMI270-DS000](https://cdn.sparkfun.com/assets/9/a/2/9/6/bst-bmi270-ds000.pdf) |
| Regulador 3.3V | ~~AMS1117-3.3~~ → **AP2112K-3.3** | Ver hallazgo arriba. Cambio recomendado antes de pedir fabricación | [LCSC](https://www.lcsc.com/product-detail/C6186.html), [Diodes Inc.](https://cdn.sparkfun.com/assets/2/e/d/f/2/AP2112_datasheet.pdf) |
| Carga de batería | TP4056 (variante USB-C, con protección) | Confirmado: carga 1A, corte a 4.2V, entrada 4.5-5.5V, diseñado para Li-Ion/LiPo de una celda. El sheet del módulo específico no nombra el IC de protección (habitualmente DW01A+FS8205A en estos módulos) — confirmar en la ficha del vendedor elegido antes de comprar | [datasheet módulo TP4056 Type-C](https://cdn.shopify.com/s/files/1/1509/1638/files/TP4056-TypeC_datasheet.pdf) |
| Pull-ups I2C del BMI270 | Pendiente de confirmar | El datasheet completo tiene la sección de conexión I2C (p.134) y el address (0x68/0x69 según pin SDO, por norma Bosch habitual) en páginas que no pudimos extraer en esta sesión. Práctica estándar: pull-ups externos de 4.7kΩ en SDA/SCL si el breakout no los trae — **confirmar antes de rutear**, no asumir | — |

**Si se va con la Opción A (bilateral)**: duplicar cada fila de la tabla (menos la PCB en sí, que ya sale en el pedido mínimo del fabricante).

## Otras mejoras, priorizadas

| Mejora | Esfuerzo | Impacto para la defensa | ¿Entra en esta entrega (7/12)? |
| --- | --- | --- | --- |
| Cambiar AMS1117-3.3 → AP2112K-3.3 en el BOM | Mínimo (mismo footprint, antes de pedir fabricación) | Alto — corrige un riesgo real de autonomía/estabilidad | Sí, es gratis hacerlo ahora |
| Índice de simetría (Opción A o B de este documento) | Medio-alto (A) / mínimo (B) | Alto — responde directo a la motivación del paper (compensación tras lesión unilateral) | Sí, al menos la Opción B |
| Motor de consejos basado en reglas (ya en CLAUDE.md) | Medio | Alto — le da contenido real al portal del fisioterapeuta | Si el backend llega a tiempo |
| Backend (Spring Boot) + historial de sesiones | Alto | Alto — demuestra stack propio, ya decidido | Sí, ya decidido |
| Portal web para fisioterapeutas | Alto (depende del backend) | Medio-alto — responde al modelo B2B del FODA | Probablemente no llega completo; mostrar como roadmap con backend ya listo |
| Carcasa en TPU | Bajo | Medio — responde al pedido explícito de Diego | Sí, bajo riesgo |
| Correa tipo pulsometro de pecho (en vez de velcro genérico) | Bajo | Bajo-medio — detalle de producto terminado | Sí, bajo riesgo |

No incluí en esta tabla ideas nuevas de IA/ML (ej. detección de patrones por aprendizaje automático): como ya quedó definido en `CLAUDE.md`, un motor basado en reglas sobre las métricas que el paper ya calcula es más rápido de defender y de implementar en el tiempo que queda, y no resta valor frente al tribunal.

## Recomendación final y próximos pasos de esta semana

1. **Hoy/mañana**: actualizar el BOM con `AP2112K-3.3` en vez de `AMS1117-3.3` (es gratis, ya está validado) y confirmar el footprint/pull-ups del BMI270 contra el datasheet completo antes de rutear.
2. **Esta semana**: pedir la fabricación de la PCB ya mismo, en la cantidad mínima del fabricante (igual sale más de una placa) — es el ítem con menos margen por envío/aduana a Argentina.
3. **En paralelo**: diseñar el firmware y la app para dos nodos (identidad izq/der + dos conexiones BLE) aunque al principio solo se valide bien un nodo armado — así, si el segundo nodo llega a tiempo, es solo armarlo y probarlo, no diseñar de nuevo.
4. **Piso garantizado**: implementar la Opción B (toggle de pierna en la app) esta semana también — es barata y asegura que el producto ya hable de balance entre piernas aunque la Opción A no llegue a tiempo.
5. **Si para fines de noviembre** el segundo nodo no está armado y validado: presentar en la defensa la Opción A como diseño ya resuelto + primera unidad construida, con la segunda "en fabricación"/"siguiente paso inmediato" — sigue siendo mejor narrativa que dejarla como línea futura genérica.

## Decisión (2026-11-07): app nativa, no PWA — y detección automática de 1 o 2 nodos

**PWA + BLE no funciona en iOS.** Web Bluetooth no está soportado en ningún navegador de iOS (todos corren sobre WebKit), ni siquiera con las mejoras de PWA que Apple sumó en 2026 (push, background sync, más storage): "sin acceso a Bluetooth" sigue explícitamente en la lista de lo que las PWA no pueden hacer en iOS. En Android sí funciona (Chrome/Edge/Brave), pero shipear solo para Android deja afuera a cualquiera con iPhone.

**Tampoco hace falta publicar en la App Store para la entrega/defensa.** Un build de desarrollo instalado directo en el teléfono, o TestFlight interno, no pasa por revisión de Apple. La fricción de publicación solo aparece si en algún momento se quiere lanzar ImpactSense al público — conversación aparte, no urgente ahora.

**Recomendación**: mantener la app en Expo/React Native (nativa), tal como está y ya validada con BLE. No conviene reescribir a PWA a esta altura del plazo.

**Opción A y B dejan de ser alternativas excluyentes**: la app detecta cuántos nodos ImpactSense están emparejados y adapta el flujo sola. Con 2 nodos conectados, calcula el índice de simetría en tiempo real, zancada a zancada (Opción A). Con 1 solo nodo, pregunta «zen qué pierna lo llevás hoy?» y compara por sesión a lo largo del tiempo (Opción B). Mismo firmware en ambos nodos — la diferencia la maneja únicamente la app.
