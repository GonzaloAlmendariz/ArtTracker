// Detalle de lectura de un entregable en el cronograma: se abre al elegir su
// nombre o su rombo (dueño, 1 oct: «no hay una forma amigable de ver este
// compromiso»). Mismo inspector que macros y micros; editar se pide aparte.
import { ReadInspector } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import {
  ESTADO_ENTREGABLE_LABEL, diffDays, entregableCerrado, fmtLargo, responsablesDeEntregable,
} from '../../lib/domain.js';
import { CLASE_ENTREGABLE_LABEL, avancesDe, cicloDe, claseDe, fechaRevision, resumenDeAvances, textoDeProducto } from '../../lib/revision.js';
import { rangoLegible } from '../../lib/selector-fecha.js';
import { origenDe } from '../../lib/cronograma-oficial.js';
import {
  IconBandera, IconCita, IconEditar, IconEntregable, IconHistorial, IconHora, IconJerarquia, IconParticipantes,
} from '../../lib/icons.js';

function plazoDicho(entregable, hoy) {
  if (entregableCerrado(entregable)) return 'Cerrado';
  const dias = diffDays(hoy, entregable.fecha);
  if (dias < 0) return `${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día de atraso' : 'días de atraso'}`;
  if (dias === 0) return 'Vence hoy';
  return dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`;
}

export default function GanttEntregableInspector({
  entregable, proyecto, macros = [], micros = [], responsables = [], bitacora = [], hoy, readOnly = false, conOrigen = false,
  onCerrar, onVerEnLista, onEditar,
}) {
  if (!entregable || !proyecto) return null;
  const micro = entregable.microId ? micros.find((item) => item.id === entregable.microId) ?? null : null;
  const macro = micro
    ? macros.find((item) => item.id === micro.macroId) ?? null
    : entregable.macroId ? macros.find((item) => item.id === entregable.macroId) ?? null : null;
  const etapa = macro?.etapaId ? (proyecto.etapas ?? []).find((item) => item.id === macro.etapaId) ?? null : null;
  const vencido = !entregableCerrado(entregable) && entregable.fecha < hoy;
  const ciclo = cicloDe(entregable);
  const revisionDesde = !entregableCerrado(entregable) && entregable.estado !== 'aprobado' ? fechaRevision(entregable) : null;
  const nombreDe = (id) => responsables.find((persona) => persona.id === id)?.nombre ?? null;
  const aCargo = responsablesDeEntregable(entregable).map(nombreDe).filter(Boolean);
  const encargado = entregable.encargadoEntregaId ? nombreDe(entregable.encargadoEntregaId) : null;

  return (
    <ReadInspector
      className="gantt-inspector"
      ariaLabel={`Detalle de ${entregable.nombre}`}
      eyebrow={<span className="gantt-inspector-kind"><i style={{ background: proyecto.color }} />Entregable</span>}
      title={entregable.nombre}
      closeLabel="Cerrar detalle"
      onClose={onCerrar}
      footer={<>
        <button className="btn-ghost" onClick={onVerEnLista}>Ver en Insumos y entregables</button>
        {!readOnly && <button className="btn-cta" onClick={onEditar}><IconEditar aria-hidden="true" />Editar entregable</button>}
      </>}
    >
      <ProyectoIdentidad proyecto={proyecto} size="micro" className="gantt-inspector-proyecto" />

      <div className="gantt-inspector-summary">
        <span className={`gantt-inspector-state estado-entregable-${entregable.estado}`}>
          <i />{ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado}
        </span>
        {claseDe(entregable) === 'cliente' && <span className="gantt-inspector-state">{CLASE_ENTREGABLE_LABEL.cliente}</span>}
        {vencido && <span className="gantt-inspector-alert"><IconBandera aria-hidden="true" />Fuera de fecha</span>}
      </div>

      <dl className="gantt-inspector-details">
        <div>
          <dt><IconHora aria-hidden="true" />Entrega</dt>
          <dd>
            <strong className="tnum">{rangoLegible(entregable.fecha, entregable.fecha, hoy)}</strong>
            <span>{plazoDicho(entregable, hoy)}{revisionDesde ? `. Tu revisión desde el ${fmtLargo(revisionDesde)}` : ''}</span>
          </dd>
        </div>
        <div>
          <dt><IconJerarquia aria-hidden="true" />Sale de</dt>
          <dd>
            {macro || micro ? <>
              <strong>{micro ? micro.nombre : macro.nombre}</strong>
              <span>{[micro ? `Micro de la macro «${macro?.nombre ?? 'sin macro'}»` : 'Macro', etapa ? `fase «${etapa.nombre}»` : null].filter(Boolean).join(', ')}</span>
            </> : <strong>Sin actividad vinculada</strong>}
          </dd>
        </div>
        <div>
          <dt><IconParticipantes aria-hidden="true" />A cargo</dt>
          <dd>
            <strong>{aCargo.length ? aCargo.join(', ') : 'Sin responsable'}</strong>
            {encargado && <span>Lo entrega {encargado}</span>}
          </dd>
        </div>
        <div>
          <dt><IconEntregable aria-hidden="true" />Revisión</dt>
          <dd>
            <strong>{claseDe(entregable) === 'cliente' ? 'Va al cliente' : 'Interno, para tu revisión'}</strong>
            {!entregableCerrado(entregable) && <span>{textoDeProducto(entregable, hoy)}{ciclo.ronda > 0 ? `, ronda ${ciclo.ronda}` : ''}</span>}
          </dd>
        </div>
        {conOrigen && (() => {
          const origen = origenDe({ bitacora }, entregable, { proyecto, kind: 'entregable' });
          return <div><dt><IconHistorial aria-hidden="true" />Origen</dt><dd><strong>{origen.titulo}</strong><span>{origen.detalle}</span></dd></div>;
        })()}
        {/* Un avance dice qué adelanta; el formal, cuántos avances tuvo. */}
        {entregable.avanceDe && (proyecto.entregables ?? []).some((item) => item.id === entregable.avanceDe) && (
          <div>
            <dt><IconEntregable aria-hidden="true" />Avance de</dt>
            <dd><strong>{proyecto.entregables.find((item) => item.id === entregable.avanceDe).nombre}</strong></dd>
          </div>
        )}
        {avancesDe(proyecto, entregable.id).length > 0 && (
          <div>
            <dt><IconEntregable aria-hidden="true" />Avances</dt>
            <dd>
              <strong>{resumenDeAvances(avancesDe(proyecto, entregable.id), hoy)}</strong>
              <span>{avancesDe(proyecto, entregable.id).map((item) => item.nombre).join(', ')}</span>
            </dd>
          </div>
        )}
      </dl>

      {ciclo.fase === 'comentarios' && ciclo.comentarios && (
        <figure className="gantt-inspector-comentarios">
          <figcaption><IconCita aria-hidden="true" /> Tus comentarios de la ronda {ciclo.ronda}</figcaption>
          <p>{ciclo.comentarios}</p>
        </figure>
      )}
    </ReadInspector>
  );
}
