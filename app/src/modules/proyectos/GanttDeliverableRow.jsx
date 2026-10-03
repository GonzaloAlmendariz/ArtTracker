// Fila de entregable en el lienzo temporal. Contrato de lenguaje visual:
// el entregable ES el rombo — el icono de documento queda en la columna WBS
// como tipo, pero la marca sobre el eje de días es siempre un rombo con tono
// por estado (mismo glifo que la cinta de compromisos al pie).
import { ESTADO_ENTREGABLE_LABEL, fmtCorto } from '../../lib/domain.js';
import { entregableVencido, textoDeProducto } from '../../lib/revision.js';
import { IconEntregable } from '../../lib/icons.js';

// Elegir el entregable (su nombre o su rombo) abre su detalle de lectura,
// como una macro o una micro (dueño, 1 oct): editar se pide desde ahí.
export default function GanttDeliverableRow({
  fila, col, totalDias, hoy, vinculada = false, seleccionada = false, onSeleccionar, onResaltar, onLiberar,
}) {
  const columna = col(fila.fecha);
  const vencido = Boolean(hoy) && entregableVencido(fila, hoy);
  const estado = vencido
    ? 'Fuera de fecha'
    : ESTADO_ENTREGABLE_LABEL[fila.estado] ?? fila.estado ?? 'Pendiente';
  const fecha = fmtCorto(fila.fecha);
  const alFinal = columna > Math.max(0, totalDias - 11);

  return (
    <div
      className={`gantt-row is-entregable ${fila.esExterno ? 'is-external' : ''} ${fila.estado === 'entregado' ? 'is-entregado' : ''} ${vencido ? 'is-vencida' : ''} ${vinculada ? 'is-linked' : ''} ${seleccionada ? 'is-selected' : ''}`}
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
          data-gantt-inspector-trigger={`entregable:${fila.proyectoId}:${fila.id}:label`}
          aria-label={`Ver detalle del entregable ${fila.nombre}. ${estado}. Fecha ${fecha}${fila.esExterno ? '. Entregable sin macro vinculada' : ''}`}
          title={`Ver el detalle de ${fila.nombre}, del ${fecha}`}
          onClick={(event) => onSeleccionar?.(event.currentTarget)}
        >
          <span className="gantt-deliverable-icon" aria-hidden="true"><IconEntregable /></span>
          <span className="gantt-deliverable-label">
            <strong>{fila.nombre}</strong>
            <small><span className="gantt-dato">{fila.esExterno ? 'Entregable sin macro' : 'Entregable'}</span>{' '}<span className="gantt-dato">{estado}</span></small>
          </span>
        </button>
      </span>
      <span className="gantt-track">
        <span
          className={`gantt-deliverable-event ${alFinal ? 'is-before' : ''}`}
          style={{ '--col': columna }}
        >
          <button
            type="button"
            className={`gantt-rombo gantt-deliverable-node ${vencido ? 'is-vencido' : ''}`}
            data-estado={fila.estado}
            data-gantt-inspector-trigger={`entregable:${fila.proyectoId}:${fila.id}:rombo`}
            aria-label={`Ver detalle del entregable ${fila.nombre}, del ${fecha}`}
            title={`${fila.nombre}, ${fecha}. ${estado}`}
            onClick={(event) => onSeleccionar?.(event.currentTarget)}
          />
          {/* Junto al rombo, solo cuándo y en qué va: el nombre ya se lee entero
              en la columna de la izquierda de la misma fila (repetirlo aquí lo
              cortaba con «…» y lo metía bajo esa columna). */}
          <span className="gantt-deliverable-event-copy" aria-hidden="true">
            <strong className="tnum">{fecha}</strong>
            <small>{estado}</small>
          </span>
        </span>
      </span>
    </div>
  );
}
