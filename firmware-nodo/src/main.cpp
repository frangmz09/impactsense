#include <Arduino.h>
#include <Wire.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include "config.h"

float gravedad_base = 0.0;

// --- Estado de Conectividad BLE ---
BLEServer* pServer = NULL;
BLECharacteristic* pCharacteristic = NULL;   // PTA de cada zancada (READ | NOTIFY)
BLECharacteristic* pComando = NULL;          // órdenes desde la app (WRITE)
bool dispositivoConectado = false;
char nombre_nodo[24];                        // ej. "ImpactSense-3F2A"

// --- Estado de Procesamiento (Edge DSP) ---
unsigned long tiempo_ultimo_paso = 0;
float pico_maximo = 0.0;
bool buscando_pico = false;

// La app pide recalibrar escribiendo "CAL". El callback BLE corre en otra tarea,
// así que solo levanta la bandera y la calibración se hace en loop().
volatile bool pedido_calibracion = false;

// --- Estado del sensor ---
// Si el MPU6050 no responde (mal soldado, sin conectar), el nodo sigue
// anunciándose por BLE, avisa por serie y reintenta cada 2 s en vez de
// llenar el monitor de errores de I2C.
bool mpu_ok = false;
unsigned long ultimo_intento_mpu = 0;
int lecturas_fallidas = 0;

class MisCallbacksServidor: public BLEServerCallbacks {
    void onConnect(BLEServer* pServer) override {
      dispositivoConectado = true;
      Serial.println("BLE: Dispositivo cliente conectado.");
    };
    void onDisconnect(BLEServer* pServer) override {
      dispositivoConectado = false;
      Serial.println("BLE: Cliente desconectado. Reiniciando anuncio (advertising)...");
      pServer->startAdvertising(); 
    }
};

class MisCallbacksComando: public BLECharacteristicCallbacks {
    void onWrite(BLECharacteristic* pChar) override {
      // String(... .c_str()) compila igual con el core 2.x (std::string) y 3.x (String).
      String orden = String(pChar->getValue().c_str());
      orden.trim();
      if (orden == COMANDO_CALIBRAR) {
        pedido_calibracion = true;
      } else {
        Serial.print("BLE: comando desconocido: ");
        Serial.println(orden);
      }
    }
};

// Nombre único a partir de la MAC del chip: los dos nodos llevan el mismo
// firmware y la app decide cuál es el izquierdo y cuál el derecho.
void armarNombreNodo() {
  uint64_t mac = ESP.getEfuseMac();  // byte 0 de la MAC en los bits bajos
  uint8_t b4 = (mac >> 32) & 0xFF;
  uint8_t b5 = (mac >> 40) & 0xFF;
  snprintf(nombre_nodo, sizeof(nombre_nodo), "%s%02X%02X", NODE_NAME_PREFIX, b4, b5);
}

// ¿Responde algo en la dirección del MPU6050?
bool detectarMpu() {
  Wire.beginTransmission(MPU_ADDR);
  return Wire.endTransmission(true) == 0;
}

int leerRegistro(uint8_t reg) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return -1;
  if (Wire.requestFrom(MPU_ADDR, 1, true) != 1) return -1;
  return Wire.read();
}

// Despierta el MPU6050 y fija el rango en +/- 16 g. Relee el registro para
// confirmar: si la escritura no entra (contacto flojo), el sensor queda en
// +/- 2 g y todas las lecturas salen 8 veces mas grandes.
bool configurarMpu() {
  for (int intento = 1; intento <= 3; intento++) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x6B); 
    Wire.write(0);    
    Wire.endTransmission(true);
    delay(10);

    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x1C); 
    Wire.write(0x18);
    Wire.endTransmission(true);
    delay(10);

    int rango = leerRegistro(0x1C);
    int quien = leerRegistro(0x75);  // WHO_AM_I: 0x68 en un MPU6050 original
    Serial.print("MPU6050: WHO_AM_I=0x");
    Serial.print(quien, HEX);
    Serial.print(" rango=0x");
    Serial.println(rango, HEX);
    if (rango >= 0 && (rango & 0x18) == 0x18) return true;
    Serial.println("El rango de +/- 16 g no quedo configurado. Reintentando...");
  }
  return false;
}

// Línea de base de la gravedad: 100 lecturas con el nodo quieto.
// Si da fuera de 0,8 a 1,2 g, reconfigura el sensor y repite (hasta 2 veces).
void calibrar(int reintentos = 2) {
  if (!mpu_ok) {
    gravedad_base = 0.0;
    Serial.println("Sin MPU6050: no se puede calibrar.");
    return;
  }
  Serial.println("Calibrando línea de base (gravedad)... NO MOVER.");
  delay(1000);

  float suma_gravedad = 0, sx = 0, sy = 0, sz = 0;
  int validas = 0;
  const int muestras = 100;
  for (int i = 0; i < muestras; i++) {
    Wire.beginTransmission(MPU_ADDR);
    Wire.write(0x3B); 
    Wire.endTransmission(false);
    Wire.requestFrom(MPU_ADDR, 6, true); 

    if (Wire.available() == 6) {
      int16_t AcX = Wire.read() << 8 | Wire.read();
      int16_t AcY = Wire.read() << 8 | Wire.read();
      int16_t AcZ = Wire.read() << 8 | Wire.read();
      float x = AcX / 2048.0;
      float y = AcY / 2048.0;
      float z = AcZ / 2048.0;
      suma_gravedad += sqrt(x*x + y*y + z*z);
      sx += x; sy += y; sz += z;
      validas++;
    }
    delay(5); 
  }
  gravedad_base = validas > 0 ? suma_gravedad / validas : 0.0;

  Serial.print("Lecturas validas: ");
  Serial.print(validas);
  Serial.print("/100  ejes promedio (g): ");
  if (validas > 0) {
    Serial.print(sx / validas, 3); Serial.print("  ");
    Serial.print(sy / validas, 3); Serial.print("  ");
    Serial.println(sz / validas, 3);
  } else {
    Serial.println("-");
  }

  if ((gravedad_base < 0.8 || gravedad_base > 1.2) && reintentos > 0) {
    Serial.print("gravedad_base fuera de rango (");
    Serial.print(gravedad_base, 4);
    Serial.println(" g): reconfigurando el sensor y calibrando de nuevo.");
    configurarMpu();
    calibrar(reintentos - 1);
    return;
  }

  // Se descarta cualquier zancada a medio detectar.
  buscando_pico = false;
  pico_maximo = 0.0;
  tiempo_ultimo_paso = millis();

  Serial.println("Calibración completada. Nodo listo para adquisición.");
  Serial.print("Nodo: ");
  Serial.println(nombre_nodo);
  Serial.print("gravedad_base (g): ");  // con el nodo quieto debería dar cerca de 1,000
  Serial.println(gravedad_base, 4);
}

