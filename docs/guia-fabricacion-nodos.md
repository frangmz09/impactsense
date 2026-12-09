# Guía de fabricación — nodos ImpactSense (IZQ y DER)

Nov 17, 2026 · Fran

Dos nodos idénticos, armados en placa perforada soldada, con el mismo hardware y firmware que el prototipo ya validado; lo único que cambia entre ellos es la identidad IZQ/DER.

## Decisiones de diseño

Se mantiene exactamente la electrónica del prototipo validado en el paper; lo que cambia es cómo se arma (soldado, no en protoboard) y que ahora son dos.

- **Mismo hardware que el prototipo:** ESP32-C3 SuperMini + MPU6050 (módulo GY-521) + cargador TP4056 + LiPo. No conviene pasar al BMI270 ahora: exige reescribir el driver y los resultados dejarían de ser comparables con los del paper.
- **Los dos nodos idénticos:** mismo modelo de cada módulo (idealmente del mismo vendedor y compra), misma batería, misma carcasa y misma correa. Si un nodo difiere del otro, el índice de simetría mide la diferencia de hardware y no la de las piernas.
- **Soldado en placa perforada, nunca protoboard:** la carcasa recibe picos de más de 20 g en cada zancada; los contactos de un protoboard se aflojan y generan lecturas falsas o reinicios.
- **Mismos pines que el firmware actual:** SDA en GPIO2 y SCL en GPIO4 (`firmware-nodo/src/config.h`). Es el cableado que ya funcionó; no hace falta tocar el código salvo la identidad del nodo.
- **El interruptor también protege el USB:** la SuperMini acepta de 3,3 a 6 V en su pin 5V, pero no se debe conectar el USB-C y el pin 5V al mismo tiempo. Regla fija: **para conectar el USB de la placa, interruptor en OFF**.
- **Diferencia esperable entre sensores:** el MPU6050 tiene una tolerancia de sensibilidad de ±3 % de fábrica, así que dos nodos pueden diferir hasta \~6 %. Por eso la guía incluye una prueba de concordancia antes de medir simetría: ese valor es el piso de resolución del índice y va en el paper.

## Lista de compras

Cantidades para dos nodos más un repuesto de lo que se suele dañar al soldar. Los términos de búsqueda son para MercadoLibre.

| Componente | Cantidad | Qué buscar | Nota |
| --- | --- | --- | --- |
| ESP32-C3 SuperMini | 3 | "ESP32-C3 Super Mini" | La misma placa del prototipo |
| MPU6050 (módulo GY-521) | 3 | "MPU6050 GY-521" | Los tres del mismo vendedor y la misma compra |
| Cargador TP4056 USB-C **con protección** | 3 | "TP4056 tipo C con protección" | Tiene que tener 6 pads: IN+, IN−, B+, B−, OUT+, OUT−. La versión de 4 pads no protege la batería |
| Batería LiPo 3,7 V de \~500 mAh | 2 | "LiPo 3.7V 500mAh 503035" | El mismo modelo en los dos nodos |
| Interruptor deslizante SPDT miniatura | 4 | "switch deslizante SS12D00" | Igual al del prototipo |
| Placa perforada | 1 de 5 × 7 cm | "placa experimental perforada 5x7" | Se corta un trozo por nodo |
| Resistencia de 3 kΩ (SMD 0805) | 3 | "resistencia 3K 0805" | Para bajar la corriente de carga (ver abajo) |
| Cable de silicona 26–30 AWG | 1 m en 2 o 3 colores | "cable silicona 28 AWG" | Flexible: no se corta con la vibración |
| Tornillos M2 × 6 mm con tuerca | 8 | "tornillo M2 6mm" | Para fijar el GY-521 a la carcasa |
| Correa elástica con velcro | 2 | "banda elástica velcro 30 mm" | La misma en los dos nodos |
| Filamento TPU 95A | 1 rollo (o servicio de impresión) | "filamento TPU 95A" | Ver la sección de carcasa |
| Varios | — | Estaño, flux, termocontraíble, cinta de papel para rotular | — |

