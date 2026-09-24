// Coordinación — tablero operativo transversal del Panorama (arquetipo
// Workbench del Contrato de Armonía v1.0.0): banda ejecutiva en fila auto y
// seis regiones hermanas de igual altura, cada una dueña de su propio scroll.
// Todo dato proviene del dominio persistido; los vacíos declaran qué se
// empezará a medir en lugar de fabricar historia.
import { useMemo } from 'react';
import { ETAPA_ESTUDIO_LABEL, fmtCorto, hoyISO } from '../../lib/domain.js';
import {
  cicloRevisionEntregables, compromisosHorizonte, desempenoRealizacion,
  flujoPlanPorProyecto, permanenciaPorFase, trabajoEnCursoPorPersona,
} from '../../lib/coordination.js';
import { Avatar, EmptyState, PeopleGroup, QuietAction, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import {
  IconActividades, IconCalendario, IconDeadline, IconEntregable, IconEquipo, IconHecha, IconHistorial,
} from '../../lib/icons.js';
import './coordinacion-cartera.css';

const formatoDesvio = (dias) => {
  if (dias == null) return '—';
  if (dias === 0) return 'Al plan';
  return dias > 0 ? `+${dias} d` : `−${Math.abs(dias)} d`;
};

const textoVentana = (actividad) => {
  if (actividad.vencida) return `Venció hace ${Math.abs(actividad.diasAlFinPlan)} d`;
  if (actividad.diasDesdeInicioPlan < 0) return `Inicia en ${-actividad.diasDesdeInicioPlan} d`;
  return `Día ${actividad.diasDesdeInicioPlan + 1} de su ventana`;
};

const textoPlazo = (item) => {
  if (item.dias < 0) return `Hace ${Math.abs(item.dias)} d`;
  if (item.dias === 0) return 'Hoy';
  return `En ${item.dias} d`;
};

export default function CoordinacionCartera({ data, hoy = hoyISO(), abrirProyecto, navegar }) {
  const lectura = useMemo(() => ({
    equipo: trabajoEnCursoPorPersona(data, hoy),
    horizonte: compromisosHorizonte(data, hoy, 30),
    flujo: flujoPlanPorProyecto(data),
    desempeno: desempenoRealizacion(data),
    revision: cicloRevisionEntregables(data, hoy),
    permanencia: permanenciaPorFase(data, hoy),
  }), [data, hoy]);
  const { equipo, horizonte, flujo, desempeno, revision, permanencia } = lectura;
  const proyectoDe = (id) => data.proyectos.find((proyecto) => proyecto.id === id);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);

  if (flujo.length === 0) {
    return (
      <ViewGrid className="coordinacion-vacia">
        <ViewRegion center flat label="Coordinación sin cartera activa">
          <EmptyState
            variant="brand"
            title="Nada que coordinar todavía"
            description="Cuando existan proyectos activos con plan de trabajo, aquí verás quién hace qué, qué se viene y cómo avanza cada frente."
          />
        </ViewRegion>
      </ViewGrid>
    );
  }

  const conTrabajo = equipo.personas.filter((persona) => persona.actividades.length > 0).length;
  // Una actividad multi-persona vive en la fila de cada asignado medible;
  // el total de actividades en curso se cuenta una sola vez por actividad.
  const enCursoTotal = new Set([
    ...equipo.personas.flatMap((persona) => persona.actividades.map((a) => `${a.kind}:${a.id}`)),
    ...equipo.sinResponsable.map((a) => `${a.kind}:${a.id}`),
  ]).size;
  const totalPlan = flujo.reduce((suma, fila) => suma + fila.total, 0);
  const abrirEntregable = (proyectoId, entregableId) => navegar?.(
    `/proyectos/${encodeURIComponent(proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(entregableId)}`
  );
  const abrirCompromiso = (item) => {
    if (item.tipo === 'entregable') abrirEntregable(item.proyectoId, item.id);
    else abrirProyecto?.(item.proyectoId, 'plan-trabajo');
  };
  const maxMedianaFase = Math.max(1, ...permanencia.etapas.map((etapa) => etapa.medianaDias ?? 0));

  return (
    <ViewGrid template="rows-band-main" className="coordinacion-page">
      <div className="view-toolbar coordinacion-banda" aria-label="Lectura ejecutiva de coordinación">
        <div className="coordinacion-banda-copy">
          <IconEquipo aria-hidden="true" />
          <span>
            <span className="micro-label">Coordinación de cartera</span>
            <strong>Quién hace qué, qué se viene y en qué va el plan</strong>
          </span>
        </div>
        <dl className="coordinacion-metricas">
          <div title="El denominador es el equipo cuantitativo (medible)"><dt>Con trabajo en curso</dt><dd className="tnum">{conTrabajo}<small>/{equipo.personas.length}</small></dd></div>
          <div><dt>Actividades en curso</dt><dd className="tnum">{enCursoTotal}</dd></div>
          <div><dt>Compromisos en 7 d</dt><dd className="tnum">{horizonte.en7}</dd></div>
          <div data-tono={horizonte.vencidos.length ? 'danger' : undefined}><dt>Fuera de fecha</dt><dd className="tnum">{horizonte.vencidos.length}</dd></div>
          <div><dt>En revisión</dt><dd className="tnum">{revision.enRevision.length}</dd></div>
        </dl>
        <div className="coordinacion-corte">
          <IconCalendario aria-hidden="true" />
          <span><small>Corte operativo</small><strong className="tnum">{fmtCorto(hoy)}</strong></span>
        </div>
      </div>

      <ViewGrid className="coordinacion-grid">
        <ViewRegion
          eyebrow="Equipo cuantitativo"
          title="Quién está haciendo qué"
          meta={`${conTrabajo} de ${equipo.personas.length} medibles en marcha`}
          flush
          bodyClassName="coord-personas"
          label="Trabajo en curso por persona"
        >
          {equipo.personas.map(({ responsableId, actividades }) => {
            const persona = personaDe(responsableId);
            if (!persona) return null;
            return (
              <article className="coord-persona" data-vacia={actividades.length ? undefined : ''} key={responsableId}>
                <header>
                  <Avatar resp={persona} />
                  <strong>{persona.nombre}</strong>
                  <b className="tnum">{actividades.length > 0 ? actividades.length : '—'}</b>
                </header>
                {actividades.length > 0 ? (
                  <ul>
                    {actividades.map((actividad) => {
                      const proyecto = proyectoDe(actividad.proyectoId);
                      return (
                        <li key={`${actividad.kind}:${actividad.id}`}>
                          <button
                            type="button"
                            onClick={() => abrirProyecto?.(actividad.proyectoId, 'plan-trabajo')}
                            title={`Abrir el plan de trabajo de ${proyecto?.nombre ?? 'este proyecto'}`}
                          >
                            <span className="coord-actividad-nombre">{actividad.nombre}</span>
                            <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? '—'} · {fmtCorto(actividad.inicio)} – {fmtCorto(actividad.fin)}</span>
                            <span className={`coord-actividad-dias tnum ${actividad.vencida ? 'is-vencida' : ''}`}>{textoVentana(actividad)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="coord-persona-vacia">Sin actividad en curso declarada</p>}
              </article>
            );
          })}
          {equipo.sinResponsable.length > 0 && (
            <p className="coord-sin-responsable">
              <strong>{equipo.sinResponsable.length} en curso sin responsable</strong>
              <span>{equipo.sinResponsable.map((actividad) => actividad.nombre).join(' · ')}</span>
            </p>
          )}
          {equipo.fueraDeMedicion > 0 && (
            <p className="coord-fuera-medicion">
              <strong>Sin medición · fuera del equipo cuantitativo</strong>
              <span>{equipo.fueraDeMedicion} {equipo.fueraDeMedicion === 1 ? 'actividad en curso pertenece' : 'actividades en curso pertenecen'} a integrantes que participan sin métricas.</span>
            </p>
          )}
          <QuietAction onClick={() => navegar?.('/equipo/carga-actual')}>Abrir carga del equipo</QuietAction>
        </ViewRegion>

        <ViewRegion
          eyebrow="Próximos 30 días"
          title="Qué se viene"
          meta={`${horizonte.en7} en 7 d · ${horizonte.en14} en 14 d · ${horizonte.en30} en 30 d`}
          flush
          bodyClassName="coord-horizonte"
          label="Compromisos por semana"
        >
          {horizonte.vencidos.length === 0 && horizonte.semanas.length === 0 ? (
            <EmptyState
              variant="compact"
              Icon={IconDeadline}
              title="Sin compromisos en 30 días"
              description="No hay macros, micros ni entregables abiertos con fecha dentro de este horizonte."
            />
          ) : (
            <>
              {horizonte.vencidos.length > 0 && (
                <section className="coord-semana is-vencidos">
                  <header><h4>Fuera de fecha</h4><b className="tnum">{horizonte.vencidos.length}</b></header>
                  <ul>{horizonte.vencidos.map((item) => <CompromisoFila key={`${item.kind}:${item.id}`} item={item} proyecto={proyectoDe(item.proyectoId)} personas={(item.responsableIds ?? []).map(personaDe)} onAbrir={abrirCompromiso} />)}</ul>
                </section>
              )}
              {horizonte.semanas.map(({ semana, items }) => (
                <section className="coord-semana" key={semana}>
                  <header><h4>Semana del {fmtCorto(semana)}</h4><b className="tnum">{items.length}</b></header>
                  <ul>{items.map((item) => <CompromisoFila key={`${item.kind}:${item.id}`} item={item} proyecto={proyectoDe(item.proyectoId)} personas={(item.responsableIds ?? []).map(personaDe)} onAbrir={abrirCompromiso} />)}</ul>
                </section>
              ))}
            </>
          )}
          <QuietAction onClick={() => navegar?.('/panorama/linea-tiempo')}>Abrir línea de tiempo</QuietAction>
        </ViewRegion>

        <ViewRegion
          eyebrow="Plan de trabajo"
          title="En qué van"
          meta={`${totalPlan} ${totalPlan === 1 ? 'actividad' : 'actividades'}`}
          bodyClassName="coord-flujo"
          label="Flujo del plan por proyecto"
        >
          <LeyendaDistribucion
            label="Estados del plan de trabajo"
            items={[
              { nombre: 'Hechas', color: 'var(--success)' },
              { nombre: 'En curso', color: 'var(--signal)' },
              { nombre: 'Pendientes', color: 'var(--surface-deep)' },
            ]}
          />
          <div className="coord-flujo-lista">
            {flujo.map((fila) => {
              const proyecto = proyectoDe(fila.proyectoId);
              if (!proyecto) return null;
              return (
                <button
                  type="button"
                  className="coord-flujo-fila"
                  key={fila.proyectoId}
                  onClick={() => abrirProyecto?.(fila.proyectoId, 'plan-trabajo')}
                  title={`Abrir el plan de trabajo de ${proyecto.nombre}`}
                >
                  <span className="coord-flujo-nombre">
                    <IconoProyecto proyecto={proyecto} size="compacto" />
                    <span>{proyecto.nombre}</span>
                  </span>
                  {fila.total > 0 ? (
                    <span className="coord-flujo-medida">
                      <PillApilada
                        size="compact"
                        titulo={`Plan de ${proyecto.nombre}: ${fila.hecha} hechas, ${fila.enCurso} en curso, ${fila.pendiente} pendientes`}
                        partes={[
                          { nombre: 'Hechas', valor: fila.hecha, color: 'var(--success)' },
                          { nombre: 'En curso', valor: fila.enCurso, color: 'var(--signal)' },
                          { nombre: 'Pendientes', valor: fila.pendiente, color: 'var(--surface-deep)' },
                        ]}
                      />
                      <b className="tnum">{fila.hecha}/{fila.total}</b>
                    </span>
                  ) : <span className="coord-flujo-sinplan">Sin plan cargado</span>}
                </button>
              );
            })}
          </div>
        </ViewRegion>

        <ViewRegion
          eyebrow="Realización confirmada"
          title="Cuánto demoran"
          meta={desempeno.confirmadas > 0
            ? `${desempeno.confirmadas} ${desempeno.confirmadas === 1 ? 'confirmada' : 'confirmadas'} · equipo medible`
            : 'Se mide desde hoy'}
          bodyClassName="coord-desempeno"
          label="Desvío entre el plan y la realización confirmada"
        >
          {desempeno.confirmadas > 0 ? (
            <>
              <div className="coord-desempeno-conteos">
                <span data-tono="adelantada"><small>Adelantadas</small><strong className="tnum">{desempeno.adelantadas}</strong></span>
                <span data-tono="a-tiempo"><small>A tiempo</small><strong className="tnum">{desempeno.aTiempo}</strong></span>
                <span data-tono="atraso"><small>Con atraso</small><strong className="tnum">{desempeno.conAtraso}</strong></span>
                <span><small>Mediana de desvío</small><strong className="tnum">{formatoDesvio(desempeno.medianaDesvioDias)}</strong></span>
              </div>
              <ul className="coord-desempeno-lista">
                {desempeno.items.slice(0, 8).map((item) => {
                  const proyecto = proyectoDe(item.proyectoId);
                  return (
                    <li key={`${item.kind}:${item.id}`}>
                      <span className="coord-desempeno-detalle">
                        <span className="coord-actividad-nombre">{item.nombre}</span>
                        <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? '—'} · plan {fmtCorto(item.finPlan)} · confirmada {fmtCorto(item.fechaConfirmada)}</span>
                      </span>
                      <b className={`coord-desvio tnum ${item.desvioDias > 0 ? 'is-atraso' : item.desvioDias < 0 ? 'is-adelanto' : ''}`}>{formatoDesvio(item.desvioDias)}</b>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="coord-medira">
              <IconHecha aria-hidden="true" />
              <strong>Aún sin realizaciones confirmadas</strong>
              <p>Cuando el Plan de trabajo confirme una actividad como realizada, aquí se comparará su fecha de confirmación con el fin planificado: a tiempo, adelantada o con atraso, con la mediana del desvío. Solo se miden las actividades del equipo cuantitativo.</p>
            </div>
          )}
          {desempeno.items.length > 0 && (
            <QuietAction onClick={() => abrirProyecto?.(desempeno.items[0].proyectoId, 'plan-trabajo')}>Abrir plan de trabajo</QuietAction>
          )}
        </ViewRegion>

        <ViewRegion
          eyebrow="Entregables"
          title="Ciclo de revisión"
          meta={revision.enRevision.length > 0
            ? `${revision.enRevision.length} en revisión ahora`
            : revision.conHistorial > 0 ? `${revision.conHistorial} con historial` : 'Se registra desde hoy'}
          bodyClassName="coord-revision"
          label="Ciclo de revisión de entregables"
        >
          {revision.conHistorial > 0 || revision.enRevision.length > 0 ? (
            <>
              <div className="coord-desempeno-conteos coord-revision-metricas">
                <span><small>Pases a revisión</small><strong className="tnum">{revision.pasesARevision}</strong></span>
                <span data-tono={revision.reincidencias > 0 ? 'atraso' : undefined}><small>Con reingreso</small><strong className="tnum">{revision.reincidencias}</strong></span>
                <span><small>Revisión → aprobación</small><strong className="tnum">{revision.medianaDiasRevision != null ? `${revision.medianaDiasRevision} d` : 'Sin ciclos cerrados'}</strong></span>
              </div>
              {revision.enRevision.length > 0 ? (
                <ul className="coord-revision-lista">
                  {revision.enRevision.map((entregable) => {
                    const proyecto = proyectoDe(entregable.proyectoId);
                    return (
                      <li key={entregable.id}>
                        <button
                          type="button"
                          onClick={() => abrirEntregable(entregable.proyectoId, entregable.id)}
                          title={`Abrir ${entregable.nombre} en Insumos y entregables`}
                        >
                          <span className="coord-actividad-nombre">{entregable.nombre}</span>
                          <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? '—'} · compromiso {fmtCorto(entregable.fecha)}</span>
                          <span className={`coord-actividad-dias tnum ${entregable.diasEnRevision != null && entregable.diasEnRevision >= 7 ? 'is-vencida' : ''}`}>
                            {entregable.diasEnRevision != null
                              ? `${entregable.diasEnRevision} d esperando`
                              : 'Espera sin registro previo'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="coord-nota">Nada espera revisión en este momento.</p>}
            </>
          ) : (
            <div className="coord-medira">
              <IconEntregable aria-hidden="true" />
              <strong>El historial de revisiones se registra desde hoy</strong>
              <p>Cada cambio de estado de un entregable queda trazado. Con esos registros se medirá cuántas veces vuelve a revisión y cuánto tarda cada aprobación; no se reconstruye historia previa.</p>
            </div>
          )}
        </ViewRegion>

        <ViewRegion
          eyebrow="Fases del estudio"
          title="Permanencia por fase"
          meta={permanencia.proyectosConHistorial > 0
            ? `${permanencia.proyectosConHistorial} ${permanencia.proyectosConHistorial === 1 ? 'proyecto' : 'proyectos'} con historial`
            : 'Se mide desde hoy'}
          bodyClassName="coord-permanencia"
          label="Tiempo real por fase del estudio"
        >
          {permanencia.etapas.length > 0 ? (
            <div className="coord-permanencia-lista">
              {permanencia.etapas.map((etapa) => (
                <div className="coord-fase" key={etapa.etapa}>
                  <span className="coord-fase-nombre">{ETAPA_ESTUDIO_LABEL[etapa.etapa]}</span>
                  <span className="coord-fase-barra" aria-hidden="true"><i style={{ '--fase-share': Math.max(0.04, (etapa.medianaDias ?? 0) / maxMedianaFase) }} /></span>
                  <span className="coord-fase-datos">
                    <strong className="tnum">{etapa.medianaDias} d</strong>
                    <small className="tnum">{etapa.estancias + etapa.abiertas} {etapa.estancias + etapa.abiertas === 1 ? 'tramo' : 'tramos'}{etapa.abiertas > 0 ? ` · ${etapa.abiertas} en curso` : ''}</small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="coord-medira">
              <IconHistorial aria-hidden="true" />
              <strong>El tiempo por fase se acumula desde los cambios registrados</strong>
              <p>Cuando un proyecto cambie de etapa del estudio, el tramo queda fechado y aquí se verá la permanencia real agregada de la cartera, con la mediana de días por fase.</p>
            </div>
          )}
          <QuietAction onClick={() => navegar?.('/panorama/vista-general?enfoque=etapas')}>Abrir mapa de etapas</QuietAction>
        </ViewRegion>
      </ViewGrid>
    </ViewGrid>
  );
}

function CompromisoFila({ item, proyecto, personas = [], onAbrir }) {
  const Icono = item.tipo === 'entregable' ? IconEntregable : IconActividades;
  const asignados = personas.filter(Boolean);
  return (
    <li>
      <button
        type="button"
        onClick={() => onAbrir(item)}
        title={item.tipo === 'entregable'
          ? `Abrir ${item.nombre} en Insumos y entregables`
          : `Abrir el plan de trabajo de ${proyecto?.nombre ?? 'este proyecto'}`}
      >
        <span className="coord-compromiso-icono"><Icono aria-hidden="true" /></span>
        <span className="coord-compromiso-detalle">
          <span className="coord-actividad-nombre">{item.nombre}</span>
          <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? '—'} · {fmtCorto(item.fecha)}</span>
        </span>
        <span className="coord-compromiso-cierre">
          {asignados.length > 0
            ? <PeopleGroup people={asignados} limit={3} className="coord-compromiso-personas" />
            : <span className="coord-compromiso-sin" title="Sin responsable asignado">–</span>}
          <b className={`coord-actividad-dias tnum ${item.dias < 0 ? 'is-vencida' : ''}`}>{textoPlazo(item)}</b>
        </span>
      </button>
    </li>
  );
}
