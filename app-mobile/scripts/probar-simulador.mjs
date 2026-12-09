// Chequeos del simulador de nodos. Correr desde app-mobile/:
//   node scripts/probar-simulador.mjs
// No necesita el emulador de Android ni dependencias extra (Node 20.19+).

import { Buffer } from 'node:buffer';
import { NodoVirtual, ESCENARIOS, FIRMWARE } from '../src/ble/gemeloFirmware.js';
import { BleManagerSimulado, leerConfigSimulacion } from '../src/ble/BleManagerSimulado.js';
import * as Nodos from '../src/ble/nodos.js';
import { crearReconector, abrirCorte, cerrarCorte, resumenCortes, textoCortes } from '../src/ble/reconexion.js';

let ok = 0;
let fallas = 0;
function chequear(condicion, texto) {
  if (condicion) {
    ok++;
    console.log(`  OK    ${texto}`);
  } else {
    fallas++;
    console.log(`  FALLA ${texto}`);
  }
}

const promedio = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const indiceSimetria = (izq, der) => ((der - izq) / ((izq + der) / 2)) * 100;

function correr(lado, escenario, minutos, semilla = 7) {
  const nodo = new NodoVirtual({ lado, escenario, semilla });
  const picos = [];
  const tiempos = [];
  nodo.avanzar(minutos * 60000, (p, t) => {
    picos.push(p);
    tiempos.push(t);
  });
  return { nodo, picos, tiempos };
}

console.log('\n1. Calibración (setup del firmware)');
{
  const { nodo } = correr('IZQ', 'normal', 0);
  chequear(Math.abs(nodo.gravedadBase - 1) < 0.01, `gravedad_base ≈ 1,000 g (dio ${nodo.gravedadBase.toFixed(4)})`);
}

console.log('\n2. Escenario normal, 10 min');
{
  const { picos, tiempos } = correr('IZQ', 'normal', 10);
  const pta = promedio(picos);
  chequear(Math.abs(picos.length - 850) < 45, `≈ 85 zancadas/min por pierna, sin dobles conteos (dio ${picos.length})`);
  chequear(pta >= 4.2 && pta <= 7.5, `PTA promedio dentro de 4,2–7,5 g (dio ${pta.toFixed(2)} g)`);
  const minGap = Math.min(...tiempos.slice(1).map((t, i) => t - tiempos[i]));
  chequear(minGap > FIRMWARE.TIEMPO_COOLDOWN, `nunca dos picos dentro del cooldown de 200 ms (mín. ${minGap} ms)`);
  chequear(picos.every((p) => p > FIRMWARE.UMBRAL_PASO), 'todos los picos superan el umbral de 1,5 g');
}

console.log('\n3. Escenario riesgo, 10 min');
{
  const { picos } = correr('IZQ', 'riesgo', 10);
  const pta = promedio(picos);
  const sobre10 = picos.filter((p) => p > 10).length / picos.length;
  chequear(pta > 8, `PTA promedio en zona de riesgo (> 8 g) (dio ${pta.toFixed(2)} g)`);
  chequear(sobre10 > 0.1, `hay zancadas sobre el umbral de alerta de 10 g (${(sobre10 * 100).toFixed(0)} %)`);
}

console.log('\n4. Escenario asimétrico, 10 min, dos nodos');
{
  const izq = promedio(correr('IZQ', 'asimetrico', 10, 3).picos);
  const der = promedio(correr('DER', 'asimetrico', 10, 4).picos);
  const si = indiceSimetria(izq, der);
  chequear(si > 15 && si < 35, `índice de simetría > 15 % (umbral de la app) (dio ${si.toFixed(1)} %)`);
  const izqN = promedio(correr('IZQ', 'normal', 10, 5).picos);
  const derN = promedio(correr('DER', 'normal', 10, 6).picos);
  const siN = indiceSimetria(izqN, derN);
  chequear(Math.abs(siN) < 5, `en el escenario normal |SI| < 5 % (dio ${siN.toFixed(1)} %)`);
}

