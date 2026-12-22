// Detalle de lectura de un entregable en el cronograma: se abre al elegir su
// nombre o su rombo (dueño, 1 oct: «no hay una forma amigable de ver este
// compromiso»). Mismo inspector que macros y micros; editar se pide aparte.
import { colorPintado } from '../../lib/colorProyecto.js';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import RecorridoEntregable from '../../components/RecorridoEntregable.jsx';
import ConversacionEntregable from '../../components/ConversacionEntregable.jsx';
import HistorialVersiones from '../../components/HistorialVersiones.jsx';
import { CaminoEntregable } from '../../components/graficos-trabajo.jsx';
import { caminoDeEntregable } from '../../lib/graficos-trabajo.js';
import { AprobacionFinalEntregable } from '../../components/PasosYAprobacion.jsx';
import { resumenPuntualidad } from '../../lib/recorrido-entregable.js';
import {
  ESTADO_ENTREGABLE_LABEL, entregableCerrado, fmtLargo, responsablesDeEntregable,
} from '../../lib/domain.js';
import {
  CLASE_ENTREGABLE_LABEL, avancesDe, cicloDe, claseDe, fechaRevision, lecturaPlazo, resumenDeAvances, textoDeProducto,
} from '../../lib/revision.js';
import { rangoLegible } from '../../lib/selector-fecha.js';
import { carpetaDeEntregable, versionVigente } from '../../lib/drive-versiones.js';
import { ReadInspector, abrirEnlace } from '../../components/ui.jsx';
import { origenDe } from '../../lib/cronograma-oficial.js';
import {
  IconBandera, IconCalendario, IconEditar, IconEntregable, IconHistorial, IconHora, IconJerarquia, IconParticipantes,
} from '../../lib/icons.js';

import { useStoreOpcional } from '../../lib/store.jsx';

// Sin plazo que corra (en tu revisión) no se dice nada: el estado ya está arriba.
const plazoDicho = (entregable, hoy) => lecturaPlazo(entregable, hoy).texto;

