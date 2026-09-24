import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  HashRouter, Routes, Route, Navigate,
  useNavigate, useParams, useSearchParams, useLocation,
} from 'react-router-dom';
import { useToast } from '@astryxdesign/core/Toast';
import { StoreProvider, useStore } from '../lib/store.jsx';
import { AppSidebar } from '../components/AppSidebar.jsx';
import BrandBootMark from '../components/BrandBootMark.jsx';
import { IconButton } from '../components/ui.jsx';
import {
  IconPuerto, IconProyectos, IconEquipo, IconBitacora, IconCarga, IconCalendario, IconCerrar,
  IconAlerta, IconIndicadores, IconExposicion, IconHistorial, IconCartera, IconTablero,
  IconFicha, IconControl, IconCronograma, IconActividades, IconInsumos, IconParticipantes,
  IconFinanzas, IconCompuerta, IconHora, IconInforme, IconDependencia, IconBandera,
  IconLibro, IconDatos,
} from '../lib/icons.js';
import {
  NAVIGATION_MODULES,
  canonicalizeNavigationLocation,
  findNavigationModule,
  findNavigationSection,
  navigationPath,
} from './navigation.js';
import { registrarReciente } from '../lib/selector-objeto.js';
import './loading.css';

const Puerto = lazy(() => import('../modules/puerto/Puerto.jsx'));
const Proyectos = lazy(() => import('../modules/proyectos/Proyectos.jsx'));
const Calendario = lazy(() => import('../modules/calendario/Calendario.jsx'));
const Equipo = lazy(() => import('../modules/equipo/Equipo.jsx'));
const Bitacora = lazy(() => import('../modules/bitacora/Bitacora.jsx'));
const Carga = lazy(() => import('../modules/carga/Carga.jsx'));
const GestionArea = lazy(() => import('../modules/gestion/GestionArea.jsx'));
const IS_DEVELOPMENT = import.meta.env.DEV;
const KitVisual = IS_DEVELOPMENT ? lazy(() => import('../modules/kit/KitVisual.jsx')) : null;
const PrototipoBloques = IS_DEVELOPMENT ? lazy(() => import('../modules/kit/PrototipoBloques.jsx')) : null;

const cargarCatalogos = () => import('../components/Catalogos.jsx');
const cargarPaleta = () => import('../components/Paleta.jsx');
const cargarRespaldos = () => import('../components/Respaldos.jsx');
const Catalogos = lazy(cargarCatalogos);
const Paleta = lazy(cargarPaleta);
const Respaldos = lazy(cargarRespaldos);

const ICONO_MODULO = {
  panorama: IconPuerto,
  proyectos: IconProyectos,
  equipo: IconEquipo,
  calendario: IconCalendario,
  'gestion-area': IconBitacora,
};

// Un glifo único por subtab (sin repeticiones). Los iconos de módulo viven en
// ICONO_MODULO y solo se pintan en el rail colapsado + sus flyouts; en el
// sidebar expandido el módulo es un encabezado en versales sin icono.
const ICONO_SECCION = {
  'panorama:linea-tiempo': IconCronograma,
  'panorama:vista-general': IconCartera,
  'panorama:coordinacion': IconTablero,
  'panorama:estado-alertas': IconAlerta,
  'panorama:indicadores': IconIndicadores,
  'proyectos:ficha': IconFicha,
  'proyectos:fase-estudio': IconExposicion,
  'proyectos:roles': IconParticipantes,
  'proyectos:plan-trabajo': IconActividades,
  'proyectos:cronograma': IconCronograma,
  'proyectos:insumos-entregables': IconInsumos,
  'proyectos:presupuesto': IconFinanzas,
  'proyectos:control-riesgos': IconControl,
  'proyectos:cierre': IconHistorial,
  'equipo:integrantes': IconEquipo,
  'equipo:carga-actual': IconCarga,
  'equipo:cobertura': IconCompuerta,
  'equipo:disponibilidad': IconHora,
  'equipo:proyeccion-carga': IconInforme,
  'calendario:calendario': IconCalendario,
  'calendario:cruces-agenda': IconDependencia,
  'gestion-area:bitacora': IconBitacora,
  'gestion-area:reuniones': IconParticipantes,
  'gestion-area:decisiones': IconBandera,
  'gestion-area:cierres-anio': IconLibro,
  'gestion-area:cobertura-datos': IconDatos,
};

