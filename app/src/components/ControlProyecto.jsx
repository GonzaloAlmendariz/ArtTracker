import { useMemo, useRef, useState } from 'react';
import * as mut from '../lib/mutators.js';
import {
  IconAgregar, IconEliminar, IconExposicion, IconParticipantes,
} from '../lib/icons.js';
import { Avatar, IconButton, Progress, ViewRegion } from './ui.jsx';
import DatosDesempenoProyecto from './DatosDesempenoProyecto.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { sugerirResponsableCompuerta } from '../lib/responsibility-governance.js';
import { responsablesActivos } from '../lib/team-management.js';
import { proyectoFinalizado } from '../lib/project-lifecycle.js';
import './control-proyecto.css';

const COMPUERTAS = [
  {
    id: 'transferencia', numero: '01', titulo: 'Transferencia y asignación',
    descripcion: 'Alcance, objetivos, productos, presupuesto, riesgos y gestor transferidos.',
    evidencia: 'Acta de transferencia · código presupuestal · gestor notificado',
  },
  {
    id: 'planificacion', numero: '02', titulo: 'Planificación inicial',
    descripcion: 'Plan de trabajo, cronograma, funciones, penalidades y contingencias acordados.',
    evidencia: 'Cronograma aprobado · reunión inicial · matriz de funciones',
  },
  {
    id: 'instrumentos', numero: '03', titulo: 'Instrumentos y muestra',
    descripcion: 'Instrumentos, instructivos y diseño muestral validados con el cliente.',
    evidencia: 'Informe metodológico · acta de exposición · aprobación del cliente',
  },
  {
    id: 'campo', numero: '04', titulo: 'Piloto y trabajo de campo',
    descripcion: 'Capacitación, piloto, incidencias, base recolectada y lecciones monitoreadas.',
    evidencia: 'Reporte de piloto/campo · base revisada · incidencias resueltas',
  },
  {
    id: 'productos', numero: '05', titulo: 'Productos y observaciones',
    descripcion: 'Productos revisados, expuestos y subsanados hasta obtener aprobación.',
    evidencia: 'Carta de entrega · acta de exposición · conformidad del producto',
  },
  {
    id: 'cierre', numero: '06', titulo: 'Conformidad y cierre',
    descripcion: 'Facturación, gastos, pagos, conformidad, evaluación y lecciones cerrados.',
    evidencia: 'Conformidad firmada · liquidación · presentación de cierre',
  },
];

const ESTADOS = {
  pendiente: { label: 'Pendiente', clase: 'pendiente' },
  en_revision: { label: 'En revisión', clase: 'revision' },
  aprobado: { label: 'Aprobado', clase: 'aprobado' },
  bloqueado: { label: 'Bloqueado', clase: 'bloqueado' },
  no_aplica: { label: 'No aplica', clase: 'no-aplica' },
};

const ETAPAS_POSTERIORES = ['preprocesamiento', 'procesamiento', 'entregables', 'revision', 'cierre'];

function estadoSugerido(data, proyecto, id) {
  const macros = data.macros.filter((m) => m.proyectoId === proyecto.id);
  const entregados = proyecto.entregables.filter((e) => e.estado === 'entregado').length;
  if (id === 'transferencia') return proyecto.asignaciones?.length && proyecto.codigo ? 'aprobado' : 'en_revision';
  if (id === 'planificacion') return proyecto.etapas.length && macros.length ? 'aprobado' : proyecto.etapas.length ? 'en_revision' : 'pendiente';
  if (id === 'instrumentos') return proyecto.insumos.length ? 'en_revision' : 'pendiente';
  if (id === 'campo') {
    if (ETAPAS_POSTERIORES.includes(proyecto.etapaEstudio)) return 'aprobado';
    return ['campo', 'supervision'].includes(proyecto.etapaEstudio) ? 'en_revision' : 'pendiente';
  }
  if (id === 'productos') return proyecto.entregables.length && entregados === proyecto.entregables.length
    ? 'aprobado' : entregados ? 'en_revision' : 'pendiente';
  if (id === 'cierre') return proyectoFinalizado(proyecto) ? 'aprobado' : 'pendiente';
  return 'pendiente';
}

