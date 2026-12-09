// Reemplazo de BleManager (react-native-ble-plx) para probar la app sin los nodos.
//
// Implementa SOLO la parte de la API que usa App.js: state(), startDeviceScan(),
// stopDeviceScan(), connectToDevice(), onDeviceDisconnected(),
// cancelDeviceConnection(), destroy(), y en cada dispositivo
// connect(), discoverAllServicesAndCharacteristics(),
// monitorCharacteristicForService() y writeCharacteristicWithResponseForService()
// (orden "CAL" de recalibración). El resto de la app no se entera de que es
// una simulación: recibe los mismos valores en base64 que manda el firmware.
//
// Los nodos virtuales se anuncian como el firmware actual (ImpactSense-XXXX, sin
// lado en el nombre): la app tiene que asignar los lados igual que con los reales.
// Con nombresViejos: true se anuncian como el firmware anterior (_IZQ / _DER).
//
// Cada nodo virtual corre el gemelo del firmware (gemeloFirmware.js): señal del
// MPU6050 a 200 Hz + el mismo algoritmo de detección de picos de main.cpp.
//
// Se activa desde app-mobile/.env (ver docs/pruebas-con-emulador.md):
//   EXPO_PUBLIC_SIMULAR_NODOS=2            0 = BLE real | 1 o IZQ | DER | 2 (bilateral)
//   EXPO_PUBLIC_SIM_ESCENARIO=normal       normal | riesgo | asimetrico | fatiga | caida
//   EXPO_PUBLIC_SIM_VELOCIDAD=1            1 = tiempo real; 5 = cinco veces más rápido
//   EXPO_PUBLIC_SIM_CORTE=DER:20:15        apaga ese nodo a los 20 s de conectarlo y lo
//                                          vuelve a prender 15 s después (prueba de reconexión)

import { Buffer } from 'buffer';
import { NodoVirtual, ESCENARIOS, payloadFirmware, payloadCalibracion, nombreNodo } from './gemeloFirmware.js';

const TICK_MS = 50; // cada cuánto se avanza la simulación (tiempo real)
const CALIBRACION_MS = 1500; // calibrar() del firmware: delay(1000) + 100 lecturas x 5 ms
// "MAC" fija de cada nodo virtual (la pierna donde está puesto es su `lado`).
const MAC_VIRTUAL = { IZQ: '3F2A', DER: '91C0' };

// Lee las variables del .env. Devuelve null si la simulación está apagada.
export function leerConfigSimulacion({ nodos, escenario, velocidad, corte } = {}) {
  const valor = String(nodos || '').trim().toUpperCase();
  let lados;
  if (valor === '2' || valor === 'BILATERAL') lados = ['IZQ', 'DER'];
  else if (valor === '1' || valor === 'IZQ') lados = ['IZQ'];
  else if (valor === 'DER') lados = ['DER'];
  else return null; // vacío, "0" o cualquier otra cosa: BLE real

  const esc = String(escenario || 'normal').trim().toLowerCase();
  const vel = Number(velocidad);
  return {
    lados,
    escenario: ESCENARIOS[esc] ? esc : 'normal',
    velocidad: Number.isFinite(vel) && vel > 0 ? Math.min(vel, 20) : 1,
    corte: leerCorte(corte, lados),
  };
}

// "DER:20:15" → { lado: 'DER', despuesS: 20, duracionS: 15 }. Cualquier otra cosa: null.
function leerCorte(valor, lados) {
  const partes = String(valor || '').trim().toUpperCase().split(':');
  if (partes.length !== 3 || !lados.includes(partes[0])) return null;
  const despuesS = Number(partes[1]);
  const duracionS = Number(partes[2]);
  if (!(despuesS >= 0) || !(duracionS > 0)) return null;
  return { lado: partes[0], despuesS, duracionS };
}

export function describirSimulacion(config) {
  if (!config) return '';
  const nodos = config.lados.length === 2 ? '2 nodos' : `1 nodo (${config.lados[0]})`;
  const vel = config.velocidad !== 1 ? ` · x${config.velocidad}` : '';
  const corte = config.corte ? ` · corte ${config.corte.lado}` : '';
  return `SIMULACIÓN · ${nodos} · ${config.escenario}${vel}${corte}`;
}

class DispositivoSimulado {
  constructor(manager, lado, nombre) {
    this.manager = manager;
    this.lado = lado;
    this.id = `SIM-${lado}`;
    this.name = nombre;
    this.localName = nombre;
    this.rssi = lado === 'IZQ' ? -58 : -64;
    this.nodo = null;
    this.intervalo = null;
    this.conectado = false;
    this.listener = null;
    this.calibrando = false;
  }