const CARGADOR_MODULO = {
  panorama: () => import('../modules/puerto/Puerto.jsx'),
  proyectos: () => import('../modules/proyectos/Proyectos.jsx'),
  equipo: () => import('../modules/equipo/Equipo.jsx'),
  calendario: () => import('../modules/calendario/Calendario.jsx'),
  'gestion-area': () => import('../modules/gestion/GestionArea.jsx'),
};

function seccionesDeModulo(modulo) {
  return modulo.items.flatMap((item) => {
    const secciones = item.kind === 'group' ? item.items : [item];
    return secciones.map((seccion) => ({
      id: seccion.id,
      titulo: seccion.label,
      Icon: ICONO_SECCION[`${modulo.id}:${seccion.id}`] ?? ICONO_MODULO[modulo.id],
      grupo: item.kind === 'group' ? item.label : null,
      grupoId: item.kind === 'group' ? item.id : null,
    }));
  });
}

// Labels, orden, grupos y IDs vienen del contrato puro de navegación. Aquí solo
// se añaden iconos, carga diferida y el path inicial que necesita el shell.
const MODULOS = NAVIGATION_MODULES.map((modulo) => ({
  id: modulo.id,
  titulo: modulo.label,
  Icon: ICONO_MODULO[modulo.id],
  path: modulo.id === 'proyectos'
    ? '/proyectos'
    : navigationPath(modulo.id, modulo.defaultSectionId),
  secciones: seccionesDeModulo(modulo),
  cargar: CARGADOR_MODULO[modulo.id],
}));
const MODULO_ORDEN = MODULOS.map((m) => m.id);

function ModuleFallback({ titulo }) {
  return (
    <div className="module-loading" role="status" aria-label={`Cargando ${titulo ?? 'módulo'}`}>
      <div className="panel module-loading-card">
        <span className="micro-label">Preparando {titulo ?? 'módulo'}</span>
        <div className="module-loading-line is-title" aria-hidden="true" />
        <div className="module-loading-line" aria-hidden="true" />
        <div className="module-loading-grid" aria-hidden="true"><i /><i /><i /></div>
      </div>
    </div>
  );
}

function Splash() {
  return (
    <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
      <BrandBootMark />
    </div>
  );
}

// Helpers de navegación cruzada: los módulos siguen recibiendo abrir* como
// props, pero ahora resuelven en rutas (linkables, con atrás/adelante).
function useAbrir() {
  const navigate = useNavigate();
  return useMemo(() => ({
    navigate,
    irAModulo: (id) => navigate(MODULOS.find((modulo) => modulo.id === id)?.path ?? '/panorama/linea-tiempo'),
    abrirProyecto: (id, seccion = 'ficha') => navigate(`/proyectos/${encodeURIComponent(id)}/${seccion}`),
    abrirCronograma: (id) => navigate(`/proyectos/${encodeURIComponent(id)}/cronograma`),
    abrirBitacora: (pid, modo = 'diario') => navigate(`/gestion-area/bitacora?modo=${modo}${pid ? `&proyecto=${encodeURIComponent(pid)}` : ''}`),
    abrirCalendario: (eid, seccion = 'calendario') => navigate(`/calendario/${seccion}${eid ? `?evento=${encodeURIComponent(eid)}` : ''}`),
    abrirPuerto: (seccion = 'linea-tiempo', opId = null) => {
      const destino = seccion === 'alertas' || seccion === 'salud'
        ? 'estado-alertas'
        : seccion === 'comite' ? null : seccion;
      if (!destino) return navigate('/gestion-area/decisiones');
      return navigate(`/panorama/${destino}${opId ? `?oportunidad=${encodeURIComponent(opId)}` : ''}`);
    },
  }), [navigate]);
}

