// Cronograma Gantt profesional y dinámico (revamp E8, decisión D9):
// - Barras con etiqueta y avatar del responsable DENTRO del recuadro
//   (si no entra, la etiqueta sale al costado — estilo Notion, mejorado).
// - Drag & drop: arrastrar la barra mueve las fechas; las asas de los bordes
//   estiran inicio/fin (micros: duración de 1 a 4 días). Clic sin arrastre = inspeccionar.
// - Alcance desde la tira de proyectos; activos primero y cartera por fases.
// - La fecha actual se centra al montar; finde sombreado; rombo-puerto.
import { senalar } from '../../app/llegada.js';
import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useConsultaMedios } from '../../lib/use-en-telefono.js';
import { useRecorridoTeclado, useTeclasDePantalla } from '../../lib/use-recorrido-teclado.js';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Popover } from '@astryxdesign/core/Popover';
import { Switch } from '@astryxdesign/core/Switch';
import { useToast } from '@astryxdesign/core/Toast';
import { tareaDelEquipo } from '../../lib/que-te-toca.js';
import { usePersonaDelEquipo } from '../../lib/use-persona-sesion.js';
import { useStore } from '../../lib/store.jsx';
import {
  contar, addDays, fechaDeEntrega, parseISO, hoyISO, esFinDeSemana, feriadoDe, feriadosSet, fmtCorto,
  fmtLargo, macrosDe, microsDe, rangoProyecto, rangoMicro, responsablesDeActividad, lunesDe, progresoProyecto, diffDays,
  ESTADO_LABEL, ESTADO_ENTREGABLE_LABEL, estadoEntregableDicho, entregablesDeMacro, entregablesDeMicro,
  cronogramaFlexible, TIPO_CRONOGRAMA_DETALLE, MAX_DIAS_MICRO,
} from '../../lib/domain.js';
import { entregableCerrado, internoTerminado } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { esEvento, estadoCatalogo } from '../../lib/domain.js';
import { entregableVencido, ventanasDeRevision } from '../../lib/revision.js';
import { EmptyState, FiltroProyecto, IconButton, ViewSwitch } from '../../components/ui.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { useEnfoqueEnUrl } from '../../components/FiltroEnfoque.jsx';
import { esMac } from '../../lib/atajos.js';
import { accionesRealizacion, anotarLlegada, aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import {
  aceptarCambiosLineasBaseCronograma,
  analizarLineaBaseCronograma,
  capturarLineaBaseCronograma,
  claveCronograma,
} from '../../lib/schedule-baseline.js';
import DescargarCronograma from './DescargarCronograma.jsx';
import { actividadCoincideCronograma, colapsadasParaNivel, proyectosCronogramaVisibles } from '../../lib/gantt-model.js';
import { analizarRutaCritica, claveActividadCronograma } from '../../lib/schedule-critical.js';
import PistaPrimerUso from '../../components/PistaPrimerUso.jsx';
import {
  IconBandera, IconCronograma, IconEstadoEspera, IconDesplegar, IconExportar, IconFiltros,
  IconEditar, IconHistorial, IconHoy, IconImportar, IconMasAcciones,
  IconDependenciaAtras, IconRiesgo, IconVentana,
} from '../../lib/icons.js';
import { tipoDeMicro } from '../../lib/tipo-micro.js';
import IconoPaso from './IconoPaso.jsx';
import { MarcaFuera, useFueraDeVista } from './GanttFuera.jsx';
import ScheduleImportDialog from './ScheduleImportDialog.jsx';
import { useAtrasCierra } from '../../components/useAtrasCierra.js';
import GanttScheduleDialogs from './GanttScheduleDialogs.jsx';
import { abrirCronograma, AVISO_SIN_VENTANA, esVentanaCronograma, useReunionAbierta } from '../../lib/entre-ventanas.js';
import ExplicarCambio from './ExplicarCambio.jsx';
import { useCambioPropuesto } from './useCambioPropuesto.js';
import { correrBarra, diasDeArrastre, velocidadDeBorde } from '../../lib/arrastre-cronograma.js';
import { tramoDe } from '../../lib/notas-plan/cambio-del-cronograma.js';
import MotivoCambioDialog from './MotivoCambioDialog.jsx';
import { pideMotivoCambio } from '../../components/CampoMotivoCambio.jsx';
import GanttDateHeader from './GanttDateHeader.jsx';
import GanttDeliverableRow from './GanttDeliverableRow.jsx';
import GanttSerieRow from './GanttSerieRow.jsx';
import { estadoDeSerie, nombreDeSerie, seriesDeMicros } from '../../lib/serie-entregas.js';
import GanttInspector from './GanttInspector.jsx';
import { cambiosDelPlan } from '../../lib/cambios-del-plan.js';
import { fechaDeReferencia } from '../../lib/resumen-operativo.js';
import { AvisosDeActividad, TramoProbable } from './GanttAvisos.jsx';
import { avisosDelCronograma } from '../../lib/cascada.js';
import { habilesEntre } from '../../lib/rondas.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { ignorarRestoDelToque } from '../../lib/toque.js';
import { productoEsDe } from '../../lib/que-te-toca.js';
import GanttEntregableInspector from './GanttEntregableInspector.jsx';
import { estadoDeActividad } from '../../lib/estado-actividad.js';
import { duracionCss } from '../../lib/duracion-css.js';
import { acotarVentana, guardarVistaCronograma, leerVistaCronograma } from '../../lib/vista-cronograma.js';
import { useSalida } from '../../lib/use-salida.js';
import { esOficial, origenDe, tieneCronogramaOficial } from '../../lib/cronograma-oficial.js';
import { revertirImportacionCronograma } from '../../lib/schedule-import-apply.js';
import { nombreCorto, personasJuntas, responsablesActivos } from '../../lib/team-management.js';
import { conAusencias } from '../../components/AusenciaDe.jsx';
import { textoDeAusencias } from '../../lib/ausencias.js';
import { opcionPersona } from '../../components/OpcionTarjeta.jsx';
import PersonaGantt, { EsperaA } from './PersonaGantt.jsx';
import { diasOcupados } from '../../lib/cruces.js';
import { antesYDespues } from '../../lib/antes-y-despues.js';
import RecorridoSemanas from './RecorridoSemanas.jsx';
import { recorridoPorSemanas } from '../../lib/recorrido.js';
import './gantt.css';
import './gantt-construir.css';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import useConstructorCronograma, { claveDestino } from './useConstructorCronograma.js';
import GanttCreadorFila from './GanttCreadorFila.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import { FIN_DE_PLIEGUE } from '../../lib/pliegue.js';
import GanttInicio from './GanttInicio.jsx';
import { aplicarPlantilla, crearEnCronograma, moverFase, planDePlantilla } from '../../lib/constructor-cronograma.js';
import { proyectoFinalizado, proyectoOperativo } from '../../lib/project-lifecycle.js';
import { puntosDependencia, trazoRedondeado } from '../../lib/trazo-dependencias.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { diaDelRegistro } from '../../lib/momento-dia.js';
import { avanceDeActividad, avanceParaBarra } from '../../lib/avance.js';
import { esFrente } from '../../lib/frentes.js';

const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];
// Panorámica conserva cada número diario; 18 px separa incluso cifras de dos dígitos.
const ZOOM_DIA = [20, 22, 26, 32, 40];
const DIAS_POR_SEMANA = 7;
const NIVEL_INFO = {
  resumen: { etiqueta: 'Proyectos', corta: 'Resumen', ayuda: 'Una línea por proyecto para compararlos' },
  etapas: { etiqueta: 'Fases', corta: 'Fases', ayuda: 'Proyectos y fases de trabajo' },
  // Lectura cronológica (20 dic, Gonzalo: «el cronograma y las fases son algo
  // confusos»): una fila por macro, ordenadas por fecha dentro de su fase, con
  // sus micros como marcas sobre la barra y la entrega como rombo.
  macros: { etiqueta: 'Macros', corta: 'Macros', ayuda: 'Una fila por macro en orden de fechas. Las micros son marcas sobre la barra' },
  detalle: { etiqueta: 'Macros, micros y entregables', corta: 'Detalle', ayuda: 'Cada macro, micro y entregable en su fila' },
  // El plan como agenda, semana por semana (20 dic): lo que se lee en el teléfono.
  semanas: { etiqueta: 'Recorrido por semanas', corta: 'Recorrido', ayuda: 'El plan semana por semana: qué empieza, qué se revisa y qué se entrega' },
};
// Escalas con nombre, como en cualquier planificador: cuánto se ve de un vistazo.
// Lo que hay que mantener el dedo sobre una barra antes de arrastrarla.
const ESPERA_ARRASTRE_TACTIL = 350;
// De lo más fino a lo más general (Gonzalo, 20 dic): Días por defecto, luego
// Semanas y Meses.
const ESCALAS = [{ zoom: 4, label: 'Días' }, { zoom: 2, label: 'Semanas' }, { zoom: 0, label: 'Meses' }];
const ZOOM_INICIAL = 4;
// Orden de los niveles, de lo detallado a lo general y el recorrido al final
// (Gonzalo, 20 dic). «Resumen» (una línea por proyecto) ya no se ofrece.
const NIVELES = ['detalle', 'macros', 'etapas', 'semanas'];
// La ventana por defecto cubre al menos tres meses desde hoy.
const MESES_VENTANA_MINIMA = 3;
const sumarMeses = (iso, meses) => {
  const [a, m, d] = iso.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  const fecha = new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo)));
  return fecha.toISOString().slice(0, 10);
};

const semanaISO = (iso) => {
  const d = parseISO(iso);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dia = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil((((utc - inicio) / 86400000) + 1) / 7);
};

// Lo que cambia en una actividad al correr `delta` días su barra entera
// ('mover') o uno de sus lados. Una micro dura de 1 a 4 días laborables.
const trasArrastre = (fila, modo, delta) => {
  const { inicio, fin } = fila;
  if (fila.kind === 'micro') return modo === 'mover' ? { fecha: addDays(fila.fecha, delta) } : { dias: Math.max(1, Math.min(MAX_DIAS_MICRO, (fila.dias ?? 1) + delta)) };
  if (modo === 'mover') return { inicio: addDays(inicio, delta), fin: addDays(fin, delta) };
  const lado = addDays(modo === 'izq' ? inicio : fin, delta);
  return modo === 'izq' ? { inicio: lado > fin ? fin : lado, fin } : { inicio, fin: lado < inicio ? inicio : lado };
};
const enTramo = ({ inicio, fin }) => (inicio === fin ? fmtCorto(fin) : `${fmtCorto(inicio)} a ${fmtCorto(fin)}`);

// Junto al borde derecho de las fechas visibles, el nombre que sale de la
// barra va a su izquierda, solo si ahí hay más lugar: si no, quedaría bajo la
// columna fija de nombres (Codex, PR 156).
// La izquierda se mide desde el primer día a la vista al abrir (17 dic): en
// el teléfono y el iPad el cronograma abre en hoy y lo anterior queda bajo la
// columna de nombres, así que un nombre puesto ahí se leía «ol de calidad…».
function etiquetaAlIzquierda(pos, totalDias, diaW, nombre, inicioVisible = 0) {
  const necesita = String(nombre ?? '').length * 7 + 16;
  const derecha = (totalDias - pos.fin - 1) * diaW;
  const izquierda = (pos.ini - inicioVisible) * diaW;
  return derecha < necesita && izquierda > derecha;
}

const SIN_MOVER = new Map();

// El rótulo de la barra que se arrastra no se corta en los bordes ni queda bajo
// la columna de nombres; en la primera fila va debajo de la barra, porque encima
// lo taparían los días. `desde`: dónde va la barra, en píxeles del cronograma.
function dejarALaVista(rotulo, desde) {
  const zona = rotulo?.closest('.gantt-scroll');
  if (!zona) return;
  const nombres = zona.querySelector('.gantt-label')?.offsetWidth ?? 0;
  const sobra = nombres + desde - zona.scrollLeft + rotulo.offsetWidth + 8 - zona.clientWidth;
  const falta = zona.scrollLeft + 4 - desde;
  const x = falta > 0 ? Math.ceil(falta) : sobra > 0 ? -Math.ceil(sobra) : 0;
  const pieza = rotulo.parentElement;
  const choque = rotulo.querySelector('b')?.offsetHeight ?? 0;
  const dias = zona.querySelector('.gantt-head-row.is-dias')?.getBoundingClientRect().bottom ?? 0;
  const tapado = pieza.getBoundingClientRect().top + rotulo.offsetTop - choque < dias;
  const y = tapado ? pieza.offsetHeight - rotulo.offsetTop + choque + 4 : 0;
  rotulo.style.translate = `${x}px ${y}px`;
}

