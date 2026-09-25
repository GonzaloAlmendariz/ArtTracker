import { useMemo, useRef, useState } from 'react';
import { calcularAtenciones, PRIORIDAD_ATENCION, PRIORIDAD_ATENCION_LABEL, resumirAlistamientoComites } from '../lib/attention.js';
import { fmtCorto, hoyISO } from '../lib/domain.js';
import {
  IconAbrir, IconAlerta, IconBitacora, IconCarga, IconCompuerta,
  IconCalendario, IconDeadline, IconEntregable, IconHistorial, IconOportunidades, IconRiesgo,
} from '../lib/icons.js';
import {
  Avatar, DetailPanel, EmptyState, FiltroProyecto, IconButton, MetadataList, ViewGrid, ViewRegion, ViewToolbar,
} from './ui.jsx';
import SaludCartera from './SaludCartera.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import './centro-atencion.css';

const META_TIPO = {
  proyecto: { label: 'Cronograma', Icon: IconDeadline },
  entregable: { label: 'Entregables', Icon: IconEntregable },
  actividad: { label: 'Plan de trabajo', Icon: IconDeadline },
  control: { label: 'Control', Icon: IconCompuerta },
  riesgo: { label: 'Riesgos', Icon: IconRiesgo },
  bitacora: { label: 'Bitácora', Icon: IconBitacora },
  compromiso: { label: 'Compromisos', Icon: IconBitacora },
  dependencia: { label: 'Dependencias', Icon: IconDeadline },
  oportunidad: { label: 'Oportunidades', Icon: IconOportunidades },
  carga: { label: 'Capacidad', Icon: IconCarga },
  'capacidad-futura': { label: 'Capacidad futura', Icon: IconCarga },
  agenda: { label: 'Agenda', Icon: IconCalendario },
  alistamiento: { label: 'Preparación de la reunión de estatus', Icon: IconCompuerta },
  'linea-base': { label: 'Línea base', Icon: IconHistorial },
  gobernanza: { label: 'Responsabilidades', Icon: IconCompuerta },
};

const GRUPOS = [
  { id: 'critica', titulo: 'Atender hoy', bajada: 'Vencidos o bloqueados' },
  { id: 'alta', titulo: 'Resolver esta semana', bajada: 'Vencen pronto o tienen riesgo alto' },
  { id: 'media', titulo: 'Prevenir', bajada: 'Conviene revisarlas antes de que se agraven' },
];

function textoFecha(item) {
  if (item.tipo === 'carga') return 'Semana actual';
  if (item.tipo === 'linea-base') return 'Comparación vigente';
  if (!item.fecha) return 'Sin fecha de revisión';
  if (item.dias == null) return fmtCorto(item.fecha);
  if (item.dias < 0) return `Venció hace ${Math.abs(item.dias)} d`;
  if (item.dias === 0) return 'Hoy';
  if (item.dias === 1) return 'Mañana';
  return `En ${item.dias} d`;
}

function textoAbrir(item) {
  if (['agenda', 'alistamiento'].includes(item.tipo)) return 'Abrir calendario';
  if (item.proyectoId) return 'Abrir proyecto';
  return 'Abrir oportunidades';
}