// Modos de vista y filtros viven en la URL (se comparten y sobreviven al
// recargar), pero siempre tienen un control visible en la barra.
function useParametroDeVista() {
  const [, setSp] = useSearchParams();
  return useCallback((clave, valor) => {
    setSp((actual) => {
      const siguiente = new URLSearchParams(actual);
      if (valor == null || valor === '') siguiente.delete(clave);
      else siguiente.set(clave, valor);
      return siguiente;
    }, { replace: true });
  }, [setSp]);
}

function PanoramaRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const A = useAbrir();
  const cambiarParametro = useParametroDeVista();
  return (
    <Puerto
      panoramaSeccion={seccion ?? 'linea-tiempo'}
      setPanoramaSeccion={(s) => A.abrirPuerto(s)}
      panoramaOportunidadId={sp.get('oportunidad')}
      panoramaModo={sp.get('modo')}
      panoramaEnfoque={sp.get('enfoque')}
      panoramaPanel={sp.get('panel')}
      panoramaProyecto={sp.get('proyecto') ?? 'todos'}
      cambiarParametro={cambiarParametro}
      abrirProyecto={A.abrirProyecto}
      abrirCalendario={A.abrirCalendario}
      abrirBitacora={A.abrirBitacora}
      navegar={A.navigate}
    />
  );
}

function ProyectosRoute() {
  const { proyectoId, seccion } = useParams();
  const [sp, setSp] = useSearchParams();
  const A = useAbrir();
  const sec = seccion ?? 'ficha';
  const atenderNuevo = useCallback(() => {
    setSp((actual) => {
      const siguiente = new URLSearchParams(actual);
      siguiente.delete('nuevo');
      return siguiente;
    }, { replace: true });
  }, [setSp]);
  return (
    <Proyectos
      proyectoId={proyectoId ?? null}
      entregableId={sp.get('entregable')}
      seccion={sec}
      setProyectoId={(id) => A.navigate(`/proyectos/${encodeURIComponent(id)}/${sec}`)}
      navegar={A.navigate}
      abrirBitacora={A.abrirBitacora}
      nuevoSolicitado={sp.get('nuevo') === '1'}
      onNuevoAtendido={atenderNuevo}
    />
  );
}

function CalendarioRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const A = useAbrir();
  return <Calendario calendarioSeccion={seccion ?? 'calendario'} calendarioEventoId={sp.get('evento')} abrirProyecto={A.abrirProyecto} abrirCronograma={A.abrirCronograma} abrirBitacora={A.abrirBitacora} abrirDecisiones={(eventoId) => A.navigate(`/gestion-area/decisiones${eventoId ? `?evento=${encodeURIComponent(eventoId)}` : ''}`)} />;
}
function EquipoRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const A = useAbrir();
  const cambiarParametro = useParametroDeVista();
  if ((seccion ?? 'integrantes') === 'proyeccion-carga') {
    return (
      <Carga
        modo={sp.get('modo') === 'aliviar' ? 'aliviar' : 'carga'}
        onCambiarModo={(modo) => cambiarParametro('modo', modo === 'aliviar' ? 'aliviar' : null)}
        abrirProyecto={A.abrirProyecto}
        abrirBitacora={A.abrirBitacora}
      />
    );
  }
  return (
    <Equipo
      equipoSeccion={seccion ?? 'integrantes'}
      setEquipoSeccion={(s) => A.navigate(`/equipo/${s}`)}
      abrirProyecto={A.abrirProyecto}
      abrirBitacora={A.abrirBitacora}
      abrirCalendario={A.abrirCalendario}
    />
  );
}
function GestionAreaRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const A = useAbrir();
  const cambiarParametro = useParametroDeVista();
  return <GestionArea
    cambiarParametro={cambiarParametro}
    seccion={seccion ?? 'bitacora'}
    modo={sp.get('modo')}
    proyectoId={sp.get('proyecto')}
    entradaId={sp.get('entrada')}
    abrirProyecto={A.abrirProyecto}
    abrirCalendario={A.abrirCalendario}
    navegar={A.navigate}
  />;
}

