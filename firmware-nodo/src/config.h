#ifndef CONFIG_H
#define CONFIG_H

// --- Configuración de Hardware (I2C) ---
#define PIN_SDA 2
#define PIN_SCL 4
constexpr int MPU_ADDR = 0x68;

// --- Identidad del nodo (nodos intercambiables) ---
// Los dos nodos llevan EXACTAMENTE el mismo firmware. Cada uno se anuncia con
// un nombre único armado con los 2 últimos bytes de su MAC (ej. ImpactSense-3F2A).
// Qué nodo es el izquierdo y cuál el derecho lo decide la app: el usuario le da
// un golpe al sensor de la pierna izquierda y la app lo recuerda.
// (Hasta el 26/11/2026 el lado se fijaba al compilar con NODE_SIDE "IZQ"/"DER";
// la app sigue aceptando esos nombres viejos TFG_Impacto_MTSS_IZQ / _DER.)
#define NODE_NAME_PREFIX    "ImpactSense-"

// --- Configuración de Conectividad (BLE) ---
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"  // PTA (READ | NOTIFY)
#define COMMAND_CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a9"  // órdenes (WRITE)
// Orden de recalibración: el nodo rehace gravedad_base y contesta "CAL:<g>" por la
// característica de PTA.
#define COMANDO_CALIBRAR    "CAL"

// --- Parámetros Biomecánicos (Edge Computing) ---
constexpr float UMBRAL_PASO = 1.5;   // g  - Fuerza mínima para capturar zancada
constexpr int TIEMPO_COOLDOWN = 200; // ms - Ventana de bloqueo post-impacto

// --- Ajuste de escala por nodo (docs/guia-fabricacion-nodos.md, prueba de concordancia) ---
// 1.0 = sin corrección. Es una propiedad del NODO (de su sensor), no del lado:
// solo se cambia si la prueba de concordancia entre nodos da un sesgo mayor al 3 %,
// en el nodo que mide distinto: FACTOR_ESCALA = PTA prom. nodo A / PTA prom. nodo B.
constexpr float FACTOR_ESCALA = 1.0;

#endif
