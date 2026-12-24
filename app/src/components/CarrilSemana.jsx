// La semana de una persona, de lunes a viernes: cada actividad es un bloque
// sobre sus días, con su nombre dentro, y el proyecto se dice una vez arriba de
// las suyas. Con `onEstado` cada bloque lleva su círculo para marcar avance.
import { useIrA } from '../app/ir-a.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import { addDays, desdeCuandoCuenta, ESTADO_LABEL, esfuerzoDeActividadPersona, fmtCorto, fmtDiaSemana, fmtLargo, lunesDe } from '../lib/domain.js';
import { textoEspera } from '../lib/esperas.js';
import { IconAlerta, IconEnCurso, IconEstadoEspera, IconHecha, IconPendiente } from '../lib/icons.js';
import { SIGUIENTE_ESTADO } from '../lib/mutators.js';
import { rutaActividad, rutaProducto } from '../lib/que-te-toca.js';
import IconoProyecto from './IconoProyecto.jsx';
import { EsfuerzoNivel } from './ui.jsx';
import './carril-semana.css';

const ESTADO_ICON = { pendiente: IconPendiente, en_curso: IconEnCurso, hecha: IconHecha };
const DIAS = [0, 1, 2, 3, 4];

// `dias`: [{ dia, esHoy, feriado, cuenta, nivel }]; cuenta y nivel, opcionales.
export function DiasSemana({ dias, className = '' }) {
  return (
    <div className={`carril-dias ${className}`.trim()}>
      {dias.map((d) => (
        <span key={d.dia} data-hoy={d.esHoy ? '' : undefined} data-paso={d.paso ? '' : undefined} data-nivel={d.nivel}>
          <small>{fmtDiaSemana(d.dia)} <b className="tnum">{Number(d.dia.slice(8))}</b></small>
          {(d.feriado || d.ausente || d.cuenta) && <em className="tnum">{d.feriado ? 'Feriado' : d.ausente ? 'No trabaja' : d.cuenta}</em>}
        </span>
      ))}
    </div>
  );
}

// Qué parte del bloque cae en días que ya pasaron: se pinta más clara.
const parteIda = ({ desde, hasta }, dias) => {
  const idos = dias.filter((d, i) => d.paso && i >= desde && i <= hasta).length;
  return idos ? `${(idos / (hasta - desde + 1)) * 100}%` : undefined;
};

function Actividad({ c, persona, dias, saliendo, onEstado }) {
  const irA = useIrA();
  const { a, kind, proyecto } = c;
  const Icono = ESTADO_ICON[a.estado] ?? IconPendiente;
  const siguiente = SIGUIENTE_ESTADO[a.estado];
  const esfuerzo = esfuerzoDeActividadPersona(a, persona.id);
  const nota = c.enEspera ? textoEspera(a.espera) : c.vencida ? `Debía terminar el ${fmtCorto(c.fin)}` : c.sigue ? `Hasta el ${fmtCorto(c.fin)}` : null;
  const nombre = (
    <button type="button" className="carril-nombre" onClick={() => irA(rutaActividad(proyecto.id, kind, a.id))}
      title={`Abrir en el plan de ${proyecto.nombre}`}
      aria-label={`${a.nombre}, del ${fmtLargo(c.inicio)} al ${fmtLargo(c.fin)}`}>
      <span>{a.nombre}</span>
      {(nota || esfuerzo !== 5) && (
        <small className="tnum">
          {c.enEspera ? <IconEstadoEspera aria-hidden="true" /> : c.vencida && <IconAlerta aria-hidden="true" />}{nota}
          {/* 5 de 10 es lo normal: solo se dice cuando es otro. */}
          {esfuerzo !== 5 && !c.enEspera && <EsfuerzoNivel esfuerzo={esfuerzo} />}
        </small>
      )}
    </button>
  );
  return (
    <li className={`carril-act ${saliendo ? 'is-saliendo' : ''}`} data-estado={a.estado} data-lado={c.lado} data-vencida={c.vencida ? '' : undefined} data-espera={c.enEspera ? '' : undefined}>
      <span className="carril-bloque" data-viene={c.viene ? '' : undefined} data-sigue={c.sigue ? '' : undefined}
        style={{ gridColumn: `${c.desde + 1} / ${c.hasta + 2}`, '--ido': c.vencida ? undefined : parteIda(c, dias) }}>
        {onEstado && (
          <button type="button" className={`estado-btn estado-btn--${a.estado}`}
            title={`${ESTADO_LABEL[a.estado]}. Clic para pasar a ${ESTADO_LABEL[siguiente]}`}
            aria-label={`${a.nombre}: ${ESTADO_LABEL[a.estado]}. Cambiar a ${ESTADO_LABEL[siguiente]}`}
            onClick={(e) => { e.currentTarget.dataset.cambio = ''; onEstado(c, siguiente); }}>
            <Icono aria-hidden="true" />
          </button>
        )}
        {c.lado === 'dentro' && nombre}
      </span>
      {c.lado !== 'dentro' && (
        <span className="carril-afuera" style={{ gridColumn: c.lado === 'despues' ? `${c.hasta + 2} / -1` : `1 / ${c.desde + 1}` }}>{nombre}</span>
      )}
    </li>
  );
}

