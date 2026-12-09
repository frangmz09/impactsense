// Emula corredores con nodos ImpactSense contra el backend, de punta a punta.
//
// Para cada "historia" crea un atleta, le sube entre dos y cuatro semanas de sesiones
// generadas con el gemelo del firmware (app-mobile/src/ble/gemeloFirmware.js,
// el mismo que usa la app en modo simulación), lo vincula con un profesional y
// después verifica:
//   - que el panel semanal del backend dé los mismos números que un cálculo
//     independiente hecho acá (misma fórmula que la app y que el paper),
//   - que aparezcan los consejos que esa historia tiene que disparar,
//   - que el profesional vea lo mismo que el atleta, y las reglas de acceso
//     (401 sin token, 403 atleta en rutas de profesional, 404 sin vínculo, 400
//     con datos inválidos).
//
// Uso (con el backend corriendo, `mvn spring-boot:run` en backend-api/):
//   node scripts/emular-corredor.mjs
//   node scripts/emular-corredor.mjs --url http://localhost:8080 --historia empeora --minutos 10
//
// Sin dependencias: Node 20.19 o superior.
// Los datos son SIMULADOS: sirven para probar el software, no para el paper.
// Todas las sesiones quedan con la etiqueta "[SIMULADO] ...".

import { NodoVirtual } from '../../app-mobile/src/ble/gemeloFirmware.js';
import { contactosPorMinuto, cadenciaPpm } from '../../app-mobile/src/analisis/cadencia.js';

// ---------- parámetros ----------
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true']);
    return acc;
  }, [])
);
const URL_API = (args.url || 'http://localhost:8080').replace(/\/+$/, '');
const MINUTOS = Number(args.minutos || 10);
const SEMILLA = Number(args.semilla || 42);
const ZONA = 'America/Argentina/Buenos_Aires'; // impactsense.zona-horaria en application.yml
const UMBRAL_G = 10; // valor por defecto del slider de la app
const CLAVE = 'simulacion-1234';

// Mismos umbrales que UmbralesBiomecanicos.java / App.js
const PTA_NORMAL_MAX_G = 7.5;
const PTA_RIESGO_G = 8.0;
const SUBIDA_ABRUPTA_G = 0.5;
const INTERVALO_MUESTREO_MS = 500;

// Días hacia atrás de cada sesión: 3 en la semana anterior y 3 en la actual.
const DIAS_ANTERIOR = [12, 10, 8];
const DIAS_ACTUAL = [5, 3, 1];

const HISTORIAS = {
  estable: {
    descripcion: 'Dos semanas de carrera normal con dos nodos',
    modo: 'BILATERAL',
    anterior: 'normal',
    actual: 'normal',
    esperados: ['TODO_EN_RANGO'],
  },
  empeora: {
    descripcion: 'Semana anterior normal; esta semana PTA en zona de riesgo',
    modo: 'BILATERAL',
    anterior: 'normal',
    actual: 'riesgo',
    esperados: ['PTA_EN_ZONA_DE_RIESGO', 'ZONA_DE_RIESGO_SOSTENIDA'],
  },
  asimetria: {
    descripcion: 'Dos nodos; la pierna derecha impacta ~25 % más',
    modo: 'BILATERAL',
    anterior: 'asimetrico',
    actual: 'asimetrico',
    esperados: ['ASIMETRIA_ENTRE_PIERNAS'],
  },
  'un-sensor': {
    descripcion: 'Un solo nodo alternando de pierna (Opción B); la derecha impacta más',
    modo: 'SINGLE',
    anterior: 'asimetrico',
    actual: 'asimetrico',
    esperados: ['ASIMETRIA_ENTRE_SESIONES'],
  },
  sobrecarga: {
    descripcion: 'Una salida por semana durante 3 semanas y 3 esta semana (relación aguda:crónica ≈ 2)',
    modo: 'BILATERAL',
    plan: [
      { dias: 23, escenario: 'normal' },
      { dias: 16, escenario: 'normal' },
      { dias: 9, escenario: 'normal' },
      { dias: 5, escenario: 'normal' },
      { dias: 3, escenario: 'normal' },
      { dias: 1, escenario: 'normal' },
    ],
    esperados: ['CARGA_EN_SUBIDA'],
  },
  reentrenamiento: {
    descripcion: 'Plan de reentrenamiento: evaluación a ≈ 8,7 g y 6 sesiones en las que el PTA va bajando',
    modo: 'BILATERAL',
    // factor: el PTA de cada zancada se multiplica por este valor (simula que la técnica mejora).
    plan: [
      { dias: 13, escenario: 'riesgo', planSesion: 0 },
      { dias: 12, escenario: 'riesgo', planSesion: 1, factor: 0.92 },
      { dias: 10, escenario: 'riesgo', planSesion: 2, factor: 0.85 },
      { dias: 8, escenario: 'riesgo', planSesion: 3, factor: 0.78 },
      { dias: 6, escenario: 'riesgo', planSesion: 4, factor: 0.72 },
      { dias: 4, escenario: 'riesgo', planSesion: 5, factor: 0.68 },
      { dias: 2, escenario: 'riesgo', planSesion: 6, factor: 0.65 },
    ],
    esperados: [],
    sesionesDelPlan: 6,
  },
};

