import { llano } from '../lib/buscar.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { calcularAtenciones, destacarDeAtencion, PRIORIDAD_ATENCION, PRIORIDAD_ATENCION_LABEL } from '../lib/attention.js';
import { useIrA } from '../app/ir-a.jsx';
import { contar, fmtCorto, hoyISO } from '../lib/domain.js';
import {
  IconAbrir, IconAlerta, IconBitacora, IconCarga, IconCompuerta,
  IconCalendario, IconDeadline, IconDesplegar, IconEntregable, IconHistorial, IconOportunidades, IconRiesgo,
} from '../lib/icons.js';
import { alcanceEfectivo, filtrarPorEnfoque, porRevisar } from '../lib/enfoque.js';
import {
  Avatar, DetailPanel, EmptyState, FiltroProyecto, IconButton, MetadataList, ViewGrid, ViewRegion, ViewToolbar,
} from './ui.jsx';
import SaludCartera from './SaludCartera.jsx';
import FiltroEnfoque, { useEnfoqueEnUrl } from './FiltroEnfoque.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import './centro-atencion.css';
import { piezasDeNota } from '../lib/texto-corto.js';

const META_TIPO = {
  proyecto: { label: 'Cronograma', Icon: IconDeadline },
  entregable: { label: 'Entregables', etiqueta: 'Entregable', Icon: IconEntregable },
  actividad: { label: 'Plan', Icon: IconDeadline },
  control: { label: 'Control', Icon: IconCompuerta },
  riesgo: { label: 'Riesgos', etiqueta: 'Riesgo', Icon: IconRiesgo },
  bitacora: { label: 'Bitácora', Icon: IconBitacora },
  compromiso: { label: 'Compromisos', etiqueta: 'Compromiso', Icon: IconBitacora },
  dependencia: { label: 'Dependencias', etiqueta: 'Dependencia', Icon: IconDeadline },
  espera: { label: 'Esperas', etiqueta: 'Espera', Icon: IconDeadline },
  cascada: { label: 'Cadenas', etiqueta: 'Cadena', Icon: IconDeadline },
  oportunidad: { label: 'Oportunidades', etiqueta: 'Oportunidad', Icon: IconOportunidades },
  carga: { label: 'Capacidad', Icon: IconCarga },
  'capacidad-futura': { label: 'Capacidad futura', Icon: IconCarga },
  agenda: { label: 'Agenda', Icon: IconCalendario },
  'linea-base': { label: 'Plan aprobado', Icon: IconHistorial },
  gobernanza: { label: 'Responsabilidades', Icon: IconCompuerta },
};

const GRUPOS = [
  { id: 'critica', titulo: 'Atender hoy', bajada: 'Vencidos o bloqueados' },
  { id: 'alta', titulo: 'Resolver esta semana', bajada: 'Vencen pronto o tienen riesgo alto' },
  { id: 'media', titulo: 'Prevenir', bajada: 'Conviene revisarlas antes de que se agraven' },
];

// «Por revisar» (F5): lo que espera una mirada del dueño o de su equipo.
const META_REVISAR = {
  entregable: { label: 'Entregable en revisión', Icon: IconEntregable },
  control: { label: 'Control en revisión', Icon: IconCompuerta },
  compromiso: { label: 'Compromiso abierto', Icon: IconBitacora },
  decision: { label: 'Decisión en seguimiento', Icon: IconHistorial },
};

// Ancho de barra desde el cual proyecto, fuente y búsqueda caben en la fila;
// por debajo, proyecto y fuente van a «Más filtros» y, más angosto, también
// la búsqueda (una fila; lo que no cabe va a un menú, nunca a otra fila).
// Bajo BARRA_ANGOSTA (ventana de 900 px) también va el enfoque: si no,
// «Más filtros» quedaba fuera de la barra, recortado.
const BARRA_AMPLIA = 1560;
const BARRA_MEDIA = 1320;
const BARRA_ANGOSTA = 1000;

