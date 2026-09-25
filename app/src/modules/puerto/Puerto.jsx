// Panorama — mando transversal con destinos controlados por la ruta. El
// nombre canónico es Panorama; el archivo conserva el nombre de carpeta y las
// clases CSS `puerto-*` como aliases internos estables (no vale el churn de
// renombrarlos). Los IDs de sección antiguos siguen resolviéndose vía aliases.
import { useMemo, useState } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../../lib/store.jsx';
import { redactarSnapshot } from '../../lib/web-snapshot.js';
import {
  hoyISO, lunesDe, matrizCarga,
  progresoProyecto, macrosDe, fmtCorto, diffDays, rangoMicro,
  ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL,
} from '../../lib/domain.js';
import { capacidadDisponibleDias } from '../../lib/capacity-planning.js';
import { evaluarSaludCartera } from '../../lib/project-health.js';
import { analizarTendenciaSalud } from '../../lib/health-history.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { resumirPresupuestoCartera } from '../../lib/project-budget.js';
import { lecturaDeProyecto } from '../../lib/reuniones.js';
import * as mut from '../../lib/mutators.js';
import {
  Avatar, ChipDeadline, ChipEstadoProyecto, ChipPipeline,
  EmptyState, Kpi, PageHeader, Progress, ViewGrid, ViewRegion, ViewSwitch, ViewToolbar,
} from '../../components/ui.jsx';
import { KanbanBoard, KanbanCard, KanbanLane } from '../../components/KanbanBoard.jsx';
import { IconAbrir, IconMas, IconExportar } from '../../lib/icons.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { AnilloDistribucion, DeltaCorte, FilaAvance, MiniSparkline } from '../../components/graficos.jsx';
import IndicadoresCartera from '../../components/IndicadoresCartera.jsx';
import OportunidadesCartera from '../../components/OportunidadesCartera.jsx';
import CentroAtencion from './CentroAtencion.jsx';
import CoordinacionCartera from './CoordinacionCartera.jsx';
import Gantt from '../proyectos/Gantt.jsx';
import './puerto.css';

// Etapas del estudio: son ordinales, así que van en una rampa secuencial de
// seq-2 a seq-4, un peldaño por etapa. Antes seis colores ciclaban sobre diez
// etapas (Inicio = Procesamiento) y seq-1 se confundía con la pista del anillo.
const colorEtapa = (indice, total) => (
  `color-mix(in srgb, var(--seq-4) ${Math.round((indice / Math.max(total - 1, 1)) * 100)}%, var(--seq-2))`
);

const SECCIONES_CARTERA = new Set([
  'linea-tiempo',
  'vista-general',
  'coordinacion',
  'estado-alertas',
  'indicadores',
]);

const ALIASES_SECCION = {
  resumen: 'vista-general',
  atencion: 'estado-alertas',
  pendientes: 'estado-alertas',
  alertas: 'estado-alertas',
  salud: 'estado-alertas',
};

const TITULO_SECCION = {
  'linea-tiempo': 'Línea de tiempo',
  'vista-general': 'Vista general',
  coordinacion: 'Coordinación',
  'estado-alertas': 'Estado y alertas',
  indicadores: 'Indicadores',
};

function normalizarSeccion(seccion) {
  const candidata = ALIASES_SECCION[seccion] ?? seccion;
  return SECCIONES_CARTERA.has(candidata) ? candidata : 'linea-tiempo';
}

function etapaActual(proyecto, hoy) {
  return (
    proyecto.etapas.find((e) => e.inicio <= hoy && hoy <= e.fin) ??
    proyecto.etapas.find((e) => e.inicio > hoy)
  );
}

// Rótulo de la fase en la tabla de cartera. «Sin fases definidas» solo cuando
// de verdad no hay fases: si todas ya cerraron sus fechas, se nombra la última
// para que el plan vencido no parezca vacío.
function textoFase(proyecto, etapa, hoy) {
  if (etapa) return etapa.inicio > hoy ? `Próxima: ${etapa.nombre}` : etapa.nombre;
  if (proyecto.etapas.length === 0) return 'Sin fases definidas';
  const ultima = proyecto.etapas.reduce((a, b) => (b.fin > a.fin ? b : a));
  return `${ultima.nombre} · terminó ${fmtCorto(ultima.fin)}`;
}