export default function GanttEntregableInspector({
  entregable, proyecto, macros = [], micros = [], responsables = [], bitacora = [], hoy, readOnly = false, conOrigen = false,
  onCerrar, onVerEnLista, onEditar,
}) {
  const delEquipo = Boolean(useStoreOpcional()?.vistaDelEquipo);
  if (!entregable || !proyecto) return null;
  const micro = entregable.microId ? micros.find((item) => item.id === entregable.microId) ?? null : null;
  const macro = micro
    ? macros.find((item) => item.id === micro.macroId) ?? null
    : entregable.macroId ? macros.find((item) => item.id === entregable.macroId) ?? null : null;
  const etapa = macro?.etapaId ? (proyecto.etapas ?? []).find((item) => item.id === macro.etapaId) ?? null : null;
  const vencido = lecturaPlazo(entregable, hoy).vencido;
  const ciclo = cicloDe(entregable);
  const revisionDesde = ciclo.fase === 'elaboracion' && !entregableCerrado(entregable) ? fechaRevision(entregable) : null;
  const nombreDe = (id) => responsables.find((persona) => persona.id === id)?.nombre ?? null;
  const aCargo = responsablesDeEntregable(entregable).map(nombreDe).filter(Boolean);
  const encargado = entregable.encargadoEntregaId ? nombreDe(entregable.encargadoEntregaId) : null;

  return (
    <ReadInspector
      className="gantt-inspector"
      ariaLabel={`Detalle de ${entregable.nombre}`}
      eyebrow={<span className="gantt-inspector-kind"><i style={{ background: colorPintado(proyecto.color) }} />{delEquipo ? 'Producto' : 'Entregable'}</span>}
      title={entregable.nombre}
      lead={entregable.fecha ? <p className={`gantt-inspector-fecha${vencido ? ' is-vencida' : ''}`}>
        <IconCalendario aria-hidden="true" />
        <span>
          <strong className="tnum">Entrega {rangoLegible(entregable.fecha, entregable.fecha, hoy)}</strong>
          {plazoDicho(entregable, hoy) && <small>{plazoDicho(entregable, hoy)}</small>}
        </span>
        {vencido && <span className="gantt-inspector-alert"><IconBandera aria-hidden="true" />Fuera de fecha</span>}
      </p> : null}
      closeLabel="Cerrar detalle"
      onClose={onCerrar}
      footer={<>
        <button className="btn-ghost" onClick={onVerEnLista}>{delEquipo ? 'Ver en Productos' : 'Ver en Entregables'}</button>
        {!readOnly && <button className="btn-cta" onClick={onEditar}><IconEditar aria-hidden="true" />{delEquipo ? 'Editar producto' : 'Editar entregable'}</button>}
      </>}
    >
      <ProyectoIdentidad proyecto={proyecto} size="micro" className="gantt-inspector-proyecto" />

      <div className="gantt-inspector-summary">
        <span className={`gantt-inspector-state estado-entregable-${entregable.estado}`}>
          <i />{ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado}
        </span>
        {claseDe(entregable) === 'cliente' && <span className="gantt-inspector-state">{CLASE_ENTREGABLE_LABEL.cliente}</span>}
      </div>

      <dl className="gantt-inspector-details">
        {(!entregable.fecha || revisionDesde) && (
          <div>
            <dt><IconHora aria-hidden="true" />Entrega</dt>
            <dd>
              {/* La fecha va en la cabecera; aquí, la revisión en curso. */}
              {!entregable.fecha && <strong>Sin fecha</strong>}
              {revisionDesde && <strong>{delEquipo ? 'En revisión de coordinación' : 'Tu revisión'} desde el {fmtLargo(revisionDesde)}</strong>}
            </dd>
          </div>
        )}
        <div>
          <dt><IconJerarquia aria-hidden="true" />Sale de</dt>
          <dd>
            {macro || micro ? <>
              <strong>{micro ? micro.nombre : macro.nombre}</strong>
              <span>{[micro ? `Micro de la macro "${macro?.nombre ?? 'sin macro'}"` : 'Macro', etapa ? `fase "${etapa.nombre}"` : null].filter(Boolean).join(', ')}</span>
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
            <strong>{claseDe(entregable) === 'cliente' ? 'Va al cliente' : (delEquipo ? 'Interno, lo revisa coordinación' : 'Interno, para tu revisión')}</strong>
            {/* El estado ya lo dicen el chip y el recorrido: aquí, si cumplieron. */}
            {ciclo.ronda > 0
              ? <span>{ciclo.ronda === 1 ? '1 versión' : `${ciclo.ronda} versiones`}, {resumenPuntualidad(entregable).toLocaleLowerCase('es')}</span>
              : !entregableCerrado(entregable) && <span>{textoDeProducto(entregable, hoy, { delEquipo })}</span>}
          </dd>
        </div>
        {(() => {
          // Dónde va en Drive y qué versión se envió por última vez (tanda 6).
          const carpeta = carpetaDeEntregable({ macros, micros }, entregable);
          const version = versionVigente(entregable);
          if (carpeta == null && !version) return null;
          return (
            <div>
              <dt><IconEntregable aria-hidden="true" />Archivo</dt>
              <dd>
                {version?.archivo ? (
                  version.archivo.enlace
                    ? <button type="button" className="ficha-link" onClick={() => abrirEnlace(version.archivo.enlace)}>{version.archivo.nombre ?? 'Abrir en Drive'}</button>
                    : <strong>{version.archivo.nombre ?? 'Archivo enviado'}</strong>
                ) : <strong>{carpeta != null ? `Carpeta ${carpeta}` : 'Sin carpeta'}</strong>}
                <span>{[version ? `Versión ${version.n}` : null, version?.archivo && carpeta != null ? `carpeta ${carpeta}` : null].filter(Boolean).join(', ')}</span>
              </dd>
            </div>
          );
        })()}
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

      <AprobacionFinalEntregable proyecto={proyecto} entregable={entregable} readOnly={readOnly} />

      {/* El camino de punta a punta y sus versiones con lo que cambió. */}
      <CaminoEntregable camino={caminoDeEntregable({ macros, micros }, entregable, hoy)} nombre={entregable.nombre} className="gantt-inspector-camino" />
      <HistorialVersiones proyectoId={proyecto.id} entregable={entregable} hoy={hoy} nombreDe={nombreDe} soloLectura />
      {/* El ciclo de revisión, paso a paso: lo mismo que el carril de su fila. */}
      {(ciclo.ronda > 0 || (entregable.transiciones ?? []).length > 0) && (
        <RecorridoEntregable entregable={entregable} hoy={hoy} nombreDe={nombreDe} compacto className="gantt-inspector-recorrido" delEquipo={delEquipo} />
      )}
      {/* La conversación, solo para leer: se escribe desde Entregables. */}
      <ConversacionEntregable proyectoId={proyecto.id} entregable={entregable} hoy={hoy} nombreDe={nombreDe} soloLectura />
    </ReadInspector>
  );
}
