// Plan de reentrenamiento de la marcha con biofeedback que se retira de a poco.
//
// Adaptado de Crowell y Davis (Clin Biomech 2011;26(1):78-83): 8 sesiones en
// unas 2 semanas, de 15 a 30 minutos; feedback continuo en las sesiones 1 a 4 y
// retirado progresivamente en las 5 a 8, dado en tres bloques (al principio, a
// la mitad y al final) que se achican hasta 1 minuto cada uno en la sesión 8.
// El objetivo es mantener los picos por debajo del 50 % del PTA promedio de la
// evaluación inicial. En el estudio la aceleración tibial bajó cerca de un 48 %.
//
// El estudio da solo los extremos (15 y 30 min, 1 min por bloque en la sesión 8):
// los valores intermedios de esta tabla son una interpolación propia.
//
// Lógica pura, sin React Native: se testea con node (scripts/probar-plan.mjs).

export const FRACCION_OBJETIVO = 0.5;
export const PTA_SUGERIDO_PARA_EL_PLAN = 8; // criterio de inclusión del estudio: PTA > 8 g

export const EVALUACION = { numero: 0, minutos: 5, bloqueFeedbackMin: 0 };

export const SESIONES = [
  { numero: 1, minutos: 15, bloqueFeedbackMin: null },
  { numero: 2, minutos: 17, bloqueFeedbackMin: null },
  { numero: 3, minutos: 19, bloqueFeedbackMin: null },
  { numero: 4, minutos: 21, bloqueFeedbackMin: null },
  { numero: 5, minutos: 24, bloqueFeedbackMin: 4 },
  { numero: 6, minutos: 26, bloqueFeedbackMin: 3 },
  { numero: 7, minutos: 28, bloqueFeedbackMin: 2 },
  { numero: 8, minutos: 30, bloqueFeedbackMin: 1 },
];

export function sesionNumero(numero) {
  return numero === 0 ? EVALUACION : SESIONES.find((s) => s.numero === numero) || null;
}

// ¿Hay feedback en este momento de la sesión?
// null = continuo; 0 = nunca (evaluación); n = tres bloques de n minutos.
export function feedbackActivo(sesion, segundos) {
  if (!sesion) return false;
  if (sesion.bloqueFeedbackMin === null) return true;
  if (!sesion.bloqueFeedbackMin) return false;
  const minuto = segundos / 60;
  const bloque = sesion.bloqueFeedbackMin;
  const inicioMedio = (sesion.minutos - bloque) / 2;
  return (
    minuto < bloque ||
    (minuto >= inicioMedio && minuto < inicioMedio + bloque) ||
    minuto >= sesion.minutos - bloque
  );
}

export function describirFeedback(sesion) {
  if (sesion.numero === 0) return 'Sin feedback: corré cómodo, como siempre.';
  if (sesion.bloqueFeedbackMin === null) return 'Feedback durante toda la sesión.';
  return `Feedback en 3 bloques de ${sesion.bloqueFeedbackMin} min (al principio, a la mitad y al final).`;
}

// Estado del plan guardado en el teléfono:
// { ptaInicial, objetivoG, inicioMs, sesiones: [{ numero, fechaMs, ptaPromedio }] }
export function registrarSesion(estado, numero, ptaPromedio, fechaMs) {
  if (numero === 0) {
    return {
      ptaInicial: ptaPromedio,
      objetivoG: ptaPromedio * FRACCION_OBJETIVO,
      inicioMs: fechaMs,
      sesiones: [{ numero: 0, fechaMs, ptaPromedio }],
    };
  }
  if (!estado) return estado;
  return { ...estado, sesiones: [...estado.sesiones, { numero, fechaMs, ptaPromedio }] };
}

export function completadas(estado) {
  if (!estado) return [];
  return [...new Set(estado.sesiones.filter((s) => s.numero > 0).map((s) => s.numero))].sort((a, b) => a - b);
}

// La próxima sesión que toca: la evaluación si no hay plan, null si ya terminó.
export function proximaSesion(estado) {
  if (!estado) return EVALUACION;
  const hechas = new Set(completadas(estado));
  return SESIONES.find((s) => !hechas.has(s.numero)) || null;
}

// Reducción del PTA de la última sesión del plan respecto de la evaluación (%).
export function reduccionPct(estado) {
  if (!estado) return null;
  const delPlan = estado.sesiones.filter((s) => s.numero > 0);
  if (delPlan.length === 0 || !estado.ptaInicial) return null;
  const ultima = delPlan[delPlan.length - 1].ptaPromedio;
  return ((estado.ptaInicial - ultima) / estado.ptaInicial) * 100;
}

export function formatoReloj(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
