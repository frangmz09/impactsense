// Gemelo digital del nodo ImpactSense (firmware-nodo/src/main.cpp).
//
// Sirve para probar la app y el backend sin el hardware armado. No inventa PTA
// "de la nada": genera la señal cruda que vería el MPU6050 en la tibia (x, y, z
// en g, a 200 Hz, con ruido, saturación de ±16 g por eje y cuantización de
// 2048 LSB/g) y la pasa por EL MISMO algoritmo de detección de picos del
// firmware (calibración de gravedad, umbral 1,5 g, histéresis, cooldown 200 ms).
// Lo que sale por "BLE" es lo mismo que mandaría el nodo real: el pico de cada
// zancada como texto con 2 decimales.
//
// Lógica pura, sin React Native: se puede correr y testear con node
// (ver app-mobile/scripts/probar-simulador.mjs).
//
// IMPORTANTE: los datos simulados sirven para probar el software, NUNCA como
// resultados experimentales del paper.

// --- Constantes copiadas de firmware-nodo/src/config.h y main.cpp ---
export const FIRMWARE = {
  UMBRAL_PASO: 1.5, // g
  TIEMPO_COOLDOWN: 200, // ms
  PERIODO_MS: 5, // delay(5) del loop -> ~200 Hz
  LSB_POR_G: 2048, // rango ±16 g (registro 0x1C = 0x18)
  MUESTRAS_CALIBRACION: 100,
};

// --- Escenarios de prueba ---
// pta: pico real medio de cada pierna (g). El firmware a 200 Hz no siempre cae
// justo en el pico, así que el PTA medido sale apenas por debajo (como en el real).
export const ESCENARIOS = {
  normal: {
    descripcion: 'Carrera estable a 5:30 min/km, PTA en rango normal (4,2–7,5 g)',
    pta: { IZQ: 6.0, DER: 6.1 },
    desvio: 0.7,
  },
  riesgo: {
    descripcion: 'PTA alto (≈ 8–10 g), varias zancadas pasan el umbral de alerta',
    pta: { IZQ: 9.0, DER: 9.1 },
    desvio: 1.3,
  },
  asimetrico: {
    descripcion: 'Pierna derecha impacta más fuerte (índice de simetría ≈ +25 %)',
    pta: { IZQ: 5.6, DER: 7.2 },
    desvio: 0.7,
  },
  fatiga: {
    descripcion: 'Empieza normal y el PTA sube ≈ 0,5 g por minuto (hasta +3,5 g)',
    pta: { IZQ: 5.6, DER: 5.7 },
    desvio: 0.7,
    derivaGPorMin: 0.5,
    derivaMax: 3.5,
  },
  caida: {
    descripcion: 'Drop test: un golpe de ≈ 25 g cada 2 s (satura los ejes, la magnitud 3D no)',
    pta: { IZQ: 25, DER: 25 },
    desvio: 0.8,
    periodoMs: 2000,
    soloImpacto: true,
  },
};

export const NOMBRES_ESCENARIOS = Object.keys(ESCENARIOS);

// 170 pasos/min entre las dos piernas -> 85 contactos por pierna por minuto.
const PERIODO_ZANCADA_MS = 60000 / 85;