console.log('\n5. Escenario fatiga, 10 min');
{
  const { picos, tiempos } = correr('IZQ', 'fatiga', 10);
  const primer = promedio(picos.filter((_, i) => tiempos[i] < 60000));
  const ultimo = promedio(picos.filter((_, i) => tiempos[i] >= 540000));
  chequear(ultimo - primer > 2.5, `el PTA sube con el tiempo (min 1: ${primer.toFixed(2)} g → min 10: ${ultimo.toFixed(2)} g)`);
}

console.log('\n6. Escenario caída (drop test), 1 min');
{
  const { picos } = correr('IZQ', 'caida', 1);
  const max = Math.max(...picos);
  chequear(Math.abs(picos.length - 30) <= 2, `un golpe cada 2 s (dio ${picos.length})`);
  chequear(max > 16, `la magnitud 3D supera el límite de ±16 g por eje (máx. ${max.toFixed(2)} g)`);
}

console.log('\n7. BleManagerSimulado (lo que ve App.js)');
{
  const SERVICE = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
  const CHAR = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

  chequear(leerConfigSimulacion({ nodos: '' }) === null, '.env vacío → BLE real');
  chequear(leerConfigSimulacion({ nodos: '0' }) === null, 'EXPO_PUBLIC_SIMULAR_NODOS=0 → BLE real');
  chequear(leerConfigSimulacion({ nodos: 'der' }).lados.join() === 'DER', 'SIMULAR_NODOS=DER → un nodo derecho');
  chequear(leerConfigSimulacion({ nodos: '2', escenario: 'xyz' }).escenario === 'normal', 'escenario desconocido → normal');

  const config = leerConfigSimulacion({ nodos: '2', escenario: 'normal', velocidad: '10' });
  const mgr = new BleManagerSimulado({
    config,
    prefijoNombre: 'TFG_Impacto_MTSS',
    serviceUUID: SERVICE,
    characteristicUUID: CHAR.toUpperCase(),
  });
  chequear((await mgr.state()) === 'PoweredOn', 'state() → PoweredOn');

  const vistos = [];
  const recibidos = { IZQ: [], DER: [] };
  const suscripciones = [];
  await new Promise((resolve) => {
    mgr.startDeviceScan(null, null, async (err, disp) => {
      vistos.push(disp.name);
      if (!Nodos.esNodoImpactSense(disp.name, 'TFG_Impacto_MTSS')) return;
      const lado = disp.lado; // pierna donde está puesto el nodo virtual (la app no lo sabe)
      const d = await disp.connect();
      await d.discoverAllServicesAndCharacteristics();
      suscripciones.push(
        d.monitorCharacteristicForService(SERVICE, CHAR, (e, c) => {
          if (e) return;
          recibidos[lado].push(parseFloat(Buffer.from(c.value, 'base64').toString('ascii')));
        })
      );
      if (suscripciones.length === 2) resolve();
    });
  });
  await new Promise((r) => setTimeout(r, 3000)); // 3 s reales x10 = 30 s de carrera
  suscripciones.forEach((s) => s.remove());
  mgr.destroy();

  chequear(vistos.includes('JBL Flip 5'), 'el escaneo incluye un dispositivo ajeno (para probar el filtro)');
  chequear(
    vistos.filter((n) => /^ImpactSense-[0-9A-F]{4}$/.test(n)).length === 2,
    `anuncia 2 nodos ImpactSense-XXXX sin lado en el nombre (${vistos.filter((n) => n.startsWith('Impact')).join(', ')})`
  );
  chequear(recibidos.IZQ.length > 30 && recibidos.DER.length > 30, `llegan zancadas por los dos lados (IZQ ${recibidos.IZQ.length}, DER ${recibidos.DER.length})`);
  chequear(recibidos.IZQ.concat(recibidos.DER).every((v) => Number.isFinite(v) && /^\d+\.\d{2}$/.test(v.toFixed(2))), 'cada valor se decodifica como en App.js (base64 → texto → parseFloat)');

  const malo = await new Promise(async (resolve) => {
    const m2 = new BleManagerSimulado({ config, serviceUUID: SERVICE, characteristicUUID: CHAR });
    m2.startDeviceScan(null, null, async (e, disp) => {
      if (!Nodos.esNodoImpactSense(disp.name)) return;
      m2.stopDeviceScan();
      await disp.connect();
      disp.monitorCharacteristicForService('0000-otro', CHAR, (err) => {
        m2.destroy();
        resolve(err);
      });
    });
  });
  chequear(malo instanceof Error, 'UUID distinto al del firmware → error en el listener');
}

