// Gráficos de ArtTracker: SVG puro bajo la receta de la identidad —
// una dimensión de dato = una dimensión de color; las series que SON
// proyectos usan el color del proyecto; los estados usan semánticos;
// las intensidades usan el secuencial del primario. Sin librerías.
import { useEffect, useId, useRef, useState } from 'react';
import { lienzoApiladas } from '../lib/grafico-angosto.js';
import './graficos.css';

// SVG viewBox units cannot consume CSS length tokens. Keep every optical pin
// in one audited recipe, following the same boundary as FlowTracker ChartKit:
// data stays in props; geometry stays here and consumers request named sizes.
const STACKED_LEVELS = Object.freeze([0, 0.25, 0.5, 0.75, 1]);
export const CHART_GEOMETRY = Object.freeze({
  stacked: Object.freeze({
    width: 960,
    margin: Object.freeze({ arriba: 24, abajo: 28, izq: 34, der: 12 }),
    barMaxWidth: 48,
    barRegionRatio: 0.5,
    columnCenterRatio: 0.5,
    levels: STACKED_LEVELS,
    axisLabelOffsetX: 8,
    axisLabelOffsetY: 3,
    segmentMinHeight: 2,
    barRadius: 4,
    totalLabelOffset: 7,
    periodLabelOffset: 9,
    capacityLabelOffset: 6,
    overflowTile: 6,
    overflowMinHeight: 3,
  }),
  stackedHeight: Object.freeze({ standard: 208, wide: 140 }),
  pillHeight: Object.freeze({ compact: 8, standard: 10, prominent: 14 }),
  pulseHeight: Object.freeze({ compact: 52, standard: 56 }),
  sparkline: Object.freeze({ width: 120, height: 44, inset: 4 }),
  bullet: Object.freeze({ width: 240, height: 22, trackHeight: 8, barHeight: 8, tickWidth: 2, tickOverhang: 5, radius: 4 }),
  ring: Object.freeze({ size: 96, stroke: 10, gapDegrees: 2 }),
  scale: Object.freeze({ zero: 0, floor: 1, percentMax: 100 }),
});

