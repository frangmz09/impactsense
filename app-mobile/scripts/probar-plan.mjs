// Chequeos de la cadencia y del plan de reentrenamiento. Desde app-mobile/:
//   node scripts/probar-plan.mjs

import { contactosPorMinuto, cadenciaPpm } from '../src/analisis/cadencia.js';
import * as Plan from '../src/plan/planReentrenamiento.js';
import { NodoVirtual } from '../src/ble/gemeloFirmware.js';

let ok = 0;
let fallas = 0;
function chequear(condicion, texto) {
  if (condicion) ok++;
  else fallas++;
  console.log(`  ${condicion ? 'OK   ' : 'FALLA'} ${texto}`);
}
const cerca = (a, b, tol = 1e-9) => a != null && Math.abs(a - b) <= tol;

console.log('\n1. Cadencia (misma lógica que el backend)');
{
  const tiempos = [];
  let ms = 0;
  for (let i = 0; i < 20; i++) {
    tiempos.push(ms);
    ms += i === 10 ? 5000 : 700;
  }
  chequear(cerca(contactosPorMinuto(tiempos), 60000 / 700), 'mediana de los intervalos: ignora una pausa de 5 s');
  chequear(contactosPorMinuto([0, 700, 1400]) === null, 'con menos de 10 zancadas no hay cadencia');
  chequear(contactosPorMinuto(Array.from({ length: 30 }, (_, i) => i * 300)) === null, '200 contactos/min por pierna no es carrera');
  chequear(cadenciaPpm(85, 86) === 171 && cadenciaPpm(null, 86) === 172 && cadenciaPpm(null, null) === null, 'suma de piernas o doble de una');

  // Con los tiempos que generaría el gemelo del firmware (85 contactos/min por pierna).
  const nodo = new NodoVirtual({ lado: 'IZQ', escenario: 'normal', semilla: 3 });
  const t = [];
  nodo.avanzar(120000, (_, millis) => t.push(millis));
  const c = contactosPorMinuto(t);
  chequear(c != null && Math.abs(c - 85) < 3, `gemelo del firmware: ${c?.toFixed(1)} contactos/min ≈ 85 (≈ 170 pasos/min con dos piernas)`);
}

console.log('\n2. Plan de reentrenamiento (Crowell y Davis 2011)');
{
  chequear(Plan.SESIONES.length === 8, '8 sesiones');
  chequear(Plan.SESIONES[0].minutos === 15 && Plan.SESIONES[7].minutos === 30, 'de 15 a 30 minutos');
  chequear(Plan.SESIONES.slice(0, 4).every((s) => Plan.feedbackActivo(s, 0) && Plan.feedbackActivo(s, 600)), 'sesiones 1-4: feedback continuo');

  const s8 = Plan.sesionNumero(8); // 30 min, bloques de 1 min: [0,1) [14.5,15.5) [29,30)
  chequear(Plan.feedbackActivo(s8, 30) && !Plan.feedbackActivo(s8, 90), 'sesión 8: feedback el primer minuto y después no');
  chequear(Plan.feedbackActivo(s8, 15 * 60) && !Plan.feedbackActivo(s8, 16 * 60), 'sesión 8: bloque de la mitad (14:30 a 15:30)');
  chequear(Plan.feedbackActivo(s8, 29.5 * 60), 'sesión 8: bloque del final');
  const minutosConFeedback = (s) => {
    let n = 0;
    for (let seg = 0; seg < s.minutos * 60; seg++) if (Plan.feedbackActivo(s, seg)) n++;
    return n / 60;
  };
  const porSesion = [5, 6, 7, 8].map((n) => minutosConFeedback(Plan.sesionNumero(n)));
  chequear(porSesion.every((m, i) => i === 0 || m < porSesion[i - 1]), `sesiones 5-8: el feedback baja (${porSesion.join(' → ')} min)`);
  chequear(!Plan.feedbackActivo(Plan.EVALUACION, 60), 'evaluación inicial: sin feedback');

  let estado = null;
  chequear(Plan.proximaSesion(estado).numero === 0, 'sin plan, lo primero es la evaluación');
  estado = Plan.registrarSesion(estado, 0, 9.6, 1000);
  chequear(cerca(estado.objetivoG, 4.8), 'objetivo: 50 % del PTA de la evaluación (9,6 → 4,8 g)');
  chequear(Plan.proximaSesion(estado).numero === 1, 'después de la evaluación sigue la sesión 1');
  estado = Plan.registrarSesion(estado, 1, 8.0, 2000);
  estado = Plan.registrarSesion(estado, 1, 7.8, 2500); // repetir una sesión no la cuenta dos veces
  estado = Plan.registrarSesion(estado, 2, 7.2, 3000);
  chequear(Plan.completadas(estado).join() === '1,2', 'completadas: 1 y 2 (sin duplicar)');
  chequear(cerca(Plan.reduccionPct(estado), 25), 'reducción respecto de la evaluación: 25 %');
  for (let n = 3; n <= 8; n++) estado = Plan.registrarSesion(estado, n, 6, 4000 + n);
  chequear(Plan.proximaSesion(estado) === null, 'con las 8 hechas, el plan terminó');
  chequear(Plan.formatoReloj(125) === '2:05', 'reloj mm:ss');
}

console.log(`\n${ok} OK, ${fallas} fallas`);
process.exit(fallas ? 1 : 0);
