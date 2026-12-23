// Lo que el título ya dice del día, la hora, la persona y el proyecto, en
// cápsulas. Se acepta con Tab, Enter o un toque; nada cambia solo.
import { fmtLargo, parseISO } from '../../lib/domain.js';
import { leerTituloDeEvento } from '../../lib/evento-escrito.js';
import { Capsula } from '../../components/Piezas.jsx';
import { IconCalendario, IconHora, IconProyecto } from '../../lib/icons.js';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

// Solo lo que cambiaría algo del formulario; null si no hay nada que proponer.
export function propuestaDeTitulo(form, { hoy, responsables, proyectos }) {
  const leido = leerTituloDeEvento(form.titulo, { hoy, responsables, proyectos });
  if (!leido) return null;
  const cambios = {};
  if (leido.fecha && leido.fecha !== form.fecha) cambios.fecha = leido.fecha;
  if (leido.horaInicio && (leido.horaInicio !== form.horaInicio || leido.horaFin !== form.horaFin)) Object.assign(cambios, { horaInicio: leido.horaInicio, horaFin: leido.horaFin });
  const nuevos = leido.responsableIds.filter((id) => !form.responsableIds.includes(id));
  if (nuevos.length) cambios.responsableIds = [...form.responsableIds, ...nuevos];
  if (leido.proyectoId && leido.proyectoId !== form.proyectoId) cambios.proyectoId = leido.proyectoId;
  // Aunque la fecha ya coincida, aceptar deja limpio el título.
  if (leido.titulo !== form.titulo.trim()) cambios.titulo = leido.titulo;
  return Object.keys(cambios).length ? { cambios, leido, nuevos } : null;
}

export default function PropuestaTitulo({ propuesta, responsables, proyectos, onAceptar }) {
  if (!propuesta) return null;
  const { leido, nuevos, cambios } = propuesta;
  const proyecto = cambios.proyectoId && proyectos.find((p) => p.id === cambios.proyectoId);
  return (
    <button type="button" className="cal-propuesta se-arma" onClick={onAceptar}>
      <span className="sr-only">Usar lo que dice el título: </span>
      {leido.fecha && <Capsula tipo="fecha" Icon={IconCalendario}>{`${DIAS[parseISO(leido.fecha).getDay()]} ${fmtLargo(leido.fecha)}`}</Capsula>}
      {leido.horaInicio && <Capsula tipo="fecha" Icon={IconHora}>{`${leido.horaInicio} a ${leido.horaFin}`}</Capsula>}
      {nuevos.map((id) => <Capsula key={id} tipo="persona" persona={responsables.find((r) => r.id === id)} />)}
      {proyecto && <Capsula Icon={IconProyecto} proyecto={proyecto}>{proyecto.nombre}</Capsula>}
      <kbd aria-hidden="true"><span className="cal-pista-puntero">Tab</span><span className="cal-pista-tacto">Usar</span></kbd>
    </button>
  );
}