console.log('\n8. Nodos intercambiables: asignación de lados (src/ble/nodos.js)');
{
  const A = 'ImpactSense-3F2A';
  const B = 'ImpactSense-91C0';
  chequear(Nodos.esNodoImpactSense(A) && Nodos.esNodoImpactSense('TFG_Impacto_MTSS_DER'), 'acepta el nombre nuevo y el viejo');
  chequear(!Nodos.esNodoImpactSense('JBL Flip 5') && !Nodos.esNodoImpactSense(null), 'descarta otros dispositivos');
  chequear(
    Nodos.nombreDelNodo({ name: 'TFG_Impacto_MTSS_IZQ', localName: A }) === A && Nodos.nombreDelNodo({ name: 'JBL Flip 5' }) === null,
    'usa el nombre anunciado (localName) antes que el que Android tenga guardado'
  );
  chequear(
    Nodos.ladoLegacy('TFG_Impacto_MTSS_DER') === 'DER' && Nodos.ladoLegacy('TFG_Impacto_MTSS') === 'IZQ' && Nodos.ladoLegacy(A) === null,
    'firmware viejo conserva su lado; el nuevo no trae lado'
  );

  let r = Nodos.resolverLados([A, B], {});
  chequear(r.faltaAsignar && r.lados[A] !== r.lados[B], 'sin datos guardados → lados provisorios y pide el golpe');
  r = Nodos.resolverLados([A, B], { [B]: 'IZQ' });
  chequear(!r.faltaAsignar && r.lados[B] === 'IZQ' && r.lados[A] === 'DER', 'con uno guardado, el otro queda en el lado opuesto');
  r = Nodos.resolverLados([B, A], { [A]: 'IZQ', [B]: 'DER' });
  chequear(!r.faltaAsignar && r.lados[A] === 'IZQ' && r.lados[B] === 'DER', 'respeta lo guardado aunque cambie el orden del escaneo');
  r = Nodos.resolverLados([A, B], { [A]: 'IZQ', [B]: 'IZQ' });
  chequear(r.faltaAsignar, 'guardados contradictorios (los dos IZQ) → vuelve a preguntar');
  r = Nodos.resolverLados(['TFG_Impacto_MTSS_DER', A], {});
  chequear(!r.faltaAsignar && r.lados[A] === 'IZQ', 'un nodo viejo DER + uno nuevo → el nuevo queda IZQ');

  const t = Nodos.asignarPorToque([A, B], B);
  chequear(t[B] === 'IZQ' && t[A] === 'DER', 'el nodo golpeado queda IZQ y el otro DER');

  const m1 = Nodos.parsearMensajeNodo('7.42');
  const m2 = Nodos.parsearMensajeNodo('CAL:0.9987');
  const m3 = Nodos.parsearMensajeNodo('hola');
  chequear(
    m1.tipo === 'impacto' && m1.valor === 7.42 && m2.tipo === 'calibracion' && m2.gravedad === 0.9987 && m3.tipo === 'invalido',
    'distingue PTA, respuesta de calibración y basura'
  );
  chequear(Nodos.calibracionOk(1.002) && !Nodos.calibracionOk(0.0) && !Nodos.calibracionOk(1.6), 'rango sano de gravedad 0,8 a 1,2 g');
}