function nivelRiesgo(probabilidad, impacto) {
  const puntaje = Number(probabilidad || 1) * Number(impacto || 1);
  if (puntaje >= 15) return 'alto';
  if (puntaje >= 5) return 'medio';
  return 'bajo';
}

const NIVEL_LABEL = { alto: 'Alto', medio: 'Medio', bajo: 'Bajo' };
const ESCALA_RIESGO = [1, 2, 3, 4, 5];
const PROBABILIDAD_LABEL = ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta'];
const IMPACTO_LABEL = ['Insignificante', 'Menor', 'Moderado', 'Mayor', 'Crítico'];
const FECHA_CORTA = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ControlProyecto({ data, proyecto, mutate }) {
  const personasActivas = responsablesActivos(data);
  const [nuevoRiesgo, setNuevoRiesgo] = useState({
    titulo: '', probabilidad: '2', impacto: '2', responsableId: '', fechaRevision: '', mitigacion: '',
  });
  const [riesgoEliminar, setRiesgoEliminar] = useState(null);
  const nuevoRiesgoRef = useRef(null);
  const controles = useMemo(() => new Map((proyecto.controles ?? []).map((c) => [c.id, c])), [proyecto.controles]);
  const compuertas = COMPUERTAS.map((c) => {
    const registro = controles.get(c.id);
    return { ...c, ...registro, estado: registro?.estado ?? estadoSugerido(data, proyecto, c.id), sugerido: !registro };
  });
  const aprobadas = compuertas.filter((c) => ['aprobado', 'no_aplica'].includes(c.estado)).length;
  const bloqueadas = compuertas.filter((c) => c.estado === 'bloqueado').length;
  const progreso = Math.round((aprobadas / compuertas.length) * 100);
  const riesgos = proyecto.riesgos ?? [];
  const riesgosAbiertos = riesgos.filter((r) => r.estado !== 'cerrado');
  const exposicion = riesgosAbiertos.reduce((acc, r) => acc + Number(r.probabilidad ?? (r.nivel === 'alto' ? 3 : r.nivel === 'bajo' ? 1 : 2)) * Number(r.impacto ?? 2), 0);
  const historial = [...(proyecto.controlHistorial ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8);

  const actualizarControl = (control, patch, detalle) => mutate(mut.setControlProyecto(
    proyecto.id, control.id, patch, detalle
  ));

  const crearRiesgo = (e) => {
    e.preventDefault();
    if (!nuevoRiesgo.titulo.trim()) return;
    const probabilidad = Number(nuevoRiesgo.probabilidad);
    const impacto = Number(nuevoRiesgo.impacto);
    mutate(mut.addRiesgo(proyecto.id, {
      ...nuevoRiesgo,
      titulo: nuevoRiesgo.titulo.trim(),
      probabilidad,
      impacto,
      nivel: nivelRiesgo(probabilidad, impacto),
      responsableId: nuevoRiesgo.responsableId || null,
    }));
    setNuevoRiesgo({ titulo: '', probabilidad: '2', impacto: '2', responsableId: '', fechaRevision: '', mitigacion: '' });
  };

  return (
    <div className="control-proyecto" style={{ '--p-color': proyecto.color }}>
      <header className="panel control-hero">
        <div className="control-hero-copy">
          <span className="micro-label">Gobierno del proyecto · Macroproceso Pulso VI</span>
          <h2 className="section-title">Sala de control</h2>
          <p>Compuertas, riesgos y evidencia para sostener decisiones de ejecución y cierre.</p>
        </div>
        <div className="control-kpis" aria-label="Resumen del control del proyecto">
          <div><span>Avance de control</span><strong className="tnum">{progreso}%</strong><Progress pct={progreso} /></div>
          <div className={bloqueadas ? 'is-danger' : ''}><span>Bloqueos</span><strong className="tnum">{bloqueadas}</strong><small>compuertas</small></div>
          <div className={exposicion >= 15 ? 'is-warn' : ''}><span>Exposición</span><strong className="tnum">{exposicion}</strong><small>{riesgosAbiertos.length} abiertos · suma prob. × impacto</small></div>
        </div>
      </header>

      <div className="control-cuerpo">
        <ViewRegion
          eyebrow="Secuencia de aseguramiento"
          title="Compuertas de control"
          meta={<span className="chip chip--info tnum">{aprobadas}/{compuertas.length} superadas</span>}
          className="compuertas-panel"
          label="Compuertas de control del proyecto"
        >
          <div className="compuertas-lista">
            {compuertas.map((control) => {
              const estado = ESTADOS[control.estado] ?? ESTADOS.pendiente;
              const responsable = data.responsables.find((r) => r.id === control.responsableId);
              const responsableSugerido = responsable
                ? null
                : sugerirResponsableCompuerta(data, proyecto.id, control.id);
              return (
                <article className="compuerta" data-estado={estado.clase} key={control.id}>
                  <span className="compuerta-paso tnum">{control.numero}</span>
                  <div className="compuerta-cuerpo">
                    <header>
                      <div>
                        <h3>{control.titulo}</h3>
                        <p>{control.descripcion}</p>
                      </div>
                      {control.sugerido && <span className="compuerta-sugerido" title="Rumbo infiere este estado desde la ficha y el cronograma; se vuelve explícito al editarlo.">Estado inferido de los datos</span>}
                    </header>
                    <div className="compuerta-criterio"><strong>Evidencia esperada</strong><span>{control.evidencia}</span></div>
                    <div className="compuerta-campos">
                      <label>Estado
                        <select value={control.estado} onChange={(e) => actualizarControl(control, { estado: e.target.value }, `Estado: ${ESTADOS[e.target.value].label}`)}>
                          {Object.entries(ESTADOS).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}
                        </select>
                      </label>
                      <div className="compuerta-responsable">
                        <label>Responsable
                          <select value={control.responsableId ?? ''} onChange={(e) => actualizarControl(control, { responsableId: e.target.value || null }, 'Responsable actualizado')}>
                            <option value="">Sin asignar</option>
                            {personasActivas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                          </select>
                        </label>
                        {responsableSugerido && (
                          <button
                            type="button"
                            className="compuerta-responsable-sugerido"
                            title={`Asignar según la función ${responsableSugerido.responsabilidadLabel}`}
                            aria-label={`Asignar a ${responsableSugerido.nombre} como responsable de ${control.titulo}`}
                            onClick={() => actualizarControl(
                              control,
                              { responsableId: responsableSugerido.responsableId },
                              `Responsable sugerido por ${responsableSugerido.responsabilidadLabel.toLowerCase()}: ${responsableSugerido.nombre}`,
                            )}
                          >
                            Sugerido · {responsableSugerido.nombre}
                          </button>
                        )}
                      </div>
                      <label>Fecha objetivo
                        <input type="date" value={control.fechaObjetivo ?? ''} onChange={(e) => actualizarControl(control, { fechaObjetivo: e.target.value }, 'Fecha objetivo actualizada')} />
                      </label>
                    </div>
                    <label className="compuerta-nota">Nota o evidencia
                      <textarea key={`${control.id}-${control.nota ?? ''}`} defaultValue={control.nota ?? ''}
                        placeholder="Enlace, acuerdo, observación o criterio pendiente…"
                        onBlur={(e) => e.target.value !== (control.nota ?? '') && actualizarControl(control, { nota: e.target.value }, 'Evidencia actualizada')} />
                    </label>
                  </div>
                  <aside className="compuerta-estado">
                    <i aria-hidden="true" />
                    <strong>{estado.label}</strong>
                    {responsable && <span title={responsable.nombre}><Avatar resp={responsable} /></span>}
                  </aside>
                </article>
              );
            })}
          </div>
        </ViewRegion>

        <ViewRegion
          eyebrow="Matriz viva"
          title="Riesgos y contingencias"
          meta={<span className="tnum riesgo-total">{riesgosAbiertos.length}</span>}
          className="riesgos-panel"
          label="Riesgos y contingencias del proyecto"
        >
            <div className="risk-heatmap" role="grid" aria-label="Matriz de riesgo cinco por cinco; filas de probabilidad y columnas de impacto">
              <span className="risk-heatmap-axis">P × I</span>
              {ESCALA_RIESGO.map((impacto) => <span className="risk-heatmap-axis tnum" role="columnheader" key={`impacto-${impacto}`} title={IMPACTO_LABEL[impacto - 1]}>{impacto}</span>)}
              {[...ESCALA_RIESGO].reverse().map((probabilidad) => (
                <span className="risk-heatmap-row" role="row" key={`probabilidad-${probabilidad}`}>
                  <span className="risk-heatmap-axis tnum" role="rowheader" title={PROBABILIDAD_LABEL[probabilidad - 1]}>{probabilidad}</span>
                  {ESCALA_RIESGO.map((impacto) => {
                    const conteo = riesgosAbiertos.filter((riesgo) => Number(riesgo.probabilidad ?? 2) === probabilidad && Number(riesgo.impacto ?? 2) === impacto).length;
                    const nivel = nivelRiesgo(probabilidad, impacto);
                    return <span className="risk-heatmap-cell tnum" role="gridcell" data-nivel={nivel} data-occupied={conteo > 0 || undefined} aria-label={`Probabilidad ${probabilidad}, impacto ${impacto}: ${conteo} riesgos`} key={`${probabilidad}-${impacto}`}>{conteo || ''}</span>;
                  })}
                </span>
              ))}
              <small>Probabilidad ↑ · Impacto →</small>
            </div>
            <div className="riesgos-lista">
              {riesgos.map((riesgo) => {
                const probabilidad = Number(riesgo.probabilidad ?? (riesgo.nivel === 'alto' ? 3 : riesgo.nivel === 'bajo' ? 1 : 2));
                const impacto = Number(riesgo.impacto ?? 2);
                const nivel = nivelRiesgo(probabilidad, impacto);
                const responsable = data.responsables.find((r) => r.id === riesgo.responsableId);
                return (
                  <article className="riesgo-card" data-nivel={nivel} data-cerrado={riesgo.estado === 'cerrado' || undefined} key={riesgo.id}>
                    <header>
                      <span className="riesgo-nivel"><IconExposicion aria-hidden="true" /> {NIVEL_LABEL[nivel]} · <b className="tnum">{probabilidad * impacto}</b></span>
                      <IconButton danger label={`Eliminar riesgo ${riesgo.titulo}`} tooltip="Eliminar riesgo" Icon={IconEliminar} onClick={() => setRiesgoEliminar(riesgo)} />
                    </header>
                    <input className="riesgo-titulo" value={riesgo.titulo} aria-label="Título del riesgo"
                      onChange={(e) => mutate(mut.updRiesgo(proyecto.id, riesgo.id, { titulo: e.target.value }))} />
                    <div className="riesgo-matriz">
                      <label>Probabilidad<select value={probabilidad} onChange={(e) => {
                        const valor = Number(e.target.value); mutate(mut.updRiesgo(proyecto.id, riesgo.id, { probabilidad: valor, nivel: nivelRiesgo(valor, impacto) }));
                      }}>{ESCALA_RIESGO.map((n) => <option value={n} key={n}>{n} · {PROBABILIDAD_LABEL[n - 1]}</option>)}</select></label>
                      <label>Impacto<select value={impacto} onChange={(e) => {
                        const valor = Number(e.target.value); mutate(mut.updRiesgo(proyecto.id, riesgo.id, { impacto: valor, nivel: nivelRiesgo(probabilidad, valor) }));
                      }}>{ESCALA_RIESGO.map((n) => <option value={n} key={n}>{n} · {IMPACTO_LABEL[n - 1]}</option>)}</select></label>
                    </div>
                    <textarea value={riesgo.mitigacion ?? ''} aria-label="Plan de mitigación" placeholder="Mitigación o contingencia…"
                      onChange={(e) => mutate(mut.updRiesgo(proyecto.id, riesgo.id, { mitigacion: e.target.value }))} />
                    <footer>
                      <select aria-label="Responsable del riesgo" value={riesgo.responsableId ?? ''} onChange={(e) => mutate(mut.updRiesgo(proyecto.id, riesgo.id, { responsableId: e.target.value || null }))}>
                        <option value="">Sin responsable</option>
                        {personasActivas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                      </select>
                      <select aria-label="Estado del riesgo" value={riesgo.estado ?? 'abierto'} onChange={(e) => mutate(mut.updRiesgo(proyecto.id, riesgo.id, { estado: e.target.value }))}>
                        <option value="abierto">Abierto</option><option value="mitigando">Mitigando</option><option value="cerrado">Cerrado</option>
                      </select>
                      {responsable && <Avatar resp={responsable} />}
                    </footer>
                  </article>
                );
              })}
              {riesgos.length === 0 && <p className="control-vacio">No hay riesgos registrados. Añade el primero para activar la matriz.</p>}
            </div>
            <form className="riesgo-nuevo" onSubmit={crearRiesgo}>
              <span className="micro-label">Nuevo riesgo</span>
              <input ref={nuevoRiesgoRef} value={nuevoRiesgo.titulo} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, titulo: e.target.value })} placeholder="Riesgo, penalidad o supuesto crítico" aria-label="Nuevo riesgo" />
              <div className="riesgo-nuevo-criterios">
                <label>Probabilidad<select value={nuevoRiesgo.probabilidad} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, probabilidad: e.target.value })}>{ESCALA_RIESGO.map((n) => <option key={n} value={n}>{n} · {PROBABILIDAD_LABEL[n - 1]}</option>)}</select></label>
                <label>Impacto<select value={nuevoRiesgo.impacto} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, impacto: e.target.value })}>{ESCALA_RIESGO.map((n) => <option key={n} value={n}>{n} · {IMPACTO_LABEL[n - 1]}</option>)}</select></label>
                <label>Responsable
                  <select aria-label="Responsable del nuevo riesgo" value={nuevoRiesgo.responsableId} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, responsableId: e.target.value })}>
                    <option value="">Sin responsable</option>{personasActivas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                  </select>
                </label>
              </div>
              <p className="riesgo-nuevo-ayuda">La exposición combina probabilidad e impacto; el puntaje se calcula automáticamente.</p>
              <textarea value={nuevoRiesgo.mitigacion} aria-label="Mitigación del nuevo riesgo" onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, mitigacion: e.target.value })} placeholder="Mitigación o plan de contingencia" />
              <button className="btn-cta" disabled={!nuevoRiesgo.titulo.trim()}><IconAgregar aria-hidden="true" /> Registrar riesgo</button>
            </form>
        </ViewRegion>

        <div className="control-rail">
          <DatosDesempenoProyecto proyecto={proyecto} mutate={mutate} />

          <ViewRegion
            eyebrow="Auditoría"
            title="Trazabilidad reciente"
            className="historial-panel"
            label="Trazabilidad reciente del control"
          >
            <ol className="historial-lista">
              {historial.map((item) => {
                const compuerta = COMPUERTAS.find((c) => c.id === item.controlId);
                const responsable = data.responsables.find((r) => r.id === item.responsableId);
                return <li key={item.id}><i aria-hidden="true" /><span><strong>{item.detalle}</strong><small>{compuerta?.titulo ?? item.controlId} · {FECHA_CORTA.format(new Date(item.fecha))}{responsable ? ` · ${responsable.nombre}` : ''}</small></span></li>;
              })}
              {historial.length === 0 && <li className="control-vacio">El primer cambio de una compuerta aparecerá aquí.</li>}
            </ol>
            <footer className="control-proveniencia"><IconParticipantes aria-hidden="true" /><span>Modelo basado en transferencia, monitoreo, conformidad y cierre del Macroproceso Pulso.</span></footer>
          </ViewRegion>
        </div>
      </div>
      {riesgoEliminar && (
        <ConfirmActionDialog
          title="Eliminar riesgo"
          subtitle={`${proyecto.codigo} · revisión antes de retirar el registro`}
          tone="destructive"
          eyebrow="Acción irreversible en la matriz"
          confirmLabel="Eliminar riesgo"
          restoreFocusRef={nuevoRiesgoRef}
          onClose={() => setRiesgoEliminar(null)}
          onConfirm={() => {
            mutate(mut.delRiesgo(proyecto.id, riesgoEliminar.id));
            setRiesgoEliminar(null);
          }}
          details={[
            { label: 'Riesgo', value: riesgoEliminar.titulo },
            { label: 'Exposición', value: `${Number(riesgoEliminar.probabilidad ?? 2) * Number(riesgoEliminar.impacto ?? 2)} puntos` },
            { label: 'Estado', value: riesgoEliminar.estado === 'cerrado' ? 'Cerrado' : riesgoEliminar.estado === 'mitigando' ? 'Mitigando' : 'Abierto' },
          ]}
          note="El registro dejará de aparecer en la matriz de riesgos del proyecto."
        >
          Revisa que el riesgo no requiera conservarse como evidencia de cierre antes de eliminarlo.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