  async connect() {
    await esperar(300);
    this.conectado = true;
    // "Encender" el nodo: el firmware calibra la gravedad en setup().
    this.nodo = new NodoVirtual({
      lado: this.lado,
      escenario: this.manager.config.escenario,
      semilla: (Date.now() & 0xffff) + (this.lado === 'IZQ' ? 1 : 2),
      // La otra pierna apoya medio ciclo después.
      desfaseMs: this.lado === 'DER' ? 353 : 0,
    });
    console.log(
      `[SIM] Nodo ${this.lado} conectado. gravedad_base = ${this.nodo.gravedadBase.toFixed(4)} g`
    );
    this.manager.programarCorte(this.lado);
    return this;
  }

  async discoverAllServicesAndCharacteristics() {
    await esperar(150);
    return this;
  }

  monitorCharacteristicForService(serviceUUID, characteristicUUID, listener) {
    const { serviceUUID: srv, characteristicUUID: chr } = this.manager.uuids;
    // Si el .env tiene otros UUID que el firmware, el real no notificaría nada:
    // acá se avisa con un error para que se note enseguida.
    if (
      String(serviceUUID).toLowerCase() !== srv ||
      String(characteristicUUID).toLowerCase() !== chr
    ) {
      setTimeout(() => listener(new Error('[SIM] UUID de servicio/característica distinto al del firmware'), null), 0);
      return { remove() {} };
    }

    this.listener = listener;
    const pasoSimulado = TICK_MS * this.manager.config.velocidad;
    this.intervalo = setInterval(() => {
      if (!this.conectado || !this.nodo || this.calibrando) return;
      this.nodo.avanzar(pasoSimulado, (pico) => {
        const value = Buffer.from(payloadFirmware(pico), 'ascii').toString('base64');
        listener(null, { uuid: characteristicUUID, serviceUUID, value });
      });
    }, TICK_MS);

    return {
      remove: () => {
        if (this.intervalo) clearInterval(this.intervalo);
        this.intervalo = null;
      },
    };
  }

  // La app manda "CAL" por la característica de órdenes; el nodo recalibra
  // (sin mandar zancadas mientras tanto) y contesta "CAL:<g>" por la de PTA.
  async writeCharacteristicWithResponseForService(serviceUUID, characteristicUUID, valueBase64) {
    const { serviceUUID: srv, commandCharacteristicUUID: cmd } = this.manager.uuids;
    if (String(serviceUUID).toLowerCase() !== srv || String(characteristicUUID).toLowerCase() !== cmd) {
      throw new Error('[SIM] Characteristic not found (UUID de órdenes distinto al del firmware)');
    }
    if (!this.conectado || !this.nodo) throw new Error('[SIM] Nodo desconectado');
    const orden = Buffer.from(valueBase64, 'base64').toString('ascii').trim();
    if (orden !== 'CAL') return this; // el firmware ignora órdenes desconocidas
    this.calibrando = true;
    setTimeout(() => {
      if (!this.conectado || !this.nodo) return;
      const g = this.nodo.calibrar();
      this.calibrando = false;
      console.log(`[SIM] ${this.name} recalibrado. gravedad_base = ${g.toFixed(4)} g`);
      if (this.listener) {
        const value = Buffer.from(payloadCalibracion(g), 'ascii').toString('base64');
        this.listener(null, { uuid: this.manager.uuids.characteristicUUID, value });
      }
    }, CALIBRACION_MS);
    return this;
  }

  detener() {
    this.conectado = false;
    if (this.intervalo) clearInterval(this.intervalo);
    this.intervalo = null;
  }
}

export class BleManagerSimulado {
  constructor({ config, prefijoNombre, serviceUUID, characteristicUUID, commandCharacteristicUUID, nombresViejos = false }) {
    this.config = config;
    this.prefijo = prefijoNombre || 'TFG_Impacto_MTSS';
    this.nombresViejos = nombresViejos;
    this.uuids = {
      serviceUUID: String(serviceUUID || '').toLowerCase(),
      characteristicUUID: String(characteristicUUID || '').toLowerCase(),
      commandCharacteristicUUID: String(
        commandCharacteristicUUID || 'beb5483e-36e1-4688-b7f5-ea07361b26a9'
      ).toLowerCase(),
    };
    this.timersEscaneo = [];
    this.dispositivos = {};
    this.nombres = {}; // por lado, para reconectar por id
    this.apagados = new Set(); // lados "apagados" (no anuncian ni aceptan conexión)
    this.listenersDesconexion = {}; // id -> [listener]
    this.corteProgramado = false;
    this.timersCorte = [];
    console.log(`[SIM] BLE simulado activo: ${describirSimulacion(config)}`);
  }

