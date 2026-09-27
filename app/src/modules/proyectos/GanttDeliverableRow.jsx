// Fila de entregable en el lienzo temporal. Contrato de lenguaje visual:
// el entregable ES el rombo — el icono de documento queda en la columna WBS
// como tipo, pero la marca sobre el eje de días es siempre un rombo con tono
// por estado (mismo glifo que la cinta de compromisos al pie).
import { ESTADO_ENTREGABLE_LABEL, fmtCorto } from '../../lib/domain.js';
import { IconEntregable } from '../../lib/icons.js';

export default function GanttDeliverableRow({
  fila, col, totalDias, hoy, vinculada = false, onAbrir, onResaltar, onLiberar,
}) {
  const columna = col(fila.fecha);
  const vencido = fila.estado !== 'entregado' && Boolean(hoy) && fila.fecha < hoy;
  const estado = vencido
    ? 'Fuera de fecha'
    : ESTADO_ENTREGABLE_LABEL[fila.estado] ?? fila.estado ?? 'Pendiente';
  const fecha = fmtCorto(fila.fecha);
  const alFinal = columna > Math.max(0, totalDias - 11);

  return (
    <div
      className={`gantt-row is-entregable ${fila.esExterno ? 'is-external' : ''} ${fila.estado === 'entregado' ? 'is-entregado' : ''} ${vencido ? 'is-vencida' : ''} ${vinculada ? 'is-linked' : ''}`}
      style={{ '--p-color': fila.pColor }}
      onMouseEnter={onResaltar}
      onMouseLeave={onLiberar}
      onFocus={onResaltar}
      onBlur={onLiberar}
    >
      <span className="gantt-label">
        <span className="gantt-indent is-output" aria-hidden="true" />
        <span className="gantt-wbs tnum">{fila.wbs}</span>
        <button
          type="button"
          className="gantt-deliverable-action"
          aria-label={`Abrir entregable ${fila.nombre}. ${estado}. Fecha ${fecha}${fila.esExterno ? '. Entregable sin macro vinculada' : ''}`}
          title={`Abrir el entregable ${fila.nombre}, del ${fecha}`}
          onClick={onAbrir}
        >
          <span className="gantt-deliverable-icon" aria-hidden="true"><IconEntregable /></span>
          <span className="gantt-deliverable-label">
            <strong>{fila.nombre}</strong>
            <small><span className="gantt-pieza">{fila.esExterno ? 'Entregable sin macro' : 'Entregable'}</span>{' '}<span className="gantt-pieza">{estado}</span></small>
          </span>
        </button>
      </span>
      <span className="gantt-track">
        <span
          className={`gantt-deliverable-event ${alFinal ? 'is-before' : ''}`}
          style={{ '--col': columna }}
          aria-hidden="true"
        >
          <span
            className={`gantt-rombo gantt-deliverable-node ${vencido ? 'is-vencido' : ''}`}
            data-estado={fila.estado}
          />
          <span className="gantt-deliverable-event-copy">
            <strong>{fila.nombre}</strong>
            <small><span className="gantt-pieza">{fecha}</span>{' '}<span className="gantt-pieza">{estado}</span></small>
          </span>
        </span>
      </span>
    </div>
  );
}
