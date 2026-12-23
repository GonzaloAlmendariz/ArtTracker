// Las próximas cuatro semanas de una persona: un renglón por proyecto, de
// cuándo a cuándo, y un rombo por entrega. En la tarjeta es solo lectura; en
// su ficha, tocar un renglón abre esa actividad en el plan.
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { cuandoCorto } from '../../lib/chat-panel.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { addDays, contar, diasLaborables, feriadosSet, fmtCorto, lunesDe } from '../../lib/domain.js';
import { columnaDe } from '../../lib/equipo-semanas.js';
import { rutaActividad, rutaProducto } from '../../lib/que-te-toca.js';
import './semanas-persona.css';

export const SEMANAS = 4;
const COLUMNAS = SEMANAS * 5;
const pct = (n) => `${(n / COLUMNAS) * 100}%`;

// Los días que no se trabajan dentro de la ventana, para sombrearlos.
export const feriadosDeSemanas = (data, hoy) => {
  const feriados = feriadosSet(data);
  const inicio = lunesDe(hoy);
  return Array.from({ length: COLUMNAS }, (_, col) => ({ col, dia: addDays(inicio, Math.floor(col / 5) * 7 + (col % 5)) }))
    .filter(({ dia }) => diasLaborables(dia, dia, feriados).length === 0);
};

const detalleDe = ({ actividades, entregas }, hoy) => [
  ...actividades.map((a) => `${a.nombre}, ${fmtCorto(a.inicio)} al ${fmtCorto(a.fin)}`),
  ...entregas.map((e) => `Entrega: ${e.nombre}, ${cuandoCorto(e.fecha, hoy)}`),
];

// El rombo que marca una entrega, junto a su rótulo: ahí se aprende qué es.
export const Rombo = ({ proyecto }) => <i className="sem-entrega sem-entrega--rotulo" style={{ '--sem-tono': colorPintado(proyecto.color) }} aria-hidden="true" />;

function Renglon({ fila, hoy, navegar, sombras }) {
  const { proyecto, tramos, entregas, actividades } = fila;
  const detalle = detalleDe(fila, hoy);
  // Lo que hace ahora en ese proyecto; si aún no empieza, lo primero.
  const actual = actividades.find((a) => a.inicio <= hoy && a.fin >= hoy) ?? actividades[0];
  const abrir = () => navegar(actual ? rutaActividad(proyecto.id, actual.kind, actual.id) : rutaProducto(proyecto.id, entregas[0].id));
  const Etiqueta = navegar ? 'button' : 'span';
  return (
    <Etiqueta
      className="sem-renglon"
      style={{ '--p-color': colorPintado(proyecto.color) }}
      title={[proyecto.nombre, ...detalle].join('\n')}
      {...(navegar ? { type: 'button', onClick: abrir, 'aria-label': `${proyecto.nombre}. ${detalle.join('. ')}` } : {})}
    >
      <span className="sem-nombre">
        <IconoProyecto proyecto={proyecto} size="micro" />
        <span>{proyecto.nombre}</span>
        {navegar && actual && <small>{actual.nombre}</small>}
      </span>
      <span className="sem-pista">
        {sombras.map((s) => <i key={s.dia} className="sem-feriado" style={{ left: pct(s.col), width: pct(1) }} />)}
        {tramos.map((t) => (
          <i key={t.desde} className="sem-barra" data-viene={t.viene ? '' : undefined} data-sigue={t.sigue ? '' : undefined}
            style={{ left: pct(t.desde), width: pct(t.hasta - t.desde + 1) }} />
        ))}
        <i className="sem-hoy" style={{ left: pct(columnaDe(hoy, lunesDe(hoy), 'fin') + 0.5) }} />
        {entregas.map((e) => <i key={e.id} className="sem-entrega" style={{ left: pct(e.columna + 0.5) }} />)}
      </span>
    </Etiqueta>
  );
}

// `linea`: semanasDePersona(). `tope`: cuántos proyectos caben en la tarjeta.
export default function SemanasPersona({ linea, sombras, hoy, navegar = null, tope = Infinity }) {
  const inicio = lunesDe(hoy);
  const hoyCol = columnaDe(hoy, inicio, 'fin');
  const filas = linea.filas.slice(0, tope);
  const resto = linea.filas.length - filas.length;
  if (!filas.length) {
    return <span className="sem-libre">{linea.despues > 0 ? `Libre estas cuatro semanas, ${contar(linea.despues, 'actividad', 'actividades')} más adelante` : 'Libre estas cuatro semanas'}</span>;
  }
  return (
    <span className="sem" data-grande={navegar ? '' : undefined}>
      <span className="sem-eje tnum" aria-hidden="true">
        {/* Al final de la semana "Hoy" se escribe hacia la izquierda, para no pisar al lunes que sigue. */}
        <b data-final={hoyCol >= 3 ? '' : undefined} style={{ left: pct(hoyCol + 0.5) }}>Hoy</b>
        {Array.from({ length: SEMANAS - 1 }, (_, i) => (
          <span key={i} style={{ left: pct((i + 1) * 5) }}>{fmtCorto(addDays(inicio, (i + 1) * 7))}</span>
        ))}
      </span>
      <span className="sem-filas">
        {filas.map((f) => <Renglon key={f.proyecto.id} fila={f} hoy={hoy} navegar={navegar} sombras={sombras} />)}
      </span>
      {resto > 0 && <span className="sem-resto">y {contar(resto, 'proyecto', 'proyectos')} más</span>}
    </span>
  );
}
