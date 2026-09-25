import { useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import * as mut from '../lib/mutators.js';
import { fmtCorto } from '../lib/domain.js';
import { evaluarSaludCartera } from '../lib/project-health.js';
import { evaluarGobernanzaCartera } from '../lib/responsibility-governance.js';
import { analizarTendenciaSalud, crearCorteSalud } from '../lib/health-history.js';
import { prepararComiteCartera } from '../lib/committee-planning.js';
import { IconAbrir, IconCalendario, IconExposicion, IconHistorial } from '../lib/icons.js';
import ComiteCartera from './ComiteCartera.jsx';
import GobernanzaCartera from './GobernanzaCartera.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { DetailPanel, EmptyState, IconButton, ViewGrid, ViewRegion } from './ui.jsx';
import IconoProyecto from './IconoProyecto.jsx';
import './salud-cartera.css';

const ESTADOS = [
  { id: 'estable', label: 'Bien' },
  { id: 'vigilado', label: 'En observación' },
  { id: 'comprometido', label: 'En riesgo' },
  { id: 'critico', label: 'Críticos' },
];

const COBERTURA = { alta: 'Confianza alta', media: 'Confianza media', basica: 'Confianza básica' };
const VISTAS = ['salud', 'gobernanza', 'comite'];

function puntosTendencia(serie) {
  if (serie.length < 2) return '3,11 91,11';
  const valores = serie.map((corte) => corte.puntaje);
  const minimo = Math.max(0, Math.min(...valores) - 4);
  const maximo = Math.min(100, Math.max(...valores) + 4);
  const rango = Math.max(1, maximo - minimo);
  return valores.map((puntaje, indice) => {
    const x = 3 + indice * 88 / (valores.length - 1);
    const y = 19 - (puntaje - minimo) / rango * 16;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export default function SaludCartera({ data, hoy, abrirProyecto, abrirCalendario, vista: vistaControlada, ocultarTabs = false }) {
  const [detalleId, setDetalleId] = useState(null);
  // Al cerrar el detalle (botón o Escape), el foco vuelve a la fila que lo abrió.
  const filasRef = useRef(new Map());
  const cerrarDetalle = () => {
    const id = detalleId;
    setDetalleId(null);
    requestAnimationFrame(() => filasRef.current.get(id)?.focus());
  };
  const [vistaInterna, setVistaInterna] = useState('salud');
  const vista = vistaControlada ?? vistaInterna;
  const moverTab = (event, actual) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const actualIndex = VISTAS.indexOf(actual);
    const siguienteIndex = event.key === 'Home' ? 0 : event.key === 'End' ? VISTAS.length - 1
      : (actualIndex + (event.key === 'ArrowRight' ? 1 : -1) + VISTAS.length) % VISTAS.length;
    const siguiente = VISTAS[siguienteIndex];
    setVistaInterna(siguiente);
    event.currentTarget.parentElement?.querySelector(`[data-vista="${siguiente}"]`)?.focus();
  };
  const [planPendiente, setPlanPendiente] = useState(null);
  const { mutate } = useStore();
  const toast = useToast();
  const cartera = useMemo(() => evaluarSaludCartera(data, hoy), [data, hoy]);
  const gobernanza = useMemo(() => evaluarGobernanzaCartera(data), [data]);
  const tendencia = useMemo(() => analizarTendenciaSalud(data, cartera, hoy), [data, cartera, hoy]);
  const comite = useMemo(() => prepararComiteCartera(data, hoy), [data, hoy]);
  const agendaComite = comite.programado?.origenComite?.agenda ?? comite.agenda;
  const participantesComite = comite.programado?.responsableIds ?? comite.participantes;
  const proyectoPorId = useMemo(() => new Map(data.proyectos.map((proyecto) => [proyecto.id, proyecto])), [data.proyectos]);
  const activar = (salud, proyecto) => salud.principal && setPlanPendiente({ salud, proyecto });
  const confirmarPlan = () => {
    if (!planPendiente?.salud?.principal) return;
    const { salud } = planPendiente;
    mutate(mut.activarPlanRecuperacion({
      proyectoId: salud.proyectoId,
      factorId: salud.principal.id,
      puntaje: salud.puntaje,
      accion: salud.accionSiguiente,
      fecha: hoy,
    }));
    setPlanPendiente(null);
    toast({ body: 'Plan de recuperación activado en la bitácora y el calendario', uniqueID: `health-plan-${salud.proyectoId}` });
  };
  const guardarCorte = () => {
    mutate(mut.registrarCorteSalud(crearCorteSalud(data, hoy)));
    toast({ body: tendencia.corteHoy ? 'Registro de salud actualizado' : 'Registro de salud guardado', uniqueID: 'health-snapshot' });
  };

  const dialogoPlan = planPendiente && (
    <ConfirmActionDialog
      title="Activar plan de recuperación"
      subtitle="Crea un seguimiento para el problema principal del proyecto"
      confirmLabel="Activar plan"
      onClose={() => setPlanPendiente(null)}
      onConfirm={confirmarPlan}
      details={[
        { label: 'Proyecto', value: planPendiente.proyecto.nombre },
        { label: 'Problema principal', value: planPendiente.salud.principal.label },
        { label: 'Salud actual', value: `${planPendiente.salud.puntaje}/100` },
      ]}
      note="Quien coordina el proyecto queda a cargo del seguimiento. Se crea un recordatorio de revisión en el calendario y la decisión queda en la bitácora."
    >
      {planPendiente.salud.accionSiguiente}
    </ConfirmActionDialog>
  );

  if (vista === 'salud') {
    const seleccion = cartera.proyectos.find((salud) => salud.proyectoId === detalleId) ?? null;
    const proyectoSeleccion = seleccion ? proyectoPorId.get(seleccion.proyectoId) : null;
    const planActivo = seleccion?.principal && (data.bitacora ?? []).some((entrada) =>
      entrada.origenSalud?.clave === `salud:${seleccion.proyectoId}:${seleccion.principal.id}`
      && ['requiere_accion', 'en_seguimiento'].includes(entrada.seguimientoEstado));
    return (
      <ViewGrid template="rows-band-main" className="salud-workbench">
        <section className="view-toolbar salud-banda" aria-label={`Salud de cartera ${cartera.puntaje} de 100, ${cartera.estadoLabel}`}>
          <div className="salud-banda-copy">
            <span className="micro-label">Pronóstico · próximas 4 semanas</span>
            <strong>Salud de cartera</strong>
          </div>
          <div
            className="salud-cartera-score"
            data-estado={cartera.estado}
            style={{ '--salud-puntaje': `${cartera.puntaje * 3.6}deg` }}
            role="img"
            aria-label={`Salud de cartera ${cartera.puntaje} de 100, ${cartera.estadoLabel}`}
          >
            <span><strong className="tnum">{cartera.puntaje}</strong><small>/100</small></span>
          </div>
          <div className="salud-cartera-distribucion" aria-label="Distribución de salud por proyecto">
            {ESTADOS.map((estado) => (
              <span key={estado.id} data-estado={estado.id}>
                <i aria-hidden="true" />
                <small>{estado.label}</small>
                <strong className="tnum">{cartera.conteo[estado.id]}</strong>
              </span>
            ))}
          </div>
          <div className="salud-banda-stats" aria-label="Factores y capacidad">
            <span><strong className="tnum">{cartera.factoresActivos}</strong><small>factores en contra</small></span>
            <span><strong className="tnum">{cartera.planCapacidad.excesoTotal}</strong><small>días sobre la capacidad</small></span>
          </div>
          <div className="salud-tendencia" data-direccion={tendencia.direccion}>
            <svg viewBox="0 0 94 22" role="img" aria-label={`Tendencia de salud: ${tendencia.serie.map((corte) => corte.puntaje).join(', ')}`}>
              <polyline points={puntosTendencia(tendencia.serie)} />
            </svg>
            <span>
              <small>{tendencia.ultimo ? `Vs. ${fmtCorto(tendencia.ultimo.fecha)}` : 'Sin histórico'}</small>
              <strong className="tnum">{tendencia.delta == null ? 'Primer registro' : tendencia.delta === 0 ? 'Sin cambio' : `${tendencia.delta > 0 ? '+' : ''}${tendencia.delta} puntos`}</strong>
            </span>
            <button type="button" onClick={guardarCorte}><IconHistorial aria-hidden="true" />{tendencia.corteHoy ? 'Actualizar registro de hoy' : 'Guardar registro de hoy'}</button>
          </div>
        </section>

        <ViewGrid template="cols-main-aside-wide" className="salud-layout">
          <ViewRegion
            eyebrow="Menor puntaje primero"
            title="Salud por proyecto"
            meta={`${cartera.proyectos.length} ${cartera.proyectos.length === 1 ? 'proyecto' : 'proyectos'}`}
            flush
            bodyClassName="salud-proyectos-scroll"
            label="Salud por proyecto"
          >
            <div className="salud-proyectos" role="list">
              {cartera.proyectos.map((salud) => {
                const proyecto = proyectoPorId.get(salud.proyectoId);
                const abierto = detalleId === salud.proyectoId;
                return (
                  <article className={`salud-proyecto ${abierto ? 'is-selected' : ''}`} data-estado={salud.estado} key={salud.proyectoId} role="listitem">
                    <button
                      ref={(elemento) => { if (elemento) filasRef.current.set(salud.proyectoId, elemento); else filasRef.current.delete(salud.proyectoId); }}
                      className="salud-proyecto-resumen"
                      type="button"
                      aria-pressed={abierto}
                      onClick={() => setDetalleId(abierto ? null : salud.proyectoId)}
                    >
                      <span className="salud-proyecto-identidad">
                        <IconoProyecto proyecto={proyecto ?? {}} size="compacto" />
                        <span><strong>{proyecto?.nombre ?? 'Proyecto'}</strong><small className="tnum">{proyecto?.codigo ?? 'S/C'} · {COBERTURA[salud.cobertura]}</small></span>
                      </span>
                      <span className="salud-proyecto-senal">
                        <span><b>{salud.principal?.label ?? 'Plan bajo control'}</b><small>{salud.resumen}</small></span>
                        <i aria-hidden="true"><span style={{ width: `${salud.puntaje}%` }} /></i>
                      </span>
                      <span className="salud-proyecto-estado">
                        <small>{salud.estadoLabel}</small>
                        <strong className="tnum">{salud.puntaje}</strong>
                      </span>
                    </button>
                    <IconButton className="salud-proyecto-abrir" label={`Abrir ${proyecto?.nombre ?? 'proyecto'}`} tooltip="Abrir proyecto" Icon={IconAbrir} onClick={() => abrirProyecto(salud.proyectoId)} />
                  </article>
                );
              })}
            </div>
          </ViewRegion>

          {/* Seleccionar muestra el detalle en el inspector de lectura común
              (cerrar y Escape); sin selección queda la región con su vacío. */}
          {seleccion ? (
            <DetailPanel
              className="salud-detalle"
              eyebrow={seleccion.estadoLabel}
              title={proyectoSeleccion?.nombre ?? 'Proyecto'}
              closeLabel="Cerrar detalle"
              onClose={cerrarDetalle}
              ariaLabel="Detalle de salud del proyecto seleccionado"
            >
              <div className="salud-detalle-cuerpo" data-estado={seleccion.estado}>
                <header className="salud-detalle-puntaje">
                  <span><small>Salud</small><strong className="tnum">{seleccion.puntaje}</strong><small>/100</small></span>
                  <i aria-hidden="true"><span style={{ width: `${seleccion.puntaje}%` }} /></i>
                </header>
                <p className="salud-detalle-resumen">{seleccion.resumen}</p>
                <div className="salud-detalle-factores">
                  <span className="micro-label">Por qué este puntaje</span>
                  <div className="salud-factores">
                    {seleccion.factores.length ? seleccion.factores.map((factor) => (
                      <span key={factor.id} title={factor.detalle}><b>{factor.label}</b><small className="tnum">−{factor.penalizacion}</small></span>
                    )) : <span className="is-clean"><b>Sin descuentos materiales</b><small>0</small></span>}
                  </div>
                </div>
                <div className="salud-accion">
                  <p><IconExposicion aria-hidden="true" /><span><small>Acción siguiente</small><strong>{seleccion.accionSiguiente}</strong></span></p>
                  {seleccion.principal && <button type="button" disabled={planActivo} onClick={() => activar(seleccion, proyectoSeleccion)}>
                    <IconCalendario aria-hidden="true" />
                    {planActivo ? 'Plan activo' : 'Activar plan'}
                  </button>}
                </div>
                <p className="salud-confianza">La confianza indica cuántos datos respaldan el puntaje; no lo cambia.</p>
                <button className="btn-ghost salud-detalle-abrir" onClick={() => abrirProyecto(seleccion.proyectoId)}>
                  <IconAbrir aria-hidden="true" /> Abrir proyecto
                </button>
              </div>
            </DetailPanel>
          ) : (
            <ViewRegion
              eyebrow="Proyecto seleccionado"
              title="Detalle"
              center
              className="salud-detalle"
              label="Detalle de salud del proyecto seleccionado"
            >
              <EmptyState
                variant="compact"
                Icon={IconExposicion}
                title="Selecciona un proyecto"
                description="Verás qué afecta su puntaje y qué hacer."
              />
            </ViewRegion>
          )}
        </ViewGrid>
        {dialogoPlan}
      </ViewGrid>
    );
  }

  return (
    <section className="panel salud-cartera" aria-labelledby="salud-cartera-titulo">
      <header className={`salud-cartera-header is-${vista} ${ocultarTabs ? 'is-embedded' : ''}`}>
        <div className="salud-cartera-copy">
          {!ocultarTabs && <div className="salud-cartera-tabs seg-switch" role="tablist" aria-label="Vistas de cartera">
            <button type="button" role="tab" data-vista="salud" tabIndex={vista === 'salud' ? 0 : -1} aria-selected={vista === 'salud'} className={vista === 'salud' ? 'is-active' : ''} onKeyDown={(event) => moverTab(event, 'salud')} onClick={() => setVistaInterna('salud')}>Salud</button>
            <button type="button" role="tab" data-vista="gobernanza" tabIndex={vista === 'gobernanza' ? 0 : -1} aria-selected={vista === 'gobernanza'} className={vista === 'gobernanza' ? 'is-active' : ''} onKeyDown={(event) => moverTab(event, 'gobernanza')} onClick={() => setVistaInterna('gobernanza')}>Responsabilidades</button>
            <button type="button" role="tab" data-vista="comite" tabIndex={vista === 'comite' ? 0 : -1} aria-selected={vista === 'comite'} className={vista === 'comite' ? 'is-active' : ''} onKeyDown={(event) => moverTab(event, 'comite')} onClick={() => setVistaInterna('comite')}>Reunión de estatus</button>
          </div>}
          {!ocultarTabs && <span className="micro-label">{vista === 'gobernanza' ? 'Gobernanza · funciones esenciales' : 'Dirección · agenda resolutiva'}</span>}
          <h2 id="salud-cartera-titulo">{vista === 'gobernanza' ? 'Responsabilidades de cartera' : 'Reunión de estatus de proyectos'}</h2>
          {!ocultarTabs && <p>{vista === 'gobernanza' ? 'Distingue funciones asignadas, participación histórica sin función asignada y funciones faltantes; las sugerencias vienen del mismo equipo.' : 'Convierte las alertas prioritarias en una agenda de decisiones y propone el próximo lunes libre entre sus responsables.'}</p>}
        </div>
        {vista === 'gobernanza' ? <div className="salud-gobernanza-metricas" aria-label="Resumen de responsabilidades">
          <span><small>Explícitos</small><strong className="tnum">{gobernanza.explicitos}</strong></span>
          <span><small>Completos</small><strong className="tnum">{gobernanza.completos}</strong></span>
          <span className={gobernanza.conBrechas ? 'is-alerta' : ''}><small>Con brechas</small><strong className="tnum">{gobernanza.conBrechas}</strong></span>
          <span><small>Por asignar</small><strong className="tnum">{gobernanza.porFormalizar}</strong></span>
        </div> : <div className="salud-gobernanza-metricas" aria-label="Resumen de la reunión de estatus de proyectos">
          <span><small>Decisiones</small><strong className="tnum">{agendaComite.length}</strong></span>
          <span className={agendaComite.some((item) => item.prioridad === 'critica') ? 'is-alerta' : ''}><small>Críticas</small><strong className="tnum">{agendaComite.filter((item) => item.prioridad === 'critica').length}</strong></span>
          <span><small>Participantes</small><strong className="tnum">{participantesComite.length}</strong></span>
          <span className={comite.nuevas.length ? 'is-alerta' : ''}><small>Nuevas</small><strong className="tnum">{comite.nuevas.length}</strong></span>
        </div>}
      </header>

      {vista === 'gobernanza' ? <GobernanzaCartera data={data} gobernanza={gobernanza} abrirProyecto={abrirProyecto} />
        : <ComiteCartera data={data} hoy={hoy} abrirCalendario={abrirCalendario} />}
      {dialogoPlan}
    </section>
  );
}
