import { colorPintado } from '../../lib/colorProyecto.js';
import { Selector } from '@astryxdesign/core/Selector';
import { Avatar, ReadInspector } from '../../components/ui.jsx';
import { renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import { addDays, contar, diasLaborables, ESTADO_LABEL, fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { entregableCerrado, entregableNoAplica, estadoEntregableDicho } from '../../lib/domain.js';
import { rangoLegible, relativo } from '../../lib/selector-fecha.js';
import {
  IconBandera, IconCalendario, IconDependencia, IconEditar, IconHistorial,
  IconEstadoEspera, IconHora, IconJerarquia, IconParticipantes, IconProyecto, IconEntregable,
} from '../../lib/icons.js';
import EsperaDeActividad, { rotuloDeEspera } from '../../components/EsperaDeActividad.jsx';
import { MarcaEstado } from '../../components/Estado.jsx';
import { estadoDeTarea } from '../../lib/que-te-toca.js';
import { estadoDeActividad } from '../../lib/estado-actividad.js';
import { AccionesDeTarea } from '../../components/TareaDelEquipo.jsx';
import PasosDelEquipo from '../../components/PasosDelEquipo.jsx';
import { useIrA } from '../../app/ir-a.jsx';
import { leerRealizacionActividad } from '../../lib/activity-completion.js';
import ActivityCompletionControl from './ActivityCompletionControl.jsx';
import HistorialActividad from '../../components/HistorialActividad.jsx';
import { EsperaAprobacionActividad, InstruccionesActividad, PasosActividad } from '../../components/PasosYAprobacion.jsx';
import { diaDelRegistro } from '../../lib/momento-dia.js';
import { origenDe } from '../../lib/cronograma-oficial.js';

const enLista = (nombres) => (nombres.length <= 1 ? nombres.join('') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`);

// La actividad de antes o la que sigue: quién la lleva y cuándo. Sin decir
// "atrasada": el equipo ve a quién espera, no una falta (dueño, 23 dic 2026).
function Vecina({ de, responsables, cuando }) {
  const personas = de.responsableIds.map((id) => responsables.find((r) => r.id === id)).filter(Boolean);
  return (
    <span className="gantt-vecina">
      {personas.length > 0 && <Avatar resp={personas[0]} />}
      <span><strong>{de.nombre}</strong><span className="tnum">{personas.length ? `${enLista(personas.map((r) => r.nombre))}, ${cuando}` : cuando}</span></span>
    </span>
  );
}

export default function GanttInspector({
  detalle, proyecto, quienes = [], criticidad, lineaBase, orden = null, antesProbable = null,
  importacion, responsables, bitacora = [], actividadOriginal = null, feriados = null, onCerrar, onEditar, onAbrirProyecto,
  onConfirmarRealizada, onReabrirRealizada, onCambiarEstado, entregables = [], onAbrirEntregable,
  readOnly = false, opcionesResponsables = [], onAsignarResponsable = null, conOrigen = false,
  onAjustarFechas = null, ajustandoFechas = false, onLlegoRespuesta = null, avisos = null,
  // Quien es del equipo lee "Actividad" y, en lo suyo, puede avisar que terminó (G32).
  paraElEquipo = false, tuTarea = null, personaId = null, cambioReciente = null, conDedo = false, conProyecto = true,
}) {
  const irA = useIrA();
  if (!detalle || !proyecto) return null;
  const esEtapa = detalle.kind === 'etapa';
  const sinResponsable = !quienes.length;
  const estado = esEtapa ? null : estadoDeActividad(detalle, { fin: detalle.fin, hoy: hoyISO() });
  // Lo propio se dice como en Mi día: "avisaste que terminó", no "pendiente".
  const suEstado = tuTarea ? estadoDeTarea(tuTarea, hoyISO()) : null;
  const fueraDeFecha = estado?.clave === 'vencida';
  const enEspera = estado?.tono === 'espera';
  const tipo = esEtapa ? 'Fase' : paraElEquipo ? 'Actividad' : detalle.kind === 'macro' ? 'Macro' : 'Micro';
  const entregablesPendientes = entregables.filter((item) => !entregableCerrado(item));
  const razonBloqueo = detalle.kind === 'macro' && entregablesPendientes.length
    ? `${entregablesPendientes.length} ${entregablesPendientes.length === 1 ? 'entregable pendiente debe' : 'entregables pendientes deben'} marcarse como ${entregablesPendientes.length === 1 ? 'entregado' : 'entregados'}.`
    : undefined;
  const duracion = detalle.inicio && detalle.fin ? diasLaborables(detalle.inicio, detalle.fin, feriados).length || 1 : null;
  const hecha = detalle.estado === 'hecha';
  // En días de trabajo: los fines de semana y feriados no son margen.
  const margen = hecha ? null : criticidad?.holgura;
  const margenDeTrabajo = margen > 0 && detalle.fin ? diasLaborables(addDays(detalle.fin, 1), addDays(detalle.fin, margen), feriados).length : margen;
  const estadoMargen = margen == null ? null : margen <= 0 ? 'critico' : margen <= 3 ? 'ajustado' : 'estable';
  const tituloMargen = margen == null ? null
    : margenDeTrabajo <= 0 ? 'Sin margen antes de la fecha final' : contar(margenDeTrabajo, 'día de trabajo', 'días de trabajo');
  const variacion = lineaBase?.existeAhora ? lineaBase.variacionFin : 0;
  const fuente = detalle.importSource;
  const archivoFuente = fuente?.fileName ?? importacion?.fileName;
  const hojaFuente = fuente?.sheet ?? importacion?.sheet;
  const versionFuente = fuente?.version ?? importacion?.version;
  const hoy = hoyISO();
  // Dónde está hoy frente a sus fechas, dicho en una frase corta.
  const terminada = hecha ? leerRealizacionActividad(actividadOriginal)?.confirmadoEn : null;
  const diaTerminada = terminada ? diaDelRegistro(terminada) : null;
  const diferencia = diaTerminada && detalle.fin && diaTerminada !== detalle.fin
    ? diasLaborables(...(diaTerminada > detalle.fin ? [addDays(detalle.fin, 1), diaTerminada] : [addDays(diaTerminada, 1), detalle.fin]), feriados).length : 0;
  const cuando = diaTerminada ? `terminó el ${fmtCorto(diaTerminada)}${diferencia ? `, ${contar(diferencia, 'día', 'días')} de trabajo ${diaTerminada > detalle.fin ? 'después' : 'antes'} de lo previsto` : ''}` : suEstado || esEtapa || !detalle.inicio || !detalle.fin || hecha ? null
    : fueraDeFecha ? `venció ${relativo(detalle.fin, hoy)}`
      : enEspera && detalle.fin < hoy ? null
      : detalle.inicio > hoy ? `empieza ${relativo(detalle.inicio, hoy)}`
        : detalle.fin === hoy ? 'termina hoy' : `termina ${relativo(detalle.fin, hoy)}`;

  return (
    // El inspector de lectura común (cabecera, cerrar, Escape y pie); flota
    // sobre el cronograma para no comprimir la escala. El foco vuelve a la
    // fila o barra que lo abrió desde onCerrar.
    <ReadInspector
      className="gantt-inspector"
      ariaLabel={`Detalle de ${detalle.nombre}`}
      eyebrow={<span className="gantt-inspector-kind"><i style={{ background: colorPintado(proyecto.color) }} />{tipo}</span>}
      title={detalle.nombre}
      lead={detalle.inicio ? <p className={`gantt-inspector-fecha${fueraDeFecha ? ' is-vencida' : ''}`}>
        <IconCalendario aria-hidden="true" />
        <span>
          <strong className="tnum">{rangoLegible(detalle.inicio, detalle.fin, hoy)}</strong>
          {(duracion != null || cuando) && <small>{[duracion != null ? (duracion === 1 ? '1 día hábil' : `${duracion} días hábiles`) : null, cuando].filter(Boolean).join(', ').replace(/^./, (letra) => letra.toLocaleUpperCase('es'))}</small>}
        </span>
        {fueraDeFecha && <span className="gantt-inspector-alert"><IconBandera aria-hidden="true" />Vencida</span>}
      </p> : null}
      closeLabel="Cerrar detalle"
      onClose={onCerrar}
      footer={!readOnly && <>
        {/* Con el ratón la barra se arrastra sin pedirlo antes. */}
        {esEtapa && <button className="btn-ghost" onClick={onAbrirProyecto}>Abrir el Plan</button>}
        {onAjustarFechas && conDedo && !hecha && <button type="button" className="btn-ghost" aria-pressed={ajustandoFechas} onClick={onAjustarFechas}>
          {ajustandoFechas ? 'Listo' : 'Ajustar fechas'}
        </button>}
        <button className="btn-ghost" onClick={onEditar}><IconEditar aria-hidden="true" />Editar</button>
      </>}
    >
      {conProyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" className="gantt-inspector-proyecto" />}
      {!esEtapa && <dl className="gantt-inspector-details gantt-inspector-quien"><div className={`gantt-inspector-assignment${sinResponsable ? ' is-unassigned' : ''}`}>
          <dt><IconParticipantes aria-hidden="true" />{quienes.length > 1 ? 'Responsables' : 'Responsable'}</dt>
          <dd>
            {quienes.map((persona) => <span key={persona.id} className="gantt-inspector-person"><Avatar resp={persona} title={persona.nombre} /><span><strong>{persona.nombre}</strong></span></span>)}
            {sinResponsable && <strong>Sin responsable</strong>}
            {/* Sin responsable se asigna aquí mismo (dueño, 29 sep: «no me deja
                asignar responsable»); es el mismo dato que en el Plan. */}
            {sinResponsable && !readOnly && onAsignarResponsable && opcionesResponsables.length > 0 && (
              <Selector
                label={`Responsable de ${detalle.nombre}`}
                isLabelHidden
                placeholder="Asignar responsable"
                options={opcionesResponsables}
                renderOption={renderOpcionTarjeta}
                value={null}
                onChange={(valor) => valor && onAsignarResponsable(valor)}
              />
            )}
            {sinResponsable && <span className="gantt-inspector-connection">
              {onAsignarResponsable && !readOnly
                ? 'Sin responsable no cuenta en la carga de nadie.'
                : 'Asigna esta actividad desde el Plan para incorporarla a la carga individual.'}
            </span>}
          </dd>
        </div></dl>}
      {cambioReciente && <dl className="gantt-inspector-details gantt-inspector-quien">
        <div><dt><IconHistorial aria-hidden="true" />Antes</dt><dd><strong className="tnum">{rangoLegible(cambioReciente.antes.inicio, cambioReciente.antes.fin, hoy)}</strong>{cambioReciente.motivo && <span>{cambioReciente.motivo}</span>}</dd></div>
      </dl>}
      {avisos}
      {!esEtapa && ((!hecha && orden?.antes) || orden?.siguen.length > 0) && (
        <dl className="gantt-inspector-orden">
          {!hecha && orden.antes && <div><dt>Espera a</dt><dd><Vecina de={orden.antes} responsables={responsables} cuando={orden.antes.hecha ? 'terminada' : orden.antes.fin < hoy ? `${fmtLargo(orden.antes.fin)}, sin terminar${antesProbable ? `. Terminaría el ${fmtCorto(antesProbable)}` : ''}` : antesProbable ? `terminaría el ${fmtLargo(antesProbable)}` : `termina el ${fmtLargo(orden.antes.fin)}`} /></dd></div>}
          {orden.siguen.length > 0 && <div><dt>Sigue</dt><dd>{orden.siguen.map((x) => <Vecina key={x.clave} de={x} responsables={responsables} cuando={x.hecha ? 'terminada' : `empieza el ${fmtLargo(x.inicio)}`} />)}</dd></div>}
        </dl>
      )}

      {/* Con edición, el estado vive en su fila «Estado» con la acción al
          lado; la pastilla suelta de arriba solo queda en solo lectura. */}
      {!esEtapa && readOnly && <div className="gantt-inspector-summary">
        {suEstado
          ? <MarcaEstado tono={suEstado.tono}>{suEstado.texto.replace(/^./, (letra) => letra.toLocaleUpperCase('es'))}</MarcaEstado>
          : <span className={`gantt-inspector-state estado-${detalle.estado}`}>
            <i />{enEspera ? estado.texto : ESTADO_LABEL[detalle.estado] ?? detalle.estado}
          </span>}
      </div>}

      {!esEtapa && !readOnly && (
        <ActivityCompletionControl
          actividad={detalle}
          kind={detalle.kind}
          responsables={responsables}
          mode="panel"
          onConfirmar={onConfirmarRealizada}
          onReabrir={onReabrirRealizada}
          onCambiarEstado={onCambiarEstado}
          completionBlockedReason={razonBloqueo}
        />
      )}

      {/* A quién se espera, con las mismas palabras que en el Plan (G29). */}
      {!esEtapa && !hecha && detalle.espera && <section className="detalle-seccion espera-de-otro">
        <h3 className="detalle-rotulo"><IconEstadoEspera aria-hidden="true" />{rotuloDeEspera(detalle.espera)}</h3>
        <EsperaDeActividad actividad={detalle} onLlego={readOnly ? null : onLlegoRespuesta} />
      </section>}

      {/* Tanda 4: lo que espera para empezar y sus pasos marcables. */}
      {!esEtapa && !hecha && actividadOriginal && <EsperaAprobacionActividad parte="aviso" actividad={actividadOriginal} kind={detalle.kind} proyecto={proyecto} readOnly={readOnly} />}
      {!esEtapa && actividadOriginal && <InstruccionesActividad actividad={actividadOriginal} kind={detalle.kind} readOnly={readOnly} />}
      {!esEtapa && actividadOriginal && (tuTarea
        ? <PasosDelEquipo actividad={actividadOriginal} kind={detalle.kind} personaId={personaId} />
        : <PasosActividad key={`pasos:${actividadOriginal?.id}`} actividad={actividadOriginal} kind={detalle.kind} readOnly={readOnly} />)}
      {tuTarea && <div className="gantt-inspector-acciones tarea-equipo">
        <AccionesDeTarea key={`${tuTarea.kind}:${tuTarea.id}`} tarea={tuTarea} personaId={personaId} navegar={irA} antesDeIr={onCerrar} />
      </div>}
      {!esEtapa && !hecha && !enEspera && actividadOriginal && <EsperaAprobacionActividad parte="accion" actividad={actividadOriginal} kind={detalle.kind} proyecto={proyecto} readOnly={readOnly} />}

      {/* Entregables de la macro: una sección con filas, sin caja ni botones
          en caja; sin entregables no se muestra (la frase de relleno sobraba). */}
      {detalle.kind === 'macro' && entregables.length > 0 && (
        <section className="detalle-seccion gantt-inspector-resultados" aria-label={paraElEquipo ? 'Productos' : 'Entregables de la macro'}>
          <h3 className="detalle-rotulo"><IconEntregable aria-hidden="true" />{paraElEquipo ? 'Productos' : 'Entregables de la macro'}<span className="detalle-rotulo-dato tnum">{entregables.length}</span></h3>
          <ul>{entregables.map((entregable) => (
            <li key={entregable.id}>
              <button type="button" data-estado={entregable.estado} onClick={() => onAbrirEntregable?.(entregable.id)}>
                <i aria-hidden="true" />
                <span><strong>{entregable.nombre}</strong><small>{entregableNoAplica(entregable) ? 'Ya no aplica' : entregableCerrado(entregable) ? estadoEntregableDicho(entregable) : entregable.estado === 'en_curso' ? (paraElEquipo ? 'En curso' : 'En curso, falta para cerrar la macro') : (paraElEquipo ? 'Pendiente' : 'Pendiente, falta para cerrar la macro')}</small></span>
              </button>
            </li>
          ))}</ul>
        </section>
      )}

      <dl className="gantt-inspector-details">
        {/* Las fechas van en la cabecera, a primera vista; aquí solo si faltan. */}
        {!detalle.inicio && <div><dt><IconHora aria-hidden="true" />Fechas</dt><dd><strong>Sin fechas</strong></dd></div>}
        {/* Oficial o interna, y de dónde viene (solo si el proyecto tiene un
            cronograma oficial con el cual compararse). */}
        {conOrigen && !esEtapa && (() => {
          const origen = origenDe({ bitacora }, detalle, { proyecto, kind: detalle.kind });
          return <div><dt><IconHistorial aria-hidden="true" />Origen</dt><dd><strong>{origen.titulo}</strong><span>{origen.detalle}</span></dd></div>;
        })()}
        {/* El proyecto ya va bajo el título: aquí solo lo que no se ve arriba. */}
        {conProyecto && proyecto.deadline && <div><dt><IconProyecto aria-hidden="true" />Cierre del proyecto</dt><dd><strong className="tnum">{rangoLegible(proyecto.deadline, proyecto.deadline, hoyISO())}</strong></dd></div>}
        {/* Margen y dependencia como filas del detalle (antes, una caja
            «Riesgo de plazo» con otra lista dentro y una frase de relleno
            cuando no había dependencias). */}
        {!esEtapa && !paraElEquipo && margen != null && <div className={`gantt-inspector-margen is-${estadoMargen}`}>
          <dt><IconDependencia aria-hidden="true" />Margen antes de la fecha final</dt>
          <dd><strong>{tituloMargen}</strong>{margen <= 0 && <span>Un retraso más mueve la fecha final del proyecto.</span>}</dd>
        </div>}
        {!esEtapa && lineaBase?.existeAhora && <div><dt><IconHistorial aria-hidden="true" />Frente al plan aprobado</dt><dd><strong>{variacion === 0 ? 'Sin variación' : `${Math.abs(variacion)} ${Math.abs(variacion) === 1 ? 'día' : 'días'} ${variacion > 0 ? 'después' : 'antes'}`}</strong></dd></div>}
        {esEtapa && <div><dt><IconJerarquia aria-hidden="true" />Contenido</dt><dd><strong>{detalle.actividades ?? 0} {paraElEquipo ? (detalle.actividades === 1 ? 'actividad' : 'actividades') : (detalle.actividades ?? 0) === 1 ? 'macro o micro' : 'macros y micros'}</strong><span>{detalle.avance ?? 0}% completado</span></dd></div>}
      </dl>

      {fuente?.importId && <section className="gantt-inspector-source">
        <header><IconHistorial aria-hidden="true" /><span><small>Origen del cronograma</small><strong>Importada desde Excel</strong></span></header>
        <dl>
          <div><dt>Archivo</dt><dd title={archivoFuente}>{archivoFuente ?? 'Archivo no identificado'}</dd></div>
          <div><dt>Ubicación</dt><dd>{hojaFuente ?? 'Hoja no identificada'}{fuente.row ? `, fila ${fuente.row}` : ''}</dd></div>
          {versionFuente && <div><dt>Versión fuente</dt><dd className="tnum">{fmtLargo(versionFuente)}</dd></div>}
          {importacion?.appliedAt && <div><dt>Incorporada</dt><dd className="tnum">{fmtLargo(diaDelRegistro(importacion.appliedAt))}</dd></div>}
          {fuente.responsibleRaw && <div><dt>Responsable original</dt><dd>{fuente.responsibleRaw}</dd></div>}
        </dl>
      </section>}

      {actividadOriginal && <HistorialActividad key={actividadOriginal.id} data={{ responsables, bitacora }} actividad={actividadOriginal} className="gantt-inspector-historial" sinVacio contraido />}
    </ReadInspector>
  );
}