function useAnchoDeBarra() {
  const [ancho, setAncho] = useState(null);
  const observador = useRef(null);
  const medir = useCallback((nodo) => {
    observador.current?.disconnect();
    observador.current = null;
    const barra = nodo?.closest('.view-bar');
    if (!barra) return;
    setAncho(barra.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    observador.current = new ResizeObserver(() => setAncho(barra.clientWidth));
    observador.current.observe(barra);
  }, []);
  useEffect(() => () => observador.current?.disconnect(), []);
  return [ancho, medir];
}

function textoFecha(item) {
  if (item.tipo === 'carga') return 'Semana actual';
  if (item.tipo === 'linea-base') return 'Comparación vigente';
  if (!item.fecha) return 'Sin fecha de revisión';
  if (item.dias == null) return fmtCorto(item.fecha);
  if (item.dias < 0) return `Venció hace ${contar(Math.abs(item.dias), 'día', 'días')}`;
  if (item.dias === 0) return 'Hoy';
  if (item.dias === 1) return 'Mañana';
  return `En ${item.dias} días`;
}

// El botón dice a dónde lleva: la alerta ya sabe dónde se corrige.
const ABRIR_POR_DESTINO = {
  control: 'Abrir el control',
  riesgo: 'Abrir el riesgo',
  entregable: 'Abrir el entregable',
  dependencia: 'Abrir el cronograma',
  proyecto: 'Abrir el cronograma',
  'linea-base': 'Abrir el cronograma',
  'plan-trabajo': 'Abrir el Plan',
  gobernanza: 'Asignar funciones',
  bitacora: 'Abrir en la bitácora',
  compromiso: 'Abrir en el calendario',
  evento: 'Abrir en el calendario',
  oportunidad: 'Abrir la oportunidad',
  capacidad: 'Ver la carga',
};
function textoAbrir(item) {
  if (item.target?.path && ABRIR_POR_DESTINO[item.sourceRef?.kind]) return ABRIR_POR_DESTINO[item.sourceRef.kind];
  if (item.tipo === 'agenda') return 'Abrir calendario';
  if (item.proyectoId) return 'Abrir proyecto';
  return 'Abrir oportunidades';
}

const CLAVE_SELECCION = 'arttracker:alerta-seleccionada';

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
  // Abrir una alerta lleva a un lugar concreto: se guarda el retorno.
  const irA = useIrA();
  const [vistaInterna, setVistaInterna] = useState('pendientes');
  const vista = vistaControlada ?? vistaInterna;
  const setVista = vistaControlada == null ? setVistaInterna : () => {};
  const [prioridad, setPrioridad] = useState('todas');
  const [tipo, setTipo] = useState('todos');
  const [consulta, setConsulta] = useState('');
  // La alerta seleccionada se recuerda durante la sesión: al volver con
  // «Volver a Alertas» sigue abierta donde estaba.
  const [seleccionId, setSeleccionIdBase] = useState(() => {
    try { return sessionStorage.getItem(CLAVE_SELECCION) || null; } catch { return null; }
  });
  const setSeleccionId = useCallback((id) => {
    setSeleccionIdBase(id);
    try {
      if (id) sessionStorage.setItem(CLAVE_SELECCION, id);
      else sessionStorage.removeItem(CLAVE_SELECCION);
    } catch { /* sin almacenamiento de sesión */ }
  }, []);
  const enfoque = useEnfoqueEnUrl();
  const [anchoBarra, medirBarra] = useAnchoDeBarra();
  // Al cerrar el detalle (botón o Escape), el foco vuelve a la alerta que lo abrió.
  const filasRef = useRef(new Map());
  const cerrarDetalle = () => {
    const id = seleccionId;
    setSeleccionId(null);
    requestAnimationFrame(() => filasRef.current.get(id)?.focus());
  };
  const todas = useMemo(() => calcularAtenciones(data, hoy), [data, hoy]);
  // El enfoque recorta antes que los demás filtros: conteos y chips hablan
  // de lo que le toca al dueño o a su equipo.
  const alcance = alcanceEfectivo(data, enfoque.alcance);
  const items = useMemo(() => filtrarPorEnfoque(todas, data, {
    alcance, soloAprobados: enfoque.soloAprobados,
  }), [todas, data, alcance, enfoque.soloAprobados]);
  const revisar = useMemo(() => (alcance === 'todo' ? [] : porRevisar(data, {
    alcance, proyectoId: proyectoFiltro === 'todos' ? null : proyectoFiltro, hoy,
  })), [data, alcance, proyectoFiltro, hoy]);
  const tipos = useMemo(() => Object.keys(META_TIPO).filter((id) => items.some((i) => i.tipo === id)), [items]);
  const conteo = useMemo(() => Object.fromEntries(PRIORIDAD_ATENCION.map((p) => [p, items.filter((i) => i.prioridad === p).length])), [items]);
  const afectados = new Set(items.map((i) => i.proyectoId).filter(Boolean)).size;
  const responsablesAfectados = new Set(items.flatMap((item) =>
    item.responsableIds?.length ? item.responsableIds : [item.responsableId]
  ).filter(Boolean)).size;
  const filtrados = useMemo(() => {
    const q = llano(consulta.trim());
    return items.filter((item) =>
      (prioridad === 'todas' || item.prioridad === prioridad)
      && (tipo === 'todos' || item.tipo === tipo)
      && (proyectoFiltro === 'todos' || item.proyectoId === proyectoFiltro)
      && (!q || llano(`${item.titulo} ${item.detalle} ${item.origen}`).includes(q))
    );
  }, [items, prioridad, tipo, consulta, proyectoFiltro]);
  const seleccionada = filtrados.find((item) => item.id === seleccionId) ?? null;
  // Una lista vacía por filtros ofrece volver a verlas todas.
  const hayFiltros = prioridad !== 'todas' || tipo !== 'todos' || Boolean(consulta.trim())
    || (Boolean(onFiltrarProyecto) && proyectoFiltro !== 'todos') || enfoque.alcance !== 'todo' || enfoque.soloAprobados;
  const quitarFiltros = () => {
    setPrioridad('todas');
    setTipo('todos');
    setConsulta('');
    if (onFiltrarProyecto) onFiltrarProyecto('todos');
    enfoque.limpiar();
  };

  // Sin medir (primer render) se asume la barra angosta: nada se corta.
  const filtrosEnLinea = {
    proyecto: anchoBarra != null && anchoBarra >= BARRA_AMPLIA,
    fuente: anchoBarra != null && anchoBarra >= BARRA_AMPLIA,
    busqueda: anchoBarra != null && anchoBarra >= BARRA_MEDIA,
    enfoque: anchoBarra != null && anchoBarra >= BARRA_ANGOSTA,
  };
  const filtrosExtraActivos = [
    !filtrosEnLinea.proyecto && onFiltrarProyecto && proyectoFiltro !== 'todos',
    !filtrosEnLinea.fuente && tipo !== 'todos',
    !filtrosEnLinea.busqueda && consulta.trim(),
    !filtrosEnLinea.enfoque && (enfoque.alcance !== 'todo' || enfoque.soloAprobados),
  ].filter(Boolean).length;
  const filtroEnfoque = (
    <FiltroEnfoque
      data={data}
      alcance={enfoque.alcance}
      onAlcance={enfoque.setAlcance}
      soloAprobados={enfoque.soloAprobados}
      onSoloAprobados={enfoque.setSoloAprobados}
    />
  );
  const filtroProyecto = onFiltrarProyecto ? (
    <FiltroProyecto
      proyectos={data.proyectos.filter((proyecto) => todas.some((item) => item.proyectoId === proyecto.id))}
      value={proyectoFiltro}
      onChange={onFiltrarProyecto}
    />
  ) : null;
  const filtroFuente = (
    <label className={`view-filter ${tipo !== 'todos' ? 'is-active' : ''}`.trim()}>
      <span className="sr-only">Filtrar por fuente</span>
      <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Filtrar por fuente">
        <option value="todos">Todas las fuentes</option>
        {tipos.map((id) => <option value={id} key={id}>{META_TIPO[id].label}</option>)}
      </select>
    </label>
  );
  const busqueda = (
    <label className="atencion-busqueda"><span className="sr-only">Buscar alerta</span><input value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Proyecto o alerta" /></label>
  );

  const abrir = (item) => {
    if (item.target?.path) {
      irA(item.target.path, { destacar: destacarDeAtencion(item) });
      return;
    }
    if (item.tipo === 'agenda') abrirCalendario(item.eventoId ?? null);
    else if (item.proyectoId) abrirProyecto(item.proyectoId);
    else if (item.tipo === 'oportunidad') abrirOportunidades();
  };

  if (vista === 'pendientes') {
    const metaSeleccion = seleccionada ? META_TIPO[seleccionada.tipo] : null;
    const bloqueRevisar = <PorRevisar items={revisar} data={data} alcance={alcance} navegar={navegar} abrirProyecto={abrirProyecto} />;
    const grupoDeAlertas = (grupo) => {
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
                              <span className="atencion-card-meta"><span className="atencion-origen">{meta.etiqueta ?? meta.label}</span>{proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} className="atencion-proyecto" />}<time dateTime={item.fecha ?? undefined}>{textoFecha(item)}</time></span>
                              <strong>{item.titulo}</strong>
                              {/* La nota en piezas, sin punto final (dueño, 3 oct). */}
                              <small className="atencion-piezas">{piezasDeNota(item.detalle).map((pieza) => <span key={pieza}>{pieza}</span>)}</small>
                            </span>
                          </button>
                          <aside>
                            {responsablesItem.length > 1 ? <span className="atencion-responsable is-shared" title={responsablesItem.map((persona) => persona.nombre).join(', ')}>
                              <span className="atencion-responsable-avatares" aria-hidden="true">{responsablesItem.slice(0, 3).map((persona) => <Avatar resp={persona} key={persona.id} />)}</span>
                              <small>{responsablesItem.length} responsables</small>
                            </span> : responsable ? <span className="atencion-responsable" title={responsable.nombre}><Avatar resp={responsable} /><small>{responsable.nombre.split(' ')[0]}</small></span> : <span className="atencion-sin-dueno">Sin responsable</span>}
                            {(item.proyectoId || item.tipo === 'oportunidad' || item.tipo === 'agenda') && <IconButton label={`Abrir ${item.titulo}`} tooltip={textoAbrir(item)} Icon={IconAbrir} onClick={() => abrir(item)} />}
                          </aside>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
    };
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
              <span className="filter-chips" role="group" aria-label="Filtrar por prioridad" ref={medirBarra}>
                <button type="button" className="filter-chip" aria-pressed={prioridad === 'todas'}
                  onClick={() => setPrioridad('todas')}>Todas{items.length > 0 && <> <b className="tnum">{items.length}</b></>}</button>
                {PRIORIDAD_ATENCION.map((p) => (
                  <button type="button" key={p} data-prioridad={p} className="filter-chip" aria-pressed={prioridad === p}
                    onClick={() => setPrioridad(prioridad === p ? 'todas' : p)}>
                    {PRIORIDAD_ATENCION_LABEL[p]}{conteo[p] > 0 && <> <b className="tnum">{conteo[p]}</b></>}
                  </button>
                ))}
              </span>
              {filtrosEnLinea.enfoque && filtroEnfoque}
              {filtrosEnLinea.proyecto && filtroProyecto}
              {filtrosEnLinea.fuente && filtroFuente}
              {filtrosEnLinea.busqueda && busqueda}
              {!(filtrosEnLinea.enfoque && filtrosEnLinea.proyecto && filtrosEnLinea.fuente && filtrosEnLinea.busqueda) && (
                <Popover
                  placement="below"
                  alignment="end"
                  label="Más filtros de alertas"
                  closeButtonLabel="Cerrar filtros"
                  content={(
                    <div className="filtros-extra">
                      <span className="filtros-extra-titulo">Más filtros</span>
                      {!filtrosEnLinea.enfoque && filtroEnfoque}
                      {!filtrosEnLinea.proyecto && filtroProyecto}
                      {!filtrosEnLinea.fuente && filtroFuente}
                      {!filtrosEnLinea.busqueda && busqueda}
                    </div>
                  )}
                >
                  <button type="button" className="btn-ghost filtros-extra-disparador">
                    Más filtros{filtrosExtraActivos > 0 && <b className="tnum">{filtrosExtraActivos}</b>} <IconDesplegar aria-hidden="true" />
                  </button>
                </Popover>
              )}
            </>
          )}
          end={<span className="atencion-fecha" title={`Alertas calculadas con los datos al ${fmtCorto(hoy)}`}><IconAlerta aria-hidden="true" /><span>Datos al</span><strong className="tnum">{fmtCorto(hoy)}</strong></span>}
        />

        <ViewGrid template="cols-main-aside-wide" className="atencion-layout">
          <ViewRegion
            eyebrow="Por prioridad"
            title="Alertas"
            meta={todas.length > 0 && `${filtrados.length} de ${todas.length}, ${afectados} ${afectados === 1 ? 'proyecto' : 'proyectos'}, ${responsablesAfectados} ${responsablesAfectados === 1 ? 'responsable' : 'responsables'}`}
            flush
            center={filtrados.length === 0 && revisar.length === 0}
            bodyClassName="atencion-cola"
            label="Alertas por prioridad"
          >
            {/* Lo crítico manda (dueño, 1 oct): primero lo de hoy y lo de esta
                semana; luego lo que espera revisión; al final, lo preventivo. */}
            {filtrados.length === 0 && revisar.length > 0 && bloqueRevisar}
            {filtrados.length === 0 ? (
              <EmptyState
                variant="compact"
                Icon={IconAlerta}
                title={hayFiltros ? 'Sin alertas con estos filtros' : 'Sin alertas'}
                description={hayFiltros
                  ? 'Cambia la prioridad, el enfoque o la búsqueda, o quita los filtros para ver todas.'
                  : 'Las alertas se recalculan con cada cambio en cronograma, control, bitácora, oportunidades y carga.'}
                actions={hayFiltros ? <button type="button" className="btn-ghost" onClick={quitarFiltros}>Quitar filtros</button> : null}
              />
            ) : <>
              {GRUPOS.filter((grupo) => grupo.id !== 'media').map(grupoDeAlertas)}
              {revisar.length > 0 && bloqueRevisar}
              {GRUPOS.filter((grupo) => grupo.id === 'media').map(grupoDeAlertas)}
            </>}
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
                  <p className="atencion-detalle-explica atencion-piezas">{piezasDeNota(seleccionada.detalle).map((pieza) => <span key={pieza}>{pieza}</span>)}</p>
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
                    proyectoSeleccion && { id: 'proyecto', label: 'Proyecto', value: `${proyectoSeleccion.nombre} (${proyectoSeleccion.codigo})` },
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
                {(seleccionada.proyectoId || ['oportunidad', 'agenda'].includes(seleccionada.tipo)) && (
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
                // Sin alertas en la lista, «Selecciona una alerta» pedía algo
                // imposible (cartera vacía, 18 dic).
                title={filtrados.length === 0 && revisar.length === 0 ? 'Nada que detallar' : 'Selecciona una alerta'}
                description={filtrados.length === 0 && revisar.length === 0
                  ? 'Cuando haya una alerta, al elegirla verás aquí su detalle.'
                  : 'Aquí verás su detalle y el botón para ir a corregirla'}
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
          ].map((opcion) => (
            <button type="button" key={opcion.id} className={vista === opcion.id ? 'is-active' : ''} aria-pressed={vista === opcion.id} aria-controls="atencion-contenido" onClick={() => setVista(opcion.id)}>
              <strong>{opcion.label}</strong>{opcion.total != null && <b className="tnum">{opcion.total}</b>}
            </button>
          ))}
        </nav>
      </header>}
      <div id="atencion-contenido" className="atencion-contenido">
        <div className="atencion-herramienta">
          <SaludCartera
            data={data}
            hoy={hoy}
            abrirProyecto={abrirProyecto}
            vista={vista}
            ocultarTabs
          />
        </div>
      </div>
    </div>
  );
}