// --- Aleatoriedad reproducible (misma semilla = mismos datos) ---
export function crearRng(semilla = 1) {
  let a = semilla >>> 0;
  const uniforme = () => {
    // mulberry32
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = (media = 0, desvio = 1) => {
    const u = Math.max(uniforme(), 1e-12);
    const v = uniforme();
    return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return { uniforme, normal };
}

// --- Corredor virtual: cuánta aceleración neta (g, sobre la gravedad) hay en cada instante ---
export class CorredorVirtual {
  constructor({ lado, escenario, rng, desfaseMs = 0 }) {
    this.lado = lado;
    this.esc = ESCENARIOS[escenario] || ESCENARIOS.normal;
    this.rng = rng;
    this.periodo = this.esc.periodoMs || PERIODO_ZANCADA_MS;
    // Arranca después del cooldown inicial del firmware (millis() > 200).
    this.proximoContacto = 400 + desfaseMs;
    this.contactoActual = null; // { t0, amplitud }
  }

  mediaActual(tMs) {
    const base = this.esc.pta[this.lado] ?? this.esc.pta.IZQ;
    if (!this.esc.derivaGPorMin) return base;
    return base + Math.min(this.esc.derivaMax, this.esc.derivaGPorMin * (tMs / 60000));
  }

  // Aceleración neta en tMs (los tiempos tienen que ir en orden creciente).
  netaEn(tMs) {
    if (tMs >= this.proximoContacto) {
      const amplitud = Math.max(2.2, this.rng.normal(this.mediaActual(tMs), this.esc.desvio));
      this.contactoActual = { t0: this.proximoContacto, amplitud };
      // Variabilidad natural de la cadencia: ±3 %.
      this.proximoContacto += this.periodo * (1 + this.rng.normal(0, 0.03));
    }
    if (!this.contactoActual) return 0;

    const tc = tMs - this.contactoActual.t0;
    const A = this.contactoActual.amplitud;
    // Pico de impacto: sube en ~10 ms (forma gaussiana, σ ≈ 7 ms).
    let neta = A * Math.exp(-(((tc - 10) / 7) ** 2));
    // Vibración amortiguada del tejido después del impacto.
    if (tc > 20) neta += 0.2 * A * Math.exp(-(tc - 20) / 20) * Math.sin((2 * Math.PI * (tc - 20)) / 18);
    if (!this.esc.soloImpacto) {
      // Fase activa del apoyo (~1 g) y balanceo de la pierna (~0,8 g): por debajo del umbral.
      if (tc > 40 && tc < 190) neta += 1.0 * Math.sin((Math.PI * (tc - 40)) / 150);
      if (tc > 350 && tc < 560) neta += 0.8 * Math.sin((Math.PI * (tc - 350)) / 210);
    }
    return neta;
  }
}

// --- MPU6050 virtual: de magnitud neta a lecturas x, y, z como las del registro 0x3B ---
// Gravedad levemente inclinada (el sensor no queda perfectamente vertical en la tibia)
// y el impacto se reparte entre los tres ejes: por eso un golpe de ~25 g puede no saturar
// ningún eje (±16 g) y la magnitud 3D sí lo supera, como en el drop test del paper.
const GRAVEDAD = normalizar([0.05, 0.15, 0.99]);
const DIR_IMPACTO = normalizar([0.6, 0.62, 0.5]);

function normalizar(v) {
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n);
}

function cuantizarEje(g) {
  // int16 a 2048 LSB/g: de -32768 a 32767 -> de -16 g a +15,9995 g.
  const lsb = Math.round(g * FIRMWARE.LSB_POR_G);
  return Math.max(-32768, Math.min(32767, lsb)) / FIRMWARE.LSB_POR_G;
}

export function lecturaMpu(netaPedida, rng, ruidoG = 0.03) {
  // La magnitud total no puede ser negativa (como mucho, caída libre ≈ 0,1 g).
  const neta = Math.max(netaPedida, -0.9);
  // Dirección: de la gravedad hacia el eje del impacto a medida que crece el golpe.
  const dir = normalizar([
    GRAVEDAD[0] + DIR_IMPACTO[0] * neta,
    GRAVEDAD[1] + DIR_IMPACTO[1] * neta,
    GRAVEDAD[2] + DIR_IMPACTO[2] * neta,
  ]);
  const magnitud = 1 + neta;
  return dir.map((c) => cuantizarEje(c * magnitud + rng.normal(0, ruidoG)));
}

// --- Detector de picos: traducción línea por línea de loop() en main.cpp ---
export class DetectorPicos {
  constructor(gravedadBase, factorEscala = 1.0) {
    this.gravedadBase = gravedadBase;
    this.factorEscala = factorEscala;
    this.tiempoUltimoPaso = 0;
    this.picoMaximo = 0;
    this.buscandoPico = false;
  }

  // Devuelve el pico (g) cuando se cierra una zancada; si no, null.
  procesar(x, y, z, tiempoActual) {
    const magnitudTotal = Math.sqrt(x * x + y * y + z * z);
    const impactoNeto = Math.abs(magnitudTotal - this.gravedadBase) * this.factorEscala;

    if (!this.buscandoPico) {
      if (
        impactoNeto > FIRMWARE.UMBRAL_PASO &&
        tiempoActual - this.tiempoUltimoPaso > FIRMWARE.TIEMPO_COOLDOWN
      ) {
        this.buscandoPico = true;
        this.picoMaximo = impactoNeto;
      }
      return null;
    }
    if (impactoNeto > this.picoMaximo) this.picoMaximo = impactoNeto;
    if (impactoNeto < FIRMWARE.UMBRAL_PASO) {
      this.buscandoPico = false;
      this.tiempoUltimoPaso = tiempoActual;
      return this.picoMaximo;
    }
    return null;
  }
}

// --- Nodo completo: corredor + MPU6050 + calibración + detector ---
export class NodoVirtual {
  constructor({ lado = 'IZQ', escenario = 'normal', semilla = 1, desfaseMs = 0, factorEscala = 1.0 } = {}) {
    this.lado = lado;
    this.escenario = ESCENARIOS[escenario] ? escenario : 'normal';
    this.rng = crearRng(semilla);
    this.corredor = new CorredorVirtual({ lado, escenario: this.escenario, rng: this.rng, desfaseMs });

    this.factorEscala = factorEscala;
    this.millis = 0;
    this.calibrar(); // setup() termina llamando a calibrar()
  }

  // calibrar() de main.cpp: 100 lecturas quieto para la línea de base de gravedad.
  // También la corre la orden "CAL" desde la app. Descarta la zancada en curso.
  calibrar() {
    let suma = 0;
    for (let i = 0; i < FIRMWARE.MUESTRAS_CALIBRACION; i++) {
      const [x, y, z] = lecturaMpu(0, this.rng);
      suma += Math.sqrt(x * x + y * y + z * z);
    }
    this.gravedadBase = suma / FIRMWARE.MUESTRAS_CALIBRACION;
    this.detector = new DetectorPicos(this.gravedadBase, this.factorEscala);
    this.detector.tiempoUltimoPaso = this.millis;
    return this.gravedadBase;
  }

  // Avanza el reloj interno del nodo y llama a alPico(pico, millis) por cada zancada detectada.
  avanzar(ms, alPico) {
    const fin = this.millis + ms;
    while (this.millis + FIRMWARE.PERIODO_MS <= fin) {
      this.millis += FIRMWARE.PERIODO_MS;
      const [x, y, z] = lecturaMpu(this.corredor.netaEn(this.millis), this.rng);
      const pico = this.detector.procesar(x, y, z, this.millis);
      if (pico !== null) alPico(pico, this.millis);
    }
  }
}

// Lo que el firmware pone en la característica: dtostrf(pico_maximo, 1, 2, payload).
export function payloadFirmware(pico) {
  return pico.toFixed(2);
}

// Respuesta a la orden "CAL": "CAL:" + dtostrf(gravedad_base, 1, 4).
export function payloadCalibracion(gravedad) {
  return `CAL:${gravedad.toFixed(4)}`;
}

// Nombre BLE del firmware actual: "ImpactSense-" + 2 últimos bytes de la MAC.
export function nombreNodo(mac2bytes) {
  return `ImpactSense-${mac2bytes.toUpperCase()}`;
}
