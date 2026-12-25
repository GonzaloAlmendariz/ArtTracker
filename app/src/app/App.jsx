import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  HashRouter, Routes, Route, Navigate,
  useNavigate, useNavigationType, useParams, useSearchParams, useLocation,
} from 'react-router-dom';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { StoreProvider, useStore } from '../lib/store.jsx';
import { esVentanaCronograma } from '../lib/entre-ventanas.js';
import { AnotadorFlotanteProvider, PanelFlotante, VentanaAnotador } from '../components/AnotadorFlotante.jsx';
import { useSincronizarReporte } from '../lib/reporte-equipo-sync.js';
import { AppSidebar, tieneC } from '../components/AppSidebar.jsx';
import BarraInferior from '../components/BarraInferior.jsx';
import RecordatorioReporte from '../components/RecordatorioReporte.jsx';
import BarraSuperior from '../components/BarraSuperior.jsx';
import { ProyectosContext } from '../components/CambiarProyecto.jsx';
import PestanasDestino, { ModosContext, PestanasContext } from '../components/PestanasDestino.jsx';
import { destinoDeSeccion, grupoDeDestino, gruposVisibles, pestanasDeDestino, seccionesDeGrupo } from './destinos.js';
import { esPublicoEquipo, SECCIONES_DEL_EQUIPO } from './destinos.js';
import { usePersonaDelEquipo } from '../lib/use-persona-sesion.js';
import { participaEn } from '../lib/operaciones/equipo.js';
import { esVistaDelEquipo } from '../lib/como-equipo.js';
import { rutaPersona, tareaDelEquipo } from '../lib/que-te-toca.js';
import { moduloDeSeccion, moduloOpcional, seccionDisponible, seccionEnMenu, cambiarModulo, moduloActivo as moduloActivoAjuste } from '../lib/modulos.js';
import MenuDeSeleccion from '../components/MenuDeSeleccion.jsx';
import VolverA, { useIrA, useRetornoEnShell, useSeccionArriba } from './ir-a.jsx';
import { useLlegada } from './llegada.js';
import BrandBootMark from '../components/BrandBootMark.jsx';
import { ChatProvider, useChat } from '../modules/chat/chat-contexto.jsx';
import Bienvenida from '../components/Bienvenida.jsx';
import AvisoVersionNueva from '../components/AvisoVersionNueva.jsx';
import { avisarConDeshacer, useDeshacerConTeclado } from '../components/avisoDeshacer.jsx';
import ConfirmarImportacion from '../components/ConfirmarImportacion.jsx';
import { IconButton, useAccionEnCurso } from '../components/ui.jsx';
import {
  IconPuerto, IconProyectos, IconEquipo, IconBitacora, IconCalendario, IconCerrar,
  IconSecVistaGeneral, IconSecLineaTiempo, IconSecCoordinacion, IconSecRevisiones, IconSecEsperas, IconSecAlertas, IconSecIndicadores,
  IconSecFicha, IconSecEtapa, IconSecFunciones, IconSecPlan, IconSecCronograma, IconSecEntregables,
  IconSecPresupuesto, IconSecRiesgos, IconSecCierre, IconSecIntegrantes, IconSecCarga, IconSecCobertura,
  IconSecDisponibilidad, IconSecProyeccion, IconSecCalendario, IconSecCruces, IconSecRamas, IconSecBitacora, IconSecReporte,
  IconSecReuniones, IconSecDecisiones, IconSecActas, IconSecDatos, IconDestinoHoy,
  IconSecTuEspacio, IconSecTrabajoEquipo, IconSecPruebaEquipo, IconChat, IconNovedades,
} from '../lib/icons.js';
import { useAvisoDeEntregas } from '../components/useAvisoDeEntregas.jsx';
import { useNovedadesPorAtender } from '../lib/novedades-sin-leer.js';
import {
  NAVIGATION_MODULES,
  canonicalizeNavigationLocation,
  findNavigationModule,
  findNavigationSection,
  navigationPath,
} from './navigation.js';
import { registrarReciente } from '../lib/selector-objeto.js';
import { NATURALEZA_FRENTE, seccionAplica } from '../lib/frentes.js';
import { DURACION_AVISO } from '../lib/avisos.js';
import { addProyecto } from '../lib/mutators.js';
import { entregableVencido } from '../lib/revision.js';
import './loading.css';
import { urgentesDeMiEquipo } from '../lib/bandeja.js';
import { esperaActiva, loQueEsperoDeOtros } from '../lib/esperas.js';
import { proyectoEnPausa } from '../lib/project-lifecycle.js';
import { entregableNoAplica, hoyISO, rangoMicro } from '../lib/domain.js';
import { pideAyudaDeAtajos } from '../lib/atajos.js';
import { instalarTituloDeCortados } from '../lib/texto-cortado.js';
import { busquedaConVistaRecordada, claveDeVista, parametrosDeVista } from '../lib/vistas-recordadas.js';
import { avisoDeError, errorConPaso } from '../lib/mensaje-error.js';
import { textoDeChoques } from '../lib/choques.js';
import { AvisoPorEnviar } from '../components/PorEnviar.jsx';
import AvisoSinGuardar from '../components/SinGuardar.jsx';
import { alCambiarVersionVieja, versionViejaMarcada } from '../lib/version-app.js';
import LimiteDeSeccion from '../components/LimiteDeSeccion.jsx';
import TituloDeRuta from '../components/TituloDeRuta.jsx';
import RescateDeFoco from '../components/RescateDeFoco.jsx';
import AvisoReunion from '../components/AvisoReunion.jsx';
import AvisosEnEspanol from '../components/AvisosEnEspanol.jsx';
import { IconSecEstadoSemanal } from '../lib/icons.js';

const Puerto = lazy(() => import('../modules/puerto/Puerto.jsx'));
const Proyectos = lazy(() => import('../modules/proyectos/Proyectos.jsx'));
const Calendario = lazy(() => import('../modules/calendario/Calendario.jsx'));
const Ramas = lazy(() => import('../modules/calendario/Ramas.jsx'));
const Equipo = lazy(() => import('../modules/equipo/Equipo.jsx'));
const TarjetaPersona = lazy(() => import('../modules/equipo/TarjetaPersona.jsx'));
const TuEspacio = lazy(() => import('../modules/equipo/TuEspacio.jsx'));
const MisProyectos = lazy(() => import('../modules/equipo/MisProyectos.jsx'));
const Chat = lazy(() => import('../modules/chat/Chat.jsx'));
const Novedades = lazy(() => import('../modules/novedades/Novedades.jsx'));
const TrabajoEquipo = lazy(() => import('../modules/equipo/TrabajoEquipo.jsx'));
const PruebaEquipo = lazy(() => import('../modules/equipo/PruebaEquipo.jsx'));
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
const NuevoProyecto = lazy(() => import('../modules/proyectos/NuevoProyecto.jsx'));
const AtajosTeclado = lazy(() => import('../components/AtajosTeclado.jsx'));
const Paleta = lazy(cargarPaleta);
const Respaldos = lazy(cargarRespaldos);
const AjustesModulos = lazy(() => import('../components/AjustesModulos.jsx'));
const AjustesEspacio = lazy(() => import('../components/AjustesEspacio.jsx'));

