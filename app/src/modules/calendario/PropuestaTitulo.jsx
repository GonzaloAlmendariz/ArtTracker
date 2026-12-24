// Lo que el título ya dice del día, la hora, cada cuánto se repite, la persona
// y el proyecto, en cápsulas. Se acepta con Tab, Enter o un toque; nada cambia
// solo. Si caben dos días ("martes o jueves"), se elige cuál.
import { fmtCorto, fmtLargo, parseISO } from '../../lib/domain.js';
import { DIAS_CORTOS, textoDeRepeticion } from '../../lib/repeticion.js';
import { Capsula } from '../../components/Piezas.jsx';
import { IconCalendario, IconHora, IconProyecto, IconRepetir } from '../../lib/icons.js';

const conDia = (fecha) => `${DIAS_CORTOS[parseISO(fecha).getDay()]} ${fmtLargo(fecha)}`;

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