// ---------- utilidades ----------
let ok = 0;
let fallas = 0;
function chequear(condicion, texto) {
  if (condicion) ok++;
  else fallas++;
  console.log(`  ${condicion ? 'OK   ' : 'FALLA'} ${texto}`);
  return condicion;
}

async function api(metodo, ruta, { token, body } = {}) {
  const res = await fetch(URL_API + ruta, {
    method: metodo,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const texto = await res.text();
  let datos = texto;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    /* CSV u otro texto */
  }
  return { status: res.status, datos };
}

async function cuenta(email, nombre, rol) {
  let r = await api('POST', '/api/auth/registro', { body: { email, password: CLAVE, nombre, rol } });
  if (r.status === 409 || r.status === 400) {
    // Ya existía (el backend no se reinició desde la última corrida): entrar.
    r = await api('POST', '/api/auth/login', { body: { email, password: CLAVE } });
  }
  if (r.status !== 200 && r.status !== 201) {
    throw new Error(`No se pudo crear/entrar con ${email}: HTTP ${r.status} ${JSON.stringify(r.datos)}`);
  }
  return r.datos; // { token, usuario }
}

// Fecha local (zona del backend) de hace N días, a las 19:30 hora argentina (UTC-3).
function inicioHaceDias(dias) {
  const hoyLocal = new Date().toLocaleDateString('en-CA', { timeZone: ZONA }); // AAAA-MM-DD
  const d = new Date(`${hoyLocal}T22:30:00Z`); // 19:30 en Argentina
  d.setUTCDate(d.getUTCDate() - dias);
  return d;
}

// PTA de cada zancada y el momento en que llegó (ms desde el inicio), como los manda la app.
function zancadas(lado, escenario, semilla, factor = 1) {
  const nodo = new NodoVirtual({ lado, escenario, semilla });
  const muestras = [];
  const tiemposMs = [];
  // El firmware manda 2 decimales y la app hace parseFloat: se replica.
  nodo.avanzar(MINUTOS * 60000, (pico, millis) => {
    muestras.push(parseFloat((pico * factor).toFixed(2)));
    tiemposMs.push(millis);
  });
  return { muestras, tiemposMs };
}

// Misma lógica que CalculadoraMetricas.java y finalizeTrial() de la app.
function metricas(muestras, tiemposMs) {
  let suma = 0;
  let riesgo = 0;
  let sumaSubidas = 0;
  let subidas = 0;
  muestras.forEach((m, i) => {
    suma += m;
    if (m >= PTA_RIESGO_G) riesgo++;
    if (i > 0 && m - muestras[i - 1] > SUBIDA_ABRUPTA_G) {
      sumaSubidas += m - muestras[i - 1];
      subidas++;
    }
  });
  return {
    zancadas: muestras.length,
    pta: suma / muestras.length,
    vilr: subidas ? sumaSubidas / subidas / INTERVALO_MUESTREO_MS : 0,
    riesgoPct: (riesgo * 100) / muestras.length,
    carga: suma,
    contactos: contactosPorMinuto(tiemposMs),
  };
}

// Misma lógica que AnalizadorSemanal.ventana().
function ventana(sesiones) {
  const ms = sesiones.flatMap((s) => s.metricasLocales);
  if (!ms.length) return null;
  const n = ms.reduce((a, m) => a + m.zancadas, 0);
  const pta = ms.reduce((a, m) => a + m.pta * m.zancadas, 0) / n;
  let sumaCad = 0;
  let zCad = 0;
  for (const s of sesiones) {
    if (s.cadencia != null) {
      const z = s.metricasLocales.reduce((a, m) => a + m.zancadas, 0);
      sumaCad += s.cadencia * z;
      zCad += z;
    }
  }
  return {
    sesiones: sesiones.length,
    cadencia: zCad ? sumaCad / zCad : null,
    carga: ms.reduce((a, m) => a + m.carga, 0),
    pta,
    vilr: ms.reduce((a, m) => a + m.vilr, 0) / ms.length,
    riesgoPct: ms.reduce((a, m) => a + m.riesgoPct * m.zancadas, 0) / n,
    semaforo: pta >= PTA_RIESGO_G ? 'ROJO' : pta > PTA_NORMAL_MAX_G ? 'AMARILLO' : 'VERDE',
  };
}

const casi = (a, b, tol = 1e-5) => a != null && b != null && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const f = (x, d = 2) => (x == null ? '—' : Number(x).toFixed(d));

// ---------- una historia completa ----------
async function correrHistoria(nombre, h, profesional, indice) {
  console.log(`\n=== Historia "${nombre}": ${h.descripcion}`);
  const email = `corredor.${nombre}@sim.impactsense.test`;
  const atleta = await cuenta(email, `Corredor ${nombre} (simulado)`, 'ATLETA');

  // Si el backend no se reinició, el atleta ya puede tener sesiones de otra corrida.
  const previas = await api('GET', '/api/sesiones?pagina=0&tamanio=1', { token: atleta.token });
  if (previas.datos?.totalElementos > 0) {
    console.log('  (este atleta ya tenía sesiones de una corrida anterior: reiniciá el backend para empezar de cero)');
  }

  const subidas = [];
  const plan = h.plan || [
    ...DIAS_ANTERIOR.map((d) => ({ dias: d, escenario: h.anterior })),
    ...DIAS_ACTUAL.map((d) => ({ dias: d, escenario: h.actual })),
  ];
  for (const [i, p] of plan.entries()) {
    const semilla = SEMILLA + indice * 100 + i * 2;
    const lados =
      h.modo === 'BILATERAL'
        ? ['IZQ', 'DER']
        : [i % 2 === 0 ? 'IZQ' : 'DER']; // Opción B: se alterna la pierna en cada salida
    const porLado = lados.map((lado, j) => ({ lado, ...zancadas(lado, p.escenario, semilla + j, p.factor) }));
    const inicio = inicioHaceDias(p.dias);
    const body = {
      inicio: inicio.toISOString(),
      duracionSegundos: MINUTOS * 60,
      modo: h.modo,
      umbralG: UMBRAL_G,
      etiqueta: `[SIMULADO] ${p.planSesion != null ? `plan ${p.planSesion}` : p.escenario} (hace ${p.dias} días)`,
      lados: porLado,
      ...(p.planSesion != null ? { planSesion: p.planSesion } : {}),
    };
    const r = await api('POST', '/api/sesiones', { token: atleta.token, body });
    if (!chequear(r.status === 201 || r.status === 200, `sesión hace ${p.dias} días (${p.escenario}, ${lados.join('+')}) → HTTP ${r.status}`)) {
      console.log('       ', JSON.stringify(r.datos).slice(0, 300));
      continue;
    }
    const locales = porLado.map((l) => metricas(l.muestras, l.tiemposMs));
    const cadenciaLocal = cadenciaPpm(
      locales[lados.indexOf('IZQ')]?.contactos ?? null,
      locales[lados.indexOf('DER')]?.contactos ?? null
    );
    // El servidor recalcula las métricas: tienen que coincidir con las de acá.
    const remotos = Object.fromEntries((r.datos.lados || []).map((l) => [l.lado, l]));
    porLado.forEach((l, j) => {
      const rem = remotos[l.lado] || {};
      const iguales =
        casi(rem.ptaPromedioG ?? rem.ptaPromedio, locales[j].pta) &&
        casi(rem.vilrGms ?? rem.vilr, locales[j].vilr);
      if (!iguales) {
        console.log(`        detalle ${l.lado}: servidor ${JSON.stringify(rem)} / local pta=${locales[j].pta} vilr=${locales[j].vilr}`);
      }
      chequear(iguales, `  ${l.lado}: ${locales[j].zancadas} zancadas, PTA ${f(locales[j].pta)} g, VILR ${f(locales[j].vilr, 4)} g/ms (servidor = local)`);
    });
    if (h.modo === 'BILATERAL') {
      const si = ((locales[1].pta - locales[0].pta) / ((locales[0].pta + locales[1].pta) / 2)) * 100;
      chequear(casi(r.datos.indiceSimetriaPct, si), `  índice de simetría ${f(si, 1)} % (servidor = local)`);
    }
    chequear(
      casi(r.datos.cadenciaPpm, cadenciaLocal) && casi(r.datos.cargaImpacto, locales.reduce((a, m) => a + m.carga, 0)),
      `  cadencia ${f(cadenciaLocal, 0)} pasos/min y carga ${f(r.datos.cargaImpacto, 0)} (servidor = local)`
    );
    if (p.planSesion != null) chequear(r.datos.planSesion === p.planSesion, `  sesión ${p.planSesion} del plan registrada`);
    subidas.push({ ...p, id: r.datos.id, metricasLocales: locales, cadencia: cadenciaLocal });
  }

  // --- Panel semanal: backend vs. cálculo independiente ---
  const panel = await api('GET', '/api/analisis/panel', { token: atleta.token });
  chequear(panel.status === 200, `panel del atleta → HTTP ${panel.status}`);
  const { comparacion, consejos = [] } = panel.datos || {};
  // Mismas ventanas que AnalizadorSemanal: días 0-6 y 7-13 hacia atrás.
  const actualLocal = ventana(subidas.filter((s) => s.dias <= 6));
  const anteriorLocal = ventana(subidas.filter((s) => s.dias >= 7 && s.dias <= 13));
  if (comparacion && actualLocal && anteriorLocal && !previas.datos?.totalElementos) {
    const a = comparacion.actual;
    const b = comparacion.anterior;
    chequear(
      a.sesiones === actualLocal.sesiones && casi(a.ptaPromedio, actualLocal.pta) && casi(a.vilrPromedio, actualLocal.vilr) && casi(a.pctZancadasRiesgo, actualLocal.riesgoPct),
      `últimos 7 días: ${a.sesiones} sesiones, PTA ${f(a.ptaPromedio)} g, ${f(a.pctZancadasRiesgo, 0)} % en riesgo, semáforo ${a.semaforo} (servidor = local)`
    );
    chequear(
      b.sesiones === anteriorLocal.sesiones && casi(b.ptaPromedio, anteriorLocal.pta) && casi(b.vilrPromedio, anteriorLocal.vilr),
      `7 días anteriores: ${b.sesiones} sesiones, PTA ${f(b.ptaPromedio)} g, semáforo ${b.semaforo} (servidor = local)`
    );
    chequear(a.semaforo === actualLocal.semaforo, `semáforo actual ${a.semaforo} (esperado ${actualLocal.semaforo})`);
    chequear(
      casi(a.cadenciaPpm, actualLocal.cadencia) && casi(a.cargaImpacto, actualLocal.carga),
      `cadencia semanal ${f(a.cadenciaPpm, 0)} pasos/min y carga ${f(a.cargaImpacto, 0)} (servidor = local)`
    );
    const varVilr = ((actualLocal.vilr - anteriorLocal.vilr) / anteriorLocal.vilr) * 100;
    console.log(`  variación PTA ${f(comparacion.variacionPtaPct, 1)} % · VILR ${f(comparacion.variacionVilrPct, 1)} %`);
    if (varVilr >= 20) h.esperados = [...new Set([...h.esperados, 'VILR_EN_SUBIDA'])];
  }

  // Carga de las últimas 4 semanas (misma lógica que AnalizadorCarga).
  if (panel.datos?.carga && !previas.datos?.totalElementos) {
    const porSemana = [0, 0, 0, 0];
    const conDatos = [false, false, false, false];
    for (const s of subidas) {
      const semana = Math.floor(s.dias / 7);
      if (semana > 3) continue;
      porSemana[semana] += s.metricasLocales.reduce((x, m) => x + m.carga, 0);
      conDatos[semana] = true;
    }
    const semanas = conDatos.filter(Boolean).length;
    const ratio = semanas >= 3 ? porSemana[0] / (porSemana.reduce((x, y) => x + y, 0) / 4) : null;
    const c = panel.datos.carga;
    chequear(
      casi(c.ultimos7Dias, porSemana[0]) && c.semanasConDatos === semanas && (ratio == null ? c.ratioAgudaCronica == null : casi(c.ratioAgudaCronica, ratio)),
      `carga: ${f(c.ultimos7Dias, 0)} en 7 días, ${semanas} semanas con datos, relación aguda:crónica ${f(c.ratioAgudaCronica, 2)} (servidor = local)`
    );
  }
  if (h.sesionesDelPlan) {
    const plan = panel.datos?.plan;
    const evaluacion = subidas.find((s) => s.planSesion === 0);
    const ultima = subidas.filter((s) => s.planSesion > 0).at(-1);
    const ptaDe = (s) => s.metricasLocales.reduce((a, m) => a + m.carga, 0) / s.metricasLocales.reduce((a, m) => a + m.zancadas, 0);
    const reduccion = ((ptaDe(evaluacion) - ptaDe(ultima)) / ptaDe(evaluacion)) * 100;
    chequear(
      plan && plan.sesionesCompletadas === h.sesionesDelPlan && casi(plan.ptaInicial, ptaDe(evaluacion)) && casi(plan.reduccionPct, reduccion),
      `plan: ${plan?.sesionesCompletadas} de 8 sesiones, PTA inicial ${f(plan?.ptaInicial)} g, objetivo ${f(plan?.objetivoG)} g, reducción ${f(plan?.reduccionPct, 0)} % (servidor = local)`
    );
  }

  const codigos = consejos.map((c) => c.codigo);
  console.log('  consejos:');
  consejos.forEach((c) => console.log(`    [${c.nivel}] ${c.codigo}: ${c.mensaje}`));
  h.esperados.forEach((cod) => chequear(codigos.includes(cod), `dispara el consejo ${cod}`));

  // --- Compartir con el profesional ---
  const v = await api('POST', '/api/vinculos', { token: atleta.token, body: { emailProfesional: profesional.usuario.email } });
  chequear([200, 201, 409].includes(v.status), `vínculo con el profesional → HTTP ${v.status}`);

  const panelPro = await api('GET', `/api/profesional/atletas/${atleta.usuario.id}/panel`, { token: profesional.token });
  chequear(
    panelPro.status === 200 && JSON.stringify(panelPro.datos.comparacion) === JSON.stringify(comparacion),
    'el profesional ve el mismo panel que el atleta'
  );
  const lista = await api('GET', `/api/profesional/atletas/${atleta.usuario.id}/sesiones?pagina=0&tamanio=50`, { token: profesional.token });
  chequear(lista.status === 200 && lista.datos.totalElementos >= subidas.length, `el profesional ve el historial (${lista.datos?.totalElementos} sesiones)`);
  if (subidas[0]) {
    const csv = await api('GET', `/api/profesional/atletas/${atleta.usuario.id}/sesiones/${subidas.at(-1).id}/csv`, { token: profesional.token });
    const lineas = typeof csv.datos === 'string' ? csv.datos.trim().split('\n') : [];
    const filas = lineas.filter((l) => /^(IZQ|DER),/.test(l)).length;
    const esperadas = subidas.at(-1).metricasLocales.reduce((a, m) => a + m.zancadas, 0);
    chequear(
      csv.status === 200 && filas === esperadas && lineas.includes('Lado,Muestra,PTA_Aceleracion_g,VILR_Instantaneo_g_ms'),
      `CSV de la última sesión: ${filas} filas de zancadas, mismo formato que la app`
    );
  }
  return atleta;
}

// ---------- reglas de acceso ----------
async function pruebasDeAcceso(atleta, profesional) {
  console.log('\n=== Reglas de acceso y validación');
  let r = await api('GET', '/api/analisis/panel');
  chequear(r.status === 401, `sin token → 401 (dio ${r.status})`);
  r = await api('GET', '/api/profesional/atletas', { token: atleta.token });
  chequear(r.status === 403, `atleta en /api/profesional → 403 (dio ${r.status})`);
  r = await api('GET', '/api/profesional/atletas/999999/panel', { token: profesional.token });
  chequear(r.status === 404, `profesional y atleta sin vínculo → 404 (dio ${r.status})`);
  r = await api('POST', '/api/sesiones', {
    token: atleta.token,
    body: { inicio: new Date().toISOString(), modo: 'SINGLE', umbralG: 10, lados: [{ lado: 'IZQ', muestras: [5.1, 45] }] },
  });
  chequear(r.status === 400, `muestra de 45 g (fuera de 0–40) → 400 (dio ${r.status})`);
  r = await api('POST', '/api/sesiones', {
    token: atleta.token,
    body: { inicio: new Date().toISOString(), modo: 'SINGLE', umbralG: 10, planSesion: 9, lados: [{ lado: 'IZQ', muestras: [5.1, 5.2] }] },
  });
  chequear(r.status === 400, `sesión 9 de un plan de 8 → 400 (dio ${r.status})`);
  r = await api('POST', '/api/auth/registro', { body: { email: 'x@sim.impactsense.test', password: 'corta', nombre: 'X' } });
  chequear(r.status === 400, `contraseña de menos de 8 caracteres → 400 (dio ${r.status})`);
  r = await api('GET', '/api/profesional/atletas', { token: profesional.token });
  chequear(r.status === 200, `el profesional lista sus atletas (${Array.isArray(r.datos) ? r.datos.length : '?'})`);
}

// ---------- circuito con el profesional: código, indicación, sesiones revisadas ----------
async function pruebasCircuitoProfesional(atleta, profesional) {
  console.log('\n=== Código de invitación, indicación y sesiones revisadas');
  let r = await api('GET', '/api/profesional/codigo', { token: profesional.token });
  const codigo = r.datos && r.datos.codigo;
  chequear(r.status === 200 && /^[A-Z2-9]{3}-[A-Z2-9]{3}$/.test(codigo || ''), `el profesional tiene código de invitación (${codigo})`);
  r = await api('GET', '/api/profesional/codigo', { token: atleta.token });
  chequear(r.status === 403, `un atleta no tiene código → 403 (dio ${r.status})`);

  // Un corredor nuevo se vincula con el código escrito como le salga.
  const nuevo = await cuenta(`corredor.codigo.${Date.now()}@sim.impactsense.test`, 'Corredor por código (simulado)', 'ATLETA');
  r = await api('POST', '/api/vinculos', { token: nuevo.token, body: { codigo: 'ZZZ-999' } });
  chequear(r.status === 404, `código inexistente → 404 (dio ${r.status})`);
  r = await api('POST', '/api/vinculos', { token: nuevo.token, body: { codigo: codigo.replace('-', ' ').toLowerCase() } });
  chequear(r.status === 201, `se vincula con el código en minúsculas y sin guion → HTTP ${r.status}`);

  // Indicación: la deja el profesional y la ve el atleta.
  r = await api('PUT', `/api/profesional/atletas/${nuevo.usuario.id}/indicacion`, {
    token: profesional.token,
    body: { nota: 'Semana suave: bajá el ritmo y subí la cadencia un 5 %.', limitePtaG: 7.5 },
  });
  chequear(r.status === 200 && r.datos.limitePtaG === 7.5, `el profesional deja una indicación → HTTP ${r.status}`);
  r = await api('PUT', `/api/profesional/atletas/${nuevo.usuario.id}/indicacion`, { token: profesional.token, body: { limitePtaG: 50 } });
  chequear(r.status === 400, `límite de 50 g (fuera de 2–20) → 400 (dio ${r.status})`);
  r = await api('GET', '/api/vinculos', { token: nuevo.token });
  chequear(r.status === 200 && r.datos[0]?.indicacion?.limitePtaG === 7.5, 'el atleta ve la indicación en sus vínculos');

  // Sesiones revisadas, con las del último corredor de las historias.
  const lista = async () => (await api('GET', '/api/profesional/atletas', { token: profesional.token })).datos;
  const pendientesAntes = (await lista()).find((a) => a.id === atleta.usuario.id)?.sesionesSinRevisar;
  chequear(pendientesAntes > 0, `el corredor tiene sesiones sin revisar (${pendientesAntes})`);
  r = await api('POST', `/api/profesional/atletas/${atleta.usuario.id}/sesiones/revision`, { token: profesional.token });
  chequear(r.status === 200 && r.datos.marcadas === pendientesAntes, `marcar todas → ${r.datos?.marcadas} marcadas`);
  chequear((await lista()).find((a) => a.id === atleta.usuario.id)?.sesionesSinRevisar === 0, 'después quedan 0 sin revisar');
  const sesiones = await api('GET', `/api/profesional/atletas/${atleta.usuario.id}/sesiones?pagina=0&tamanio=5`, { token: profesional.token });
  const primera = sesiones.datos.contenido[0];
  chequear(primera.revisada === true, 'cada sesión dice si está revisada');
  r = await api('DELETE', `/api/profesional/atletas/${atleta.usuario.id}/sesiones/${primera.id}/revision`, { token: profesional.token });
  chequear(r.status === 204 && (await lista()).find((a) => a.id === atleta.usuario.id)?.sesionesSinRevisar === 1, 'desmarcar una → 1 sin revisar');
}

// ---------- main ----------
const elegidas = args.historia && args.historia !== 'todas' ? [args.historia] : Object.keys(HISTORIAS);
for (const h of elegidas) {
  if (!HISTORIAS[h]) {
    console.error(`Historia desconocida: ${h}. Opciones: ${Object.keys(HISTORIAS).join(', ')}, todas`);
    process.exit(2);
  }
}

console.log(`Backend: ${URL_API} · sesiones de ${MINUTOS} min · semilla ${SEMILLA}`);
const salud = await api('GET', '/actuator/health').catch((e) => ({ status: 0, datos: e.message }));
if (salud.status !== 200) {
  console.error(`\nNo responde ${URL_API}/actuator/health (${salud.status || salud.datos}).`);
  console.error('Levantá el backend primero: cd backend-api && mvn spring-boot:run');
  process.exit(2);
}

const profesional = await cuenta('kinesiologa@sim.impactsense.test', 'Kinesióloga (simulada)', 'PROFESIONAL');
let ultimoAtleta;
for (const [i, nombre] of elegidas.entries()) {
  ultimoAtleta = await correrHistoria(nombre, { ...HISTORIAS[nombre] }, profesional, i);
}
await pruebasDeAcceso(ultimoAtleta, profesional);
await pruebasCircuitoProfesional(ultimoAtleta, profesional);

console.log(`\n${ok} OK, ${fallas} fallas`);
console.log(`Para ver los datos desde la app: iniciá sesión con corredor.<historia>@sim.impactsense.test / ${CLAVE}`);
process.exit(fallas ? 1 : 0);