  async state() {
    return 'PoweredOn';
  }

  startDeviceScan(_uuids, _opciones, listener) {
    this.stopDeviceScan();
    // Un dispositivo ajeno, para comprobar que la app filtra por prefijo.
    this.timersEscaneo.push(
      setTimeout(() => listener(null, { id: 'SIM-OTRO', name: 'JBL Flip 5', rssi: -80 }), 250)
    );
    this.config.lados.forEach((lado, i) => {
      this.timersEscaneo.push(
        setTimeout(() => {
          if (this.apagados.has(lado)) return;
          const nombre = this.nombreDe(lado);
          const disp = new DispositivoSimulado(this, lado, nombre);
          this.dispositivos[disp.id] = disp;
          listener(null, disp);
        }, 700 + i * 500)
      );
    });
  }

  stopDeviceScan() {
    this.timersEscaneo.forEach(clearTimeout);
    this.timersEscaneo = [];
  }

  nombreDe(lado) {
    if (!this.nombres[lado]) {
      this.nombres[lado] = this.nombresViejos ? `${this.prefijo}_${lado}` : nombreNodo(MAC_VIRTUAL[lado]);
    }
    return this.nombres[lado];
  }

  // Reconexión por id, como react-native-ble-plx. Si el nodo está apagado, falla
  // después del timeout (o enseguida si es más corto que 300 ms).
  async connectToDevice(id, opciones = {}) {
    const lado = String(id).replace('SIM-', '');
    if (!this.config.lados.includes(lado)) throw new Error(`[SIM] Dispositivo desconocido: ${id}`);
    if (this.apagados.has(lado)) {
      await esperar(Math.min(opciones.timeout || 300, 300));
      throw new Error(`[SIM] ${id}: no responde (apagado o fuera de alcance)`);
    }
    const anterior = this.dispositivos[id];
    if (anterior) anterior.detener();
    // Al volver a prender, el firmware arranca de cero y recalibra (setup()).
    const disp = new DispositivoSimulado(this, lado, this.nombreDe(lado));
    this.dispositivos[id] = disp;
    await disp.connect();
    return disp;
  }

  onDeviceDisconnected(id, listener) {
    const lista = (this.listenersDesconexion[id] = this.listenersDesconexion[id] || []);
    lista.push(listener);
    return {
      remove: () => {
        const i = lista.indexOf(listener);
        if (i >= 0) lista.splice(i, 1);
      },
    };
  }

  // Simula apagar el nodo con la llave (o que se aleje): se corta la conexión y
  // avisa a quien escuche onDeviceDisconnected.
  apagarNodo(lado) {
    this.apagados.add(lado);
    const id = `SIM-${lado}`;
    const disp = this.dispositivos[id];
    if (!disp) return;
    disp.detener();
    delete this.dispositivos[id];
    console.log(`[SIM] Nodo ${lado} apagado.`);
    [...(this.listenersDesconexion[id] || [])].forEach((l) => l(new Error('[SIM] Device disconnected'), disp));
  }

  encenderNodo(lado) {
    this.apagados.delete(lado);
    console.log(`[SIM] Nodo ${lado} encendido de nuevo.`);
  }

  // EXPO_PUBLIC_SIM_CORTE: un solo corte por sesión de la app, la primera vez que conecta ese nodo.
  programarCorte(lado) {
    const corte = this.config.corte;
    if (!corte || corte.lado !== lado || this.corteProgramado) return;
    this.corteProgramado = true;
    this.timersCorte.push(
      setTimeout(() => {
        this.apagarNodo(lado);
        this.timersCorte.push(setTimeout(() => this.encenderNodo(lado), corte.duracionS * 1000));
      }, corte.despuesS * 1000)
    );
  }

  async cancelDeviceConnection(id) {
    const disp = this.dispositivos[id];
    if (disp) {
      disp.detener();
      delete this.dispositivos[id];
      // Como react-native-ble-plx: cortar a mano también avisa (sin error).
      [...(this.listenersDesconexion[id] || [])].forEach((l) => l(null, disp));
    }
    return disp;
  }

  destroy() {
    this.stopDeviceScan();
    this.timersCorte.forEach(clearTimeout);
    this.timersCorte = [];
    Object.values(this.dispositivos).forEach((d) => d.detener());
    this.dispositivos = {};
  }
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