function RedirectConContexto({ to }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}${location.hash}`} replace state={location.state} />;
}

function RedirectLegacy() {
  const location = useLocation();
  const canonica = canonicalizeNavigationLocation(location);
  const cambio = canonica.pathname !== location.pathname;
  const destino = cambio
    ? `${canonica.pathname}${canonica.search ?? ''}${canonica.hash ?? ''}`
    : '/panorama/linea-tiempo';
  return <Navigate to={destino} replace state={location.state} />;
}

const NAVIGATION_CONTEXT_KEY = 'rumbo:navigation-context';
const PROYECTOS_RECIENTES_KEY = 'rumbo:proyectos-recientes';

function leerRecientes() {
  try {
    const value = JSON.parse(localStorage.getItem(PROYECTOS_RECIENTES_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function leerContextoNavegacion() {
  try {
    const value = JSON.parse(localStorage.getItem(NAVIGATION_CONTEXT_KEY) ?? '{}');
    return {
      proyectoId: typeof value.proyectoId === 'string' ? value.proyectoId : null,
      secciones: value.secciones && typeof value.secciones === 'object' ? value.secciones : {},
    };
  } catch {
    return { proyectoId: null, secciones: {} };
  }
}

function contextoDePathname(pathname) {
  const segmentos = pathname.split('/').filter(Boolean);
  const moduleId = segmentos[0];
  if (!findNavigationModule(moduleId)) return null;
  const projectId = moduleId === 'proyectos' && segmentos[1]
    ? decodeURIComponent(segmentos[1])
    : null;
  const sectionId = moduleId === 'proyectos' ? segmentos[2] : segmentos[1];
  return findNavigationSection(moduleId, sectionId)
    ? { moduleId, sectionId, projectId }
    : null;
}

function Shell({ tema, onCambiarTema }) {
  const { data, mutate, exportar, importar, error, setError } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [contextoNavegacion, setContextoNavegacion] = useState(leerContextoNavegacion);
  const [recientes, setRecientes] = useState(leerRecientes);
  const [catalogosAbierto, setCatalogosAbierto] = useState(false);
  const [respaldosAbierto, setRespaldosAbierto] = useState(false);
  const [paletaAbierta, setPaletaAbierta] = useState(false);
  const paletaReturnFocusRef = useRef(null);
  const [colapsado, setColapsado] = useState(() => {
    try { return localStorage.getItem('rumbo:sidebar-colapsado') === '1'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('rumbo:sidebar-colapsado', colapsado ? '1' : '0'); } catch { /* almacenamiento no disponible */ }
  }, [colapsado]);

  const traffic = window.rumbo?.platform === 'darwin';
  const locationCanonica = canonicalizeNavigationLocation(location);
  const pathnameCanonico = locationCanonica.pathname;
  const moduloActivo = MODULO_ORDEN.find((id) => pathnameCanonico.startsWith(`/${id}`))
    ?? (IS_DEVELOPMENT && pathnameCanonico.startsWith('/kit') ? 'kit' : 'panorama');
  // Proyecto activo (para construir los enlaces de sección anidados de Proyectos).
  const proyectoActivoIdCodificado = pathnameCanonico.match(/^\/proyectos\/([^/]+)/)?.[1] ?? null;
  const proyectoActivoId = proyectoActivoIdCodificado ? decodeURIComponent(proyectoActivoIdCodificado) : null;
  const proyectoContextoId = proyectoActivoId
    ?? (data?.proyectos.some((proyecto) => proyecto.id === contextoNavegacion.proyectoId)
      ? contextoNavegacion.proyectoId
      : null);

  useEffect(() => {
    if (pathnameCanonico === location.pathname) return;
    navigate({
      pathname: pathnameCanonico,
      search: locationCanonica.search ?? location.search,
      hash: locationCanonica.hash ?? location.hash,
    }, { replace: true, state: location.state });
  }, [location.hash, location.pathname, location.search, location.state, locationCanonica.hash, locationCanonica.search, navigate, pathnameCanonico]);

  useEffect(() => {
    const contextoRuta = contextoDePathname(pathnameCanonico);
    if (!contextoRuta) return;
    setContextoNavegacion((actual) => {
      const siguiente = {
        proyectoId: contextoRuta.projectId ?? actual.proyectoId,
        secciones: { ...actual.secciones, [contextoRuta.moduleId]: contextoRuta.sectionId },
      };
      try { localStorage.setItem(NAVIGATION_CONTEXT_KEY, JSON.stringify(siguiente)); } catch { /* almacenamiento no disponible */ }
      return siguiente;
    });
  }, [pathnameCanonico]);

  // Recientes del selector de proyecto: se registran al abrir un proyecto.
  useEffect(() => {
    if (!proyectoActivoId) return;
    setRecientes((actual) => {
      if (actual[0] === proyectoActivoId) return actual;
      const siguiente = registrarReciente(actual, proyectoActivoId);
      try { localStorage.setItem(PROYECTOS_RECIENTES_KEY, JSON.stringify(siguiente)); } catch { /* almacenamiento no disponible */ }
      return siguiente;
    });
  }, [proyectoActivoId]);

  const modulosContextuales = useMemo(() => MODULOS.map((modulo) => {
    const contrato = findNavigationModule(modulo.id);
    const recordada = contextoNavegacion.secciones[modulo.id];
    const sectionId = findNavigationSection(modulo.id, recordada)
      ? recordada
      : contrato.defaultSectionId;
    const path = modulo.id === 'proyectos'
      ? (proyectoContextoId
        ? navigationPath('proyectos', sectionId, { projectId: proyectoContextoId })
        : '/proyectos')
      : navigationPath(modulo.id, sectionId);
    return { ...modulo, path };
  }), [contextoNavegacion.secciones, proyectoContextoId]);

  const abrirPaleta = useCallback(() => {
    const activeElement = document.activeElement;
    paletaReturnFocusRef.current = activeElement instanceof HTMLElement && activeElement !== document.body
      ? activeElement
      : null;
    setPaletaAbierta(true);
  }, []);

  const cambiarPaleta = useCallback((open) => {
    if (open) {
      abrirPaleta();
      return;
    }

    const returnFocus = paletaReturnFocusRef.current;
    setPaletaAbierta(false);
    requestAnimationFrame(() => {
      if (!document.querySelector('dialog[open]') && returnFocus?.isConnected) returnFocus.focus();
      paletaReturnFocusRef.current = null;
    });
  }, [abrirPaleta]);

  // ⌘K / Ctrl+K abre la paleta de comandos.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (paletaAbierta) cambiarPaleta(false);
        else abrirPaleta();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [abrirPaleta, cambiarPaleta, paletaAbierta]);

  useEffect(() => window.rumbo?.onOpenCalendar?.(() => navigate('/calendario/calendario')), [navigate]);

  // Dirección de ruta para la firma de motion (forward x+12 · back x−12),
  // derivada del orden de módulos del sidebar.
  const [navDir, setNavDir] = useState(null);
  const prevIdx = useRef(MODULO_ORDEN.indexOf(moduloActivo));
  useEffect(() => {
    const idx = MODULO_ORDEN.indexOf(moduloActivo);
    if (idx !== prevIdx.current) {
      setNavDir(idx > prevIdx.current ? 'forward' : 'back');
      prevIdx.current = idx;
    }
  }, [moduloActivo]);

  // Nivel 2 del contrato: el objeto de Proyectos. Cambiar de proyecto conserva
  // la sección; «Nuevo proyecto» abre el diálogo del módulo con ?nuevo=1.
  const seccionProyectos = findNavigationSection('proyectos', contextoNavegacion.secciones.proyectos)
    ? contextoNavegacion.secciones.proyectos
    : 'ficha';
  const objetoProyectos = useMemo(() => ({
    proyecto: data?.proyectos.find((proyecto) => proyecto.id === proyectoContextoId) ?? null,
    proyectos: data?.proyectos ?? [],
    recientes,
    onSeleccionar: (id) => navigate(navigationPath('proyectos', seccionProyectos, { projectId: id })),
    onNuevo: () => navigate(`${proyectoContextoId
      ? navigationPath('proyectos', seccionProyectos, { projectId: proyectoContextoId })
      : '/proyectos'}?nuevo=1`),
  }), [data?.proyectos, navigate, proyectoContextoId, recientes, seccionProyectos]);

  const activos = useMemo(
    () => data?.proyectos.filter((p) => !['cerrado', 'finalizado'].includes(p.estado)).length ?? 0,
    [data]
  );

  const hacerExport = async () => {
    const ok = await exportar();
    if (ok) toast({ body: 'Datos exportados', uniqueID: 'export' });
  };
  const hacerImport = async () => {
    const ok = await importar();
    if (ok) toast({ body: 'Datos importados', uniqueID: 'import' });
  };
  const hacerCorteEjecutivo = async () => {
    try {
      const { generarCorteEjecutivo, nombreCorteEjecutivo } = await import('../lib/portfolio-report.js');
      const contenido = generarCorteEjecutivo(data);
      const nombre = nombreCorteEjecutivo();
      let ok;
      if (window.rumbo?.exportPortfolio) {
        ok = await window.rumbo.exportPortfolio(contenido, nombre);
      } else {
        const blob = new Blob([contenido], { type: 'text/html;charset=utf-8' });
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(blob);
        enlace.download = nombre.replace(/\.pdf$/i, '.html');
        enlace.click();
        setTimeout(() => URL.revokeObjectURL(enlace.href), 0);
        ok = true;
      }
      if (ok) toast({ body: 'Corte ejecutivo exportado', uniqueID: 'portfolio-report' });
    } catch (e) {
      setError(`No se pudo exportar el corte ejecutivo: ${e?.message ?? e}`);
    }
  };

  if (!data) return <Splash />;

  return (
    <div
      className={`app-shell scope-${moduloActivo} ${colapsado ? 'is-collapsed' : ''} ${traffic ? 'has-native-window-controls' : ''}`}
      data-nav-dir={navDir ?? undefined}
    >
      <AppSidebar
        modulos={modulosContextuales}
        moduloActivo={moduloActivo}
        proyectoActivoId={proyectoContextoId}
        objeto={objetoProyectos}
        activos={activos}
        colapsado={colapsado}
        onToggle={() => setColapsado((v) => !v)}
        traffic={traffic}
        onBuscar={abrirPaleta}
        onKit={IS_DEVELOPMENT ? () => navigate('/kit') : undefined}
        onCatalogos={() => setCatalogosAbierto(true)}
        onRespaldos={() => setRespaldosAbierto(true)}
        onCorte={hacerCorteEjecutivo}
        onImport={hacerImport}
        onExport={hacerExport}
        tema={tema}
        onCambiarTema={() => onCambiarTema?.(tema === 'dark' ? 'light' : 'dark')}
      />
      <main className="app-main">
        {traffic && <div className="app-main-drag" aria-hidden="true" />}
        {error && (
          <div className="app-error-banner" role="alert">
            <span>Algo falló al guardar o leer los datos. Revisa el archivo e intenta de nuevo. <code>{error}</code></span>
            <IconButton className="btn-ghost" label="Cerrar aviso" Icon={IconCerrar} onClick={() => setError(null)} />
          </div>
        )}
        <Suspense fallback={<ModuleFallback titulo={IS_DEVELOPMENT && moduloActivo === 'kit' ? 'Kit visual' : MODULOS.find((m) => m.id === moduloActivo)?.titulo} />}>
          <Routes>
            <Route path="/" element={<Navigate to="/panorama/linea-tiempo" replace />} />
            <Route path="/panorama" element={<RedirectConContexto to="/panorama/linea-tiempo" />} />
            <Route path="/panorama/:seccion" element={<PanoramaRoute />} />
            <Route path="/proyectos/:proyectoId?/:seccion?" element={<ProyectosRoute />} />
            <Route path="/equipo" element={<RedirectConContexto to="/equipo/integrantes" />} />
            <Route path="/equipo/:seccion" element={<EquipoRoute />} />
            <Route path="/calendario" element={<RedirectConContexto to="/calendario/calendario" />} />
            <Route path="/calendario/:seccion" element={<CalendarioRoute />} />
            <Route path="/gestion-area" element={<RedirectConContexto to="/gestion-area/bitacora" />} />
            <Route path="/gestion-area/:seccion" element={<GestionAreaRoute />} />
            {IS_DEVELOPMENT && KitVisual && <Route path="/kit" element={<KitVisual />} />}
            {IS_DEVELOPMENT && PrototipoBloques && <Route path="/prototipo-bloques" element={<PrototipoBloques />} />}
            <Route path="*" element={<RedirectLegacy />} />
          </Routes>
        </Suspense>
      </main>

      {catalogosAbierto && (
        <Suspense fallback={null}><Catalogos data={data} mutate={mutate} onCerrar={() => setCatalogosAbierto(false)} /></Suspense>
      )}
      {respaldosAbierto && (
        <Suspense fallback={null}>
          <Respaldos
            onCerrar={() => setRespaldosAbierto(false)}
            onRestaurado={() => {
              setRespaldosAbierto(false);
              toast({ body: 'Corte restaurado; el estado anterior quedó protegido', uniqueID: 'restore-backup' });
            }}
          />
        </Suspense>
      )}
      {paletaAbierta && (
        <Suspense fallback={null}>
          <Paleta
            abierta
            onOpenChange={cambiarPaleta}
            data={data}
            acciones={{
              irAModulo: (id) => navigate(modulosContextuales.find((modulo) => modulo.id === id)?.path ?? '/panorama/linea-tiempo'),
              abrirSeccion: (moduleId, sectionId) => {
                if (moduleId === 'proyectos') {
                  navigate(proyectoContextoId
                    ? navigationPath('proyectos', sectionId, { projectId: proyectoContextoId })
                    : '/proyectos');
                  return;
                }
                navigate(navigationPath(moduleId, sectionId) ?? '/panorama/linea-tiempo');
              },
              abrirPuerto: (seccion = 'resumen', opId = null) => navigate(`/panorama/${seccion === 'alertas' ? 'estado-alertas' : seccion}${opId ? `?oportunidad=${encodeURIComponent(opId)}` : ''}`),
              abrirProyecto: (id, seccion = 'ficha') => navigate(`/proyectos/${encodeURIComponent(id)}/${seccion}`),
              abrirBitacora: (pid) => navigate(`/gestion-area/bitacora?modo=diario${pid ? `&proyecto=${encodeURIComponent(pid)}` : ''}`),
              abrirCatalogos: () => setCatalogosAbierto(true),
              abrirRespaldos: () => setRespaldosAbierto(true),
              exportar: hacerExport,
              importar: hacerImport,
              corteEjecutivo: hacerCorteEjecutivo,
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App({ tema = 'light', onCambiarTema }) {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>
        <Shell tema={tema} onCambiarTema={onCambiarTema} />
      </StoreProvider>
    </HashRouter>
  );
}
