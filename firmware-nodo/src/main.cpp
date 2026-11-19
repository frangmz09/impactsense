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
BLECharacteristic* pCharacteristic = NULL;
bool dispositivoConectado = false;

// --- Estado de Procesamiento (Edge DSP) ---
unsigned long tiempo_ultimo_paso = 0;
float pico_maximo = 0.0;
bool buscando_pico = false;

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

void setup() {
  Serial.begin(115200);
  delay(2000); 

  Serial.println("\nInicializando Nodo de Telemetría IoT...");

  // Configuración BLE
  BLEDevice::init(TARGET_DEVICE_NAME);
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new MisCallbacksServidor());

  BLEService *pService = pServer->createService(SERVICE_UUID);
  pCharacteristic = pService->createCharacteristic(
                          CHARACTERISTIC_UUID,
                          BLECharacteristic::PROPERTY_READ   |
                          BLECharacteristic::PROPERTY_NOTIFY
                        );
  pCharacteristic->addDescriptor(new BLE2902());
  pService->start();
  
  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(false);
  pAdvertising->setMinPreferred(0x0);
  BLEDevice::startAdvertising();
  
  // Configuración MPU6050 (Escala dinámica de +/- 16g)
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(400000); 
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B); 
  Wire.write(0);    
  Wire.endTransmission(true);

  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x1C); 
  Wire.write(0x18);
  Wire.endTransmission(true);

  Serial.println("Calibrando línea de base (gravedad)... NO MOVER.");
  delay(1000);

  float suma_gravedad = 0;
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
    }
    delay(5); 
  }
  gravedad_base = suma_gravedad / muestras;
  Serial.println("Calibración completada. Nodo listo para adquisición.");
  Serial.print("Nodo: ");
  Serial.println(NODE_SIDE);
  Serial.print("gravedad_base (g): ");  // con el nodo quieto debería dar cerca de 1,000
  Serial.println(gravedad_base, 4);
}

void loop() {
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