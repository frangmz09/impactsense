#ifndef CONFIG_H
#define CONFIG_H

// --- Configuración de Hardware (I2C) ---
#define PIN_SDA 2
#define PIN_SCL 4
constexpr int MPU_ADDR = 0x68;

// --- Identidad del nodo (sistema bilateral: izquierdo / derecho) ---
// Mismo firmware para los dos nodos: antes de flashear el segundo nodo,
// cambiar esta línea a "DER" y volver a compilar/subir. El nodo original
// (protoboard / PoC ya validada) queda como "IZQ" por defecto.
#define NODE_SIDE "IZQ"  // "IZQ" o "DER"

// --- Configuración de Conectividad (BLE) ---
// El nombre anunciado lleva el sufijo de lado (ej. TFG_Impacto_MTSS_IZQ)
// para que la app pueda distinguir y conectarse a los dos nodos por separado.
#define TARGET_DEVICE_NAME  "TFG_Impacto_MTSS_" NODE_SIDE
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"

// --- Parámetros Biomecánicos (Edge Computing) ---
constexpr float UMBRAL_PASO = 1.5;   // g  - Fuerza mínima para capturar zancada
constexpr int TIEMPO_COOLDOWN = 200; // ms - Ventana de bloqueo post-impacto

// --- Ajuste de escala por nodo (docs/guia-fabricacion-nodos.md, prueba de concordancia) ---
// 1.0 = sin corrección. Solo se cambia en el nodo DER si la prueba de concordancia
// entre nodos da un sesgo mayor al 3 %: FACTOR_ESCALA = PTA prom. IZQ / PTA prom. DER.
constexpr float FACTOR_ESCALA = 1.0;

#endif