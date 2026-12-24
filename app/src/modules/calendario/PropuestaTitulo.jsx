// Lo que el título ya dice del día, la hora, cada cuánto se repite, la persona
// y el proyecto, en cápsulas. Se acepta con Tab, Enter o un toque; nada cambia
// solo. Si caben dos días ("martes o jueves"), se elige cuál.
import { feriadosSet, fmtCorto, fmtLargo, esFinDeSemana, parseISO } from '../../lib/domain.js';
import { horaDeMinutos } from '../../lib/calendario-mover.js';
import { leerTituloDeEvento } from '../../lib/evento-escrito.js';
import { DIAS_CORTOS, finPropuesto, primerDiaDeSerie, textoDeRepeticion } from '../../lib/repeticion.js';
import { Capsula } from '../../components/Piezas.jsx';
import { IconCalendario, IconHora, IconProyecto, IconRepetir } from '../../lib/icons.js';

const conDia = (fecha) => `${DIAS_CORTOS[parseISO(fecha).getDay()]} ${fmtLargo(fecha)}`;

// Solo lo que cambiaría algo del formulario; null si no hay nada que proponer.
export function propuestaDeTitulo(form, { hoy, ahora = null, data, responsables, proyectos }) {
  const feriados = feriadosSet(data);
  const leido = leerTituloDeEvento(form.titulo, { hoy, ahora, responsables, proyectos, esHabil: (iso) => !esFinDeSemana(iso) && !feriados.has(iso) });
  if (!leido) return null;
  const cambios = {};
  if (leido.fecha && leido.fecha !== form.fecha) cambios.fecha = leido.fecha;
  if (leido.horaInicio && (leido.horaInicio !== form.horaInicio || leido.horaFin !== form.horaFin)) Object.assign(cambios, { horaInicio: leido.horaInicio, horaFin: leido.horaFin });
  // "Taller 3 horas", sin decir a qué hora: dura eso desde la que está puesta.
  if (leido.duracion && form.horaInicio) {
    const [h, m] = form.horaInicio.split(':').map(Number);
    const horaFin = horaDeMinutos(Math.min(1425, h * 60 + m + leido.duracion));
    if (horaFin !== form.horaFin) cambios.horaFin = horaFin;
  }
  if (leido.recurrencia) {
    const serie = { recurrencia: leido.recurrencia, recurrenciaDias: leido.recurrenciaDias ?? [] };
    const fecha = primerDiaDeSerie({ ...serie, fecha: leido.fecha ?? form.fecha });
    if (fecha !== form.fecha) cambios.fecha = fecha;
    Object.assign(cambios, serie, { recurrenciaHasta: leido.recurrenciaHasta ?? finPropuesto(leido.recurrencia, fecha) });
    // "Visita del 11 al 13" va todo el día, salvo que se diga la hora.
    if (leido.recurrencia === 'diaria' && !leido.horaInicio) Object.assign(cambios, { horaInicio: '', horaFin: '' });
  }
  const nuevos = leido.responsableIds.filter((id) => !form.responsableIds.includes(id));
  if (nuevos.length) cambios.responsableIds = [...form.responsableIds, ...nuevos];
  if (leido.proyectoId && leido.proyectoId !== form.proyectoId) cambios.proyectoId = leido.proyectoId;
  // Aunque la fecha ya coincida, aceptar deja limpio el título.
  if (leido.titulo !== form.titulo.trim()) cambios.titulo = leido.titulo;
  return Object.keys(cambios).length || leido.noExiste ? { cambios, leido, nuevos } : null;
}

export default function PropuestaTitulo({ propuesta, responsables, proyectos, onAceptar }) {
  if (!propuesta) return null;
  const { leido, nuevos, cambios } = propuesta;
  const proyecto = cambios.proyectoId && proyectos.find((p) => p.id === cambios.proyectoId);
  const tramo = cambios.recurrencia === 'diaria';
  const fecha = cambios.recurrencia ? cambios.fecha ?? leido.fecha : leido.fecha;
  const piezas = <>
    {fecha && <Capsula tipo="fecha" Icon={IconCalendario}>{tramo ? `${fmtCorto(fecha)} al ${fmtLargo(cambios.recurrenciaHasta)}` : conDia(fecha)}</Capsula>}
    {leido.horaInicio ? <Capsula tipo="fecha" Icon={IconHora}>{`${leido.horaInicio} a ${leido.horaFin}`}</Capsula>
      : cambios.horaFin && <Capsula tipo="fecha" Icon={IconHora}>{`hasta las ${cambios.horaFin}`}</Capsula>}
    {cambios.recurrencia && !tramo && <Capsula tipo="fecha" Icon={IconRepetir}>{`${textoDeRepeticion({ ...cambios, fecha })}, hasta el ${fmtCorto(cambios.recurrenciaHasta)}`}</Capsula>}
    {nuevos.map((id) => <Capsula key={id} tipo="persona" persona={responsables.find((r) => r.id === id)} />)}
    {proyecto && <Capsula Icon={IconProyecto} proyecto={proyecto}>{proyecto.nombre}</Capsula>}
  </>;
  if (leido.opciones) {
    return (
      <div className="cal-propuesta se-arma" role="group" aria-label="Día del evento">
        {leido.opciones.map((opcion) => <Capsula key={opcion} tipo="fecha" onClick={() => onAceptar({ fecha: opcion })}>{`${DIAS_CORTOS[parseISO(opcion).getDay()]} ${fmtCorto(opcion)}`}</Capsula>)}
        {piezas}
      </div>
    );
  }
  if (!Object.keys(cambios).length) return <p className="cal-propuesta-aviso" role="status">El {leido.noExiste} no existe</p>;
  return (
    <>
      <button type="button" className="cal-propuesta se-arma" onClick={() => onAceptar()}>
        <span className="sr-only">Usar lo que dice el título: </span>
        {piezas}
        <kbd aria-hidden="true"><span className="cal-pista-puntero">Tab</span><span className="cal-pista-tacto">Usar</span></kbd>
      </button>
      {leido.noExiste && <p className="cal-propuesta-aviso" role="status">El {leido.noExiste} no existe</p>}
    </>
  );
}