const ICONO_MODULO = {
  panorama: IconPuerto,
  proyectos: IconProyectos,
  equipo: IconEquipo,
  calendario: IconCalendario,
  'gestion-area': IconBitacora,
};

// Un icono por sección para el riel en C (D23), por «módulo:sección».
const ICONO_SECCION = {
  'panorama:hoy': IconDestinoHoy,
  'panorama:vista-general': IconSecVistaGeneral,
  'panorama:linea-tiempo': IconSecLineaTiempo,
  'panorama:estado-semanal': IconSecEstadoSemanal,
  'panorama:coordinacion': IconSecCoordinacion,
  'panorama:revisiones': IconSecRevisiones,
  'panorama:esperas': IconSecEsperas,
  'panorama:estado-alertas': IconSecAlertas,
  'panorama:indicadores': IconSecIndicadores,
  'proyectos:ficha': IconSecFicha,
  'proyectos:fase-estudio': IconSecEtapa,
  'proyectos:roles': IconSecFunciones,
  'proyectos:plan-trabajo': IconSecPlan,
  'proyectos:cronograma': IconSecCronograma,
  'proyectos:insumos-entregables': IconSecEntregables,
  'proyectos:presupuesto': IconSecPresupuesto,
  'proyectos:control-riesgos': IconSecRiesgos,
  'proyectos:cierre': IconSecCierre,
  'equipo:integrantes': IconSecIntegrantes,
  'equipo:carga-actual': IconSecCarga,
  'equipo:cobertura': IconSecCobertura,
  'equipo:disponibilidad': IconSecDisponibilidad,
  'equipo:proyeccion-carga': IconSecProyeccion,
  'equipo:tu-espacio': IconSecTuEspacio,
  'equipo:trabajo': IconSecTrabajoEquipo,
  'equipo:prueba': IconSecPruebaEquipo,
  'equipo:chat': IconChat,
  'equipo:novedades': IconNovedades,
  'calendario:calendario': IconSecCalendario,
  'calendario:cruces-agenda': IconSecCruces,
  'calendario:ramas': IconSecRamas,
  'gestion-area:bitacora': IconSecBitacora,
  'gestion-area:reporte': IconSecReporte,
  'gestion-area:reuniones': IconSecReuniones,
  'gestion-area:decisiones': IconSecDecisiones,
  'gestion-area:cierres-anio': IconSecActas,
  'gestion-area:cobertura-datos': IconSecDatos,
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
      Icon: ICONO_SECCION[`${modulo.id}:${seccion.id}`] ?? null,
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
        <div className="module-loading-line is-title" aria-hidden="true" />
        <ul className="module-loading-filas" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => <li key={i}><i /><span><b /><b /></span></li>)}
        </ul>
      </div>
    </div>
  );
}