export default function CentroAtencion({
  data,
  abrirProyecto,
  abrirOportunidades,
  abrirCalendario,
  navegar,
  vista: vistaControlada,
  ocultarTabs = false,
  modos = null,
  proyectoFiltro = 'todos',
  onFiltrarProyecto = null,
}) {
  const hoy = hoyISO();
  const [vistaInterna, setVistaInterna] = useState('pendientes');
  const vista = vistaControlada ?? vistaInterna;
  const setVista = vistaControlada == null ? setVistaInterna : () => {};
  const [prioridad, setPrioridad] = useState('todas');
  const [tipo, setTipo] = useState('todos');
  const [consulta, setConsulta] = useState('');
  const [seleccionId, setSeleccionId] = useState(null);
  // Al cerrar el detalle (botón o Escape), el foco vuelve a la alerta que lo abrió.
  const filasRef = useRef(new Map());
  const cerrarDetalle = () => {
    const id = seleccionId;
    setSeleccionId(null);
    requestAnimationFrame(() => filasRef.current.get(id)?.focus());
  };
  const items = useMemo(() => calcularAtenciones(data, hoy), [data, hoy]);
  const comites = useMemo(() => resumirAlistamientoComites(data, hoy), [data, hoy]);
  const proximoComite = comites[0] ?? null;
  const comitesListos = comites.filter((item) => item.puntaje === 100).length;
  const tipos = useMemo(() => Object.keys(META_TIPO).filter((id) => items.some((i) => i.tipo === id)), [items]);
  const conteo = useMemo(() => Object.fromEntries(PRIORIDAD_ATENCION.map((p) => [p, items.filter((i) => i.prioridad === p).length])), [items]);
  const afectados = new Set(items.map((i) => i.proyectoId).filter(Boolean)).size;
  const responsablesAfectados = new Set(items.flatMap((item) =>
    item.responsableIds?.length ? item.responsableIds : [item.responsableId]
  ).filter(Boolean)).size;
  const filtrados = useMemo(() => {
    const q = consulta.trim().toLocaleLowerCase('es');
    return items.filter((item) =>
      (prioridad === 'todas' || item.prioridad === prioridad)
      && (tipo === 'todos' || item.tipo === tipo)
      && (proyectoFiltro === 'todos' || item.proyectoId === proyectoFiltro)
      && (!q || `${item.titulo} ${item.detalle} ${item.origen}`.toLocaleLowerCase('es').includes(q))
    );
  }, [items, prioridad, tipo, consulta, proyectoFiltro]);
  const seleccionada = filtrados.find((item) => item.id === seleccionId) ?? null;

  const abrir = (item) => {
    if (item.target?.path && navegar) {
      navegar(item.target.path);
      return;
    }
    if (item.tipo === 'agenda' || item.tipo === 'alistamiento') abrirCalendario(item.eventoId ?? null);
    else if (item.proyectoId) abrirProyecto(item.proyectoId);
    else if (item.tipo === 'oportunidad') abrirOportunidades();
  };

  if (vista === 'pendientes') {
    const metaSeleccion = seleccionada ? META_TIPO[seleccionada.tipo] : null;
    const responsablesSeleccion = seleccionada
      ? [...new Set(seleccionada.responsableIds?.length ? seleccionada.responsableIds : [seleccionada.responsableId])]
        .map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean)
      : [];
    const proyectoSeleccion = seleccionada ? data.proyectos.find((p) => p.id === seleccionada.proyectoId) : null;
    return (
      <ViewGrid template="rows-band-main" className="atencion-page">
        {/* Una sola barra (nivel 5): modo de lectura, filtros y corte. La
            prioridad es un filtro: chips con marca, no pestañas. */}
        <ViewToolbar
          className="atencion-toolbar"
          label="Filtros de alertas"
          modes={modos}
          filters={(
            <>
              <span className="filter-chips" role="group" aria-label="Filtrar por prioridad">
                <button type="button" className="filter-chip" aria-pressed={prioridad === 'todas'}
                  onClick={() => setPrioridad('todas')}>Todas <b className="tnum">{items.length}</b></button>
                {PRIORIDAD_ATENCION.map((p) => (
                  <button type="button" key={p} data-prioridad={p} className="filter-chip" aria-pressed={prioridad === p}
                    onClick={() => setPrioridad(prioridad === p ? 'todas' : p)}>
                    {PRIORIDAD_ATENCION_LABEL[p]} <b className="tnum">{conteo[p]}</b>
                  </button>
                ))}
              </span>
              {onFiltrarProyecto && (
                <FiltroProyecto
                  proyectos={data.proyectos.filter((proyecto) => items.some((item) => item.proyectoId === proyecto.id))}
                  value={proyectoFiltro}
                  onChange={onFiltrarProyecto}
                />
              )}
              <label className="view-filter">
                <span className="sr-only">Filtrar por fuente</span>
                <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Filtrar por fuente">
                  <option value="todos">Todas las fuentes</option>
                  {tipos.map((id) => <option value={id} key={id}>{META_TIPO[id].label}</option>)}
                </select>
              </label>
              <label className="atencion-busqueda"><span className="sr-only">Buscar alerta</span><input value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Proyecto o alerta…" /></label>
            </>
          )}
          end={<span className="atencion-fecha" title="Alertas calculadas con los datos de hoy"><IconAlerta aria-hidden="true" />Datos al <strong className="tnum">{fmtCorto(hoy)}</strong></span>}
        />

        <ViewGrid template="cols-main-aside-wide" className="atencion-layout">
          <ViewRegion
            eyebrow="Por prioridad"
            title="Alertas"
            meta={`${filtrados.length} de ${items.length} · ${afectados} ${afectados === 1 ? 'proyecto' : 'proyectos'} · ${responsablesAfectados} ${responsablesAfectados === 1 ? 'responsable' : 'responsables'}`}
            flush
            center={filtrados.length === 0}
            bodyClassName="atencion-cola"
            label="Alertas por prioridad"
          >
            {filtrados.length === 0 ? (
              <EmptyState
                variant="compact"
                Icon={IconAlerta}
                title="Sin alertas con estos filtros"
                description="Las alertas se recalculan con cada cambio en cronograma, control, bitácora, oportunidades y carga."
              />
            ) : GRUPOS.map((grupo) => {
              const delGrupo = filtrados.filter((i) => i.prioridad === grupo.id);
              if (!delGrupo.length) return null;
              return (
                <section className="atencion-grupo" data-prioridad={grupo.id} key={grupo.id}>
                  <header><span><span className="micro-label">{PRIORIDAD_ATENCION_LABEL[grupo.id]}</span><h4>{grupo.titulo}</h4><p>{grupo.bajada}</p></span><b className="tnum">{delGrupo.length}</b></header>
                  <div className="atencion-lista">
                    {delGrupo.map((item) => {
                      const meta = META_TIPO[item.tipo];
                      const responsablesItem = [...new Set(
                        item.responsableIds?.length ? item.responsableIds : [item.responsableId]
                      )].map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
                      const responsable = responsablesItem.length === 1 ? responsablesItem[0] : null;
                      const proyecto = data.proyectos.find((p) => p.id === item.proyectoId);
                      const activa = item.id === seleccionId;
                      return (
                        <article className={`atencion-card ${activa ? 'is-selected' : ''}`} key={item.id}>
                          <button
                            ref={(elemento) => { if (elemento) filasRef.current.set(item.id, elemento); else filasRef.current.delete(item.id); }}
                            type="button"
                            className="atencion-card-hit"
                            aria-pressed={activa}
                            onClick={() => setSeleccionId(activa ? null : item.id)}
                            aria-label={`Ver detalle de ${item.titulo}`}
                          >
                            <span className="atencion-card-icon"><meta.Icon aria-hidden="true" /></span>
                            <span className="atencion-card-main">
                              <span className="atencion-card-meta"><span className="atencion-origen">{meta.label}</span>{proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} className="atencion-proyecto" />}<time dateTime={item.fecha ?? undefined}>{textoFecha(item)}</time></span>
                              <strong>{item.titulo}</strong>
                              <small>{item.detalle}</small>
                            </span>
                          </button>
                          <aside>
                            {responsablesItem.length > 1 ? <span className="atencion-responsable is-shared" title={responsablesItem.map((persona) => persona.nombre).join(', ')}>
                              <span className="atencion-responsable-avatares" aria-hidden="true">{responsablesItem.slice(0, 3).map((persona) => <Avatar resp={persona} key={persona.id} />)}</span>
                              <small>Compartido · {responsablesItem.length}</small>
                            </span> : responsable ? <span className="atencion-responsable" title={responsable.nombre}><Avatar resp={responsable} /><small>{responsable.nombre.split(' ')[0]}</small></span> : <span className="atencion-sin-dueno">Sin responsable</span>}
                            {(item.proyectoId || item.tipo === 'oportunidad' || item.tipo === 'agenda' || item.tipo === 'alistamiento') && <IconButton label={`Abrir ${item.titulo}`} tooltip={['agenda', 'alistamiento'].includes(item.tipo) ? 'Abrir calendario' : item.proyectoId ? 'Abrir proyecto' : 'Abrir oportunidades'} Icon={IconAbrir} onClick={() => abrir(item)} />}
                          </aside>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </ViewRegion>

          {/* Seleccionar muestra el detalle en el inspector de lectura común
              (cerrar y Escape); sin selección queda la región con su vacío. */}
          {seleccionada ? (
            <DetailPanel
              className="atencion-detalle"
              eyebrow="Alerta seleccionada"
              title={metaSeleccion.label}
              closeLabel="Cerrar detalle"
              onClose={cerrarDetalle}
              ariaLabel="Detalle de la alerta seleccionada"
            >
              <div className="atencion-detalle-cuerpo" data-prioridad={seleccionada.prioridad}>
                <header className="atencion-detalle-encabezado">
                  <span className="atencion-detalle-chip">{PRIORIDAD_ATENCION_LABEL[seleccionada.prioridad]}</span>
                  <p className="atencion-detalle-titulo">{seleccionada.titulo}</p>
                  <p className="atencion-detalle-explica">{seleccionada.detalle}</p>
                </header>
                {/* Filas etiqueta-arriba / valor-abajo a ancho completo: los
                    valores largos (proyecto, horizonte) no se parten en una
                    columna angosta. */}
                <MetadataList
                  className="atencion-detalle-datos"
                  label="Datos de la alerta"
                  items={[
                    { id: 'fuente', label: 'Fuente', value: metaSeleccion.label },
                    { id: 'fecha', label: 'Plazo', value: textoFecha(seleccionada) },
                    proyectoSeleccion && { id: 'proyecto', label: 'Proyecto', value: `${proyectoSeleccion.nombre} · ${proyectoSeleccion.codigo}` },
                  ].filter(Boolean)}
                />
                <div className="atencion-detalle-personas">
                  <span className="micro-label">{responsablesSeleccion.length === 1 ? 'Responsable' : 'Responsables'}</span>
                  {responsablesSeleccion.length ? (
                    <ul>
                      {responsablesSeleccion.map((persona) => (
                        <li key={persona.id}><Avatar resp={persona} /><span>{persona.nombre}</span></li>
                      ))}
                    </ul>
                  ) : <p className="atencion-sin-dueno">Sin responsable asignado</p>}
                </div>
                {(seleccionada.proyectoId || ['oportunidad', 'agenda', 'alistamiento'].includes(seleccionada.tipo)) && (
                  <button className="btn-ghost atencion-detalle-abrir" onClick={() => abrir(seleccionada)}>
                    <IconAbrir aria-hidden="true" /> {textoAbrir(seleccionada)}
                  </button>
                )}
              </div>
            </DetailPanel>
          ) : (
            <ViewRegion
              eyebrow="Alerta seleccionada"
              title="Detalle"
              center
              className="atencion-detalle"
              label="Detalle de la alerta seleccionada"
            >
              <EmptyState
                variant="compact"
                Icon={IconAlerta}
                title="Selecciona una alerta"
                description="Aquí verás su detalle. Usa «Abrir» para ir a corregirla."
              />
            </ViewRegion>
          )}
        </ViewGrid>
      </ViewGrid>
    );
  }

  return (
    <div className="atencion-page atencion-page--herramienta">
      {!ocultarTabs && <header className="panel puerto-section-dock atencion-toolbar-legado">
        <nav className="seg-switch atencion-vistas" aria-label="Vista del centro de atención">
          {[
            { id: 'pendientes', label: 'Pendientes', total: items.length },
            { id: 'salud', label: 'Salud' },
            { id: 'gobernanza', label: 'Responsabilidades' },
            { id: 'comite', label: 'Reunión de estatus' },
          ].map((opcion) => (
            <button type="button" key={opcion.id} className={vista === opcion.id ? 'is-active' : ''} aria-pressed={vista === opcion.id} aria-controls="atencion-contenido" onClick={() => setVista(opcion.id)}>
              <strong>{opcion.label}</strong>{opcion.total != null && <b className="tnum">{opcion.total}</b>}
            </button>
          ))}
        </nav>
      </header>}
      <div id="atencion-contenido" className="atencion-contenido">
        <div className="atencion-herramienta">
          {vista === 'comite' && <section className="panel atencion-readiness" data-estado={proximoComite?.estado ?? 'sin_sesion'} aria-labelledby="atencion-readiness-title">
            <div className="atencion-readiness-heading">
              <span className="atencion-readiness-icon"><IconCompuerta aria-hidden="true" /></span>
              <div><span className="micro-label">Reunión de estatus · próximos 14 días</span><h2 id="atencion-readiness-title">Preparación de la reunión de estatus de proyectos</h2></div>
            </div>
            {proximoComite ? <>
              <div className="atencion-readiness-next">
                <span>Próxima reunión</span>
                <strong>{proximoComite.decisiones} {proximoComite.decisiones === 1 ? 'decisión' : 'decisiones'} · {fmtCorto(proximoComite.fecha)}{proximoComite.horaInicio ? `, ${proximoComite.horaInicio}` : ''}</strong>
                <small>{proximoComite.faltantes.length
                  ? `Completar ${proximoComite.faltantes.slice(0, 2).map((item) => item.label.toLocaleLowerCase('es')).join(' y ')}.`
                  : 'Agenda, coordinación, asistentes, lugar y enlace confirmados.'}</small>
              </div>
              <div className="atencion-readiness-score">
                <span><small>{proximoComite.estadoLabel}</small><strong className="tnum">{proximoComite.puntaje}%</strong></span>
                <span className="atencion-readiness-track" role="progressbar" aria-label="Preparación de la próxima reunión de estatus" aria-valuemin="0" aria-valuemax="100" aria-valuenow={proximoComite.puntaje}><i style={{ width: `${proximoComite.puntaje}%` }} /></span>
              </div>
              <div className="atencion-readiness-metrics" aria-label="Resumen de las próximas reuniones de estatus">
                <span><small>Programados</small><strong className="tnum">{comites.length}</strong></span>
                <span><small>Listos</small><strong className="tnum">{comitesListos}</strong></span>
                <span><small>Por completar</small><strong className="tnum">{comites.length - comitesListos}</strong></span>
              </div>
              <button className="btn-ghost" onClick={() => abrirCalendario(proximoComite.eventoId)}><IconAbrir aria-hidden="true" />Abrir reunión de estatus</button>
            </> : <>
              <div className="atencion-readiness-next"><span>Reunión de estatus</span><strong>Sin reunión de estatus programada</strong><small>Puedes preparar la agenda de decisiones desde la salud de la cartera.</small></div>
              <button className="btn-ghost" onClick={() => abrirCalendario()}><IconCalendario aria-hidden="true" />Abrir agenda</button>
            </>}
          </section>}
          <SaludCartera
            data={data}
            hoy={hoy}
            abrirProyecto={abrirProyecto}
            abrirCalendario={abrirCalendario}
            vista={vista}
            ocultarTabs
          />
        </div>
      </div>
    </div>
  );
}