// Bloque «Por revisar» (F5): cuando el alcance es «Mi equipo» o «Yo», va
// después de lo crítico y de lo de esta semana, antes de lo preventivo. Cada fila abre su sección; sin datos, el bloque no aparece.
function PorRevisar({ items, data, alcance, navegar, abrirProyecto }) {
  const irA = useIrA();
  return (
    <section className="atencion-grupo atencion-revisar" data-prioridad="revisar" aria-label="Por revisar">
      <header>
        <span>
          <span className="micro-label">{alcance === 'yo' ? 'A tu cargo' : 'A cargo del equipo'}</span>
          <h4>Por revisar</h4>
          <p>Entregables y controles en revisión, compromisos abiertos y decisiones en seguimiento de proyectos aprobados</p>
        </span>
        <b className="tnum">{items.length}</b>
      </header>
      <div className="atencion-lista">
        {items.map((item) => {
          const meta = META_REVISAR[item.tipo];
          const proyecto = data.proyectos.find((p) => p.id === item.proyectoId);
          const personas = item.responsableIds.map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
          return (
            <article className="atencion-card atencion-revisar-fila" key={item.id}>
              <button
                type="button"
                className="atencion-card-hit"
                onClick={() => (item.destino ? irA(item.destino, { nombre: item.titulo }) : abrirProyecto?.(item.proyectoId))}
                aria-label={`Abrir ${meta.label.toLocaleLowerCase('es')}: ${item.titulo}`}
              >
                <span className="atencion-card-icon"><meta.Icon aria-hidden="true" /></span>
                <span className="atencion-card-main">
                  <span className="atencion-card-meta">
                    <span className="atencion-origen">{meta.label}</span>
                    {proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} className="atencion-proyecto" />}
                    <time dateTime={item.fecha ?? undefined}>{textoFecha(item)}</time>
                  </span>
                  <strong title={item.titulo}>{item.titulo}</strong>
                </span>
              </button>
              <aside>
                {personas.length > 1 ? (
                  <span className="atencion-responsable is-shared" title={personas.map((persona) => persona.nombre).join(', ')}>
                    <span className="atencion-responsable-avatares" aria-hidden="true">{personas.slice(0, 3).map((persona) => <Avatar resp={persona} key={persona.id} />)}</span>
                    <small>{personas.length} responsables</small>
                  </span>
                ) : personas.length === 1 ? (
                  <span className="atencion-responsable" title={personas[0].nombre}><Avatar resp={personas[0]} /><small>{personas[0].nombre.split(' ')[0]}</small></span>
                ) : <span className="atencion-sin-dueno">Sin responsable</span>}
              </aside>
            </article>
          );
        })}
      </div>
    </section>
  );
}