// Sección de un módulo opcional apagado: se dice qué es y se puede encender
// desde aquí mismo, sin buscar Ajustes.
function ModuloApagado({ modulo, onEncender }) {
  return (
    <div className="page-frame">
      <div className="panel modulo-apagado" role="status">
        <span className="micro-label">Módulo apagado</span>
        <h1 className="modulo-apagado-titulo">{modulo.titulo}</h1>
        <p className="modulo-apagado-texto">{modulo.descripcion} Está apagado en Ajustes. Los datos se conservan.</p>
        <button type="button" className="btn-cta" aria-label={`Encender ${modulo.titulo.toLowerCase()}`} onClick={onEncender}>Encender</button>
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
    irAModulo: (id) => navigate(MODULOS.find((modulo) => modulo.id === id)?.path ?? '/panorama/hoy'),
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

// Los mismos helpers para enlaces contextuales (llevan a un lugar concreto de
// otra sección): guardan el retorno y señalan el elemento al llegar. La
// navegación primaria (riel, menú, pestañas, selector) sigue con useAbrir.
function useAbrirContextual() {
  const irA = useIrA();
  return useMemo(() => ({
    navegar: (ruta) => irA(ruta),
    abrirProyecto: (id, seccion = 'ficha') => irA(`/proyectos/${encodeURIComponent(id)}/${seccion}`),
    abrirCronograma: (id, actividad = null) => irA(`/proyectos/${encodeURIComponent(id)}/cronograma${actividad ? `?actividad=${encodeURIComponent(actividad)}` : ''}`),
    abrirBitacora: (pid, modo = 'diario') => irA(`/gestion-area/bitacora?modo=${modo}${pid ? `&proyecto=${encodeURIComponent(pid)}` : ''}`),
    abrirCalendario: (eid, seccion = 'calendario') => irA(`/calendario/${seccion}${eid ? `?evento=${encodeURIComponent(eid)}` : ''}`),
    abrirDecisiones: (eventoId) => irA(`/gestion-area/decisiones${eventoId ? `?evento=${encodeURIComponent(eventoId)}` : ''}`),
  }), [irA]);
}

// Modos de vista y filtros viven en la URL (se comparten y sobreviven al
// recargar), pero siempre tienen un control visible en la barra.
function useParametroDeVista() {
  const [, setSp] = useSearchParams();
  // Una clave y su valor, o varias juntas: { persona, semana }.
  return useCallback((clave, valor) => {
    setSp((actual) => {
      const siguiente = new URLSearchParams(actual);
      for (const [k, v] of Object.entries(typeof clave === 'string' ? { [clave]: valor } : clave)) {
        if (v == null || v === '') siguiente.delete(k);
        else siguiente.set(k, v);
      }
      return siguiente;
    }, { replace: true });
  }, [setSp]);
}

function PanoramaRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const A = useAbrir();
  const C = useAbrirContextual();
  const cambiarParametro = useParametroDeVista();
  // El equipo (tanda 6) empieza en su espacio: Prioridades es de coordinación.
  const { data: datosPanorama } = useStore();
  if (esPublicoEquipo(datosPanorama?.ajustes) && !SECCIONES_DEL_EQUIPO.has(`panorama:${seccion ?? 'hoy'}`)) return <Navigate to="/equipo/tu-espacio" replace />;
  // Vistas por rol (16 dic, E2): el equipo lee sus proyectos, no la cartera.
  if (esPublicoEquipo(datosPanorama?.ajustes) && seccion === 'vista-general') return <MisProyectos navegar={C.navegar} />;
  return (
    <Puerto
      panoramaSeccion={seccion ?? 'hoy'}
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
  const C = useAbrirContextual();
  const location = useLocation();
  const { data } = useStore();
  const personaId = usePersonaDelEquipo(data);
  const sec = seccion ?? 'ficha';
  // Consumir un parámetro de un solo uso no debe perder el estado de la
  // navegación (de dónde se vino y qué señalar al llegar).
  const estadoRef = useRef(location.state);
  estadoRef.current = location.state;
  // Hacia el equipo, un enlace a una actividad propia (Novedades) abre la tarea
  // en Mi día, no el cronograma. Conserva de dónde se vino.
  const actividadPedida = esPublicoEquipo(data?.ajustes) && sec === 'plan-trabajo' ? sp.get('actividad') : null;
  if (actividadPedida && tareaDelEquipo(data, personaId, actividadPedida)) {
    return <Navigate to={`/equipo/tu-espacio?tarea=${encodeURIComponent(actividadPedida)}`} replace state={location.state} />;
  }
  return (
    <Proyectos
      proyectoId={proyectoId ?? null}
      entregableId={sp.get('entregable')}
      editarEntregable={sp.get('editar') === '1'}
      seccion={sec}
      setProyectoId={(id) => A.navigate(`/proyectos/${encodeURIComponent(id)}/${sec}`)}
      navegar={A.navigate}
      abrirBitacora={C.abrirBitacora}
      actividadSolicitada={sp.get('actividad')}
      onActividadAtendida={() => setSp((actual) => {
        const siguiente = new URLSearchParams(actual);
        siguiente.delete('actividad');
        return siguiente;
      }, { replace: true, state: estadoRef.current })}
    />
  );
}

function CalendarioRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const C = useAbrirContextual();
  if (seccion === 'ramas') return <Ramas />;
  return <Calendario calendarioSeccion={seccion ?? 'calendario'} calendarioEventoId={sp.get('evento')} abrirProyecto={C.abrirProyecto} abrirCronograma={C.abrirCronograma} abrirBitacora={C.abrirBitacora} abrirDecisiones={C.abrirDecisiones} />;
}
function PersonaParaElEquipo({ data, personaId }) {
  const yoId = usePersonaDelEquipo(data);
  const chat = useChat();
  const persona = personaId && personaId !== yoId ? data.responsables.find((r) => r.id === personaId && r.estado !== 'retirado') : null;
  if (!persona) return <Navigate to="/equipo/tu-espacio" replace />;
  return <TarjetaPersona data={data} persona={persona} yoId={yoId} conChat={Boolean(chat)} />;
}
function EquipoRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const A = useAbrir();
  const C = useAbrirContextual();
  const { data } = useStore();
  const cambiarParametro = useParametroDeVista();
  // Tanda 6: el espacio de cada persona y el trabajo de todos.
  // Para coordinación, el espacio de alguien es su ficha en Personas.
  if (seccion === 'tu-espacio' && data && !esVistaDelEquipo(data)) {
    const persona = sp.get('persona') ?? data.ajustes?.miResponsableId;
    return <Navigate to={persona ? rutaPersona(persona) : '/equipo/integrantes'} replace />;
  }
  if (seccion === 'tu-espacio') return <TuEspacio navegar={C.navegar} persona={sp.get('persona')} onPersona={(id) => cambiarParametro('persona', id)}
    tarea={sp.get('tarea')} onTarea={(clave) => cambiarParametro('tarea', clave)} />;
  // El equipo no tiene Personas ni Horarios: su nombre lleva a Mi día y el de
  // otra persona abre una tarjeta corta.
  if (data && esVistaDelEquipo(data) && !['trabajo', 'chat', 'novedades', 'prueba'].includes(seccion)) {
    return <PersonaParaElEquipo data={data} personaId={sp.get('persona')} />;
  }
  // Tanda 7: las medidas de la prueba con el equipo.
  if (seccion === 'prueba') return <PruebaEquipo />;
  if (seccion === 'trabajo') return <TrabajoEquipo navegar={C.navegar} persona={sp.get('persona')} onPersona={(id) => cambiarParametro('persona', id)} />;
  // Versión 2: el chat del equipo; ?canal= dice qué conversación está abierta.
  if (seccion === 'chat') return <Chat canal={sp.get('canal')} mensaje={sp.get('mensaje')} onCanal={(id) => cambiarParametro({ canal: id, mensaje: null })} />;
  // Versión 2, tanda 10: la bandeja de novedades.
  if (seccion === 'novedades') return <Novedades navegar={C.navegar} />;
  if ((seccion ?? 'integrantes') === 'proyeccion-carga') {
    return (
      <Carga
        modo={sp.get('modo') === 'aliviar' ? 'aliviar' : 'carga'}
        onCambiarModo={(modo) => cambiarParametro('modo', modo === 'aliviar' ? 'aliviar' : null)}
        parametros={{ persona: sp.get('persona'), semana: sp.get('semana'), semanas: sp.get('semanas') }}
        onParametros={cambiarParametro}
      />
    );
  }
  return (
    <Equipo
      equipoSeccion={seccion ?? 'integrantes'}
      personaId={sp.get('persona')}
      setEquipoSeccion={(s) => A.navigate(`/equipo/${s}`)}
      abrirProyecto={C.abrirProyecto}
      abrirBitacora={C.abrirBitacora}
      abrirCalendario={C.abrirCalendario}
    />
  );
}
function GestionAreaRoute() {
  const { seccion } = useParams();
  const [sp] = useSearchParams();
  const C = useAbrirContextual();
  const cambiarParametro = useParametroDeVista();
  return <GestionArea
    cambiarParametro={cambiarParametro}
    seccion={seccion ?? 'bitacora'}
    modo={sp.get('modo')}
    proyectoId={sp.get('proyecto')}
    entradaId={sp.get('entrada')}
    eventoId={sp.get('evento')}
    reunion={sp.get('reunion')}
    fecha={sp.get('fecha')}
    titulo={sp.get('titulo')}
    agendar={sp.get('agendar')}
    proyectos={sp.get('proyectos')}
    abrirProyecto={C.abrirProyecto}
    navegar={C.navegar}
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
    : '/panorama/hoy';
  return <Navigate to={destino} replace state={location.state} />;
}

const NAVIGATION_CONTEXT_KEY = 'arttracker:navigation-context';
const PROYECTOS_RECIENTES_KEY = 'arttracker:proyectos-recientes';
const VISTAS_KEY = 'arttracker:vistas-recordadas';
const RIEL_SECCIONES_KEY = 'arttracker:riel-secciones';

// El riel en C (D23) queda visible salvo que la persona lo haya ocultado.
function leerRielVisible() {
  try {
    return localStorage.getItem(RIEL_SECCIONES_KEY) !== 'oculto';
  } catch {
    return true;
  }
}

