// Panorama — mando transversal con destinos controlados por la ruta. El
// nombre canónico es Panorama; el archivo conserva el nombre de carpeta y las
// clases CSS `puerto-*` como aliases internos estables (no vale el churn de
// renombrarlos). Los IDs de sección antiguos siguen resolviéndose vía aliases.
import { useCallback, useMemo, useState } from 'react';
import { useIrA } from '../../app/ir-a.jsx';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../../lib/store.jsx';
import { redactarSnapshot } from '../../lib/web-snapshot.js';
import {
  hoyISO, lunesDe, matrizCarga,
  progresoProyecto, macrosDe, fmtCorto, diffDays, rangoMicro,
  ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL,
} from '../../lib/domain.js';
import { entregableCerrado } from '../../lib/domain.js';
import { capacidadDisponibleDias } from '../../lib/capacity-planning.js';
import { evaluarSaludCartera } from '../../lib/project-health.js';
import { analizarTendenciaSalud } from '../../lib/health-history.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { resumirPresupuestoCartera } from '../../lib/project-budget.js';
import { moduloActivo } from '../../lib/modulos.js';
import { lecturaDeProyecto } from '../../lib/reuniones.js';
import * as mut from '../../lib/mutators.js';
import {
  Avatar, ChipDeadline, ChipEstadoProyecto, ChipPipeline, Cifras,
  EmptyState, QuietAction, PageHeader, Progress, ViewGrid, ViewRegion, ViewSwitch,
} from '../../components/ui.jsx';
import { KanbanBoard, KanbanCard, KanbanLane } from '../../components/KanbanBoard.jsx';
import { IconAbrir, IconMas, IconExportar } from '../../lib/icons.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { antetituloDe } from '../../app/destinos.js';

