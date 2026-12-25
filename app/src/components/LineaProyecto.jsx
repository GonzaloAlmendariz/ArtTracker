// El plan de un proyecto en una línea: barras de trabajo, rombos de entrega y
// el día de hoy, en la escala que comparten todas las filas a la vista. Es la
// misma lectura del plan que acompaña a las notas (dueño, 22 dic 2026).
import { colorPintado } from '../lib/colorProyecto.js';
import { addDays, fmtCorto } from '../lib/domain.js';
import { lineaEnTexto, lugarEn } from '../lib/linea-proyecto.js';
import './linea-proyecto.css';

const caja = (ventana, inicio, fin) => {
  const a = lugarEn(ventana, inicio);
  return { left: `${a}%`, width: `${Math.max(lugarEn(ventana, addDays(fin, 1)) - a, 0)}%` };
};
// Lo que corre hoy se dibuja encima de lo que viene.
const CAPA = { hecha: 0, 'por-venir': 1, atrasada: 2, 'en-curso': 3 };

// Los meses, cada uno al centro de su tramo; "Hoy" va en su día y tapa al mes
// que choca con él.
export function EjeLinea({ ventana, hoy }) {
  const xHoy = lugarEn(ventana, hoy);
  const conHoy = hoy <= ventana.hasta;
  return (
    <span className="linea-eje" aria-hidden="true">
      {ventana.meses.map((m) => {
        const x = lugarEn(ventana, m.desde) + (m.dias / ventana.total) * 50;
        return (conHoy && Math.abs(x - xHoy) < 14) || m.dias / ventana.total < 0.1 ? null : <span key={m.dia} style={{ left: `${x}%` }}>{m.etiqueta}</span>;
      })}
      {conHoy && <b style={{ left: `${xHoy}%` }}>Hoy</b>}
    </span>
  );
}

function Entregas({ ventana, entregas }) {
  return entregas.map((e) => (
    <i key={e.id} className="linea-entrega" data-estado={e.estado} title={`${e.nombre}: ${fmtCorto(e.fecha)}`}
      style={{ left: `${lugarEn(ventana, addDays(e.fecha, 1))}%` }} />
  ));
}

// `tramos` y `entregas` se pueden pasar sueltos para dibujar una sola
// actividad en su fila (Resumen del proyecto).
// `era`: dónde estaba la barra, para comparar ({ inicio, fin }).
export default function LineaProyecto({ linea, ventana, hoy, color, orden = 0, era = null }) {
  // Lo atrasado que quedó antes de lo que se ve: una marca en el borde.
  const antes = [
    ...linea.tramos.filter((t) => t.estado === 'atrasada' && t.fin < ventana.desde).map((t) => `${t.nombre}: vencida el ${fmtCorto(t.fin)}`),
    ...linea.entregas.filter((e) => e.estado === 'atrasada' && e.fecha < ventana.desde).map((e) => `${e.nombre}: vencida el ${fmtCorto(e.fecha)}`),
  ];
  return (
    <span className="linea" style={{ '--linea-color': colorPintado(color ?? 'var(--primary)'), '--linea-guardado': colorPintado(color ?? 'var(--primary)'), '--linea-orden': orden }}>
      <span className="sr-only">{lineaEnTexto(linea)}</span>
      <span className="linea-pista" aria-hidden="true">
        {ventana.meses.filter((m) => m.empieza).map((m) => <i key={m.dia} className="linea-mes" style={{ left: `${lugarEn(ventana, m.dia)}%` }} />)}
        {linea.inicio && linea.fin && <i className="linea-base" style={caja(ventana, linea.inicio, linea.fin)} />}
        {hoy <= ventana.hasta && <span className="linea-hoy" style={{ left: `${lugarEn(ventana, hoy)}%` }} />}
        {era && era.fin >= ventana.desde && <i className="linea-era" title={`Antes: ${fmtCorto(era.inicio)} a ${fmtCorto(era.fin)}`} style={caja(ventana, era.inicio, era.fin)} />}
        {[...linea.tramos].sort((a, b) => CAPA[a.estado] - CAPA[b.estado]).map((t) => (
          t.fin < ventana.desde ? null : (
            <i key={t.id} className="linea-tramo" data-estado={t.estado} data-sigue={t.inicio < ventana.desde || undefined}
              title={`${t.nombre}: ${fmtCorto(t.inicio)} a ${fmtCorto(t.fin)}`} style={caja(ventana, t.inicio, t.fin)} />
          )
        ))}
        {linea.final && linea.final >= ventana.desde && linea.final <= ventana.hasta && (
          <i className="linea-final" title={`Fecha final: ${fmtCorto(linea.final)}`} style={{ left: `${lugarEn(ventana, addDays(linea.final, 1))}%` }} />
        )}
        {antes.length > 0 && <i className="linea-antes" title={antes.join('\n')} />}
        <Entregas ventana={ventana} entregas={linea.entregas.filter((e) => e.fecha >= ventana.desde)} />
      </span>
    </span>
  );
}

