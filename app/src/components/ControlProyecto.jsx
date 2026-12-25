import { leerEspacio } from '../lib/espacio.js';
import { useId, useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import * as mut from '../lib/mutators.js';
import {
  IconAgregar, IconEliminar, IconExposicion, IconParticipantes, IconRiesgo,
} from '../lib/icons.js';
import { Avatar, EmptyState, IconButton, Progress, ViewRegion } from './ui.jsx';
import DatosDesempenoProyecto from './DatosDesempenoProyecto.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { sugerirResponsableCompuerta } from '../lib/responsibility-governance.js';
import { responsablesActivos } from '../lib/team-management.js';
import { proyectoFinalizado } from '../lib/project-lifecycle.js';
import { contar, fmtCorto, fmtFechaHora } from '../lib/domain.js';
import { entregableCerrado, entregableNoAplica } from '../lib/domain.js';
import './control-proyecto.css';
import SelectorFecha from './SelectorFecha.jsx';
import { piezasDeNota } from '../lib/texto-corto.js';
import { useGuardarAlSalir } from './useGuardarAlSalir.js';
import { colorPintado } from '../lib/colorProyecto.js';

function CampoEvidencia({ valor, onGuardar }) {
  const [escrito, setEscrito] = useState(null);
  const guardar = useGuardarAlSalir(escrito != null && escrito !== valor ? () => onGuardar(escrito) : null);
  return (
    <textarea value={escrito ?? valor} placeholder="Enlace, acuerdo, observación o criterio pendiente"
      onChange={(e) => setEscrito(e.target.value)} onBlur={() => { guardar(); setEscrito(null); }} />
  );
}

const COMPUERTAS = [
  {
    id: 'transferencia', numero: '01', titulo: 'Transferencia y asignación',
    descripcion: 'Alcance, objetivos, productos, presupuesto, riesgos y gestor transferidos.',
    evidencia: 'Acta de transferencia, código presupuestal, gestor notificado',
  },
  {
    id: 'planificacion', numero: '02', titulo: 'Planificación inicial',
    descripcion: 'Plan, Gantt, funciones, penalidades y contingencias acordados.',
    evidencia: 'Cronograma aprobado, reunión inicial, matriz de funciones',
  },
  {
    id: 'instrumentos', numero: '03', titulo: 'Instrumentos y muestra',
    descripcion: 'Instrumentos, instructivos y diseño muestral validados con el cliente.',
    evidencia: 'Informe metodológico, acta de exposición, aprobación del cliente',
  },
  {
    id: 'campo', numero: '04', titulo: 'Piloto y trabajo de campo',
    descripcion: 'Capacitación, piloto, incidencias, base recolectada y lecciones monitoreadas.',
    evidencia: 'Reporte de piloto/campo, base revisada, incidencias resueltas',
  },
  {
    id: 'productos', numero: '05', titulo: 'Productos y observaciones',
    descripcion: 'Productos revisados, expuestos y subsanados hasta obtener aprobación.',
    evidencia: 'Carta de entrega, acta de exposición, conformidad del producto',
  },
  {
    id: 'cierre', numero: '06', titulo: 'Conformidad y cierre',
    descripcion: 'Facturación, gastos, pagos, conformidad, evaluación y lecciones cerrados.',
    evidencia: 'Conformidad firmada, liquidación, presentación de cierre',
  },
];

const ESTADOS = {
  pendiente: { label: 'Pendiente', clase: 'pendiente' },
  en_revision: { label: 'En revisión', clase: 'revision' },
  aprobado: { label: 'Cumplido', clase: 'aprobado' },
  bloqueado: { label: 'Bloqueado', clase: 'bloqueado' },
  no_aplica: { label: 'No aplica', clase: 'no-aplica' },
};

const ETAPAS_POSTERIORES = ['preprocesamiento', 'procesamiento', 'entregables', 'revision', 'cierre'];

function estadoSugerido(data, proyecto, id) {
  const macros = data.macros.filter((m) => m.proyectoId === proyecto.id);
  // Lo que ya no aplica no se espera: con uno así el control nunca se cumplía.
  const productos = proyecto.entregables.filter((e) => !entregableNoAplica(e));
  const entregados = productos.filter((e) => entregableCerrado(e)).length;
  if (id === 'transferencia') return proyecto.asignaciones?.length && proyecto.codigo ? 'aprobado' : 'en_revision';
  if (id === 'planificacion') return proyecto.etapas.length && macros.length ? 'aprobado' : proyecto.etapas.length ? 'en_revision' : 'pendiente';
  if (id === 'instrumentos') return proyecto.insumos.length ? 'en_revision' : 'pendiente';
  if (id === 'campo') {
    if (ETAPAS_POSTERIORES.includes(proyecto.etapaEstudio)) return 'aprobado';
    return ['campo', 'supervision'].includes(proyecto.etapaEstudio) ? 'en_revision' : 'pendiente';
  }
  if (id === 'productos') return productos.length && entregados === productos.length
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

// Un riesgo antiguo solo dice su nivel: de ahí sale la probabilidad, la misma
// en la tarjeta, la matriz y la suma.
const probabilidadDe = (r) => Number(r.probabilidad ?? (r.nivel === 'alto' ? 3 : r.nivel === 'bajo' ? 1 : 2));

const NIVEL_LABEL = { alto: 'Alto', medio: 'Medio', bajo: 'Bajo' };
const ESCALA_RIESGO = [1, 2, 3, 4, 5];
const PROBABILIDAD_LABEL = ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta'];
const IMPACTO_LABEL = ['Insignificante', 'Menor', 'Moderado', 'Mayor', 'Crítico'];

const ESTADO_RIESGO_LABEL = { abierto: 'abierto', mitigando: 'mitigando', cerrado: 'cerrado' };

export default function ControlProyecto({ data, proyecto, mutate }) {
  const toast = useToast();
  const personasActivas = responsablesActivos(data);
  const { metodologia } = leerEspacio(data);
  // Quien ya se retiró sigue a cargo hasta que se elija a otra persona: sin su
  // nombre en la lista, el campo salía en blanco.
  const opcionesPersona = (actualId) => {
    const actual = actualId && !personasActivas.some((r) => r.id === actualId) && data.responsables.find((r) => r.id === actualId);
    return (actual ? [...personasActivas, actual] : personasActivas).map((r) => <option key={r.id} value={r.id}>{r.nombre}{r === actual ? ', ya no está en el equipo' : ''}</option>);
  };
  // Los selectores del riesgo cambian con un clic y sin confirmación (U27):
  // dejan aviso con Deshacer. Título y mitigación se escriben y no lo necesitan.
  const cambiarRiesgo = (riesgo, patch, detalle) => aplicarConDeshacer({
    toast,
    mutate,
    cambio: mut.updRiesgo(proyecto.id, riesgo.id, patch),
    colecciones: ['proyectos'],
    mensaje: `"${riesgo.titulo || 'Riesgo'}": ${detalle}`,
    uniqueID: 'cambio-riesgo',
  });
  const [nuevoRiesgo, setNuevoRiesgo] = useState({
    titulo: '', probabilidad: '2', impacto: '2', responsableId: '', fechaRevision: '', mitigacion: '',
  });
  const [riesgoEliminar, setRiesgoEliminar] = useState(null);
  const nuevoRiesgoRef = useRef(null);
  const nuevoRiesgoId = useId();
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
  const exposicion = riesgosAbiertos.reduce((acc, r) => acc + probabilidadDe(r) * Number(r.impacto ?? 2), 0);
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
    <div className="control-proyecto" style={{ '--p-color': colorPintado(proyecto.color) }}>
      <header className="panel control-hero">
        {/* Cabecera en una barra (U38, como la del Plan): la descripción y las
            cifras en línea, sin recuadros por número. */}
        <p className="control-hero-texto">Controles por etapa, riesgos y evidencia del proyecto, según la metodología {metodologia}</p>
        <dl className="control-kpis cifras-en-linea" aria-label="Resumen de controles y riesgos del proyecto">
          <div><dd className="tnum">{progreso}%</dd><dt>de controles cumplidos</dt><dd className="cifras-barra"><Progress pct={progreso} label="Controles cumplidos" /></dd></div>
          {/* Sin bloqueos ni riesgos, «0 controles bloqueados · 0 riesgos
              abiertos · 0 puntos de riesgo» era una fila de ceros (18 dic):
              cada cifra sale cuando hay algo que contar. */}
          {bloqueadas > 0 && <div data-tono="danger"><dd className="tnum">{bloqueadas}</dd><dt>{bloqueadas === 1 ? 'control bloqueado' : 'controles bloqueados'}</dt></div>}
          {riesgosAbiertos.length > 0 && <div><dd className="tnum">{riesgosAbiertos.length}</dd><dt>{riesgosAbiertos.length === 1 ? 'riesgo abierto' : 'riesgos abiertos'}</dt></div>}
          {exposicion > 0 && (
            <div data-tono={exposicion >= 15 ? 'warn' : undefined} title="Suma de probabilidad × impacto de los riesgos abiertos">
              <dd className="tnum">{exposicion}</dd><dt>{exposicion === 1 ? 'punto de riesgo' : 'puntos de riesgo'}</dt>
            </div>
          )}
        </dl>
      </header>

      <div className="control-cuerpo">
        <ViewRegion
          eyebrow={`Metodología ${metodologia}`}
          title="Controles por etapa"
          meta={<span className="chip chip--info tnum">{aprobadas}/{compuertas.length} cumplidos</span>}
          className="compuertas-panel"
          flush
          label="Controles por etapa del proyecto"
        >
          <div className="compuertas-lista">
            {compuertas.map((control) => {
              const estado = ESTADOS[control.estado] ?? ESTADOS.pendiente;
              const responsable = data.responsables.find((r) => r.id === control.responsableId);
              const responsableSugerido = responsable
                ? null
                : sugerirResponsableCompuerta(data, proyecto.id, control.id);
              return (
                <article className="compuerta-fila" data-estado={estado.clase} data-destacable={`control:${control.id}`} key={control.id}>
                  <span className="compuerta-paso tnum">{control.numero}</span>
                  <div className="compuerta-cuerpo">
                    <header>
                      <div>
                        <h3>{control.titulo}</h3>
                        <p>{piezasDeNota(control.descripcion).join(', ')}</p>
                      </div>
                      <span className="compuerta-estado">
                        <strong><i aria-hidden="true" />{estado.label}</strong>
                        {control.sugerido && <small title="ArtTracker calcula este estado con la ficha y el cronograma. Cámbialo para fijarlo.">Calculado con los datos</small>}
                      </span>
                    </header>
                    <div className="compuerta-criterio"><strong>Evidencia esperada</strong><span>{String(control.evidencia ?? '').split(/\s+·\s+/).join(', ')}</span></div>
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
                            {opcionesPersona(control.responsableId)}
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
                            Sugerido: {responsableSugerido.nombre}
                          </button>
                        )}
                      </div>
                      <label>Fecha límite
                        <SelectorFecha etiqueta="Fecha límite" permiteVaciar valor={control.fechaObjetivo || null} onCambio={(v) => actualizarControl(control, { fechaObjetivo: v ?? '' }, 'Fecha límite actualizada')} />
                      </label>
                    </div>
                    <label className="compuerta-nota">Nota o evidencia
                      <CampoEvidencia key={control.id} valor={control.nota ?? ''}
                        onGuardar={(nota) => actualizarControl(control, { nota }, 'Evidencia actualizada')} />
                    </label>
                  </div>
                </article>
              );
            })}
          </div>
        </ViewRegion>

        <ViewRegion
          eyebrow="Matriz de riesgos"
          title="Riesgos y contingencias"
          meta={riesgosAbiertos.length > 0 ? <span className="tnum riesgo-total">{riesgosAbiertos.length}</span> : null}
          className="riesgos-panel"
          label="Riesgos y contingencias del proyecto"
        >
            <div className="risk-heatmap" role="grid" aria-label="Matriz de riesgo de cinco por cinco, con la probabilidad en filas y el impacto en columnas">
              <span className="risk-heatmap-row" role="row">
                <span className="risk-heatmap-axis" aria-hidden="true" />
                {ESCALA_RIESGO.map((impacto) => <span className="risk-heatmap-axis tnum" role="columnheader" key={`impacto-${impacto}`} title={IMPACTO_LABEL[impacto - 1]}>{impacto}</span>)}
              </span>
              {[...ESCALA_RIESGO].reverse().map((probabilidad) => (
                <span className="risk-heatmap-row" role="row" key={`probabilidad-${probabilidad}`}>
                  <span className="risk-heatmap-axis tnum" role="rowheader" title={PROBABILIDAD_LABEL[probabilidad - 1]}>{probabilidad}</span>
                  {ESCALA_RIESGO.map((impacto) => {
                    const conteo = riesgosAbiertos.filter((riesgo) => probabilidadDe(riesgo) === probabilidad && Number(riesgo.impacto ?? 2) === impacto).length;
                    const nivel = nivelRiesgo(probabilidad, impacto);
                    return <span className="risk-heatmap-cell tnum" role="gridcell" data-nivel={nivel} data-occupied={conteo > 0 || undefined} aria-label={`Probabilidad ${probabilidad}, impacto ${impacto}: ${contar(conteo, 'riesgo', 'riesgos')}`} key={`${probabilidad}-${impacto}`}>{conteo || ''}</span>;
                  })}
                </span>
              ))}
              <small><span>Filas: probabilidad</span> <span>Columnas: impacto</span></small>
            </div>
            <div className="riesgos-lista">
              {riesgos.map((riesgo) => {
                const probabilidad = probabilidadDe(riesgo);
                const impacto = Number(riesgo.impacto ?? 2);
                const nivel = nivelRiesgo(probabilidad, impacto);
                const responsable = data.responsables.find((r) => r.id === riesgo.responsableId);
                return (
                  <article className="riesgo-card" data-nivel={nivel} data-cerrado={riesgo.estado === 'cerrado' || undefined} data-destacable={`riesgo:${riesgo.id}`} key={riesgo.id}>
                    <header>
                      <span className="riesgo-nivel"><IconExposicion aria-hidden="true" /> {NIVEL_LABEL[nivel]} <b className="tnum">{probabilidad * impacto}</b></span>
                      <IconButton danger label={`Eliminar riesgo ${riesgo.titulo}`} tooltip="Eliminar riesgo" Icon={IconEliminar} onClick={() => setRiesgoEliminar(riesgo)} />
                    </header>
                    <input className="riesgo-titulo" value={riesgo.titulo} aria-label="Título del riesgo"
                      onChange={(e) => mutate(mut.updRiesgo(proyecto.id, riesgo.id, { titulo: e.target.value }))} />
                    <div className="riesgo-matriz">
                      <label>Probabilidad<select value={probabilidad} onChange={(e) => {
                        const valor = Number(e.target.value); cambiarRiesgo(riesgo, { probabilidad: valor, nivel: nivelRiesgo(valor, impacto) }, `probabilidad ${valor}`);
                      }}>{ESCALA_RIESGO.map((n) => <option value={n} key={n} data-titulo={PROBABILIDAD_LABEL[n - 1]} data-detalle={`Nivel ${n} de 5`} data-nivel={n}>{PROBABILIDAD_LABEL[n - 1]} ({n})</option>)}</select></label>
                      <label>Impacto<select value={impacto} onChange={(e) => {
                        const valor = Number(e.target.value); cambiarRiesgo(riesgo, { impacto: valor, nivel: nivelRiesgo(probabilidad, valor) }, `impacto ${valor}`);
                      }}>{ESCALA_RIESGO.map((n) => <option value={n} key={n} data-titulo={IMPACTO_LABEL[n - 1]} data-detalle={`Nivel ${n} de 5`} data-nivel={n}>{IMPACTO_LABEL[n - 1]} ({n})</option>)}</select></label>
                    </div>
                    <textarea value={riesgo.mitigacion ?? ''} aria-label="Plan de mitigación" placeholder="Mitigación o contingencia"
                      onChange={(e) => mutate(mut.updRiesgo(proyecto.id, riesgo.id, { mitigacion: e.target.value }))} />
                    <footer>
                      <select aria-label="Responsable del riesgo" value={riesgo.responsableId ?? ''} onChange={(e) => cambiarRiesgo(riesgo, { responsableId: e.target.value || null }, e.target.value ? `responsable ${personasActivas.find((r) => r.id === e.target.value)?.nombre ?? ''}` : 'sin responsable')}>
                        <option value="">Sin responsable</option>
                        {opcionesPersona(riesgo.responsableId)}
                      </select>
                      <select aria-label="Estado del riesgo" value={riesgo.estado ?? 'abierto'} onChange={(e) => cambiarRiesgo(riesgo, { estado: e.target.value }, `estado ${ESTADO_RIESGO_LABEL[e.target.value] ?? e.target.value}`)}>
                        <option value="abierto">Abierto</option><option value="mitigando">Mitigando</option><option value="cerrado">Cerrado</option>
                      </select>
                      {responsable && <Avatar resp={responsable} />}
                    </footer>
                    {/* Revisar el riesgo en una fecha: las alertas avisan cuando
                        pasa, así que tiene que poder escribirse aquí. */}
                    <label className="riesgo-revision">Próxima revisión
                      <SelectorFecha etiqueta={`Próxima revisión de ${riesgo.titulo}`} permiteVaciar valor={riesgo.fechaRevision || null}
                        onCambio={(v) => cambiarRiesgo(riesgo, { fechaRevision: v ?? '' }, v ? `revisión el ${fmtCorto(v)}` : 'sin fecha de revisión')} />
                    </label>
                  </article>
                );
              })}
              {/* Vacío con su acción (U14): el formulario queda bajo el desplazamiento
                  de la tarjeta; el botón lo trae a la vista y enfoca el título. */}
              {riesgos.length === 0 && (
                <EmptyState variant="compact" Icon={IconRiesgo}
                  title="Sin riesgos registrados"
                  description="Registra el primero para verlo en la matriz"
                  actions={(
                    <button type="button" className="btn-ghost" onClick={() => {
                      nuevoRiesgoRef.current?.scrollIntoView({ block: 'nearest' });
                      nuevoRiesgoRef.current?.focus({ preventScroll: true });
                    }}><IconAgregar aria-hidden="true" /> Registrar el primer riesgo</button>
                  )} />
              )}
            </div>
            <form className="riesgo-nuevo" onSubmit={crearRiesgo}>
              {/* Rótulos visibles: el texto de ejemplo desaparece al escribir. */}
              <label className="micro-label" htmlFor={nuevoRiesgoId}>Nuevo riesgo</label>
              <input id={nuevoRiesgoId} ref={nuevoRiesgoRef} value={nuevoRiesgo.titulo} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, titulo: e.target.value })} placeholder="Riesgo, penalidad o supuesto crítico" />
              <div className="riesgo-nuevo-criterios">
                <label>Probabilidad<select value={nuevoRiesgo.probabilidad} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, probabilidad: e.target.value })}>{ESCALA_RIESGO.map((n) => <option key={n} value={n} data-titulo={PROBABILIDAD_LABEL[n - 1]} data-detalle={`Nivel ${n} de 5`} data-nivel={n}>{PROBABILIDAD_LABEL[n - 1]} ({n})</option>)}</select></label>
                <label>Impacto<select value={nuevoRiesgo.impacto} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, impacto: e.target.value })}>{ESCALA_RIESGO.map((n) => <option key={n} value={n} data-titulo={IMPACTO_LABEL[n - 1]} data-detalle={`Nivel ${n} de 5`} data-nivel={n}>{IMPACTO_LABEL[n - 1]} ({n})</option>)}</select></label>
                <label>Responsable
                  <select aria-label="Responsable del nuevo riesgo" value={nuevoRiesgo.responsableId} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, responsableId: e.target.value })}>
                    <option value="">Sin responsable</option>{personasActivas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                  </select>
                </label>
              </div>
              <p className="riesgo-nuevo-ayuda"><span>El nivel de riesgo es probabilidad × impacto</span><span>Se calcula solo</span></p>
              <label className="riesgo-nuevo-campo">Próxima revisión
                <SelectorFecha etiqueta="Próxima revisión del nuevo riesgo" permiteVaciar valor={nuevoRiesgo.fechaRevision || null}
                  onCambio={(v) => setNuevoRiesgo({ ...nuevoRiesgo, fechaRevision: v ?? '' })} />
              </label>
              <label className="riesgo-nuevo-campo">Mitigación
                <textarea value={nuevoRiesgo.mitigacion} onChange={(e) => setNuevoRiesgo({ ...nuevoRiesgo, mitigacion: e.target.value })} placeholder="Mitigación o plan de contingencia" />
              </label>
              <button className="btn-cta" disabled={!nuevoRiesgo.titulo.trim()}
                title={nuevoRiesgo.titulo.trim() ? undefined : 'Escribe el riesgo arriba para registrarlo'}><IconAgregar aria-hidden="true" /> Registrar riesgo</button>
            </form>
        </ViewRegion>

        <div className="control-rail">
          <DatosDesempenoProyecto proyecto={proyecto} mutate={mutate} />

          <ViewRegion
            eyebrow="Historial"
            title="Cambios recientes"
            className="historial-panel"
            label="Cambios recientes"
          >
            <ol className="historial-lista">
              {historial.map((item) => {
                const compuerta = COMPUERTAS.find((c) => c.id === item.controlId);
                const responsable = data.responsables.find((r) => r.id === item.responsableId);
                return <li key={item.id}><i aria-hidden="true" /><span><strong>{item.detalle}</strong><small>{compuerta?.titulo ?? item.controlId}, {fmtFechaHora(item.fecha)}{responsable ? `, ${responsable.nombre}` : ''}</small></span></li>;
              })}
              {historial.length === 0 && <li className="control-vacio">Aquí verás cada cambio de estado de los controles</li>}
            </ol>
            <footer className="control-proveniencia"><IconParticipantes aria-hidden="true" /><span>Basado en la metodología {metodologia}.</span></footer>
          </ViewRegion>
        </div>
      </div>
      {riesgoEliminar && (
        <ConfirmActionDialog
          title="Eliminar riesgo"
          subtitle={`${proyecto.codigo}, Matriz de riesgos`}
          tone="destructive"
          eyebrow="No se puede deshacer"
          confirmLabel="Eliminar riesgo"
          restoreFocusRef={nuevoRiesgoRef}
          onClose={() => setRiesgoEliminar(null)}
          onConfirm={() => {
            mutate(mut.delRiesgo(proyecto.id, riesgoEliminar.id));
            setRiesgoEliminar(null);
          }}
          details={[
            { label: 'Riesgo', value: riesgoEliminar.titulo },
            { label: 'Nivel de riesgo', value: `${probabilidadDe(riesgoEliminar) * Number(riesgoEliminar.impacto ?? 2)} de 25` },
            { label: 'Estado', value: riesgoEliminar.estado === 'cerrado' ? 'Cerrado' : riesgoEliminar.estado === 'mitigando' ? 'Mitigando' : 'Abierto' },
          ]}
          note="El registro dejará de aparecer en la matriz de riesgos del proyecto."
        >
          Si necesitas conservarlo para el cierre del proyecto, márcalo como cerrado en vez de eliminarlo.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
