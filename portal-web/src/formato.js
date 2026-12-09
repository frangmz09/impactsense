// Formatos y etiquetas compartidos por los componentes.

const ZONA = 'America/Argentina/Buenos_Aires';

export function numero(valor, decimales = 1) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return Number(valor).toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

export function variacion(valor) {
  if (valor === null || valor === undefined) return '—';
  if (Math.abs(valor) < 0.5) return '0 %';
  const signo = valor > 0 ? '+' : '';
  return `${signo}${numero(valor, 0)} %`;
}

export function fechaHora(iso) {
  return new Date(iso).toLocaleString('es-AR', {
    timeZone: ZONA,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}

export function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString('es-AR', { timeZone: ZONA, day: '2-digit', month: '2-digit' });
}

export function duracion(segundos) {
  if (!segundos) return '—';
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return min > 0 ? `${min} min${seg ? ` ${seg} s` : ''}` : `${seg} s`;
}

// Rangos del paper: PTA normal 4,2–7,5 g; zona de riesgo desde 8 g.
export const SEMAFORO = {
  VERDE: { etiqueta: 'En rango', clase: 'verde', orden: 2 },
  AMARILLO: { etiqueta: 'Sobre el rango normal', clase: 'amarillo', orden: 1 },
  ROJO: { etiqueta: 'Zona de riesgo', clase: 'rojo', orden: 0 },
};

export const NIVEL_CONSEJO = {
  ALERTA: { etiqueta: 'Alerta', clase: 'rojo', orden: 0 },
  ATENCION: { etiqueta: 'Atención', clase: 'amarillo', orden: 1 },
  INFO: { etiqueta: 'Info', clase: 'info', orden: 2 },
};

// Para ordenar la lista de atletas: primero los que necesitan atención.
export function prioridad(panel) {
  const semaforo = panel?.comparacion?.actual?.semaforo;
  const alertas = (panel?.consejos || []).filter((c) => c.nivel !== 'INFO').length;
  const ordenSemaforo = semaforo ? SEMAFORO[semaforo].orden : 3;
  return ordenSemaforo * 100 - alertas;
}

// Carga de impacto (suma del PTA de todas las zancadas) en miles: 14.800 -> "14,8 mil".
export function miles(valor) {
  if (valor === null || valor === undefined) return '—';
  return `${numero(valor / 1000, 1)} mil`;
}

export function esSimulada(sesion) {
  return typeof sesion.etiqueta === 'string' && sesion.etiqueta.startsWith('[SIMULADO]');
}
