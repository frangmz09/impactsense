import { useState } from 'react';

// Código que el profesional le pasa al atleta para que comparta sus datos desde la app.
// compacto: versión chica para la barra superior.
export function CodigoInvitacion({ codigo, onNuevo, compacto = false }) {
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      /* sin portapapeles (http o permisos): el código queda a la vista igual */
    }
  };

  if (!codigo) return null;

  if (compacto) {
    return (
      <button className="codigo-compacto" onClick={copiar} title="Tu código de invitación. Clic para copiarlo.">
        <span className="codigo-etiqueta">Tu código</span>
        <span className="codigo-valor">{copiado ? 'Copiado' : codigo}</span>
      </button>
    );
  }

  return (
    <div className="codigo-grande">
      <span className="codigo-valor">{codigo}</span>
      <div className="codigo-acciones">
        <button className="boton-chico" onClick={copiar}>
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
        <button className="boton-texto" onClick={onNuevo}>
          Generar otro
        </button>
      </div>
    </div>
  );
}
