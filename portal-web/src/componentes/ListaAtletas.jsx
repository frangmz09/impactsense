import { NIVEL_CONSEJO, SEMAFORO, numero } from '../formato.js';

export function ListaAtletas({ atletas, seleccionado, onSeleccionar, onActualizar, cargando }) {
  return (
    <aside className="lateral">
      <div className="lateral-cabecera">
        <h2>Atletas</h2>
        <button className="boton-texto" onClick={onActualizar} disabled={cargando}>
          {cargando ? 'Cargando…' : 'Actualizar'}
        </button>
      </div>
      <p className="lateral-ayuda">Ordenados por prioridad: primero los que necesitan atención.</p>
      <ul className="lista-atletas">
        {atletas.map(({ atleta, panel, error }) => {
          const actual = panel?.comparacion?.actual;
          const semaforo = actual?.semaforo ? SEMAFORO[actual.semaforo] : null;
          const alertas = (panel?.consejos || []).filter((c) => c.nivel !== 'INFO');
          const peor = alertas.sort((a, b) => NIVEL_CONSEJO[a.nivel].orden - NIVEL_CONSEJO[b.nivel].orden)[0];
          return (
            <li key={atleta.id}>
              <button
                className={`item-atleta${atleta.id === seleccionado ? ' activo' : ''}`}
                onClick={() => onSeleccionar(atleta.id)}
                aria-current={atleta.id === seleccionado}
              >
                <span className={`punto ${semaforo ? semaforo.clase : 'gris'}`} aria-hidden="true" />
                <span className="item-texto">
                  <span className="item-nombre">{atleta.nombre}</span>
                  <span className="item-detalle">
                    {error
                      ? 'No se pudo cargar'
                      : actual?.sesiones
                        ? `${actual.sesiones} ${actual.sesiones === 1 ? 'sesión' : 'sesiones'} en 7 días · ${numero(actual.ptaPromedio)} g`
                        : 'Sin sesiones en 7 días'}
                  </span>
                </span>
                {atleta.sesionesSinRevisar > 0 && (
                  <span className="chip nuevas" title="Sesiones que todavía no marcaste como revisadas">
                    {atleta.sesionesSinRevisar} {atleta.sesionesSinRevisar === 1 ? 'nueva' : 'nuevas'}
                  </span>
                )}
                {peor && (
                  <span className={`chip ${NIVEL_CONSEJO[peor.nivel].clase}`} title={`${alertas.length} alerta(s)`}>
                    {alertas.length}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
