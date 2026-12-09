import { useEffect, useState } from 'react';
import * as Api from '../api.js';
import { NIVEL_CONSEJO, SEMAFORO, duracion, esSimulada, fechaCorta, fechaHora, miles, numero, variacion } from '../formato.js';
import { GraficoPta } from './GraficoPta.jsx';

export function DetalleAtleta({ token, atleta, panel, onError, onSinRevisar }) {
  const [sesiones, setSesiones] = useState(null);
  const [descargando, setDescargando] = useState(null);
  const [marcando, setMarcando] = useState(false);

  useEffect(() => {
    let vigente = true;
    Api.sesionesDeAtleta(token, atleta.id)
      .then((pagina) => vigente && setSesiones(pagina.contenido))
      .catch((e) => vigente && onError(e));
    return () => {
      vigente = false;
    };
  }, [token, atleta.id, onError]);

  const descargarCsv = async (sesion) => {
    setDescargando(sesion.id);
    try {
      const texto = await Api.csvDeSesion(token, atleta.id, sesion.id);
      const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
      const enlace = document.createElement('a');
      const nombre = atleta.nombre.replace(/[^\p{L}\p{N}]+/gu, '_');
      enlace.href = url;
      enlace.download = `${nombre}_sesion_${sesion.id}.csv`;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      onError(e);
    } finally {
      setDescargando(null);
    }
  };

  // Marca o desmarca una sesión como revisada (se ve enseguida; si el servidor falla, se vuelve atrás).
  const cambiarRevisada = async (sesion, revisada) => {
    const aplicar = (valor) =>
      setSesiones((lista) => lista.map((s) => (s.id === sesion.id ? { ...s, revisada: valor } : s)));
    aplicar(revisada);
    onSinRevisar(atleta.id, (n) => n + (revisada ? -1 : 1));
    try {
      await Api.marcarRevisada(token, atleta.id, sesion.id, revisada);
    } catch (e) {
      aplicar(!revisada);
      onSinRevisar(atleta.id, (n) => n + (revisada ? 1 : -1));
      onError(e);
    }
  };

  const marcarTodas = async () => {
    setMarcando(true);
    try {
      await Api.marcarTodasRevisadas(token, atleta.id);
      setSesiones((lista) => lista.map((s) => ({ ...s, revisada: true })));
      onSinRevisar(atleta.id, () => 0);
    } catch (e) {
      onError(e);
    } finally {
      setMarcando(false);
    }
  };

  const sinRevisar = sesiones ? sesiones.filter((s) => s.revisada === false).length : 0;

  const comparacion = panel?.comparacion;
  const consejos = [...(panel?.consejos || [])].sort(
    (a, b) => NIVEL_CONSEJO[a.nivel].orden - NIVEL_CONSEJO[b.nivel].orden
  );

  return (
    <div className="detalle">
      <div className="detalle-cabecera">
        <div>
          <h1>{atleta.nombre}</h1>
          <p className="detalle-email">{atleta.email}</p>
        </div>
      </div>

      {!panel ? (
        <p className="nota">No se pudo cargar el panel de este atleta.</p>
      ) : (
        <>
          <section className="tarjetas">
            <Ventana titulo="Últimos 7 días" datos={comparacion.actual} destacada />
            <Ventana titulo="7 días anteriores" datos={comparacion.anterior} />
            <div className="tarjeta">
              <h3>Variación semanal</h3>
              <p className="dato">
                <span className="dato-etiqueta">PTA promedio</span>
                <span className={`dato-valor ${claseVariacion(comparacion.variacionPtaPct)}`}>
                  {variacion(comparacion.variacionPtaPct)}
                </span>
              </p>
              <p className="dato">
                <span className="dato-etiqueta">VILR (tasa de carga)</span>
                <span className={`dato-valor ${claseVariacion(comparacion.variacionVilrPct)}`}>
                  {variacion(comparacion.variacionVilrPct)}
                </span>
              </p>
              <p className="nota-chica">Una suba de 20 % o más en el VILR dispara una alerta.</p>
            </div>
          </section>

          <section className={`tarjetas ${panel.plan ? '' : 'tarjetas-dos'}`}>
            <Carga carga={panel.carga} />
            {panel.plan && <PlanReentrenamiento plan={panel.plan} />}
          </section>

          <section>
            <h2>Consejos y alertas</h2>
            <ul className="consejos">
              {consejos.map((c) => (
                <li key={c.codigo} className={`consejo ${NIVEL_CONSEJO[c.nivel].clase}`}>
                  <span className={`chip ${NIVEL_CONSEJO[c.nivel].clase}`}>{NIVEL_CONSEJO[c.nivel].etiqueta}</span>
                  <span>{c.mensaje}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <Indicacion token={token} atleta={atleta} onError={onError} />

      <section>
        <h2>Evolución del PTA</h2>
        {sesiones ? <GraficoPta sesiones={sesiones.slice(0, 30)} /> : <p className="nota">Cargando sesiones…</p>}
      </section>

      <section>
        <div className="titulo-con-accion">
          <h2>Historial de sesiones</h2>
          {sinRevisar > 0 && (
            <button className="boton-chico" onClick={marcarTodas} disabled={marcando}>
              {marcando ? 'Marcando…' : `Marcar todas como revisadas (${sinRevisar})`}
            </button>
          )}
        </div>
        {sesiones && sesiones.length === 0 && <p className="nota">Todavía no registró sesiones.</p>}
        {sesiones && sesiones.length > 0 && (
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th title="Revisada">✓</th>
                  <th>Fecha</th>
                  <th>Sensores</th>
                  <th>Duración</th>
                  <th className="num">Zancadas</th>
                  <th className="num">PTA IZQ</th>
                  <th className="num">PTA DER</th>
                  <th className="num">PTA máx.</th>
                  <th className="num">En riesgo</th>
                  <th className="num">Simetría</th>
                  <th className="num">Cadencia</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sesiones.map((s) => {
                  const izq = s.lados.find((l) => l.lado === 'IZQ');
                  const der = s.lados.find((l) => l.lado === 'DER');
                  const zancadas = s.lados.reduce((a, l) => a + l.zancadas, 0);
                  const max = Math.max(...s.lados.map((l) => l.ptaMax));
                  const riesgo = s.lados.reduce((a, l) => a + l.pctZancadasRiesgo * l.zancadas, 0) / zancadas;
                  return (
                    <tr key={s.id} className={s.revisada === false ? 'fila-nueva' : ''}>
                      <td>
                        <input
                          type="checkbox"
                          checked={s.revisada === true}
                          onChange={(e) => cambiarRevisada(s, e.target.checked)}
                          aria-label={`Sesión del ${fechaHora(s.inicio)} revisada`}
                        />
                      </td>
                      <td>
                        {fechaHora(s.inicio)}
                        {s.revisada === false && <span className="chip nuevas chip-chica">nueva</span>}
                        {s.planSesion != null && (
                          <span className="chip plan chip-chica">
                            {s.planSesion === 0 ? 'evaluación' : `plan ${s.planSesion}/8`}
                          </span>
                        )}
                        {esSimulada(s) && <span className="chip info chip-chica">simulada</span>}
                      </td>
                      <td>{s.modo === 'BILATERAL' ? 'Dos' : `Uno (${s.lados[0].lado})`}</td>
                      <td>{duracion(s.duracionSegundos)}</td>
                      <td className="num">{zancadas}</td>
                      <td className="num">{izq ? <Celda metrica={izq} /> : '—'}</td>
                      <td className="num">{der ? <Celda metrica={der} /> : '—'}</td>
                      <td className="num">{numero(max, 1)} g</td>
                      <td className="num">{numero(riesgo, 0)} %</td>
                      <td className={`num ${s.indiceSimetriaPct != null && Math.abs(s.indiceSimetriaPct) > 15 ? 'texto-amarillo' : ''}`}>
                        {s.indiceSimetriaPct == null ? '—' : `${s.indiceSimetriaPct > 0 ? '+' : ''}${numero(s.indiceSimetriaPct, 1)} %`}
                      </td>
                      <td className="num">{s.cadenciaPpm == null ? '—' : `${numero(s.cadenciaPpm, 0)} p/min`}</td>
                      <td>
                        <button className="boton-chico" onClick={() => descargarCsv(s)} disabled={descargando === s.id}>
                          {descargando === s.id ? '…' : 'CSV'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="nota-chica">
          ✓: sesiones que ya revisaste (las nuevas se resaltan y se cuentan en la lista de atletas). PTA IZQ / DER: promedio de cada pierna en la sesión. Simetría = (DER − IZQ) / promedio, sobre el PTA promedio de cada pierna. Positivo: la derecha absorbe más
          impacto. Se marca en amarillo por encima de ±15 % (umbral orientativo). Cadencia en pasos por minuto,
          estimada con el tiempo entre zancadas.
        </p>
      </section>

      {panel?.aviso && <p className="aviso-legal">{panel.aviso}</p>}
    </div>
  );
}

// Indicación para el atleta: una nota y, si hace falta, su propio límite de PTA. La app la muestra y usa ese
// límite para las alertas de la próxima medición.
function Indicacion({ token, atleta, onError }) {
  const [nota, setNota] = useState('');
  const [limite, setLimite] = useState('');
  const [actualizada, setActualizada] = useState(null);
  const [estado, setEstado] = useState('cargando'); // cargando | listo | guardando | guardado

  useEffect(() => {
    let vigente = true;
    Api.leerIndicacion(token, atleta.id)
      .then((r) => {
        if (!vigente) return;
        setNota(r.nota || '');
        setLimite(r.limitePtaG == null ? '' : String(r.limitePtaG).replace('.', ','));
        setActualizada(r.actualizadaEn);
        setEstado('listo');
      })
      .catch((e) => vigente && onError(e));
    return () => {
      vigente = false;
    };
  }, [token, atleta.id, onError]);

  const limiteNumero = limite.trim() === '' ? null : Number(limite.replace(',', '.'));
  const limiteInvalido = limiteNumero !== null && !(limiteNumero >= 2 && limiteNumero <= 20);

  const guardar = async (e) => {
    e.preventDefault();
    if (limiteInvalido) return;
    setEstado('guardando');
    try {
      const r = await Api.guardarIndicacion(token, atleta.id, { nota: nota.trim(), limitePtaG: limiteNumero });
      setActualizada(r.actualizadaEn);
      setEstado('guardado');
    } catch (err) {
      setEstado('listo');
      onError(err);
    }
  };

  return (
    <section>
      <h2>Indicación para {atleta.nombre.split(' ')[0]}</h2>
      <form className="tarjeta indicacion" onSubmit={guardar}>
        <label>
          Nota (la ve en la app)
          <textarea
            value={nota}
            maxLength={1000}
            rows={3}
            placeholder="Ej.: Esta semana bajá el ritmo y subí la cadencia un 5 %. Si te duele la tibia, pará y avisame."
            onChange={(e) => {
              setNota(e.target.value);
              setEstado('listo');
            }}
            disabled={estado === 'cargando'}
          />
        </label>
        <label className="indicacion-limite">
          Límite de PTA para las alertas (g)
          <input
            type="text"
            inputMode="decimal"
            value={limite}
            placeholder="Sin límite propio"
            onChange={(e) => {
              setLimite(e.target.value);
              setEstado('listo');
            }}
            disabled={estado === 'cargando'}
            aria-invalid={limiteInvalido}
          />
          <span className={`nota-chica ${limiteInvalido ? 'texto-rojo' : ''}`}>
            {limiteInvalido
              ? 'Entre 2 y 20 g.'
              : 'La app avisa cuando una zancada lo supera. Vacío: el atleta usa el suyo (por defecto 10 g; zona de riesgo desde 8 g).'}
          </span>
        </label>
        <div className="indicacion-pie">
          <button className="boton" type="submit" disabled={estado === 'cargando' || estado === 'guardando' || limiteInvalido}>
            {estado === 'guardando' ? 'Guardando…' : 'Guardar indicación'}
          </button>
          <span className="nota-chica">
            {estado === 'guardado'
              ? 'Guardada. El atleta la ve la próxima vez que abra la app.'
              : actualizada
                ? `Última actualización: ${fechaHora(actualizada)}`
                : 'Todavía no le dejaste ninguna indicación.'}
          </span>
        </div>
      </form>
    </section>
  );
}

function Ventana({ titulo, datos, destacada = false }) {
  const semaforo = datos?.semaforo ? SEMAFORO[datos.semaforo] : null;
  return (
    <div className={`tarjeta${destacada ? ' destacada' : ''}`}>
      <h3>{titulo}</h3>
      {datos?.sesiones ? (
        <>
          <p className="pta-grande">
            <span className={`punto ${semaforo.clase}`} aria-hidden="true" />
            {numero(datos.ptaPromedio, 1)} <span className="unidad">g</span>
          </p>
          <p className={`semaforo-texto texto-${semaforo.clase}`}>PTA promedio · {semaforo.etiqueta}</p>
          <p className="dato">
            <span className="dato-etiqueta">Sesiones</span>
            <span className="dato-valor">{datos.sesiones}</span>
          </p>
          <p className="dato">
            <span className="dato-etiqueta">VILR</span>
            <span className="dato-valor">{numero(datos.vilrPromedio, 4)} g/ms</span>
          </p>
          <p className="dato">
            <span className="dato-etiqueta">Zancadas en riesgo</span>
            <span className="dato-valor">{numero(datos.pctZancadasRiesgo, 0)} %</span>
          </p>
          <p className="dato">
            <span className="dato-etiqueta">Cadencia</span>
            <span className="dato-valor">
              {datos.cadenciaPpm == null ? '—' : `${numero(datos.cadenciaPpm, 0)} pasos/min`}
            </span>
          </p>
        </>
      ) : (
        <p className="nota">Sin sesiones en este período.</p>
      )}
    </div>
  );
}

// Carga de impacto: últimos 7 días contra el promedio semanal de las últimas 4 semanas.
function Carga({ carga }) {
  if (!carga) return null;
  const ratio = carga.ratioAgudaCronica;
  const clase = ratio == null ? '' : ratio >= 1.5 ? 'texto-amarillo' : ratio < 0.8 ? 'texto-verde' : '';
  return (
    <div className="tarjeta">
      <h3>Carga de impacto</h3>
      <p className="dato">
        <span className="dato-etiqueta">Últimos 7 días</span>
        <span className="dato-valor">{miles(carga.ultimos7Dias)}</span>
      </p>
      <p className="dato">
        <span className="dato-etiqueta">Promedio semanal (4 semanas)</span>
        <span className="dato-valor">{miles(carga.promedioSemanal4Semanas)}</span>
      </p>
      <p className="dato">
        <span className="dato-etiqueta">Relación aguda:crónica</span>
        <span className={`dato-valor ${clase}`}>{ratio == null ? '—' : numero(ratio, 2)}</span>
      </p>
      <p className="nota-chica">
        {ratio == null
          ? `Hacen falta 3 semanas con sesiones (hay ${carga.semanasConDatos}).`
          : 'Desde 1,5 se sugiere progresar más despacio (Gabbett 2016). Es orientativa: la relación está cuestionada en la literatura.'}{' '}
        Carga = suma del PTA de todas las zancadas.
      </p>
    </div>
  );
}

// Plan de reentrenamiento de la marcha (Crowell y Davis 2011): evaluación + 8 sesiones.
function PlanReentrenamiento({ plan }) {
  const ALTO_BARRAS = 64; // px
  const max = Math.max(...plan.sesiones.map((s) => s.ptaPromedio), plan.ptaInicial);
  const alto = (g) => Math.round((g / max) * ALTO_BARRAS);
  return (
    <div className="tarjeta tarjeta-plan">
      <h3>Plan de reentrenamiento</h3>
      <div className="plan-progreso" aria-label={`${plan.sesionesCompletadas} de 8 sesiones`}>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className={i < plan.sesionesCompletadas ? 'hecha' : ''} />
        ))}
      </div>
      <p className="dato">
        <span className="dato-etiqueta">Sesiones</span>
        <span className="dato-valor">{plan.sesionesCompletadas} de 8</span>
      </p>
      <p className="dato">
        <span className="dato-etiqueta">PTA inicial → objetivo</span>
        <span className="dato-valor">
          {numero(plan.ptaInicial, 1)} g → {numero(plan.objetivoG, 1)} g
        </span>
      </p>
      <p className="dato">
        <span className="dato-etiqueta">Última sesión</span>
        <span className={`dato-valor ${plan.reduccionPct > 0 ? 'texto-verde' : ''}`}>
          {plan.ptaUltimaSesion == null
            ? '—'
            : `${numero(plan.ptaUltimaSesion, 1)} g (${plan.reduccionPct > 0 ? '−' : '+'}${numero(Math.abs(plan.reduccionPct), 0)} %)`}
        </span>
      </p>
      <div className="plan-barras">
        <div
          className="plan-objetivo"
          style={{ bottom: 20 + alto(plan.objetivoG) }}
          title={`Objetivo: ${numero(plan.objetivoG, 1)} g`}
        />
        {plan.sesiones.map((s, i) => (
          <div key={i} className="plan-barra" title={`${fechaCorta(s.inicio)} · ${numero(s.ptaPromedio, 2)} g`}>
            <span style={{ height: alto(s.ptaPromedio) }} className={s.numero === 0 ? 'eval' : ''} />
            <small>{s.numero === 0 ? 'E' : s.numero}</small>
          </div>
        ))}
      </div>
      <p className="nota-chica">PTA promedio por sesión. E = evaluación sin feedback; la línea punteada es el objetivo (50 % del PTA
        inicial, Crowell y Davis 2011).</p>
    </div>
  );
}

function Celda({ metrica }) {
  const clase = metrica.semaforo ? `texto-${SEMAFORO[metrica.semaforo].clase}` : '';
  return <span className={clase}>{numero(metrica.ptaPromedio, 2)} g</span>;
}

// Para PTA y VILR, subir es peor: rojo desde +20 % (el umbral de la alerta de VILR),
// amarillo desde +5 %, verde si bajó 5 % o más; cambios chicos quedan neutros.
function claseVariacion(valor) {
  if (valor == null) return '';
  if (valor >= 20) return 'texto-rojo';
  if (valor >= 5) return 'texto-amarillo';
  if (valor <= -5) return 'texto-verde';
  return '';
}