Herramientas: soldador de punta fina, multímetro y un cable USB-C **de datos** (los de solo carga no sirven para flashear).

**Corriente de carga.** El TP4056 viene configurado de fábrica para cargar a 1 A (resistencia R\_PROG de 1,2 kΩ, suele estar marcada "122"). Para una LiPo de 500 mAh eso es 2C: calienta la batería y le acorta la vida. Según la tabla del fabricante, con 3 kΩ la carga baja a 400 mA y con 4 kΩ a 300 mA. Reemplazar esa resistencia por una de 3 kΩ deja la carga por debajo de 1C. Si no la cambiás, cargá siempre supervisado y nunca de noche.

**Dato a corregir en el paper:** el texto dice LiPo de 500 mAh y la tabla del BOM dice 300 mAh. Definí cuál usás ahora y dejá un solo valor.

### Dónde comprar y precios (relevado el 19/11/2026)

Precios en pesos, con impuestos, tal como figuraban el 19/11. Varían seguido: confirmá precio y stock antes de pagar. No incluyen envío.

| Componente | Cantidad | Dónde | Precio | Subtotal | Alternativas |
| --- | --- | --- | --- | --- | --- |
| ESP32-C3 SuperMini | 3 | [Unoelectro](https://www.unoelectro.com.ar/search/?q=esp32+c3) (Lanús, web propia) | $5.467 c/u | $16.401 | [MercadoLibre](https://listado.mercadolibre.com.ar/esp32-c3-super-mini) desde $7.300; [JJ Robótica](https://www.jjrobotica.com.ar/microcontroladores/esp32-y-esp8266/esp32-c3-super-mini) $8.500 |
| TP4056 USB-C con protección | 3 | [Unoelectro](https://www.unoelectro.com.ar/productos/modulo-tp4056-bateria-litio-proteccion-tipo-c-unoelectro/) (mismo pedido que las placas) | $1.230 c/u | $3.690 | [Nubbeo](https://www.nubbeo.com.ar/productos/cargador-bateria-litio-ion-3-7v-tp4056-usb-c-con-proteccion-nubbeo/) $1.649; [MercadoLibre](https://listado.mercadolibre.com.ar/tp4056-tipo-c-proteccion) desde $3.349 |
| MPU6050 (GY-521) | 3 | [TodoMicro](https://www.todomicro.com.ar/sensores/176-acelerometro-y-giroscopio-mpu-6050.html) (retiro gratis en 4 sucursales de CABA) | $6.119 c/u | $18.358 | [MercadoLibre](https://listado.mercadolibre.com.ar/mpu6050-gy-521) $6.580 (varios vendedores); [Hobbytronica](https://hobbytronica.com.ar/productos/modulo-acelerometro-giroscopio-gy-521-mpu-6050) $3.800, sin stock |
| LiPo 3,7 V \~500 mAh | 2 | [MercadoLibre](https://listado.mercadolibre.com.ar/bateria-lipo-503035): 520 mAh, formato 652535 (6,5 × 25 × 35 mm) | $24.490 c/u | $48.980 | 500 mAh 701855 (7 × 18 × 55 mm) $25.300; 300 mAh desde $7.399 |
| Interruptor deslizante 3 pines | 1 pack × 5 | [MercadoLibre](https://listado.mercadolibre.com.ar/switch-deslizante-mini-3-pines) | $5.189 | $5.189 | Pack × 3: $4.499 (alcanza justo, sin repuesto) |
| Placa perforada 5 × 7 cm | 1 | [Hipercom](https://hipercom.com.ar/producto/placa-experimental-pcb-perforada-5x7-doble-fr4-proto-ptec/) (doble faz FR4, Ezeiza) | $2.350 | $2.350 | [Unibot](https://www.unibot.com.ar/productos/placa-pcb-experimental-perforada-7x5cm/) $2.440; [MercadoLibre](https://listado.mercadolibre.com.ar/placa-experimental-perforada-5x7) desde $2.829 |
| Resistencia 3 kΩ SMD 0805 | 1 pack × 10 | [MercadoLibre](https://listado.mercadolibre.com.ar/resistencia-3k-smd-0805) | $3.927 | $3.927 | Pack × 100: $9.735 |
| Cable fino para el cableado interno | 1 pack × 40 | [MercadoLibre](https://listado.mercadolibre.com.ar/cable-multifilar-fino-colores-arduino-rollo): cables dupont, se cortan los conectores | $3.990 | $3.990 | El de silicona 28 AWG solo aparece importado (desde \~$20.000) |
| Tornillos M2 × 6 mm | 1 pack × 50 | [MercadoLibre](https://listado.mercadolibre.com.ar/tornillos-m2-6mm-tuercas) | $13.000 | $13.000 | Pack × 25: $15.639 |
| Elástico 25 mm + abrojo 25 mm | 1 rollo de cada uno | [MercadoLibre](https://listado.mercadolibre.com.ar/cinta-elastica-con-abrojo-25mm) | $7.778 + $11.139 | $18.917 | En una mercería se compra por metro (no relevado) |
| Filamento TPU 1,75 mm | 0,5 kg | [i3D Tienda](https://www.i3dtienda.com.ar/filamentos/materiales/tpu-flex/): 3n3 TPU FLEX | $21.990 | $21.990 | PrintaLot FLEX 96A desde $24.990; Hellbot TPU 95A 1 kg $35.900, sin stock; [MercadoLibre](https://listado.mercadolibre.com.ar/filamento-tpu-95a-1.75) Sunlu 95A 1 kg $55.000 |
| Estaño 0,8 mm + termocontraible | 1 + 1 kit | [MercadoLibre](https://listado.mercadolibre.com.ar/estaño-0.8mm-con-flux): tubo 16 g; kit de 580 termocontraibles | $7.383 + $14.109 | $21.492 | Si ya tenés estaño, salteá esta fila |

**Total estimado: \~$178.000 más envíos.** Electrónica: $102.885. Correa, tornillos y TPU: $53.907. Consumibles: $21.492.

- **Dos pedidos rinden más:** Unoelectro (placas y cargadores) y TodoMicro (sensores, con retiro gratis en CABA). Lo demás, por MercadoLibre, idealmente al mismo vendedor para juntar envíos.
- **La batería es lo más caro.** Con dos LiPo de 300 mAh (\~$7.400 c/u) el total baja unos $34.000, pero se acorta la autonomía. Cualquiera de las dos opciones cierra la diferencia 500/300 mAh del paper: elegí una y corregí el texto. No verifiqué si las LiPo listadas traen protección o conector JST; el TP4056 con protección cubre lo primero.
- **Antes de comprar el TP4056,** fijate en la foto que tenga los 6 pads (IN+, IN−, B+, B−, OUT+, OUT−). En Unoelectro el stock aparecía contradictorio.
- **TPU:** cada carcasa usa pocos gramos. Si no imprimís vos, un servicio de impresión puede salir más barato que comprar una bobina.

### Checklist de compra (actualizada el 20/11)

Los carritos están armados en tu Chrome, sin pagar. Quedan dos: Unoelectro y MercadoLibre. Los vendedores de MercadoLibre están elegidos para que casi todo llegue con envío gratis (un vendedor no cobra envío desde $15.000 de compra).

**Antes de pagar**

- [x] Batería: se descartó la 902030 (el vendedor cotizó unos $15.000 de envío desde Córdoba). Comprada en TodoPila: 2 × LP503450 de 1000 mAh.
- [x] Herramientas: ya tenés soldador, multímetro y cable USB-C de datos.
- [x] Unoelectro: entrega con Flex a domicilio ($7.371).
- [x] Confirmar precio y stock en cada carrito: pueden cambiar de un día para el otro.

**Unoelectro (web) — comprado el 25/11: $28.113 con envío Flex**

- [x] 3 × [ESP32-C3 SuperMini USB-C](https://www.unoelectro.com.ar/productos/placa-de-desarrollo-esp32-c3-super-mini-usb-c-1ulhi/) — $5.467 c/u
- [x] 3 × [TP4056 USB-C con protección](https://www.unoelectro.com.ar/productos/modulo-tp4056-bateria-litio-proteccion-tipo-c-unoelectro/) — $1.230 c/u

**MercadoLibre (un solo pago) — $75.809 con envíos, comprado el 25/11**

- [x] Duaitek: 3 × [MPU6050 GY-521](https://www.mercadolibre.com.ar/up/MLAU122653460) — $6.580 c/u
- [x] Duaitek: [40 cables dupont macho-macho de 20 cm](https://www.mercadolibre.com.ar/up/MLAU129979919) — $3.640. Con los sensores, envío gratis.
- [x] ELUMILED: 5 llaves corredera de 3 pines — $5.428
- [x] ELUMILED: placa experimental fenólica de 10 × 6 cm (alcanza para los dos nodos) — $10.530. Con las llaves, envío gratis.
- [x] ELECTROBENSA: estaño 60/40 de 0,8 mm, tubo de 16 g — $7.384
- [x] ELECTROBENSA: termocontraíble de 2 mm, rollo de 10 m — $7.862. Con el estaño, envío gratis.
- [x] CYBEROFICE: resistencias de 3 kΩ SMD 0805, pack × 10 — $3.927, más $4.990 de envío
- [x] CEL TEK (Aitech): [flux en pasta Yaxun YX-20](https://www.mercadolibre.com.ar/up/MLAU241433487) — $3.051, más $4.990 de envío. Ninguno de los otros vendedores del carrito vende flux.
- [x] CEL TEK (Aitech): [pinza curva de punta fina Yaxun YX-15A antiestática](https://www.mercadolibre.com.ar/pinza-punta-brusela-curva-yaxun-yx15a-esd-precision-celular/p/MLA2125876810) — $3.778. Viaja con el flux, sin otro envío.

**Baterías (MercadoLibre, con "Comprar ahora")**

Las LiPo no se pueden agregar al carrito: el envío se arregla con el vendedor.

- [x] Tecnoliveusa (Río Cuarto, Córdoba) respondió unos $15.000 de envío y no aclaró protección ni conector: la 902030 queda descartada.
- [x] Comprado el 25/11 (pedido #052840, $52.970): 2 × celda LP503450 de 3,7 V y 1000 mAh (5 × 34 × 50 mm), porque la 603048 no tenía stock. Plan original: comprar 2 × LiPo de 3,7 V, una celda, del mismo modelo, de 500 a 1000 mAh, en [TodoPila](https://todopila.com.ar/) (Pasteur 576, lunes a viernes de 11 a 17). En su web hay una 603048 de 850 mAh a $22.125 c/u. Anotar las medidas para la carcasa.

**En persona**

- [ ] Mercería: elástico y abrojo de 25 mm. Para dos correas alcanza con alrededor de 1 m de elástico y 30 cm de abrojo; medí tu pantorrilla antes.
- [ ] Bulonería: 8 tornillos M2 × 6 mm con tuerca.

**Al recibir**

- [ ] Contar todo y rotular IZQ, DER y repuesto (etapa 0 del armado).
- [ ] Revisar que los TP4056 tengan los 6 pads y que los tres MPU6050 sean iguales.
- [ ] Medir cada LiPo con el multímetro antes de soldar: entre 3,6 y 4,2 V.
- [ ] Corregir en el paper la tabla del BOM: la batería es de 500 mAh (hoy dice 300 mAh).

## Conexiones

Igual en los dos nodos. Los pines del sensor coinciden con `PIN_SDA 2`, `PIN_SCL 4` y `MPU_ADDR 0x68` de `config.h`; en la SuperMini los pines están rotulados con el número de GPIO.

```
 LiPo +  ──► TP4056 B+                 TP4056 OUT+ ──► interruptor (central)
 LiPo −  ──► TP4056 B−                 interruptor (lateral) ──► SuperMini 5V
                                       TP4056 OUT− ──► SuperMini GND

 SuperMini 3V3   ──► GY-521 VCC
 SuperMini GND   ──► GY-521 GND  ◄── GY-521 AD0   (dirección 0x68)
 SuperMini GPIO2 ──► GY-521 SDA
 SuperMini GPIO4 ──► GY-521 SCL
                     GY-521 INT, XDA, XCL: sin conectar

 Carga: siempre por el USB-C del TP4056.  Flasheo: USB-C de la SuperMini con el interruptor en OFF.
```

La batería llega a la placa solo a través del TP4056 y del interruptor. Los dos GND de la SuperMini del dibujo son el mismo pin.

| Desde | Hacia | Nota |
| --- | --- | --- |
| LiPo + (rojo) | TP4056 B+ |  |
| LiPo − (negro) | TP4056 B− |  |
| TP4056 OUT+ | Interruptor, pata central |  |
| Interruptor, pata lateral | SuperMini 5V | En ON la batería alimenta la placa |
| TP4056 OUT− | SuperMini GND | Usar OUT− y no B−: así la protección del módulo corta si la batería se descarga de más |
| SuperMini 3V3 | GY-521 VCC | Igual que en el prototipo |
| SuperMini GND | GY-521 GND |  |
| SuperMini GPIO2 | GY-521 SDA | El GY-521 trae resistencias de pull-up, que dejan GPIO2 en alto al arrancar |
| SuperMini GPIO4 | GY-521 SCL |  |
| GY-521 AD0 | GND | Fija la dirección 0x68 |
| GY-521 INT, XDA, XCL | Sin conectar |  |

La batería nunca va directo al pin 3V3: una LiPo cargada da 4,2 V. La carga se hace siempre por el USB-C del TP4056, no por el de la SuperMini.

## Armado paso a paso

Cada etapa termina con una prueba: si algo falla, falla en una sola pieza y no en el nodo terminado. Hacé el primer nodo completo y después el segundo, igual.

**Etapa 0 — Probar antes de soldar**

- [ ] Rotular con cinta de papel "IZQ" y "DER" cada SuperMini, GY-521, TP4056 y batería. Los repuestos van aparte.
- [ ] Flashear las dos SuperMini con el mismo firmware, sin cambiar nada (ver Firmware). En el monitor serie cada una muestra su nombre (`Nodo: ImpactSense-XXXX`): anotalo en la cinta de cada placa.
- [ ] Conectar el GY-521 con cables dupont, alimentado solo por USB y sin batería. En el monitor serie tiene que aparecer "Calibración completada" y, al golpear suave la mesa, "IMPACTO REGISTRADO".
- [ ] Desde la app, conectar: el nodo tiene que aparecer en «Sensores» con su nombre (`ImpactSense-XXXX`). Con los dos nodos, la app pide un golpe en el sensor izquierdo para asignar los lados.

**Etapa 1 — Energía**

- [ ] Recomendado: reemplazar la R\_PROG del TP4056 por la de 3 kΩ.
- [ ] Soldar la LiPo a B+ y B−, revisando la polaridad dos veces, y aislar con termocontraíble.
- [ ] Medir entre OUT+ y OUT−: entre 3,6 y 4,2 V.
- [ ] Cargar por el USB-C del TP4056: LED rojo mientras carga, azul o verde al terminar. La batería no debe calentarse.

**Etapa 2 — Montaje en placa perforada**

- [ ] Cortar el trozo de placa más chico que entre en la carcasa. Ubicar la SuperMini con su USB-C hacia un borde, para poder flashear sin desarmar.
- [ ] Soldar la SuperMini y el GY-521 con pines soldados (sin zócalos). El GY-521 tiene que quedar plano y firme: es el que mide.
- [ ] Cablear con el cable de silicona, tramos cortos (menos de 5 cm para SDA y SCL).
- [ ] Ubicar el interruptor en un borde, accesible desde afuera de la carcasa.

**Etapa 3 — Primer encendido**

- [ ] Con el interruptor en OFF, medir continuidad entre 5V y GND de la SuperMini: no tiene que haber corto.
- [ ] Interruptor en ON: se encienden los LED de la SuperMini y del GY-521, y en el pin 3V3 se miden entre 3,2 y 3,4 V.
- [ ] Interruptor en OFF, conectar el USB y repetir la prueba del monitor serie de la etapa 0.
- [ ] Desconectar el USB, interruptor en ON y conectar desde la app usando solo la batería.
- [ ] Opcional, para el paper: medir el consumo con el multímetro en serie entre OUT+ y el interruptor. Autonomía aproximada = capacidad (mAh) ÷ consumo (mA).

## Pruebas y validación

Estas tres pruebas convierten los nodos nuevos en datos defendibles para la Tabla IV del paper. Hacelas en este orden y guardá el CSV de cada una.

**1. Concordancia entre nodos (antes de medir simetría).** Fijá los dos nodos juntos con cinta sobre un taco de madera y dejalo caer 20 veces desde la misma altura (unos 10 cm) sobre una superficie dura, con la app en modo bilateral. Como los dos reciben el mismo golpe, el índice de simetría del reporte debería dar cerca de 0: lo que dé es el sesgo entre nodos.

- Si |SI| es de 3 % o menos, los nodos concuerdan.
- Si es mayor, aplicá el factor de escala de la sección Firmware y repetí la prueba.
- El valor final va en el paper como "sesgo entre nodos": es el mínimo de asimetría que el sistema puede distinguir.

**2. Intercambio de piernas.** Dos corridas iguales (mismo recorrido, ritmo y calzado, al menos 10 minutos): en la primera, el nodo asignado como IZQ en la pierna izquierda; en la segunda, los nodos cambiados de pierna sin tocar «Invertir» ni «Asignar lados» en la app. Así las etiquetas siguen al nodo y no a la pierna, y con los dos índices (SI₁ y SI₂) se separan las dos causas:

- Asimetría real entre piernas ≈ (SI₁ − SI₂) / 2
- Sesgo de hardware ≈ (SI₁ + SI₂) / 2

Si el sesgo que sale acá coincide con el de la prueba 1, el método queda validado. Es un resultado concreto para mostrar en la defensa.

**3. Campo y comparación con el prototipo.** Corré a ritmo estable (5:30 min/km, asfalto) como en el paper: el PTA de cada pierna debería caer en el rango de 4,2 a 7,5 g. Si los valores salen claramente más bajos, la carcasa nueva está amortiguando el impacto (ver Carcasa). Para la Tabla IV hacen falta al menos tres corridas bilaterales de 10 minutos o más.

## Carcasa y fijación

El TPU responde al pedido de Diego (más cómodo y resistente que el PETG), pero es flexible: si el sensor queda "flotando" en material blando, la carcasa amortigua el golpe y se pierde el acoplamiento rígido, que es la base del paper. Se resuelve con el diseño:

- **Sensor atornillado a la base:** el GY-521 va fijado con dos tornillos M2 a la cara que apoya sobre la tibia. Esa base tiene que ser plana, fina (unos 2 mm) y con 100 % de relleno, así localmente se comporta como rígida.
- **Nada suelto adentro:** la batería y el TP4056 van pegados con cinta doble faz. Si algo golpetea, genera picos falsos.
- **Aberturas:** USB-C del TP4056 (carga), USB-C de la SuperMini (flasheo), interruptor y pasantes para la correa.
- **Las dos carcasas iguales:** mismo archivo y mismos parámetros de impresión (relleno, paredes, altura de capa).
- **Impresión del TPU:** lo ideal es un extrusor directo (direct drive), velocidad baja (20 a 30 mm/s) y poca retracción. Con un extrusor Bowden suele fallar; en ese caso conviene un servicio de impresión.

Control: la prueba 3 de la sección anterior muestra si la carcasa amortigua. Si el PTA en carrera estable sale claramente por debajo de 4,2 a 7,5 g, la alternativa es una base rígida de PETG con el sensor y una cubierta de TPU encima, que mantiene la comodidad sin perder el acoplamiento.

Cuando tengas la placa soldada, medila (largo, ancho y alto, con la batería) y armo el modelo paramétrico de la carcasa en OpenSCAD.

## Firmware

**Flasheo de cada nodo.** Los dos nodos llevan exactamente el mismo firmware: no hay que tocar `firmware-nodo/src/config.h`. Cada uno se anuncia con un nombre único sacado de su MAC, y la app decide cuál es el izquierdo.

1. Interruptor en OFF y USB-C de la SuperMini conectado a la PC.
2. Subir con PlatformIO (Upload). Si no sube, mantener apretado BOOT mientras se enchufa el USB.
3. Abrir el monitor serie y anotar `Nodo: ImpactSense-XXXX` y `gravedad_base`. Sin el GY-521 conectado da 0,0000: es normal.
4. Repetir con la otra placa.
5. En la app, con los dos nodos encendidos: «Asignar lados» y un golpe en el sensor izquierdo (talón contra el piso o golpecitos con el dedo). Queda guardado en el teléfono. Si después cambiás los sensores de pierna, «Invertir».
6. «Recalibrar» rehace la línea de base de gravedad con el nodo quieto. Tiene que dar entre 0,8 y 1,2 g.

**Cambio recomendado: imprimir la calibración.** Después de `Serial.println("Calibración completada...")` en `main.cpp`, agregar:

```cpp
Serial.print("gravedad_base (g): ");
Serial.println(gravedad_base, 4);
```

Con el nodo quieto debería dar cerca de 1,000. Anotá el valor de cada nodo: si difieren bastante entre sí, anticipa el sesgo que va a medir la prueba de concordancia.

**Cambio opcional: factor de escala por nodo.** Solo si la prueba de concordancia da un sesgo mayor al 3 %. En `config.h`:

```cpp
constexpr float FACTOR_ESCALA = 1.0; // IZQ queda en 1.0
```

Y en `main.cpp`, donde se calcula el impacto:

```cpp
float impacto_neto = abs(magnitud_total - gravedad_base) * FACTOR_ESCALA;
```

El factor es del nodo, no del lado: se carga solo en el nodo que mide distinto, FACTOR\_ESCALA = PTA promedio del otro nodo ÷ PTA promedio de este, tomados del CSV de la prueba de concordancia. Si se aplica, hay que mencionarlo en el paper.

Estado (19/11): los dos cambios ya están aplicados en el repo (commit 0986810). main.cpp imprime el nombre del nodo y gravedad\_base (desde el 26/11 los nodos son intercambiables: mismo firmware, nombre ImpactSense-XXXX, lado asignado en la app y recalibración por BLE), y config.h tiene FACTOR\_ESCALA = 1.0, que no altera nada hasta que la prueba de concordancia indique otro valor. Copia de esta guía en el repo: TFG-Telemetria-IoT/docs/guia-fabricacion-nodos.md.

## Fuentes

- [ESP32-C3 SuperMini — Makerguides](https://www.makerguides.com/esp32-c3-supermini-board/): alimentación de 3,3 a 6 V por el pin 5V y advertencia de no conectar USB-C y 5V a la vez.
- [ESP32-C3 Super Mini — espboards](https://www.espboards.dev/esp32/esp32-c3-super-mini/): pinout y nota sobre GPIO2 como pin de arranque.
- [Boot Mode Selection — esptool (Espressif)](https://docs.espressif.com/projects/esptool/en/latest/esp32c3/advanced-topics/boot-mode-selection.html): pines de arranque del ESP32-C3.
- [MPU-6000/MPU-6050 Product Specification](https://alliance.seas.upenn.edu/~medesign/wiki/uploads/Guides/MPU6050_datasheet.pdf), tabla 6.2: tolerancia de sensibilidad de ±3 % y 2048 LSB/g en ±16 g.
- [TP4056 datasheet](https://dlnmh9ip6v2uc.cloudfront.net/datasheets/Prototyping/TP4056.pdf): tabla R\_PROG a corriente de carga (1,2 kΩ = 1000 mA; 3 kΩ = 400 mA; 4 kΩ = 300 mA).
