// Cola de sesiones pendientes de subir al backend.
//
// Lógica pura, sin Expo ni React Native: recibe por parámetro cómo leer/escribir
// la cola y cómo enviar cada sesión. Así se puede testear con node y la app la
// usa con expo-file-system + fetch (ver api.js).
//
// Reglas:
// - 2xx: enviada, sale de la cola.
// - 401: el token venció o no hay cuenta -> queda en la cola y se corta (hace falta login).
// - 400 / 422: datos inválidos -> reintentar no sirve, se descarta.
// - Cualquier otro error HTTP (404, 5xx...) o sin red: queda en la cola. Un 404 por
//   una URL mal configurada NO debe borrar sesiones.
// - Sin red: se corta en la primera falla para no esperar un timeout por sesión.

export function crearCola({ leer, escribir, enviar }) {
  async function pendientes() {
    const cola = await leer();
    return Array.isArray(cola) ? cola : [];
  }

  async function encolar(payload) {
    const cola = await pendientes();
    cola.push({ idLocal: `${Date.now()}-${cola.length}`, payload, intentos: 0 });
    await escribir(cola);
    return cola.length;
  }

  async function sincronizar(token) {
    const cola = await pendientes();
    const quedan = [];
    let enviadas = 0;
    let descartadas = 0;
    let requiereLogin = !token;
    let sinConexion = false;

    for (let i = 0; i < cola.length; i++) {
      const item = cola[i];
      if (requiereLogin || sinConexion) {
        quedan.push(item);
        continue;
      }
      try {
        const { status } = await enviar(item.payload, token);
        if (status >= 200 && status < 300) {
          enviadas++;
        } else if (status === 401) {
          requiereLogin = true;
          quedan.push(item);
        } else if (status === 400 || status === 422) {
          descartadas++;
        } else {
          quedan.push({ ...item, intentos: item.intentos + 1 });
        }
      } catch (error) {
        sinConexion = true;
        quedan.push({ ...item, intentos: item.intentos + 1 });
      }
    }

    await escribir(quedan);
    return { enviadas, descartadas, pendientes: quedan.length, requiereLogin, sinConexion };
  }

  return { pendientes, encolar, sincronizar };
}

// Arma el cuerpo de POST /api/sesiones a partir del reporte de la app
// (metrics.perSide[lado].muestras y .tiempos). Devuelve null si no hay muestras.
// tiemposMs (cuándo llegó cada zancada) solo se manda si hay uno por muestra:
// con eso el servidor calcula la cadencia. planSesion: 0 a 8 si es del plan.
export function construirPayloadSesion({ perSide, inicioMs, finMs, umbralG, etiqueta, planSesion = null }) {
  const lados = Object.entries(perSide || {})
    .map(([lado, m]) => {
      const muestras = ((m && m.muestras) || []).filter((v) => Number.isFinite(v));
      const tiempos = m && Array.isArray(m.tiempos) ? m.tiempos : null;
      return tiempos && tiempos.length === muestras.length && tiempos.every((t) => Number.isInteger(t) && t >= 0)
        ? { lado, muestras, tiemposMs: tiempos }
        : { lado, muestras };
    })
    .filter((l) => (l.lado === 'IZQ' || l.lado === 'DER') && l.muestras.length > 0);

  if (lados.length === 0) {
    return null;
  }

  const texto = typeof etiqueta === 'string' ? etiqueta.trim() : '';
  return {
    inicio: new Date(inicioMs).toISOString(),
    duracionSegundos: Math.max(0, Math.round((finMs - inicioMs) / 1000)),
    // Si en modo bilateral un nodo no mandó datos, se sube como SINGLE con el lado que sí midió.
    modo: lados.length === 2 ? 'BILATERAL' : 'SINGLE',
    // El slider de la app permite 0; el backend exige entre 0,1 y 40 g.
    umbralG: Math.min(40, Math.max(0.1, Number(umbralG) || 0.1)),
    etiqueta: texto ? texto.slice(0, 200) : null,
    lados,
    ...(Number.isInteger(planSesion) && planSesion >= 0 && planSesion <= 8 ? { planSesion } : {}),
  };
}
