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
export default function LineaProyecto({ linea, ventana, hoy, color, orden = 0 }) {
  // Lo atrasado que quedó antes de lo que se ve: una marca en el borde.
  const antes = [
    ...linea.tramos.filter((t) => t.estado === 'atrasada' && t.fin < ventana.desde).map((t) => `${t.nombre}: vencida el ${fmtCorto(t.fin)}`),
    ...linea.entregas.filter((e) => e.estado === 'atrasada' && e.fecha < ventana.desde).map((e) => `${e.nombre}: vencida el ${fmtCorto(e.fecha)}`),
  ];
  return (
    <span className="linea" style={{ '--linea-color': colorPintado(color ?? 'var(--primary)'), '--linea-orden': orden }}>
      <span className="sr-only">{lineaEnTexto(linea)}</span>
      <span className="linea-pista" aria-hidden="true">
        {ventana.meses.filter((m) => m.empieza).map((m) => <i key={m.dia} className="linea-mes" style={{ left: `${lugarEn(ventana, m.dia)}%` }} />)}
        {linea.inicio && linea.fin && <i className="linea-base" style={caja(ventana, linea.inicio, linea.fin)} />}
        {hoy <= ventana.hasta && <span className="linea-hoy" style={{ left: `${lugarEn(ventana, hoy)}%` }} />}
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