// La misma escala para una lista de proyectos: una sola barra de principio a
// fin y solo la próxima entrega, con su fecha escrita. La barra lleva un solo
// tono: más oscura hasta hoy se leía como avance. Con todas las
// actividades y entregas encimadas costaba entenderla (dueño, 23 dic 2026).
export function LineaResumida({ linea, ventana, hoy, color }) {
  const entrega = linea.siguiente;
  const vencida = entrega?.estado === 'atrasada';
  const x = entrega ? lugarEn(ventana, addDays(entrega.fecha, 1)) : 0;
  const sePasa = linea.final && linea.fin > linea.final;
  const finEnPlazo = sePasa ? linea.final : linea.fin;
  const conBarra = linea.inicio && linea.inicio < linea.fin;
  const sigue = linea.inicio < ventana.desde || undefined;
  return (
    <span className="linea linea-resumida" data-con-entrega={entrega ? '' : undefined} style={{ '--linea-color': colorPintado(color ?? 'var(--primary)'), '--linea-guardado': colorPintado(color ?? 'var(--primary)') }}>
      <span className="linea-pista" aria-hidden="true">
        {ventana.meses.filter((m) => m.empieza).map((m) => <i key={m.dia} className="linea-mes" style={{ left: `${lugarEn(ventana, m.dia)}%` }} />)}
        <span className="linea-hoy" style={{ left: `${lugarEn(ventana, hoy)}%` }} />
        {conBarra && <i className="linea-plazo" data-sigue={sigue} style={caja(ventana, linea.inicio, finEnPlazo)} />}
        {sePasa && <i className="linea-exceso" title={`El plan termina el ${fmtCorto(linea.fin)}`} style={caja(ventana, addDays(linea.final, 1), linea.fin)} />}
        {linea.final && linea.final <= ventana.hasta && linea.final >= ventana.desde && (
          <i className="linea-final" title={`Fecha final: ${fmtCorto(linea.final)}`} style={{ left: `${lugarEn(ventana, addDays(linea.final, 1))}%` }} />
        )}
        {entrega && <i className="linea-entrega" data-estado={entrega.estado} title={entrega.nombre} style={{ left: `clamp(var(--space-2), ${x}%, calc(100% - var(--space-2)))` }} />}
      </span>
      {entrega && (
        <span className="linea-rotulo tnum" data-vencida={vencida || undefined}
          style={x > 50 ? { right: `${100 - x}%` } : { left: `${x}%`, marginLeft: x < 8 ? 0 : undefined }}>
          {vencida ? 'Entrega vencida el ' : 'Entrega el '}{fmtCorto(entrega.fecha)}
        </span>
      )}
      <span className="sr-only">{lineaEnTexto(linea)}</span>
    </span>
  );
}