// Al soltarla, la barra se desliza desde donde la dejó el puntero. Espera quieta
// a que la ventana termine de abrirse: ese trabajo se comía el movimiento y la
// barra aparecía de golpe en su sitio.
function deslizar(pieza) {
  if (!pieza?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const lugar = () => { const { left, width } = getComputedStyle(pieza); return { left, width }; };
  const de = lugar();
  requestAnimationFrame(() => {
    if (!pieza.isConnected) return;
    pieza.style.transition = 'none';
    const a = lugar();
    const viaje = pieza.animate([de, a], { duration: 240, easing: 'cubic-bezier(.22, .8, .26, 1)' });
    viaje.pause();
    viaje.onfinish = viaje.oncancel = () => { pieza.style.transition = ''; };
    requestAnimationFrame(() => requestAnimationFrame(() => viaje.play()));
  });
}

export default function Gantt({
  data: guardada, proyecto: proyectoGuardado, alcance: alcanceControlado = null,
  onNuevaMacro, onNuevaMicro, onEditarMacro, onEditarMicro, onEditarEtapa, onIrAFicha,
  onSeleccionarProyecto, onCambiarAlcance, onAbrirEntregables,
  readOnly = false,
  // Vista general (Panorama): el proyecto es un filtro de la barra, no un
  // destino. Ir al proyecto es la acción explícita «Abrir proyecto» del
  // encabezado de la página anfitriona.
  proyectoFiltro = 'todos', onFiltrarProyecto = null,
  // ?actividad=macro:ID o micro:ID (U20, «Ver en el cronograma» del Plan).
  actividadSolicitada = null, onActividadAtendida = null,
  // Fechas o responsables cambiados en un formulario del anfitrión, por explicar.
  cambioSolicitado = null, onCambioAtendido = null,
}) {
  const { mutate, vistaDelEquipo = false, accionDelEquipo = null } = useStore();
  const toast = useToast();
  const hoy = hoyISO();
  // Lo que se mueve se explica antes de guardarse: mientras tanto el
  // cronograma se dibuja como va a quedar.
  const cambio = useCambioPropuesto({
    data: guardada, hoy, toast,
    donde: readOnly ? null : `${esVentanaCronograma() ? 'ventana' : 'cronograma'}:${(alcanceControlado === 'proyecto' && proyectoGuardado?.id) || 'todos'}`,
  });
  const data = cambio.dibujo;
  // Si hay una reunión abierta, lo que se mueva queda en ella; y en la ventana
  // aparte el cronograma sigue al proyecto del que se conversa.
  const reunion = useReunionAbierta();
  const seguidoRef = useRef(null);
  useEffect(() => {
    const aCual = esVentanaCronograma() && alcanceControlado === 'proyecto' ? reunion?.proyectoId : null;
    if (!aCual || cambio.hay || seguidoRef.current === aCual) return;
    seguidoRef.current = aCual;
    if (aCual !== proyectoGuardado?.id) onSeleccionarProyecto?.(aCual);
  }, [reunion?.proyectoId, cambio.hay]); // eslint-disable-line react-hooks/exhaustive-deps
  // El detalle abierto le deja su lugar a la ventana.
  const proponer = (que) => { setSeleccion(null); cambio.proponer(que); };
  const [llamaDecision, setLlamaDecision] = useState(0);
  const proyecto = data === guardada || !proyectoGuardado ? proyectoGuardado : data.proyectos.find((p) => p.id === proyectoGuardado.id) ?? proyectoGuardado;
  useEffect(() => {
    if (!cambioSolicitado) return;
    proponer(cambioSolicitado);
    onCambioAtendido?.();
  }, [cambioSolicitado]); // eslint-disable-line react-hooks/exhaustive-deps
  const scrollRef = useRef(null);
  // Verdadero mientras un dedo arrastra una barra: bloquea el desplazamiento.
  const arrastreTactilRef = useRef(false);
  // El arrastre en curso: cuánto va corrida la barra y cómo soltarla si la
  // pantalla se cierra a medio camino.
  const corridaRef = useRef(0);
  const soltarRef = useRef(null);
  useEffect(() => () => soltarRef.current?.(), []);
  const conDedo = useConsultaMedios('(pointer: coarse)');
  const enTelefono = useConsultaMedios('(max-width: 767px)');
  const [lugarControles, setLugarControles] = useState(null);
  useLayoutEffect(() => { setLugarControles(document.getElementById('controles-de-vista')); }, []);
  useEffect(() => {
    // Escucha no pasiva: mientras el dedo arrastra una barra, el gesto no
    // desplaza la página ni el cronograma.
    const bloquear = (e) => { if (arrastreTactilRef.current && e.cancelable) e.preventDefault(); };
    window.addEventListener('touchmove', bloquear, { passive: false });
    return () => window.removeEventListener('touchmove', bloquear);
  }, []);
  const ganttBodyRef = useRef(null);
  const barrasRef = useRef(new Map());
  const inspectorTriggerRef = useRef(null);
  const porTeclaRef = useRef(false);
  const ventanaTriggerRef = useRef(null);
  const ventanaInicioRef = useRef(null);
  const alcanceControladoValido = alcanceControlado === 'todos' || alcanceControlado === 'proyecto';
  const alcanceFijo = alcanceControladoValido && !onCambiarAlcance;
  const alcanceInicial = alcanceControladoValido ? alcanceControlado : 'todos';
  const [alcanceLocal, setAlcanceLocal] = useState(alcanceInicial);
  const alcance = alcanceControladoValido ? alcanceControlado : alcanceLocal;
  // Nivel inicial: Detalle, cada macro, micro y entregable en su fila
  // (Gonzalo, 20 dic: «por defecto es detalle y días»), en todo tamaño.
  const claveVista = alcance === 'todos' ? 'todos' : `proyecto:${proyecto?.id ?? ''}`;
  const [vistaInicial] = useState(() => leerVistaCronograma(claveVista, hoy));
  const nivelInicial = NIVELES.includes(vistaInicial?.nivel) ? vistaInicial.nivel : 'detalle';
  const [nivel, setNivel] = useState(nivelInicial);
  const [zoom, setZoom] = useState(vistaInicial?.zoom ?? ZOOM_INICIAL);
  const [ocultarHechas, setOcultarHechas] = useState(false);
  const [responsableFiltro, setResponsableFiltro] = useState('todos');
  // En Fechas, el equipo abre en lo suyo (23 dic); «Todo el equipo» queda a un
  // toque. Dentro de un proyecto se ve completo: ahí importa quién va antes.
  const personaEquipo = usePersonaDelEquipo(data);
  const abreEnLoSuyo = vistaDelEquipo && alcance === 'todos' && Boolean(personaEquipo);
  useEffect(() => { if (abreEnLoSuyo) setResponsableFiltro(personaEquipo); }, [abreEnLoSuyo, personaEquipo]);
  // Con una persona elegida, los conteos y las entregas son solo los suyos.
  const esDelFiltro = useCallback((entregable) => responsableFiltro === 'todos' || productoEsDe(data, entregable, responsableFiltro), [data, responsableFiltro]);
  const [soloFueraDeFecha, setSoloFueraDeFecha] = useState(false);
  const [mostrarRutaCritica, setMostrarRutaCritica] = useState(false);
  const [mostrarLineaBase, setMostrarLineaBase] = useState(true);
  const [descargando, setDescargando] = useState(false);
  const [mensajeLineaBase, setMensajeLineaBase] = useState('');
  const [confirmarLineaBase, setConfirmarLineaBase] = useState(false);
  const [importarCronograma, setImportarCronograma] = useState(false);
  // Atajo desde el Plan vacío: `?importar=1` abre el importador al
  // llegar y se retira de la URL para que recargar no lo reabra.
  useEffect(() => {
    if (readOnly || !window.location.hash.includes('importar=1')) return;
    setImportarCronograma(true);
    const limpio = window.location.hash.replace(/[?&]importar=1\b/, '').replace(/\?$/, '');
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${limpio}`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [confirmarReversionImportacion, setConfirmarReversionImportacion] = useState(false);
  const [colapsadas, setColapsadas] = useState(() => (vistaInicial?.colapsadas ? new Set(vistaInicial.colapsadas)
    : colapsadasParaNivel(proyectosCronogramaVisibles(data.proyectos), nivelInicial)));
  const [seleccion, setSeleccion] = useState(vistaInicial?.seleccion ?? null);
  // Las asas para estirar o acortar una barra solo aparecen tras «Ajustar
  // fechas» en su detalle (o al construir): así las barras chicas se ven
  // limpias (Gonzalo, 18 dic). Guarda la clave «kind:id» de la barra.
  const [ajustando, setAjustando] = useState(null);
  // Elegir otra actividad apaga el ajuste; cerrar el detalle no (en el
  // teléfono el detalle se cierra para dejar a la vista las asas).
  useEffect(() => {
    if (!seleccion) return;
    const clave = claveActividadCronograma(seleccion.kind, seleccion.id);
    setAjustando((actual) => (actual === clave ? actual : null));
  }, [seleccion?.kind, seleccion?.id]);
  // Diálogo temporal propio: cuando el anfitrión no provee editores (cronograma
  // maestro en Panorama), el Gantt edita fechas/duración/precedencia con los
  // mismos mutadores que el editor del módulo Proyectos.
  const [formTemporal, setFormTemporal] = useState(null);
  // Motivo de un arrastre en cronograma estricto: se agrega desde el aviso.
  const [motivoPendiente, setMotivoPendiente] = useState(null);
  // drag = { id, tipo: 'macro'|'micro', modo: 'mover'|'izq'|'der', delta }
  const [drag, setDrag] = useState(null);
  // Vínculo rombo↔entregable: al pasar el cursor o enfocar un rombo de la
  // cinta (o la fila del entregable) se resaltan entre sí la fila del WBS,
  // su rombo en el canvas, la macro productora y una guía vertical en la fecha.
  const [vinculo, setVinculo] = useState(null);
  const [conectores, setConectores] = useState([]);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const [accionesAbiertas, setAccionesAbiertas] = useState(false);
  // Barra bajo el cursor: sus vínculos se resaltan y el resto se atenúa.
  const [barraEnFoco, setBarraEnFoco] = useState(null);
  const [ventanaManual, setVentanaManual] = useState(null);
  const [ventanaBorrador, setVentanaBorrador] = useState({ inicio: '', fin: '' });
  const [editandoVentana, setEditandoVentana] = useState(false);
  // La cinta de compromisos es sticky al borde inferior; cuando hay scroll
  // horizontal se reserva espacio para que la barra no la tape.
  const [reservarScrollbarH, setReservarScrollbarH] = useState(false);
  // Ancho de día que llena el lienzo: con pocas semanas visibles en una
  // pantalla ancha (1366 px y más) el eje terminaba antes del borde y quedaba
  // una franja vacía a la derecha (17 dic). Nunca baja del zoom elegido.
  const [diaRelleno, setDiaRelleno] = useState(0);
  const diaW = Math.max(ZOOM_DIA[zoom], diaRelleno);
  // Modo «Construir»: solo en el cronograma de un proyecto que se puede editar.
  const modeloRef = useRef(null);
  const puedeConstruir = !readOnly && alcance === 'proyecto' && Boolean(proyecto) && proyectoOperativo(proyecto);
  const ctor = useConstructorCronograma({
    data, proyecto, mutate, toast, hoy, habilitado: puedeConstruir, diaW,
    getDias: () => modeloRef.current?.dias, bodyRef: ganttBodyRef,
  });
  const construyendo = ctor.activo;
  // Lo que se movería con la barra que se arrastra. Va un paso detrás para que
  // la barra nunca espere a la cuenta.
  const dragPensado = useDeferredValue(drag);
  const porMoverse = useMemo(() => {
    const x = dragPensado?.delta && !construyendo
      && (dragPensado.tipo === 'macro' ? data.macros : dragPensado.tipo === 'micro' ? data.micros : []).find((item) => item.id === dragPensado.id);
    if (!x || !drag) return SIN_MOVER;
    const kind = dragPensado.tipo;
    const fila = { ...x, kind, ...(kind === 'micro' ? rangoMicro(x) : {}) };
    return cambio.ensayar({ kind, id: x.id, ahora: trasArrastre(fila, dragPensado.modo, dragPensado.delta) });
  }, [dragPensado, Boolean(drag), data, construyendo]); // eslint-disable-line react-hooks/exhaustive-deps
  const feriadosPlan = useMemo(() => feriadosSet(data), [data]);
  // Los días en que quien tiene la micro que se arrastra ya está con otra.
  const ocupados = useMemo(() => {
    const x = drag?.tipo === 'micro' ? data.micros.find((item) => item.id === drag.id) : null;
    return x ? diasOcupados(data, responsablesDeActividad(x), [x.id]) : null;
  }, [drag?.tipo, drag?.id, data]);
  // Cómo queda todo al soltar la fase que se arrastra: lo que cae en un día que no
  // se trabaja pasa al siguiente, y la fase puede alargarse.
  const trasFase = useMemo(() => {
    const suya = (e) => e.id === drag.id;
    const proyecto = drag?.tipo === 'etapa' ? data.proyectos.find((p) => p.etapas?.some(suya)) : null;
    if (!proyecto) return null;
    const queda = moverFase(proyecto.id, drag.id, drag.delta)(data);
    return { ...queda, fase: queda.proyectos.find((p) => p.id === proyecto.id).etapas.find(suya) };
  }, [drag?.tipo, drag?.id, drag?.delta, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const moviendo = useMontadoAlSalir(Boolean(drag));
  const destinoCreador = ctor.borrador.destino;
  const previaCreador = construyendo ? ctor.vistaPrevia(destinoCreador, ctor.borrador.texto, ctor.borrador.dibujo) : null;
  // Dónde va la fila creadora de micros (si la hay): memorizado para que
  // escribir no recalcule todo el cronograma.
  // Las otras filas con algo escrito siguen a la vista.
  const creadoresAbiertos = construyendo ? [destinoCreador, ...Object.values(ctor.guardados).map((f) => f.destino)].filter(Boolean).map(claveDestino).join('|') : '';
  const creadores = useMemo(() => {
    const claves = creadoresAbiertos ? creadoresAbiertos.split('|') : [];
    return { abiertos: new Set(claves), microActiva: claves[0]?.startsWith('micro:') ? claves[0].split(':')[1] : null };
  }, [creadoresAbiertos]);

  const desplazarCronograma = (event) => {
    if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const direccion = event.key === 'ArrowRight' ? 1 : -1;
    event.currentTarget.scrollLeft += direccion * diaW * DIAS_POR_SEMANA;
  };

  const cambiarAlcance = (siguiente) => {
    if (alcanceControladoValido) onCambiarAlcance?.(siguiente);
    else setAlcanceLocal(siguiente);
  };

  const alternarFila = (id) => {
    setColapsadas((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(id)) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  };


  const filtraPorProyecto = alcance === 'todos' && typeof onFiltrarProyecto === 'function';
  const enfoque = useEnfoqueEnUrl();
  const proyectosAlcance = useMemo(() => {
    const lista = proyectosCronogramaVisibles(data.proyectos, {
      alcance,
      proyectoId: proyecto?.id,
      soloAprobados: filtraPorProyecto && enfoque.soloAprobados,
    });
    return filtraPorProyecto && proyectoFiltro !== 'todos'
      ? lista.filter((item) => item.id === proyectoFiltro)
      : lista;
  }, [alcance, proyecto, data.proyectos, filtraPorProyecto, proyectoFiltro, enfoque.soloAprobados]);
  const filtrosActivos = responsableFiltro !== 'todos' || soloFueraDeFecha;
  const proyectosVisibles = useMemo(() => {
    if (!filtrosActivos) return proyectosAlcance;
    return proyectosAlcance.filter((item) => [
      ...macrosDe(data, item.id).map((actividad) => ({ ...actividad, finReal: actividad.fin })),
      ...microsDe(data, item.id).map((actividad) => ({ ...actividad, finReal: rangoMicro(actividad).fin })),
    ].some((actividad) => actividadCoincideCronograma(actividad, {
      responsableId: responsableFiltro, soloFueraDeFecha, hoy,
    })));
  }, [data, filtrosActivos, hoy, proyectosAlcance, responsableFiltro, soloFueraDeFecha]);
  // Lo que cambió de fecha desde la última reunión, con la misma cuenta del Resumen.
  const [comparando, setComparando] = useState(false);
  const referencia = useMemo(() => fechaDeReferencia(data, hoy), [data, hoy]);
  const cambiosDesde = useMemo(() => new Map((proyecto ? [proyecto] : proyectosVisibles).flatMap((p) => [...cambiosDelPlan(data, p.id, referencia.desde)])), [data, proyecto, proyectosVisibles, referencia]);
  const proyectosActivos = useMemo(
    () => proyectosCronogramaVisibles(data.proyectos),
    [data.proyectos],
  );
  const rutaCriticaPorProyecto = useMemo(() => new Map(proyectosVisibles.map((item) => [
    item.id,
    analizarRutaCritica(item, macrosDe(data, item.id), microsDe(data, item.id)),
  ])), [data, proyectosVisibles]);
  // A qué día llegaría lo que se atrasa y qué vínculos chocan. Lo ve quien
  // puede cambiar el plan, y no mientras lo está armando o moviendo.
  const avisa = !readOnly && !vistaDelEquipo && !construyendo && !cambio.hay;
  const [probables, choques] = useMemo(() => ['fecha', 'vinculo'].map((aviso) => new Map(avisa
    ? proyectosVisibles.filter((p) => !proyectoFinalizado(p)).flatMap((p) => [...avisosDelCronograma(data, p.id, aviso, hoy)])
    : [])), [avisa, data, proyectosVisibles, hoy]);

  // Lo que la vista contrae sola. Si entran proyectos o fases, se contrae lo
  // nuevo y lo que ya se había abierto o contraído a mano queda como estaba.
  const contraidasPorVista = useRef(null);
  useEffect(() => {
    if (nivel === 'personalizado') return;
    const previas = contraidasPorVista.current;
    const base = colapsadasParaNivel(proyectosVisibles, nivel);
    contraidasPorVista.current = { nivel, base };
    if (!previas) return;
    setColapsadas((actual) => (previas.nivel !== nivel ? base
      : new Set([...actual, ...[...base].filter((id) => !previas.base.has(id))])));
  }, [nivel, proyectosVisibles]);

  const cambiarNivel = (siguiente) => {
    setNivel(siguiente);
    setColapsadas(colapsadasParaNivel(proyectosVisibles, siguiente));
  };
  const enfocarProyecto = (proyectoId) => {
    if (filtraPorProyecto) {
      onFiltrarProyecto(proyectoId);
      return;
    }
    onSeleccionarProyecto?.(proyectoId);
    if (alcanceFijo) return;
    cambiarAlcance('proyecto');
    setNivel('detalle');
    setColapsadas(new Set());
    setSeleccion(null);
  };
  const limpiarFiltros = () => {
    setResponsableFiltro('todos');
    setSoloFueraDeFecha(false);
  };
  // «Filtros» cuenta lo que cambia qué filas se ven o se resaltan, fuera de
  // lo normal (las hechas visibles y el plan inicial son lo normal).
  const cantidadFiltros = [
    filtraPorProyecto && enfoque.soloAprobados,
    soloFueraDeFecha,
    mostrarRutaCritica,
    ocultarHechas,
  ].filter(Boolean).length;
  const limpiarTodo = () => {
    limpiarFiltros();
    if (filtraPorProyecto && enfoque.soloAprobados) enfoque.setSoloAprobados(false);
    setMostrarRutaCritica(false);
    setOcultarHechas(false);
  };
  // Al construir se ve todo: nivel de detalle, filas abiertas y sin filtros.
  const alternarConstruir = () => {
    if (construyendo) { ctor.terminar(); return; }
    setNivel('detalle');
    setColapsadas(new Set());
    limpiarFiltros();
    setOcultarHechas(false);
    ctor.entrar();
  };
  const alternarRutaCritica = () => {
    setMostrarRutaCritica((actual) => !actual);
  };

  const analisisLineasBase = useMemo(() => proyectosVisibles.map((p) => ({
    proyectoId: p.id,
    analisis: analizarLineaBaseCronograma(data, p.id),
  })), [data, proyectosVisibles]);
  const analisisPorProyecto = useMemo(
    () => new Map(analisisLineasBase.map((item) => [item.proyectoId, item.analisis])),
    [analisisLineasBase]
  );
  const lineaBasePorActividad = useMemo(() => {
    const index = new Map();
    for (const { proyectoId, analisis } of analisisLineasBase) {
      for (const item of analisis.items) {
        index.set(claveCronograma(proyectoId, item.kind, item.id), item);
      }
    }
    return index;
  }, [analisisLineasBase]);
  const proyectosConLineaBase = analisisLineasBase.filter((item) => item.analisis.existe).length;
  // Un cronograma flexible no pide confirmar cambios: sus ajustes son normales
  // y el plan original queda como referencia histórica.
  const proyectosConCambiosPlan = analisisLineasBase.filter((item) => item.analisis.existe && !item.analisis.flexible && item.analisis.desviadas > 0);
  const cambiosPendientesCartera = proyectosConCambiosPlan.reduce((total, item) => total + item.analisis.desviadas, 0);
  const resumenCambiosCartera = proyectosConCambiosPlan.reduce((resumen, item) => ({
    atrasadas: resumen.atrasadas + item.analisis.atrasadas,
    adelantadas: resumen.adelantadas + item.analisis.adelantadas,
    nuevas: resumen.nuevas + item.analisis.nuevas,
    eliminadas: resumen.eliminadas + item.analisis.eliminadas,
  }), { atrasadas: 0, adelantadas: 0, nuevas: 0, eliminadas: 0 });
  const analisisProyectoActual = proyecto ? analisisPorProyecto.get(proyecto.id) : null;
  const cambiosPendientesPlan = analisisProyectoActual?.existe && !analisisProyectoActual.flexible
    ? analisisProyectoActual.desviadas
    : 0;
  const ajustesFlexibles = proyecto && cronogramaFlexible(proyecto) && analisisProyectoActual?.existe
    ? analisisProyectoActual.ajustes
    : 0;
  const confirmacionCartera = alcance === 'todos';
  const cambiosPendientesControl = confirmacionCartera ? cambiosPendientesCartera : cambiosPendientesPlan;
  const mostrarControlLineaBase = confirmacionCartera
    ? proyectosConLineaBase > 0
    : Boolean(proyecto);

  const rangoNatural = useMemo(() => {
    if (proyectosVisibles.length === 0) return null;
    let min = null;
    let max = null;
    for (const p of proyectosVisibles) {
      const rango = rangoProyecto(data, p);
      const fechasEntregables = (p.entregables ?? []).map(fechaDeEntrega).filter(Boolean).sort();
      const inicioEntregables = fechasEntregables[0];
      const finEntregables = fechasEntregables[fechasEntregables.length - 1];
      const inicio = inicioEntregables && inicioEntregables < rango.inicio ? inicioEntregables : rango.inicio;
      const finPlan = finEntregables && finEntregables > rango.fin ? finEntregables : rango.fin;
      const fin = p.deadline > finPlan ? p.deadline : finPlan;
      if (min === null || inicio < min) min = inicio;
      if (max === null || fin > max) max = fin;
      const lineaBase = mostrarLineaBase ? p.cronogramaBaseline : null;
      if (lineaBase?.inicio && lineaBase.inicio < min) min = lineaBase.inicio;
      if (lineaBase?.fin && lineaBase.fin > max) max = lineaBase.fin;
    }
    if (!min || !max) return null;
    return {
      inicio: lunesDe(min),
      fin: addDays(max, 6 - ((parseISO(max).getDay() + 6) % 7)),
    };
  }, [data, mostrarLineaBase, proyectosVisibles]);

  // Ventana temporal por defecto (sin ventana confirmada por la persona):
  // lectura nutrida desde hace una semana hasta el 31 de diciembre del año en
  // curso. "Ajustar fechas" sigue admitiendo cualquier rango — más pasado, o
  // el año siguiente cuando se acerque el cierre. Si el plan real no toca esa
  // ventana, se conserva el horizonte completo para no publicar un vacío.
  // Si hay macros o micros aún abiertas que empezaron antes de esa semana, la
  // ventana arranca en el lunes de la primera: lo pendiente nunca queda fuera
  // de vista (un cronograma que parece vacío con trabajo atrasado confunde).
  const primeraAbierta = useMemo(() => {
    const ids = new Set(proyectosVisibles.map((p) => p.id));
    const inicios = [
      ...data.macros.filter((m) => ids.has(m.proyectoId) && m.estado !== 'hecha').map((m) => m.inicio),
      ...data.micros.filter((mi) => ids.has(mi.proyectoId) && mi.estado !== 'hecha').map((mi) => mi.fecha),
    ].filter(Boolean).sort();
    return inicios[0] ?? null;
  }, [data.macros, data.micros, proyectosVisibles]);
  const ventanaPredeterminada = useMemo(() => {
    if (!rangoNatural) return null;
    const semanaPasada = addDays(hoy, -7);
    const inicio = primeraAbierta && primeraAbierta < semanaPasada ? lunesDe(primeraAbierta) : semanaPasada;
    // Hasta el final del plan (18 dic): cortar en el 31 de diciembre dejaba
    // fuera las fases de enero y febrero, y parecía que el plan terminaba.
    // Y como mínimo tres meses desde hoy (20 dic): 13 dic muestra hasta el 13 mar.
    // Un plan que ya terminó antes de esa ventana se ve completo (sin ventana).
    if (inicio > rangoNatural.fin) return null;
    const minimo = sumarMeses(hoy, MESES_VENTANA_MINIMA);
    const fin = rangoNatural.fin > minimo ? rangoNatural.fin : minimo;
    return { inicio, fin };
  }, [hoy, rangoNatural, primeraAbierta]);
  const ventanaVigente = ventanaManual ?? ventanaPredeterminada;

  const vistaDe = useRef(claveVista);
  const claveAlcanceVentana = proyectosVisibles.map((item) => item.id).join('|');
  useEffect(() => {
    if (!rangoNatural) return;
    setVentanaManual(null);
    const base = ventanaPredeterminada ?? rangoNatural;
    setVentanaBorrador({ inicio: base.inicio, fin: base.fin });
    setEditandoVentana(false);
    // Abre en Días (20 dic), o como se dejó hoy.
    const vista = leerVistaCronograma(claveVista, hoy);
    setZoom(vista?.zoom ?? ZOOM_INICIAL);
    if (vistaDe.current !== claveVista) {
      vistaDe.current = claveVista;
      if (vista?.nivel) setNivel(vista.nivel);
      if (vista?.colapsadas) setColapsadas(new Set(vista.colapsadas));
    }
  }, [alcance, proyecto?.id, claveAlcanceVentana]);
  useEffect(() => {
    if (!ventanaManual && rangoNatural) {
      const base = ventanaPredeterminada ?? rangoNatural;
      setVentanaBorrador({ inicio: base.inicio, fin: base.fin });
    }
  }, [rangoNatural?.inicio, rangoNatural?.fin, ventanaManual, ventanaPredeterminada]);
  useEffect(() => {
    if (construyendo) return;
    guardarVistaCronograma(claveVista, { zoom, nivel, colapsadas: [...colapsadas], seleccion }, hoy);
  }, [zoom, nivel, colapsadas, seleccion, construyendo]); // eslint-disable-line react-hooks/exhaustive-deps

  const modelo = useMemo(() => {
    if (!rangoNatural) return null;
    const { inicio: desde, fin: hasta } = acotarVentana(ventanaVigente ?? rangoNatural, hoy);
    const dias = [];
    for (let d = desde; d <= hasta; d = addDays(d, 1)) dias.push(d);
    const idx = new Map(dias.map((d, i) => [d, i]));
    const col = (iso) => idx.has(iso) ? idx.get(iso) : (iso < desde ? 0 : dias.length - 1);
    const meses = [];
    for (const d of dias) {
      const date = parseISO(d);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const last = meses[meses.length - 1];
      if (last?.key === key) last.span += 1;
      else meses.push({ key, label: `${MESES_LARGO[date.getMonth()]} ${date.getFullYear()}`, span: 1 });
    }
    const semanas = [];
    for (const d of dias) {
      const lunes = lunesDe(d);
      const last = semanas[semanas.length - 1];
      if (last?.key === lunes) last.span += 1;
      else semanas.push({
        key: lunes,
        label: `S${semanaISO(d)}`,
        detalle: `${fmtCorto(lunes)}–${fmtCorto(addDays(lunes, 6))}`,
        span: 1,
      });
    }

    const filas = [];
    // El recorrido por semanas abre el mismo detalle que el Gantt: sus filas
    // son las de «Detalle» (cada micro y entregable), aunque no se dibujen.
    const nivelFilas = nivel === 'semanas' ? 'detalle' : nivel;
    // Nivel «Macros»: las micros viven como marcas sobre la barra de su macro
    // y solo tienen fila propia si se despliega esa macro.
    const simple = nivel === 'macros' && !construyendo;
    const microsAbiertas = (proyectoId, macroId) => !simple || colapsadas.has(`abrir:${proyectoId}:${macroId}`);
    const ordenCronologico = (lista) => (simple
      ? [...lista].sort((a, b) => String(a.inicio ?? '').localeCompare(String(b.inicio ?? ''))
        || String(a.fin ?? '').localeCompare(String(b.fin ?? '')))
      : lista);
    for (const [pIndex, p] of proyectosVisibles.entries()) {
      const pc = p.color;
      const macrosTodas = macrosDe(data, p.id);
      const microsTodas = microsDe(data, p.id);
      const coincide = (actividad, finReal) => actividadCoincideCronograma(
        { ...actividad, finReal }, { responsableId: responsableFiltro, soloFueraDeFecha, hoy }
      );
      const micros = microsTodas.filter((actividad) => coincide(actividad, rangoMicro(actividad).fin));
      const macrosCoincidentes = macrosTodas.filter((actividad) => coincide(actividad, actividad.fin));
      const macros = macrosTodas.filter((actividad) => macrosCoincidentes.some((item) => item.id === actividad.id)
        || micros.some((micro) => micro.macroId === actividad.id));
      const r = rangoProyecto(data, p);
      const actividades = [...macrosCoincidentes, ...micros];
      const analisisCritico = rutaCriticaPorProyecto.get(p.id);
      const criticidadDe = (kind, id) => analisisCritico?.items.get(claveActividadCronograma(kind, id));
      // Las micros de una macro, con cada serie (lo que se repite) en una sola
      // fila con una marca por fecha, y el entregable de cada micro debajo.
      // Marcas de las micros sobre la barra de la macro (nivel «Macros»).
      const marcasDe = (m) => micros.filter((mi) => mi.macroId === m.id && mi.fecha)
        .filter((mi) => !(ocultarHechas && mi.estado === 'hecha'))
        .map((mi) => {
          const rm = rangoMicro(mi);
          const entregable = entregablesDeMicro(p, mi.id)[0] ?? null;
          return { id: mi.id, nombre: mi.nombre, estado: mi.estado, inicio: rm.inicio, fin: rm.fin, entregable };
        });
      const filasDeMicros = (m, prefijo) => {
        if (!microsAbiertas(p.id, m.id)) return;
        const propias = micros.filter((mi) => mi.macroId === m.id);
        const series = seriesDeMicros(propias);
        const serieDe = new Map(series.flatMap((serie) => serie.micros.map((mi) => [mi.id, serie])));
        let posicion = 0;
        for (const mi of propias) {
          const serie = serieDe.get(mi.id);
          if (serie && serie.micros[0].id !== mi.id) continue;
          posicion += 1;
          const wbs = `${prefijo}.${posicion}`;
          if (serie) {
            const visibles = serie.micros.filter((x) => !(ocultarHechas && x.estado === 'hecha'));
            if (!visibles.length) continue;
            const entregas = visibles.map((x) => ({
              micro: { ...x, ...rangoMicro(x) },
              entregable: entregablesDeMicro(p, x.id)[0] ?? null,
            }));
            filas.push({
              kind: 'serie', id: `serie:${m.id}:${serie.base}`, proyectoId: p.id, pColor: pc, wbs,
              nombre: nombreDeSerie(serie), base: serie.base, frecuencia: serie.semanal ? 'Cada semana' : 'Cada dos semanas',
              entregas, estado: estadoDeSerie(visibles),
              inicio: entregas[0].micro.inicio, fin: entregas.at(-1).micro.fin,
            });
            continue;
          }
          if (ocultarHechas && mi.estado === 'hecha') continue;
          const r = rangoMicro(mi);
          filas.push({ kind: 'micro', ...mi, inicio: r.inicio, fin: r.fin, pColor: pc, wbs });
          // El entregable de una micro se intercala justo debajo de ella: es
          // su resultado directo, no un compromiso al cierre de la macro.
          if (nivelFilas === 'detalle') {
            for (const [rIndex, entregable] of entregablesDeMicro(p, mi.id).entries()) {
              if (ocultarHechas && entregableCerrado(entregable)) continue;
              filas.push({
                kind: 'entregable', ...entregable, proyectoId: p.id, pColor: pc,
                wbs: `${wbs}.R${rIndex + 1}`,
                esExterno: false,
              });
            }
          }
        }
      };
      const criticasProyecto = [
        ...macrosCoincidentes.map((actividad) => criticidadDe('macro', actividad.id)),
        ...micros.map((actividad) => criticidadDe('micro', actividad.id)),
      ].filter((item) => item?.critica).length;
      // Dentro de un proyecto su propia fila repetía el encabezado de la página
      // y se llevaba la primera fila del cronograma (22 dic).
      if (alcance === 'todos') filas.push({
        kind: 'proyecto', id: p.id, p, pColor: pc,
        inicio: r.inicio, fin: p.deadline > r.fin ? p.deadline : r.fin,
        avance: progresoProyecto(data, p.id),
        actividades: actividades.length,
        entregables: (p.entregables ?? []).filter(esDelFiltro).length,
        criticas: criticasProyecto,
        dependencias: analisisCritico?.dependencias ?? 0,
        wbs: `${pIndex + 1}`,
      });
      if (alcance === 'todos' && colapsadas.has(`p:${p.id}`)) continue;

      for (const [eIndex, e] of p.etapas.entries()) {
        const macrosEtapa = macros.filter((m) => m.etapaId === e.id);
        const microsEtapa = micros.filter((mi) => macrosEtapa.some((m) => m.id === mi.macroId));
        const macrosVisiblesEtapa = macrosEtapa.filter((macro) => macrosCoincidentes.some((item) => item.id === macro.id));
        const itemsEtapa = [...macrosVisiblesEtapa, ...microsEtapa];
        if (filtrosActivos && itemsEtapa.length === 0) continue;
        // Lectura ejecutiva de la fase: rango real (min inicio → max fin de
        // sus macros y micros), avance agregado con media de en_curso (mismo
        // criterio del dominio en progresoProyecto) y compromisos de la fase.
        const fechasEtapa = [
          ...macrosVisiblesEtapa.flatMap((m) => [m.inicio, m.fin]),
          ...microsEtapa.flatMap((mi) => { const rm = rangoMicro(mi); return [rm.inicio, rm.fin]; }),
        ].filter(Boolean).sort();
        const rangoReal = fechasEtapa.length
          ? { inicio: fechasEtapa[0], fin: fechasEtapa[fechasEtapa.length - 1] }
          : null;
        const puntosEtapa = itemsEtapa.reduce((s, a) => s + (a.estado === 'hecha' ? 1 : a.estado === 'en_curso' ? 0.5 : 0), 0);
        const entregablesFase = [
          ...macrosEtapa.flatMap((m) => entregablesDeMacro(p, m.id)),
          ...microsEtapa.flatMap((mi) => entregablesDeMicro(p, mi.id)),
        ].filter((item) => item.fecha && esDelFiltro(item) && !(ocultarHechas && entregableCerrado(item)));
        filas.push({
          kind: 'etapa', id: e.id, nombre: e.nombre, inicio: e.inicio, fin: e.fin,
          pColor: pc, proyectoId: p.id, proyectoCodigo: p.codigo, wbs: `${eIndex + 1}`,
          avance: itemsEtapa.length ? Math.round((puntosEtapa / itemsEtapa.length) * 100) : 0,
          actividades: itemsEtapa.length,
          macrosCount: macrosVisiblesEtapa.length,
          microsCount: microsEtapa.length,
          rangoReal,
          entregablesFase,
          criticas: [
            ...macrosEtapa.map((actividad) => criticidadDe('macro', actividad.id)),
            ...microsEtapa.map((actividad) => criticidadDe('micro', actividad.id)),
          ].filter((item) => item?.critica).length,
        });
        if (colapsadas.has(`e:${p.id}:${e.id}`)) continue;
        for (const [mIndex, m] of ordenCronologico(macrosEtapa).entries()) {
          if (ocultarHechas && m.estado === 'hecha') continue;
          filas.push({
            kind: 'macro', ...m, pColor: pc, wbs: `${eIndex + 1}.${mIndex + 1}`,
            entregables: entregablesDeMacro(p, m.id),
            marcas: simple ? marcasDe(m) : null,
            microsAbiertas: microsAbiertas(p.id, m.id),
          });
          filasDeMicros(m, `${eIndex + 1}.${mIndex + 1}`);
          // Construir: con Tab, la fila creadora baja a las micros de esta macro.
          if (creadores.abiertos.has(claveDestino({ tipo: 'micro', etapaId: e.id, macroId: m.id }))) {
            filas.push({ kind: 'creador', id: `creador:micro:${m.id}`, proyectoId: p.id, pColor: pc, destino: { tipo: 'micro', etapaId: e.id, macroId: m.id, contexto: m.nombre } });
          }
          if (nivelFilas === 'detalle') {
            for (const [entregableIndex, entregable] of entregablesDeMacro(p, m.id).entries()) {
              if (ocultarHechas && entregableCerrado(entregable)) continue;
              filas.push({
                kind: 'entregable', ...entregable, proyectoId: p.id, pColor: pc,
                wbs: `${eIndex + 1}.${mIndex + 1}.R${entregableIndex + 1}`,
                esExterno: false,
              });
            }
          }
        }
        if (construyendo && (creadores.microActiva !== e.id || creadores.abiertos.has(claveDestino({ tipo: 'macro', etapaId: e.id })))) {
          filas.push({ kind: 'creador', id: `creador:macro:${e.id}`, proyectoId: p.id, pColor: pc, destino: { tipo: 'macro', etapaId: e.id, contexto: e.nombre } });
        }
      }
      if (construyendo) {
        filas.push({ kind: 'creador', id: 'creador:fase', proyectoId: p.id, pColor: pc, destino: { tipo: 'fase', contexto: p.codigo } });
      }
      const macrosSueltas = macros.filter((m) => !p.etapas.some((e) => e.id === m.etapaId));
      const microsSueltas = micros.filter((mi) => !macrosTodas.some((m) => m.id === mi.macroId));
      if (macrosSueltas.length || microsSueltas.length) {
        // El nombre dice qué hay dentro, con las mismas palabras que el plan
        // de trabajo («Macros sin fase», «Micros sin macro»).
        // Hacia el equipo (tanda 7), sin «macro» ni «micro».
        const nombreSueltas = esFrente(p) && !microsSueltas.length ? 'Iniciativas'
          : vistaDelEquipo ? 'Actividades sueltas'
          : macrosSueltas.length && microsSueltas.length ? 'Sin fase o sin macro'
            : macrosSueltas.length ? 'Macros sin fase' : 'Micros sin macro';
        filas.push({ kind: 'etapa', id: `_sueltas-${p.id}`, proyectoId: p.id, nombre: nombreSueltas, inicio: null, fin: null, pColor: pc, wbs: '—', actividades: macrosSueltas.length + microsSueltas.length, agrupador: true });
        if (!colapsadas.has(`e:${p.id}:_sueltas-${p.id}`)) {
          for (const [mIndex, m] of ordenCronologico(macrosSueltas).entries()) {
            if (ocultarHechas && m.estado === 'hecha') continue;
            filas.push({
              kind: 'macro', ...m, pColor: pc, wbs: `S.${mIndex + 1}`,
              entregables: entregablesDeMacro(p, m.id),
              marcas: simple ? marcasDe(m) : null,
              microsAbiertas: microsAbiertas(p.id, m.id),
            });
            filasDeMicros(m, `S.${mIndex + 1}`);
            if (nivelFilas === 'detalle') {
              for (const [entregableIndex, entregable] of entregablesDeMacro(p, m.id).entries()) {
                if (ocultarHechas && entregableCerrado(entregable)) continue;
                filas.push({
                  kind: 'entregable', ...entregable, proyectoId: p.id, pColor: pc,
                  wbs: `S.${mIndex + 1}.R${entregableIndex + 1}`,
                  esExterno: false,
                });
              }
            }
          }
          for (const [miIndex, mi] of microsSueltas.entries()) {
            if (ocultarHechas && mi.estado === 'hecha') continue;
            const rm = rangoMicro(mi);
            filas.push({ kind: 'micro', ...mi, inicio: rm.inicio, fin: rm.fin, pColor: pc, wbs: `S.${miIndex + 1}` });
          }
        }
      }
      const entregablesSueltos = nivelFilas === 'detalle' && !filtrosActivos
        ? (p.entregables ?? []).filter((item) => !item.macroId && !item.microId)
        : [];
      if (entregablesSueltos.length) {
        // Encabezado propio: sin él, estas filas parecían parte del grupo
        // anterior («Micros sin macro»).
        filas.push({ kind: 'etapa', id: `_entregables-${p.id}`, proyectoId: p.id, nombre: 'Entregables sin macro', inicio: null, fin: null, pColor: pc, wbs: '—', actividades: entregablesSueltos.length, agrupador: true });
      }
      if (entregablesSueltos.length && !colapsadas.has(`e:${p.id}:_entregables-${p.id}`)) {
        for (const [entregableIndex, entregable] of entregablesSueltos.entries()) {
          if (ocultarHechas && entregableCerrado(entregable)) continue;
          filas.push({
            kind: 'entregable', ...entregable, proyectoId: p.id, pColor: pc,
            wbs: `R.${entregableIndex + 1}`,
            esExterno: true,
          });
        }
      }
    }
    return { dias, meses, semanas, filas, col, desdeReal: desde, hastaReal: hasta };
  }, [data, proyectosVisibles, alcance, nivel, ocultarHechas, colapsadas, mostrarLineaBase, filtrosActivos, responsableFiltro, esDelFiltro, soloFueraDeFecha, hoy, rutaCriticaPorProyecto, rangoNatural, ventanaVigente, construyendo, creadores]);
  modeloRef.current = modelo;
  const recorrido = useMemo(() => (nivel !== 'semanas' ? [] : recorridoPorSemanas(data, proyectosVisibles, {
    ocultarHechas,
    filtro: (actividad) => actividadCoincideCronograma(
      { ...actividad, finReal: actividad.fecha ? rangoMicro(actividad).fin : actividad.fin },
      { responsableId: responsableFiltro, soloFueraDeFecha, hoy },
    ),
  })), [data, proyectosVisibles, nivel, ocultarHechas, responsableFiltro, soloFueraDeFecha, hoy]);

  // Proyectos con un cronograma oficial: en ellos se marca lo interno.
  const conCronogramaOficial = useMemo(() => new Set((data.proyectos ?? [])
    .filter((p) => tieneCronogramaOficial(data, p.id)).map((p) => p.id)), [data]);

  // Una micro de una serie no tiene fila propia: se busca dentro de la serie.
  const detalleVivo = useMemo(() => seleccion && (modelo?.filas.find((fila) =>
    fila.kind === seleccion.kind && fila.id === seleccion.id && fila.proyectoId === seleccion.proyectoId
  ) ?? (seleccion.kind === 'micro' ? (() => {
    for (const fila of modelo?.filas ?? []) {
      if (fila.kind !== 'serie' || fila.proyectoId !== seleccion.proyectoId) continue;
      const entrega = fila.entregas.find((item) => item.micro.id === seleccion.id);
      if (entrega) return { kind: 'micro', ...entrega.micro, pColor: fila.pColor, wbs: fila.wbs };
    }
    return null;
  })() : seleccion.kind === 'entregable' ? (() => {
    // El entregable de una micro de una serie tampoco tiene fila propia
    // (el recorrido por semanas lo abre por su id).
    for (const fila of modelo?.filas ?? []) {
      if (fila.kind !== 'serie' || fila.proyectoId !== seleccion.proyectoId) continue;
      const entrega = fila.entregas.find((item) => item.entregable?.id === seleccion.id);
      if (entrega) return { kind: 'entregable', ...entrega.entregable, proyectoId: fila.proyectoId, pColor: fila.pColor, wbs: fila.wbs, esExterno: false };
    }
    return null;
  })() : null)), [seleccion, modelo]);
  // Al cerrarlo, el detalle se va por donde vino.
  const { mostrado: detalleSeleccionado, saliendo: detalleSaliendo, terminar: terminarDetalle } = useSalida(detalleVivo);
  const proyectoSeleccionado = detalleSeleccionado
    ? data.proyectos.find((item) => item.id === detalleSeleccionado.proyectoId)
    : null;
  const redSeleccionada = detalleSeleccionado && detalleSeleccionado.kind !== 'etapa'
    ? rutaCriticaPorProyecto.get(detalleSeleccionado.proyectoId)
    : null;
  // La actividad abierta, las que van antes y las que van después.
  const claveDetalle = detalleSeleccionado && ['macro', 'micro'].includes(detalleSeleccionado.kind)
    ? claveActividadCronograma(detalleSeleccionado.kind, detalleSeleccionado.id) : null;
  const cadena = useMemo(() => {
    const nodos = claveDetalle && !construyendo ? redSeleccionada?.nodos : null;
    if (!nodos?.has(claveDetalle)) return null;
    const salida = new Set();
    for (let x = nodos.get(claveDetalle); x && !salida.has(x.key); x = nodos.get(x.predecesoraClave)) salida.add(x.key);
    const siguen = [claveDetalle];
    const vistas = new Set(siguen);
    while (siguen.length) {
      const de = siguen.pop();
      for (const x of nodos.values()) if (x.predecesoraClave === de && !vistas.has(x.key)) { vistas.add(x.key); siguen.push(x.key); }
    }
    for (const x of vistas) salida.add(x);
    if (salida.size < 2) return null;
    // Una macro se lee con sus micros, que se mueven con ella, y una micro, con
    // su macro.
    const enlazadas = new Set(salida);
    for (const x of data.micros) {
      const micro = claveActividadCronograma('micro', x.id);
      const macro = claveActividadCronograma('macro', x.macroId);
      if (enlazadas.has(macro)) salida.add(micro);
      else if (enlazadas.has(micro)) salida.add(macro);
    }
    return salida;
  }, [claveDetalle, construyendo, redSeleccionada, data.micros]);
  const criticidadSeleccionada = detalleSeleccionado && redSeleccionada
    ? redSeleccionada.items.get(claveActividadCronograma(detalleSeleccionado.kind, detalleSeleccionado.id))
    : null;
  const lineaBaseSeleccionada = detalleSeleccionado
    ? lineaBasePorActividad.get(claveCronograma(detalleSeleccionado.proyectoId, detalleSeleccionado.kind, detalleSeleccionado.id))
    : null;

  useEffect(() => {
    if (seleccion && modelo && !detalleVivo) setSeleccion(null);
  }, [detalleVivo, modelo, seleccion]);

  // Si cambia el contexto visible (foco, nivel, ventana, alcance), el rombo
  // bajo el cursor puede desaparecer sin disparar mouseleave: se libera el
  // vínculo para no dejar una guía huérfana.
  useEffect(() => {
    setVinculo(null);
  }, [ocultarHechas, nivel, alcance, proyecto?.id, ventanaVigente, responsableFiltro, soloFueraDeFecha]);

  useLayoutEffect(() => {
    // Las dependencias se ven siempre, finas y en gris (18 dic: sin ellas no se
    // entendía qué espera a qué); en rojo solo con «Resaltar fechas críticas».
    if (!modelo || !ganttBodyRef.current) {
      setConectores([]);
      return undefined;
    }
    let frame = 0;
    const medir = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const body = ganttBodyRef.current;
        if (!body) return;
        const bodyRect = body.getBoundingClientRect();
        const siguientes = [];
        for (const [proyectoId, analisis] of rutaCriticaPorProyecto) {
          // Se recorren todos los vínculos (no solo los del cálculo con fecha
          // final): sin fecha final la flecha hacia atrás también se dibuja.
          for (const nodo of (analisis.nodos ?? analisis.items).values()) {
            if (!nodo.predecesoraClave) continue;
            const item = analisis.items.get(nodo.key) ?? nodo;
            const origen = barrasRef.current.get(item.predecesoraClave);
            const destino = barrasRef.current.get(item.key);
            if (!origen?.isConnected || !destino?.isConnected) continue;
            // De lado a lado, la flecha sale de las mismas columnas que la barra:
            // medida en pantalla quedaba donde la barra estaba antes de moverse.
            // La altura sí se mide: ninguna barra se mueve de fila.
            // La de una barra que se arrastra va a donde quedará.
            const extremo = (pieza) => {
              const pista = pieza.parentElement.getBoundingClientRect().left - bodyRect.left;
              const [ini, span] = ['--col', '--span'].map((v) => Number(pieza.style.getPropertyValue(`--queda${v.slice(1)}`) || pieza.style.getPropertyValue(v)));
              const izq = pista + ini * diaW + 2;
              const der = pista + (ini + span) * diaW - 2;
              const barra = (pieza.querySelector('.gantt-barra') ?? pieza).getBoundingClientRect();
              const fila = pieza.getBoundingClientRect();
              const rombo = pieza.classList.contains('es-evento') ? barra.width / 2 : null;
              return {
                izq: rombo ? (izq + der) / 2 - rombo : izq, der: rombo ? (izq + der) / 2 + rombo : der,
                y: barra.top + barra.height / 2 - bodyRect.top,
                arriba: barra.top - bodyRect.top, abajo: barra.bottom - bodyRect.top,
                alto: fila.top - bodyRect.top, bajo: fila.bottom - bodyRect.top,
              };
            };
            const a = extremo(origen);
            const b = extremo(destino);
            const predecesora = analisis.items.get(item.predecesoraClave);
            siguientes.push({
              id: `${proyectoId}:${item.predecesoraClave}>${item.key}`,
              d: trazoRedondeado(puntosDependencia(a, b)),
              origen: item.predecesoraClave,
              critica: mostrarRutaCritica && (!!item.critica || !!predecesora?.critica),
              conflicto: !!item.conflicto || !!analisis.atras?.has(item.key),
              atras: !!analisis.atras?.has(item.key),
              destino: item.key,
            });
          }
        }
        setConectores((actuales) => JSON.stringify(actuales) === JSON.stringify(siguientes) ? actuales : siguientes);
      });
    };
    medir();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    const cuerpo = ganttBodyRef.current;
    observer?.observe(cuerpo);
    window.addEventListener('resize', medir);
    // Una barra que se desliza hasta su sitio se mide otra vez al llegar.
    const alLlegar = (e) => { if (e.target.classList.contains('gantt-pieza')) medir(); };
    cuerpo.addEventListener('transitionend', alLlegar);
    cuerpo.addEventListener(FIN_DE_PLIEGUE, medir);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', medir);
      cuerpo.removeEventListener('transitionend', alLlegar);
      cuerpo.removeEventListener(FIN_DE_PLIEGUE, medir);
    };
  }, [modelo, mostrarRutaCritica, construyendo, rutaCriticaPorProyecto, nivel, colapsadas, diaW, drag]);

  useEffect(() => {
    const el = scrollRef.current;
    const dias = modelo?.dias?.length ?? 0;
    if (!el || !dias) return undefined;
    const medir = () => {
      const etiqueta = el.querySelector('.gantt-label')?.getBoundingClientRect().width ?? 0;
      const disponible = el.clientWidth - etiqueta;
      const relleno = Math.floor(disponible / dias);
      setDiaRelleno(relleno > ZOOM_DIA[zoom] ? relleno : 0);
    };
    medir();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [modelo?.dias?.length, zoom]);

  // Detecta si el eje de días desborda el ancho visible: solo entonces aparece
  // la barra horizontal que taparía la cinta de compromisos.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const medirScroll = () => setReservarScrollbarH(el.scrollWidth > el.clientWidth + 1);
    medirScroll();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(medirScroll) : null;
    observer?.observe(el);
    window.addEventListener('resize', medirScroll);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', medirScroll);
    };
  }, [modelo, zoom, nivel, colapsadas]);

  const guardarLineaBase = (actualiza = false) => {
    if (actualiza) {
      const proyectosAConfirmar = confirmacionCartera
        ? proyectosConCambiosPlan.map((item) => item.proyectoId)
        : proyecto ? [proyecto.id] : [];
      if (proyectosAConfirmar.length === 0) return;
      const capturadaEn = new Date().toISOString();
      mutate((current) => aceptarCambiosLineasBaseCronograma(current, proyectosAConfirmar, capturadaEn));
      setMostrarLineaBase(true);
      setConfirmarLineaBase(false);
      setMensajeLineaBase(confirmacionCartera
        ? `${cambiosPendientesCartera} cambios confirmados en ${proyectosAConfirmar.length} ${proyectosAConfirmar.length === 1 ? 'proyecto' : 'proyectos'}`
        : 'Cambios confirmados: las fechas actuales son la referencia');
      return;
    }
    if (!proyecto) return;
    const baseline = capturarLineaBaseCronograma(guardada, proyecto.id);
    mutate(mut.guardarLineaBaseProyecto({ proyectoId: proyecto.id, cronogramaBaseline: baseline }));
    setMostrarLineaBase(true);
    setConfirmarLineaBase(false);
    setMensajeLineaBase('Plan aprobado guardado');
  };
  const fijarLineaBase = () => {
    if (confirmacionCartera) {
      if (cambiosPendientesCartera > 0) setConfirmarLineaBase(true);
      return;
    }
    if (proyecto?.cronogramaBaseline) setConfirmarLineaBase(true);
    else guardarLineaBase(false);
  };

  const idxHoy = modelo && modelo.dias.includes(hoy) ? modelo.col(hoy) : null;
  // Feriados dentro del rango visible: banda que marca "no se avanza" ese día.
  // Se ignora el feriado que cae en finde (ya viene sombreado por la trama L–V).
  const feriadosVisibles = useMemo(() => {
    if (!modelo) return [];
    const set = feriadosSet(data);
    return modelo.dias
      .filter((dia) => set.has(dia) && !esFinDeSemana(dia))
      .map((dia) => ({ fecha: dia, col: modelo.col(dia), nombre: feriadoDe(data, dia)?.nombre ?? '' }));
  }, [modelo, data]);
  // Fecha → nombre: la cabecera lo muestra al pasar el mouse sobre el día.
  const feriadosSetVisible = useMemo(() => new Map(feriadosVisibles.map((f) => [f.fecha, f.nombre])), [feriadosVisibles]);
  // Días feriados seguidos (28 y 29 de julio) se dibujan como una sola franja.
  const franjasFeriado = useMemo(() => feriadosVisibles.reduce((franjas, feriado) => {
    const ultima = franjas[franjas.length - 1];
    if (ultima && ultima.col + ultima.span === feriado.col) ultima.span += 1;
    else franjas.push({ fecha: feriado.fecha, col: feriado.col, span: 1 });
    return franjas;
  }, []), [feriadosVisibles]);
  // Primer día a la vista al abrir (lo usa etiquetaAlIzquierda).
  const [inicioVisible, setInicioVisible] = useState(0);
  // Día marcado al tocarlo en la cabecera; se quita al tocarlo otra vez o con Escape.
  const [diaElegido, setDiaElegido] = useState(null);
  useEffect(() => { setDiaElegido(null); }, [proyecto?.id]);
  useEffect(() => {
    if (!diaElegido) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') setDiaElegido(null); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [diaElegido]);
  // Al cambiar de escala se conserva el día que estaba al centro: antes el
  // cronograma volvía a hoy y se perdía lo que se estaba mirando (22 dic).
  const vistaPrevia = useRef(null);
  const claveApertura = `${proyecto?.id}|${alcance}|${idxHoy}`;
  // Dónde quedó la última vez que se vio hoy.
  const porReponer = useRef(vistaInicial?.fecha ? { clave: claveVista, ...vistaInicial } : null);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || idxHoy === null) return;
    // Abre siempre en hoy, a un tercio del ancho (en pantallas angostas, más a
    // la izquierda). Lo vencido queda antes: se ve deslizando o con sus filas.
    const previa = vistaPrevia.current;
    vistaPrevia.current = null;
    if (previa?.clave === claveApertura) {
      const etiqueta = el.querySelector('.gantt-label')?.offsetWidth ?? 0;
      el.scrollTo({ left: Math.max(0, Math.round(previa.centro - (el.clientWidth - etiqueta) / 2 / diaW) * diaW), behavior: 'instant' });
      setInicioVisible(Math.round(el.scrollLeft / diaW));
      return;
    }
    const reponer = porReponer.current?.clave === claveVista ? porReponer.current : null;
    if (reponer) {
      el.scrollTo({ left: Math.round(diffDays(modelo.dias[0], reponer.fecha)) * diaW, top: reponer.alto ?? 0, behavior: 'instant' });
      setInicioVisible(Math.round(el.scrollLeft / diaW));
      return;
    }
    const angosto = esVentanaCronograma() || Boolean(window.matchMedia?.('(max-width: 767px), (pointer: coarse) and (max-height: 500px), (pointer: coarse) and (max-width: 1100px)').matches);
    const destino = Math.max(0, idxHoy * diaW - el.clientWidth / (angosto ? 6 : 3));
    el.scrollTo({
      left: Math.round(destino / diaW) * diaW,
      behavior: 'instant',
    });
    // Del desplazamiento real: el navegador recorta el pedido si no hay
    // tanto para desplazar (ventana corta), y entonces se ve desde el día 0.
    setInicioVisible(Math.round(el.scrollLeft / diaW));
  }, [idxHoy, diaW, proyecto?.id, alcance]);
  // Con la rueda o el dedo se deja el lugar anterior y se recuerda el nuevo.
  const hayFilas = Boolean(modelo?.dias?.length);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !hayFilas) return undefined;
    const recordar = () => {
      const fecha = modeloRef.current?.dias?.[Math.max(0, Math.round(el.scrollLeft / diaW))];
      if (fecha && el.clientWidth) guardarVistaCronograma(claveVista, { fecha, alto: el.scrollTop }, hoy);
    };
    const soltar = () => { porReponer.current = null; };
    const gestos = ['wheel', 'pointerdown', 'keydown'];
    el.addEventListener('scroll', recordar, { passive: true });
    gestos.forEach((g) => el.addEventListener(g, soltar, { passive: true }));
    return () => {
      el.removeEventListener('scroll', recordar);
      gestos.forEach((g) => el.removeEventListener(g, soltar));
    };
  }, [hayFilas, diaW, claveVista, hoy]);

  useFueraDeVista(scrollRef, { diaW, modelo, nivel });

  // Al cambiar de escala, cada barra a la vista se desliza y se estira hasta su
  // nuevo lugar (22 dic; antes las filas solo se fundían). Las flechas vuelven
  // cuando todo se asentó. Con movimiento reducido no se anima.
  const piezasPrevias = useRef(null);
  const cambiarEscala = (siguiente) => {
    const el = scrollRef.current;
    porReponer.current = null;
    if (el && siguiente !== zoom) {
      const etiqueta = el.querySelector('.gantt-label')?.offsetWidth ?? 0;
      vistaPrevia.current = { clave: claveApertura, centro: (el.scrollLeft + (el.clientWidth - etiqueta) / 2) / diaW };
      const marco = el.getBoundingClientRect();
      piezasPrevias.current = new Map([...el.querySelectorAll('.gantt-body :is(.gantt-pieza, .gantt-deliverable-event, .gantt-serie-marca)')]
        .map((pieza) => [pieza, pieza.getBoundingClientRect()])
        .filter(([, caja]) => caja.bottom > marco.top && caja.top < marco.bottom));
    }
    setZoom(siguiente);
  };
  useEffect(() => {
    const previas = piezasPrevias.current;
    piezasPrevias.current = null;
    const cuerpo = ganttBodyRef.current;
    if (!previas || !cuerpo || typeof cuerpo.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const raiz = getComputedStyle(cuerpo);
    const duration = duracionCss('--dur-panel', cuerpo) * 2;
    const easing = raiz.getPropertyValue('--ease-asienta').trim() || 'ease-out';
    const marco = scrollRef.current.getBoundingClientRect();
    const alcanceX = marco.width;
    const cajas = [...previas].filter(([pieza]) => pieza.isConnected).map(([pieza, antes]) => [pieza, antes, pieza.getBoundingClientRect()]);
    for (const [pieza, antes, ahora] of cajas) {
      if (Math.max(antes.right, ahora.right) < marco.left || Math.min(antes.left, ahora.left) > marco.right) continue;
      // Lo que viene de muy lejos entra desde el borde, no de miles de px.
      const dx = Math.max(-alcanceX, Math.min(alcanceX, antes.left - ahora.left));
      const estira = antes.width > 1 && Math.abs(antes.width - ahora.width) > 1;
      pieza.animate([
        { transform: `translateX(${dx}px)`, ...(estira ? { width: `${Math.min(antes.width, alcanceX * 2)}px` } : {}) },
        { transform: 'none', ...(estira ? { width: `${ahora.width}px` } : {}) },
      ], { duration, easing });
    }
    cuerpo.parentElement?.querySelectorAll('.gantt-track-meses, .gantt-track-semanas, .gantt-track-dias, .gantt-ribbon-track')
      .forEach((pista) => pista.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration, easing }));
    cuerpo.classList.add('is-asentando');
    const fin = setTimeout(() => {
      cuerpo.classList.remove('is-asentando');
      // Las flechas se midieron con las barras en camino.
      window.dispatchEvent(new Event('resize'));
    }, duration + 20);
    return () => { clearTimeout(fin); cuerpo.classList.remove('is-asentando'); };
  }, [zoom]);

  // «Hoy»: lleva la columna de hoy a un tercio del ancho, como al abrir.
  const irAHoy = () => {
    const el = scrollRef.current;
    porReponer.current = null;
    if (!el || idxHoy === null) return;
    el.scrollTo({ left: Math.max(0, Math.round((idxHoy * diaW - el.clientWidth / 3) / diaW) * diaW), behavior: 'smooth' });
  };
  const conDetalle = Boolean(seleccion);
  useRecorridoTeclado(scrollRef, {
    filas: '.gantt-row:not([data-plegandose])',
    principales: ['.gantt-barra', '.gantt-deliverable-node', '.gantt-label-text', '.gantt-deliverable-action', '.gantt-label-proyecto'],
    alternar: '.gantt-toggle',
    conFlechas: '.gantt-toggle, .gantt-label-text, .gantt-deliverable-action',
    // Con el detalle abierto, las flechas pasan al de la fila siguiente.
    alPasar: conDetalle ? (fila, principal) => {
      if (principal.matches('button')) principal.click();
      else principal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    } : null,
  }, nivel !== 'semanas');
  useTeclasDePantalla({ h: irAHoy });
  // La escala con nombre más cercana a la actual (el zoom intermedio de
  // versiones anteriores cae en la de al lado).
  const escalaElegida = ESCALAS.reduce((mejor, escala) => (Math.abs(escala.zoom - zoom) < Math.abs(mejor.zoom - zoom) ? escala : mejor), ESCALAS[0]).zoom;

  // Se quitan los filtros que podrían esconder la actividad, se abre su detalle
  // y su barra queda a la vista con foco.
  const irAActividad = (kind, id) => {
    const actividad = kind === 'macro' ? data.macros.find((item) => item.id === id)
      : kind === 'micro' ? data.micros.find((item) => item.id === id) : null;
    if (!actividad) return;
    setResponsableFiltro('todos');
    setSoloFueraDeFecha(false);
    setOcultarHechas(false);
    setColapsadas(new Set());
    setSeleccion({ kind, id, proyectoId: actividad.proyectoId });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const barra = barrasRef.current.get(claveActividadCronograma(kind, id))?.querySelector('.gantt-barra');
      if (barra) senalar(barra, { nombre: actividad.nombre });
    }));
  };
  // Llegar desde el Plan con una actividad (U20).
  useEffect(() => {
    if (!actividadSolicitada) return;
    onActividadAtendida?.();
    irAActividad(...actividadSolicitada.split(':'));
  }, [actividadSolicitada]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- drag & drop / resize ----------
  const seleccionarFila = (fila, trigger = document.activeElement) => {
    // El detalle saldría debajo de la ventana: primero se guarda o se deja.
    if (cambio.hay) { setLlamaDecision((n) => n + 1); return; }
    if (trigger instanceof HTMLElement && trigger !== document.body) {
      inspectorTriggerRef.current = {
        element: trigger,
        key: trigger.dataset.ganttInspectorTrigger ?? null,
      };
    }
    setSeleccion({ kind: fila.kind, id: fila.id, proyectoId: fila.proyectoId });
  };
  const cerrarInspector = () => {
    const remembered = inspectorTriggerRef.current;
    setSeleccion(null);
    requestAnimationFrame(() => {
      const fallback = remembered?.key
        ? [...document.querySelectorAll('[data-gantt-inspector-trigger]')]
          .find((candidate) => candidate.dataset.ganttInspectorTrigger === remembered.key)
        : null;
      const trigger = remembered?.element?.isConnected ? remembered.element : fallback;
      trigger?.focus();
    });
  };
  // Escape lo atiende el propio inspector de lectura (ReadInspector).

  // Al abrir el detalle, la barra elegida queda a la vista: en iPad el panel
  // flota sobre el cronograma y la tapaba, y en pantallas medianas podía
  // quedar fuera por la derecha. Solo se desplaza si no se ve entera.
  const claveSeleccion = seleccion ? `${seleccion.kind}:${seleccion.proyectoId}:${seleccion.id}` : '';
  useEffect(() => {
    if (!claveSeleccion) return undefined;
    let cuadro = requestAnimationFrame(() => {
      cuadro = requestAnimationFrame(() => {
        const scroll = scrollRef.current;
        if (!scroll) return;
        const barra = scroll.querySelector(`[data-gantt-inspector-trigger="${CSS.escape(`${claveSeleccion}:bar`)}"]`);
        if (!barra) return;
        const caja = scroll.getBoundingClientRect();
        const columna = scroll.querySelector('.gantt-label')?.getBoundingClientRect().right ?? caja.left;
        const margen = 16;
        const izquierda = columna + margen;
        const derecha = caja.right - margen;
        const r = barra.getBoundingClientRect();
        // El detalle sale debajo y acorta el cronograma: la fila sube si quedó tapada.
        const techo = scroll.querySelector('.gantt-head-row.is-dias')?.getBoundingClientRect().bottom ?? caja.top;
        const suelo = (scroll.querySelector('.gantt-ribbon')?.getBoundingClientRect().top ?? caja.bottom) - margen;
        const top = enTelefono || (r.top >= techo && r.bottom <= suelo) ? 0 : r.top - (techo + suelo) / 2;
        const aLoAncho = r.left >= izquierda && r.right <= derecha;
        if (aLoAncho && !top) return;
        // Si cabe, entera; si no, su inicio junto a la columna de nombres.
        const delta = aLoAncho ? 0 : r.width <= derecha - izquierda && r.left > izquierda
          ? r.right - derecha
          : r.left - izquierda;
        const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        scroll.scrollBy({ left: delta, top, behavior: quieto ? 'auto' : 'smooth' });
      });
    });
    return () => cancelAnimationFrame(cuadro);
  }, [claveSeleccion]);

  // Un solo contrato de edición, dos puntos de acceso: si el módulo anfitrión
  // aporta sus diálogos (Proyectos), se usan; si no (cronograma maestro en
  // Panorama), el Gantt abre su diálogo temporal equivalente con los mismos
  // mutadores. Nunca se edita estructura ni responsables desde aquí.
  const abrirFormTemporal = (campos) => setFormTemporal({ ...campos, antes: campos });
  useAtrasCierra(Boolean(detalleVivo), cerrarInspector);
  const editarEtapa = onEditarEtapa ?? ((etapa) => abrirFormTemporal({
    kind: 'etapa', id: etapa.id, proyectoId: etapa.proyectoId,
    nombre: etapa.nombre, inicio: etapa.inicio, fin: etapa.fin,
  }));
  const editarMacro = onEditarMacro ?? ((m) => abrirFormTemporal({
    kind: 'macro', id: m.id, proyectoId: m.proyectoId, nombre: m.nombre,
    inicio: m.inicio, fin: m.fin, predecesoraClave: m.predecesoraClave ?? null,
  }));
  const editarMicro = onEditarMicro ?? ((mi) => abrirFormTemporal({
    kind: 'micro', id: mi.id, proyectoId: mi.proyectoId, nombre: mi.nombre,
    fecha: mi.fecha, dias: mi.dias ?? 1, predecesoraClave: mi.predecesoraClave ?? null,
  }));

  const iniciarDrag = (ev, fila, modo) => {
    if (ev.button !== 0) return;
    // Con el dedo no se cancela el gesto: el navegador debe poder desplazar.
    if (ev.pointerType !== 'touch') ev.preventDefault();
    ev.stopPropagation();
    const trigger = ev.currentTarget;
    if (readOnly && ev.pointerType !== 'touch') {
      // Modo lectura: la barra solo inspecciona, nunca edita ni arrastra.
      seleccionarFila(fila, trigger);
      return;
    }
    const inicioX = ev.clientX;
    const inicioY = ev.clientY;
    const zona = scrollRef.current;
    const inicioScroll = zona?.scrollLeft ?? 0;
    let x = inicioX;
    let ultimo = null;
    let movido = false;
    // Con el dedo, deslizar sobre una barra recorre el cronograma: solo al
    // mantenerla presionada un momento se arrastra (antes, deslizar para
    // ver otras semanas movía las fechas sin querer).
    const esDedo = ev.pointerType === 'touch';
    let armado = !esDedo;
    let temporizador = 0;
    // La fase se corre por días, con todo lo suyo; una barra va con el puntero.
    const pieza = fila.kind === 'etapa' ? null : trigger.closest('.gantt-pieza');
    const base = pieza && enteraEnPantalla(fila);
    const tope = fila.kind === 'micro' && modo === 'der'
      ? recortarAPeriodo(fila.fecha, rangoMicro({ fecha: fila.fecha, dias: MAX_DIAS_MICRO }).fin)?.fin ?? null : null;
    const avance = () => x - inicioX + (zona?.scrollLeft ?? 0) - inicioScroll;
    const seguir = () => {
      if (base) {
        const { izq, der } = correrBarra({ modo, avance: avance(), ...base, tope, totalDias: dias.length, diaW });
        corridaRef.current = izq;
        dejarALaVista(pieza.querySelector('.gantt-drag-hint'), base.ini * diaW + izq);
        pieza.style.setProperty('--corre-izq', `${izq}px`);
        pieza.style.setProperty('--corre-der', `${der}px`);
      }
      const delta = diasDeArrastre(fila, modo, avance(), diaW);
      if (delta === ultimo) return;
      ultimo = delta;
      setDrag({ id: fila.id, tipo: fila.kind, modo, delta });
    };
    // Junto al borde el cronograma avanza solo y la barra sigue bajo el puntero.
    let cuadro = 0;
    let antes = 0;
    let resto = 0;
    const avanzar = (ahora) => {
      cuadro = 0;
      const caja = zona.getBoundingClientRect();
      const izquierda = zona.querySelector('.gantt-label')?.getBoundingClientRect().right ?? caja.left;
      const velocidad = velocidadDeBorde({ x, desde: inicioX, izquierda, derecha: Math.min(caja.right, window.innerWidth) });
      if (!velocidad) { antes = 0; resto = 0; return; }
      resto += antes ? velocidad * Math.min(50, ahora - antes) / 1000 : 0;
      antes = ahora;
      const paso = Math.trunc(resto);
      resto -= paso;
      // Al desplazarse, `seguir` corre con el aviso de desplazamiento.
      if (paso) zona.scrollTo({ left: zona.scrollLeft + paso, behavior: 'instant' });
      cuadro = requestAnimationFrame(avanzar);
    };
    const mirarBorde = () => { if (zona && !cuadro) cuadro = requestAnimationFrame(avanzar); };
    const alDesplazar = () => { if (armado && movido) seguir(); };
    const soltarTodo = () => {
      window.clearTimeout(temporizador);
      cancelAnimationFrame(cuadro);
      soltarRef.current = null;
      arrastreTactilRef.current = false;
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alCancelar);
      window.removeEventListener('keydown', alEscape);
      zona?.removeEventListener('scroll', alDesplazar);
    };
    if (esDedo && !readOnly) {
      temporizador = window.setTimeout(() => {
        armado = true;
        arrastreTactilRef.current = true;
        navigator.vibrate?.(10);
        seguir();
      }, ESPERA_ARRASTRE_TACTIL);
    }
    // Solo cuenta el dedo que empezó: otro que toque la pantalla no la mueve.
    const alMover = (e) => {
      if (e.pointerId !== ev.pointerId) return;
      if (!armado) {
        // El dedo se movió antes de tiempo: es un desplazamiento, no un arrastre.
        if (Math.hypot(e.clientX - inicioX, e.clientY - inicioY) > 8) {
          soltarTodo();
        }
        return;
      }
      x = e.clientX;
      if (Math.abs(x - inicioX) > 4) movido = true;
      if (!movido) return;
      seguir();
      mirarBorde();
    };
    const alSoltar = (e) => {
      if (e.pointerId !== ev.pointerId) return;
      x = e.clientX;
      const delta = diasDeArrastre(fila, modo, avance(), diaW);
      soltarTodo();
      if (movido) deslizar(pieza);
      setDrag(null);
      if (!movido) {
        // Clic limpio = inspeccionar. La edición es una acción explícita.
        if (esDedo) ignorarRestoDelToque();
        seleccionarFila(fila, trigger);
        return;
      }
      if (delta === 0) return;
      confirmarDrag(fila, modo, delta);
    };
    const alEscape = (e) => {
      if (e.key !== 'Escape') return;
      soltarTodo();
      deslizar(pieza);
      setDrag(null);
      movido = false;
    };
    const alCancelar = (e) => {
      if (e.pointerId !== ev.pointerId) return;
      soltarTodo();
      deslizar(pieza);
      setDrag(null);
    };
    pieza?.getAnimations?.().forEach((viaje) => viaje.cancel());
    pieza?.style.setProperty('--corre-izq', '0px');
    pieza?.style.setProperty('--corre-der', '0px');
    corridaRef.current = 0;
    soltarRef.current = soltarTodo;
    window.addEventListener('pointermove', alMover);
    window.addEventListener('pointerup', alSoltar);
    window.addEventListener('pointercancel', alCancelar);
    window.addEventListener('keydown', alEscape);
    zona?.addEventListener('scroll', alDesplazar, { passive: true });
  };

  // La barra que se está explicando: su caja donde va a quedar (puede estar
  // deslizándose) y, si la hoja del teléfono la tapa, a la vista encima.
  const cajaDeBarra = (clave) => {
    const pieza = barrasRef.current.get(clave);
    if (!pieza) return null;
    const pista = pieza.parentElement.getBoundingClientRect();
    const [ini, dias] = ['--col', '--span'].map((v) => Number(pieza.style.getPropertyValue(v)));
    const { top, bottom } = pieza.getBoundingClientRect();
    return {
      left: pista.left + ini * diaW, right: pista.left + (ini + dias) * diaW, top, bottom,
      columna: pista.left + (scrollRef.current?.scrollLeft ?? 0), dias: scrollRef.current?.querySelector('.is-dias')?.getBoundingClientRect().bottom ?? 0,
    };
  };
  // La hoja del teléfono no tapa lo que se movió: si es de las últimas filas, se
  // abre sitio debajo hasta que la hoja se vaya.
  const [aire, setAire] = useState(0);
  const porDestapar = useRef(0);
  const destapar = (clave, borde) => {
    let falta = (cajaDeBarra(clave)?.bottom ?? 0) + 16 - borde;
    for (const el of [scrollRef.current?.closest('.app-main'), scrollRef.current]) {
      if (!el || falta <= 0) continue;
      const cabe = Math.max(0, Math.min(falta, el.scrollHeight - el.clientHeight - el.scrollTop));
      if (cabe) el.scrollBy({ top: cabe, behavior: 'smooth' });
      falta -= cabe;
    }
    if (falta > 0) { porDestapar.current = falta; setAire((a) => a + falta); }
  };
  useLayoutEffect(() => {
    if (!porDestapar.current) return;
    scrollRef.current?.closest('.app-main')?.scrollBy({ top: porDestapar.current, behavior: 'smooth' });
    porDestapar.current = 0;
  }, [aire]);
  const ultimaMovida = cambio.movidas.at(-1);
  const terminarCambio = () => {
    cambio.cerrar();
    setAire(0);
    if (ultimaMovida) barrasRef.current.get(ultimaMovida.clave)?.querySelector('.gantt-barra')?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const r = ultimaMovida && cajaDeBarra(ultimaMovida.clave);
    if (!el || !r) return;
    const caja = el.getBoundingClientRect();
    const columna = el.querySelector('.gantt-label')?.getBoundingClientRect().right ?? caja.left;
    if (r.right <= columna + 16 || r.left >= caja.right - 48) el.scrollBy({ left: r.left - columna - (caja.right - columna) / 3 });
  }, [ultimaMovida]); // eslint-disable-line react-hooks/exhaustive-deps

  const realizacion = accionesRealizacion({ toast, mutate, data });
  // Al mover algo se pide explicarlo en una nota (ExplicarCambio, dueño 23
  // dic). Mientras se construye el plan no: queda con su aviso y Deshacer
  // (U17) y, si es algo pactado con el cliente, pide el motivo (U5).
  const mover = (fila, campos, mensaje) => {
    if (!construyendo || cambio.hay) { proponer({ kind: fila.kind, id: fila.id, ahora: campos }); return; }
    const cambiar = fila.kind === 'macro' ? mut.updMacro : mut.updMicro;
    const inverso = cambiar(fila.id, Object.fromEntries(Object.keys(campos).map((campo) => [campo, fila[campo] ?? 1])));
    if (pideMotivoCambio(data.proyectos.find((p) => p.id === fila.proyectoId), fila, fila.kind)) {
      mutate(cambiar(fila.id, campos));
      setMotivoPendiente({ kind: fila.kind, id: fila.id, nombre: fila.nombre, inverso });
      return;
    }
    aplicarConDeshacer({ toast, mutate, cambio: cambiar(fila.id, campos), siCambioDespues: inverso, mensaje, uniqueID: 'gantt-arrastre' });
  };
  const confirmarDrag = (fila, modo, delta, { conFlechas = false } = {}) => {
    porTeclaRef.current = conFlechas;
    if (fila.kind === 'etapa') {
      // Construir: la fase se mueve entera, con sus macros y micros.
      aplicarConDeshacer({
        toast, mutate, cambio: moverFase(fila.proyectoId, fila.id, delta), colecciones: ['macros', 'micros', 'proyectos'],
        uniqueID: 'gantt-arrastre',
        mensaje: `La fase "${fila.nombre}" se movió ${Math.abs(delta)} ${Math.abs(delta) === 1 ? 'día' : 'días'} ${delta > 0 ? 'después' : 'antes'}, con sus macros y micros`,
      });
      return;
    }
    const campos = trasArrastre(fila, modo, delta);
    mover(fila, campos, campos.inicio ? `"${fila.nombre}" ahora va del ${fmtCorto(campos.inicio)} al ${fmtCorto(campos.fin)}`
      : campos.fecha ? `"${fila.nombre}" ahora es el ${fmtCorto(campos.fecha)}`
        : `"${fila.nombre}" ahora dura ${campos.dias} ${campos.dias === 1 ? 'día' : 'días'}`);
  };

  const recortarAPeriodo = (inicio, fin = inicio) => {
    if (!modelo || !inicio || !fin || fin < modelo.desdeReal || inicio > modelo.hastaReal) return null;
    return {
      ini: modelo.col(inicio < modelo.desdeReal ? modelo.desdeReal : inicio),
      fin: modelo.col(fin > modelo.hastaReal ? modelo.hastaReal : fin),
    };
  };

  // Las fechas con que va a quedar al soltarla, que saltan los días que no se
  // trabajan: las dicen el rótulo y la sombra. La barra va con el puntero.
  const comoQuedara = (fila) => {
    const ahora = trasArrastre(fila, drag.modo, drag.delta);
    return !construyendo || cambio.hay ? cambio.comoQueda({ kind: fila.kind, id: fila.id, ahora })
      : tramoDe(fila.kind, { ...fila, dias: fila.dias ?? 1, ...ahora });
  };

  // La barra que se arrastra, desde su primer día aunque quede antes de las fechas
  // que se ven: esa parte va bajo la columna de nombres y asoma al traerla.
  const enteraEnPantalla = (fila) => {
    const base = recortarAPeriodo(fila.inicio, fila.fin);
    return base && { ...base, ini: diffDays(modelo.desdeReal, fila.inicio), sigue: fila.fin > modelo.hastaReal };
  };

  // Posición efectiva de una fila considerando la ventana y el drag en curso
  const posicion = (fila) => {
    const base = recortarAPeriodo(fila.inicio, fila.fin);
    if (!base) return null;
    // Mientras se arrastra una fase, sus macros y micros la acompañan.
    if (drag?.tipo === 'etapa') {
      const etapaId = fila.kind === 'macro' ? fila.etapaId : data.macros.find((m) => m.id === fila.macroId)?.etapaId;
      if (etapaId !== drag.id) return base;
      const queda = (fila.kind === 'macro' ? trasFase?.macros : trasFase?.micros)?.find((x) => x.id === fila.id);
      const tramo = queda && tramoDe(fila.kind, queda);
      return tramo ? recortarAPeriodo(tramo.inicio, tramo.fin) : base;
    }
    if (drag?.id === fila.id) return enteraEnPantalla(fila);
    const queda = porMoverse.get(claveActividadCronograma(fila.kind, fila.id))?.ahora;
    return queda ? recortarAPeriodo(queda.inicio, queda.fin) ?? base : base;
  };
  const enElMaximo = (fila) => drag.modo === 'der' && fila.kind === 'micro' && (fila.dias ?? 1) + drag.delta >= MAX_DIAS_MICRO;
  // "3 días hábiles después" de donde estaba.
  const cuantoSeMueve = (fila) => {
    const queda = comoQuedara(fila);
    const dias = drag.modo !== 'der' ? habilesEntre(fila.inicio, queda.inicio, feriadosPlan) : habilesEntre(fila.fin, queda.fin, feriadosPlan);
    return dias ? `, ${contar(Math.abs(dias), 'día hábil', 'días hábiles')} ${dias > 0 ? 'después' : 'antes'}` : '';
  };

  // "Bruno tiene otra actividad", si se suelta ahí y ese día no lo tenía ya.
  const cruceEnDrag = (fila) => {
    const queda = comoQuedara(fila);
    // Si ahí no está, se dice eso; si ya no estaba donde venía, no es del movimiento.
    for (const id of responsablesDeActividad(fila)) {
      const texto = textoDeAusencias(data, id, queda.inicio, queda.fin);
      if (texto && texto !== textoDeAusencias(data, id, fila.inicio, fila.fin)) return <b>{`${resp(id)?.nombre ?? 'Quien la tiene'}: ${texto.replace(/^./, (c) => c.toLowerCase())}`}</b>;
    }
    const dia = [...(ocupados?.keys() ?? [])].find((d) => d >= queda.inicio && d <= queda.fin && (d < fila.inicio || d > fila.fin));
    return dia ? <b>{`${resp(ocupados.get(dia)[0].responsableId)?.nombre ?? 'Quien la tiene'} tiene otra actividad`}</b> : null;
  };

  const ventanaDuracion = ventanaBorrador.inicio && ventanaBorrador.fin
    ? diffDays(ventanaBorrador.inicio, ventanaBorrador.fin)
    : null;
  const ventanaError = !ventanaBorrador.inicio || !ventanaBorrador.fin
    ? 'Indica las dos fechas.'
    : ventanaBorrador.inicio > ventanaBorrador.fin
      ? 'El fin debe ser posterior al inicio.'
      : ventanaDuracion > 730
        ? 'El rango puede abarcar hasta 730 días (dos años).'
        : '';
  const devolverFocoAVentana = () => {
    requestAnimationFrame(() => ventanaTriggerRef.current?.focus());
  };
  const abrirEdicionVentana = () => {
    setVentanaBorrador({
      inicio: ventanaVigente?.inicio ?? rangoNatural?.inicio ?? '',
      fin: ventanaVigente?.fin ?? rangoNatural?.fin ?? '',
    });
    setEditandoVentana(true);
    requestAnimationFrame(() => ventanaInicioRef.current?.focus());
  };
  const cancelarEdicionVentana = () => {
    setVentanaBorrador({
      inicio: ventanaVigente?.inicio ?? rangoNatural?.inicio ?? '',
      fin: ventanaVigente?.fin ?? rangoNatural?.fin ?? '',
    });
    setEditandoVentana(false);
    devolverFocoAVentana();
  };
  const aplicarVentana = (event) => {
    event.preventDefault();
    if (ventanaError) return;
    // La ventana aplicada queda confirmada tal cual: gana sobre la ventana
    // predeterminada (hoy − 7 → fin de año) hasta cambiar de alcance.
    setVentanaManual({ ...ventanaBorrador });
    setEditandoVentana(false);
    setSeleccion(null);
    requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollLeft = 0; });
    devolverFocoAVentana();
  };
  const restablecerVentana = () => {
    if (!rangoNatural) return;
    // "Todo el plan" confirma explícitamente el horizonte completo, incluido
    // el pasado anterior a la ventana predeterminada.
    setVentanaManual({ inicio: rangoNatural.inicio, fin: rangoNatural.fin });
    setVentanaBorrador({ inicio: rangoNatural.inicio, fin: rangoNatural.fin });
    setEditandoVentana(false);
    setSeleccion(null);
    requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollLeft = 0; });
    devolverFocoAVentana();
  };

  // ---------- construir ----------
  const nombreEtapa = (etapaId) => proyecto?.etapas.find((etapa) => etapa.id === etapaId)?.nombre;
  const destinoMicroDe = (macro) => (macro?.etapaId && nombreEtapa(macro.etapaId)
    ? { tipo: 'micro', etapaId: macro.etapaId, macroId: macro.id, contexto: macro.nombre } : null);
  // Tab baja a las micros de la última macro de la fase; Shift+Tab vuelve.
  const tabEnCreador = (destino, atras) => {
    if (destino.tipo === 'macro' && !atras) {
      const ultima = ctor.macrosDeEtapa(destino.etapaId).at(-1);
      if (!ultima) return false;
      ctor.cambiarDestino(destinoMicroDe(ultima));
      return true;
    }
    if (destino.tipo === 'micro' && atras) {
      ctor.cambiarDestino({ tipo: 'macro', etapaId: destino.etapaId, contexto: nombreEtapa(destino.etapaId) });
      return true;
    }
    return false;
  };
  // Flechas arriba y abajo: la micro irá a la macro anterior o siguiente de la fase.
  const flechaEnCreador = (destino, direccion) => {
    // En una fase nueva, ↑ ↓ eligen con qué fase va en paralelo (o ninguna:
    // al terminar la última).
    if (destino.tipo === 'fase') {
      const opciones = [null, ...[...(proyecto?.etapas ?? [])].reverse().map((etapa) => etapa.id)];
      const actual = opciones.indexOf(destino.paralelaA ?? null);
      const siguiente = Math.max(0, Math.min(opciones.length - 1, actual - direccion));
      ctor.cambiarDestino({ ...destino, paralelaA: opciones[siguiente] });
      return true;
    }
    if (destino.tipo !== 'micro') return false;
    const lista = ctor.macrosDeEtapa(destino.etapaId);
    const siguiente = lista[lista.findIndex((m) => m.id === destino.macroId) + direccion];
    if (siguiente) ctor.cambiarDestino(destinoMicroDe(siguiente));
    return true;
  };
  // Dibujar sobre una fila existente: en la del proyecto nace una fase; en la
  // de una fase, una macro; en la de una macro o sus micros, una micro.
  const destinoDeFila = (fila) => {
    if (fila.kind === 'proyecto') return { tipo: 'fase', contexto: fila.p.codigo };
    if (fila.kind === 'etapa') return fila.agrupador ? null : { tipo: 'macro', etapaId: fila.id, contexto: fila.nombre };
    if (fila.kind === 'macro') return destinoMicroDe(fila);
    if (fila.kind === 'micro') return destinoMicroDe(data.macros.find((m) => m.id === fila.macroId));
    return null;
  };
  const dibujoEnFila = (fila) => {
    const destino = construyendo ? destinoDeFila(fila) : null;
    return destino ? { className: 'es-dibujable', onPointerDown: (e) => ctor.iniciarDibujo(e, destino) } : {};
  };
  // Al crear desde el cronograma vacío se entra a construir cuando la
  // estructura ya existe, y las fechas visibles alcanzan a todo el plan.
  const [entrarTrasCrear, setEntrarTrasCrear] = useState(false);
  useEffect(() => {
    if (!entrarTrasCrear || !proyecto?.etapas.length) return;
    setEntrarTrasCrear(false);
    ctor.entrar();
  }, [entrarTrasCrear, proyecto?.etapas.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const crearDesdeInicio = ({ plantillaId, inicio, hasta = null, reparto = null, nombreFase, fin }) => {
    const plan = plantillaId ? planDePlantilla(plantillaId, inicio, { hasta, feriados: feriadosSet(data) }) : { inicio, fin };
    if (!plan) return;
    aplicarConDeshacer({
      toast, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'gantt-construir',
      cambio: plantillaId
        ? aplicarPlantilla({ plantillaId, proyectoId: proyecto.id, inicio, hasta, reparto })
        : crearEnCronograma({ tipo: 'fase', proyectoId: proyecto.id, nombre: nombreFase, fechas: { inicio, fin } }),
      mensaje: plantillaId ? 'Cronograma creado: ajusta nombres, fechas y responsables' : `Fase "${nombreFase}" creada`,
    });
    const semanaPasada = addDays(hoy, -7);
    const finDeAno = `${hoy.slice(0, 4)}-12-31`;
    const finPlan = addDays(plan.fin, 14);
    setVentanaManual({
      inicio: plan.inicio < semanaPasada ? lunesDe(plan.inicio) : semanaPasada,
      fin: finPlan > finDeAno ? finPlan : finDeAno,
    });
    setNivel('detalle');
    setColapsadas(new Set());
    setZoom(2);
    setEntrarTrasCrear(true);
  };

  const sinEstructura = proyecto && proyecto.etapas.length === 0 &&
    macrosDe(data, proyecto.id).length === 0 && microsDe(data, proyecto.id).length === 0;

  const aplicarCronogramaImportado = ({ next, projectId, count, mode }) => {
    mutate(() => next);
    onSeleccionarProyecto?.(projectId);
    if (!alcanceFijo) cambiarAlcance('proyecto');
    setNivel(alcance === 'todos' && alcanceFijo ? 'etapas' : 'detalle');
    setZoom(2);
    setColapsadas(new Set());
    setSeleccion(null);
    setImportarCronograma(false);
    setMensajeLineaBase(`${mode === 'integrate' ? 'Cronograma actualizado' : 'Cronograma creado'} con ${count} macros y micros`);
    setTimeout(() => setMensajeLineaBase(''), 3200);
  };
  const importacionVigente = proyecto?.cronogramaImportaciones?.[0];
  const puedeRevertirImportacion = Boolean(
    importacionVigente?.preimage && proyecto?.cronogramaFuenteActual === importacionVigente.id
  );
  const revertirImportacion = () => {
    if (!proyecto || !importacionVigente) return;
    mutate((actual) => revertirImportacionCronograma(actual, {
      projectId: proyecto.id,
      importId: importacionVigente.id,
      revertedAt: new Date().toISOString(),
    }));
    setConfirmarReversionImportacion(false);
    setSeleccion(null);
    setMensajeLineaBase('Importación revertida: se restauró el cronograma anterior');
    setTimeout(() => setMensajeLineaBase(''), 3200);
  };

  if (sinEstructura && alcance === 'proyecto' && puedeConstruir) {
    return (<>
      <GanttInicio data={data} proyecto={proyecto} hoy={hoy} feriados={feriadosSet(data)} onCrear={crearDesdeInicio} onImportar={() => setImportarCronograma(true)} />
      {importarCronograma && <ScheduleImportDialog data={guardada} defaultProjectId={proyecto?.id}
        onClose={() => setImportarCronograma(false)} onApplied={aplicarCronogramaImportado} />}
    </>);
  }
  if (!modelo || (sinEstructura && alcance === 'proyecto')) {
    const sinCoincidencias = !modelo && filtrosActivos;
    return (<>
      <EmptyState className="gantt-vacio" Icon={IconCronograma}
        title={sinCoincidencias ? 'No hay macros ni micros con este foco' : !modelo ? 'No hay estudios activos' : 'El cronograma se dibuja solo'}
        description={sinCoincidencias
          ? 'Ajusta la persona responsable o limpia el filtro de vencimiento para ver todos los proyectos.'
          : !modelo
          ? 'Cuando un proyecto pase a Activo, su programación aparecerá automáticamente en esta comparación.'
          : 'Define las fases en el Plan y agrega macros y micros: cada elemento aparecerá aquí como una barra que puedes mover en el tiempo.'}
        actions={sinCoincidencias
          ? <button className="btn-cta" onClick={limpiarFiltros}>Quitar filtros</button>
          : !modelo ? null : <div className="gantt-vacio-acciones">
            <button className="btn-ghost" onClick={() => onIrAFicha?.(null, proyecto?.id)}>Abrir el Plan</button>
            <button className="btn-cta" onClick={() => setImportarCronograma(true)}>
              <IconImportar aria-hidden="true" /> Importar cronograma Excel
            </button>
          </div>}
      />
      {importarCronograma && <ScheduleImportDialog data={guardada} defaultProjectId={proyecto?.id}
        onClose={() => setImportarCronograma(false)} onApplied={aplicarCronogramaImportado} />}
    </>);
  }

  const { dias, meses, semanas, filas, col } = modelo;
  // Días visibles, para recortar el ciclo de revisión de cada entregable.
  const rangoVisible = { inicio: modelo.desdeReal, fin: modelo.hastaReal };
  // Cinta de compromisos (catálogo §3.1.1): los entregables reales de los
  // proyectos visibles se marcan sobre el eje temporal, agrupados por día,
  // como una franja fija en el borde inferior del cronograma.
  const compromisosPorDia = new Map();
  // Entregas al cliente: la revisión de coordinación empieza días hábiles
  // antes (lib/revision.js); la cinta la dibuja como una franja bajo el rombo.
  const ventanasRevision = ventanasDeRevision(proyectosVisibles, { feriados: feriadosSet(data) })
    .filter((v) => v.hasta >= modelo.desdeReal && v.desde <= modelo.hastaReal)
    .filter((v) => responsableFiltro === 'todos' || proyectosVisibles.some((p) => p.id === v.proyectoId && p.entregables.some((e) => e.id === v.entregableId && esDelFiltro(e))))
    .map((v) => {
      const ini = col(v.desde < modelo.desdeReal ? modelo.desdeReal : v.desde);
      const fin = col(v.hasta > modelo.hastaReal ? modelo.hastaReal : v.hasta);
      return { ...v, ini, span: fin - ini + 1 };
    });
  const ventanaDe = new Map(ventanasRevision.map((v) => [`${v.proyectoId}:${v.entregableId}`, v]));
  for (const p of proyectosVisibles) {
    for (const entregable of p.entregables ?? []) {
      if (!fechaDeEntrega(entregable) || !esDelFiltro(entregable)) continue;
      if (ocultarHechas && entregableCerrado(entregable)) continue;
      if (entregable.fecha < modelo.desdeReal || entregable.fecha > modelo.hastaReal) continue;
      const grupo = compromisosPorDia.get(entregable.fecha) ?? [];
      grupo.push({
        ...entregable,
        proyectoId: p.id,
        proyectoCodigo: p.codigo,
        pColor: p.color,
        revisionDesde: ventanaDe.get(`${p.id}:${entregable.id}`)?.desde ?? null,
      });
      compromisosPorDia.set(entregable.fecha, grupo);
    }
  }
  const cintaCompromisos = [...compromisosPorDia.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([fecha, items]) => ({ fecha, items }));
  const totalCompromisos = cintaCompromisos.reduce((total, grupo) => total + grupo.items.length, 0);
  // Un solo lenguaje: la fila y la cinta comparten glifo (rombo) y tono por
  // estado. El vínculo se declara con las claves proyecto:entregable y la
  // macro productora para resaltar ambos extremos a la vez.
  const claveEntregable = (item) => `${item.proyectoId}:${item.id}`;
  const resaltarEntregables = (fecha, items) => setVinculo({
    fecha,
    claves: items.map(claveEntregable),
    macros: items.filter((item) => item.macroId).map((item) => `${item.proyectoId}:${item.macroId}`),
  });
  const liberarVinculo = () => setVinculo(null);
  const estadoGrupoCinta = (items) => {
    if (items.every((item) => entregableCerrado(item))) return items.some(internoTerminado) ? 'aprobado' : 'entregado';
    if (items.some((item) => item.estado === 'en_revision')) return 'en_revision';
    if (items.every((item) => item.estado === 'aprobado' || entregableCerrado(item))) return 'aprobado';
    if (items.some((item) => item.estado === 'en_curso')) return 'en_curso';
    return 'pendiente';
  };
  const resp = (id) => {
    const indice = data.responsables.findIndex((r) => r.id === id);
    const persona = data.responsables[indice];
    return persona ? { ...persona, indice, corto: nombreCorto(persona, data.responsables) } : null;
  };
  const nombreDeClave = (proyectoId, clave) => {
    const [kind, id] = String(clave).split(':');
    const lista = kind === 'micro' ? data.micros : data.macros;
    return lista.find((item) => item.id === id && item.proyectoId === proyectoId)?.nombre ?? 'otra actividad';
  };
  const opcionesResponsables = conAusencias(data, responsablesActivos(data).map((persona) => opcionPersona(persona)), detalleSeleccionado?.inicio, detalleSeleccionado?.fin);
  const redesCriticas = [...rutaCriticaPorProyecto.values()];
  const dependencias = redesCriticas.reduce((total, red) => total + red.dependencias, 0);
  const fechasCriticas = redesCriticas.reduce((total, red) => total
    + [...red.items.values()].filter((item) => item.critica).length, 0);
  const actividadesFueraDeFecha = proyectosAlcance.reduce((total, item) => total + [
    ...macrosDe(data, item.id).map((actividad) => ({ ...actividad, finReal: actividad.fin })),
    ...microsDe(data, item.id).map((actividad) => ({ ...actividad, finReal: rangoMicro(actividad).fin })),
  ].filter((actividad) => actividadCoincideCronograma(actividad, {
    responsableId: responsableFiltro,
    soloFueraDeFecha: true,
    hoy,
  })).length, 0);
  // La leyenda explica solo lo que hay a la vista.
  const aLaVista = {
    micro: filas.some((f) => ['micro', 'serie'].includes(f.kind)),
    evento: filas.some((f) => f.kind === 'macro' && esEvento(f)),
    entregable: filas.some((f) => f.kind === 'entregable'),
    versiones: filas.some((f) => f.kind === 'entregable' && f.rondas?.length > 0),
    en_curso: filas.some((f) => f.estado === 'en_curso'),
    hecha: filas.some((f) => f.estado === 'hecha'),
  };
  const probableDetalle = claveDetalle ? probables.get(claveDetalle) : null;
  const clavesDeChoques = [...choques.keys()];
  const lugarChoque = clavesDeChoques.indexOf(claveDetalle);
  const siguienteChoque = lugarChoque >= 0 && clavesDeChoques.length > 1 ? {
    lugar: lugarChoque + 1, total: clavesDeChoques.length,
    ir: () => irAActividad(...clavesDeChoques[(lugarChoque + 1) % clavesDeChoques.length].split(':')),
  } : null;
  const hoyFueraDeVentana = hoy < modelo.desdeReal || hoy > modelo.hastaReal;

  const filtroResponsable = (
    <label className={`gantt-owner-filter ${responsableFiltro !== 'todos' ? 'is-active' : ''}`.trim()}>
      <span className="sr-only">Responsable</span>
      <select aria-label="Filtrar cronograma por responsable" value={responsableFiltro}
        onChange={(event) => setResponsableFiltro(event.target.value)}>
        <option value="todos">Todo el equipo</option>
        {vistaDelEquipo && personaEquipo && <option value={personaEquipo}>Mis actividades</option>}
        {(data.responsables ?? []).filter((persona) => !vistaDelEquipo || persona.id !== personaEquipo)
          .map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
      </select>
    </label>
  );

  // En el teléfono la vista, la escala y las fechas van dentro de "Filtros": la
  // barra queda en una línea y el cronograma empieza más arriba (dueño, 25 dic 2026).
  const controlNiveles = (
    <ViewSwitch
      className="gantt-niveles"
      label="Nivel de detalle"
      value={nivel}
      onChange={cambiarNivel}
      options={NIVELES
        .map((id) => (vistaDelEquipo && id === 'macros'
          ? { id, label: 'Actividades', title: 'Una fila por actividad, con sus pasos como marcas' }
          : { id, label: NIVEL_INFO[id].corta, title: NIVEL_INFO[id].ayuda }))}
    />
  );
  const controlEscala = (
    <ViewSwitch
      className="gantt-escala"
      label="Escala"
      value={String(escalaElegida)}
      onChange={(valor) => cambiarEscala(Number(valor))}
      options={ESCALAS.map((escala) => ({ id: String(escala.zoom), label: escala.label }))}
    />
  );
  const barra = (
    <section className={`gantt-toolbar gantt-barra ${filtraPorProyecto ? 'con-filtro-proyecto' : ''} ${nivel === 'semanas' ? 'es-recorrido' : ''}`.trim()} aria-label="Herramientas del cronograma">
      {!enTelefono && controlNiveles}

      <span className="gantt-barra-sep" aria-hidden="true" />

      <div className="gantt-barra-filtros" role="group" aria-label="Filtros del cronograma">
        {filtraPorProyecto && (
          <FiltroProyecto proyectos={proyectosActivos} value={proyectoFiltro} onChange={onFiltrarProyecto} />
        )}
        {filtroResponsable}
        <Popover
          placement="below"
          alignment="start"
          isOpen={filtrosAbiertos}
          onOpenChange={setFiltrosAbiertos}
          label="Filtros y capas del cronograma"
          closeButtonLabel="Cerrar filtros"
          content={(
            <div className="gantt-opciones gantt-filtros-panel">
              {enTelefono && (
                <section className="gantt-opciones-vista" aria-label="Vista y escala">
                  <span className="gantt-opciones-titulo">Vista</span>
                  {controlNiveles}
                  <span className="gantt-opciones-titulo">Escala</span>
                  {controlEscala}
                  {modelo && nivel !== 'semanas' && (
                    <button type="button" className="btn-ghost" onClick={() => { setFiltrosAbiertos(false); abrirEdicionVentana(); }}>
                      <IconCronograma aria-hidden="true" /><span className="tnum">{fmtCorto(modelo.desdeReal)} al {fmtCorto(modelo.hastaReal)}</span>
                    </button>
                  )}
                </section>
              )}
              {/* En barras angostas el responsable sale de la barra y vive aquí. */}
              <section className="gantt-opciones-filtrar" aria-label="Responsable">
                <span className="gantt-opciones-titulo">Responsable</span>
                {filtroResponsable}
              </section>
              <section aria-label="Filtrar">
                <span className="gantt-opciones-titulo">Filtrar</span>
                {filtraPorProyecto && (
                  <Switch label="Solo proyectos aprobados" description="Con orden de servicio o contrato."
                    value={enfoque.soloAprobados} onChange={(valor) => enfoque.setSoloAprobados(valor)} />
                )}
                <Switch label={actividadesFueraDeFecha ? `Solo vencidas (${actividadesFueraDeFecha})` : 'Solo vencidas'}
                  description={vistaDelEquipo ? 'Actividades pendientes cuya fecha ya venció.' : 'Macros y micros pendientes cuya fecha ya venció.'}
                  value={soloFueraDeFecha} onChange={setSoloFueraDeFecha} />
              </section>
              <section aria-label="Contenido visible">
                <span className="gantt-opciones-titulo">Ver</span>
                <Switch label="Actividades hechas" value={!ocultarHechas} onChange={(valor) => setOcultarHechas(!valor)} />
                <Switch label={fechasCriticas ? `Resaltar fechas críticas (${fechasCriticas})` : 'Resaltar fechas críticas'}
                  description={dependencias
                    ? `${dependencias} ${dependencias === 1 ? 'vínculo' : 'vínculos'} entre actividades.`
                    : 'Las que no pueden retrasarse sin mover la fecha final. Las dependencias se definen al editar.'}
                  value={mostrarRutaCritica} onChange={(valor) => { if (valor !== mostrarRutaCritica) alternarRutaCritica(); }} />
                {proyectosConLineaBase > 0 && (
                  <Switch label="Plan aprobado" description="La referencia guardada, debajo de cada barra."
                    value={mostrarLineaBase} onChange={setMostrarLineaBase} />
                )}
                {cambiosDesde.size > 0 && (
                  <Switch label={`Cambios desde el ${fmtCorto(referencia.desde)} (${cambiosDesde.size})`} description="El contorno marca la fecha anterior."
                    value={comparando} onChange={setComparando} />
                )}
              </section>
              {choques.size > 0 && (
                <button type="button" className="btn-ghost gantt-por-revisar" onClick={() => { setFiltrosAbiertos(false); irAActividad(...[...choques.keys()][0].split(':')); }}>
                  <IconRiesgo aria-hidden="true" />{contar(choques.size, 'vínculo por revisar', 'vínculos por revisar')}
                </button>
              )}
              {cantidadFiltros > 0 && (
                <button type="button" className="btn-ghost gantt-filtros-limpiar" onClick={limpiarTodo}>Quitar filtros</button>
              )}
            <section className="gantt-legend" aria-label="Leyenda del cronograma">
              <span className="gantt-opciones-titulo">Leyenda</span>
              <span className="gantt-legend-group gantt-legend-structure" aria-label="Tipos de fila">
                <span><i className="estructura-macro" />Macro</span>
                {aLaVista.micro && <span><i className="estructura-micro" />Micro</span>}
                {aLaVista.evento && <span><i className="estructura-evento" />Evento</span>}
                {aLaVista.entregable && <span><i className="gantt-rombo estructura-entregable" data-estado="pendiente" />Entregable</span>}
                <span><i className="gantt-rombo es-contorno estructura-deadline" />Fecha final</span>
                {aLaVista.entregable && <span><i className="estructura-ventana-revision" />Revisión</span>}
              </span>
              <span className="gantt-legend-group gantt-legend-state" aria-label="Estados del trabajo">
                {aLaVista.en_curso && <span><i className="estado-en_curso" />En curso</span>}
                <span><i className="estado-pendiente" />Pendiente</span>
                {aLaVista.hecha && <span><i className="estado-hecha" />Hecha</span>}
                {proyectosConLineaBase > 0 && <span><i className="linea-base" />Plan aprobado</span>}
                {probables.size > 0 && <span><i className="fecha-probable" />Fecha probable</span>}
                {mostrarRutaCritica && <><span><i className="ruta-critica" />Sin margen</span><span><i className="ruta-ajustada" />Margen ≤ 3 días</span></>}
              </span>
              {aLaVista.versiones && <span className="gantt-legend-group gantt-legend-ciclo" aria-label="Revisión de un entregable">
                <span><i className="gantt-ciclo-tramo" data-tipo="revision" />{vistaDelEquipo ? 'En revisión de coordinación' : 'En tu revisión'}</span>
                <span><i className="gantt-ciclo-tramo" data-tipo="correccion" />En subsanación</span>
                <span><i className="gantt-ciclo-marca" data-tipo="envio">1</i>Versión entregada</span>
                <span><i className="gantt-ciclo-marca" data-tipo="plazo" />Nueva fecha</span>
                <span><i className="gantt-ciclo-marca" data-tipo="visto_bueno" />Visto bueno</span>
              </span>}
              {/* Tres gestos, tres piezas: sin oraciones con punto (dueño, 3 oct). */}
              <span className="gantt-toolbar-hint">
                {conDedo ? (<>
                  <span>Toca para ver el detalle</span>
                  <span>Mantén y arrastra para mover</span>
                </>) : (<>
                  <span>Clic abre el detalle</span>
                  <span>Arrastra para mover</span>
                  <span>Alt y flechas ajustan fechas</span>
                </>)}
              </span>
            </section>
            </div>
          )}
        >
          <button type="button" className={`btn-ghost gantt-filtros-disparador ${cantidadFiltros ? 'is-active' : ''}`.trim()}
            aria-label={cantidadFiltros ? `Filtros: ${cantidadFiltros} ${cantidadFiltros === 1 ? 'activo' : 'activos'}` : 'Filtros'}>
            <IconFiltros aria-hidden="true" /> <span className="gantt-filtros-texto">Filtros</span>
            {cantidadFiltros > 0 && <span className="gantt-focus-count tnum" aria-hidden="true">{cantidadFiltros}</span>}
            <IconDesplegar aria-hidden="true" />
          </button>
        </Popover>
      </div>

      {/* Grupo derecho: baja entero y pegado al borde si no cabe en la fila. */}
      <div className="gantt-barra-derecha" role="group" aria-label="Fechas, escala y acciones">

      {proyecto && cronogramaFlexible(proyecto) && (
        <span className="gantt-flexible" title={TIPO_CRONOGRAMA_DETALLE.flexible}>
          <b>Cronograma flexible</b>
          {ajustesFlexibles > 0 && <span className="tnum">{contar(ajustesFlexibles, 'ajuste', 'ajustes')} al plan original</span>}
        </span>
      )}

      {!readOnly && mostrarControlLineaBase && cambiosPendientesControl > 0 && (
        <button className="btn-cta gantt-confirm-changes" onClick={fijarLineaBase}
          title={confirmacionCartera
            ? `Aceptar ${contar(cambiosPendientesCartera, 'cambio', 'cambios')} en ${contar(proyectosConCambiosPlan.length, 'proyecto activo', 'proyectos activos')}`
            : 'Aceptar las fechas actuales y retirar los avisos de variación'}>
          <IconHistorial aria-hidden="true" /> Confirmar cambios
          <span className="gantt-change-count tnum" aria-label={`${cambiosPendientesControl} cambios pendientes`}>{cambiosPendientesControl}</span>
        </button>
      )}

      {puedeConstruir && (
        <button type="button" className={`${construyendo ? 'btn-cta' : 'btn-ghost'} gantt-construir`} aria-pressed={construyendo}
          onClick={alternarConstruir}
          title={construyendo ? 'Terminar de construir: el cronograma vuelve a ser de lectura' : 'Crear fases, macros y micros escribiendo o dibujando sobre los días'}
          aria-label={construyendo ? 'Listo' : 'Construir'}>
          <IconEditar aria-hidden="true" /> <span className="gantt-construir-texto">{construyendo ? 'Listo' : 'Construir'}</span>
        </button>
      )}

      <button type="button" className="btn-ghost gantt-hoy" onClick={irAHoy} aria-label="Ir a hoy"
        disabled={!modelo || idxHoy === null}
        title={!modelo || idxHoy === null ? 'Hoy queda fuera de las fechas visibles' : 'Llevar el cronograma a hoy'}>
        <IconHoy aria-hidden="true" /> <span className="gantt-barra-texto-opcional">Hoy</span>
      </button>

      {modelo && (
        <Popover
          isOpen={editandoVentana}
          onOpenChange={(abierto) => (abierto ? abrirEdicionVentana() : cancelarEdicionVentana())}
          placement="below"
          alignment="center"
          label="Fechas visibles del cronograma"
          closeButtonLabel="Cerrar ajuste de fechas"
          content={(
            <form className="gantt-date-window is-editing" aria-label="Definir fechas visibles del cronograma" onSubmit={aplicarVentana}>
              <label><span>Inicio</span><SelectorFecha refDisparador={ventanaInicioRef} etiqueta="Inicio visible" valor={ventanaBorrador.inicio || null}
                max={ventanaBorrador.fin || undefined} invalido={!!ventanaError}
                onCambio={(value) => setVentanaBorrador((actual) => ({ ...actual, inicio: value ?? '' }))} /></label>
              <label><span>Fin</span><SelectorFecha etiqueta="Fin visible" valor={ventanaBorrador.fin || null}
                min={ventanaBorrador.inicio || undefined} invalido={!!ventanaError}
                onCambio={(value) => setVentanaBorrador((actual) => ({ ...actual, fin: value ?? '' }))} /></label>
              {ventanaError && <span className="gantt-date-window-error" role="alert">{ventanaError}</span>}
              <div className="gantt-date-window-acciones">
                <button type="button" className="gantt-date-reset" onClick={restablecerVentana}
                  disabled={ventanaBorrador.inicio === rangoNatural?.inicio && ventanaBorrador.fin === rangoNatural?.fin
                    && modelo.desdeReal === rangoNatural?.inicio && modelo.hastaReal === rangoNatural?.fin}>Todo el plan</button>
                <span />
                <button type="button" className="gantt-date-cancel" onClick={cancelarEdicionVentana}>Cancelar</button>
                <button type="submit" className="gantt-date-apply" disabled={!!ventanaError}>Aplicar</button>
              </div>
            </form>
          )}
        >
          <button ref={ventanaTriggerRef} type="button" className="btn-ghost gantt-ventana"
            title={`${ventanaManual ? 'Fechas elegidas' : ventanaPredeterminada ? 'Año en curso' : 'Todo el plan'}: ${modelo.dias.length} ${modelo.dias.length === 1 ? 'día visible' : 'días visibles'}${hoyFueraDeVentana ? '. Hoy queda fuera de estas fechas' : ''}`}>
            <IconCronograma aria-hidden="true" />
            <span className="tnum">{fmtCorto(modelo.desdeReal)} al {fmtCorto(modelo.hastaReal)}</span>
            {hoyFueraDeVentana && <IconBandera aria-label="Hoy queda fuera de las fechas visibles" className="gantt-ventana-aviso" />}
            <IconDesplegar aria-hidden="true" />
          </button>
        </Popover>
      )}

      {!enTelefono && controlEscala}

      {!readOnly && (
        <Popover
          placement="below"
          alignment="end"
          label="Acciones del cronograma"
          closeButtonLabel="Cerrar acciones"
          isOpen={accionesAbiertas}
          onOpenChange={setAccionesAbiertas}
          content={(
            <div className="gantt-opciones gantt-acciones-panel">
            {/* En el teléfono construir vive aquí: la barra cabe en una fila. */}
            {puedeConstruir && !construyendo && (
              <section className="gantt-acciones-construir" aria-label="Plan">
                <button type="button" className="btn-ghost" onClick={() => { setAccionesAbiertas(false); alternarConstruir(); }}>
                  <IconEditar aria-hidden="true" /> Construir
                </button>
              </section>
            )}
            {alcanceControlado === 'proyecto' && proyecto && !enTelefono && !esVentanaCronograma() && (
              <section aria-label="Ventana">
                <button type="button" className="btn-ghost" onClick={() => {
                  setAccionesAbiertas(false);
                  if (!abrirCronograma(proyecto.id)) toast({ body: AVISO_SIN_VENTANA, uniqueID: 'ventana-cronograma' });
                }}>
                  <IconVentana aria-hidden="true" /> Abrir en otra ventana
                </button>
              </section>
            )}
            {!readOnly && mostrarControlLineaBase && cambiosPendientesControl === 0 && (
              <section aria-label={confirmacionCartera ? 'Planes aprobados de los proyectos' : 'Plan aprobado del proyecto'}>
                <span className="gantt-opciones-titulo">Control</span>
                <button className="btn-ghost" onClick={fijarLineaBase}
                  disabled={confirmacionCartera ? true : Boolean(proyecto?.cronogramaBaseline)}
                  title={confirmacionCartera
                    ? 'Los planes aprobados ya coinciden con los cronogramas actuales'
                    : !proyecto?.cronogramaBaseline
                      ? 'Guardar las fechas actuales como referencia de control'
                      : 'Las fechas actuales ya coinciden con el plan confirmado'}>
                  <IconHistorial aria-hidden="true" />
                  {confirmacionCartera ? 'Planes confirmados' : !proyecto?.cronogramaBaseline ? 'Fijar plan aprobado' : 'Plan confirmado'}
                </button>
              </section>
            )}
            {!readOnly && (
              <section aria-label="Importar y exportar cronograma">
                <span className="gantt-opciones-titulo">Archivo</span>
                <button className="btn-ghost" onClick={() => setImportarCronograma(true)} title="Importar un cronograma de Excel y revisar los cambios antes de aplicarlos">
                  <IconImportar aria-hidden="true" /> Importar Excel
                </button>
                {puedeRevertirImportacion && <button className="btn-ghost" onClick={() => setConfirmarReversionImportacion(true)} title="Restaurar el cronograma anterior a la última importación">
                  <IconHistorial aria-hidden="true" /> Revertir última importación
                </button>}
                <button className="btn-ghost" onClick={() => setDescargando(true)} title="Una hoja por proyecto, para el equipo o para el cliente">
                  <IconExportar aria-hidden="true" /> Descargar PDF
                </button>
              </section>
            )}
            </div>
          )}
        >
          <button type="button" className="btn-ghost gantt-acciones-disparador" aria-label="Acciones del cronograma" title="Acciones: plan aprobado, importar y exportar">
            <IconMasAcciones aria-hidden="true" />
          </button>
        </Popover>
      )}

      </div>

      <span className="gantt-status-live sr-only" role="status">{mensajeLineaBase}</span>
      <span className="sr-only" id="gantt-keyboard-help">Flechas arriba y abajo recorren las actividades. Derecha e izquierda expanden y contraen. Enter abre el detalle.{readOnly ? '' : ' Alt y flechas ajustan fechas.'}</span>
    </section>
  );
  const enCabecera = enTelefono && alcance === 'proyecto' ? lugarControles : null;

  return (
    <div className="gantt-marco">
      {/* Barra de vista (nivel 5 del contrato): una sola fila. Izquierda, el
          nivel de detalle; centro, los filtros; derecha, ventana, escala y
          «Opciones», donde viven la leyenda, lo que se muestra, el plan
          inicial y los archivos. */}
      {/* Barra de vista (pedido del dueño: «botones y selectores realistas, con
          mejor estructura»). Izquierda: nivel de detalle y los filtros del día a
          día (proyecto, responsable y «Filtros», donde los sí o no son
          interruptores). Derecha: ir a hoy, fechas visibles, escala con nombre y
          «Acciones» (plan inicial y archivos). */}
      {enCabecera ? createPortal(barra, enCabecera) : barra}

      {construyendo ? (
        <section className="gantt-construir-guia" id="gantt-construir-ayuda" aria-label="Pasos para armar el cronograma" aria-live="polite">
          {/* Una sola línea según lo que se está haciendo: teclas al escribir, ratón si no. */}
          {ctor.porCerrar && ctor.sinAgregar.length > 0 ? (
            <span className="gantt-sin-agregar" role="alert">
              <b>{ctor.sinAgregar.length} sin agregar</b>
              <button type="button" className="btn-cta" onClick={ctor.agregarTodas}>{ctor.sinAgregar.length === 1 ? 'Agregar' : `Agregar las ${ctor.sinAgregar.length}`}</button>
              <button type="button" className="btn-ghost" onClick={ctor.salir}>Descartar</button>
              <button type="button" className="btn-quiet" onClick={ctor.seguir}>Seguir construyendo</button>
            </span>
          ) : ctor.escribiendo ? (<>
            <span><kbd>Enter</kbd> crea</span>
            <span><kbd>Tab</kbd> la vuelve micro</span>
            <span><kbd>↑</kbd><kbd>↓</kbd> eligen la macro o la fase en paralelo</span>
            <span><kbd>18 a 22 ene</kbd> fechas</span>
            <span><kbd>3d</kbd><kbd>2 sem</kbd> duración</span>
            <span><kbd>@nombre</kbd> responsable</span>
            <span><kbd>Esc</kbd> borra</span>
          </>) : (<>
            <span>Escribe en una fila <b>Nueva</b></span>
            <span>{conDedo ? 'Mantén el dedo y arrastra sobre los días para dibujar' : 'Arrastra sobre los días para dibujar'}</span>
            <span>Arrastra el punto de una barra hasta otra para unirlas</span>
            <span>Arrastra una fase para moverla entera</span>
          </>)}
        </section>
      ) : !readOnly && nivel !== 'semanas' && (
        <PistaPrimerUso id="cronograma">
          {/* Tres gestos en piezas, como la ayuda del plan (dueño, 3 oct). */}
          <span className="pista-glosario">
            {conDedo ? (<>
              <span><b>Tocar</b> una barra abre su detalle</span>
              <span><b>Mantener y arrastrar</b> mueve sus fechas</span>
            </>) : (<>
              <span><b>Clic</b> en una barra abre su detalle</span>
              <span><b>Arrastrar</b> mueve sus fechas</span>
              <span><b>Alt y flechas</b> también las mueven</span>
              <span><b>{esMac() ? 'Cmd' : 'Ctrl'}+Z</b> deshace</span>
            </>)}
            <span><b>Al soltar</b> se pide el motivo</span>
          </span>
        </PistaPrimerUso>
      )}
      <div className={`gantt-workspace ${detalleSeleccionado ? 'has-inspector' : ''} ${detalleSaliendo ? 'is-cerrando-detalle' : ''}`}
        onAnimationEnd={(e) => { if (e.animationName === 'ganttInspectorOut') terminarDetalle(); }}>
        {nivel === 'semanas' && (
          <RecorridoSemanas semanas={recorrido} hoy={hoy} persona={resp}
            variosProyectos={proyectosVisibles.length > 1} seleccion={seleccion}
            onAbrir={(hito, trigger) => seleccionarFila(hito, trigger)} />
        )}
        <div ref={scrollRef} className={`gantt-scroll ${nivel === 'semanas' ? 'is-oculto' : ''} ${drag ? 'is-arrastrando' : ''} ${zoom === 0 ? 'is-panorama' : ''} ${readOnly ? 'es-lectura' : ''} ${reservarScrollbarH ? 'has-hscroll' : ''} ${diaW < 28 ? 'is-dias-angostos' : ''}`}
          style={{ '--day-w': `${diaW}px` }}
          role="figure" tabIndex={0} aria-label="Cronograma desplazable horizontalmente" aria-describedby="gantt-keyboard-help"
          onKeyDown={desplazarCronograma}>
          <div className={`gantt ${construyendo ? 'es-construir' : ''} ${cambio.hay ? 'es-explicando' : ''} ${moviendo ? 'es-moviendo' : ''} ${cadena ? 'con-cadena' : ''}`.trim()} style={{ '--n-dias': dias.length, '--finde-offset': dias.length ? (parseISO(dias[0]).getDay() + 6) % 7 : 0 }}>
          <GanttDateHeader
            meses={meses}
            semanas={semanas}
            dias={dias}
            hoy={hoy}
            feriados={feriadosSetVisible}
            alcance={alcance}
            proyecto={proyecto}
            col={col}
            diaW={diaW}
            diaElegido={diaElegido}
            onElegirDia={setDiaElegido}
          />

          <Reacomodo pliegue={[...colapsadas].join()} raiz={ganttBodyRef} piezas=".gantt-row" />
          <div ref={ganttBodyRef} className="gantt-body">
            {conectores.length > 0 && <svg className={`gantt-dependencies ${construyendo ? 'es-editable' : ''} ${barraEnFoco && conectores.some((c) => c.origen === barraEnFoco || c.destino === barraEnFoco) ? 'has-resaltada' : ''}`.trim()} aria-hidden="true">
              <defs>
                {/* Punta estilizada y punto de origen, de tamaño fijo, en el color de cada tipo de vínculo. */}
                {[['gantt-arrow', ''], ['gantt-arrow-critical', 'is-critical'], ['gantt-arrow-resaltada', 'is-resaltada']].map(([id, clase]) => (
                  <marker key={id} id={id} className={clase} markerWidth="7" markerHeight="8" refX="6.5" refY="4" orient="auto" markerUnits="userSpaceOnUse">
                    <path d="M 0.5 0.75 L 6.5 4 L 0.5 7.25 L 1.9 4 Z" />
                  </marker>
                ))}
                {[['gantt-origen', ''], ['gantt-origen-critical', 'is-critical'], ['gantt-origen-resaltada', 'is-resaltada']].map(([id, clase]) => (
                  <marker key={id} id={id} className={clase} markerWidth="6" markerHeight="6" refX="3" refY="3" markerUnits="userSpaceOnUse">
                    <circle cx="3" cy="3" r="2" />
                  </marker>
                ))}
              </defs>
              {conectores.map((conector) => {
                const resaltada = Boolean(barraEnFoco) && (conector.origen === barraEnFoco || conector.destino === barraEnFoco);
                return <path key={conector.id} d={conector.d}
                  pathLength={conector.conflicto ? undefined : 1}
                  className={`${cadena?.has(conector.origen) && cadena.has(conector.destino) ? 'en-cadena' : ''} ${conector.critica ? 'is-critical' : ''} ${conector.conflicto ? 'is-conflict' : ''} ${conector.conflicto && !conector.atras && !mostrarRutaCritica ? 'is-suave' : ''} ${conector.atras ? 'is-atras' : ''} ${resaltada ? 'is-resaltada' : ''}`.trim()}
                  markerStart={`url(#${resaltada ? 'gantt-origen-resaltada' : conector.critica || conector.atras || (conector.conflicto && mostrarRutaCritica) ? 'gantt-origen-critical' : 'gantt-origen'})`}
                  markerEnd={`url(#${resaltada ? 'gantt-arrow-resaltada' : conector.critica || conector.atras || (conector.conflicto && mostrarRutaCritica) ? 'gantt-arrow-critical' : 'gantt-arrow'})`} />;
              })}
              {/* Construir: un clic sobre la flecha la quita (con Deshacer). */}
              {construyendo && conectores.map((conector) => <path key={`toque-${conector.id}`} d={conector.d}
                className="gantt-dependencia-toque" onClick={() => ctor.quitar(conector.destino)}>
                <title>Quitar este vínculo</title>
              </path>)}
            </svg>}
            {ctor.union && <svg className="gantt-union" aria-hidden="true">
              <path d={`M ${ctor.union.x1} ${ctor.union.y1} C ${ctor.union.x1 + 40} ${ctor.union.y1}, ${ctor.union.x2 - 40} ${ctor.union.y2}, ${ctor.union.x2} ${ctor.union.y2}`}
                className={ctor.union.destino ? (ctor.union.valido ? 'is-valido' : 'is-invalido') : ''} />
              <circle cx={ctor.union.x2} cy={ctor.union.y2} r="4" />
            </svg>}
            {filas.map((f) => {
              if (f.kind === 'creador') {
                const activa = Boolean(destinoCreador) && claveDestino(destinoCreador) === claveDestino(f.destino);
                return <GanttCreadorFila key={f.id} destino={f.destino} pColor={f.pColor} activo={activa}
                  texto={activa ? ctor.borrador.texto : ctor.guardados[claveDestino(f.destino)]?.texto ?? ''}
                  personas={ctor.personas} onElegirPersona={ctor.elegirPersona}
                  previa={activa ? previaCreador : null}
                  dibujando={ctor.dibujando}
                  enfocar={ctor.foco === claveDestino(f.destino)} onFocoAtendido={ctor.focoAtendido}
                  onActivar={() => ctor.activar(f.destino)} onEscribir={ctor.escribir}
                  onCrear={ctor.crear} onLimpiar={ctor.limpiar}
                  onTab={(atras) => tabEnCreador(f.destino, atras)}
                  onFlecha={(direccion) => flechaEnCreador(f.destino, direccion)}
                  onIniciarDibujo={ctor.iniciarDibujo} onEscribiendo={ctor.setEscribiendo} recortar={recortarAPeriodo} />;
              }
              if (f.kind === 'serie') {
                return <GanttSerieRow key={`serie-${f.proyectoId}-${f.id}`}
                  fila={f} col={col} hoy={hoy} rango={rangoVisible}
                  seleccionadaId={seleccion?.kind === 'micro' && seleccion.proyectoId === f.proyectoId ? seleccion.id : null}
                  onSeleccionar={(micro, trigger) => seleccionarFila({ kind: 'micro', id: micro.id, proyectoId: f.proyectoId }, trigger)} />;
              }
              if (f.kind === 'entregable') {
                return <GanttDeliverableRow key={`entregable-${f.proyectoId}-${f.id}`}
                  fila={f} col={col} totalDias={dias.length} hoy={hoy} rango={rangoVisible}
                  vinculada={Boolean(vinculo?.claves.includes(claveEntregable(f)))}
                  onResaltar={fechaDeEntrega(f) ? () => resaltarEntregables(f.fecha, [f]) : undefined}
                  onLiberar={liberarVinculo}
                  seleccionada={seleccion?.kind === 'entregable' && seleccion.id === f.id && seleccion.proyectoId === f.proyectoId}
                  onSeleccionar={(trigger) => seleccionarFila(f, trigger)} />;
              }
              if (f.kind === 'proyecto') {
                const cat = estadoCatalogo(data, f.p.estado);
                const plegado = colapsadas.has(`p:${f.id}`);
                const posProyecto = recortarAPeriodo(f.inicio, f.fin);
                const spanProyecto = posProyecto ? posProyecto.fin - posProyecto.ini + 1 : 0;
                const baseProyecto = analisisPorProyecto.get(f.id);
                const baseProyectoPos = baseProyecto?.inicio && baseProyecto?.fin
                  ? recortarAPeriodo(baseProyecto.inicio, baseProyecto.fin)
                  : null;
                const baseProyectoSpan = baseProyectoPos ? baseProyectoPos.fin - baseProyectoPos.ini + 1 : 0;
                return (
                  <div key={`p-${f.id}`} className="gantt-row is-proyecto" style={{ '--p-color': colorPintado(f.pColor) }}>
                    <div className="gantt-label">
                      <IconButton className={`gantt-toggle ${plegado ? 'is-closed' : ''}`}
                        label={`${plegado ? 'Expandir' : 'Contraer'} ${f.p.nombre}`} Icon={IconDesplegar}
                        aria-expanded={!plegado} onClick={() => alternarFila(`p:${f.id}`)} />
                      <span className="gantt-wbs tnum">{f.wbs}</span>
                      <IconoProyecto proyecto={f.p} size="estandar" />
                      <button className="gantt-label-proyecto" onClick={() => enfocarProyecto(f.id)}
                        title={`Abrir el cronograma detallado de ${f.p.nombre}`}>
                        {/* El estado va como texto en el subtítulo: como píldora al lado
                            le quitaba al nombre el ancho que necesita. */}
                        <strong>{f.p.nombre}</strong>
                        <small>{[
                          f.p.codigo,
                          cat && alcance === 'todos' ? cat.nombre : null,
                          `${f.actividades} ${f.actividades === 1 ? 'actividad' : 'actividades'}`,
                          f.entregables > 0 ? `${f.entregables} ${f.entregables === 1 ? (vistaDelEquipo ? 'producto' : 'entregable') : (vistaDelEquipo ? 'productos' : 'entregables')}` : null,
                        ].filter(Boolean).flatMap((parte, i) => [i ? ' ' : null, <span key={parte} className="gantt-dato">{parte}</span>])}</small>
                      </button>
                    </div>
                    <div className={`gantt-track ${mostrarRutaCritica && f.criticas ? 'has-critical-path' : ''} ${dibujoEnFila(f).className ?? ''}`} onPointerDown={dibujoEnFila(f).onPointerDown}>
                      {mostrarLineaBase && baseProyectoPos && (
                        <div className="gantt-baseline is-project" style={{ '--col': baseProyectoPos.ini, '--span': baseProyectoSpan }}
                          title={`Plan aprobado. Del ${fmtCorto(baseProyecto.inicio)} al ${fmtCorto(baseProyecto.fin)}`} />
                      )}
                      {posProyecto && <div className={`gantt-project-range ${mostrarRutaCritica && f.criticas ? 'is-critical' : ''}`} style={{ '--col': posProyecto.ini, '--span': spanProyecto }} title={`${f.p.nombre}. ${fmtCorto(f.inicio)} al ${fmtCorto(f.fin)}. ${f.avance}%${mostrarRutaCritica ? `. ${f.criticas} críticas` : ''}`}>
                        <i style={{ '--avance': `${f.avance}%` }} />{f.avance > 0 && <span className="tnum">{f.avance}%</span>}
                      </div>}
                      {recortarAPeriodo(f.p.deadline) && <div
                        className={`gantt-deadline en-fila ${f.p.deadline < hoy ? 'is-vencido' : ''}`}
                        style={{ '--col': col(f.p.deadline) }}
                        title={`Fecha final: ${fmtCorto(f.p.deadline)}`}
                      />}
                    </div>
                  </div>
                );
              }

              if (f.kind === 'etapa') {
                const plegado = colapsadas.has(`e:${f.proyectoId}:${f.id}`);
                // Vista Fases con identidad propia: banda por fase con su
                // rango real, avance agregado, conteo de contenido y los
                // entregables de la fase como rombos (mismo lenguaje visual).
                const ejecutiva = nivel === 'etapas';
                const rangoBanda = ejecutiva && f.rangoReal
                  ? f.rangoReal
                  : (f.inicio ? { inicio: f.inicio, fin: f.fin } : null);
                const posEtapaBase = rangoBanda ? recortarAPeriodo(rangoBanda.inicio, rangoBanda.fin) : null;
                const posEtapa = posEtapaBase && drag?.tipo === 'etapa' && drag.id === f.id
                  ? { ini: posEtapaBase.ini + drag.delta, fin: posEtapaBase.fin + (trasFase ? diffDays(f.fin, trasFase.fase.fin) : drag.delta) } : posEtapaBase;
                const spanEtapa = posEtapa ? posEtapa.fin - posEtapa.ini + 1 : 0;
                const baseEtapa = lineaBasePorActividad.get(claveCronograma(f.proyectoId, 'etapa', f.id));
                const baseEtapaPos = baseEtapa ? recortarAPeriodo(baseEtapa.inicio, baseEtapa.fin) : null;
                // Conteos lado a lado, sin «·»: cada uno en su pieza.
                const conteoFase = (f.macrosCount != null
                  ? [
                    f.macrosCount > 0 ? `${f.macrosCount} ${f.macrosCount === 1 ? 'macro' : 'macros'}` : null,
                    f.microsCount > 0 ? `${f.microsCount} ${f.microsCount === 1 ? 'micro' : 'micros'}` : null,
                    (f.entregablesFase?.length ?? 0) > 0 ? `${f.entregablesFase.length} ${f.entregablesFase.length === 1 ? (vistaDelEquipo ? 'producto' : 'entregable') : (vistaDelEquipo ? 'productos' : 'entregables')}` : null,
                  ]
                  : [`${f.actividades ?? 0} ${f.actividades === 1 ? 'actividad' : 'actividades'}`])
                  .filter(Boolean).flatMap((parte, i) => [i ? ' ' : null, <span key={parte} className="gantt-dato">{parte}</span>]);
                return (
                  <div key={`e-${f.proyectoId}-${f.id}`} className={`gantt-row is-etapa ${ejecutiva ? 'is-ejecutiva' : ''} ${mostrarRutaCritica && f.criticas ? 'has-critical-path' : ''} ${seleccion?.kind === 'etapa' && seleccion.id === f.id && seleccion.proyectoId === f.proyectoId ? 'is-selected' : ''}`} style={{ '--p-color': colorPintado(f.pColor) }}>
                    <div className="gantt-label">
                      <IconButton className={`gantt-toggle ${plegado ? 'is-closed' : ''}`}
                        label={`${plegado ? 'Expandir' : 'Contraer'} ${f.agrupador ? 'el grupo' : 'fase'} ${f.nombre}`} Icon={IconDesplegar}
                        aria-expanded={!plegado} onClick={() => alternarFila(`e:${f.proyectoId}:${f.id}`)} />
                      <span className="gantt-wbs tnum">{f.wbs}</span>
                      {ejecutiva ? (
                        <button className="gantt-label-text es-clic gantt-fase-resumen" data-gantt-inspector-trigger={`${f.kind}:${f.proyectoId}:${f.id}:label`} onClick={(event) => seleccionarFila(f, event.currentTarget)} title={`Ver detalle de ${f.nombre}`}>
                          <strong>{f.nombre}</strong>
                          <small className="tnum">{conteoFase}</small>
                        </button>
                      ) : f.agrupador ? (
                        // Grupo para ordenar lo que no tiene lugar: no es una
                        // fase, así que no abre detalle ni muestra avance.
                        <span className="gantt-label-text">{f.nombre}</span>
                      ) : (
                        <button className="gantt-label-text es-clic" data-gantt-inspector-trigger={`${f.kind}:${f.proyectoId}:${f.id}:label`} onClick={(event) => seleccionarFila(f, event.currentTarget)} title={`Ver detalle de ${f.nombre}`}>{f.nombre}</button>
                      )}
                      {f.agrupador
                        ? <span className="gantt-stage-meta tnum">{f.actividades} {f.actividades === 1 ? 'fila' : 'filas'}</span>
                        : <span className="gantt-stage-meta tnum" title={`${f.actividades ?? 0} ${f.actividades === 1 ? 'actividad' : 'actividades'}. ${f.avance ?? 0}% completado`}>{f.avance > 0 ? `${f.avance}%` : ''}</span>}
                    </div>
                    <div className={`gantt-track ${dibujoEnFila(f).className ?? ''}`.trim()} onPointerDown={dibujoEnFila(f).onPointerDown}>
                      {mostrarLineaBase && baseEtapaPos && <div className="gantt-baseline is-stage"
                        style={{ '--col': baseEtapaPos.ini, '--span': baseEtapaPos.fin - baseEtapaPos.ini + 1 }}
                        title={`Plan aprobado. Del ${fmtCorto(baseEtapa.inicio)} al ${fmtCorto(baseEtapa.fin)}`} />}
                      {posEtapa && <MarcaFuera ini={posEtapa.ini} fin={posEtapa.fin} inicio={rangoBanda.inicio} hasta={rangoBanda.fin} />}
                      {posEtapa && <div className={`gantt-pieza is-etapa ${drag?.tipo === 'etapa' && drag.id === f.id ? 'is-en-drag' : ''}`.trim()} style={{ '--col': posEtapa.ini, '--span': spanEtapa }}>
                        <div className={`gantt-barra is-etapa ${construyendo && !f.agrupador ? 'es-movible' : ''} ${mostrarRutaCritica && f.criticas ? 'is-critical' : ''}`} role="button" tabIndex={0} data-gantt-inspector-trigger={`${f.kind}:${f.proyectoId}:${f.id}:bar`}
                          onPointerDown={construyendo && !f.agrupador && !ejecutiva ? (event) => iniciarDrag(event, f, 'mover') : undefined}
                          onClick={construyendo ? undefined : (event) => seleccionarFila(f, event.currentTarget)} onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); seleccionarFila(f, event.currentTarget); }
                          }} title={`${f.nombre}. ${fmtCorto(rangoBanda.inicio)} al ${fmtCorto(rangoBanda.fin)}${ejecutiva && f.rangoReal ? '. rango real de la fase' : ''}. ${f.avance ?? 0}%. clic para ver detalle`}>
                          <i style={{ '--avance': `${f.avance ?? 0}%` }} />
                          {ejecutiva && f.avance > 0 && <span className="gantt-fase-avance tnum" aria-hidden="true">{f.avance}%</span>}
                        </div>
                        {drag?.tipo === 'etapa' && drag.id === f.id && (
                          <span ref={(el) => dejarALaVista(el, posEtapa.ini * diaW)} className="gantt-drag-hint tnum">
                            {enTramo(trasFase?.fase ?? f)}
                            {drag.delta !== 0 && `, ${contar(Math.abs(drag.delta), 'día', 'días')} ${drag.delta > 0 ? 'después' : 'antes'}`}
                          </span>
                        )}
                      </div>}
                      {ejecutiva && (f.entregablesFase ?? []).map((entregable) => {
                        if (!fechaDeEntrega(entregable) || !recortarAPeriodo(entregable.fecha)) return null;
                        const vencidoFase = entregableVencido(entregable, hoy);
                        const estadoFase = vencidoFase ? 'Vencido' : estadoEntregableDicho(entregable);
                        const resaltarFase = () => resaltarEntregables(entregable.fecha, [{
                          ...entregable, proyectoId: f.proyectoId, proyectoCodigo: f.proyectoCodigo, pColor: f.pColor,
                        }]);
                        return (
                          <button key={`fase-ent-${entregable.id}`} type="button"
                            className={`gantt-fase-rombo ${vinculo?.claves.includes(`${f.proyectoId}:${entregable.id}`) ? 'is-linked' : ''}`}
                            style={{ '--col': col(entregable.fecha) }}
                            title={`${entregable.nombre}. ${fmtCorto(entregable.fecha)}. ${estadoFase}`}
                            aria-label={`Abrir entregable ${entregable.nombre} de la fase ${f.nombre}. ${estadoFase}. Fecha ${fmtCorto(entregable.fecha)}`}
                            onMouseEnter={resaltarFase}
                            onMouseLeave={liberarVinculo}
                            onFocus={resaltarFase}
                            onBlur={liberarVinculo}
                            onClick={() => onAbrirEntregables?.(f.proyectoId, entregable.id)}>
                            <i className={`gantt-rombo ${vencidoFase ? 'is-vencido' : ''}`} data-estado={entregable.estado} aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const pos = f.inicio ? posicion(f) : null;
              const span = pos ? pos.fin - pos.ini + 1 : 0;
              const quedara = drag?.id === f.id && pos ? comoQuedara(f) : null;
              const sombra = quedara && recortarAPeriodo(quedara.inicio, quedara.fin);
              // Un evento (macro de un día) es un rombo: su nombre va al costado.
              const evento = f.kind === 'macro' && esEvento(f);
              // Desde el 18 dic el nombre de la actividad vive solo en la columna
              // de nombres; junto a la barra va quién la hace (avatar y nombre),
              // así nada se repite tres veces en la misma fila.
              const layoutEtiqueta = 'fuera';
              // La barra prueba una línea, luego dos; si el texto aún desborda, sale al costado.
              const etiquetaDentro = layoutEtiqueta !== 'fuera';
              const dosLineas = f.kind === 'macro' && etiquetaDentro && layoutEtiqueta === 'dos-lineas';
              // Con el filtro en una sola persona, su nombre no se repite en cada barra.
              const quienes = responsablesDeActividad(f);
              const r = quienes.length === 1 && quienes[0] === responsableFiltro ? null : personasJuntas(quienes.map(resp));
              const enDrag = drag?.id === f.id;
              const estadoFila = estadoDeActividad(f, { fin: f.fin, hoy });
              // Lo que crecería la macro con la micro que se está escribiendo.
              const alarga = f.kind === 'macro' && previaCreador?.alarga?.macroId === f.id ? previaCreador.alarga : null;
              const alargaEsta = alarga && recortarAPeriodo(addDays(alarga.desde, 1), alarga.fin);
              const fueraDeFecha = estadoFila.clave === 'vencida';
              const enEspera = estadoFila.tono === 'espera';
              const baseItem = lineaBasePorActividad.get(claveCronograma(f.proyectoId, f.kind, f.id));
              // Mientras se explica un cambio, el contorno es el de donde estaba.
              const clave = claveActividadCronograma(f.kind, f.id);
              const posible = enDrag ? null : porMoverse.get(clave);
              const estaba = enDrag ? cambio.estaban.get(clave) ?? f : posible ?? cambio.estaban.get(clave) ?? (comparando ? cambiosDesde.get(clave)?.antes : null);
              const previa = estaba ?? (mostrarLineaBase ? baseItem : null);
              const basePos = previa ? recortarAPeriodo(previa.inicio, previa.fin) : null;
              const probable = !drag && pos ? probables.get(clave) ?? null : null;
              const colProbable = probable ? recortarAPeriodo(probable.fin)?.ini ?? pos.fin : pos?.fin;
              const variacionBase = baseItem?.existeAhora && baseItem.variacionFin !== 0
                ? `${baseItem.variacionFin > 0 ? '+' : '−'}${Math.abs(baseItem.variacionFin)} d`
                : '';
              const diasVariacion = Math.abs(baseItem?.variacionFin ?? 0);
              const textoVariacion = baseItem?.existeAhora && baseItem.variacionFin !== 0
                ? `${diasVariacion} ${diasVariacion === 1 ? 'día' : 'días'} ${baseItem.variacionFin > 0 ? 'después' : 'antes'} del plan aprobado`
                : '';
              const criticidad = rutaCriticaPorProyecto.get(f.proyectoId)?.items
                .get(claveActividadCronograma(f.kind, f.id));
              const holguraTexto = criticidad?.holgura == null
                ? 'Sin cálculo'
                : criticidad.holgura <= 0
                  ? `${criticidad.holgura} d`
                  : `+${criticidad.holgura} d`;
              const detalleHolgura = criticidad?.holgura == null
                ? 'Hay una dependencia que no es válida o que se repite en círculo'
                : `${criticidad.holgura} ${Math.abs(criticidad.holgura) === 1 ? 'día' : 'días'} disponibles antes de comprometer la fecha final`;
              const fechas = pos
                ? `${fmtCorto(dias[Math.max(0, Math.min(pos.ini, dias.length - 1))])} a ${fmtCorto(dias[Math.max(0, Math.min(pos.fin, dias.length - 1))])}`
                : '';
              // Lo interno (lo que agrega el equipo sobre el cronograma oficial)
              // se distingue por su borde punteado, solo si hay uno oficial.
              const interna = conCronogramaOficial.has(f.proyectoId)
                && !esOficial(f, { proyecto: data.proyectos.find((p) => p.id === f.proyectoId), kind: f.kind });
              // Avance real (tanda 7): lo hecho de sus pasos o, en una macro, de
              // sus micros. Solo se dibuja a medio camino: hecha ya se ve hecha.
              const avanceReal = evento ? null : avanceDeActividad(f, f.kind, { data });
              const avanceBarra = avanceParaBarra(avanceReal);
              // Qué paso es la micro (borrador, revisión…) y si espera a algo
              // que termina después que ella (dependencia hacia atrás).
              const paso = f.kind === 'micro' ? tipoDeMicro(f.nombre) : null;
              const claveAtras = rutaCriticaPorProyecto.get(f.proyectoId)?.atras?.get(claveActividadCronograma(f.kind, f.id));
              const textoAtras = claveAtras ? `Espera a "${nombreDeClave(f.proyectoId, claveAtras)}", que termina después` : '';

              // Con las actividades de una sola persona, la anterior de otra no
              // está a la vista: se dice a quién se espera al inicio de la barra.
              const antes = responsableFiltro !== 'todos' && pos && !construyendo && !enDrag ? antesYDespues(data, clave).antes : null;
              const personaAlLado = etiquetaAlIzquierda(pos ?? { ini: 0, fin: colProbable }, modelo.dias.length, diaW, `    ${r?.corto ?? ''}`, inicioVisible);
              const personaTrasTramo = Boolean(r) && colProbable > (pos?.fin ?? 0)
                && (dias.length - 1 - colProbable) * diaW > 128 + (r.corto?.length ?? 0) * 7 + 40;
              return (
                <div key={`${f.kind}-${f.id}`}
                  className={`gantt-row is-${f.kind} ${f.marcas ? 'es-simple' : ''} ${dosLineas ? 'es-dos-lineas' : ''} ${fueraDeFecha ? 'is-atrasada' : ''} ${mostrarRutaCritica && criticidad?.critica ? 'is-critical' : ''} ${mostrarRutaCritica && criticidad?.ajustada ? 'is-tight' : ''} ${mostrarRutaCritica && criticidad?.conflicto ? 'has-dependency-conflict' : ''} ${f.kind === 'macro' && vinculo?.macros.includes(`${f.proyectoId}:${f.id}`) ? 'is-linked-producer' : ''} ${seleccion?.kind === f.kind && seleccion.id === f.id && seleccion.proyectoId === f.proyectoId ? 'is-selected' : ''} ${cadena?.has(clave) ? 'en-cadena' : ''}`}
                  style={{ '--p-color': colorPintado(f.pColor) }}>
                  <div className="gantt-label">
                    {f.marcas?.length ? (
                      <IconButton className={`gantt-toggle ${f.microsAbiertas ? '' : 'is-closed'}`.trim()}
                        label={`${f.microsAbiertas ? 'Ocultar' : 'Ver'} las micros de ${f.nombre}`} Icon={IconDesplegar}
                        aria-expanded={f.microsAbiertas} onClick={() => alternarFila(`abrir:${f.proyectoId}:${f.id}`)} />
                    ) : <span className="gantt-indent" aria-hidden="true" />}
                    {!f.marcas && <span className="gantt-wbs tnum">{f.wbs}</span>}
                    <i className={`gantt-status estado-${f.estado}`} role="img"
                      aria-label={estadoFila.texto} title={estadoFila.texto} />
                    <button className="gantt-label-text es-clic"
                      data-gantt-inspector-trigger={`${f.kind}:${f.proyectoId}:${f.id}:label`}
                      onClick={(event) => seleccionarFila(f, event.currentTarget)}
                      title={`Ver detalle de ${f.nombre}`}>
                      {paso && <IconoPaso tipo={paso} className="gantt-paso" />}
                      {f.nombre}
                    </button>
                    {textoAtras && (
                      <span className="gantt-atras" role="img" aria-label={textoAtras} title={textoAtras}>
                        <IconDependenciaAtras aria-hidden="true" />
                      </span>
                    )}
                    {fueraDeFecha && <IconBandera className="gantt-alerta" aria-hidden="true" />}
                    {enEspera && <span className="gantt-espera" title={estadoFila.texto} data-tarde={estadoFila.clave === 'sin-respuesta' || undefined}><IconEstadoEspera aria-hidden="true" /></span>}
                    {variacionBase && <span className={`gantt-variance ${baseItem.variacionFin > 0 ? 'is-late' : 'is-early'} tnum`} title={textoVariacion}>{variacionBase}</span>}
                    {mostrarRutaCritica && criticidad && <span className={`gantt-slack ${criticidad.critica ? 'is-critical' : criticidad.ajustada ? 'is-tight' : ''} tnum`} title={detalleHolgura}>{holguraTexto}</span>}
                  </div>
                  <div className={`gantt-track ${dibujoEnFila(f).className ?? ''}`.trim()} onPointerDown={dibujoEnFila(f).onPointerDown}>
                    {enDrag && ocupados && [...ocupados.keys()].map((dia) => {
                      const donde = recortarAPeriodo(dia, dia);
                      return donde && <i key={dia} className="gantt-dia-ocupado" style={{ '--col': donde.ini }} aria-hidden="true" />;
                    })}
                    {basePos && (
                      <div key={estaba ? 'estaba' : 'base'} className={`gantt-baseline is-${f.kind} ${estaba ? 'es-donde-estaba' : ''}`.trim()}
                        style={{ '--col': basePos.ini, '--span': basePos.fin - basePos.ini + 1 }}
                        title={`${estaba ? 'Antes' : 'Plan aprobado'}. Del ${fmtCorto(previa.inicio)} al ${fmtCorto(previa.fin)}`} />
                    )}
                    {sombra && <div className={`gantt-sombra is-${f.kind} ${evento ? 'es-evento' : ''}`.trim()} style={{ '--col': sombra.ini, '--span': sombra.fin - sombra.ini + 1 }} aria-hidden="true" />}
                    {pos && <MarcaFuera ini={pos.ini} fin={Math.max(pos.fin, colProbable)} inicio={f.inicio} hasta={f.fin} />}
                    {alargaEsta && <div className="gantt-se-alarga" style={{ '--col': alargaEsta.ini, '--span': alargaEsta.fin - alargaEsta.ini + 1 }} aria-hidden="true" />}
                    {pos && (
                      <div
                        className={`gantt-pieza is-${f.kind} ${evento ? 'es-evento' : ''} ${ajustando === claveActividadCronograma(f.kind, f.id) ? 'is-ajustando' : ''} ${enDrag ? 'is-en-drag' : ''} ${posible ? 'es-posible' : ''} ${ctor.recientes.has(claveActividadCronograma(f.kind, f.id)) ? 'is-reciente' : ''} ${ctor.union?.destino === claveActividadCronograma(f.kind, f.id) ? (ctor.union.valido ? 'is-destino-union' : 'is-destino-invalido') : ''}`}
                        style={{ '--col': pos.ini, '--span': span, '--queda-col': sombra?.ini, '--queda-span': sombra ? sombra.fin - sombra.ini + 1 : undefined }}
                        data-gantt-actividad={claveActividadCronograma(f.kind, f.id)}
                        onPointerEnter={() => setBarraEnFoco(claveActividadCronograma(f.kind, f.id))}
                        onPointerLeave={() => setBarraEnFoco(null)}
                        ref={(element) => {
                          const key = claveActividadCronograma(f.kind, f.id);
                          if (element) barrasRef.current.set(key, element);
                          else barrasRef.current.delete(key);
                        }}
                      >
                        {/* Las asas van al lado de la barra, no dentro: un botón no puede
                            contener otros botones (lectores de pantalla las perdían). */}
                        <div className="gantt-barra-marco">
                        <div
                          className={`gantt-barra is-${f.kind} ${evento ? 'es-evento' : ''} ${f.kind === 'micro' && !etiquetaDentro ? 'es-corta' : ''} ${interna ? 'es-interna' : ''} estado-${f.estado ?? 'na'} ${fueraDeFecha ? 'is-atrasada' : ''} ${mostrarRutaCritica && criticidad?.critica ? 'is-critical' : ''} ${mostrarRutaCritica && criticidad?.ajustada ? 'is-tight' : ''}`}
                          role="button"
                          tabIndex={0}
                          data-destacable={`${f.kind}:${f.id}`}
                          data-gantt-inspector-trigger={`${f.kind}:${f.proyectoId}:${f.id}:bar`}
                          aria-label={`${f.nombre}.${paso ? ` ${paso.etiqueta}.` : ''}${textoAtras ? ` ${textoAtras}.` : ''}${evento ? ' Evento de un día.' : ''}${interna ? ' Interna.' : ''} ${ESTADO_LABEL[f.estado] ?? f.estado}.${avanceBarra !== null ? ` ${avanceBarra}% hecho.` : ''} ${fechas}${r ? `. ${r.nombre}` : ''}${fueraDeFecha || enEspera ? `. ${estadoFila.texto}` : ''}${textoVariacion ? `. ${textoVariacion}` : ''}${mostrarRutaCritica && criticidad ? `. ${detalleHolgura}` : ''}. Enter para abrir el detalle${readOnly ? '' : '. Alt más flechas para mover'}`}
                          title={`${f.nombre}. ${fechas}${avanceBarra !== null ? `. ${avanceBarra}% hecho` : ''}${fueraDeFecha || enEspera ? `. ${estadoFila.texto}` : ''}. Clic para ver detalle`}
                          aria-keyshortcuts={readOnly ? 'Enter' : 'Enter Alt+ArrowLeft Alt+ArrowRight Alt+Shift+ArrowLeft Alt+Shift+ArrowRight'}
                          onPointerDown={(e) => iniciarDrag(e, f, 'mover')}
                          onKeyDown={(e) => {
                            if (ctor.teclaEnBarra(e, f)) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              seleccionarFila(f, e.currentTarget);
                            } else if (!readOnly && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
                              e.preventDefault();
                              confirmarDrag(f, 'mover', (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 7 : 1), { conFlechas: true });
                            }
                          }}
                        >
                          {avanceBarra !== null && <i className="gantt-barra-avance" style={{ '--avance': `${avanceBarra}%` }} aria-hidden="true" />}
                          {paso && <IconoPaso tipo={paso} className="gantt-barra-paso" oculto />}
                          {/* Nivel «Macros»: cada micro es una marca en su último día;
                              la que lleva entregable es un rombo. */}
                          {f.marcas?.map((marca) => {
                            const dia = Math.min(Math.max(col(marca.fin), pos.ini), pos.fin);
                            return (
                              <i key={marca.id}
                                className={`gantt-marca ${marca.entregable ? 'es-entrega' : ''} estado-${marca.estado ?? 'pendiente'}`.trim()}
                                style={{ '--x': `${((dia - pos.ini + 0.5) / span) * 100}%` }}
                                title={`${marca.entregable ? `Entrega: ${marca.entregable.nombre}` : marca.nombre}. ${fmtCorto(marca.fin)}`}
                                aria-hidden="true" />
                            );
                          })}
                        </div>
                          {!readOnly && f.kind === 'macro' && !evento && (construyendo || ajustando === claveActividadCronograma(f.kind, f.id)) && (
                            <span className="gantt-asa is-izq"
                              role="button" tabIndex={0} aria-label={`Cambiar inicio de ${f.nombre}. Flechas para ajustar un día`}
                              onKeyDown={(e) => {
                                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                                e.preventDefault(); e.stopPropagation();
                                confirmarDrag(f, 'izq', (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 7 : 1), { conFlechas: true });
                              }}
                              onPointerDown={(e) => iniciarDrag(e, f, 'izq')} />
                          )}
                          {!readOnly && !evento && (construyendo || ajustando === claveActividadCronograma(f.kind, f.id)) && <span className="gantt-asa is-der"
                            role="button" tabIndex={0}
                            aria-label={`Cambiar duración de ${f.nombre}. Flechas para ajustar ${f.kind === 'micro' ? 'entre uno y cuatro días' : 'un día'}`}
                            onKeyDown={(e) => {
                              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                              e.preventDefault(); e.stopPropagation();
                              confirmarDrag(f, 'der', (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey && f.kind === 'macro' ? 7 : 1), { conFlechas: true });
                            }}
                            onPointerDown={(e) => iniciarDrag(e, f, 'der')} />}
                        </div>
                        {antes && !antes.responsableIds.includes(responsableFiltro) && !personaAlLado && pos.ini * diaW > 40 && !evento && (
                          <EsperaA persona={personasJuntas(antes.responsableIds.map(resp))} antes={antes} alAbrir={(trigger) => seleccionarFila(f, trigger)} />
                        )}
                        {!etiquetaDentro && (
                          <span className={`gantt-barra-texto-fuera ${personaAlLado || (colProbable > pos.fin && !personaTrasTramo) ? 'al-izquierda' : ''}`.trim()} aria-hidden="true">
                            {posible && <span className="gantt-fecha-nueva tnum">{enTramo(posible.ahora)}</span>}
                            {r && !personaTrasTramo && <PersonaGantt persona={r} />}
                          </span>
                        )}
                        <TramoProbable aviso={probable} largo={colProbable - pos.fin} corto={(dias.length - 1 - colProbable) * diaW < 128}
                          nombre={f.nombre} alAbrir={(trigger) => seleccionarFila(f, trigger)}>
                          {personaTrasTramo && <span aria-hidden="true"><PersonaGantt persona={r} /></span>}
                        </TramoProbable>
                        {enDrag && <span ref={(el) => dejarALaVista(el, pos.ini * diaW + corridaRef.current)} className="gantt-drag-hint tnum">{enTramo(quedara)}{enElMaximo(f) ? `, máximo ${MAX_DIAS_MICRO} días` : cuantoSeMueve(f)}{cruceEnDrag(f)}</span>}
                        {/* Construir: el punto se arrastra hasta otra barra, que irá después de esta. */}
                        {construyendo && <span className="gantt-unir" aria-hidden="true"
                          title="Arrastra hasta otra barra: esa irá después de esta"
                          onPointerDown={(e) => ctor.iniciarUnion(e, { kind: f.kind, id: f.id })} />}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="gantt-fill" aria-hidden="true">
              <div className="gantt-label" />
              <div className="gantt-track" />
            </div>
            {franjasFeriado.map((franja) => (
              <div key={franja.fecha} className="gantt-feriado-col" style={{ '--col': franja.col, '--span': franja.span }} aria-hidden="true" />
            ))}
            {/* Día elegido en la cabecera (dueño, 21 dic: «como en la vista de árbol»). */}
            {diaElegido && diaElegido >= modelo.desdeReal && diaElegido <= modelo.hastaReal && (
              <div className="gantt-dia-franja" style={{ '--col': col(diaElegido) }} aria-hidden="true" />
            )}
            {idxHoy !== null && (
              <div className="gantt-hoy-linea" style={{ '--col': idxHoy }} aria-hidden="true" />
            )}
            {vinculo && vinculo.fecha >= modelo.desdeReal && vinculo.fecha <= modelo.hastaReal && (
              <div className="gantt-vinculo-linea" style={{ '--col': col(vinculo.fecha) }} aria-hidden="true" />
            )}
          </div>
          {(cintaCompromisos.length > 0 || ventanasRevision.length > 0) && (
            <div className="gantt-ribbon" role="group"
              aria-label={`Entregas: ${totalCompromisos} ${totalCompromisos === 1 ? (vistaDelEquipo ? 'producto' : 'entregable') : (vistaDelEquipo ? 'productos' : 'entregables')} en la ventana visible`}>
              <div className="gantt-label gantt-ribbon-label">
                {/* «Compromiso» queda para lo acordado en notas (1 oct). */}
                <span className="micro-label">Entregas</span>
                <span className="gantt-ribbon-count tnum" aria-hidden="true">{totalCompromisos}</span>
              </div>
              <div className="gantt-track gantt-ribbon-track">
                {ventanasRevision.map((v) => (
                  <span key={`revision-${v.proyectoId}-${v.entregableId}`} className="gantt-ventana-revision"
                    style={{ '--col': v.ini, '--span': v.span, '--p-color': colorPintado(v.color ?? undefined) }}
                    title={`Revisión de "${v.nombre}" del ${fmtCorto(v.desde)} al ${fmtCorto(v.hasta)}, antes de la entrega al cliente`}
                    aria-hidden="true" />
                ))}
                {cintaCompromisos.map(({ fecha, items }) => {
                  const vencido = items.some((item) => entregableVencido(item, hoy));
                  const estadoCinta = estadoGrupoCinta(items);
                  const principal = items.find((item) => !entregableCerrado(item)) ?? items[0];
                  const detalle = items.map((item) => `${item.nombre}. ${item.proyectoCodigo}. ${estadoEntregableDicho(item)}${item.revisionDesde ? `. Entrega al cliente. Revisión desde el ${fmtCorto(item.revisionDesde)}` : ''}`).join('. ');
                  const lectura = vencido ? 'Vencido' : ESTADO_ENTREGABLE_LABEL[estadoCinta] ?? estadoCinta;
                  const etiqueta = `${items.length === 1 ? (vistaDelEquipo ? 'Producto' : 'Entregable') : `${items.length} ${vistaDelEquipo ? 'productos' : 'entregables'}`} el ${fmtLargo(fecha)}: ${detalle}. ${lectura}`;
                  const rombo = <i className={`gantt-rombo ${vencido ? 'is-vencido' : ''}`} data-estado={estadoCinta} aria-hidden="true" />;
                  return (
                    <span key={fecha}
                      className={`gantt-ribbon-slot ${vinculo?.fecha === fecha ? 'is-linked' : ''}`}
                      style={{ '--col': col(fecha), '--p-color': colorPintado(items.length === 1 ? principal.pColor : undefined) }}
                      onMouseEnter={() => resaltarEntregables(fecha, items)}
                      onMouseLeave={liberarVinculo}
                      onFocus={() => resaltarEntregables(fecha, items)}
                      onBlur={liberarVinculo}>
                      {items.length === 1 ? (
                        <button type="button"
                          className="gantt-ribbon-mark"
                          title={`${fmtCorto(fecha)}. ${lectura}. ${detalle}`}
                          aria-label={`${etiqueta}. Clic para abrir en Entregables`}
                          onClick={() => onAbrirEntregables?.(principal.proyectoId, principal.id)}>
                          {rombo}
                        </button>
                      ) : (
                        <DropdownMenu
                          placement="above"
                          className="app-dropdown-menu is-above"
                          button={{
                            label: `${etiqueta}. Abrir el menú para elegir cuál abrir en Entregables`,
                            icon: <>{rombo}<span className="gantt-ribbon-badge es-veces tnum" aria-hidden="true">×{items.length}</span></>,
                            variant: 'ghost',
                            size: 'sm',
                            className: 'gantt-ribbon-mark is-grupo',
                            isIconOnly: true,
                          }}
                          hasChevron={false}
                          menuWidth="var(--popover-menu-width)"
                          items={items.map((item) => ({
                            label: `${item.nombre}. ${item.proyectoCodigo}. ${estadoEntregableDicho(item)}`,
                            onClick: () => onAbrirEntregables?.(item.proyectoId, item.id),
                          }))}
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        </div>
        {detalleSeleccionado?.kind === 'entregable' ? (
          <GanttEntregableInspector
            entregable={proyectoSeleccionado?.entregables?.find((item) => item.id === detalleSeleccionado.id) ?? null}
            proyecto={proyectoSeleccionado}
            macros={data.macros.filter((item) => item.proyectoId === detalleSeleccionado.proyectoId)}
            micros={data.micros.filter((item) => item.proyectoId === detalleSeleccionado.proyectoId)}
            responsables={data.responsables}
            bitacora={data.bitacora ?? []}
            conOrigen={conCronogramaOficial.has(detalleSeleccionado.proyectoId)}
            hoy={hoy}
            readOnly={readOnly}
            onCerrar={cerrarInspector}
            onVerEnLista={() => onAbrirEntregables?.(detalleSeleccionado.proyectoId, detalleSeleccionado.id)}
            onEditar={() => onAbrirEntregables?.(detalleSeleccionado.proyectoId, detalleSeleccionado.id, { editar: true })}
          />
        ) : <GanttInspector
          readOnly={readOnly}
          paraElEquipo={vistaDelEquipo} personaId={personaEquipo} conDedo={conDedo} conProyecto={alcance !== 'proyecto'}
          cambioReciente={comparando && claveDetalle ? cambiosDesde.get(claveDetalle) : null}
          tuTarea={vistaDelEquipo && accionDelEquipo && claveDetalle ? tareaDelEquipo(data, personaEquipo, claveDetalle, hoy) : null}
          avisos={claveDetalle && (probables.has(claveDetalle) || choques.has(claveDetalle)) ? (
            <AvisosDeActividad probable={probables.get(claveDetalle)} choque={choques.get(claveDetalle)}
              alMover={(ahora) => proponer({ kind: detalleSeleccionado.kind, id: detalleSeleccionado.id, ahora })}
              alDejar={(aviso) => aplicarConDeshacer({
                toast, mutate, uniqueID: 'gantt-aviso',
                cambio: mut.dejarAvisoDelCronograma({ kind: detalleSeleccionado.kind, id: detalleSeleccionado.id, aviso, hoy }),
                mensaje: aviso === 'fecha' ? `"${detalleSeleccionado.nombre}" conserva su fecha` : 'Vínculo revisado',
              })}
              alCambiarVinculo={() => (detalleSeleccionado.kind === 'macro' ? editarMacro : editarMicro)(detalleSeleccionado)}
              alQuitarVinculo={() => ctor.quitar(claveDetalle)}
              siguiente={siguienteChoque} />
          ) : null}
          conOrigen={Boolean(detalleSeleccionado && conCronogramaOficial.has(detalleSeleccionado.proyectoId))}
          bitacora={data.bitacora}
          feriados={feriadosSet(data)}
          detalle={detalleSeleccionado}
          proyecto={proyectoSeleccionado}
          quienes={responsablesDeActividad(detalleSeleccionado).map(resp).filter(Boolean)}
          responsables={data.responsables}
          actividadOriginal={detalleSeleccionado && detalleSeleccionado.kind !== 'etapa'
            ? (detalleSeleccionado.kind === 'macro' ? data.macros : data.micros).find((item) => item.id === detalleSeleccionado.id) ?? null
            : null}
          opcionesResponsables={opcionesResponsables}
          onAsignarResponsable={readOnly ? undefined : (personaId) => {
            if (!detalleSeleccionado || !['macro', 'micro'].includes(detalleSeleccionado.kind)) return;
            proponer({ kind: detalleSeleccionado.kind, id: detalleSeleccionado.id, ahora: { quienes: [personaId] } });
          }}
          criticidad={criticidadSeleccionada}
          lineaBase={lineaBaseSeleccionada}
          orden={claveDetalle ? antesYDespues(data, claveDetalle) : null}
          antesProbable={probableDetalle?.motivo === 'predecesora' && probableDetalle.causa.clave === probableDetalle.antes.clave ? probableDetalle.antes.fin : null}
          importacion={detalleSeleccionado?.importSource?.importId
            ? proyectoSeleccionado?.cronogramaImportaciones?.find((item) => item.id === detalleSeleccionado.importSource.importId)
            : null}
          entregables={detalleSeleccionado?.kind === 'macro' ? detalleSeleccionado.entregables ?? [] : []}
          onCerrar={cerrarInspector}
          ajustandoFechas={Boolean(detalleSeleccionado) && ajustando === claveActividadCronograma(detalleSeleccionado.kind, detalleSeleccionado.id)}
          onAjustarFechas={readOnly || !detalleSeleccionado || !['macro', 'micro'].includes(detalleSeleccionado.kind) || esEvento(detalleSeleccionado)
            ? undefined
            : () => {
              const clave = claveActividadCronograma(detalleSeleccionado.kind, detalleSeleccionado.id);
              const activar = ajustando !== clave;
              setAjustando(activar ? clave : null);
              // En el teléfono el detalle tapa el cronograma: se cierra para que
              // las asas queden a la vista (hallazgo de Codex en el PR 335).
              if (activar && enTelefono) cerrarInspector();
            }}
          onEditar={readOnly ? undefined : () => {
            if (!detalleSeleccionado) return;
            if (detalleSeleccionado.kind === 'etapa') editarEtapa(detalleSeleccionado);
            else if (detalleSeleccionado.kind === 'macro') editarMacro(detalleSeleccionado);
            else editarMicro(detalleSeleccionado);
          }}
          onConfirmarRealizada={readOnly ? undefined : realizacion.confirmar}
          onReabrirRealizada={readOnly ? undefined : realizacion.reabrir}
          onCambiarEstado={readOnly ? undefined : realizacion.cambiarEstado}
          onLlegoRespuesta={() => anotarLlegada({ toast, mutate, data, kind: detalleSeleccionado.kind, id: detalleSeleccionado.id })}
          onAbrirProyecto={() => {
            if (!proyectoSeleccionado) return;
            // Va al Plan de trabajo de ese proyecto con la actividad del
            // detalle, para señalarla. Sin ese enlace, al menos abre el proyecto.
            const actividad = ['macro', 'micro'].includes(detalleSeleccionado?.kind) ? `${detalleSeleccionado.kind}:${detalleSeleccionado.id}` : null;
            if (onIrAFicha) onIrAFicha(actividad, proyectoSeleccionado.id);
            else onSeleccionarProyecto?.(proyectoSeleccionado.id);
          }}
          onAbrirEntregable={(entregableId) => proyectoSeleccionado && onAbrirEntregables?.(proyectoSeleccionado.id, entregableId)}
        />}
      </div>
      {aire > 0 && <div aria-hidden="true" style={{ height: aire }} />}
      {descargando && (
        <DescargarCronograma
          data={guardada}
          proyectos={proyectosVisibles}
          filtros={{ responsableId: responsableFiltro, soloFueraDeFecha, incluirHechas: !ocultarHechas }}
          hoy={hoy}
          onClose={() => setDescargando(false)}
        />
      )}
      {!readOnly && importarCronograma && <ScheduleImportDialog data={guardada} defaultProjectId={proyecto?.id}
        onClose={() => setImportarCronograma(false)} onApplied={aplicarCronogramaImportado} />}
      {!readOnly && (
        <GanttScheduleDialogs
          data={guardada}
          form={formTemporal}
          onMover={proponer}
          onChange={setFormTemporal}
          onClose={() => setFormTemporal(null)}
          mutate={mutate}
        />
      )}
      {cambio.hay && (
        <ExplicarCambio key={cambio.borrador.vez} borrador={cambio.borrador} data={guardada} mutate={mutate} taller={cambio.taller} movidas={cambio.movidas} hoy={cambio.hoy} reunion={reunion} seVa={cambio.seVa} llama={llamaDecision}
          anclaDe={cajaDeBarra} porTecla={porTeclaRef} alTapar={destapar}
          alProponer={cambio.proponer} alVer={cambio.setVisto} alCerrar={terminarCambio} />
      )}
      {!readOnly && motivoPendiente && (
        <MotivoCambioDialog
          nombre={motivoPendiente.nombre}
          onClose={() => {
            // Sin motivo, el cambio de una fecha oficial no queda.
            if (motivoPendiente.inverso) mutate(motivoPendiente.inverso);
            setMotivoPendiente(null);
          }}
          onGuardar={(motivo) => {
            mutate(mut.anotarMotivoUltimoCambio({ ...motivoPendiente, motivo }));
            setMotivoPendiente(null);
          }}
        />
      )}
      {!readOnly && confirmarLineaBase && (confirmacionCartera || proyecto) && (
        <ConfirmActionDialog
          title={confirmacionCartera ? 'Confirmar cambios de los proyectos' : 'Confirmar cambios del cronograma'}
          subtitle={confirmacionCartera
            ? `${cambiosPendientesCartera} ${cambiosPendientesCartera === 1 ? 'cambio' : 'cambios'} en ${proyectosConCambiosPlan.length} ${proyectosConCambiosPlan.length === 1 ? 'proyecto activo' : 'proyectos activos'}`
            : `${cambiosPendientesPlan} ${cambiosPendientesPlan === 1 ? 'cambio pasará' : 'cambios pasarán'} a formar parte del plan vigente`}
          eyebrow="Fechas actuales como referencia"
          confirmLabel="Confirmar cambios"
          onClose={() => setConfirmarLineaBase(false)}
          onConfirm={() => guardarLineaBase(true)}
          details={confirmacionCartera ? [
            { label: 'Proyectos', value: proyectosConCambiosPlan.length },
            { label: 'Cambios pendientes', value: cambiosPendientesCartera },
            { label: 'Atrasos', value: resumenCambiosCartera.atrasadas },
            { label: 'Adelantos', value: resumenCambiosCartera.adelantadas },
            { label: 'Actividades nuevas', value: resumenCambiosCartera.nuevas },
            { label: 'Actividades retiradas', value: resumenCambiosCartera.eliminadas },
          ] : [
            { label: 'Proyecto', value: `${proyecto.nombre} (${proyecto.codigo})` },
            { label: 'Cambios pendientes', value: cambiosPendientesPlan },
            { label: 'Atrasos', value: analisisProyectoActual?.atrasadas ?? 0 },
            { label: 'Adelantos', value: analisisProyectoActual?.adelantadas ?? 0 },
            { label: 'Actividades nuevas', value: analisisProyectoActual?.nuevas ?? 0 },
            { label: 'Actividades retiradas', value: analisisProyectoActual?.eliminadas ?? 0 },
          ]}
          note="Al confirmar, desaparecen las marcas de +/− días y el contorno del plan anterior."
        >
          {confirmacionCartera ? (
            <>
              <p>Ninguna actividad cambia de fecha. Las fechas actuales pasan a ser la referencia solo en estos proyectos:</p>
              <ul className="gantt-baseline-project-list">
                {proyectosConCambiosPlan.map(({ proyectoId, analisis }) => {
                  const item = proyectosVisibles.find((candidate) => candidate.id === proyectoId);
                  return <li key={proyectoId}><span>{item?.nombre} ({item?.codigo})</span><strong className="tnum">{analisis.desviadas}</strong></li>;
                })}
              </ul>
            </>
          ) : 'Ninguna actividad cambia de fecha. Las fechas actuales pasan a ser la referencia con la que se comparan los próximos cambios.'}
        </ConfirmActionDialog>
      )}
      {!readOnly && confirmarReversionImportacion && proyecto && importacionVigente && (
        <ConfirmActionDialog
          title="Revertir última importación"
          subtitle={`${proyecto.codigo}. ${importacionVigente.fileName}`}
          eyebrow="Vuelve al cronograma anterior"
          confirmLabel="Revertir importación"
          onClose={() => setConfirmarReversionImportacion(false)}
          onConfirm={revertirImportacion}
          details={[
            { label: 'Hoja', value: importacionVigente.sheet },
            { label: 'Aplicada', value: fmtLargo(diaDelRegistro(importacionVigente.appliedAt)) },
            { label: 'Actividades', value: importacionVigente.counts?.imported ?? 0 },
          ]}
          note="Las fases, macros, micros y la fecha final vuelven a como estaban antes de importar. Lo que se cambió en ellas después se pierde. Las versiones ya enviadas se conservan."
        >
          Solo se puede revertir la última importación.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
