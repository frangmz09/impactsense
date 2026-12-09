import { useCallback, useEffect, useState } from 'react';
import * as Api from './api.js';
import { prioridad } from './formato.js';
import { Login } from './componentes/Login.jsx';
import { ListaAtletas } from './componentes/ListaAtletas.jsx';
import { DetalleAtleta } from './componentes/DetalleAtleta.jsx';
import { CodigoInvitacion } from './componentes/CodigoInvitacion.jsx';

export function App() {
  const [sesion, setSesion] = useState(() => Api.leerSesion());
  const [atletas, setAtletas] = useState([]); // [{ atleta, panel, error }]
  const [seleccionado, setSeleccionado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [codigo, setCodigo] = useState(null);

  const salir = useCallback(() => {
    Api.cerrarSesion();
    setSesion(null);
    setAtletas([]);
    setSeleccionado(null);
  }, []);

  const manejarError = useCallback(
    (e) => {
      if (e.status === 401) salir();
      else setError(e.message);
    },
    [salir]
  );

  // Atletas vinculados + el panel de cada uno, para ordenarlos por prioridad.
  const cargarAtletas = useCallback(async () => {
    if (!sesion) return;
    setCargando(true);
    setError('');
    try {
      const lista = await Api.listarAtletas(sesion.token);
      const conPanel = await Promise.all(
        lista.map(async (atleta) => {
          try {
            return { atleta, panel: await Api.panelDeAtleta(sesion.token, atleta.id) };
          } catch (e) {
            if (e.status === 401) throw e;
            return { atleta, panel: null, error: e.message };
          }
        })
      );
      conPanel.sort((a, b) => prioridad(a.panel) - prioridad(b.panel));
      setAtletas(conPanel);
      setSeleccionado((actual) =>
        actual && conPanel.some((x) => x.atleta.id === actual) ? actual : conPanel[0]?.atleta.id ?? null
      );
    } catch (e) {
      manejarError(e);
    } finally {
      setCargando(false);
    }
  }, [sesion, manejarError]);

  useEffect(() => {
    cargarAtletas();
  }, [cargarAtletas]);

  // Código de invitación del profesional (se crea la primera vez que se pide).
  useEffect(() => {
    if (!sesion) return;
    Api.obtenerCodigo(sesion.token)
      .then((r) => setCodigo(r.codigo))
      .catch(manejarError);
  }, [sesion, manejarError]);

  const cambiarCodigo = async () => {
    if (!window.confirm('¿Generar un código nuevo? El actual deja de servir para vincular atletas nuevos (los que ya están vinculados no cambian).')) {
      return;
    }
    try {
      setCodigo((await Api.generarCodigoNuevo(sesion.token)).codigo);
    } catch (e) {
      manejarError(e);
    }
  };

  // Cuando el detalle marca sesiones como revisadas, se actualiza el contador de la lista.
  const actualizarSinRevisar = useCallback((atletaId, cambio) => {
    setAtletas((lista) =>
      lista.map((x) =>
        x.atleta.id === atletaId
          ? { ...x, atleta: { ...x.atleta, sesionesSinRevisar: Math.max(0, cambio(x.atleta.sesionesSinRevisar ?? 0)) } }
          : x
      )
    );
  }, []);

  if (!sesion) {
    return <Login onEntrar={setSesion} />;
  }

  const actual = atletas.find((x) => x.atleta.id === seleccionado);

  return (
    <div className="portal">
      <header className="barra">
        <div className="marca">
          <span className="logo" aria-hidden="true">◆</span>
          ImpactSense <span className="marca-sub">Portal profesional</span>
        </div>
        <div className="barra-derecha">
          <CodigoInvitacion codigo={codigo} onNuevo={cambiarCodigo} compacto />
          <span className="usuario">{sesion.usuario.nombre}</span>
          <button className="boton-texto" onClick={salir}>
            Salir
          </button>
        </div>
      </header>

      {error && (
        <div className="aviso-error" role="alert">
          {error}
        </div>
      )}

      <div className="cuerpo">
        <ListaAtletas
          atletas={atletas}
          seleccionado={seleccionado}
          onSeleccionar={setSeleccionado}
          onActualizar={cargarAtletas}
          cargando={cargando}
        />
        <main className="principal">
          {actual ? (
            <DetalleAtleta
              key={actual.atleta.id}
              token={sesion.token}
              atleta={actual.atleta}
              panel={actual.panel}
              onError={manejarError}
              onSinRevisar={actualizarSinRevisar}
            />
          ) : (
            !cargando && <SinAtletas email={sesion.usuario.email} codigo={codigo} onNuevo={cambiarCodigo} />
          )}
        </main>
      </div>
    </div>
  );
}

function SinAtletas({ email, codigo, onNuevo }) {
  return (
    <div className="vacio">
      <h2>Todavía no tenés atletas vinculados</h2>
      <p>
        Pasale a tu atleta este código. En la app de ImpactSense lo ingresa en{' '}
        <strong>Cuenta → Compartir con mi profesional</strong>:
      </p>
      <CodigoInvitacion codigo={codigo} onNuevo={onNuevo} />
      <p className="nota-chica">
        También puede escribir tu email: <strong>{email}</strong>
      </p>
      <p>Después tocá «Actualizar» en la lista de la izquierda.</p>
    </div>
  );
}