function SrDataTable({ caption, headers, rows }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead><tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={`${row[0]}-${index}`}>
            {row.map((cell, cellIndex) => cellIndex === 0
              ? <th key={cellIndex} scope="row">{cell}</th>
              : <td key={cellIndex}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Serie compacta sin ejes para mostrar una tendencia o un perfil ordenado.
// serie: [{ etiqueta, valor }]. El consumidor debe nombrar la relación real
// (p. ej. "tendencia temporal" o "perfil de cobertura") en `label`.
export function MiniSparkline({ serie = [], label, color = 'var(--primary)', tone = 'neutral' }) {
  const valores = serie
    .map((punto) => ({ etiqueta: punto.etiqueta, valor: Number(punto.valor) }))
    .filter((punto) => Number.isFinite(punto.valor));
  const geometria = CHART_GEOMETRY.sparkline;
  const { width, height, inset } = geometria;

  if (!valores.length) {
    return <span className="mini-sparkline es-vacia" role="img" aria-label={`${label}. Sin datos disponibles`} />;
  }

  const minimoDato = Math.min(...valores.map((punto) => punto.valor));
  const maximoDato = Math.max(...valores.map((punto) => punto.valor));
  const holgura = Math.max(CHART_GEOMETRY.scale.floor, (maximoDato - minimoDato) * 0.12);
  const minimo = minimoDato - holgura;
  const maximo = maximoDato + holgura;
  const rango = Math.max(CHART_GEOMETRY.scale.floor, maximo - minimo);
  const esUnico = valores.length === 1;
  const denominador = Math.max(CHART_GEOMETRY.scale.floor, valores.length - 1);
  const coordenadas = valores.map((punto, indice) => ({
    ...punto,
    x: esUnico ? width / 2 : inset + (indice / denominador) * (width - inset * 2),
    y: esUnico ? height / 2 : height - inset - ((punto.valor - minimo) / rango) * (height - inset * 2),
  }));
  const puntos = coordenadas.map((punto) => `${punto.x.toFixed(1)},${punto.y.toFixed(1)}`).join(' ');
  const area = `${inset},${height - inset} ${puntos} ${width - inset},${height - inset}`;
  const ultimo = coordenadas.at(-1);

  return (
    <figure className="mini-sparkline" data-tone={tone} style={{ '--spark-color': color }}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${label}: ${valores.map((punto) => punto.valor).join(', ')}`}>
        <line className={esUnico ? 'mini-sparkline-single' : 'mini-sparkline-base'} x1={inset} x2={width - inset} y1={esUnico ? height / 2 : height - inset} y2={esUnico ? height / 2 : height - inset} />
        {!esUnico && <polygon className="mini-sparkline-area" points={area} />}
        {!esUnico && <polyline className="mini-sparkline-line" points={puntos} />}
        <circle className="mini-sparkline-dot" cx={ultimo.x} cy={ultimo.y} r="2.4" />
      </svg>
      <figcaption className="sr-only">{label}</figcaption>
      <SrDataTable
        caption={label}
        headers={['Punto', 'Valor']}
        rows={valores.map((punto, indice) => [punto.etiqueta ?? `Punto ${indice + 1}`, punto.valor])}
      />
    </figure>
  );
}

// Columnas apiladas (p. ej. días-persona por semana, apilados por proyecto)
// columnas: [{ etiqueta, partes: [{ valor, color, nombre }] }]
// capacidad: línea horizontal de referencia (opcional)
// viewBox de ancho fijo (escala al 100% del panel): las columnas se
// distribuyen para llenar el ancho sin importar cuántas semanas haya, y las
// tipografías del SVG quedan a un tamaño estable en cualquier ancho.
// En el teléfono, con columnas más angostas que esto, las fechas del eje se
// pisaban («14 dic21 dic»): se rotula una de cada dos.
const ETIQUETA_MIN_ANGOSTO = 44;

// Ancho real del gráfico, para dibujarlo a escala en el teléfono.
function useAnchoMedido(ref) {
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(([entrada]) => setAncho(Math.round(entrada.contentRect.width)));
    observador.observe(el);
    return () => observador.disconnect();
  }, [ref]);
  return ancho;
}

export function BarrasApiladas({ columnas, capacidad, size = 'standard', formatoTotal = (v) => v, formatoCorto = formatoTotal }) {
  const receta = CHART_GEOMETRY.stacked;
  const marco = useRef(null);
  const ancho = useAnchoMedido(marco);
  const { W, alto, angosto } = lienzoApiladas({
    ancho,
    anchoBase: receta.width,
    altoBase: CHART_GEOMETRY.stackedHeight[size] ?? CHART_GEOMETRY.stackedHeight.standard,
  });
  // En el teléfono la cifra sobre cada barra va sin unidad: con ocho semanas
  // en 330 px, «17 días» pisaba la columna de al lado.
  const formatoBarra = angosto ? formatoCorto : formatoTotal;
  const margen = receta.margin;
  const n = Math.max(CHART_GEOMETRY.scale.floor, columnas.length);
  const plot = W - margen.izq - margen.der;
  const colRegion = plot / n;
  const barW = Math.min(receta.barMaxWidth, colRegion * receta.barRegionRatio);
  const altoUtil = alto - margen.arriba - margen.abajo;
  const capacidades = columnas.map((columna) => columna.capacidad ?? capacidad).filter(Number.isFinite);
  const maxDato = Math.max(CHART_GEOMETRY.scale.floor, ...columnas.map((c) => c.partes.reduce((s, p) => s + p.valor, CHART_GEOMETRY.scale.zero)), ...capacidades);
  const y = (v) => margen.arriba + altoUtil * (CHART_GEOMETRY.scale.floor - v / maxDato);
  const cx = (i) => margen.izq + colRegion * (i + receta.columnCenterRatio);
  const niveles = receta.levels;
  // Trama de sobrecarga: un id estable por instancia evita colisiones cuando
  // dos gráficos conviven en la misma vista (kit + proyección).
  const hatchId = useId().replace(/:/g, '');
  const tile = receta.overflowTile;
  const hayCapacidad = columnas.some((columna) => Number.isFinite(columna.capacidad ?? capacidad));

  return (
    <figure className="chart-frame" ref={marco}>
      <svg
        className={`grafico ${angosto ? 'es-angosto' : ''}`.trim()}
        viewBox={`0 0 ${W} ${alto}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Carga apilada por periodo, comparada con la capacidad"
      >
      <defs>
        {/* Trama diagonal para el tramo que supera la capacidad: la sobrecarga
            queda codificada por posición + textura, no solo por color. */}
        <pattern id={`overflow-${hatchId}`} patternUnits="userSpaceOnUse" width={tile} height={tile} patternTransform="rotate(45)">
          <line x1={tile / 2} y1="0" x2={tile / 2} y2={tile} className="grafico-overflow-trama" />
        </pattern>
      </defs>
      {/* grid horizontal sutil + referencia numérica en el eje Y */}
      {niveles.map((f) => (
        <g key={f}>
          <line x1={margen.izq} x2={W - margen.der}
            y1={y(maxDato * f)} y2={y(maxDato * f)}
            className={f === CHART_GEOMETRY.scale.zero ? 'grafico-base' : 'grafico-grid'} />
          <text x={margen.izq - receta.axisLabelOffsetX} y={y(maxDato * f) + receta.axisLabelOffsetY} textAnchor="end" className="grafico-eje-y tnum">
            {Math.round(maxDato * f)}
          </text>
        </g>
      ))}
      {columnas.map((c, i) => {
        const x = cx(i) - barW * receta.columnCenterRatio;
        let acumulado = CHART_GEOMETRY.scale.zero;
        const total = c.partes.reduce((s, p) => s + p.valor, CHART_GEOMETRY.scale.zero);
        const capacidadColumna = c.capacidad ?? capacidad;
        // Umbral de sobrecapacidad: capacidad + tolerancia del grupo. Sin `umbral`
        // explícito equivale a la capacidad (comportamiento histórico).
        const umbralColumna = Number.isFinite(c.umbral) ? c.umbral : capacidadColumna;
        const excede = Number.isFinite(umbralColumna) && total > umbralColumna;
        const partes = c.partes.filter((p) => p.valor > CHART_GEOMETRY.scale.zero);
        return (
          <g key={c.etiqueta}>
            {Number.isFinite(c.capacidad) && (
              <line
                x1={cx(i) - colRegion * 0.42}
                x2={cx(i) + colRegion * 0.42}
                y1={y(c.capacidad)}
                y2={y(c.capacidad)}
                className="grafico-capacidad"
              >
                <title>{`Capacidad: ${c.capacidad} · ${c.etiqueta}`}</title>
              </line>
            )}
            {partes.map((p, j) => {
              const y1 = y(acumulado + p.valor);
              const h = y(acumulado) - y1;
              acumulado += p.valor;
              // Redondeo solo en el tope de la columna (segmento superior).
              const esTope = j === partes.length - 1;
              return (
                <rect key={j} x={x} y={y1} width={barW} height={Math.max(receta.segmentMinHeight, h)}
                  rx={esTope ? receta.barRadius : CHART_GEOMETRY.scale.zero}
                  fill={p.color} className="grafico-segmento">
                  <title>{`${p.nombre}: ${p.valor} · ${c.etiqueta}`}</title>
                </rect>
              );
            })}
            {excede && (() => {
              // Tramo de la columna por encima de la capacidad: trama + borde
              // sólido en el cruce marcan cuánto se excede sin leer el número.
              const yTope = y(total);
              const yCap = y(umbralColumna);
              return (
                <g className="grafico-overflow" aria-hidden="true">
                  <rect x={x} y={yTope} width={barW} height={Math.max(receta.overflowMinHeight, yCap - yTope)}
                    rx={receta.barRadius} fill={`url(#overflow-${hatchId})`} className="grafico-overflow-fill">
                    <title>{`Sobre capacidad: +${formatoTotal(total - umbralColumna)} · ${c.etiqueta}`}</title>
                  </rect>
                  <line x1={x} x2={x + barW} y1={yCap} y2={yCap} className="grafico-overflow-cruce" />
                </g>
              );
            })()}
            {total > CHART_GEOMETRY.scale.zero && (
              <text x={cx(i)} y={y(total) - receta.totalLabelOffset} className={`grafico-total tnum ${excede ? 'es-exceso' : ''}`}>
                {formatoBarra(total)}
              </text>
            )}
            {(!angosto || colRegion >= ETIQUETA_MIN_ANGOSTO || i % 2 === 0) && (
              <text x={cx(i)} y={alto - receta.periodLabelOffset} className="grafico-eje tnum">{c.etiqueta}</text>
            )}
          </g>
        );
      })}
      {capacidad != null && !columnas.some((columna) => Number.isFinite(columna.capacidad)) && (
        <g>
          <line x1={margen.izq} x2={W - margen.der} y1={y(capacidad)} y2={y(capacidad)}
            className="grafico-capacidad" />
          <text x={W - margen.der} y={y(capacidad) - receta.capacityLabelOffset} textAnchor="end" className="grafico-capacidad-texto">
            capacidad {capacidad}
          </text>
        </g>
      )}
      </svg>
      <figcaption className="sr-only">Carga por periodo y desglose de proyecto, con la capacidad y el exceso de cada periodo.</figcaption>
      <SrDataTable
        caption="Carga por periodo"
        headers={hayCapacidad ? ['Periodo', 'Total', 'Capacidad', 'Exceso', 'Desglose'] : ['Periodo', 'Total', 'Desglose']}
        rows={columnas.map((columna) => {
          const total = columna.partes.reduce((sum, parte) => sum + parte.valor, CHART_GEOMETRY.scale.zero);
          const cap = columna.capacidad ?? capacidad;
          const desglose = columna.partes.filter((parte) => parte.valor > CHART_GEOMETRY.scale.zero).map((parte) => `${parte.nombre}: ${parte.valor}`).join('; ') || 'Sin carga';
          if (!hayCapacidad) return [columna.etiqueta, formatoTotal(total), desglose];
          const exceso = Number.isFinite(cap) && total > cap ? formatoTotal(total - cap) : 'Dentro de capacidad';
          return [columna.etiqueta, formatoTotal(total), Number.isFinite(cap) ? formatoTotal(cap) : '—', exceso, desglose];
        })}
      />
    </figure>
  );
}

// Barra horizontal 100% apilada (distribuciones)
// partes: [{ valor, color, nombre }]
export function PillApilada({ partes, size = 'standard', titulo }) {
  const alto = CHART_GEOMETRY.pillHeight[size] ?? CHART_GEOMETRY.pillHeight.standard;
  const total = partes.reduce((s, p) => s + p.valor, CHART_GEOMETRY.scale.zero);
  if (total === CHART_GEOMETRY.scale.zero) return <div className="pill-apilada es-vacia" style={{ height: alto }} title={titulo} />;
  const detalle = partes.filter((p) => p.valor > CHART_GEOMETRY.scale.zero)
    .map((p) => `${p.nombre}: ${p.valor} (${Math.round((p.valor / total) * CHART_GEOMETRY.scale.percentMax)}%)`)
    .join('; ');
  return (
    <div className="pill-apilada" style={{ height: alto }} role="img" aria-label={`${titulo ? `${titulo}. ` : ''}${detalle}`}>
      {partes.filter((p) => p.valor > CHART_GEOMETRY.scale.zero).map((p, i) => (
        <span key={i} style={{ flexGrow: p.valor, background: p.color }}
          title={`${p.nombre}: ${p.valor} (${Math.round((p.valor / total) * CHART_GEOMETRY.scale.percentMax)}%)`} />
      ))}
    </div>
  );
}

// Columnas por día (p. ej. entradas de bitácora, apiladas por tipo)
// dias: [{ etiqueta, esHoy, partes: [{ valor, color, nombre }] }]
export function ColumnasPorDia({ dias, size = 'standard' }) {
  const alto = CHART_GEOMETRY.pulseHeight[size] ?? CHART_GEOMETRY.pulseHeight.standard;
  const maxDato = Math.max(CHART_GEOMETRY.scale.floor, ...dias.map((d) => d.partes.reduce((s, p) => s + p.valor, CHART_GEOMETRY.scale.zero)));
  const totalPeriodo = dias.reduce(
    (suma, dia) => suma + dia.partes.reduce((subtotal, parte) => subtotal + parte.valor, CHART_GEOMETRY.scale.zero),
    CHART_GEOMETRY.scale.zero,
  );
  return (
    <figure className={`chart-frame chart-frame--spark is-${size}`}>
      <div
        className="columnas-dia"
        style={{ '--columnas-dia-alto': `${alto}px` }}
        role="img"
        aria-label={`${totalPeriodo} ${totalPeriodo === 1 ? 'entrada' : 'entradas'} de bitácora en los últimos días`}
      >
        {dias.map((d, i) => {
          const total = d.partes.reduce((s, p) => s + p.valor, CHART_GEOMETRY.scale.zero);
          const altura = total > CHART_GEOMETRY.scale.zero
            ? Math.max(12, (total / maxDato) * CHART_GEOMETRY.scale.percentMax)
            : CHART_GEOMETRY.scale.zero;
          return (
            <div key={i} className={`columnas-dia-col ${d.esHoy ? 'es-hoy' : ''} ${total === 0 ? 'es-vacio' : ''}`}
              title={`${d.etiqueta}: ${total} ${total === 1 ? 'entrada' : 'entradas'}`}>
              <span className="columnas-dia-total tnum" aria-hidden="true">{total > 0 ? total : ''}</span>
              <div className="columnas-dia-track" aria-hidden="true">
                <div className="columnas-dia-pila" style={{ height: `${altura}%` }}>
                  {d.partes.filter((p) => p.valor > CHART_GEOMETRY.scale.zero).map((p, j) => (
                    <span key={j} style={{ flexGrow: p.valor, background: p.color }}
                      title={`${p.nombre}: ${p.valor} · ${d.etiqueta}`} />
                  ))}
                </div>
              </div>
              <span className="columnas-dia-etiqueta tnum" aria-hidden="true">{d.esHoy ? 'Hoy' : (d.corta ?? d.etiqueta)}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">Entradas de bitácora de los últimos días, separadas por tipo.</figcaption>
      <SrDataTable
        caption="Entradas de bitácora por día"
        headers={['Día', 'Total', 'Desglose']}
        rows={dias.map((dia) => [
          dia.etiqueta,
          dia.partes.reduce((sum, parte) => sum + parte.valor, CHART_GEOMETRY.scale.zero),
          dia.partes.filter((parte) => parte.valor > CHART_GEOMETRY.scale.zero).map((parte) => `${parte.nombre}: ${parte.valor}`).join('; ') || 'Sin entradas',
        ])}
      />
    </figure>
  );
}

// Bullet chart: compara un valor ejecutado contra un objetivo/plan real.
// No dibuja nada si no existe plan NI ejecución: el consumidor decide el vacío.
// valor/objetivo comparten unidad; formato() la nombra (p. ej. "S/ 12 400").
export function BulletChart({ etiqueta, valor = 0, objetivo, color = 'var(--primary)', formato = (v) => v, tone = 'neutral' }) {
  const receta = CHART_GEOMETRY.bullet;
  const { width, height, trackHeight, barHeight, tickWidth, tickOverhang, radius } = receta;
  const tieneObjetivo = Number.isFinite(objetivo) && objetivo > CHART_GEOMETRY.scale.zero;
  const maximo = Math.max(valor, tieneObjetivo ? objetivo : CHART_GEOMETRY.scale.zero, CHART_GEOMETRY.scale.floor);
  const trackY = (height - trackHeight) / 2;
  const barY = (height - barHeight) / 2;
  const anchoValor = Math.max(CHART_GEOMETRY.scale.zero, (valor / maximo) * width);
  const xObjetivo = tieneObjetivo ? Math.min(width - tickWidth, (objetivo / maximo) * width) : null;
  const excede = tieneObjetivo && valor > objetivo;
  const detalle = tieneObjetivo
    ? `${formato(valor)} de ${formato(objetivo)}${excede ? ', excede el plan' : ''}`
    : `${formato(valor)} · sin plan`;
  return (
    <figure className="bullet-chart" data-tone={excede ? 'exceso' : tone}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${etiqueta}: ${detalle}`}>
        <rect className="bullet-chart-track" x="0" y={trackY} width={width} height={trackHeight} rx={radius} />
        {anchoValor > CHART_GEOMETRY.scale.zero && (
          <rect className="bullet-chart-medida" x="0" y={barY} width={anchoValor} height={barHeight} rx={radius} style={{ fill: color }}>
            <title>{`${etiqueta}: ${detalle}`}</title>
          </rect>
        )}
        {xObjetivo != null && (
          <rect className="bullet-chart-objetivo" x={xObjetivo} y={trackY - tickOverhang} width={tickWidth} height={trackHeight + tickOverhang * 2}>
            <title>{`Plan: ${formato(objetivo)}`}</title>
          </rect>
        )}
      </svg>
      <figcaption className="sr-only">{etiqueta}: {detalle}</figcaption>
    </figure>
  );
}

// Anillo de distribución con lectura central (p. ej. reparto de estados o
// fases). partes: [{ valor, color, nombre }]. El centro muestra un dato REAL
// (total o porcentaje), nunca un agregado inventado.
// `ordinal`: las partes siguen un orden (etapas) y van en rampa secuencial;
// qa:usabilidad les exige menos distancia de color entre sí.
export function AnilloDistribucion({ partes = [], centro, centroEtiqueta, titulo, size, ordinal = false }) {
  const receta = CHART_GEOMETRY.ring;
  const dimension = size ?? receta.size;
  const radio = (dimension - receta.stroke) / 2;
  const circunferencia = 2 * Math.PI * radio;
  const visibles = partes.filter((parte) => parte.valor > CHART_GEOMETRY.scale.zero);
  const total = visibles.reduce((suma, parte) => suma + parte.valor, CHART_GEOMETRY.scale.zero);
  const detalle = visibles
    .map((parte) => `${parte.nombre}: ${parte.valor} (${Math.round((parte.valor / Math.max(total, CHART_GEOMETRY.scale.floor)) * CHART_GEOMETRY.scale.percentMax)}%)`)
    .join('; ');
  const gap = total > CHART_GEOMETRY.scale.zero && visibles.length > 1
    ? (receta.gapDegrees / 360) * circunferencia
    : CHART_GEOMETRY.scale.zero;
  let acumulado = CHART_GEOMETRY.scale.zero;
  return (
    <figure className="anillo-distribucion" data-escala={ordinal ? 'ordinal' : undefined} role="img" aria-label={`${titulo ? `${titulo}. ` : ''}${detalle || 'Sin datos registrados'}`}>
      <svg viewBox={`0 0 ${dimension} ${dimension}`} style={{ '--anillo-size': `${dimension}px` }}>
        <circle className="anillo-track" cx={dimension / 2} cy={dimension / 2} r={radio} strokeWidth={receta.stroke} />
        {total > CHART_GEOMETRY.scale.zero && visibles.map((parte, indice) => {
          const largo = (parte.valor / total) * circunferencia;
          const trazo = Math.max(CHART_GEOMETRY.scale.zero, largo - gap);
          const offset = circunferencia * 0.25 - acumulado;
          acumulado += largo;
          return (
            <circle
              key={indice}
              className="anillo-segmento"
              cx={dimension / 2} cy={dimension / 2} r={radio}
              strokeWidth={receta.stroke}
              stroke={parte.color}
              strokeDasharray={`${trazo} ${Math.max(CHART_GEOMETRY.scale.zero, circunferencia - trazo)}`}
              strokeDashoffset={offset}
            >
              <title>{`${parte.nombre}: ${parte.valor}`}</title>
            </circle>
          );
        })}
      </svg>
      <span className="anillo-centro">
        <strong className="tnum">{centro ?? total}</strong>
        {centroEtiqueta && <span>{centroEtiqueta}</span>}
      </span>
      <figcaption className="sr-only">{titulo}</figcaption>
      <SrDataTable
        caption={titulo ?? 'Distribución'}
        headers={['Parte', 'Valor']}
        rows={visibles.length ? visibles.map((parte) => [parte.nombre, parte.valor]) : [['Sin datos', 0]]}
      />
    </figure>
  );
}

// Delta entre cortes persistidos: dirección, magnitud y fecha del corte
// anterior. Sin corte previo declara "primera observación" (QA §4.1).
export function DeltaCorte({ delta, fechaAnterior, formato = (v) => `${v > 0 ? '+' : ''}${v}`, sinBaseTexto = 'Primer registro' }) {
  if (!Number.isFinite(delta) || !fechaAnterior) {
    return <span className="delta-corte es-base">{sinBaseTexto}</span>;
  }
  const tono = delta > 0 ? 'sube' : delta < 0 ? 'baja' : 'igual';
  const flecha = delta > 0 ? '▲' : delta < 0 ? '▼' : '■';
  return (
    <span className={`delta-corte es-${tono} tnum`} title={`Variación frente al registro del ${fechaAnterior}`}>
      <i aria-hidden="true">{flecha}</i>
      {formato(delta)}
      <span className="delta-corte-fecha">vs. {fechaAnterior}</span>
    </span>
  );
}

// Leyenda de distribución compartida: swatch + nombre + valor. Evita que cada
// módulo re-dibuje su propia leyenda (feedback del contrato de armonía).
export function LeyendaDistribucion({ items = [], label }) {
  const visibles = items.filter((item) => item && item.nombre);
  if (!visibles.length) return null;
  return (
    <div className="leyenda" role="list" aria-label={label ?? 'Leyenda de la distribución'}>
      {visibles.map((item) => (
        <span className="leyenda-item" role="listitem" key={item.id ?? item.nombre}>
          <i className="leyenda-muestra" style={{ background: item.color }} aria-hidden="true" />
          {item.nombre}
          {item.valor != null && <strong className="leyenda-valor tnum">{item.valor}</strong>}
        </span>
      ))}
    </div>
  );
}

// Fila de avance con identidad del proyecto (para el Panorama)
export function FilaAvance({ etiqueta, pct, color, extremo }) {
  return (
    <div className="fila-avance">
      <span className="fila-avance-nombre">{etiqueta}</span>
      <div className="progress" role="progressbar" aria-label={`Avance de ${etiqueta}`} aria-valuenow={pct} aria-valuemin={CHART_GEOMETRY.scale.zero} aria-valuemax={CHART_GEOMETRY.scale.percentMax}>
        <i style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="fila-avance-pct tnum">{extremo ?? `${pct}%`}</span>
    </div>
  );
}

// Anillo de avance (tanda 7): una sola cifra contra su total, como «3 de 5
// listos» o «68 de 100». SVG en una caja de 100 × 100 que escala con su
// tamaño; el trazo empieza a las 12 y avanza en sentido horario. La cifra va
// también en palabras para quien usa lector de pantalla, y el movimiento se
// apaga con «reducir movimiento» (graficos.css).
//   tamano: 'mini' (48 px, cabe en una banda), 'marca' (56 px) o 'estandar' (96 px)
//   tono:   'primario' | 'exito' | 'aviso' | 'atencion' (sin rojo hacia el equipo:
//           quien llama elige; 'atencion' es el rojo de coordinación)
//   centro: lo que se lee dentro (por omisión, el valor); `de`: la escala bajo
//           la cifra (por omisión «de N»; null para no mostrarla).
export const GROSOR_ANILLO_AVANCE = Object.freeze({ mini: 8, marca: 8, estandar: 10 });

export function AnilloAvance({
  valor = 0, total = 0, etiqueta = '', titulo, tamano = 'estandar', tono = 'primario',
  centro, de, ariaLabel, leyenda, className = '',
}) {
  const grosor = GROSOR_ANILLO_AVANCE[tamano] ?? GROSOR_ANILLO_AVANCE.estandar;
  const radio = 50 - grosor / 2;
  const seguro = Math.max(0, Number(valor) || 0);
  const tope = Math.max(0, Number(total) || 0);
  const pct = tope > 0 ? Math.min(100, (seguro / tope) * 100) : 0;
  const frase = ariaLabel ?? (tope > 0
    ? `${titulo ? `${titulo}: ` : ''}${seguro} de ${tope}${etiqueta ? ` ${etiqueta}` : ''}`
    : `${titulo ? `${titulo}: ` : ''}sin datos todavía`);
  const escala = de === undefined ? (tope > 0 ? `de ${tope}` : null) : de;
  return (
    <figure className={`anillo-avance ${className}`.trim()} data-tamano={tamano} data-tono={tono} role="img" aria-label={frase}>
      <span className="anillo-avance-dibujo">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <circle className="anillo-avance-pista" cx="50" cy="50" r={radio} strokeWidth={grosor} />
          {pct > 0 && (
            <circle
              className="anillo-avance-arco"
              cx="50" cy="50" r={radio}
              strokeWidth={grosor}
              pathLength="100"
              strokeDasharray={`${pct} ${100 - pct}`}
              transform="rotate(-90 50 50)"
            />
          )}
        </svg>
        <span className="anillo-avance-centro" aria-hidden="true">
          <strong className="tnum">{centro ?? (tope > 0 ? seguro : '—')}</strong>
          {escala && <small className="tnum">{escala}</small>}
        </span>
      </span>
      {leyenda && <figcaption className="anillo-avance-leyenda" aria-hidden="true">{leyenda}</figcaption>}
    </figure>
  );
}

// Minilínea de tendencia sin ejes (la de Salud de cartera): puntos ya
// calculados en una caja de 94 × 22. El color lo da `--trend-color` del
// contenedor; la lectura va en `label`.
export function MiniLineaTendencia({ puntos, label }) {
  return (
    <svg className="mini-linea-tendencia" viewBox="0 0 94 22" role="img" aria-label={label}>
      <polyline points={puntos} />
    </svg>
  );
}
