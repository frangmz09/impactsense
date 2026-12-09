// Reconexión automática de un nodo que se cortó (se apagó, se alejó o se quedó
// sin batería) y registro de los cortes durante un ensayo.
//
// No conoce BLE: recibe la función que intenta conectar. Así se prueba en Node
// (scripts/probar-simulador.mjs) y App.js solo le pasa connectToDevice().

export const RECONEXION = {
  INTERVALO_MS: 2000, // pausa entre intentos
  TIMEOUT_INTENTO_MS: 6000, // cuánto espera cada intento de conexión
  LIMITE_MS: 3 * 60 * 1000, // después de 3 min sin éxito deja de intentar (queda el botón Reintentar)
};

const esperarMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Reintenta `intentar()` hasta que resuelva, hasta `limiteMs` o hasta cancelar().
// - onIntento(n): antes de cada intento.
// - onExito(resultado, n): conectó.
// - onAgotado(n): pasó el límite sin conectar.
// - onDescartado(resultado): conectó justo después de cancelar (hay que soltar la conexión).
export function crearReconector({
  intentar,
  onIntento,
  onExito,
  onAgotado,
  onDescartado,
  intervaloMs = RECONEXION.INTERVALO_MS,
  limiteMs = RECONEXION.LIMITE_MS,
  ahora = Date.now,
  esperar = esperarMs,
}) {
  let activo = false;
  let generacion = 0;

  const bucle = async (gen) => {
    const vigente = () => activo && gen === generacion;
    const inicio = ahora();
    let n = 0;
    while (vigente()) {
      n += 1;
      if (onIntento) onIntento(n);
      try {
        const resultado = await intentar(n);
        if (!vigente()) {
          if (onDescartado) onDescartado(resultado);
          return;
        }
        activo = false;
        if (onExito) onExito(resultado, n);
        return;
      } catch (error) {
        if (!vigente()) return;
      }
      if (ahora() - inicio >= limiteMs) {
        activo = false;
        if (onAgotado) onAgotado(n);
        return;
      }
      await esperar(intervaloMs);
    }
  };

  return {
    iniciar() {
      if (activo) return;
      activo = true;
      generacion += 1;
      bucle(generacion);
    },
    cancelar() {
      activo = false;
      generacion += 1;
    },
    get activo() {
      return activo;
    },
  };
}

// --- Cortes durante un ensayo (ms desde el inicio del ensayo) ---
// Cada corte es { lado, desdeMs, hastaMs } con hastaMs = null mientras sigue cortado.

export function abrirCorte(cortes, lado, ms) {
  if (cortes.some((c) => c.lado === lado && c.hastaMs === null)) return cortes;
  return [...cortes, { lado, desdeMs: Math.max(0, Math.round(ms)), hastaMs: null }];
}

export function cerrarCorte(cortes, lado, ms) {
  return cortes.map((c) =>
    c.lado === lado && c.hastaMs === null ? { ...c, hastaMs: Math.max(c.desdeMs, Math.round(ms)) } : c
  );
}

// { IZQ: { cantidad, segundos }, DER: ... } solo con los lados que tuvieron cortes.
// Los cortes que siguen abiertos se cuentan hasta finMs.
export function resumenCortes(cortes, finMs) {
  const resumen = {};
  cortes.forEach((c) => {
    const hasta = c.hastaMs === null ? Math.max(c.desdeMs, finMs) : c.hastaMs;
    const r = resumen[c.lado] || { cantidad: 0, segundos: 0 };
    r.cantidad += 1;
    r.segundos += (hasta - c.desdeMs) / 1000;
    resumen[c.lado] = r;
  });
  Object.values(resumen).forEach((r) => {
    r.segundos = Math.round(r.segundos);
  });
  return resumen;
}

// "Pierna derecha: 1 corte, 25 s sin datos" (una línea por lado).
export function textoCortes(resumen, etiquetas) {
  return Object.entries(resumen).map(([lado, r]) => {
    const veces = r.cantidad === 1 ? '1 corte' : `${r.cantidad} cortes`;
    return `${etiquetas[lado] || lado}: ${veces}, ${r.segundos} s sin datos`;
  });
}