console.log('\n9. Recalibración por BLE (orden CAL)');
{
  const SERVICE = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
  const CHAR = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
  const CMD = 'beb5483e-36e1-4688-b7f5-ea07361b26a9';
  const config = leerConfigSimulacion({ nodos: 'IZQ', velocidad: '1' });
  const mgr = new BleManagerSimulado({ config, serviceUUID: SERVICE, characteristicUUID: CHAR, commandCharacteristicUUID: CMD });
  const disp = await new Promise((resolve) => {
    mgr.startDeviceScan(null, null, (e, d) => {
      if (Nodos.esNodoImpactSense(d.name)) {
        mgr.stopDeviceScan();
        resolve(d);
      }
    });
  });
  await disp.connect();
  const mensajes = [];
  const sub = disp.monitorCharacteristicForService(SERVICE, CHAR, (e, c) => {
    if (!e) mensajes.push(Nodos.parsearMensajeNodo(Buffer.from(c.value, 'base64').toString('ascii')));
  });
  await disp.writeCharacteristicWithResponseForService(SERVICE, CMD, Buffer.from('CAL', 'ascii').toString('base64'));
  await new Promise((r) => setTimeout(r, 2000));
  const cal = mensajes.filter((m) => m.tipo === 'calibracion');
  chequear(cal.length === 1 && Nodos.calibracionOk(cal[0].gravedad), `contesta CAL:<g> con g cerca de 1 (${cal[0] ? cal[0].gravedad : 'nada'})`);

  let error = null;
  try {
    await disp.writeCharacteristicWithResponseForService(SERVICE, '0000-otro', Buffer.from('CAL').toString('base64'));
  } catch (e) {
    error = e;
  }
  chequear(error instanceof Error, 'característica de órdenes inexistente → error (como un nodo con firmware viejo)');
  sub.remove();
  mgr.destroy();

  const viejo = new BleManagerSimulado({ config: leerConfigSimulacion({ nodos: '2' }), serviceUUID: SERVICE, characteristicUUID: CHAR, nombresViejos: true });
  const nombres = await new Promise((resolve) => {
    const vistos = [];
    viejo.startDeviceScan(null, null, (e, d) => {
      if (Nodos.esNodoImpactSense(d.name, 'TFG_Impacto_MTSS')) vistos.push(d.name);
      if (vistos.length === 2) resolve(vistos);
    });
  });
  viejo.destroy();
  chequear(nombres.map((n) => Nodos.ladoLegacy(n)).sort().join() === 'DER,IZQ', 'modo firmware viejo: _IZQ / _DER siguen funcionando');
}

console.log('\n10. Reconexión automática (src/ble/reconexion.js)');
{
  // Falla 3 veces y a la cuarta conecta.
  let intentos = 0;
  const exito = await new Promise((resolve) => {
    crearReconector({
      intentar: async () => {
        intentos++;
        if (intentos < 4) throw new Error('no responde');
        return 'dispositivo';
      },
      onExito: (d, n) => resolve({ d, n }),
      intervaloMs: 10,
      limiteMs: 5000,
    }).iniciar();
  });
  chequear(exito.d === 'dispositivo' && exito.n === 4, `reintenta hasta conectar (conectó en el intento ${exito.n})`);

  // Nunca conecta: se rinde al pasar el límite.
  const agotado = await new Promise((resolve) => {
    crearReconector({
      intentar: async () => {
        throw new Error('apagado');
      },
      onExito: () => resolve('conectó'),
      onAgotado: (n) => resolve(n),
      intervaloMs: 10,
      limiteMs: 60,
    }).iniciar();
  });
  chequear(typeof agotado === 'number' && agotado >= 2, `se rinde al pasar el límite (${agotado} intentos)`);

  // Cancelar: no vuelve a intentar y una conexión tardía se descarta.
  let llamadas = 0;
  let descartado = null;
  const r = crearReconector({
    intentar: async () => {
      llamadas++;
      await new Promise((ok) => setTimeout(ok, 30));
      return 'tarde';
    },
    onExito: () => {
      descartado = 'no debía conectar';
    },
    onDescartado: (d) => {
      descartado = d;
    },
    intervaloMs: 10,
  });
  r.iniciar();
  r.cancelar();
  await new Promise((ok) => setTimeout(ok, 80));
  chequear(llamadas === 1 && descartado === 'tarde', 'cancelar corta el bucle y suelta la conexión que llegó tarde');

  // Cortes del ensayo.
  let cortes = [];
  cortes = abrirCorte(cortes, 'DER', 20000);
  cortes = abrirCorte(cortes, 'DER', 21000); // ya estaba abierto: no duplica
  cortes = cerrarCorte(cortes, 'DER', 45000);
  cortes = abrirCorte(cortes, 'DER', 60000);
  cortes = abrirCorte(cortes, 'IZQ', 90000);
  const res = resumenCortes(cortes, 100000); // DER sigue abierto al final
  chequear(
    res.DER.cantidad === 2 && res.DER.segundos === 65 && res.IZQ.cantidad === 1 && res.IZQ.segundos === 10,
    `resumen de cortes: DER 2 cortes / ${res.DER.segundos} s, IZQ 1 corte / ${res.IZQ.segundos} s`
  );
  const lineas = textoCortes({ DER: { cantidad: 1, segundos: 25 } }, { DER: 'Pierna derecha' });
  chequear(lineas[0] === 'Pierna derecha: 1 corte, 25 s sin datos', 'texto del reporte');
}