// Una entrega: el rombo en su día y el nombre al lado que tiene sitio.
function Entrega({ e, proyecto }) {
  const irA = useIrA();
  return (
    <li className="carril-act carril-entrega" data-lado={e.lado}>
      <span className="carril-rombo" style={{ gridColumn: e.columna + 1 }} aria-hidden="true"><i /></span>
      <span className="carril-afuera" style={{ gridColumn: e.lado === 'despues' ? `${e.columna + 2} / -1` : `1 / ${e.columna + 1}` }}>
        <button type="button" className="carril-nombre" onClick={() => irA(rutaProducto(proyecto.id, e.id))} title={`Abrir la entrega de ${proyecto.nombre}`} aria-label={`Entrega: ${e.nombre}, ${fmtLargo(e.fecha)}`}>
          <span>{e.nombre}</span><small>Entrega</small>
        </button>
      </span>
    </li>
  );
}

export default function CarrilSemana({ grupos, persona, dias, onEstado, saliendo }) {
  return (
    <div className="carril" data-marca={onEstado ? '' : undefined}>
      <div className="carril-fondo" aria-hidden="true">
        {DIAS.map((i) => <i key={i} data-hoy={dias[i]?.esHoy ? '' : undefined} data-feriado={dias[i]?.feriado || dias[i]?.ausente ? '' : undefined} />)}
      </div>
      {grupos.map(({ proyecto, carriles, entregas = [] }) => (
        <section key={proyecto.id} style={{ '--p-color': colorPintado(proyecto.color) }} aria-label={proyecto.nombre}>
          <h4><IconoProyecto proyecto={proyecto} size="micro" /> <span>{proyecto.nombre}</span></h4>
          <ul>
            {carriles.map((c) => (
              <Actividad key={`${c.kind}-${c.a.id}`} c={c} persona={persona} dias={dias} onEstado={onEstado} saliendo={saliendo?.(c)} />
            ))}
            {entregas.map((e) => <Entrega key={e.id} e={e} proyecto={proyecto} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

export const diasDe = (lunes, hoy, feriados) => DIAS.map((i) => {
  const dia = addDays(lunes, i);
  return { dia, esHoy: dia === hoy, feriado: feriados.has(dia), paso: Boolean(desdeCuandoCuenta(hoy)) && lunes === lunesDe(hoy) && dia < hoy };
});
// Los días que esa persona no viene se sombrean como un feriado.
export const conAusencias = (dias, ausentes) => (ausentes.size ? dias.map((d) => (ausentes.has(d.dia) ? { ...d, ausente: true } : d)) : dias);
