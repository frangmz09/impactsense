// Identidad de los nodos y asignación de lados (lógica pura, sin React Native).
//
// Desde el 26/11/2026 los dos nodos llevan el mismo firmware y se anuncian con un
// nombre único (ImpactSense-XXXX, con los 2 últimos bytes de la MAC). El lado
// (IZQ / DER) ya no viene grabado en el nodo: lo decide la app, el usuario lo
// confirma dándole un golpe al sensor de la pierna izquierda, y queda guardado
// en el teléfono (almacenLados.js) para las próximas veces.
//
// Compatibilidad: los nodos con el firmware anterior se anuncian como
// TFG_Impacto_MTSS_IZQ / _DER (o TFG_Impacto_MTSS a secas) y conservan su lado.
//
// Se testea con node: app-mobile/scripts/probar-simulador.mjs.

export const PREFIJO_NODO = 'ImpactSense-';
export const PREFIJO_LEGACY = 'TFG_Impacto_MTSS';
export const LADOS = ['IZQ', 'DER'];

// Orden que entiende el firmware (config.h, COMANDO_CALIBRAR) y rango sano de la
// línea de base: quieto, el módulo de la aceleración tiene que dar ~1 g.
export const COMANDO_CALIBRAR = 'CAL';
export const GRAVEDAD_MIN_OK = 0.8;
export const GRAVEDAD_MAX_OK = 1.2;

export function otroLado(lado) {
  return lado === 'IZQ' ? 'DER' : 'IZQ';
}

export function esNodoImpactSense(nombre, prefijoLegacy = PREFIJO_LEGACY) {
  if (!nombre) return false;
  return nombre.startsWith(PREFIJO_NODO) || (!!prefijoLegacy && nombre.startsWith(prefijoLegacy));
}

// Nombre del nodo tal como se anuncia ahora. Se prefiere localName (sale del
// paquete de anuncio) a name, que Android puede tener guardado de antes: un nodo
// reflasheado podría seguir apareciendo como TFG_Impacto_MTSS_IZQ.
// Devuelve null si el dispositivo no es un nodo ImpactSense.
export function nombreDelNodo(dispositivo, prefijoLegacy = PREFIJO_LEGACY) {
  if (!dispositivo) return null;
  const candidatos = [dispositivo.localName, dispositivo.name];
  return candidatos.find((n) => esNodoImpactSense(n, prefijoLegacy)) || null;
}

// Lado fijo de un nodo con firmware viejo; null si el nodo es intercambiable.
export function ladoLegacy(nombre, prefijoLegacy = PREFIJO_LEGACY) {
  if (!nombre || nombre.startsWith(PREFIJO_NODO)) return null;
  if (!prefijoLegacy || !nombre.startsWith(prefijoLegacy)) return null;
  const sufijo = nombre.slice(prefijoLegacy.length).replace(/^_/, '');
  return sufijo === 'DER' ? 'DER' : 'IZQ';
}

// Lado que le correspondería a un nodo apenas aparece en el escaneo.
export function ladoPreferido(nombre, guardados = {}, prefijoLegacy = PREFIJO_LEGACY) {
  return ladoLegacy(nombre, prefijoLegacy) || guardados[nombre] || null;
}

// "ImpactSense-3F2A" → "3F2A" (para mostrar en pantalla).
export function nombreCorto(nombre) {
  if (!nombre) return '';
  if (nombre.startsWith(PREFIJO_NODO)) return nombre.slice(PREFIJO_NODO.length);
  return nombre;
}

// Con 2 nodos conectados, decide qué lado es cada uno.
// Devuelve { lados: { nombre: 'IZQ' | 'DER' }, faltaAsignar }.
// faltaAsignar = true cuando no hay ningún dato (ni nombre viejo ni asignación
// guardada) o los datos se contradicen: la app le pide al usuario el golpe.
export function resolverLados(nombres, guardados = {}, prefijoLegacy = PREFIJO_LEGACY) {
  const [a, b] = nombres;
  if (!a || !b) {
    const solo = a || b;
    return { lados: solo ? { [solo]: ladoPreferido(solo, guardados, prefijoLegacy) || 'IZQ' } : {}, faltaAsignar: false };
  }
  const pa = ladoPreferido(a, guardados, prefijoLegacy);
  const pb = ladoPreferido(b, guardados, prefijoLegacy);

  if (pa && pb && pa !== pb) return { lados: { [a]: pa, [b]: pb }, faltaAsignar: false };
  if (pa && !pb) return { lados: { [a]: pa, [b]: otroLado(pa) }, faltaAsignar: false };
  if (pb && !pa) return { lados: { [a]: otroLado(pb), [b]: pb }, faltaAsignar: false };
  // Sin datos, o los dos dicen el mismo lado: provisorio por orden y se pregunta.
  return { lados: { [a]: 'IZQ', [b]: 'DER' }, faltaAsignar: true };
}

// El nodo que recibió el golpe es el izquierdo; el otro, el derecho.
export function asignarPorToque(nombres, nombreTocado) {
  const lados = {};
  nombres.filter(Boolean).forEach((n) => {
    lados[n] = n === nombreTocado ? 'IZQ' : 'DER';
  });
  return lados;
}

// Lo que llega por la característica de PTA:
//   "7.42"        → { tipo: 'impacto', valor: 7.42 }
//   "CAL:0.9987"  → { tipo: 'calibracion', gravedad: 0.9987 }
//   otra cosa     → { tipo: 'invalido' }
export function parsearMensajeNodo(texto) {
  const t = String(texto || '').trim();
  if (t.startsWith('CAL:')) {
    const g = parseFloat(t.slice(4));
    return Number.isFinite(g) ? { tipo: 'calibracion', gravedad: g } : { tipo: 'invalido' };
  }
  const valor = parseFloat(t);
  return Number.isFinite(valor) ? { tipo: 'impacto', valor } : { tipo: 'invalido' };
}

export function calibracionOk(gravedad) {
  return Number.isFinite(gravedad) && gravedad >= GRAVEDAD_MIN_OK && gravedad <= GRAVEDAD_MAX_OK;
}