export default function Puerto({
  abrirProyecto, abrirCalendario, navegar, panoramaSeccion, setPanoramaSeccion,
  panoramaOportunidadId, panoramaModo, panoramaEnfoque, panoramaPanel,
  panoramaProyecto = 'todos', cambiarParametro,
}) {
  const { data, mutate, setError } = useStore();
  const toast = useToast();
  // El router siempre controla la sección vía props; el estado local es un
  // fallback intencional para montar el módulo aislado (tests, showcases).
  const [seccionLocal, setSeccionLocal] = useState('linea-tiempo');
  const seccion = normalizarSeccion(panoramaSeccion ?? seccionLocal);
  const cambiarSeccion = setPanoramaSeccion ?? setSeccionLocal;
  // Modos de vista: pestañas visibles de la barra, guardadas en la URL.
  const [modosLocales, setModosLocales] = useState({});
  const leerModo = (clave, valorUrl, porDefecto, validos) => {
    const valor = cambiarParametro ? valorUrl : modosLocales[clave];
    return validos.includes(valor) ? valor : porDefecto;
  };
  const cambiarModo = (clave, valor, porDefecto) => {
    if (cambiarParametro) cambiarParametro(clave, valor === porDefecto ? null : valor);
    else setModosLocales((actual) => ({ ...actual, [clave]: valor }));
  };
  const lecturaEstado = leerModo('modo', panoramaModo, 'urgencia', ['urgencia', 'proyecto']);
  const enfoqueGeneral = leerModo('enfoque', panoramaEnfoque, 'resumen', ['resumen', 'etapas']);
  const panelIndicadores = leerModo('panel', panoramaPanel, 'indicadores', ['indicadores', 'oportunidades']);
  const [publicandoWeb, setPublicandoWeb] = useState(false);
  const hoy = hoyISO();
  // Publica la Línea de tiempo en la web: sube el snapshot redactado al sitio
  // ya configurado (Electron IPC → gh). Solo actualiza datos del sitio vivo.
  const puedePublicarWeb = Boolean(seccion === 'linea-tiempo' && typeof window !== 'undefined' && window.arttracker?.publicarSnapshot);
  const publicarWeb = async () => {
    if (publicandoWeb || !window.arttracker?.publicarSnapshot) return;
    setPublicandoWeb(true);
    try {
      const res = await window.arttracker.publicarSnapshot(redactarSnapshot(data));
      if (res?.ok) toast({ body: 'Cronograma actualizado en la web', uniqueID: 'publicar-web' });
      else setError?.(res?.error ?? 'No se pudo actualizar el cronograma en la web. Revisa tu conexión e inténtalo de nuevo.');
    } catch (e) {
      setError?.(`No se pudo actualizar el cronograma en la web: ${e?.message ?? e}`);
    } finally {
      setPublicandoWeb(false);
    }
  };
  // Línea de tiempo y Vista general son subtabs hermanos de Panorama; la Línea
  // de tiempo es el aterrizaje por defecto de la app (redirect raíz de App.jsx).
  const esLineaTiempo = seccion === 'linea-tiempo';
  const tituloSeccion = TITULO_SECCION[seccion];

  const stats = useMemo(() => {
    const activos = proyectosOperativos(data.proyectos);
    const idsActivos = new Set(activos.map((proyecto) => proyecto.id));
    const enCurso = [...data.macros, ...data.micros]
      .filter((a) => idsActivos.has(a.proyectoId) && a.estado === 'en_curso').length;
    // Abiertas cuyo fin ya pasó: sin esto, «0 en curso» parece «todo al día».
    const atrasadas = [
      ...data.macros,
      ...data.micros.map((mi) => ({ ...mi, fin: rangoMicro(mi).fin })),
    ].filter((a) => idsActivos.has(a.proyectoId) && a.estado !== 'hecha' && a.fin && a.fin < hoy).length;
    const entregables30 = activos
      .flatMap((p) => p.entregables)
      .filter((e) => e.estado !== 'entregado' && e.fecha >= hoy && diffDays(hoy, e.fecha) <= 30).length;
    const semana = lunesDe(hoy);
    const carga = matrizCarga(data, [semana]).get(semana);
    const sobrecargados = [...(carga?.entries() ?? [])]
      .filter(([responsableId, c]) => c.dias > capacidadDisponibleDias(data, responsableId, semana)).length;
    const proximo = activos
      .filter((p) => p.deadline >= hoy)
      .sort((a, b) => (a.deadline < b.deadline ? -1 : 1))[0];
    const presupuesto = resumirPresupuestoCartera(activos);
    return { activos: activos.length, enCurso, atrasadas, entregables30, sobrecargados, proximo, presupuesto };
  }, [data, hoy]);

  const proyectoFiltrado = panoramaProyecto !== 'todos'
    ? data.proyectos.find((item) => item.id === panoramaProyecto) ?? null
    : null;
  const barraDeVista = {
    'vista-general': {
      label: 'Opciones de Vista general',
      value: enfoqueGeneral,
      onChange: (valor) => cambiarModo('enfoque', valor, 'resumen'),
      options: [{ id: 'resumen', label: 'Resumen' }, { id: 'etapas', label: 'Por etapa' }],
    },
    'estado-alertas': {
      label: 'Organizar estado y alertas',
      value: lecturaEstado,
      onChange: (valor) => cambiarModo('modo', valor, 'urgencia'),
      options: [{ id: 'urgencia', label: 'Por urgencia' }, { id: 'proyecto', label: 'Por proyecto' }],
    },
    indicadores: {
      label: 'Opciones de Indicadores',
      value: panelIndicadores,
      onChange: (valor) => cambiarModo('panel', valor, 'indicadores'),
      options: [{ id: 'indicadores', label: 'Indicadores' }, { id: 'oportunidades', label: 'Oportunidades' }],
    },
  }[seccion];

  // En Estado y alertas por urgencia, la cola trae sus filtros: el modo entra
  // en esa misma barra para que haya una sola fila.
  const barraEnSuperficie = seccion === 'estado-alertas' && lecturaEstado === 'urgencia';
  const filtrarProyecto = cambiarParametro ? (id) => cambiarParametro('proyecto', id === 'todos' ? null : id) : null;

  return (
    <div className={`page-frame puerto-frame ${barraDeVista && !barraEnSuperficie ? 'has-toolbar' : ''}`}>
      <PageHeader
        eyebrow="Panorama"
        title={tituloSeccion}
        meta={`${stats.activos} activos · ${stats.sobrecargados} con sobrecarga · próximo hito ${stats.proximo ? fmtCorto(stats.proximo.deadline) : '—'}`}
        action={(esLineaTiempo || seccion === 'estado-alertas') && proyectoFiltrado ? (
          <button type="button" className="btn-ghost" onClick={() => abrirProyecto?.(proyectoFiltrado.id, 'cronograma')}
            title={`Ir al cronograma de ${proyectoFiltrado.nombre}`}>
            Abrir proyecto <IconAbrir aria-hidden="true" />
          </button>
        ) : puedePublicarWeb ? (
          <button
            type="button"
            className="btn-ghost puerto-publicar-web"
            onClick={publicarWeb}
            disabled={publicandoWeb}
            title="Sube el cronograma actual al sitio web publicado para que el equipo lo consulte"
          >
            <IconExportar aria-hidden="true" />
            {publicandoWeb ? 'Publicando…' : 'Actualizar publicación'}
          </button>
        ) : null}
      />
      {barraDeVista && !barraEnSuperficie && (
        <ViewToolbar
          className="page-frame-toolbar"
          label={tituloSeccion}
          modes={<ViewSwitch {...barraDeVista} />}
        />
      )}
      <div className="page-frame-body es-workbench">
        {seccion === 'vista-general' && enfoqueGeneral === 'resumen' && <Resumen data={data} hoy={hoy} stats={stats} abrirProyecto={abrirProyecto} />}
        {seccion === 'vista-general' && enfoqueGeneral === 'etapas' && <Pipeline data={data} mutate={mutate} abrirProyecto={abrirProyecto} readOnly />}
        {esLineaTiempo && (
          <Gantt
            data={data}
            proyecto={null}
            alcance="todos"
            proyectoFiltro={panoramaProyecto}
            onFiltrarProyecto={filtrarProyecto}
            onSeleccionarProyecto={(proyectoId) => abrirProyecto?.(proyectoId, 'cronograma')}
            onAbrirEntregables={(proyectoId, entregableId) => navegar?.(
              `/proyectos/${proyectoId}/insumos-entregables${entregableId ? `?entregable=${encodeURIComponent(entregableId)}` : ''}`
            )}
          />
        )}
        {seccion === 'coordinacion' && (
          <CoordinacionCartera
            data={data}
            hoy={hoy}
            abrirProyecto={abrirProyecto}
            navegar={navegar}
          />
        )}
        {seccion === 'estado-alertas' && (
          <CentroAtencion
            vista={lecturaEstado === 'proyecto' ? 'salud' : 'alertas'}
            modos={barraEnSuperficie ? <ViewSwitch {...barraDeVista} /> : null}
            proyectoFiltro={panoramaProyecto}
            onFiltrarProyecto={filtrarProyecto}
            data={data}
            abrirProyecto={abrirProyecto}
            abrirCalendario={abrirCalendario}
            navegar={navegar}
            abrirOportunidades={() => navegar?.('/panorama/indicadores?panel=oportunidades')}
          />
        )}
        {seccion === 'indicadores' && panelIndicadores === 'indicadores' && <IndicadoresCartera data={data} navegar={navegar} />}
        {seccion === 'indicadores' && panelIndicadores === 'oportunidades' && <OportunidadesCartera data={data} mutate={mutate} abrirProyecto={abrirProyecto} seleccionadaInicialId={panoramaOportunidadId} />}
      </div>
    </div>
  );
}