console.log('\n11. Apagar y prender un nodo simulado (onDeviceDisconnected + connectToDevice)');
{
  const SERVICE = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
  const CHAR = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
  const config = leerConfigSimulacion({ nodos: '2', velocidad: '5' });
  const mgr = new BleManagerSimulado({ config, serviceUUID: SERVICE, characteristicUUID: CHAR });
  const disps = await new Promise((resolve) => {
    const vistos = [];
    mgr.startDeviceScan(null, null, (e, d) => {
      if (Nodos.esNodoImpactSense(d.name)) vistos.push(d);
      if (vistos.length === 2) {
        mgr.stopDeviceScan();
        resolve(vistos);
      }
    });
  });
  const der = disps.find((d) => d.id === 'SIM-DER');
  await der.connect();
  let cortado = null;
  const sub = mgr.onDeviceDisconnected(der.id, (error) => {
    cortado = error;
  });
  mgr.apagarNodo('DER');
  chequear(cortado instanceof Error, 'apagar el nodo avisa la desconexión con error');

  let fallo = null;
  try {
    await mgr.connectToDevice('SIM-DER', { timeout: 50 });
  } catch (e) {
    fallo = e;
  }
  chequear(fallo instanceof Error, 'mientras está apagado, connectToDevice falla');

  // Con el reconector de la app: se prende a los 150 ms y vuelve.
  setTimeout(() => mgr.encenderNodo('DER'), 150);
  const vuelto = await new Promise((resolve) => {
    crearReconector({
      intentar: () => mgr.connectToDevice('SIM-DER', { timeout: 50 }),
      onExito: (d) => resolve(d),
      onAgotado: () => resolve(null),
      intervaloMs: 20,
      limiteMs: 3000,
    }).iniciar();
  });
  const picos = [];
  const mon = vuelto && vuelto.monitorCharacteristicForService(SERVICE, CHAR, (e, c) => {
    if (!e) picos.push(Nodos.parsearMensajeNodo(Buffer.from(c.value, 'base64').toString('ascii')));
  });
  await new Promise((ok) => setTimeout(ok, 1500));
  chequear(vuelto && picos.some((m) => m.tipo === 'impacto'), `reconecta y vuelven a llegar zancadas (${picos.length})`);

  let manual = 'sin aviso';
  mgr.onDeviceDisconnected('SIM-DER', (error) => {
    manual = error;
  });
  await mgr.cancelDeviceConnection('SIM-DER');
  chequear(manual === null, 'desconectar a mano avisa sin error (la app no reconecta)');
  if (mon) mon.remove();
  sub.remove();
  mgr.destroy();

  const c = leerConfigSimulacion({ nodos: '2', corte: 'der:20:15' });
  const malo = leerConfigSimulacion({ nodos: 'IZQ', corte: 'DER:20:15' });
  chequear(
    c.corte && c.corte.lado === 'DER' && c.corte.despuesS === 20 && c.corte.duracionS === 15 && malo.corte === null,
    'EXPO_PUBLIC_SIM_CORTE se lee bien (y se ignora si ese nodo no existe)'
  );
}

console.log(`\n${ok} OK, ${fallas} fallas`);
process.exit(fallas ? 1 : 0);