// En Hoy el antetítulo es la fecha («Viernes 11 de diciembre»): el título ya
// dice dónde estás.
const fechaConDia = (iso) => {
  const texto = new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
import { DeltaCorte, MiniSparkline, PillApilada } from '../../components/graficos.jsx';
import IndicadoresCartera from '../../components/IndicadoresCartera.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import OportunidadesCartera from '../../components/OportunidadesCartera.jsx';
import CentroAtencion from './CentroAtencion.jsx';
import CierreDia from './CierreDia.jsx';
import RevisionProductos from './RevisionProductos.jsx';
import EsperasDeOtros from './EsperasDeOtros.jsx';
import Hoy from './Hoy.jsx';
import ResumenOperativo from './ResumenOperativo.jsx';
import { ORDENES_RESUMEN } from '../../lib/resumen-operativo.js';
import CoordinacionCartera, { CompromisoFila, claveCompromiso } from './CoordinacionCartera.jsx';
import { avancePorPersona, compromisosHorizonte } from '../../lib/coordination.js';
import { AVISO_SIN_PERFIL, miPerfil } from '../../lib/enfoque.js';
import { errorConPaso } from '../../lib/mensaje-error.js';
import Gantt from '../proyectos/Gantt.jsx';
import CarteraLectura from './CarteraLectura.jsx';
import './puerto.css';

const SECCIONES_CARTERA = new Set([
  'hoy',
  'linea-tiempo',
  'vista-general',
  'resumen-operativo',
  'coordinacion',
  'cierre-dia',
  'revisiones',
  'esperas',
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
  hoy: 'Hoy',
  'linea-tiempo': 'Cronograma general',
  'vista-general': 'Todos los proyectos',
  'resumen-operativo': 'Cómo van',
  coordinacion: 'Coordinación',
  'cierre-dia': 'Cierre del día',
  revisiones: 'Por revisar',
  esperas: 'Esperas',
  'estado-alertas': 'Alertas',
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
  panoramaSeccion, setPanoramaSeccion,
  panoramaOportunidadId, panoramaModo, panoramaEnfoque, panoramaPanel,
  panoramaProyecto = 'todos', cambiarParametro,
}) {
  const { data, mutate, setError } = useStore();
  // Todo enlace dentro de Panorama lleva a un lugar concreto de otra sección:
  // guarda el retorno y señala el elemento. Cambiar de subtab va aparte
  // (setPanoramaSeccion) y no deja retorno.
  const irA = useIrA();
  const navegar = useCallback((ruta, opciones) => irA(ruta, opciones), [irA]);
  const abrirProyecto = useCallback((id, seccion = 'ficha') => irA(`/proyectos/${encodeURIComponent(id)}/${seccion}`), [irA]);
  const abrirCalendario = useCallback((eventoId, seccion = 'calendario') => irA(`/calendario/${seccion}${eventoId ? `?evento=${encodeURIComponent(eventoId)}` : ''}`), [irA]);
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
  const ordenResumen = leerModo('modo', panoramaModo, 'atencion', ORDENES_RESUMEN.map((item) => item.id));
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
      else setError?.(errorConPaso('No se pudo actualizar el cronograma en la web.', 'Revisa tu conexión e inténtalo de nuevo.', res?.error));
    } catch (e) {
      setError?.(errorConPaso('No se pudo actualizar el cronograma en la web.', 'Revisa tu conexión e inténtalo de nuevo.', e));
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
      .filter((e) => !entregableCerrado(e) && e.fecha >= hoy && diffDays(hoy, e.fecha) <= 30).length;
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
      label: 'Opciones de Todos los proyectos',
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

  const filtrarProyecto = cambiarParametro ? (id) => cambiarParametro('proyecto', id === 'todos' ? null : id) : null;

  return (
    <div className="page-frame puerto-frame">
      <PageHeader
        eyebrow={seccion === 'hoy' ? fechaConDia(hoy) : antetituloDe('panorama', seccion) ?? 'Hoy'}
        title={tituloSeccion}
        modes={barraDeVista ? <ViewSwitch {...barraDeVista} /> : null}
        meta={<Cifras items={[
          { valor: stats.activos, etiqueta: stats.activos === 1 ? 'activo' : 'activos' },
          moduloActivo(data.ajustes, 'equipo') && { valor: stats.sobrecargados, etiqueta: 'con sobrecarga', tono: 'critica' },
          stats.proximo
            ? { etiqueta: 'próximo hito', valor: fmtCorto(stats.proximo.deadline), etiquetaPrimero: true }
            : { etiqueta: 'sin hitos próximos' },
        ]} />}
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
      <div className="page-frame-body es-workbench">
        {seccion === 'vista-general' && enfoqueGeneral === 'resumen' && <CarteraLectura data={data} hoy={hoy} abrirProyecto={abrirProyecto} navegar={navegar} />}
        {seccion === 'resumen-operativo' && <ResumenOperativo data={data} mutate={mutate} hoy={hoy} orden={ordenResumen} onCambiarOrden={(valor) => cambiarModo('modo', valor, 'atencion')} abrirProyecto={abrirProyecto} navegar={navegar} />}
        {seccion === 'vista-general' && enfoqueGeneral === 'etapas' && <Pipeline data={data} mutate={mutate} abrirProyecto={abrirProyecto} readOnly />}
        {esLineaTiempo && (
          <Gantt
            data={data}
            proyecto={null}
            alcance="todos"
            proyectoFiltro={panoramaProyecto}
            onFiltrarProyecto={filtrarProyecto}
            onSeleccionarProyecto={(proyectoId) => abrirProyecto?.(proyectoId, 'cronograma')}
            onIrAFicha={(actividad, proyectoId) => proyectoId && navegar?.(`/proyectos/${encodeURIComponent(proyectoId)}/plan-trabajo${actividad ? `?actividad=${encodeURIComponent(actividad)}` : ''}`)}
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
        {seccion === 'cierre-dia' && (
          <CierreDia data={data} mutate={mutate} hoy={hoy} abrirProyecto={abrirProyecto} navegar={navegar} />
        )}
        {seccion === 'hoy' && <Hoy data={data} hoy={hoy} navegar={navegar} />}
        {seccion === 'revisiones' && (
          <RevisionProductos data={data} mutate={mutate} hoy={hoy} navegar={navegar} />
        )}
        {seccion === 'esperas' && (
          <EsperasDeOtros data={data} mutate={mutate} hoy={hoy} navegar={navegar} />
        )}
        {seccion === 'estado-alertas' && (
          <CentroAtencion
            vista={lecturaEstado === 'proyecto' ? 'salud' : 'alertas'}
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

function Resumen({ data, hoy, stats, abrirProyecto, navegar }) {
  const proyectos = useMemo(
    () => proyectosOperativos(data.proyectos).sort((a, b) => {
        const orden = { ejecucion: 0, planificacion: 1, iniciado: 2 };
        return (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9) || (a.deadline < b.deadline ? -1 : 1);
      }),
    [data]
  );
  const salud = useMemo(() => evaluarSaludCartera(data, hoy), [data, hoy]);
  // Módulos opcionales (Ajustes › Módulos): apagados no ocupan lugar aquí.
  const conEquipo = moduloActivo(data.ajustes, 'equipo');
  const conPresupuesto = moduloActivo(data.ajustes, 'presupuesto');
  const tendenciaSalud = useMemo(() => analizarTendenciaSalud(data, salud, hoy), [data, salud, hoy]);
  const serieSalud = tendenciaSalud.serie.map((corte) => ({ etiqueta: corte.fecha, valor: corte.puntaje }));
  const tonoSalud = salud.nivelSalud === 'critico' || salud.nivelSalud === 'comprometido'
    ? 'danger'
    : salud.nivelSalud === 'vigilado' ? 'warn' : 'success';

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
    // Inicio del dueño (U18, decisión 2026-09-25): primero las fechas clave y
    // el avance de su equipo; debajo, el avance de cada proyecto, la salud y
    // cuatro cifras. Cinco bloques; el reparto por etapa vive en «Por etapa».
    <ViewGrid template="rows-split" className="puerto-resumen">
      {conEquipo ? (
        <ViewGrid template="cols-main-aside-wide" className="puerto-hoy">
          <FechasClaveInicio data={data} hoy={hoy} abrirProyecto={abrirProyecto} navegar={navegar} />
          <AvanceEquipoInicio data={data} hoy={hoy} navegar={navegar} />
        </ViewGrid>
      ) : (
        <FechasClaveInicio data={data} hoy={hoy} abrirProyecto={abrirProyecto} navegar={navegar} />
      )}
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
              <IconoProyecto proyecto={p} size="grande" />
                {/* El estado va en el renglón del código: al lado del nombre le
                    quitaba el ancho que el nombre necesita. */}
                <div className="proyecto-card-nombre">
                  <strong>{p.nombre}</strong>
                  <span className="proyecto-card-sub"><ChipEstadoProyecto proyecto={p} data={data} /><span className="tnum">{p.codigo} · {p.cliente}</span></span>
                </div>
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
        <aside className="puerto-lateral" aria-label="Salud y cifras de la cartera">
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
              <span>{salud.factoresActivos} factores en contra{conEquipo ? ` · ${salud.planCapacidad.celdasSobrecargadas} semanas con sobrecarga` : ''}</span>
            </footer>
          </section>
          <dl className="puerto-cifras" aria-label="Cifras de la cartera">
            <div>
              <dt>Actividades en curso{stats.atrasadas > 0 && <small>{stats.atrasadas} {stats.atrasadas === 1 ? 'pendiente ya vencida' : 'pendientes ya vencidas'}</small>}</dt>
              <dd className="tnum">{stats.enCurso}</dd>
            </div>
            <div><dt>Entregables en 30 días</dt><dd className="tnum">{stats.entregables30}</dd></div>
            {conEquipo && <div data-tono={stats.sobrecargados > 0 ? 'danger' : undefined}><dt>Sobrecarga esta semana</dt><dd className="tnum">{stats.sobrecargados}</dd></div>}
            {conPresupuesto && <div><dt>Presupuesto ejecutado · {stats.presupuesto.moneda}</dt><dd className="tnum">{FORMATO_MONEDA.format(stats.presupuesto.ejecutado)}</dd></div>}
          </dl>
        </aside>
      </ViewGrid>
    </ViewGrid>
  );
}

// Fechas clave de los próximos 30 días (fecha final, entregables al cliente y
// controles Pulso), con lo vencido primero. Misma lectura que Coordinación.
function FechasClaveInicio({ data, hoy, abrirProyecto, navegar }) {
  const horizonte = useMemo(() => compromisosHorizonte(data, hoy, 30).clave, [data, hoy]);
  const proyectoDe = (id) => data.proyectos.find((proyecto) => proyecto.id === id);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);
  const abrir = (item) => {
    if (item.tipo === 'entregable') navegar?.(`/proyectos/${encodeURIComponent(item.proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(item.id)}`);
    else if (item.tipo === 'control') navegar?.(`/proyectos/${encodeURIComponent(item.proyectoId)}/control-riesgos?control=${encodeURIComponent(item.id)}`);
    else abrirProyecto?.(item.proyectoId, 'ficha');
  };
  const fila = (item) => (
    <CompromisoFila key={claveCompromiso(item)} item={item} proyecto={proyectoDe(item.proyectoId)}
      personas={(item.responsableIds ?? []).map(personaDe)} onAbrir={abrir} />
  );
  const vacio = horizonte.vencidos.length === 0 && horizonte.semanas.length === 0;
  return (
    <ViewRegion
      eyebrow="Próximos 30 días"
      title="Fechas clave"
      meta={`${horizonte.vencidos.length ? `${horizonte.vencidos.length} fuera de fecha · ` : ''}${horizonte.en7} en 7 días · ${horizonte.en30} en 30 días`}
      flush
      className="coord-horizonte-region"
      bodyClassName="coord-horizonte"
      label="Fechas clave de los próximos 30 días"
    >
      {vacio ? (
        <EmptyState
          variant="compact"
          title="Ninguna fecha clave en 30 días"
          description="No hay fechas finales, entregables ni controles abiertos en los próximos 30 días."
        />
      ) : (
        <>
          {horizonte.vencidos.length > 0 && (
            <section className="coord-semana is-vencidos">
              <header><h4>Fuera de fecha</h4><b className="tnum">{horizonte.vencidos.length}</b></header>
              <ul>{horizonte.vencidos.map(fila)}</ul>
            </section>
          )}
          {horizonte.semanas.map(({ semana, items }) => (
            <section className="coord-semana" key={semana}>
              <header><h4>Semana del {fmtCorto(semana)}</h4><b className="tnum">{items.length}</b></header>
              <ul>{items.map(fila)}</ul>
            </section>
          ))}
        </>
      )}
      <QuietAction onClick={() => navegar?.('/panorama/coordinacion')}>Abrir coordinación</QuietAction>
    </ViewRegion>
  );
}

// Avance del equipo a cargo del dueño (Mi perfil › Mi equipo); sin equipo
// elegido, todo el equipo cuantitativo y la pista de dónde elegirlo.
function AvanceEquipoInicio({ data, hoy, navegar }) {
  const perfil = miPerfil(data);
  const conEquipo = perfil.disponible['mi-equipo'];
  const filas = useMemo(
    () => avancePorPersona(data, hoy, conEquipo ? perfil.idsEquipo : null),
    [data, hoy, conEquipo, perfil.idsEquipo],
  );
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);
  const vencidas = filas.reduce((suma, fila) => suma + fila.vencidas, 0);
  return (
    <ViewRegion
      eyebrow={conEquipo ? (perfil.grupo?.nombre ?? 'Mi equipo') : 'Equipo cuantitativo'}
      title="Avance de mi equipo"
      meta={vencidas ? `${vencidas} ${vencidas === 1 ? 'vencida' : 'vencidas'}` : `${filas.length} ${filas.length === 1 ? 'integrante' : 'integrantes'}`}
      flush
      bodyClassName="puerto-equipo"
      label="Avance del equipo a mi cargo"
    >
      {!conEquipo && <p className="puerto-equipo-aviso">{AVISO_SIN_PERFIL} para ver solo a tu equipo.</p>}
      {filas.length === 0 ? (
        <EmptyState variant="compact" title="Sin integrantes que medir" description="Agrega integrantes al equipo cuantitativo en Equipo › Integrantes." />
      ) : (
        <ul className="puerto-equipo-lista">
          {filas.map((fila) => {
            const persona = personaDe(fila.responsableId);
            if (!persona) return null;
            return (
              <li key={fila.responsableId}>
                <button type="button" onClick={() => navegar?.(`/equipo/carga-actual?persona=${encodeURIComponent(fila.responsableId)}`, { nombre: persona.nombre })}
                  title={`${persona.nombre}: ${fila.hecha} hechas, ${fila.enCurso} en curso y ${fila.pendiente} pendientes de ${fila.total}${fila.vencidas ? `; ${fila.vencidas} ya pasaron su fecha` : ''}. Abrir carga del equipo`}>
                  <Avatar resp={persona} />
                  <span className="puerto-equipo-nombre">{persona.nombre}</span>
                  {fila.total > 0 ? (
                    <PillApilada
                      size="compact"
                      titulo={`Actividades de ${persona.nombre}: ${fila.hecha} hechas, ${fila.enCurso} en curso, ${fila.pendiente} pendientes`}
                      partes={[
                        { nombre: 'Hechas', valor: fila.hecha, color: 'var(--success)' },
                        { nombre: 'En curso', valor: fila.enCurso, color: 'var(--signal)' },
                        { nombre: 'Pendientes', valor: fila.pendiente, color: 'var(--dato-resto)' },
                      ]}
                    />
                  ) : <span className="puerto-equipo-sin">Sin actividades</span>}
                  <b className="tnum">{fila.hecha}/{fila.total}</b>
                  <span className={`puerto-equipo-vencidas tnum ${fila.vencidas ? 'is-vencida' : ''}`}>
                    {fila.vencidas ? `${fila.vencidas} ${fila.vencidas === 1 ? 'vencida' : 'vencidas'}` : 'Al día'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <QuietAction onClick={() => navegar?.('/equipo/carga-actual')}>Abrir carga del equipo</QuietAction>
    </ViewRegion>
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
  const toast = useToast();
  // Arrastrar o elegir en el menú deja aviso con Deshacer, como el Plan (U17).
  const moverProyecto = (id, etapa) => {
    const proyecto = data.proyectos.find((item) => item.id === id);
    if (proyecto && proyecto.etapaEstudio !== etapa) {
      aplicarConDeshacer({
        toast, mutate,
        cambio: mut.cambiarEtapaEstudio({ proyectoId: id, etapaEstudio: etapa, fecha: hoy }),
        mensaje: `«${proyecto.nombre}» pasó a ${ETAPA_ESTUDIO_LABEL[etapa]}`,
        uniqueID: 'etapa-estudio',
        colecciones: ['proyectos'],
      });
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