void setup() {
  Serial.begin(115200);
  delay(2000); 

  Serial.println("\nInicializando Nodo de Telemetría IoT...");
  armarNombreNodo();
  Serial.print("Nodo: ");
  Serial.println(nombre_nodo);

  // Configuración BLE
  BLEDevice::init(nombre_nodo);
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new MisCallbacksServidor());

  BLEService *pService = pServer->createService(SERVICE_UUID);
  pCharacteristic = pService->createCharacteristic(
                          CHARACTERISTIC_UUID,
                          BLECharacteristic::PROPERTY_READ   |
                          BLECharacteristic::PROPERTY_NOTIFY
                        );
  pCharacteristic->addDescriptor(new BLE2902());

  pComando = pService->createCharacteristic(
                          COMMAND_CHARACTERISTIC_UUID,
                          BLECharacteristic::PROPERTY_WRITE
                        );
  pComando->setCallbacks(new MisCallbacksComando());
  pService->start();
  
  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(false);
  pAdvertising->setMinPreferred(0x0);
  BLEDevice::startAdvertising();
  
  // Configuración MPU6050 (Escala dinámica de +/- 16g)
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(400000); 
  mpu_ok = detectarMpu();
  if (mpu_ok) {
    configurarMpu();
    calibrar();
  } else {
    Serial.println("ERROR: no se detecta el MPU6050 en 0x68. Revisar SDA=GPIO2, SCL=GPIO4, VCC, GND y AD0. Reintento cada 2 s.");
  }
}

void loop() {
  if (pedido_calibracion) {
    pedido_calibracion = false;
    calibrar();
    // Respuesta a la app por la misma característica: "CAL:0.9987".
    // La app la distingue de un PTA por el prefijo.
    if (dispositivoConectado) {
      char respuesta[24];
      char valor[12];
      dtostrf(gravedad_base, 1, 4, valor);
      snprintf(respuesta, sizeof(respuesta), "CAL:%s", valor);
      pCharacteristic->setValue(respuesta);
      pCharacteristic->notify();
    }
    return;
  }

  if (!mpu_ok) {
    if (millis() - ultimo_intento_mpu > 2000) {
      ultimo_intento_mpu = millis();
      if (detectarMpu()) {
        mpu_ok = true;
        lecturas_fallidas = 0;
        Serial.println("MPU6050 detectado.");
        configurarMpu();
        calibrar();
      }
    }
    delay(5);
    return;
  }

  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B); 
  Wire.endTransmission(false);
  Wire.requestFrom(MPU_ADDR, 6, true); 

  if (Wire.available() != 6) {
    // Varias lecturas seguidas sin respuesta: el sensor se desconectó
    // (soldadura floja, cable cortado). Se vuelve a buscarlo cada 2 s.
    if (++lecturas_fallidas >= 20) {
      mpu_ok = false;
      buscando_pico = false;
      Serial.println("ERROR: el MPU6050 dejó de responder. Reintento cada 2 s.");
    }
  } else {
    lecturas_fallidas = 0;
    int16_t AcX = Wire.read() << 8 | Wire.read();
    int16_t AcY = Wire.read() << 8 | Wire.read();
    int16_t AcZ = Wire.read() << 8 | Wire.read();

    float x = AcX / 2048.0;
    float y = AcY / 2048.0;
    float z = AcZ / 2048.0;

    float magnitud_total = sqrt(x*x + y*y + z*z);
    float impacto_neto = abs(magnitud_total - gravedad_base) * FACTOR_ESCALA;

    unsigned long tiempo_actual = millis();

    // Detección de picos mediante histéresis
    if (!buscando_pico) {
      if (impacto_neto > UMBRAL_PASO && (tiempo_actual - tiempo_ultimo_paso) > TIEMPO_COOLDOWN) {
        buscando_pico = true;
        pico_maximo = impacto_neto; 
      }
    } else {
      if (impacto_neto > pico_maximo) {
        pico_maximo = impacto_neto; 
      }
      if (impacto_neto < UMBRAL_PASO) {
        if (dispositivoConectado) {
          char payload[20];
          dtostrf(pico_maximo, 1, 2, payload); 
          pCharacteristic->setValue(payload);
          pCharacteristic->notify(); 
        }
        Serial.print("IMPACTO REGISTRADO | PTA: ");
        Serial.println(pico_maximo);
        buscando_pico = false;
        tiempo_ultimo_paso = tiempo_actual;
      }
    }
  }
  delay(5); 
}