/* ---------- Resumen: tarjetas de proyecto ---------- */
const FORMATO_MONEDA = new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 });

function Resumen({ data, hoy, stats, abrirProyecto }) {
  const proyectos = useMemo(
    () => proyectosOperativos(data.proyectos).sort((a, b) => {
        const orden = { ejecucion: 0, planificacion: 1, iniciado: 2 };
        return (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9) || (a.deadline < b.deadline ? -1 : 1);
      }),
    [data]
  );
  const vivos = proyectos;
  const porEtapa = ETAPAS_ESTUDIO.map((paso, i) => ({
    nombre: ETAPA_ESTUDIO_LABEL[paso],
    valor: vivos.filter((p) => p.etapaEstudio === paso).length,
    color: colorEtapa(i, ETAPAS_ESTUDIO.length),
  }));
  const salud = useMemo(() => evaluarSaludCartera(data, hoy), [data, hoy]);
  const tendenciaSalud = useMemo(() => analizarTendenciaSalud(data, salud, hoy), [data, salud, hoy]);
  const serieSalud = tendenciaSalud.serie.map((corte) => ({ etiqueta: corte.fecha, valor: corte.puntaje }));
  const tonoSalud = salud.nivelSalud === 'critico' || salud.nivelSalud === 'comprometido'
    ? 'danger'
    : salud.nivelSalud === 'vigilado' ? 'warn' : 'success';
  const totalEnEtapas = porEtapa.reduce((suma, etapa) => suma + etapa.valor, 0);

  if (proyectos.length === 0) {
    return (
      <ViewGrid className="puerto-resumen-vacia">
        <ViewRegion center flat label="Cartera sin proyectos">
          <EmptyState
            variant="brand"
            title="La cartera está en calma"
            description="Cuando registres tu primer proyecto, aquí verás el estado de toda la cartera de un vistazo."
          />
        </ViewRegion>
      </ViewGrid>
    );
  }

  return (
    <ViewGrid template="rows-band-main" className="puerto-resumen">
      <div className="puerto-executive">
        <section className="panel puerto-health" data-estado={salud.nivelSalud} aria-label={`Salud de cartera: ${salud.puntaje} de 100, ${salud.nivelSaludLabel.toLocaleLowerCase('es')}`}>
          <header>
            <span><span className="micro-label">Resumen</span><h3 className="section-title">Salud de cartera</h3></span>
            <i>{salud.nivelSaludLabel}</i>
          </header>
          <div className="puerto-health-reading">
            <span className="puerto-health-score"><strong className="tnum">{salud.puntaje}</strong><small>/100</small></span>
            {serieSalud.length > 1 ? (
              <MiniSparkline serie={serieSalud} label="Tendencia registrada de salud de cartera" tone={tonoSalud} />
            ) : (
              /* Un solo corte no es una tendencia: se marca la primera
                 observación como punto deliberado, con guía sutil y etiqueta,
                 sin dibujar una línea que aparente serie. */
              <div
                className="puerto-health-first"
                role="img"
                aria-label={`Primer registro de salud: ${salud.puntaje} de 100${serieSalud[0] ? ` el ${fmtCorto(serieSalud[0].etiqueta)}` : ''}`}
              >
                <span className="puerto-health-first-track" aria-hidden="true"><i className="puerto-health-first-dot" /></span>
                <small>Primer registro{serieSalud[0] ? ` · ${fmtCorto(serieSalud[0].etiqueta)}` : ''}</small>
              </div>
            )}
          </div>
          <footer>
            <DeltaCorte
              delta={tendenciaSalud.delta}
              fechaAnterior={tendenciaSalud.ultimo ? fmtCorto(tendenciaSalud.ultimo.fecha) : null}
              formato={(valor) => `${valor > 0 ? '+' : ''}${valor} puntos`}
              sinBaseTexto="Sin registro anterior"
            />
            <span>{salud.factoresActivos} factores en contra · {salud.planCapacidad.celdasSobrecargadas} semanas con sobrecarga</span>
          </footer>
        </section>
        <section className="mod-kpi-band puerto-kpis" aria-label="Resumen de la cartera">
          <Kpi hero label="Proyectos activos" value={stats.activos} />
          <Kpi label="Actividades en curso" value={stats.enCurso}
            detalle={stats.atrasadas > 0 ? `${stats.atrasadas} ${stats.atrasadas === 1 ? 'pendiente ya vencida' : 'pendientes ya vencidas'}` : null}
            tone={stats.atrasadas > 0 ? 'mod-kpi--warn' : ''} />
          <Kpi label="Entregables en 30 días" value={stats.entregables30} />
          <Kpi label="Próxima fecha final" value={stats.proximo ? fmtCorto(stats.proximo.deadline) : '—'} />
          <Kpi label="Sobrecarga esta semana" value={stats.sobrecargados} tone={stats.sobrecargados > 0 ? 'mod-kpi--danger' : ''} />
          <Kpi label={`Presupuesto ejecutado · ${stats.presupuesto.moneda}`} value={FORMATO_MONEDA.format(stats.presupuesto.ejecutado)} />
        </section>
      </div>
      <ViewGrid template="cols-main-aside-wide" className="puerto-overview">
        <ViewRegion
          eyebrow="Cartera"
          title="Proyectos activos"
          meta={`${proyectos.length} ${proyectos.length === 1 ? 'proyecto' : 'proyectos'}`}
          flush
          bodyClassName="puerto-tabla"
          label="Cartera de proyectos"
        >
          <header className="puerto-table-head" aria-hidden="true"><span>Proyecto</span><span>Etapa actual</span><span>Fecha final</span><span>Avance</span><span>Equipo</span></header>
      {proyectos.map((p) => {
        const etapa = etapaActual(p, hoy);
        const pct = progresoProyecto(data, p.id);
        const responsables = p.responsableIds
          .map((id) => data.responsables.find((r) => r.id === id))
          .filter(Boolean);
        const enCurso = macrosDe(data, p.id).filter((m) => m.estado === 'en_curso');
        // El último «Estado:» que se dijo del proyecto, el mismo que lee su ficha.
        const estadoDicho = lecturaDeProyecto(data, p.id).estado;
        return (
          <button key={p.id} className="puerto-project-row" data-estado={p.estado}
            style={{ '--p-color': p.color }} onClick={() => abrirProyecto(p.id)}>
            <span className="puerto-row-project">
              <i aria-hidden="true" />
              <IconoProyecto proyecto={p} size="grande" />
                <div className="proyecto-card-nombre">
                  <strong>{p.nombre}</strong>
                  <span className="tnum">{p.codigo} · {p.cliente}</span>
                </div>
                <ChipEstadoProyecto proyecto={p} data={data} />
            </span>
            <span className="puerto-row-stage"><ChipPipeline proyecto={p} /><strong title={textoFase(p, etapa, hoy)}>{textoFase(p, etapa, hoy)}</strong></span>
            <span className="puerto-row-deadline"><ChipDeadline proyecto={p} /></span>
            <span className="puerto-row-progress">
              <Progress pct={pct} />
              <b className="tnum">{pct}%</b>
            </span>
            <span className="puerto-row-team">
              <span className="proyecto-avatares">
                {responsables.map((r) => <Avatar key={r.id} resp={r} />)}
              </span>
              <small>{enCurso.length > 0 ? `${enCurso.length} en curso` : 'Sin actividad'}</small>
              <IconAbrir className="proyecto-abrir" aria-hidden="true" />
            </span>
            {estadoDicho && (
              <small className="puerto-row-estado">
                <b>Último estado</b> {estadoDicho.texto} <span className="tnum">· {fmtCorto(estadoDicho.fecha)}</span>
              </small>
            )}
          </button>
        );
      })}
        </ViewRegion>
        <ViewGrid template="rows-split" className="puerto-insights" as="aside">
          <ViewRegion
            eyebrow="Avance comparado"
            title="Ejecución por proyecto"
            meta={`${vivos.length} ${vivos.length === 1 ? 'proyecto' : 'proyectos'}`}
            label="Avance comparado de proyectos"
          >
            <div className="puerto-avances">
              {vivos.map((p) => <FilaAvance key={p.id} pct={progresoProyecto(data, p.id)} color={p.color} etiqueta={<><IconoProyecto proyecto={p} size="compacto" /><span className="puerto-avance-nombre">{p.nombre}</span></>} />)}
            </div>
          </ViewRegion>
          <ViewRegion
            eyebrow="Distribución"
            title="Etapas del estudio"
            meta={`${totalEnEtapas} en etapas`}
            label="Distribución de proyectos por etapa del estudio"
          >
            <div className="puerto-distribucion">
              <AnilloDistribucion
                partes={porEtapa}
                ordinal
                centroEtiqueta={totalEnEtapas === 1 ? 'proyecto' : 'proyectos'}
                titulo="Proyectos activos por etapa"
              />
              <div className="puerto-stage-summary">
                {porEtapa.map((e) => <span key={e.nombre} data-empty={!e.valor ? '' : undefined}><i style={{ background: e.color }} /><small>{e.nombre}</small><strong className="tnum">{e.valor}</strong></span>)}
              </div>
            </div>
          </ViewRegion>
        </ViewGrid>
      </ViewGrid>
    </ViewGrid>
  );
}

