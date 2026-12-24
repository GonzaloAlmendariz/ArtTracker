// Coordinación — tablero operativo transversal del Panorama (arquetipo
// Workbench del Contrato de Armonía v1.0.0): banda ejecutiva en fila auto y
// seis regiones hermanas de igual altura, cada una dueña de su propio scroll.
// Todo dato proviene del dominio persistido; los vacíos declaran qué se
// empezará a medir en lugar de fabricar historia.
import { useMemo, useState } from 'react';
import { contar, conteoDeEstados, ETAPA_ESTUDIO_LABEL, fmtCorto, hoyISO } from '../../lib/domain.js';
import {
  cicloRevisionEntregables, compromisosHorizonte, desempenoRealizacion,
  flujoPlanPorProyecto, permanenciaPorFase, trabajoEnCursoPorPersona,
} from '../../lib/coordination.js';
import {
  AppViewSwitcher, Avatar, EmptyState, PeopleGroup, QuietAction, ViewGrid, ViewRegion,
} from '../../components/ui.jsx';
import { LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import {
  IconActividades, IconCalendario, IconCompuerta, IconDeadline, IconEntregable, IconEquipo, IconHecha, IconHistorial,
} from '../../lib/icons.js';
import FiltroEnfoque, { useEnfoqueEnUrl } from '../../components/FiltroEnfoque.jsx';
import { ALCANCE_ENFOQUE_LABEL, alcanceEfectivo, filtrarHorizonte, filtrarPorEnfoque } from '../../lib/enfoque.js';
import './coordinacion-cartera.css';

const formatoDesvio = (dias) => {
  if (dias == null) return 'Sin datos';
  if (dias === 0) return 'Al plan';
  return dias > 0 ? `+${contar(dias, 'día', 'días')}` : `−${contar(Math.abs(dias), 'día', 'días')}`;
};

const textoVentana = (actividad) => {
  if (actividad.enEspera) return 'En espera';
  if (actividad.vencida) return `Venció hace ${contar(Math.abs(actividad.diasAlFinPlan), 'día', 'días')}`;
  if (actividad.diasDesdeInicioPlan < 0) return `Inicia en ${contar(-actividad.diasDesdeInicioPlan, 'día', 'días')}`;
  return `Día ${actividad.diasDesdeInicioPlan + 1} del plan`;
};

// «Qué se viene»: por defecto solo las fechas que importan al dueño (fecha
// final, entregables al cliente y controles de etapa); «Todo» suma macros y micros.
const ALCANCES_HORIZONTE = [
  { id: 'clave', label: 'Fechas clave', title: 'Fecha final, entregables y controles de etapa' },
  { id: 'todo', label: 'Todo', title: 'También macros y micros del plan de trabajo' },
];

const ICONO_COMPROMISO = {
  'fecha-final': IconDeadline,
  entregable: IconEntregable,
  control: IconCompuerta,
};

export const claveCompromiso = (item) => `${item.kind}:${item.proyectoId}:${item.id}`;

const textoPlazo = (item) => {
  if (item.dias < 0) return `Hace ${contar(Math.abs(item.dias), 'día', 'días')}`;
  if (item.dias === 0) return 'Hoy';
  return `En ${contar(item.dias, 'día', 'días')}`;
};

export default function CoordinacionCartera({ data, hoy = hoyISO(), abrirProyecto, navegar, soloMedidas = false }) {
  const lectura = useMemo(() => ({
    equipo: trabajoEnCursoPorPersona(data, hoy),
    horizonte: compromisosHorizonte(data, hoy, 30),
    flujo: flujoPlanPorProyecto(data, hoy),
    desempeno: desempenoRealizacion(data),
    revision: cicloRevisionEntregables(data, hoy),
    permanencia: permanenciaPorFase(data, hoy),
  }), [data, hoy]);
  const [alcanceHorizonte, setAlcanceHorizonte] = useState('clave');
  const { equipo, flujo, desempeno, revision, permanencia } = lectura;
  // Enfoque (F5): «Qué se viene» y sus conteos de la banda se recortan a lo
  // que le toca al dueño o a su equipo y, si lo pide, a proyectos aprobados.
  const enfoque = useEnfoqueEnUrl();
  const alcance = alcanceEfectivo(data, enfoque.alcance);
  const horizonte = useMemo(() => {
    const base = alcanceHorizonte === 'clave' ? lectura.horizonte.clave : lectura.horizonte;
    if (alcance === 'todo' && !enfoque.soloAprobados) return base;
    return filtrarHorizonte(base, (items) => filtrarPorEnfoque(items, data, { alcance, soloAprobados: enfoque.soloAprobados }));
  }, [lectura.horizonte, alcanceHorizonte, alcance, enfoque.soloAprobados, data]);
  const conEnfoque = alcance !== 'todo' || enfoque.soloAprobados;
  const textoEnfoque = [
    alcance !== 'todo' && ALCANCE_ENFOQUE_LABEL[alcance].toLocaleLowerCase('es'),
    enfoque.soloAprobados && 'solo aprobados',
  ].filter(Boolean).join(', ');
  const proyectoDe = (id) => data.proyectos.find((proyecto) => proyecto.id === id);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);

  if (flujo.length === 0) {
    if (soloMedidas) return null;
    return (
      <ViewGrid className="coordinacion-vacia">
        <ViewRegion center flat label="Coordinación sin proyectos activos">
          <EmptyState
            variant="brand"
            title="Nada que coordinar todavía"
            description="Cuando existan proyectos activos con plan de trabajo, aquí aparecen las funciones, las próximas fechas y el avance de cada uno."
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
    else if (item.tipo === 'control') {
      navegar?.(`/proyectos/${encodeURIComponent(item.proyectoId)}/control-riesgos?control=${encodeURIComponent(item.id)}`);
    } else if (item.tipo === 'fecha-final') abrirProyecto?.(item.proyectoId, 'ficha');
    else if (item.tipo === 'actividad' && ['macro', 'micro'].includes(item.kind)) abrirProyecto?.(item.proyectoId, `plan-trabajo?actividad=${encodeURIComponent(`${item.kind}:${item.id}`)}`);
    else abrirProyecto?.(item.proyectoId, 'plan-trabajo');
  };
  const soloClave = alcanceHorizonte === 'clave';
  const maxMedianaFase = Math.max(1, ...permanencia.etapas.map((etapa) => etapa.medianaDias ?? 0));

  // Vistas por rol (16 dic, A2): las tres medidas de cómo trabaja el área
  // también van, plegadas, al pie de Todos los proyectos.
  const medidas = (
    <>
        <ViewRegion
          eyebrow="Hechas y confirmadas"
          title="Plazos cumplidos"
          meta={desempeno.confirmadas > 0
            ? `${desempeno.confirmadas} ${desempeno.confirmadas === 1 ? 'confirmada' : 'confirmadas'} del equipo cuantitativo`
            : 'Se mide desde hoy'}
          bodyClassName="coord-desempeno"
          label="Diferencia entre el plan y las actividades hechas"
        >
          {desempeno.confirmadas > 0 ? (
            <>
              <div className="coord-desempeno-conteos">
                {desempeno.adelantadas > 0 && <span data-tono="adelantada"><small>Adelantadas</small><strong className="tnum">{desempeno.adelantadas}</strong></span>}
                {desempeno.aTiempo > 0 && <span data-tono="a-tiempo"><small>A tiempo</small><strong className="tnum">{desempeno.aTiempo}</strong></span>}
                {desempeno.conAtraso > 0 && <span data-tono="atraso"><small>Con atraso</small><strong className="tnum">{desempeno.conAtraso}</strong></span>}
                <span><small>Diferencia habitual con el plan</small><strong className="tnum">{formatoDesvio(desempeno.medianaDesvioDias)}</strong></span>
              </div>
              <ul className="coord-desempeno-lista">
                {desempeno.items.slice(0, 8).map((item) => {
                  const proyecto = proyectoDe(item.proyectoId);
                  return (
                    <li key={`${item.kind}:${item.id}`}>
                      <span className="coord-desempeno-detalle">
                        <span className="coord-actividad-nombre">{item.nombre}</span>
                        <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? 'Sin proyecto'}, prevista el {fmtCorto(item.finPlan)}, confirmada el {fmtCorto(item.fechaConfirmada)}</span>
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
              <strong>Aún no hay actividades confirmadas como hechas</strong>
              <p>Cuando confirmes actividades como hechas en el Plan, verás aquí si terminaron a tiempo, antes o con atraso. Solo cuentan las actividades del equipo cuantitativo.</p>
            </div>
          )}
          {desempeno.items.length > 0 && (
            <QuietAction onClick={() => abrirProyecto?.(desempeno.items[0].proyectoId, 'plan-trabajo')}>Abrir el Plan</QuietAction>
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
                <span><small>Envíos a revisión</small><strong className="tnum">{revision.pasesARevision}</strong></span>
                {revision.reincidencias > 0 && <span data-tono="atraso"><small>Con más de un envío</small><strong className="tnum">{revision.reincidencias}</strong></span>}
                <span><small>De revisión a aprobación</small><strong className="tnum">{revision.medianaDiasRevision != null ? contar(revision.medianaDiasRevision, 'día', 'días') : 'Sin ciclos cerrados'}</strong></span>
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
                          title={`Abrir ${entregable.nombre} en Entregables`}
                        >
                          <span className="coord-actividad-nombre">{entregable.nombre}</span>
                          <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? 'Sin proyecto'}{entregable.fecha ? `, vence el ${fmtCorto(entregable.fecha)}` : ''}</span>
                          <span className={`coord-actividad-dias tnum ${entregable.diasEnRevision != null && entregable.diasEnRevision >= 7 ? 'is-vencida' : ''}`}>
                            {entregable.diasEnRevision != null
                              ? `${contar(entregable.diasEnRevision, 'día', 'días')} esperando`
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
              <p>Desde hoy se registra cada cambio de estado de los entregables para medir cuántas revisiones necesitan y cuánto tarda cada aprobación. Los cambios anteriores no se recuperan.</p>
            </div>
          )}
        </ViewRegion>

        <ViewRegion
          eyebrow="Etapas del estudio"
          title="Tiempo en cada etapa"
          meta={permanencia.proyectosConHistorial > 0
            ? `${permanencia.proyectosConHistorial} ${permanencia.proyectosConHistorial === 1 ? 'proyecto' : 'proyectos'} con historial`
            : 'Se mide desde hoy'}
          bodyClassName="coord-permanencia"
          label="Tiempo real por etapa del estudio"
        >
          {permanencia.etapas.length > 0 ? (
            <div className="coord-permanencia-lista">
              {permanencia.etapas.map((etapa) => (
                <div className="coord-fase" key={etapa.etapa}>
                  <span className="coord-fase-nombre">{ETAPA_ESTUDIO_LABEL[etapa.etapa]}</span>
                  <span className="coord-fase-barra" aria-hidden="true"><i style={{ '--fase-share': Math.max(0.04, (etapa.medianaDias ?? 0) / maxMedianaFase) }} /></span>
                  <span className="coord-fase-datos">
                    <strong className="tnum">{contar(etapa.medianaDias, 'día', 'días')}</strong>
                    <small className="tnum">{etapa.estancias + etapa.abiertas} {etapa.estancias + etapa.abiertas === 1 ? 'registro' : 'registros'}{etapa.abiertas > 0 ? `, ${etapa.abiertas} en curso` : ''}</small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="coord-medira">
              <IconHistorial aria-hidden="true" />
              <strong>El tiempo por etapa se acumula desde los cambios registrados</strong>
              <p>Cuando un proyecto cambie de etapa del estudio, se guardará la fecha y aquí verás cuántos días pasan los proyectos en cada etapa (mediana).</p>
            </div>
          )}
          <QuietAction onClick={() => navegar?.('/panorama/vista-general?enfoque=etapas')}>Ver proyectos por etapa</QuietAction>
        </ViewRegion>
    </>
  );
  if (soloMedidas) return <ViewGrid className="coordinacion-grid coordinacion-medidas">{medidas}</ViewGrid>;

  return (
    <ViewGrid template="rows-band-main" className="coordinacion-page">
      <div className="view-toolbar coordinacion-banda" aria-label="Resumen de coordinación">
        <div className="coordinacion-banda-copy">
          <IconEquipo aria-hidden="true" />
          <span>
            <span className="micro-label">Fechas y personas</span>
            <FiltroEnfoque
              data={data}
              alcance={enfoque.alcance}
              onAlcance={enfoque.setAlcance}
              soloAprobados={enfoque.soloAprobados}
              onSoloAprobados={enfoque.setSoloAprobados}
            />
          </span>
        </div>
        <dl className="coordinacion-metricas">
          <div title="Solo cuenta al equipo cuantitativo"><dt>Con trabajo en curso</dt><dd className="tnum">{conTrabajo}<small>/{equipo.personas.length}</small></dd></div>
          {enCursoTotal > 0 && <div><dt>Actividades en curso</dt><dd className="tnum">{enCursoTotal}</dd></div>}
          {horizonte.en7 > 0 && <div title={soloClave ? 'Fechas clave: fecha final, entregables y controles' : 'Incluye macros y micros'}><dt>Vencen en 7 días</dt><dd className="tnum">{horizonte.en7}</dd></div>}
          {horizonte.vencidos.length > 0 && <div data-tono="danger" title={soloClave ? 'Fechas clave: fecha final, entregables y controles' : 'Incluye macros y micros'}><dt>Fuera de fecha</dt><dd className="tnum">{horizonte.vencidos.length}</dd></div>}
          {revision.enRevision.length > 0 && <div><dt>En revisión</dt><dd className="tnum">{revision.enRevision.length}</dd></div>}
        </dl>
        <div className="coordinacion-corte">
          <IconCalendario aria-hidden="true" />
          <span><small>Datos al</small><strong className="tnum">{fmtCorto(hoy)}</strong></span>
        </div>
      </div>

      <ViewGrid className="coordinacion-grid">
        <ViewRegion
          eyebrow="Equipo cuantitativo"
          title="Actividades en curso"
          meta={`${conTrabajo} de ${equipo.personas.length} con actividades en curso`}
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
                  {actividades.length > 0 && <b className="tnum">{actividades.length}</b>}
                </header>
                {actividades.length > 0 ? (
                  <ul>
                    {actividades.map((actividad) => {
                      const proyecto = proyectoDe(actividad.proyectoId);
                      return (
                        <li key={`${actividad.kind}:${actividad.id}`}>
                          <button
                            type="button"
                            onClick={() => abrirProyecto?.(actividad.proyectoId, `plan-trabajo?actividad=${encodeURIComponent(`${actividad.kind}:${actividad.id}`)}`)}
                            title={`Abrir el Plan de ${proyecto?.nombre ?? 'este proyecto'}`}
                          >
                            <span className="coord-actividad-nombre">{actividad.nombre}</span>
                            <span className="coord-actividad-meta tnum">{proyecto?.nombre ?? 'Sin proyecto'}, del {fmtCorto(actividad.inicio)} al {fmtCorto(actividad.fin)}</span>
                            <span className={`coord-actividad-dias tnum ${actividad.vencida ? 'is-vencida' : ''}`}>{textoVentana(actividad)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="coord-persona-vacia">Sin actividades en curso</p>}
              </article>
            );
          })}
          {equipo.sinResponsable.length > 0 && (
            <p className="coord-sin-responsable">
              <strong>{equipo.sinResponsable.length} en curso sin responsable</strong>
              <span>{equipo.sinResponsable.map((actividad) => actividad.nombre).join(', ')}</span>
            </p>
          )}
          {equipo.fueraDeMedicion > 0 && (
            <p className="coord-fuera-medicion">
              <strong>Sin medición: fuera del equipo cuantitativo</strong>
              <span>{equipo.fueraDeMedicion} {equipo.fueraDeMedicion === 1 ? 'actividad en curso pertenece' : 'actividades en curso pertenecen'} a integrantes que participan sin métricas.</span>
            </p>
          )}
          <QuietAction onClick={() => navegar?.('/equipo/carga-actual')}>Abrir carga del equipo</QuietAction>
        </ViewRegion>

        <ViewRegion
          eyebrow="Próximos 30 días"
          title="Próximas fechas"
          // Sin fechas en 30 días el vacío ya lo dice: «0 en 7 días, 0 en 14…» sobraba.
          meta={horizonte.en30 > 0 ? `${horizonte.en7} en 7 días, ${horizonte.en14} en 14 días y ${horizonte.en30} en 30 días` : undefined}
          actions={(
            <AppViewSwitcher
              value={alcanceHorizonte}
              onChange={setAlcanceHorizonte}
              options={ALCANCES_HORIZONTE}
              label="Fechas visibles"
              className="coord-horizonte-switch"
            />
          )}
          flush
          className="coord-horizonte-region"
          bodyClassName="coord-horizonte"
          label="Vencimientos por semana"
        >
          {horizonte.vencidos.length === 0 && horizonte.semanas.length === 0 ? (
            <EmptyState
              variant="compact"
              Icon={IconDeadline}
              title={soloClave ? 'Ninguna fecha clave en 30 días' : 'Nada vence en 30 días'}
              description={conEnfoque
                ? `Nada con el enfoque elegido (${textoEnfoque}). Elige "Todo" arriba para ver todos los proyectos.`
                : soloClave
                ? 'No hay fechas finales, entregables ni controles abiertos en los próximos 30 días. Elige "Todo" para ver también macros y micros.'
                : 'No hay fechas finales, controles, entregables, macros ni micros abiertos en los próximos 30 días.'}
            />
          ) : (
            <>
              {horizonte.vencidos.length > 0 && (
                <section className="coord-semana is-vencidos">
                  <header><h4>Fuera de fecha</h4><b className="tnum">{horizonte.vencidos.length}</b></header>
                  <ul>{horizonte.vencidos.map((item) => <CompromisoFila key={claveCompromiso(item)} item={item} proyecto={proyectoDe(item.proyectoId)} personas={(item.responsableIds ?? []).map(personaDe)} onAbrir={abrirCompromiso} />)}</ul>
                </section>
              )}
              {horizonte.semanas.map(({ semana, items }) => (
                <section className="coord-semana" key={semana}>
                  <header><h4>Semana del {fmtCorto(semana)}</h4><b className="tnum">{items.length}</b></header>
                  <ul>{items.map((item) => <CompromisoFila key={claveCompromiso(item)} item={item} proyecto={proyectoDe(item.proyectoId)} personas={(item.responsableIds ?? []).map(personaDe)} onAbrir={abrirCompromiso} />)}</ul>
                </section>
              ))}
            </>
          )}
          <QuietAction onClick={() => navegar?.('/panorama/linea-tiempo')}>Abrir línea de tiempo</QuietAction>
        </ViewRegion>

        <ViewRegion
          eyebrow="Plan"
          title="Avance del plan"
          meta={totalPlan > 0 ? `${totalPlan} ${totalPlan === 1 ? 'actividad' : 'actividades'}` : null}
          bodyClassName="coord-flujo"
          label="Flujo del plan por proyecto"
        >
          <LeyendaDistribucion
            label="Estados del plan de trabajo"
            items={[
              { nombre: 'Hechas', color: 'var(--success)' },
              { nombre: 'En curso', color: 'var(--signal)' },
              { nombre: 'Pendientes', color: 'var(--dato-resto)' },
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
                  title={`Abrir el Plan de ${proyecto.nombre}`}
                >
                  <span className="coord-flujo-nombre">
                    <IconoProyecto proyecto={proyecto} size="compacto" />
                    <span>{proyecto.nombre}</span>
                  </span>
                  {fila.total > 0 ? (
                    <span className="coord-flujo-medida">
                      <PillApilada
                        size="compact"
                        titulo={`Plan de ${proyecto.nombre}: ${conteoDeEstados(fila)}`}
                        partes={[
                          { nombre: 'Hechas', valor: fila.hecha, color: 'var(--success)' },
                          { nombre: 'En curso', valor: fila.enCurso, color: 'var(--signal)' },
                          { nombre: 'Pendientes', valor: fila.pendiente, color: 'var(--dato-resto)' },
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

        {medidas}
      </ViewGrid>
    </ViewGrid>
  );
}

// También la usa el inicio (Vista general › Fechas clave).
export function CompromisoFila({ item, proyecto, personas = [], onAbrir }) {
  const Icono = ICONO_COMPROMISO[item.tipo] ?? IconActividades;
  const asignados = personas.filter(Boolean);
  const nombreProyecto = proyecto?.nombre ?? 'este proyecto';
  const titulo = {
    entregable: `Abrir ${item.nombre} en Entregables`,
    control: `Abrir el control en Controles y riesgos de ${nombreProyecto}`,
    'fecha-final': `Abrir la ficha de ${nombreProyecto}`,
  }[item.tipo] ?? `Abrir el Plan de ${nombreProyecto}`;
  return (
    <li data-clave={item.clave ? '' : undefined}>
      <button type="button" onClick={() => onAbrir(item)} title={titulo}>
        <span className="coord-compromiso-icono"><Icono aria-hidden="true" /></span>
        <span className="coord-compromiso-detalle">
          {/* En la fecha final, lo que importa es qué proyecto termina. */}
          <span className="coord-actividad-nombre">{item.tipo === 'fecha-final' ? nombreProyecto : item.nombre}</span>
          <span className="coord-actividad-meta tnum">{item.tipo === 'fecha-final' ? 'Fecha final' : proyecto?.nombre ?? 'Sin proyecto'}, {fmtCorto(item.fecha)}</span>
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
