// Lo que encontró el buscador del Calendario, por fecha: primero lo que viene.
// Va en el panel de la derecha; sin panel (iPad, iPhone), en el lienzo.
import { fmtLargo, hoyISO, parseISO } from '../../lib/domain.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { resultadosPorFecha } from '../../lib/calendario-busqueda.js';
import { IconBuscar, IconSiguiente } from '../../lib/icons.js';
import { DetailPanel, EmptyState } from '../../components/ui.jsx';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export default function ResultadosBusqueda({ data, eventos, consulta, onElegir }) {
  const { proximos, pasados } = resultadosPorFecha(eventos, hoyISO());
  const fila = (evento) => {
    const proyecto = data.proyectos.find((p) => p.id === evento.proyectoId);
    return (
      <button key={evento.id} type="button" className="cal-day-item cal-resultado" style={{ '--event-color': colorPintado(evento.color) }} onClick={() => onElegir(evento)}>
        <i aria-hidden="true" />
        <span>
          <time className="tnum" dateTime={evento.fechaInicio}>{DIAS[parseISO(evento.fechaInicio).getDay()]} {fmtLargo(evento.fechaInicio)}{evento.horaInicio ? `, ${evento.horaInicio}` : ''}</time>
          <strong>{evento.titulo}</strong>
          {(evento.macroNombre || proyecto) && <small>{[evento.macroNombre, proyecto && !evento.titulo.includes(proyecto.nombre) ? proyecto.nombre : null].filter(Boolean).join(', ')}</small>}
        </span>
        <IconSiguiente aria-hidden="true" />
      </button>
    );
  };
  return (
    <DetailPanel className="cal-inspector is-day cal-resultados" eyebrow="Resultados" title={`"${consulta.trim()}"`}>
      {eventos.length ? (
        <div className="cal-day-list">
          {proximos.map(fila)}
          {pasados.length > 0 && <h3 className="micro-label cal-resultados-antes">Anteriores</h3>}
          {pasados.map(fila)}
        </div>
      ) : <EmptyState variant="compact" Icon={IconBuscar} title="Sin resultados" description="Prueba con el nombre de una actividad, un proyecto o una persona." />}
    </DetailPanel>
  );
}