// Icono de cada grupo del riel: los de siempre (el ancla de Panorama para la
// cartera, la carpeta para el proyecto) más el sol de Hoy.
const ICONO_GRUPO = {
  hoy: IconDestinoHoy,
  proyectos: IconProyectos,
  notas: IconBitacora,
  chat: IconChat,
  calendario: IconCalendario,
  equipo: IconEquipo,
};

// Los mismos iconos del menú, en el buscador.
const ICONOS_PALETA = { seccion: ICONO_SECCION, modulo: { ...ICONO_MODULO, panorama: ICONO_GRUPO.hoy } };

// La C queda fija y con nombres desde 1280 px; en pantallas táctiles (iPad
// horizontal) desde 1000 px, porque ahí no hay «pasar el puntero» para leer
// los nombres de una C angosta.
const CONSULTA_ANGOSTA = '(max-width: 999px), (max-width: 1279px) and (pointer: fine)';
function useVentanaAngosta() {
  const [angosta, setAngosta] = useState(() => window.matchMedia?.(CONSULTA_ANGOSTA).matches ?? false);
  useEffect(() => {
    const consulta = window.matchMedia?.(CONSULTA_ANGOSTA);
    if (!consulta) return undefined;
    const alCambiar = () => setAngosta(consulta.matches);
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, []);
  return angosta;
}

function leerVistas() {
  try {
    const value = JSON.parse(localStorage.getItem(VISTAS_KEY) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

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
  const { data, mutate, exportar, elegirImportacion, importar, chat, error, setError, soloLectura = false, novedades, vistaDelEquipo = false, alChocar } = useStore();
  // Lo que hay por atender: el número junto a «Novedades» en la C del riel.
  const novedadesPorAtender = useNovedadesPorAtender(novedades, data, useAvisoDeEntregas({ data, navegar: useIrA() }));
  useSincronizarReporte(data, mutate);
  // El servidor ya no acepta guardados de esta copia de la app (426): un solo
  // aviso fijo que pide recargar, en lugar del de «no se pudo guardar».
  const versionVieja = useSyncExternalStore(alCambiarVersionVieja, versionViejaMarcada);
  const aviso = versionVieja ? null : avisoDeError(error);
  // En la web con acceso abierto (temporal), Ajustes lo recuerda.
  const [accesoAbierto, setAccesoAbierto] = useState(false);
  useEffect(() => {
    if (import.meta.env.VITE_BACKEND !== 'nube') return;
    fetch('/api/yo', { credentials: 'same-origin', redirect: 'manual' })
      .then((r) => (r.ok ? r.json() : null))
      .then((yo) => setAccesoAbierto(Boolean(yo?.abierto)))
      .catch(() => {});
  }, []);
  const navigate = useNavigate();
  const irA = useIrA();
  const location = useLocation();
  const toast = useToast();
  // Otra persona guardó antes lo mismo: se dice qué quedó.
  useEffect(() => alChocar?.((choques) => {
    const texto = textoDeChoques(data, choques);
    if (texto) toast({ body: texto, uniqueID: 'choque', autoHideDuration: 10000 });
  }), [alChocar, data, toast]);
  useLlegada({ avisar: (texto) => toast({ body: texto, uniqueID: 'llegada' }) });
  useRetornoEnShell();
  useSeccionArriba();
  useDeshacerConTeclado(toast);
  // El cronograma en su propia ventana, junto a la reunión: sin menús.
  const soloCronograma = esVentanaCronograma();
  const [contextoNavegacion, setContextoNavegacion] = useState(leerContextoNavegacion);
  const [recientes, setRecientes] = useState(leerRecientes);
  const [catalogosAbierto, setCatalogosAbierto] = useState(false);
  const [espacioAbierto, setEspacioAbierto] = useState(false);
  const [atajosAbierto, setAtajosAbierto] = useState(false);
  const [respaldosAbierto, setRespaldosAbierto] = useState(false);
  const [paletaAbierta, setPaletaAbierta] = useState(false);
  const [ajustesAbierto, setAjustesAbierto] = useState(false);
  // Al volver atrás cambia la pantalla: el buscador y Ajustes no quedan encima
  // de otra. Los formularios sí, para no perder lo escrito.
  const llegada = useNavigationType();
  useEffect(() => {
    if (llegada !== 'POP') return;
    setPaletaAbierta(false);
    setAjustesAbierto(false);
    setAtajosAbierto(false);
  }, [location.pathname, llegada]);
  const [rielVisible, setRielVisible] = useState(leerRielVisible);
  const ventanaAngosta = useVentanaAngosta();
  // En ventanas anchas la C deja sus nombres a la vista; en angostas queda en
  // iconos y se ensancha al pasar el puntero, como siempre.
  // Recogida (Gonzalo, 17 dic): al elegir una sección la C no desaparece,
  // queda en sus iconos como en una ventana angosta; al pasar el puntero se
  // ven los nombres y un clic en el grupo la vuelve a dejar abierta.
  const [cRecogida, setCRecogida] = useState(false);
  const cFija = rielVisible && !ventanaAngosta && !cRecogida;
  const paletaReturnFocusRef = useRef(null);
  const cambiarRielVisible = useCallback((visible) => {
    setRielVisible(visible);
    try { localStorage.setItem(RIEL_SECCIONES_KEY, visible ? 'visible' : 'oculto'); } catch { /* almacenamiento no disponible */ }
  }, []);

  const traffic = window.arttracker?.platform === 'darwin';
  const urgentes = useMemo(() => (data ? urgentesDeMiEquipo(data) : null), [data]);
  // Esperas abiertas: la segunda cifra de la cabeza del panel del teléfono.
  // Se cuentan igual que en Hoy y en Esperas: actividades, insumos y
  // compromisos pendientes de proyectos que no han terminado.
  const esperasAbiertas = useMemo(() => (data ? loQueEsperoDeOtros(data, hoyISO()).length : 0), [data]);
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
  // Un frente interno no tiene etapa del estudio, presupuesto ni cierre.
  const proyectoContexto = data?.proyectos.find((proyecto) => proyecto.id === proyectoContextoId) ?? null;
  const aplicaAlContexto = (s) => !s.deProyecto || seccionAplica(proyectoContexto, s.sectionId);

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
    if (!contextoRuta || soloCronograma) return;
    setContextoNavegacion((actual) => {
      const siguiente = {
        proyectoId: contextoRuta.projectId ?? actual.proyectoId,
        secciones: { ...actual.secciones, [contextoRuta.moduleId]: contextoRuta.sectionId },
      };
      try { localStorage.setItem(NAVIGATION_CONTEXT_KEY, JSON.stringify(siguiente)); } catch { /* almacenamiento no disponible */ }
      return siguiente;
    });
  }, [pathnameCanonico]);

  // Vistas recordadas (U7): al entrar a una sección se repone su modo y sus
  // filtros; cada cambio posterior se guarda. Solo se repone al cambiar de
  // sección, para que elegir «Todo» no vuelva a aplicar el filtro anterior.
  const vistasRef = useRef(null);
  const seccionPreviaRef = useRef(null);
  useEffect(() => {
    const clave = claveDeVista(pathnameCanonico);
    if (!clave) return;
    if (!vistasRef.current) vistasRef.current = leerVistas();
    const llegando = seccionPreviaRef.current !== clave;
    seccionPreviaRef.current = clave;
    if (llegando) {
      const repuesta = busquedaConVistaRecordada(location.search, vistasRef.current[clave]);
      if (repuesta) {
        navigate({ pathname: pathnameCanonico, search: repuesta, hash: location.hash }, { replace: true, state: location.state });
        return;
      }
    }
    const vista = parametrosDeVista(location.search);
    if (vistasRef.current[clave] === vista) return;
    vistasRef.current = { ...vistasRef.current, [clave]: vista };
    try { localStorage.setItem(VISTAS_KEY, JSON.stringify(vistasRef.current)); } catch { /* almacenamiento no disponible */ }
  }, [pathnameCanonico, location.search]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Las secciones de los módulos opcionales apagados no entran al menú.
  const ajustes = data?.ajustes;
  const modulosContextuales = useMemo(() => MODULOS.map((modulo) => ({
    ...modulo,
    secciones: modulo.secciones.filter((seccion) => seccionEnMenu(ajustes, modulo.id, seccion.id)),
  })).filter((modulo) => modulo.secciones.length > 0).map((modulo) => {
    const contrato = findNavigationModule(modulo.id);
    const recordada = contextoNavegacion.secciones[modulo.id];
    const disponible = (id) => modulo.secciones.some((seccion) => seccion.id === id);
    const sectionId = disponible(recordada)
      ? recordada
      : disponible(contrato.defaultSectionId) ? contrato.defaultSectionId : modulo.secciones[0].id;
    const path = modulo.id === 'proyectos'
      ? (proyectoContextoId
        ? navigationPath('proyectos', sectionId, { projectId: proyectoContextoId })
        : '/proyectos')
      : navigationPath(modulo.id, sectionId);
    return { ...modulo, path };
  }), [ajustes, contextoNavegacion.secciones, proyectoContextoId, novedadesPorAtender]);

  // Destinos del menú: cada uno abre su última pestaña visitada (o la
  // primera). Los del proyecto necesitan un proyecto elegido.
  const contextoActualRuta = contextoDePathname(pathnameCanonico);
  const destinoActual = contextoActualRuta ? destinoDeSeccion(contextoActualRuta.moduleId, contextoActualRuta.sectionId) : null;
  const grupoActual = destinoActual ? grupoDeDestino(destinoActual.id) : null;
  // Pestañas sobre el título: las secciones del grupo, como en la C. En
  // escritorio e iPad las muestra la C (el CSS las oculta); en el celular,
  // donde no hay C, son la forma de pasar de Resumen a Plan o Entregables.
  const pestanasActuales = useMemo(() => (grupoActual
    ? seccionesDeGrupo(grupoActual, ajustes)
      .filter((s) => !s.soloPestana && Boolean(s.deProyecto) === Boolean(destinoActual?.deProyecto) && aplicaAlContexto(s))
      // En Plan › Gantt la pestaña que manda sigue siendo «Plan».
      .map((s) => ({ ...s, etiqueta: s.titulo, activa: destinoDeSeccion(s.moduleId, s.sectionId)?.id === destinoActual?.id && destinoActual?.id === 'plan' }))
    : pestanasDeDestino(destinoActual, ajustes)), [grupoActual, destinoActual, ajustes, proyectoContexto]); // eslint-disable-line react-hooks/exhaustive-deps
  // Modos junto al título: Plan › Lista | Gantt.
  const modosElemento = useMemo(() => (destinoActual?.id === 'plan'
    ? <PestanasDestino destino={destinoActual} pestanas={pestanasDeDestino(destinoActual, ajustes)} proyectoId={proyectoActivoId} comoModo />
    : null), [destinoActual, ajustes, proyectoActivoId]);
  const pestanasElemento = useMemo(() => (pestanasActuales.length > 1
    ? <PestanasDestino destino={grupoActual ?? destinoActual} pestanas={pestanasActuales} proyectoId={proyectoActivoId} />
    : null), [grupoActual, destinoActual, pestanasActuales, proyectoActivoId]);
  // Grupos del riel en C: cada uno abre su última sección visitada (o la
  // primera); los del proyecto necesitan un proyecto elegido.
  const gruposRiel = useMemo(() => gruposVisibles(ajustes).map((g) => {
    const secciones = seccionesDeGrupo(g, ajustes).filter(aplicaAlContexto).map((s) => ({
      id: s.clave,
      titulo: s.titulo,
      Icon: ICONO_SECCION[s.clave],
      conAviso: s.clave === 'panorama:estado-alertas',
      ...(s.clave === 'equipo:novedades' && novedadesPorAtender > 0
        ? { conteo: { total: novedadesPorAtender, tono: 'revision', texto: `${novedadesPorAtender} por atender` } } : {}),
      to: s.deProyecto
        ? (proyectoContextoId ? navigationPath(s.moduleId, s.sectionId, { projectId: proyectoContextoId }) : null)
        : navigationPath(s.moduleId, s.sectionId),
      moduleId: s.moduleId,
      sectionId: s.sectionId,
      deProyecto: Boolean(s.deProyecto),
      soloPestana: Boolean(s.soloPestana),
    }));
    // El grupo abre su última sección visitada; en Proyectos, la del proyecto
    // abierto (o «Todos los proyectos» si no hay uno).
    const recordada = secciones.find((s) => s.to && !s.soloPestana && contextoNavegacion.secciones[s.moduleId] === s.sectionId)
      ?? secciones.find((s) => s.to && !s.soloPestana);
    return {
      id: g.id,
      titulo: g.titulo,
      corto: g.corto,
      Icon: ICONO_GRUPO[g.id],
      conProyectos: Boolean(g.conProyectos),
      conAviso: g.id === 'hoy',
      secciones,
      path: recordada?.to ?? null,
      cargar: CARGADOR_MODULO[recordada?.moduleId],
    };
  }), [ajustes, contextoNavegacion.secciones, proyectoContextoId, proyectoContexto]); // eslint-disable-line react-hooks/exhaustive-deps
  // La C ocupa sitio solo si el grupo tiene entre qué elegir (Chat no).
  const grupoConC = tieneC(gruposRiel.find((g) => g.id === grupoActual?.id));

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

  // ⌘K / Ctrl+K abre la paleta de comandos; «?» la ayuda de atajos (U2).
  useEffect(() => {
    const onKey = (e) => {
      if (!paletaAbierta && pideAyudaDeAtajos(e)) {
        e.preventDefault();
        setAtajosAbierto(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (paletaAbierta) cambiarPaleta(false);
        else abrirPaleta();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [abrirPaleta, cambiarPaleta, paletaAbierta]);

  // Texto cortado con elipsis: el completo al pasar el mouse (U39).
  useEffect(() => instalarTituloDeCortados(document), []);

  useEffect(() => window.arttracker?.onOpenCalendar?.((destino) => navigate({
    'cierre-dia': '/gestion-area/reporte', revisiones: '/panorama/revisiones',
  }[destino] ?? '/calendario/calendario')), [navigate]);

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
  // la sección; «Nuevo proyecto» abre su diálogo sobre la pantalla actual.
  const seccionProyectos = findNavigationSection('proyectos', contextoNavegacion.secciones.proyectos)
    && seccionEnMenu(data?.ajustes, 'proyectos', contextoNavegacion.secciones.proyectos)
    ? contextoNavegacion.secciones.proyectos
    : 'ficha';
  // Números de la C para el proyecto abierto: lo que pide atención en cada
  // lugar (actividades vencidas en el Plan, entregables en revisión).
  const conteosProyecto = useMemo(() => {
    if (!data || !proyectoContextoId) return {};
    const hoy = hoyISO();
    const enPausa = proyectoEnPausa(data.proyectos.find((p) => p.id === proyectoContextoId));
    const abiertas = [...(data.macros ?? []), ...(data.micros ?? [])]
      .filter((a) => a.proyectoId === proyectoContextoId && a.estado !== 'hecha' && !enPausa && !esperaActiva(a));
    const vencidas = abiertas.filter((a) => {
      const fin = a.macroId !== undefined && a.fecha ? rangoMicro(a).fin : a.fin;
      return fin && fin < hoy;
    }).length;
    const proyecto = data.proyectos.find((p) => p.id === proyectoContextoId);
    const enRevision = (proyecto?.entregables ?? []).filter((e) => e.estado === 'en_revision' && !entregableNoAplica(e)).length;
    return {
      'proyectos:plan-trabajo': vencidas ? { total: vencidas, tono: 'vencido', texto: `${vencidas} ${vencidas === 1 ? 'vencida' : 'vencidas'}` } : null,
      'proyectos:insumos-entregables': enRevision ? { total: enRevision, tono: 'revision', texto: `${enRevision} en revisión` } : null,
    };
  }, [data, proyectoContextoId]);
  // En la vista del equipo, la lista de proyectos muestra solo los suyos
  // (vistas por rol, E2); los demás están en Mis proyectos › Otros proyectos.
  const personaEquipo = usePersonaDelEquipo(data);
  const delEquipo = esPublicoEquipo(data?.ajustes);
  const proyectosDeLaLista = useMemo(() => {
    const todos = data?.proyectos ?? [];
    if (!delEquipo || !personaEquipo) return todos;
    return todos.filter((p) => p.id === proyectoContextoId || participaEn(data, p, personaEquipo));
  }, [data, delEquipo, personaEquipo, proyectoContextoId]);
  // Los que tienen algo vencido entran siempre en la lista corta del menú.
  const proyectosConAtraso = useMemo(() => {
    const hoy = hoyISO();
    const ids = new Set();
    for (const a of [...(data?.macros ?? []), ...(data?.micros ?? [])]) {
      if (a.estado === 'hecha' || esperaActiva(a)) continue;
      const fin = a.macroId !== undefined && a.fecha ? rangoMicro(a).fin : a.fin;
      if (fin && fin < hoy) ids.add(a.proyectoId);
    }
    for (const p of data?.proyectos ?? []) {
      if ((p.entregables ?? []).some((e) => entregableVencido(e, hoy))) ids.add(p.id);
      if (proyectoEnPausa(p)) ids.delete(p.id);
    }
    return ids;
  }, [data]);
  const objetoProyectos = useMemo(() => ({
    conteos: conteosProyecto,
    proyecto: data?.proyectos.find((proyecto) => proyecto.id === proyectoContextoId) ?? null,
    proyectos: proyectosDeLaLista,
    recientes,
    fijados: data?.ajustes?.proyectosFijados ?? [],
    onSeleccionar: (id) => navigate(navigationPath('proyectos', seccionProyectos, { projectId: id })),
    conAtraso: proyectosConAtraso,
    onTodos: () => navigate('/panorama/vista-general'),
    // Quien solo consulta (también el equipo, tanda 7) no crea proyectos.
    onNuevo: soloLectura ? null : () => setNuevoAbierto(true),
  }), [data?.proyectos, proyectosDeLaLista, data?.ajustes?.proyectosFijados, navigate, proyectoContextoId, recientes, seccionProyectos, conteosProyecto, soloLectura, proyectosConAtraso]);

  // Un proyecto nuevo se crea sobre la pantalla en que se está. ?nuevo=1 (un
  // enlace, el buscador, una propuesta) lo abre donde llegue. En la lista de
  // proyectos la fila nueva aparece ahí mismo; desde otra pantalla se abre él.
  const [nuevoAbierto, setNuevoAbierto] = useState(false);
  const pideNuevo = new URLSearchParams(location.search).get('nuevo') === '1';
  useEffect(() => {
    if (!pideNuevo) return;
    if (!soloLectura) setNuevoAbierto(true);
    const resto = new URLSearchParams(location.search);
    resto.delete('nuevo');
    navigate({ pathname: location.pathname, search: resto.toString() }, { replace: true, state: location.state });
  }, [pideNuevo, soloLectura, location, navigate]);
  const crearProyecto = (campos) => {
    let nuevoId = null;
    mutate((d) => {
      const nd = addProyecto(campos)(d);
      // React puede volver a correr esta función (modo estricto) y crear otro
      // id: vale el primero, que es el que queda guardado.
      nuevoId ??= nd._nuevoProyectoId;
      const { _nuevoProyectoId, ...limpio } = nd;
      return limpio;
    });
    setNuevoAbierto(false);
    const idCreado = nuevoId;
    if (!idCreado) return;
    if (location.pathname !== '/panorama/vista-general') navigate(`/proyectos/${idCreado}/ficha`);
    // El siguiente paso de un proyecto nuevo es su plan: se ofrece en el aviso.
    const frente = campos.naturaleza === NATURALEZA_FRENTE;
    let cerrar = null;
    cerrar = toast({
      body: frente ? 'Frente creado' : 'Proyecto creado',
      uniqueID: 'proyecto-creado',
      autoHideDuration: DURACION_AVISO,
      endContent: <Button label="Armar el plan" variant="ghost" onClick={() => { cerrar?.(); navigate(`/proyectos/${idCreado}/plan-trabajo`); }} />,
    });
  };


  // Exportar e importar corren de a uno: un segundo clic mientras el primero
  // trabaja no abre otro diálogo.
  const [, correrAccion] = useAccionEnCurso();
  const [porImportar, setPorImportar] = useState(null);
  const hacerExport = () => correrAccion('exportar', async () => {
    const ok = await exportar();
    if (ok) toast({ body: 'Datos exportados', uniqueID: 'export' });
  });
  const hacerImport = () => correrAccion('importar', async () => {
    const elegido = await elegirImportacion();
    if (elegido) setPorImportar(elegido);
  });
  const confirmarImport = () => {
    const deshacer = importar(porImportar.datos);
    setPorImportar(null);
    if (deshacer === false) return;
    if (deshacer) avisarConDeshacer({ toast, deshacer, mensaje: 'Datos importados', uniqueID: 'import' });
    else toast({ body: 'Datos importados', uniqueID: 'import' });
  };

  if (!data) return <Splash />;

  // Una sección de un módulo apagado (enlace viejo, ruta recordada) no se
  // abre: se explica y se ofrece encenderlo.
  const contextoActual = contextoDePathname(pathnameCanonico);
  const moduloApagado = contextoActual && !seccionDisponible(data.ajustes, contextoActual.moduleId, contextoActual.sectionId)
    ? moduloOpcional(moduloDeSeccion(contextoActual.moduleId, contextoActual.sectionId))
    : null;

  return (
    <ChatProvider>
    <div
      className={`app-shell scope-${moduloActivo} ${soloLectura ? 'es-solo-consulta' : ''} is-collapsed ${soloCronograma ? 'es-solo-cronograma' : `${rielVisible && grupoConC ? 'has-riel-c' : ''} ${cFija && grupoConC ? 'riel-c-fija' : ''}`} ${traffic ? 'has-native-window-controls' : ''}`}
      data-nav-dir={navDir ?? undefined}
    >
      {/* Franja de título (macOS): cruza la ventana y aloja el semáforo; el
          riel y el contenido empiezan debajo. Arrastra la ventana. */}
      {traffic && <div className="app-titlebar" aria-hidden="true"><span>ArtTracker</span></div>}
      {/* Primer Tab: saltar el riel y la C para llegar al contenido. */}
      <button type="button" className="saltar-contenido" onClick={() => document.getElementById('contenido')?.focus()}>
        Ir al contenido
      </button>
      {porImportar && (
        <ConfirmarImportacion nombre={porImportar.nombre} actuales={data} nuevos={porImportar.datos} conEquipo={Boolean(chat)}
          onCerrar={() => setPorImportar(null)} onConfirmar={confirmarImport} />
      )}
      <RescateDeFoco />
      <AvisosEnEspanol />
      <AvisoReunion />
      <TituloDeRuta proyecto={destinoActual?.deProyecto ? proyectoContexto?.nombre ?? null : null} />
      {!soloCronograma && <AppSidebar
        modulos={gruposRiel}
        moduloActivo={grupoActual?.id ?? null}
        proyectoActivoId={proyectoContextoId}
        objeto={objetoProyectos}
        urgentes={urgentes}
        onBuscar={abrirPaleta}
        onAjustes={() => setAjustesAbierto(true)}
        onPersonas={moduloActivoAjuste(ajustes, 'equipo') ? undefined : () => navigate('/equipo/integrantes')}
        onKit={IS_DEVELOPMENT ? () => navigate('/kit') : undefined}
        onAtajos={() => setAtajosAbierto(true)}
        onRespaldos={() => setRespaldosAbierto(true)}
        onImport={soloLectura ? undefined : hacerImport}
        onExport={hacerExport}
        tema={tema}
        rielVisible={rielVisible}
        onRielVisible={cambiarRielVisible}
        cFija={cFija}
        angosta={ventanaAngosta}
        cRecogida={cRecogida}
        onRecoger={setCRecogida}
        onCambiarTema={() => onCambiarTema?.(tema === 'dark' ? 'light' : 'dark')}
      />}
      {/* Los <select> abren el menú de la app, no el del sistema. */}
      <MenuDeSeleccion />
      <main className="app-main" id="contenido" tabIndex={-1}>
        {!soloCronograma && <BarraSuperior
          proyectos={objetoProyectos}
          esperas={esperasAbiertas}
          soloLectura={soloLectura}
          onBuscar={abrirPaleta}
          onAjustes={() => setAjustesAbierto(true)}
          onPersonas={moduloActivoAjuste(ajustes, 'equipo') ? undefined : () => navigate('/equipo/integrantes')}
          tema={tema}
          onCambiarTema={() => onCambiarTema?.(tema === 'dark' ? 'light' : 'dark')}
          grupos={gruposRiel}
          grupoActivoId={grupoActual?.id ?? null}
          iconosGrupo={ICONO_GRUPO}
        />}
        <VolverA />
        {/* Quien solo consulta (el equipo en la app web) lo sabe desde el
            principio: ve todo y nada de lo que toque se guarda. El aviso de
            acceso abierto vive en Ajustes (dueño, 12 dic): arriba de Hoy
            estorbaba y el engranaje le tapaba una esquina. */}
        {!soloLectura && !vistaDelEquipo && <RecordatorioReporte data={data} navegar={navigate} />}
        {soloLectura && !vistaDelEquipo && (
          <div className="app-solo-consulta" role="status">
            <strong>Solo consulta</strong>
            <span>Se pueden ver los proyectos, el plan y el calendario. Los cambios no se guardan.</span>
          </div>
        )}
        {!versionVieja && <AvisoVersionNueva />}
        {versionVieja && (
          <div className="app-error-banner app-version-vieja" role="alert">
            <span><strong>Hay una versión nueva de ArtTracker.</strong> Recarga la página para usarla. Mientras tanto, los cambios no se guardan.</span>
            <button type="button" className="btn-cta" onClick={() => window.location.reload()}>Recargar</button>
          </div>
        )}
        {aviso && (
          <div className="app-error-banner" role="alert">
            <span><strong>{aviso.mensaje}</strong> {aviso.paso}{aviso.detalle && <> <code>{aviso.detalle}</code></>}</span>
            <IconButton className="btn-ghost" label="Cerrar aviso" Icon={IconCerrar} onClick={() => setError(null)} />
          </div>
        )}
        <AvisoPorEnviar />
        <ProyectosContext.Provider value={objetoProyectos}>
        <PestanasContext.Provider value={pestanasElemento}>
        <ModosContext.Provider value={modosElemento}>
        <LimiteDeSeccion seccion={location.pathname}>
        <Suspense fallback={<ModuleFallback titulo={IS_DEVELOPMENT && moduloActivo === 'kit' ? 'Kit visual' : MODULOS.find((m) => m.id === moduloActivo)?.titulo} />}>
          {moduloApagado ? (
            <ModuloApagado modulo={moduloApagado} onEncender={() => mutate(cambiarModulo(moduloApagado.id, true))} />
          ) : (
          <Routes>
            <Route path="/" element={<Navigate to="/panorama/hoy" replace />} />
            <Route path="/panorama" element={<RedirectConContexto to="/panorama/hoy" />} />
            <Route path="/panorama/:seccion" element={<PanoramaRoute />} />
            <Route path="/proyectos/:proyectoId?/:seccion?" element={<ProyectosRoute />} />
            <Route path="/equipo" element={<RedirectConContexto to="/equipo/integrantes" />} />
            <Route path="/equipo/:seccion" element={<EquipoRoute />} />
            <Route path="/calendario" element={<RedirectConContexto to="/calendario/calendario" />} />
            <Route path="/calendario/:seccion" element={<CalendarioRoute />} />
            {/* Las notas son de coordinación: lo que el equipo escribiera aquí no
                se guardaría en ninguna parte. */}
            <Route path="/gestion-area" element={<RedirectConContexto to={vistaDelEquipo ? '/panorama/hoy' : '/gestion-area/bitacora'} />} />
            <Route path="/gestion-area/:seccion" element={vistaDelEquipo ? <Navigate to="/panorama/hoy" replace /> : <GestionAreaRoute />} />
            {IS_DEVELOPMENT && KitVisual && <Route path="/kit" element={<KitVisual />} />}
            {IS_DEVELOPMENT && PrototipoBloques && <Route path="/prototipo-bloques" element={<PrototipoBloques />} />}
            <Route path="*" element={<RedirectLegacy />} />
          </Routes>
          )}
        </Suspense>
        </LimiteDeSeccion>
        </ModosContext.Provider>
        </PestanasContext.Provider>
        </ProyectosContext.Provider>
      </main>
      {!soloCronograma && <BarraInferior grupos={gruposRiel} grupoActivoId={grupoActual?.id ?? null} iconos={ICONO_GRUPO} aviso={urgentes} />}

      {/* El anotador en su panel aparte sigue abierto al navegar. */}
      <PanelFlotante data={data} mutate={mutate} />
      {espacioAbierto && !soloLectura && (
        <Suspense fallback={null}><AjustesEspacio data={data} mutate={mutate} onCerrar={() => setEspacioAbierto(false)} /></Suspense>
      )}
      {nuevoAbierto && (
        <Suspense fallback={null}><NuevoProyecto data={data} onCrear={crearProyecto} onCerrar={() => setNuevoAbierto(false)} /></Suspense>
      )}
      {catalogosAbierto && (
        <Suspense fallback={null}><Catalogos data={data} mutate={mutate} onCerrar={() => setCatalogosAbierto(false)} /></Suspense>
      )}
      {ajustesAbierto && (
        <Suspense fallback={null}><AjustesModulos tema={tema} onCambiarTema={onCambiarTema} data={data} mutate={mutate} soloLectura={soloLectura} accesoAbierto={accesoAbierto} onCatalogos={() => { setAjustesAbierto(false); setCatalogosAbierto(true); }} onEspacio={() => { setAjustesAbierto(false); setEspacioAbierto(true); }} onCerrar={() => setAjustesAbierto(false)} /></Suspense>
      )}
      {atajosAbierto && (
        <Suspense fallback={null}><AtajosTeclado onCerrar={() => setAtajosAbierto(false)} /></Suspense>
      )}
      {respaldosAbierto && (
        <Suspense fallback={null}>
          <Respaldos
            onCerrar={() => setRespaldosAbierto(false)}
            onRestaurado={() => {
              setRespaldosAbierto(false);
              toast({ body: 'Respaldo restaurado. Se guardó una copia de los datos anteriores.', uniqueID: 'restore-backup' });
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
            recientes={recientes}
            proyectoAbierto={proyectoContextoId}
            iconos={ICONOS_PALETA}
            acciones={{
              irAModulo: (id) => navigate(modulosContextuales.find((modulo) => modulo.id === id)?.path ?? '/panorama/hoy'),
              abrirSeccion: (moduleId, sectionId) => {
                if (moduleId === 'proyectos') {
                  navigate(proyectoContextoId
                    ? navigationPath('proyectos', sectionId, { projectId: proyectoContextoId })
                    : '/proyectos');
                  return;
                }
                navigate(navigationPath(moduleId, sectionId) ?? '/panorama/hoy');
              },
              abrirPuerto: (seccion = 'resumen', opId = null) => navigate(`/panorama/${seccion === 'alertas' ? 'estado-alertas' : seccion}${opId ? `?oportunidad=${encodeURIComponent(opId)}` : ''}`),
              abrirProyecto: (id, seccion = 'ficha') => navigate(`/proyectos/${encodeURIComponent(id)}/${seccion}`),
              navegar: navigate,
              // Un resultado guarda de dónde se vino: "Volver a".
              abrirResultado: (ruta) => irA(ruta),
              nuevoProyecto: () => setNuevoAbierto(true),
              abrirBitacora: (pid) => navigate(`/gestion-area/bitacora?modo=diario${pid ? `&proyecto=${encodeURIComponent(pid)}` : ''}`),
              abrirAtajos: () => setAtajosAbierto(true),
              abrirRespaldos: () => setRespaldosAbierto(true),
              exportar: hacerExport,
              importar: hacerImport,
            }}
          />
        </Suspense>
      )}
      <Bienvenida data={data} personaId={personaEquipo} />
    </div>
    </ChatProvider>
  );
}

// La ventana propia del anotador (app instalada) muestra solo el anotador.
function RutaAnotador() {
  const { tipo } = useParams();
  const [sp] = useSearchParams();
  const { data, mutate, guardarAhora } = useStore();
  return <VentanaAnotador tipo={tipo} eventoId={sp.get('evento')} data={data} mutate={mutate} guardarAhora={guardarAhora} />;
}
const esVentanaAnotador = () => /^#\/anotador\//.test(window.location.hash);

export default function App({ tema = 'light', onCambiarTema }) {
  if (esVentanaAnotador()) {
    return (
      <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <StoreProvider>
          <Routes><Route path="/anotador/:tipo" element={<RutaAnotador />} /></Routes>
        </StoreProvider>
      </HashRouter>
    );
  }
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>
        <AnotadorFlotanteProvider>
          <Shell tema={tema} onCambiarTema={onCambiarTema} />
          <AvisoSinGuardar />
        </AnotadorFlotanteProvider>
      </StoreProvider>
    </HashRouter>
  );
}
