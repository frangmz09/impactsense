import { fechaCorta, numero } from '../formato.js';

// PTA promedio por sesión y por pierna, sobre las bandas de referencia del paper:
// normal 4,2–7,5 g, sobre el rango normal 7,5–8 g, zona de riesgo desde 8 g.
const ANCHO = 720;
const ALTO = 260;
const MARGEN = { arriba: 16, derecha: 16, abajo: 34, izquierda: 44 };
const COLORES = { IZQ: '#2563eb', DER: '#e11d48' };

export function GraficoPta({ sesiones }) {
  const ordenadas = [...sesiones].reverse(); // la API devuelve la más reciente primero
  if (ordenadas.length < 2) {
    return <p className="nota">Hacen falta al menos dos sesiones para ver la evolución.</p>;
  }

  const valores = ordenadas.flatMap((s) => s.lados.map((l) => l.ptaPromedio));
  const maxY = Math.max(10, Math.ceil(Math.max(...valores) + 1));
  const anchoUtil = ANCHO - MARGEN.izquierda - MARGEN.derecha;
  const altoUtil = ALTO - MARGEN.arriba - MARGEN.abajo;
  const x = (i) => MARGEN.izquierda + (ordenadas.length === 1 ? anchoUtil / 2 : (i * anchoUtil) / (ordenadas.length - 1));
  const y = (g) => MARGEN.arriba + altoUtil - (g / maxY) * altoUtil;

  const banda = (desde, hasta, clase) => (
    <rect
      className={`banda ${clase}`}
      x={MARGEN.izquierda}
      width={anchoUtil}
      y={y(Math.min(hasta, maxY))}
      height={y(desde) - y(Math.min(hasta, maxY))}
    />
  );

  const lados = ['IZQ', 'DER'].filter((lado) => ordenadas.some((s) => s.lados.some((l) => l.lado === lado)));
  const puntosDe = (lado) =>
    ordenadas
      .map((s, i) => {
        const metrica = s.lados.find((l) => l.lado === lado);
        return metrica ? { x: x(i), y: y(metrica.ptaPromedio), valor: metrica.ptaPromedio, fecha: s.inicio } : null;
      })
      .filter(Boolean);

  const marcasY = [];
  for (let g = 0; g <= maxY; g += 2) marcasY.push(g);
  const cadaCuanto = Math.ceil(ordenadas.length / 8);

  return (
    <figure className="grafico">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="PTA promedio por sesión y por pierna">
        {banda(4.2, 7.5, 'verde')}
        {banda(7.5, 8, 'amarillo')}
        {banda(8, maxY, 'rojo')}

        {marcasY.map((g) => (
          <g key={g}>
            <line className="guia" x1={MARGEN.izquierda} x2={ANCHO - MARGEN.derecha} y1={y(g)} y2={y(g)} />
            <text className="eje" x={MARGEN.izquierda - 8} y={y(g) + 4} textAnchor="end">
              {g}
            </text>
          </g>
        ))}
        <text className="eje" x={12} y={MARGEN.arriba + altoUtil / 2} transform={`rotate(-90 12 ${MARGEN.arriba + altoUtil / 2})`} textAnchor="middle">
          PTA (g)
        </text>

        {ordenadas.map((s, i) =>
          i % cadaCuanto === 0 || i === ordenadas.length - 1 ? (
            <text key={s.id} className="eje" x={x(i)} y={ALTO - 12} textAnchor="middle">
              {fechaCorta(s.inicio)}
            </text>
          ) : null
        )}

        {lados.map((lado) => {
          const puntos = puntosDe(lado);
          return (
            <g key={lado}>
              <polyline
                fill="none"
                stroke={COLORES[lado]}
                strokeWidth="2.5"
                strokeLinejoin="round"
                points={puntos.map((p) => `${p.x},${p.y}`).join(' ')}
              />
              {puntos.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="4" fill="#fff" stroke={COLORES[lado]} strokeWidth="2">
                  <title>{`${lado === 'IZQ' ? 'Izquierda' : 'Derecha'} · ${fechaCorta(p.fecha)} · ${numero(p.valor, 2)} g`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="leyenda">
        {lados.map((lado) => (
          <span key={lado}>
            <span className="muestra-color" style={{ background: COLORES[lado] }} />
            {lado === 'IZQ' ? 'Pierna izquierda' : 'Pierna derecha'}
          </span>
        ))}
        <span>
          <span className="muestra-color banda-verde" /> Rango normal (4,2–7,5 g)
        </span>
        <span>
          <span className="muestra-color banda-roja" /> Zona de riesgo (≥ 8 g)
        </span>
      </figcaption>
    </figure>
  );
}
