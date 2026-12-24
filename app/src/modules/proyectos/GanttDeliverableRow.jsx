// Fila de entregable en el lienzo temporal. Contrato de lenguaje visual:
// el entregable ES el rombo — el icono de documento queda en la columna WBS
// como tipo, pero la marca sobre el eje de días es siempre un rombo con tono
// por estado (mismo glifo que la cinta de compromisos al pie).
import { ESTADO_ENTREGABLE_LABEL, estadoEntregableDicho, fechaDeEntrega, fmtCorto, internoTerminado } from '../../lib/domain.js';
import { entregableVencido, textoDeProducto } from '../../lib/revision.js';
import { tramosDeRevision } from '../../lib/recorrido-entregable.js';
import { IconEntregable } from '../../lib/icons.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { MarcaFuera } from './GanttFuera.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';

// Elegir el entregable (su nombre o su rombo) abre su detalle de lectura,
// como una macro o una micro (dueño, 1 oct): editar se pide desde ahí.
// Un tramo del ciclo recortado a los días visibles: de centro a centro de
// día, para que la revisión y la corrección se toquen en el día del cambio.
function tramoVisible(desde, hasta, rango, col) {
  if (!desde || !hasta || !rango || hasta < rango.inicio || desde > rango.fin) return null;
  const ini = col(desde < rango.inicio ? rango.inicio : desde);
  const fin = col(hasta > rango.fin ? rango.fin : hasta);
  return { '--col': ini, '--span': fin - ini };
}

export default function GanttDeliverableRow({
  fila, col, totalDias, hoy, rango = null, vinculada = false, seleccionada = false, onSeleccionar, onResaltar, onLiberar,
}) {
  const delEquipo = Boolean(useStoreOpcional()?.vistaDelEquipo);
  // Sin fecha acordada no hay rombo: la provisional que guarda no se muestra.
  const conFecha = Boolean(fechaDeEntrega(fila));
  const columna = col(fila.fecha);
  const vencido = Boolean(hoy) && entregableVencido(fila, hoy);
  // Con rondas, el ciclo dice en qué va («En tu revisión», «Corrección para
  // el lunes 6 oct»); sin ellas, su estado.
  const ciclo = tramosDeRevision(fila, hoy, { delEquipo });
  const terminado = fila.estado === 'entregado' || internoTerminado(fila);
  const conCiclo = ciclo.tramos.length > 0 && !terminado;
  const estado = vencido
    ? 'Vencido'
    : conCiclo ? textoDeProducto(fila, hoy, { delEquipo }) : estadoEntregableDicho(fila);
  const fecha = conFecha ? fmtCorto(fila.fecha) : 'por definir';
  const alFinal = columna > Math.max(0, totalDias - 11);

  return (
    <div
      className={`gantt-row is-entregable ${ciclo.tramos.length ? 'con-ciclo' : ''} ${fila.esExterno ? 'is-external' : ''} ${terminado ? 'is-entregado' : ''} ${vencido ? 'is-vencida' : ''} ${vinculada ? 'is-linked' : ''} ${seleccionada ? 'is-selected' : ''}`}
      style={{ '--p-color': colorPintado(fila.pColor) }}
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
          aria-label={`Ver detalle del ${delEquipo ? 'producto' : 'entregable'} ${fila.nombre}. ${estado}. Fecha ${fecha}${fila.esExterno && !delEquipo ? '. Entregable sin macro vinculada' : ''}`}
          title={`Ver el detalle de ${fila.nombre}, ${conFecha ? `del ${fecha}` : 'con fecha por definir'}`}
          onClick={(event) => onSeleccionar?.(event.currentTarget)}
        >
          <span className="gantt-deliverable-icon" aria-hidden="true"><IconEntregable /></span>
          {/* Sin sitio para el icono (iPad, iPhone), el rombo dice qué es. */}
          <i className={`gantt-rombo gantt-deliverable-marca ${vencido ? 'is-vencido' : ''}`} data-estado={fila.estado} aria-hidden="true" />
          <span className="gantt-deliverable-label">
            <strong>{fila.nombre}</strong>
            {/* El icono ya dice que es un entregable: la línea de abajo solo
                aparece si añade algo (sin macro, o un estado distinto de
                pendiente), y la fila queda una línea más baja. */}
            {(fila.esExterno || !conFecha || estado !== (ESTADO_ENTREGABLE_LABEL.pendiente ?? 'Pendiente')) && (
              <small><span className="gantt-dato">{delEquipo ? 'Producto' : fila.esExterno ? 'Entregable sin macro' : 'Entregable'}</span>{estado !== (ESTADO_ENTREGABLE_LABEL.pendiente ?? 'Pendiente') && <>{' '}<span className="gantt-dato">{estado}</span></>}{!conFecha && <>{' '}<span className="gantt-dato">Fecha por definir</span></>}</small>
            )}
          </span>
        </button>
      </span>
      <span className="gantt-track">
        {ciclo.tramos.length > 0 && (
          <span className="gantt-ciclo" aria-hidden="true">
            {ciclo.tramos.map((tramo) => {
              const estilo = tramoVisible(tramo.desde, tramo.hasta, rango, col);
              return estilo && (
                <span key={`${tramo.tipo}-${tramo.ronda}`} className="gantt-ciclo-tramo" style={estilo} title={tramo.titulo}
                  data-tipo={tramo.tipo} data-abierto={tramo.abierto || undefined} data-vencido={tramo.vencido || undefined} />
              );
            })}
            {ciclo.marcas.map((marca) => {
              const estilo = tramoVisible(marca.fecha, marca.fecha, rango, col);
              return estilo && (
                <span key={`${marca.tipo}-${marca.ronda}`} className="gantt-ciclo-marca" style={estilo} title={marca.titulo}
                  data-tipo={marca.tipo} data-tarde={marca.tarde || undefined} data-vencido={marca.vencido || undefined}>
                  {/* Cada envío abre una ronda: lleva su número. */}
                  {marca.tipo === 'envio' ? marca.ronda : null}
                </span>
              );
            })}
          </span>
        )}
        {conFecha && <MarcaFuera ini={columna} fin={columna} inicio={fila.fecha} />}
        {conFecha && <span
          className={`gantt-deliverable-event ${alFinal ? 'is-before' : ''}`}
          style={{ '--col': columna }}
        >
          <button
            type="button"
            className={`gantt-rombo gantt-deliverable-node ${vencido ? 'is-vencido' : ''}`}
            data-estado={fila.estado}
            data-gantt-inspector-trigger={`entregable:${fila.proyectoId}:${fila.id}:rombo`}
            aria-label={`Ver detalle del ${delEquipo ? 'producto' : 'entregable'} ${fila.nombre}, del ${fecha}`}
            title={`${fila.nombre}, ${fecha}. ${estado}`}
            onClick={(event) => onSeleccionar?.(event.currentTarget)}
          />
          {/* Junto al rombo, solo cuándo y en qué va: el nombre ya se lee entero
              en la columna de la izquierda de la misma fila (repetirlo aquí lo
              cortaba con «…» y lo metía bajo esa columna). */}
          <span className="gantt-deliverable-event-copy" aria-hidden="true">
            <strong className="tnum">{fecha}</strong>
            {/* «Pendiente» ya se lee en la columna de nombres: junto al rombo
                solo va un estado que pida atención (18 dic). */}
            {estado !== (ESTADO_ENTREGABLE_LABEL.pendiente ?? 'Pendiente') && <small>{estado}</small>}
          </span>
        </span>}
      </span>
    </div>
  );
}