/* ---------- Proyectos por etapa: kanban del estudio (drag & drop) ---------- */
function compararUrgencia(a, b, hoy) {
  const prioridad = (proyecto) => {
    if (!proyecto.deadline) return [3, '9999-12-31'];
    const dias = diffDays(hoy, proyecto.deadline);
    if (dias < 0) return [0, proyecto.deadline];
    if (dias <= 14) return [1, proyecto.deadline];
    return [2, proyecto.deadline];
  };
  const [grupoA, fechaA] = prioridad(a);
  const [grupoB, fechaB] = prioridad(b);
  return grupoA - grupoB
    || fechaA.localeCompare(fechaB)
    || a.nombre.localeCompare(b.nombre, 'es');
}

function Pipeline({ data, mutate, abrirProyecto, readOnly = false }) {
  const [colDestino, setColDestino] = useState(null);
  const hoy = hoyISO();
  const vivos = proyectosOperativos(data.proyectos);
  const ordenar = (items) => [...items].sort((a, b) => compararUrgencia(a, b, hoy));
  const sinClasificar = ordenar(vivos.filter((p) => !p.etapaEstudio));
  const columnas = [
    ...(sinClasificar.length ? [{ id: null, titulo: 'Sin clasificar', items: sinClasificar }] : []),
    ...ETAPAS_ESTUDIO.map((paso) => ({
      id: paso,
      titulo: ETAPA_ESTUDIO_LABEL[paso],
      items: ordenar(vivos.filter((p) => p.etapaEstudio === paso)),
    })),
  ];
  const moverProyecto = (id, etapa) => {
    const proyecto = data.proyectos.find((item) => item.id === id);
    if (proyecto && proyecto.etapaEstudio !== etapa) {
      mutate(mut.cambiarEtapaEstudio({ proyectoId: id, etapaEstudio: etapa, fecha: hoy }));
    }
  };
  const soltarEn = (e, etapa) => {
    e.preventDefault();
    setColDestino(null);
    const id = e.dataTransfer.getData('text/plain');
    moverProyecto(id, etapa);
  };

  return (
    <div className="pipeline-workbench">
      <header className="puerto-section-dock pipeline-toolbar">
        <div>
          <span className="micro-label">Proyectos por etapa</span>
          <strong>{vivos.length} {vivos.length === 1 ? 'proyecto activo' : 'proyectos activos'}</strong>
        </div>
        <p><strong>Etapas del estudio</strong><span>{readOnly ? 'Solo lectura. Abre un proyecto para cambiar su etapa.' : 'Ordenadas por urgencia · arrastra o usa el menú para mover'}</span></p>
      </header>
      <KanbanBoard className="pipeline" label="Proyectos por etapa">
      {columnas.map((col) => (
        <KanbanLane
          key={col.id ?? 'sin-clasificar'}
          id={col.id ?? 'sin-clasificar'}
          title={col.titulo}
          count={col.items.length}
          itemLabel={['proyecto', 'proyectos']}
          className="pipeline-col"
          isDropTarget={colDestino === (col.id ?? 'sin')}
          onDragOver={readOnly ? undefined : (e) => { e.preventDefault(); setColDestino(col.id ?? 'sin'); }}
          onDragLeave={readOnly ? undefined : (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setColDestino(null); }}
          onDrop={readOnly ? undefined : (e) => soltarEn(e, col.id)}
          empty={(
            <p className="pipeline-vacia">
              <span className="pipeline-vacia-icon" aria-hidden="true">↳</span>
              <span>
                <strong>{readOnly ? 'Sin proyectos' : 'Etapa disponible'}</strong>
                <small>{readOnly ? 'Ningún proyecto está en esta etapa' : 'Arrastra un estudio aquí para cambiar su etapa'}</small>
              </span>
            </p>
          )}
        >
            {col.items.map((p) => {
              const coordinadores = [...new Set((p.asignaciones ?? [])
                .filter((item) => item.responsabilidad === 'coordina')
                .map((item) => item.responsableId))]
                .map((id) => data.responsables.find((responsable) => responsable.id === id))
                .filter(Boolean);
              const coordinacion = coordinadores.length
                ? `${coordinadores[0].nombre}${coordinadores.length > 1 ? ` +${coordinadores.length - 1}` : ''}`
                : 'Sin coordinación';
              const pct = progresoProyecto(data, p.id);
              return (
              <KanbanCard
                key={p.id}
                className="pipeline-card"
                data-estado={p.estado}
                style={{ '--p-color': p.color }}
                draggable={!readOnly}
                ariaLabel={readOnly ? `${p.nombre} — abrir etapa del estudio` : `${p.nombre} — arrastra a otra etapa`}
                onDragStart={(e) => {
                  if (readOnly) return;
                  e.dataTransfer.setData('text/plain', p.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => setColDestino(null)}
              >
                <button className="pipeline-card-main" onClick={() => abrirProyecto(p.id, 'fase-estudio')}
                  title={readOnly ? `Abrir la etapa de ${p.nombre}` : `Abrir ${p.nombre} — arrastra la tarjeta para cambiar de etapa`}>
                  <span className="pipeline-card-titulo">
                    <IconoProyecto proyecto={p} size="estandar" />
                    <strong>{p.nombre}</strong>
                  </span>
                  <div className="pipeline-card-context">
                    <span className="tnum pipeline-card-meta" title={`${p.codigo} · ${p.cliente || '—'}`}>{p.codigo} · {p.cliente || '—'}</span>
                    <div className="pipeline-card-status">
                      <ChipEstadoProyecto proyecto={p} data={data} siempre />
                      <ChipDeadline proyecto={p} />
                    </div>
                  </div>
                  <div className="pipeline-card-operational">
                    <span className="pipeline-card-coordination" data-empty={coordinadores.length ? undefined : ''} title={coordinadores.map((item) => item.nombre).join(', ') || 'El proyecto no tiene una coordinación explícita'}>
                      <small>Coordina</small><strong>{coordinacion}</strong>
                    </span>
                    <div className="proyecto-card-progress" aria-label={`Avance ${pct}%`}>
                      <Progress pct={pct} />
                      <span className="tnum">{pct}%</span>
                    </div>
                  </div>
                </button>
                {!readOnly && <DropdownMenu
                  placement="below"
                  className="app-dropdown-menu is-below"
                  button={{
                    label: `Mover ${p.nombre} a otra etapa`,
                    icon: <IconMas aria-hidden="true" />,
                    variant: 'ghost',
                    size: 'sm',
                    className: 'pipeline-card-menu',
                    isIconOnly: true,
                  }}
                  hasChevron={false}
                  menuWidth="var(--popover-menu-width)"
                  items={ETAPAS_ESTUDIO.map((paso) => ({
                    label: ETAPA_ESTUDIO_LABEL[paso],
                    isDisabled: p.etapaEstudio === paso,
                    onClick: () => moverProyecto(p.id, paso),
                  }))}
                />}
              </KanbanCard>
            );})}
        </KanbanLane>
      ))}
      </KanbanBoard>
    </div>
  );
}
