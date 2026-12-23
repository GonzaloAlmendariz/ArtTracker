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
  ESTADO_ENTREGABLE_LABEL, entregableCerrado, fechaDeEntrega, feriadosSet, fmtLargo, responsablesDeEntregable,
} from '../../lib/domain.js';
import {
  avancesDe, cicloDe, claseDe, fechaRevision, lecturaPlazo, resumenDeAvances, textoDeProducto,
} from '../../lib/revision.js';
import { rangoLegible } from '../../lib/selector-fecha.js';
import { carpetaDeEntregable, versionVigente } from '../../lib/drive-versiones.js';
import { Avatar, ReadInspector, abrirEnlace } from '../../components/ui.jsx';
import { origenDe } from '../../lib/cronograma-oficial.js';
import {
  IconAprobado, IconArchivo, IconBandera, IconCalendario, IconEditar, IconEntregable, IconHistorial, IconHora, IconJerarquia, IconParticipantes,
} from '../../lib/icons.js';

import { useStoreOpcional } from '../../lib/store.jsx';

// Sin plazo que corra (en tu revisión) no se dice nada: el estado ya está arriba.
const plazoDicho = (entregable, hoy) => lecturaPlazo(entregable, hoy).texto;

export default function GanttEntregableInspector({
  entregable, proyecto, macros = [], micros = [], responsables = [], bitacora = [], hoy, readOnly = false, conOrigen = false,
  onCerrar, onVerEnLista, onEditar,
}) {
  const store = useStoreOpcional();
  const delEquipo = Boolean(store?.vistaDelEquipo);
  if (!entregable || !proyecto) return null;
  const micro = entregable.microId ? micros.find((item) => item.id === entregable.microId) ?? null : null;
  const macro = micro
    ? macros.find((item) => item.id === micro.macroId) ?? null
    : entregable.macroId ? macros.find((item) => item.id === entregable.macroId) ?? null : null;
  const etapa = macro?.etapaId ? (proyecto.etapas ?? []).find((item) => item.id === macro.etapaId) ?? null : null;
  const vencido = lecturaPlazo(entregable, hoy).vencido;
  const ciclo = cicloDe(entregable);
  const revisionDesde = ciclo.fase === 'elaboracion' && !entregableCerrado(entregable) ? fechaRevision(entregable, feriadosSet(store?.data)) : null;
  const nombreDe = (id) => responsables.find((persona) => persona.id === id)?.nombre ?? null;
  const aCargo = responsablesDeEntregable(entregable).map((id) => responsables.find((persona) => persona.id === id)).filter(Boolean);
  const encargado = entregable.encargadoEntregaId ? nombreDe(entregable.encargadoEntregaId) : null;
  const camino = caminoDeEntregable({ macros, micros }, entregable, hoy);
  const conCamino = Boolean(camino?.tramos.length);
  const conRecorrido = ciclo.ronda > 0 || (entregable.transiciones ?? []).length > 0;

  return (
    <ReadInspector
      className="gantt-inspector"
      ariaLabel={`Detalle de ${entregable.nombre}`}
      eyebrow={<span className="gantt-inspector-cabeza">
        <span className="gantt-inspector-kind"><i style={{ background: colorPintado(proyecto.color) }} />{delEquipo ? 'Producto' : 'Entregable'}</span>
        <span className={`gantt-inspector-state estado-entregable-${entregable.estado}`}>
          <i />{ESTADO_ENTREGABLE_LABEL[entregable.estado] ?? entregable.estado}
        </span>
      </span>}
      title={entregable.nombre}
      lead={fechaDeEntrega(entregable) ? <p className={`gantt-inspector-fecha${vencido ? ' is-vencida' : ''}`}>
        <IconCalendario aria-hidden="true" />
        <span>
          <strong className="tnum">Entrega: {rangoLegible(entregable.fecha, entregable.fecha, hoy).toLocaleLowerCase('es')}</strong>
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

      <dl className="gantt-inspector-details">
        {(!fechaDeEntrega(entregable) || revisionDesde) && (
          <div>
            <dt><IconHora aria-hidden="true" />Entrega</dt>
            <dd>
              {/* La fecha va en la cabecera; aquí, la revisión en curso. */}
              {!fechaDeEntrega(entregable) && <strong>Por definir</strong>}
              {revisionDesde && <strong>{delEquipo ? 'En revisión de coordinación' : 'Tu revisión'} desde el {fmtLargo(revisionDesde)}</strong>}
            </dd>
          </div>
        )}
        <div>
          <dt><IconJerarquia aria-hidden="true" />{micro ? 'Micro' : macro ? 'Macro' : 'Actividad'}</dt>
          <dd>
            {macro || micro ? <>
              <strong>{micro ? micro.nombre : macro.nombre}</strong>
              {micro && <span>{macro ? `Macro: ${macro.nombre}` : 'Sin macro'}</span>}
              {etapa && <span>Fase: {etapa.nombre}</span>}
            </> : <strong>Sin vincular</strong>}
          </dd>
        </div>
        <div>
          <dt><IconParticipantes aria-hidden="true" />A cargo</dt>
          <dd>
            {aCargo.length
              ? aCargo.map((persona) => <span key={persona.id} className="gantt-inspector-person"><Avatar resp={persona} /><strong>{persona.nombre}</strong></span>)
              : <strong>Sin responsable</strong>}
            {encargado && <span>Lo entrega {encargado}</span>}
          </dd>
        </div>
        <div>
          <dt><IconAprobado aria-hidden="true" />Revisión</dt>
          <dd>
            <strong>{claseDe(entregable) === 'cliente' ? 'Va al cliente' : (delEquipo ? 'Interno, lo revisa coordinación' : 'Interno, para tu revisión')}</strong>
            {/* El estado ya lo dicen el chip y el recorrido: aquí, si cumplieron. */}
            {ciclo.ronda > 0
              ? <span>{ciclo.ronda === 1 ? '1 versión' : `${ciclo.ronda} versiones`}, {resumenPuntualidad(entregable).toLocaleLowerCase('es')}</span>
              : !entregableCerrado(entregable) && <span>{textoDeProducto(entregable, hoy, { delEquipo })}</span>}
          </dd>
        </div>
        {(() => {
          // Dónde va en Drive (tanda 6). Los archivos subidos por la app salen en
          // Versiones: sin carpeta ni archivo de Drive, esta fila no dice nada.
          const carpeta = carpetaDeEntregable({ macros, micros }, entregable);
          const version = versionVigente(entregable);
          if (carpeta == null && !version?.archivo) return null;
          return (
            <div>
              <dt><IconArchivo aria-hidden="true" />Archivo</dt>
              <dd>
                {version?.archivo ? (
                  version.archivo.enlace
                    ? <button type="button" className="ficha-link" onClick={() => abrirEnlace(version.archivo.enlace)}>{version.archivo.nombre ?? 'Abrir en Drive'}</button>
                    : <strong>{version.archivo.nombre ?? 'Archivo enviado'}</strong>
                ) : <strong>Carpeta {carpeta}</strong>}
                {version?.archivo && <span>{[`Versión ${version.n}`, carpeta != null ? `carpeta ${carpeta}` : null].filter(Boolean).join(', ')}</span>}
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

      <HistorialVersiones proyectoId={proyecto.id} entregable={entregable} hoy={hoy} nombreDe={nombreDe} soloLectura className="gantt-inspector-parte" />
      {/* La conversación, solo para leer: se escribe desde Entregables. */}
      <ConversacionEntregable proyectoId={proyecto.id} entregable={entregable} hoy={hoy} nombreDe={nombreDe} soloLectura className="gantt-inspector-parte" />
      {/* Lo que ya pasó se abre cuando hace falta, como en Entregables. */}
      {(conCamino || conRecorrido) && (
        <details key={entregable.id} className="gantt-inspector-parte gantt-inspector-mas">
          <summary>Historial y tiempos</summary>
          <div>
            {conCamino && <CaminoEntregable camino={camino} nombre={entregable.nombre} />}
            {conRecorrido && <RecorridoEntregable entregable={entregable} hoy={hoy} nombreDe={nombreDe} compacto delEquipo={delEquipo} />}
          </div>
        </details>
      )}
    </ReadInspector>
  );
}
