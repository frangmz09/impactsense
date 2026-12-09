// Cadencia a partir del momento en que llegó cada zancada por BLE.
// Misma lógica que CalculadoraMetricas.contactosPorMinuto / cadenciaPpm en el
// backend: la app la muestra en el reporte y el servidor la recalcula.

const ZANCADAS_MIN = 10;
const CONTACTOS_MIN_POR_PIERNA = 60; // 120 pasos/min
const CONTACTOS_MAX_POR_PIERNA = 120; // 240 pasos/min

// Contactos por minuto de UNA pierna: mediana del intervalo entre zancadas
// consecutivas (no la afecta una pausa ni una zancada perdida). null si no alcanza.
export function contactosPorMinuto(tiemposMs) {
  if (!Array.isArray(tiemposMs) || tiemposMs.length < ZANCADAS_MIN) return null;
  const intervalos = [];
  for (let i = 1; i < tiemposMs.length; i++) {
    const intervalo = tiemposMs[i] - tiemposMs[i - 1];
    if (intervalo > 0) intervalos.push(intervalo);
  }
  if (intervalos.length < ZANCADAS_MIN - 1) return null;
  intervalos.sort((a, b) => a - b);
  const n = intervalos.length;
  const mediana = n % 2 === 1 ? intervalos[(n - 1) / 2] : (intervalos[n / 2 - 1] + intervalos[n / 2]) / 2;
  const contactos = 60000 / mediana;
  if (contactos < CONTACTOS_MIN_POR_PIERNA || contactos > CONTACTOS_MAX_POR_PIERNA) return null;
  return contactos;
}

// Pasos por minuto: con dos sensores, la suma de las dos piernas; con uno, el doble.
export function cadenciaPpm(contactosIzq, contactosDer) {
  if (contactosIzq != null && contactosDer != null) return contactosIzq + contactosDer;
  if (contactosIzq != null) return 2 * contactosIzq;
  if (contactosDer != null) return 2 * contactosDer;
  return null;
}
