// Fila de una serie en el lienzo temporal: lo que se repite (el reporte de
// cada semana) va en una sola fila, con una marca por fecha. Cada marca es la
// micro de ese día; si tiene entregable, lleva su rombo con el tono de su
// estado. Elegir una marca abre esa entrega en el detalle.
import { ESTADO_ENTREGABLE_LABEL, ESTADO_LABEL, fmtCorto } from '../../lib/domain.js';
import { IconRepetir } from '../../lib/icons.js';
import { estaVencida } from '../../lib/estado-actividad.js';
import { MarcaFuera } from './GanttFuera.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';

export default function GanttSerieRow({ fila, col, hoy, rango = null, seleccionadaId = null, onSeleccionar }) {
  // Solo se dibujan las entregas dentro del periodo visible: las de fuera
  // caían todas en el primer o último día y se apilaban (qa:choques). Las que
  // quedan antes o después se resumen en una marca en el borde.
  const fuera = (iso) => Boolean(rango) && (iso < rango.inicio ? 'antes' : iso > rango.fin ? 'despues' : null);
  const visibles = fila.entregas.filter(({ micro }) => !fuera(micro.inicio));
  const antes = fila.entregas.filter(({ micro }) => fuera(micro.inicio) === 'antes');
  const despues = fila.entregas.filter(({ micro }) => fuera(micro.inicio) === 'despues');
  const hechas = fila.entregas.filter(({ micro }) => micro.estado === 'hecha').length;
  const siguiente = fila.entregas.find(({ micro }) => micro.estado !== 'hecha') ?? fila.entregas.at(-1);
  return (
    <div className={`gantt-row is-serie ${fila.entregas.some(({ micro }) => micro.id === seleccionadaId) ? 'is-selected' : ''}`} style={{ '--p-color': colorPintado(fila.pColor) }}>
      <div className="gantt-label">
        <span className="gantt-indent" aria-hidden="true" />
        <span className="gantt-wbs tnum">{fila.wbs}</span>
        <i className={`gantt-status estado-${fila.estado}`} role="img" aria-label={ESTADO_LABEL[fila.estado] ?? fila.estado} title={ESTADO_LABEL[fila.estado] ?? fila.estado} />
        {/* El nombre arriba y, debajo, cada cuánto y cuántas van hechas. */}
        <button type="button" className="gantt-label-text es-clic gantt-serie-nombre"
          title={`${fila.nombre}: ${fila.frecuencia}, ${hechas} de ${fila.entregas.length} ${fila.entregas.length === 1 ? 'hecha' : 'hechas'}. Ver la próxima entrega`}
          onClick={(event) => onSeleccionar?.(siguiente.micro, event.currentTarget)}>
          <IconRepetir aria-hidden="true" />
          <span className="gantt-serie-copia">
            <strong>{fila.base}</strong>
            <small className="tnum">{fila.frecuencia}, {hechas} de {fila.entregas.length} {fila.entregas.length === 1 ? 'hecha' : 'hechas'}</small>
          </span>
        </button>
      </div>
      <div className="gantt-track">
        {visibles.length > 0 && (
          <MarcaFuera ini={col(visibles[0].micro.inicio)} fin={col(visibles.at(-1).micro.inicio)}
            inicio={visibles[0].micro.inicio} hasta={visibles.at(-1).micro.inicio} />
        )}
        {/* Las marcas de borde van antes y debajo (z-index 1): una entrega
            visible junto al borde queda encima y se sigue pudiendo tocar. */}
        {[['antes', antes, rango?.inicio], ['despues', despues, rango?.fin]].map(([lado, grupo, borde]) => grupo.length > 0 && (
          <button key={lado} type="button" className={`gantt-serie-borde is-${lado}`}
            style={{ '--col': col(borde) }}
            title={`${grupo.length} ${grupo.length === 1 ? 'entrega' : 'entregas'} ${lado === 'antes' ? 'antes' : 'después'} de este periodo: ${grupo.map(({ micro }) => fmtCorto(micro.inicio)).join(', ')}`}
            aria-label={`${grupo.length} ${grupo.length === 1 ? 'entrega' : 'entregas'} ${lado === 'antes' ? 'antes' : 'después'} de este periodo. Abrir la ${lado === 'antes' ? 'última' : 'primera'}`}
            onClick={(event) => onSeleccionar?.((lado === 'antes' ? grupo.at(-1) : grupo[0]).micro, event.currentTarget)}>
            <span className="tnum">{lado === 'antes' ? `‹ ${grupo.length}` : `${grupo.length} ›`}</span>
          </button>
        ))}
        {visibles.map(({ micro, entregable }) => {
          const vencida = estaVencida(micro, micro.fin, hoy);
          const estado = entregable
            ? (ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado)
            : (ESTADO_LABEL[micro.estado] ?? micro.estado);
          return (
            <button key={micro.id} type="button"
              className={`gantt-serie-marca ${micro.id === seleccionadaId ? 'is-selected' : ''}`}
              style={{ '--col': col(micro.inicio) }}
              data-estado={micro.estado}
              title={`${micro.nombre}. ${fmtCorto(micro.inicio)}. ${vencida ? 'Vencida' : estado}`}
              aria-label={`${micro.nombre}, ${fmtCorto(micro.inicio)}. ${vencida ? 'Vencida' : estado}. Abrir el detalle`}
              onClick={(event) => onSeleccionar?.(micro, event.currentTarget)}>
              {entregable
                ? <i className={`gantt-rombo ${vencida ? 'is-vencido' : ''}`} data-estado={entregable.estado} aria-hidden="true" />
                : <i className="gantt-serie-punto" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
