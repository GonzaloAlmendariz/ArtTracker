import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { descargarArchivo } from '../../lib/descargar-archivo.js';
import InvitacionGoogle, { invitacionInicial, sincronizarConGoogle, useGoogleCalendar } from '../../components/InvitacionGoogle.jsx';
import ExplicarCambio from '../proyectos/ExplicarCambio.jsx';
import { useCambioPropuesto } from '../proyectos/useCambioPropuesto.js';
import { useReunionAbierta } from '../../lib/entre-ventanas.js';
import MarcasDelDia from './MarcasDelDia.jsx';
import MoverSerie from './MoverSerie.jsx';
import EliminarEvento, { useEliminarEvento } from './EliminarEvento.jsx';
import PasoDePeriodo from '../../components/PasoDePeriodo.jsx';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useToast } from '@astryxdesign/core/Toast';
import { Popover } from '@astryxdesign/core/Popover';
import { accionesRealizacion, anotarLlegada, aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { AccionesDeTarea } from '../../components/TareaDelEquipo.jsx';
import ActivityCompletionControl from '../proyectos/ActivityCompletionControl.jsx';
import { conPunto, puntosPropuestos } from '../../lib/puntos-propuestos.js';
import { tareaDelEquipo } from '../../lib/que-te-toca.js';
import { useStore } from '../../lib/store.jsx';
import { useEfectoAlCumplir } from '../../components/useEfectoAlCumplir.jsx';
import { compromisosDeEntrada } from '../../lib/compromisos.js';
import * as mut from '../../lib/mutators.js';
import {
  RECURRENCIA_EVENTO_LABEL, RECURRENCIAS_EVENTO, TIPO_EVENTO_LABEL, TIPOS_EVENTO,
  addDays, contar, derivarEventosCalendario, esTramoDeDias, esFeriado, feriadosSet, primerDiaHabil, esFinDeSemana, feriadoDe,
  fmtCorto, fmtLargo, hoyISO, lunesDe, parseISO, toISO,
  ESTADO_ENTREGABLE_LABEL,
} from '../../lib/domain.js';
import { generarCalendarioICS, nombreArchivoCalendario } from '../../lib/calendar-export.js';
import { direccionOculta, esDireccionGoogleCalendar, leerIcs } from '../../lib/ics-lectura.js';
import { leerComiteCalendario } from '../../lib/calendar-committee.js';
import { calcularConflictosCalendario, calcularConflictosParaEvento } from '../../lib/calendar-conflicts.js';
import { coincideConBusqueda, indiceDeEventos, resultadosPorFecha } from '../../lib/calendario-busqueda.js';
import { altosDeSemanasMes, construirLayoutMes, renglonesDe } from '../../lib/calendar-month-layout.js';
import {
  ordenarEventosCalendario, priorizarLayoutCalendario, resumirPeriodoCalendario,
} from '../../lib/calendar-period-summary.js';
import { alternativasReprogramacionComite } from '../../lib/committee-planning.js';
import { proyectosOperativos } from '../../lib/project-lifecycle.js';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { errorConPaso } from '../../lib/mensaje-error.js';
import { eventosDeRevision } from '../../lib/revision.js';
import { etiquetaDeVinculo, idDeSesion } from '../../lib/reuniones-agendadas.js';
import {
  IconActividades, IconAgregar, IconAlerta, IconAnterior, IconBuscar, IconCalendario, IconCerrar,
  IconCompuerta, IconCronograma, IconDeadline, IconDescripcion, IconDesplegar, IconEditar, IconEliminar, IconEnCurso, IconEnlaceExterno,
  IconEntregable, IconExportar, IconFiltros, IconHecha, IconHora, IconJerarquia, IconListaTareas, IconNuevoEvento,
  IconEstadoEspera, IconParticipantes, IconProyecto, IconRecordatorio, IconSecRevisiones, IconSiguiente,
  IconUbicacion, IconVideollamada, IconVistaAgenda, IconVistaMes, IconVistaSemana,
} from '../../lib/icons.js';
import {
  Avatar, AppViewSwitcher, Cifras, DetailPanel, EmptyState, FiltroProyecto, IconButton, PageHeader,
  ViewGrid, ViewRegion, ViewToolbar, abrirEnlace, useAccionEnCurso,
} from '../../components/ui.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import EsperaDeActividad, { rotuloDeEspera } from '../../components/EsperaDeActividad.jsx';
import { estadoDeActividad } from '../../lib/estado-actividad.js';
import '../../components/cruces-de-horario.css';
import './calendario.css';
import ArrastreCalendario, { minutoEnColumna } from './ArrastreCalendario.jsx';
import ElevarActividad from './ElevarActividad.jsx';
import DeslizarDia from './DeslizarDia.jsx';
import Reacomodo from '../../components/Reacomodo.jsx';
import EnCurso from './EnCurso.jsx';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import { useBorrador } from '../../components/useBorrador.js';
import { borrarBorrador, guardarBorrador, leerBorrador, soloVigentes } from '../../lib/borrador.js';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import { ignorarSegundoClic } from '../../lib/toque.js';
import EscribirEvento, { AvisosDelEvento, SugerenciaDeReunion, cambiosDeSugerencia, sinQuitadas } from './EscribirEvento.jsx';
import { ID_BORRADOR, esBorrador, propuestaDeTitulo } from '../../lib/evento-borrador.js';
import { sugerenciaDeReuniones } from '../../lib/reunion-anterior.js';
import { avisoDeCarga, textoDeCarga } from '../../lib/carga-del-dia.js';
import { usePersonaDelEquipo } from '../../lib/use-persona-sesion.js';
import ResultadosBusqueda from './ResultadosBusqueda.jsx';
import PropuestaTitulo from './PropuestaTitulo.jsx';
import TiraDias from './TiraDias.jsx';
import MotivoCambioDialog from '../proyectos/MotivoCambioDialog.jsx';
import { diasDeAgenda, separarDia, sigueEnCurso } from '../../lib/calendario-dia.js';
import { DIAS_DE_LA_SEMANA, finPropuesto, primerDiaDeSerie, textoDeRepeticion } from '../../lib/repeticion.js';
import { nombreCortoFeriado } from '../../lib/feriados-peru.js';
import { finTrasInicio } from '../../lib/selector-hora.js';
import { diasEntre, horaDeMinutos, planDeMovimiento, planDeSerie, quedaAlMover, sePuedeMover, sePuedeMoverDeHora } from '../../lib/calendario-mover.js';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import SelectorHora from '../../components/SelectorHora.jsx';
import CampoMotivoCambio from '../../components/CampoMotivoCambio.jsx';
import { motivoValido, pideMotivoFechaEntregable } from '../../lib/motivo-cambio.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { useAlCambiarDia, useHoy } from '../../lib/use-dia-actual.js';
import { useConsultaMedios, useEnTelefono } from '../../lib/use-en-telefono.js';
import { useTeclasDePantalla } from '../../lib/use-recorrido-teclado.js';
import { useSalida } from '../../lib/use-salida.js';
import { useIrA } from '../../app/ir-a.jsx';
import { antetituloDe, esPublicoEquipo } from '../../app/destinos.js';

const VISTAS = [
  { id: 'mes', label: 'Mes', title: 'Vista mensual', Icon: IconVistaMes },
  { id: 'semana', label: 'Semana', title: 'Vista semanal', Icon: IconVistaSemana },
  { id: 'dia', label: 'Día', title: 'Vista diaria', Icon: IconHora },
  { id: 'agenda', label: 'Agenda', title: 'Agenda en lista', Icon: IconVistaAgenda },
];
// En el teléfono: Agenda primero, luego Día; la semana pasa a Día y el mes
// a Agenda.
const VISTAS_TELEFONO = ['agenda', 'dia'].map((id) => VISTAS.find((v) => v.id === id));
const vistaEnTelefono = (id) => (id === 'semana' ? 'dia' : id === 'mes' ? 'agenda' : id);
const DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
// «Agenda» era a la vez una vista (Mes · Semana · Día · Agenda) y este filtro,
// uno al lado del otro (tanda de estética, 12 dic): el filtro dice qué muestra.
const TIPOS_FILTRO = [
  { id: 'operativo', label: 'Eventos y tareas' },
  { id: 'todos', label: 'Eventos, tareas y cronograma' },
  { id: 'reuniones', label: 'Reuniones y recordatorios' },
  { id: 'cronograma', label: 'Fases, macros y micros' },
  { id: 'entregables', label: 'Entregables y fechas finales' },
];
const RECORDATORIOS = [
  { minutos: 0, label: 'Sin aviso' },
  { minutos: 5, label: '5 minutos antes' },
  { minutos: 15, label: '15 minutos antes' },
  { minutos: 30, label: '30 minutos antes' },
  { minutos: 60, label: '1 hora antes' },
  { minutos: 1440, label: '1 día antes' },
];
const PRIORIDAD_COMITE_LABEL = { critica: 'Crítica', alta: 'Alta', media: 'Media' };
const recordatorioLabel = (minutos) => RECORDATORIOS.find((r) => r.minutos === Number(minutos))?.label ?? 'Aviso personalizado';
const esEnlaceWebValido = (valor) => {
  if (!valor.trim()) return true;
  try {
    const url = new URL(valor.trim());
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
};

const mesTitulo = (iso) => {
  const d = parseISO(iso);
  return `${MESES_LARGOS[d.getMonth()]} ${d.getFullYear()}`;
};
const sumarMeses = (iso, n) => {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + n, 1));
};
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const inicioMes = (iso) => {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth(), 1));
};
const rangoTexto = (evento) => {
  if (evento.fechaInicio !== evento.fechaFin) return `del ${fmtLargo(evento.fechaInicio)} al ${fmtLargo(evento.fechaFin)}`;
  if (evento.horaInicio) return evento.horaFin
    ? `${fmtLargo(evento.fechaInicio)} de ${evento.horaInicio} a ${evento.horaFin}`
    : `${fmtLargo(evento.fechaInicio)} a las ${evento.horaInicio}`;
  return fmtLargo(evento.fechaInicio);
};
// Datos cortos uno al lado del otro sin «·»: cada pieza en su span, con su
// coma pegada (suelta entre dos piezas quedaba «Todo el día , Macro ,») y un
// espacio real entre ellas para que el lector de pantalla no las junte.
function Piezas({ items }) {
  return items.filter(Boolean).map((texto, indice, lista) => (
    <Fragment key={indice}>{indice > 0 && ' '}<span className="cal-pieza">{texto}{indice < lista.length - 1 && ','}</span></Fragment>
  ));
}
// Tooltip de un evento: una línea por dato.
// "Tablas de Acreditación: Entrega final": una micro dice de qué macro es.
// Lo que acompaña al título en el día y la agenda: de qué macro y proyecto es
// y, solo si no es lo de siempre, qué clase de evento. «Macro», «Micro» y
// «Todo el día» no se dicen: se repetían en cada fila.
const datosDeEvento = (evento, proyecto) => [
  evento.macroNombre,
  proyecto && !evento.titulo.includes(proyecto.nombre) ? proyecto.nombre : null,
  evento.sourceKind === 'macro' && evento.entregablesCount > 0 ? `${evento.entregablesCount} ${evento.entregablesCount === 1 ? 'entregable' : 'entregables'}` : null,
  ['macro', 'micro'].includes(evento.sourceKind) ? (evento.alCliente ? 'Entrega al cliente' : null) : tipoEventoLabel(evento),
];
const MOMENTO_LABEL = { empieza: 'Empieza', termina: 'Termina' };
const momentoDe = (evento, fecha) => (evento.fechaInicio === evento.fechaFin ? null
  : evento.fechaFin === fecha ? 'termina' : evento.fechaInicio === fecha ? 'empieza' : null);
const nombreDeEvento = (evento) => (evento.macroNombre ? `${evento.macroNombre}: ${evento.titulo}` : evento.titulo);
const tituloDeEvento = (evento, fuente, estado) => [
  evento.macroNombre ? `${evento.macroNombre}: ${evento.titulo}` : evento.titulo,
  rangoTexto(evento),
  evento.quienes?.length ? evento.quienes.join(', ') : null,
  `${fuente}. ${estado}`,
].filter(Boolean).join('\n');
const encajaTipo = (evento, filtro) => {
  if (filtro === 'todos') return true;
  if (filtro === 'proximos') return encajaTipo(evento, 'reuniones') || encajaTipo(evento, 'entregas');
  // Las macros también (dueño, 18 dic): son los días que a cada uno le toma algo.
  if (filtro === 'operativo') return ['evento', 'externo', 'macro', 'micro', 'deadline', 'compromiso', 'entregable', 'revision'].includes(evento.sourceKind) || evento.esEntregable || evento.eventoDelPlan;
  if (filtro === 'reuniones') return ['evento', 'externo'].includes(evento.sourceKind);
  if (filtro === 'cronograma') return ['etapa', 'macro', 'micro'].includes(evento.sourceKind);
  return ['entregable', 'deadline', 'revision'].includes(evento.sourceKind) || evento.esEntregable;
};
const dentroDia = (evento, fecha) => evento.fechaInicio <= fecha && fecha <= evento.fechaFin;
const estadoVisual = (evento) => {
  if (evento.estado === 'cancelado') return { id: 'cancelado', label: 'Cancelado' };
  if (evento.estadoComite === 'cerrado') return { id: 'cerrado', label: 'Cerrado' };
  if (evento.esReconvocatoria) return { id: 'reconvocado', label: 'Reprogramado' };
  if (evento.esComite) return { id: 'vigente', label: 'Vigente' };
  return null;
};
const tipoEventoLabel = (evento) => {
  if (evento.sourceKind === 'externo') return 'Evento de Google Calendar';
  if (evento.sourceKind === 'etapa') return 'Fase';
  if (evento.sourceKind === 'macro') return evento.entregablesCount
    ? `Macro con ${evento.entregablesCount} ${evento.entregablesCount === 1 ? 'entregable' : 'entregables'}${evento.alCliente ? ' al cliente' : ''}`
    : 'Macro';
  if (evento.sourceKind === 'micro') return evento.alCliente ? 'Micro con entrega al cliente' : 'Micro';
  if (evento.sourceKind === 'revision') return 'Inicio de revisión';
  if (evento.sourceKind === 'entregable' && evento.alCliente) return 'Entrega al cliente';
  if (evento.sourceKind === 'compromiso') return 'Compromiso de bitácora';
  if (evento.sourceKind === 'deadline') return 'Fecha final';
  return TIPO_EVENTO_LABEL[evento.tipo] ?? evento.tipo;
};
const fuenteEventoLabel = (evento) => {
  if (evento.sourceKind === 'externo') return 'Google Calendar';
  if (evento.sourceKind === 'evento') return 'Calendario';
  if (evento.sourceKind === 'compromiso') return 'Bitácora';
  if (['entregable', 'revision'].includes(evento.sourceKind)) return 'Entregables';
  if (['etapa', 'macro', 'micro'].includes(evento.sourceKind)) return 'Cronograma';
  return 'Proyecto';
};
const hogarEdicionLabel = (evento) => {
  if (evento.sourceKind === 'externo') return 'Google Calendar';
  if (evento.esComite) return 'Decisiones';
  if (evento.sourceKind === 'evento') return 'Calendario';
  // El compromiso se corrige donde se escribió: en su nota.
  if (evento.sourceKind === 'compromiso') return 'Bitácora';
  if (['entregable', 'revision'].includes(evento.sourceKind)) return 'Entregables';
  if (evento.esEntregable) return 'Gantt y Entregables';
  if (['etapa', 'macro', 'micro'].includes(evento.sourceKind)) return 'Cronograma';
  return 'Ficha del proyecto';
};
// Marca visual por TIPO de fuente: hace legible de un vistazo qué proviene
// del plan (Cronograma), qué es agenda manual y qué gobierna Decisiones.
const ICONO_FUENTE = {
  evento: IconCalendario,
  etapa: IconJerarquia,
  macro: IconCronograma,
  micro: IconActividades,
  entregable: IconEntregable,
  revision: IconSecRevisiones,
  deadline: IconDeadline,
  compromiso: IconListaTareas,
};
// Lo ya hecho se queda en su día, atenuado y con el visto.
const estaHecha = (evento) => ['macro', 'micro'].includes(evento.sourceKind) && evento.estado === 'hecha';
const iconoFuenteEvento = (evento) => (estaHecha(evento) ? IconHecha : evento.esComite ? IconCompuerta : ICONO_FUENTE[evento.sourceKind] ?? IconCalendario);
const minutosDeHora = (hhmm) => {
  if (!hhmm) return null;
  const [horas, minutos] = String(hhmm).split(':').map(Number);
  return Number.isFinite(horas) && Number.isFinite(minutos) ? horas * 60 + minutos : null;
};
const horaRangoLabel = (evento) => (evento.horaInicio
  ? `${evento.horaInicio}${evento.horaFin ? `–${evento.horaFin}` : ''}`
  : 'Todo el día');
// Eje horario de Semana/Día. La ventana laboral 08–18 solo define el lienzo
// visible; jamás asigna horas a hitos que no las tienen (viven en el carril
// de todo-el-día).
const EJE_LABORAL_INICIO = 8 * 60;
const EJE_LABORAL_FIN = 18 * 60;
const esEventoConHora = (evento) => Boolean(evento.horaInicio) && !evento.todoElDia && evento.fechaInicio === evento.fechaFin;
const esEventoTodoDia = (evento) => !esEventoConHora(evento);
// Geometría de bloques con hora: columnas por grupo de solapamiento, como en
// un calendario de escritorio. Solo posiciona datos reales del dominio.
const apilarBloquesDia = (eventosDia) => {
  const bloques = eventosDia
    .map((evento) => {
      const inicio = minutosDeHora(evento.horaInicio);
      if (inicio == null) return null;
      const finDeclarado = minutosDeHora(evento.horaFin);
      const fin = finDeclarado != null && finDeclarado > inicio ? finDeclarado : Math.min(1440, inicio + 60);
      return { evento, inicio, fin };
    })
    .filter(Boolean)
    .sort((a, b) => a.inicio - b.inicio || b.fin - a.fin || a.evento.id.localeCompare(b.evento.id));
  let grupo = [];
  let finGrupo = -1;
  const columnas = [];
  const cerrarGrupo = () => {
    for (const bloque of grupo) bloque.columnas = columnas.length;
    grupo = [];
    columnas.length = 0;
    finGrupo = -1;
  };
  for (const bloque of bloques) {
    if (grupo.length && bloque.inicio >= finGrupo) cerrarGrupo();
    let columna = columnas.findIndex((finColumna) => finColumna <= bloque.inicio);
    if (columna === -1) { columna = columnas.length; columnas.push(0); }
    columnas[columna] = bloque.fin;
    bloque.columna = columna;
    grupo.push(bloque);
    finGrupo = Math.max(finGrupo, bloque.fin);
  }
  if (grupo.length) cerrarGrupo();
  return bloques;
};
// En la Semana caben dos reuniones lado a lado. Con tres o más a la vez cada
// nombre quedaba en unas pocas letras: se ven las de la primera columna y el
// resto se abre en el Día.
const encajarEnColumna = (bloques) => {
  const grupos = [];
  for (const bloque of bloques) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && bloque.inicio < ultimo.fin) { ultimo.bloques.push(bloque); ultimo.fin = Math.max(ultimo.fin, bloque.fin); }
    else grupos.push({ bloques: [bloque], fin: bloque.fin });
  }
  return grupos.flatMap(({ bloques: grupo, fin }) => {
    if (grupo[0].columnas <= 2) return grupo;
    const vistos = grupo.filter((bloque) => bloque.columna === 0).map((bloque) => ({ ...bloque, conMas: true }));
    vistos[0] = { ...vistos[0], resto: grupo.length - vistos.length, inicioGrupo: grupo[0].inicio, finGrupo: fin };
    return vistos;
  });
};
const ejeHorario = (bloquesPorDia) => {
  let inicio = EJE_LABORAL_INICIO;
  let fin = EJE_LABORAL_FIN;
  for (const bloques of bloquesPorDia) {
    for (const bloque of bloques) {
      inicio = Math.min(inicio, bloque.inicio);
      fin = Math.max(fin, bloque.fin);
    }
  }
  inicio = Math.max(0, Math.floor(inicio / 60) * 60);
  fin = Math.min(1440, Math.ceil(fin / 60) * 60);
  return {
    inicio,
    fin,
    horas: Array.from({ length: Math.max(1, (fin - inicio) / 60) }, (_, indice) => inicio + indice * 60),
  };
};
const ESTADO_EVENTO_LABEL = {
  pendiente: 'Pendiente', programado: 'Programado', vigente: 'Vigente',
  'en-curso': 'En curso', en_curso: 'En curso', en_espera: 'En espera', pausado: 'Pausado',
  hecha: 'Completada', completada: 'Completada', completado: 'Completado',
  entregado: 'Entregado', aprobado: 'Aprobado', cerrado: 'Cerrado',
  cancelado: 'Cancelado', atrasado: 'Vencida', retrasado: 'Vencida',
};
const estadoEventoLabel = (evento) => estadoVisual(evento)?.label
  ?? ESTADO_EVENTO_LABEL[evento.estado]
  ?? (evento.sourceKind === 'entregable' ? ESTADO_ENTREGABLE_LABEL[evento.estado] : null)
  ?? (evento.estado ? `${evento.estado.charAt(0).toLocaleUpperCase('es')}${evento.estado.slice(1)}` : 'Sin estado');

// Quién hace el tramo (dueño, 18 dic): su avatar y su primer nombre, no
// «· Ulises» en texto. Con más de uno, el primero y «+N».
function QuienEnPildora({ evento }) {
  const { data } = useStore();
  const persona = (data.responsables ?? []).find((r) => r.id === evento.quienesIds?.[0]);
  const extra = (evento.quienes?.length ?? 0) - 1;
  return (
    <small className="cal-event-quien">
      {persona && <Avatar resp={persona} title={evento.quienes.join(', ')} dibujo={false} />}
      <span className="cal-event-quien-nombre">{evento.quienes[0]}{extra > 0 && ` +${extra}`}</span>
    </small>
  );
}

// En la agenda: avatar y nombre de quien lo hace (como en el calendario por mes).
function QuienEnAgenda({ evento, enPanel = false }) {
  const { data } = useStore();
  const ids = evento.quienesIds?.length ? evento.quienesIds : (evento.responsableIds ?? []);
  const personas = ids.map((id) => (data.responsables ?? []).find((r) => r.id === id)).filter(Boolean);
  if (!personas.length) return enPanel ? null : <span className="cal-agenda-avatars" />;
  const primero = String(personas[0].nombre ?? '').trim().split(/\s+/)[0];
  return (
    <span className={enPanel ? 'cal-agenda-quien' : 'cal-agenda-avatars cal-agenda-quien'} title={personas.map((r) => r.nombre).join(', ')}>
      <Avatar resp={personas[0]} dibujo={enPanel} />
      <span>{primero}{personas.length > 1 && ` +${personas.length - 1}`}</span>
    </span>
  );
}

// Lo que dice una píldora del mes, y cuánto ocupa, para saber cuántos renglones pide.
const textoDePildora = (evento) => `${evento.horaInicio ? `${evento.horaInicio} ` : ''}${evento.tituloCorto ?? evento.titulo}${evento.macroNombre && evento.titulo.length <= 18 ? `, ${evento.macroNombre}` : ''}`;
const anchoDeTexto = (() => {
  const vistos = new Map();
  let lienzo = null;
  return (texto) => {
    if (!vistos.has(texto)) {
      lienzo ??= document.createElement('canvas').getContext('2d');
      const raiz = getComputedStyle(document.documentElement);
      lienzo.font = `600 ${raiz.getPropertyValue('--text-kpi-label').trim() || '12px'} ${getComputedStyle(document.body).fontFamily}`;
      vistos.set(texto, lienzo.measureText(texto).width);
    }
    return vistos.get(texto);
  };
})();

function EventoPill({ evento, activo, compacto = false, conflicto = false, recien = false, onSelect }) {
  const estado = estadoVisual(evento);
  const estadoLabel = estadoEventoLabel(evento);
  const fuente = fuenteEventoLabel(evento);
  const hogar = hogarEdicionLabel(evento);
  const Glifo = iconoFuenteEvento(evento);
  const contextoAccesible = `Fuente ${fuente}. Estado ${estadoLabel}. Se edita en ${hogar}.`;
  return (
    <button
      className={`cal-event is-kind-${evento.sourceKind} ${esBorrador(evento) ? 'es-borrador' : ''} ${activo ? 'is-selected' : ''} ${compacto ? 'is-compact' : ''} ${conflicto ? 'has-conflict' : ''} ${recien ? 'is-recien' : ''} ${estado ? `is-${estado.id}` : ''}`}
      style={{ '--event-color': colorPintado(evento.color) }}
      data-destacable={evento.id}
      data-hecha={estaHecha(evento) || undefined}
      data-mover={sePuedeMover(evento) ? evento.id : undefined}
      onClick={(e) => { e.stopPropagation(); onSelect(evento); }}
      title={tituloDeEvento(evento, fuente, estadoLabel)}
      aria-label={`${evento.macroNombre ? `${evento.macroNombre}, ` : ''}${evento.titulo}${evento.quienes?.length ? `, de ${evento.quienes.join(' y ')}` : ''}, ${rangoTexto(evento)}. ${contextoAccesible}${conflicto ? ' Tiene un cruce de horario.' : ''}`}
    >
      <Glifo className="cal-event-glyph" aria-hidden="true" />
      {!compacto && evento.horaInicio && <time className="tnum">{evento.horaInicio}</time>}
      {/* La micro primero (es lo que distingue en una celda angosta) y luego
          de qué macro es, más suave: «Entrega final · Tablas de Acreditación». */}
      <span>{compacto && evento.horaInicio && <b className="cal-event-hora tnum">{evento.horaInicio} </b>}{compacto ? (evento.tituloCorto ?? evento.titulo) : evento.titulo}{evento.macroNombre && !(compacto && evento.titulo.length > 18) && <span className="cal-event-macro">, {evento.macroNombre}</span>}</span>
      {evento.quienes?.length > 0 && <QuienEnPildora evento={evento} />}
      {estado && <small className="cal-event-state">{estado.label}</small>}
    </button>
  );
}

// Bloque posicionado sobre el eje de horas de Semana/Día. La franja vertical
// es la duración real; un compromiso sin hora de fin proyecta el bloque
// mínimo de una hora sin inventar el dato (el detalle dice solo la hora real).
function BloqueHorario({ bloque, eje, atenuado = false, proyecto, activo, conflicto, recien = false, onSelect }) {
  const { evento } = bloque;
  const estadoLabel = estadoEventoLabel(evento);
  const fuente = fuenteEventoLabel(evento);
  const Glifo = iconoFuenteEvento(evento);
  return (
    <button
      className={`cal-timed-block is-kind-${evento.sourceKind} ${esBorrador(evento) ? 'es-borrador' : ''} ${activo ? 'is-selected' : ''} ${conflicto ? 'has-conflict' : ''} ${recien ? 'is-recien' : ''} ${evento.estado === 'cancelado' ? 'is-cancelado' : ''}`}
      data-mover={sePuedeMover(evento) ? evento.id : undefined}
      data-atenuado={atenuado || undefined}
      style={{
        '--event-color': colorPintado(evento.color),
        '--block-start': bloque.inicio - eje.inicio,
        '--block-length': bloque.fin - bloque.inicio,
        '--block-left': `${(bloque.columna / bloque.columnas) * 100}%`,
        '--block-width': bloque.conMas ? 'calc(100% - var(--space-10, 40px))' : `${100 / bloque.columnas}%`,
      }}
      onClick={(e) => { e.stopPropagation(); onSelect(evento); }}
      title={[tituloDeEvento(evento, fuente, estadoLabel), proyecto?.nombre].filter(Boolean).join('\n')}
      aria-label={`${evento.titulo}, ${rangoTexto(evento)}. Fuente ${fuente}. Estado ${estadoLabel}.${conflicto ? ' Tiene un cruce de horario.' : ''}`}
    >
      <span className="cal-timed-head">
        <Glifo aria-hidden="true" />
        {/* D25: la hora de fin se oculta en bloques angostos (queda en el title). */}
        <time className="tnum">{evento.horaInicio || horaRangoLabel(evento)}{evento.horaInicio && evento.horaFin && <span className="cal-timed-fin">–{evento.horaFin}</span>}</time>
        {/* En un bloque de media hora el título no cabía debajo y solo se
            veía la hora (dueño, 13 dic 2026): ahí va al lado, en una línea. */}
        <span className="cal-timed-titulo-corto" aria-hidden="true">{evento.titulo}</span>
      </span>
      <strong>{evento.titulo}</strong>
      {/* En una columna angosta el nombre del proyecto no cabe y se cortaba
          con «…» (1920 px, 18 dic): ahí se ve su código; el nombre sigue en
          el title y en el detalle. */}
      {proyecto && (
        <small className="cal-event-proyecto">
          <span className={proyecto.codigo ? 'cal-proyecto-nombre' : undefined}>{proyecto.nombre}</span>
          {proyecto.codigo && <span className="cal-proyecto-codigo tnum" aria-hidden="true">{proyecto.codigo}</span>}
        </small>
      )}
      {sePuedeMoverDeHora(evento) && evento.horaFin && <span className="cal-timed-asa" data-asa="" aria-hidden="true" />}
    </button>
  );
}

// Editar abre un diálogo (contrato de seis niveles): el inspector de la
// derecha queda para leer. Escape, el botón de cerrar y «Cancelar» salen
// igual y el foco vuelve a quien abrió el editor.
function DialogoEditor({ titulo, subtitulo, onCancelar, children }) {
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCancelar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={titulo} subtitle={subtitulo} onClose={onCancelar} />
      <div className="astryx-dialog-cuerpo cal-dialogo">{children}</div>
    </Dialog>
  );
}

// Un evento nuevo a medias queda en el equipo, como los demás formularios.
const claveDetalle = (evento) => (evento.id ? null : `arttracker:borrador-evento-detalle:${evento.origenEntregable?.entregableId ?? 'nuevo'}`);
const CAMPOS_DETALLE = { campos: ['titulo', 'descripcion', 'ubicacion', 'enlace'] };
// El de un entregable va al día que tiene ahora: si alguien lo movió mientras
// tanto, guardar no lo devuelve al anterior.
const unirDetalle = (nuevo, escrito) => ({ ...nuevo, ...escrito, ...(nuevo.origenEntregable ? { fecha: nuevo.fecha, motivoCambio: '' } : {}) });

function FormularioEvento({ data, eventos, inicial, onCancelar, onGuardar }) {
  const { valor: form, setValor: setForm, borrador, descartar } = useBorrador(claveDetalle(inicial), inicial, {
    ...CAMPOS_DETALLE,
    unir: (nuevo, escrito) => unirDetalle(nuevo, soloVigentes(data, escrito)),
    escrito: Boolean(!inicial.id && inicial.titulo && !inicial.origenEntregable),
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  // Lo que el título ya dice («Reunión con Ana el jueves 10am») se propone.
  const operativos = useMemo(() => proyectosOperativos(data.proyectos), [data.proyectos]);
  const propuesta = useMemo(
    () => (form.id ? null : propuestaDeTitulo(form, { hoy: hoyISO(), ahora: new Date().getHours() * 60 + new Date().getMinutes(), data, responsables: data.responsables, proyectos: operativos })),
    [form, data, operativos],
  );
  const [recienPuesto, setRecienPuesto] = useState([]);
  const aceptarPropuesta = (elegido = {}) => {
    const cambios = { ...propuesta.cambios, ...elegido };
    setForm((f) => ({ ...f, ...cambios }));
    setRecienPuesto(Object.keys(cambios));
    if (cambios.recurrencia) setMasDetalles(true);
    document.getElementById('cal-titulo')?.focus();
  };
  const recien = (campo) => (recienPuesto.includes(campo) ? 'es-recien' : '');
  // Cambiar el inicio corre el fin: la reunión sigue durando lo mismo.
  const cambiarInicio = (v) => setForm((f) => ({ ...f, horaInicio: v ?? '', horaFin: finTrasInicio(f, v) }));
  const [masDetalles, setMasDetalles] = useState(() => Boolean(
    form.descripcion || form.ubicacion || form.enlace || (form.recurrencia && form.recurrencia !== 'ninguna'),
  ));
  const togglePersona = (id) => set('responsableIds', form.responsableIds.includes(id)
    ? form.responsableIds.filter((x) => x !== id)
    : [...form.responsableIds, id]);
  const esSerie = form.recurrencia !== 'ninguna';
  const recurrenciaValida = !esSerie || (form.recurrenciaHasta && form.recurrenciaHasta >= form.fecha && (form.recurrencia !== 'dias' || form.recurrenciaDias?.length > 0));
  const horarioCompleto = Boolean(form.horaInicio) === Boolean(form.horaFin);
  const horarioValido = horarioCompleto && (!form.horaInicio || form.horaFin > form.horaInicio);
  // Evento de un entregable oficial: cambiar su día mueve una fecha pactada
  // con el cliente, y eso pide el motivo (U5).
  const proyectoVinculado = form.origenEntregable ? data.proyectos.find((p) => p.id === form.origenEntregable.proyectoId) : null;
  const entregableVinculado = proyectoVinculado?.entregables?.find((e) => e.id === form.origenEntregable.entregableId) ?? null;
  const previo = form.id ? data.eventos.find((evento) => evento.id === form.id) ?? null : null;
  // Lo que se guarda: lo cambiado aquí sobre el evento como está ahora, por si
  // otra persona lo corrigió con la ventana abierta.
  const { antes, ...escrito } = { ...form, fecha: primerDiaDeSerie(form), titulo: form.titulo.trim(), descripcion: (form.descripcion ?? '').trim() };
  const porGuardar = antes && previo ? { ...antes, ...previo, ...cambiosDelFormulario({ antes, ahora: previo, ...escrito }) } : escrito;
  const pideMotivo = Boolean(entregableVinculado && form.fecha && porGuardar.fecha !== entregableVinculado.fecha)
    && pideMotivoFechaEntregable(data, proyectoVinculado, entregableVinculado);
  const faltaMotivo = pideMotivo && !motivoValido(form.motivoCambio);
  const eliminado = Boolean(form.id) && !previo;
  const valido = !eliminado && form.titulo.trim() && form.fecha && recurrenciaValida && horarioValido && !faltaMotivo;
  const faltantes = [
    !form.titulo.trim() && 'título', !form.fecha && 'fecha', faltaMotivo && 'el motivo del cambio de fecha',
    !recurrenciaValida && (form.recurrencia === 'dias' && !form.recurrenciaDias?.length ? 'los días de la semana' : 'fin de la repetición (desde la fecha del evento)'),
    !horarioCompleto && 'hora de inicio y de fin, o ninguna',
    horarioCompleto && !horarioValido && 'que la hora de fin sea posterior al inicio',
  ];
  const conflictosPrevistos = useMemo(() => calcularConflictosParaEvento(data, form), [data, form]);
  // Quien solo cambia la hora o la nota no necesita saber qué más cae ese día.
  const cambiaDia = !form.id || form.fecha !== inicial.fecha;
  const [quitadas, setQuitadas] = useState([]);
  const sugerencia = useMemo(() => sinQuitadas(sugerenciaDeReuniones(data, form, { hoy: hoyISO() }), quitadas), [data, form, quitadas]);
  // Invitación por Google Calendar (y Meet), solo para eventos de un día:
  // las series no se mandan a Google desde aquí.
  const google = useGoogleCalendar();
  const [invitacion, setInvitacion] = useState(() => invitacionInicial(previo));
  const [enviando, setEnviando] = useState(false);
  const [errorGoogle, setErrorGoogle] = useState(null);
  const conInvitacion = !esSerie || Boolean(previo?.google?.eventoId);

  const enviar = async ({ sinGoogle = false } = {}) => {
    if (!valido || enviando) return;
    const campos = { ...porGuardar, motivoCambio: pideMotivo ? form.motivoCambio : '' };
    if (conInvitacion && !sinGoogle) {
      setEnviando(true);
      setErrorGoogle(null);
      try {
        Object.assign(campos, await sincronizarConGoogle({
          data, campos, evento: previo, invitacion: esSerie ? { ...invitacion, invitar: false } : invitacion, conectado: Boolean(google?.conectado),
        }));
      } catch (e) {
        setErrorGoogle(e.message || 'Google Calendar no respondió.');
        setEnviando(false);
        return;
      }
      setEnviando(false);
    }
    onGuardar(campos);
  };

  return (
    <form className="cal-form" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <AvisoBorrador borrador={borrador} onDescartar={descartar} />

      <div className="field">
        <label htmlFor="cal-titulo">Título</label>
        <input id="cal-titulo" className="input" autoFocus value={form.titulo}
          onKeyDown={(e) => {
            if (!propuesta || !Object.keys(propuesta.cambios).length || propuesta.leido.opciones || e.shiftKey || e.nativeEvent.isComposing || !['Tab', 'Enter'].includes(e.key)) return;
            e.preventDefault();
            aceptarPropuesta();
          }}
          onChange={(e) => set('titulo', e.target.value)} placeholder={form.id ? 'Reunión de seguimiento' : 'Reunión de seguimiento el jueves 10am'} />
        <PropuestaTitulo propuesta={propuesta} responsables={data.responsables} proyectos={operativos} onAceptar={aceptarPropuesta} />
      </div>
      <div className="cal-form-grid">
        <div className="field">
          <label htmlFor="cal-tipo">Tipo</label>
          <select id="cal-tipo" className="select" value={form.tipo} onChange={(e) => set('tipo', e.target.value)}>
            {TIPOS_EVENTO.map((tipo) => <option key={tipo} value={tipo}>{TIPO_EVENTO_LABEL[tipo]}</option>)}
          </select>
        </div>
        <div className={`field ${recien('fecha')}`}>
          <label htmlFor="cal-fecha">Fecha</label>
          <SelectorFecha id="cal-fecha" etiqueta="Fecha" personas={form.responsableIds} salvo={form.id ?? null} valor={form.fecha || null} onCambio={(v) => set('fecha', v ?? '')} />
        </div>
        <div data-cruce={conflictosPrevistos.length > 0 || undefined} className={`field cal-campo-hora ${recien('horaInicio')}`}>
          <label htmlFor="cal-inicio">Inicio</label>
          <SelectorHora id="cal-inicio" etiqueta="Inicio" valor={form.horaInicio || null} permiteVaciar
            invalido={!horarioValido} describedBy={!horarioValido ? 'cal-error-horario' : undefined}
            onCambio={cambiarInicio} />
        </div>
        <div data-cruce={conflictosPrevistos.length > 0 || undefined} className={`field cal-campo-hora ${recien('horaFin')}`}>
          <label htmlFor="cal-fin">Fin</label>
          <SelectorHora id="cal-fin" etiqueta="Fin" valor={form.horaFin || null} min={form.horaInicio || null} permiteVaciar
            invalido={!horarioValido} describedBy={!horarioValido ? 'cal-error-horario' : undefined}
            onCambio={(v) => set('horaFin', v ?? '')} />
        </div>
      </div>
      {!horarioValido && <small id="cal-error-horario" className="cal-form-alert" role="alert">
        {horarioCompleto ? 'La hora de fin debe ser posterior al inicio.' : 'Indica hora de inicio y fin, o deja ambas vacías.'}
      </small>}
      <AvisosDelEvento data={data} eventos={eventos} campos={form} conCarga={cambiaDia} onCambio={(cambios) => setForm((f) => ({ ...f, ...cambios }))} />
      {pideMotivo && <CampoMotivoCambio valor={form.motivoCambio ?? ''} onCambio={(motivo) => set('motivoCambio', motivo)} />}
      <div className={`field ${recien('proyectoId')}`}>
        <label htmlFor="cal-proyecto">Proyecto asociado</label>
        <select id="cal-proyecto" className="select" value={form.proyectoId ?? ''} onChange={(e) => set('proyectoId', e.target.value || null)}>
          <option value="">General, sin proyecto</option>
          {proyectosOperativos(data.proyectos).map((p) => <option key={p.id} value={p.id} data-detalle={p.codigo} data-color={p.color ?? undefined}>{p.nombre}</option>)}
        </select>
        <SugerenciaDeReunion data={data} sugerencia={sugerencia} onQuitar={(clave) => setQuitadas((q) => [...q, clave])} onAceptar={() => {
          setForm((f) => ({ ...f, ...cambiosDeSugerencia(sugerencia, f) }));
          if (sugerencia.enlace) setMasDetalles(true);
        }} />
      </div>
      <fieldset className="cal-participants">
        <legend>Participantes</legend>
        <div>
          {data.responsables.map((r) => (
            <label key={r.id} className={form.responsableIds.includes(r.id) ? 'is-checked' : ''}>
              <input type="checkbox" checked={form.responsableIds.includes(r.id)} onChange={() => togglePersona(r.id)} />
              <Avatar resp={r} />
              <span>{r.nombre}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <details className="cal-mas-detalles" open={masDetalles} onToggle={(e) => setMasDetalles(e.currentTarget.open)}>
        <summary>Más detalles<IconDesplegar aria-hidden="true" /></summary>
        <div>
          <div className="cal-form-grid">
            <div className="field">
              <label htmlFor="cal-recurrencia">Repetición</label>
              <select id="cal-recurrencia" className="select" value={form.recurrencia}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  recurrencia: e.target.value,
                  recurrenciaDias: e.target.value === 'dias' ? [parseISO(f.fecha || hoyISO()).getDay()] : [],
                  recurrenciaHasta: e.target.value === 'ninguna' ? '' : (f.recurrenciaHasta || finPropuesto(e.target.value, f.fecha)),
                }))}>
                {RECURRENCIAS_EVENTO.map((recurrencia) => <option key={recurrencia} value={recurrencia}>{RECURRENCIA_EVENTO_LABEL[recurrencia]}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="cal-recordatorio">Aviso</label>
              <select id="cal-recordatorio" className="select" value={form.recordatorioMinutos}
                onChange={(e) => set('recordatorioMinutos', Number(e.target.value))}>
                {RECORDATORIOS.map((recordatorio) => <option key={recordatorio.minutos} value={recordatorio.minutos}>{recordatorio.label}</option>)}
              </select>
            </div>
          </div>
          {form.recurrencia === 'dias' && <fieldset className="cal-dias">
            <legend>Días</legend>
            <div>{DIAS_DE_LA_SEMANA.map((dia) => {
              const puesto = form.recurrenciaDias?.includes(dia.id) ?? false;
              return <button key={dia.id} type="button" className="filter-chip" aria-pressed={puesto} aria-label={dia.nombre}
                onClick={() => set('recurrenciaDias', puesto ? form.recurrenciaDias.filter((d) => d !== dia.id) : [...(form.recurrenciaDias ?? []), dia.id])}>{dia.corto}</button>;
            })}</div>
          </fieldset>}
          {esSerie && <div className="field cal-series-until">
            <label htmlFor="cal-recurrencia-hasta">{form.recurrencia === 'diaria' ? 'Último día' : 'Repetir hasta'}</label>
            <SelectorFecha id="cal-recurrencia-hasta" etiqueta={form.recurrencia === 'diaria' ? 'Último día' : 'Repetir hasta'} min={form.fecha || undefined}
              invalido={!recurrenciaValida} valor={form.recurrenciaHasta || null} onCambio={(v) => set('recurrenciaHasta', v ?? '')} />
            {form.recurrenciaHasta < form.fecha && <small role="alert">La serie debe terminar el mismo día o después del primer evento.</small>}
          </div>}
          <div className="field cal-form-description">
            <label htmlFor="cal-descripcion">Propósito o agenda</label>
            <textarea id="cal-descripcion" className="textarea" value={form.descripcion}
              onChange={(e) => set('descripcion', e.target.value)} placeholder="Decisiones esperadas, temas y preparación necesaria" />
          </div>
          <div className="cal-form-grid">
            <div className="field">
              <label htmlFor="cal-ubicacion">Ubicación</label>
              <input id="cal-ubicacion" className="input" value={form.ubicacion} onChange={(e) => set('ubicacion', e.target.value)} placeholder="Sala o dirección" />
            </div>
            <div className="field">
              <label htmlFor="cal-enlace">Enlace</label>
              <input id="cal-enlace" className="input" value={form.enlace} onChange={(e) => set('enlace', e.target.value)} placeholder="Meet, Zoom o documento" />
            </div>
          </div>
        </div>
      </details>
      {conInvitacion && <InvitacionGoogle
        data={data}
        estado={google}
        valor={esSerie ? { ...invitacion, invitar: false } : invitacion}
        onCambio={setInvitacion}
        responsableIds={form.responsableIds}
        borrador={form}
        googlePrevio={previo?.google ?? null}
        idBase="cal-invitacion"
      />}
      {errorGoogle && <div className="cal-form-conflict" role="alert">
        <IconAlerta aria-hidden="true" />
        <div><strong>No se pudo enviar la invitación</strong><span>{errorGoogle}</span>
          <button type="button" className="btn-ghost" onClick={() => enviar({ sinGoogle: true })}>Guardar sin invitación</button></div>
      </div>}
      <div className="cal-form-actions">
        <AvisoFaltante id="faltante-evento" accion={form.id ? 'guardar' : 'crear el evento'} faltantes={faltantes} yaNoEsta={eliminado && 'este evento'} />
        <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={!valido || enviando} {...motivoFaltante('faltante-evento', faltantes)}>{enviando ? 'Enviando a Google…' : form.id ? 'Guardar cambios' : 'Crear evento'}</button>
      </div>
    </form>
  );
}

function FormularioBloqueComite({ data, evento, onCancelar, onGuardar }) {
  const hoy = hoyISO();
  const agenda = evento.origenComite?.agenda ?? [];
  const alternativas = useMemo(
    () => alternativasReprogramacionComite(data, evento.id, hoy),
    [data, evento.id, hoy]
  );
  const [form, setForm] = useState(() => ({ fecha: evento.fecha, horaInicio: evento.horaInicio, horaFin: evento.horaFin }));
  const candidato = useMemo(() => ({ ...evento, estado: 'pendiente', ...form }), [evento, form]);
  const conflictosPrevistos = useMemo(
    () => calcularConflictosParaEvento(data, candidato),
    [data, candidato]
  );
  const horarioValido = form.horaInicio && form.horaFin && form.horaFin > form.horaInicio;
  const cambio = form.fecha !== evento.fecha || form.horaInicio !== evento.horaInicio || form.horaFin !== evento.horaFin;
  const valido = form.fecha >= hoy && horarioValido && cambio && conflictosPrevistos.length === 0;

  return (
    <form className="cal-form cal-reschedule-form" onSubmit={(e) => { e.preventDefault(); if (valido) onGuardar(form); }}>
      <div className="cal-reschedule-context">
        <span className="cal-committee-mark"><IconCompuerta aria-hidden="true" /></span>
        <div><strong>{evento.titulo}</strong><span><Piezas items={[`${agenda.length} ${agenda.length === 1 ? 'decisión' : 'decisiones'}`, `${evento.responsableIds?.length ?? 0} participantes`, `Aviso ${recordatorioLabel(evento.recordatorioMinutos).toLocaleLowerCase('es')}`]} /></span></div>
      </div>
      {alternativas.length > 0 && <fieldset className="cal-slot-options">
        <legend>Próximos horarios libres</legend>
        <div>
          {alternativas.map((opcion) => {
            const activo = opcion.fecha === form.fecha && opcion.horaInicio === form.horaInicio && opcion.horaFin === form.horaFin;
            return <button type="button" key={`${opcion.fecha}:${opcion.horaInicio}`} className={activo ? 'is-active' : ''}
              aria-pressed={activo} onClick={() => setForm(opcion)}>
              <strong>{fmtCorto(opcion.fecha)}</strong><span className="tnum">{opcion.horaInicio}–{opcion.horaFin}</span>
            </button>;
          })}
        </div>
      </fieldset>}
      <div className="cal-form-grid">
        <div className="field">
          <label htmlFor="cal-reprogramar-fecha">Fecha</label>
          <SelectorFecha id="cal-reprogramar-fecha" etiqueta="Nueva fecha" personas={evento.responsableIds} salvo={evento.id} min={hoy} valor={form.fecha || null}
            onCambio={(v) => setForm((actual) => ({ ...actual, fecha: v ?? '' }))} />
        </div>
        <div className="field cal-campo-hora">
          <label htmlFor="cal-reprogramar-inicio">Inicio</label>
          <SelectorHora id="cal-reprogramar-inicio" etiqueta="Inicio" valor={form.horaInicio || null} permiteVaciar
            onCambio={(v) => setForm((actual) => ({ ...actual, horaInicio: v ?? '', horaFin: finTrasInicio(actual, v, null) }))} />
        </div>
        <div className="field cal-campo-hora">
          <label htmlFor="cal-reprogramar-fin">Fin</label>
          <SelectorHora id="cal-reprogramar-fin" etiqueta="Fin" valor={form.horaFin || null} min={form.horaInicio || null} permiteVaciar
            onCambio={(v) => setForm((actual) => ({ ...actual, horaFin: v ?? '' }))} />
        </div>
      </div>
      {!horarioValido && <small className="cal-form-alert" role="alert">La hora de fin debe ser posterior al inicio.</small>}
      {conflictosPrevistos.length > 0 && <div className="cal-form-conflict" role="alert">
        <IconAlerta aria-hidden="true" />
        <div><strong>El horario ya no está libre</strong><span>{conflictosPrevistos.length === 1 ? 'Un participante ya tiene otro evento a esa hora.' : `Hay ${conflictosPrevistos.length} cruces con otros eventos de los participantes.`}</span></div>
      </div>}
      <p className="cal-reschedule-note"><IconRecordatorio aria-hidden="true" />La agenda, los participantes y el aviso no cambian. El cambio queda en el historial de la reunión.</p>
      <div className="cal-form-actions">
        <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={!valido}>Confirmar nuevo horario</button>
      </div>
    </form>
  );
}

function FormularioCancelacionComite({ evento, onCancelar, onGuardar }) {
  const [motivo, setMotivo] = useState('');
  const agenda = evento.origenComite?.agenda ?? [];
  const valido = motivo.trim().length >= 8;
  return (
    <form className="cal-form cal-cancel-form" onSubmit={(e) => { e.preventDefault(); if (valido) onGuardar(motivo.trim()); }}>
      <div className="cal-reschedule-context is-cancel">
        <span className="cal-committee-mark"><IconCompuerta aria-hidden="true" /></span>
        <div><strong>{evento.titulo}</strong><span>{rangoTexto({ fechaInicio: evento.fecha, fechaFin: evento.fecha, horaInicio: evento.horaInicio, horaFin: evento.horaFin })}</span><span>{agenda.length} {agenda.length === 1 ? 'decisión archivada' : 'decisiones archivadas'}</span></div>
      </div>
      <div className="cal-cancel-warning" role="note">
        <IconAlerta aria-hidden="true" />
        <div><strong>Se liberará el horario de los participantes</strong><span>La agenda no se borra: una nueva reunión podrá retomar los temas que sigan pendientes.</span></div>
      </div>
      <div className="field">
        <label htmlFor="cal-cancelar-motivo">Motivo de cancelación</label>
        <textarea id="cal-cancelar-motivo" className="textarea" autoFocus value={motivo} maxLength={500}
          onChange={(e) => setMotivo(e.target.value)} placeholder="Causa y, si corresponde, siguiente paso" />
        <small>{motivo.trim().length} de 500 caracteres, mínimo 8</small>
      </div>
      <p className="cal-reschedule-note"><IconRecordatorio aria-hidden="true" />La fecha, la agenda y los cambios de horario anteriores quedan en el historial.</p>
      <div className="cal-form-actions">
        <button type="button" className="btn-ghost" onClick={onCancelar}>Mantener reunión</button>
        <button type="submit" className="cal-danger-confirm" disabled={!valido}>Confirmar cancelación</button>
      </div>
    </form>
  );
}

function FormularioLogisticaComite({ evento, onCancelar, onGuardar }) {
  const [form, setForm] = useState({ ubicacion: evento.ubicacion ?? '', enlace: evento.enlace ?? '' });
  const ubicacion = form.ubicacion.trim();
  const enlace = form.enlace.trim();
  const enlaceValido = esEnlaceWebValido(enlace);
  const cambio = ubicacion !== (evento.ubicacion ?? '') || enlace !== (evento.enlace ?? '');
  const valido = Boolean(ubicacion || enlace) && enlaceValido && cambio;
  return (
    <form className="cal-form cal-logistics-form" onSubmit={(e) => { e.preventDefault(); if (valido) onGuardar({ ubicacion, enlace }); }}>
      <div className="cal-reschedule-context is-logistics">
        <span className="cal-committee-mark"><IconUbicacion aria-hidden="true" /></span>
        <div><strong>{evento.titulo}</strong><span>{rangoTexto({ fechaInicio: evento.fecha, fechaFin: evento.fecha, horaInicio: evento.horaInicio, horaFin: evento.horaFin })}</span><span>La agenda y los participantes no cambian</span></div>
      </div>
      <div className="field">
        <label htmlFor="cal-comite-ubicacion">Ubicación presencial</label>
        <div className="cal-input-icon"><IconUbicacion aria-hidden="true" /><input id="cal-comite-ubicacion" className="input" autoFocus maxLength={200}
          value={form.ubicacion} onChange={(e) => setForm((actual) => ({ ...actual, ubicacion: e.target.value }))} placeholder="Sala, sede o dirección" /></div>
      </div>
      <div className="field">
        <label htmlFor="cal-comite-enlace">Enlace remoto</label>
        <div className="cal-input-icon"><IconVideollamada aria-hidden="true" /><input id="cal-comite-enlace" className="input" type="url" maxLength={500}
          value={form.enlace} onChange={(e) => setForm((actual) => ({ ...actual, enlace: e.target.value }))} placeholder="https://…" aria-describedby="cal-comite-enlace-ayuda" /></div>
        <small id="cal-comite-enlace-ayuda" className={enlaceValido ? '' : 'cal-form-alert'}>{enlaceValido ? 'Registra un lugar, un enlace o ambos.' : 'Usa un enlace http o https, sin usuario ni contraseña.'}</small>
      </div>
      <p className="cal-reschedule-note"><IconRecordatorio aria-hidden="true" />El cambio queda en el historial. La agenda, los participantes, el horario y el aviso no cambian.</p>
      <div className="cal-form-actions">
        <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-cta" disabled={!valido}>Guardar lugar y enlace</button>
      </div>
    </form>
  );
}

// Reunión de estatus del formato anterior (agenda de alertas). Solo se lee:
// la preparación con puntaje, la asistencia y la conducción por tema se
// retiraron; las reuniones nuevas son eventos con su nota en Reuniones.
function AgendaComite({ comite }) {
  const cerrado = comite.estado === 'cerrado';
  const cancelado = comite.estado === 'cancelado';
  return (
    <section className={`cal-committee is-${comite.estado}`} aria-labelledby="cal-committee-title">
      <header>
        <span className="cal-committee-mark"><IconCompuerta aria-hidden="true" /></span>
        <span>
          <span className="micro-label">{cerrado ? 'Acta publicada' : cancelado ? 'Agenda archivada' : 'Agenda fija'}</span>
          <h3 id="cal-committee-title">{cerrado ? `${comite.agenda.length} acuerdos registrados` : cancelado ? 'Reunión cancelada' : `${comite.agenda.length} decisiones para la reunión`}</h3>
        </span>
      </header>
      <ol aria-label={cerrado ? 'Acuerdos de la reunión de estatus' : 'Agenda de la reunión de estatus'}>
        {comite.agenda.map((item) => <li key={item.itemId} data-prioridad={item.prioridad}>
          <span className="cal-committee-number tnum">{String(item.indice).padStart(2, '0')}</span>
          <div className="cal-committee-copy">
            <header>
              <span>{PRIORIDAD_COMITE_LABEL[item.prioridad] ?? 'Revisión'}</span>
              {item.proyectoCodigo && <b className="tnum">{item.proyectoCodigo}</b>}
            </header>
            <h4>{item.titulo}</h4>
            {!item.resolucion && <p><small>{cancelado ? 'Pendiente al cancelar' : 'Decisión pendiente'}</small>{item.decision}</p>}
            {item.resolucion && <div className="cal-committee-resolution" data-estado={item.resolucion.estado}>
              <strong>{item.resolucion.estadoLabel}</strong>
              <p>{item.resolucion.acuerdo}</p>
              <span>{item.resolucion.responsableNombre ?? 'Responsable registrado'}
                {item.resolucion.seguimientoFecha ? `, seguimiento el ${fmtCorto(item.resolucion.seguimientoFecha)}` : ''}
              </span>
            </div>}
            {!item.resolucion && item.conductorNombre && <span className="cal-committee-owner">Conduce {item.conductorNombre}</span>}
          </div>
        </li>)}
      </ol>
      {cerrado && <footer>Acta cerrada el <time dateTime={comite.cerradaEn}>{fmtLargo(comite.cerradaEn)}</time></footer>}
      {cancelado && <footer>Reunión cancelada el <time dateTime={comite.canceladaEn}>{fmtLargo(comite.canceladaEn)}</time><span>{comite.motivoCancelacion}</span></footer>}
      {!cerrado && !cancelado && comite.reconvocadaDe && <footer>Retoma la reunión cancelada del <time dateTime={comite.reconvocadaDe.fecha}>{fmtLargo(comite.reconvocadaDe.fecha)}</time></footer>}
      {!cerrado && !cancelado && comite.ultimaReprogramacion && <footer>
        Reprogramada {comite.reprogramaciones.length} {comite.reprogramaciones.length === 1 ? 'vez' : 'veces'}, la última el {fmtCorto(comite.ultimaReprogramacion.fechaCambio)}
        <span>De {fmtCorto(comite.ultimaReprogramacion.desde.fecha)} {comite.ultimaReprogramacion.desde.horaInicio} a {fmtCorto(comite.ultimaReprogramacion.hasta.fecha)} {comite.ultimaReprogramacion.hasta.horaInicio}</span>
      </footer>}
      {!cerrado && !cancelado && comite.ultimaLogistica && <footer>
        Lugar y enlace cambiados {comite.logisticaHistorial.length} {comite.logisticaHistorial.length === 1 ? 'vez' : 'veces'}, la última el {fmtCorto(comite.ultimaLogistica.fechaCambio)}
        <span>{comite.ultimaLogistica.hasta.ubicacion || 'Reunión por enlace'}</span>
      </footer>}
      {!cerrado && !cancelado && comite.ultimaReasignacion && <footer>
        Cambio de conductor: {comite.conduccionHistorial.length} {comite.conduccionHistorial.length === 1 ? 'vez' : 'veces'}, la última el {fmtCorto(comite.ultimaReasignacion.fechaCambio)}
        <span>De {comite.ultimaReasignacion.desdeNombre} a {comite.ultimaReasignacion.hastaNombre}</span>
      </footer>}
    </section>
  );
}

// Nota opcional de un evento, una macro o una micro (dueño, 18 dic: «poder
// detallar las cosas o agregar notas a cada evento»). Se escribe aquí mismo;
// en un evento es su detalle, en el plan queda en la actividad.
function NotaDelEvento({ texto = '', onGuardar }) {
  const [borrador, setBorrador] = useState(null);
  const guardar = () => { onGuardar(borrador.trim()); setBorrador(null); };
  if (borrador !== null) {
    return (
      <div className="cal-nota-editor">
        <textarea className="input" rows={3} value={borrador} autoFocus maxLength={2000}
          aria-label="Nota" placeholder="Indicaciones, acuerdos y enlaces"
          onChange={(e) => setBorrador(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setBorrador(null); }
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); guardar(); }
          }} />
        <div className="cal-marca-botones">
          <button type="button" className="cal-feriado-cancel" onClick={() => setBorrador(null)}>Cancelar</button>
          <button type="button" className="cal-feriado-confirm" onClick={guardar}>Guardar nota</button>
        </div>
      </div>
    );
  }
  if (!texto) {
    return <button type="button" className="cal-nota-agregar" onClick={() => setBorrador('')}><IconAgregar aria-hidden="true" />Agregar una nota</button>;
  }
  return (
    <div className="cal-nota">
      <p className="cal-detalle-texto">{texto}</p>
      <button type="button" className="cal-text-link" onClick={() => setBorrador(texto)}>Cambiar nota</button>
    </div>
  );
}

// En la agenda el año solo se dice si no es el de hoy: «Diciembre 2026»
// partía la cabecera del día en tres renglones en el iPad.
const mesDeAgenda = (fecha) => (parseISO(fecha).getFullYear() === new Date().getFullYear()
  ? mesTitulo(fecha).replace(/\s\d{4}$/, '')
  : mesTitulo(fecha));
function Inspector({ data, evento, soloLectura = false, onLlegoRespuesta = null, navegador = null, conflictos = [], resumenPeriodo, periodoLabel, fechaElegida, eventosDelDia = [], eventosTodos = [], onSelect, onClose, onEditar, onEditarCronograma, onAgendarEntregable, onEliminar, onMarcarFeriado, onQuitarFeriado, onGuardarNota, onMover, onPasarFecha, onOmitirFecha, realizacion = null, onNavegar = null, personaDelEquipo = null, onAgregarPunto = null, onEscribirNota = null, abrirProyecto, abrirCronograma, abrirBitacora, abrirDecisiones, onMarcarCompromiso, accionesComite }) {
  if (!evento) {
    const cap = (texto) => (texto ? texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1) : texto);
    const feriadoFooter = fechaElegida && (!soloLectura || feriadoDe(data, fechaElegida))
      ? <>
        <MarcasDelDia data={data} soloLectura={soloLectura} fecha={fechaElegida} eventos={eventosTodos}
          onMarcarFeriado={onMarcarFeriado} onQuitarFeriado={onQuitarFeriado} onMover={onMover} />
      </>
      : null;

    // En Día y Agenda el lienzo ya dice lo del día: al lado va el mes para
    // moverse y lo que está en curso, no la misma lista otra vez.
    if (navegador) return <aside className="cal-inspector is-navegador">{navegador}{feriadoFooter && <div className="inspector-actions">{feriadoFooter}</div>}</aside>;

    // Día elegido con algo que mostrar (compromisos o feriado): el inspector
    // muestra ESE día, no el resumen genérico.
    const feriadoDia = fechaElegida ? feriadoDe(data, fechaElegida) : null;
    if (fechaElegida && (eventosDelDia.length > 0 || feriadoDia)) {
      const diaSemana = DIAS_LARGOS[(parseISO(fechaElegida).getDay() + 6) % 7];
      const { delDia, enCurso } = separarDia(eventosDelDia, fechaElegida);
      return (
        <DetailPanel
          className="cal-inspector is-day"
          eyebrow={`${cap(diaSemana)}${feriadoDia ? ` feriado${feriadoDia.nombre ? `: ${feriadoDia.nombre}` : ''}` : ''}`}
          title={fmtLargo(fechaElegida)}
          footer={feriadoFooter}
        >
          <div className="cal-day-list" role="group" aria-label={`Eventos del ${fmtLargo(fechaElegida)}`}>
            {delDia.length ? delDia.map((item) => {
              const proyecto = data.proyectos.find((p) => p.id === item.proyectoId);
              const momento = momentoDe(item, fechaElegida);
              return (
                <button key={item.id} type="button" className="cal-day-item" data-hecha={estaHecha(item) || undefined} style={{ '--event-color': colorPintado(item.color) }} data-destacable={item.id}
                  onClick={() => onSelect(item)} aria-label={`Ver ${nombreDeEvento(item)}, ${rangoTexto(item)}`}>
                  {(() => { const Glifo = iconoFuenteEvento(item); return <i aria-hidden="true"><Glifo /></i>; })()}
                  <span>
                    {(item.horaInicio || momento) && <time className="tnum">{item.horaInicio ? horaRangoLabel(item) : MOMENTO_LABEL[momento]}</time>}
                    <strong>{item.titulo}</strong>
                    <small><Piezas items={datosDeEvento(item, proyecto)} /></small>
                    <QuienEnAgenda evento={item} enPanel />
                  </span>
                  <IconSiguiente aria-hidden="true" />
                </button>
              );
            }) : <p className="cal-day-empty">{feriadoDia ? 'Día no laborable' : 'Nada vence este día'}</p>}
            <EnCurso data={data} eventos={enCurso} onSelect={onSelect} />
          </div>
        </DetailPanel>
      );
    }

    // Resumen del periodo: cuando el día elegido no está a la vista o no tiene
    // nada. Sin ceros.
    const proximos = [...resumenPeriodo.eventos]
      .filter((item) => item.fechaFin >= hoyISO() && encajaTipo(item, 'proximos'))
      .sort((a, b) => `${a.fechaFin}${a.horaInicio ?? ''}`.localeCompare(`${b.fechaFin}${b.horaInicio ?? ''}`))
      .slice(0, 6);
    const cifras = [
      { etiqueta: 'Entregas', valor: resumenPeriodo.cierres },
      { etiqueta: 'Reuniones', valor: resumenPeriodo.eventos.filter((item) => encajaTipo(item, 'reuniones')).length },
      { etiqueta: 'Personas', valor: resumenPeriodo.personas },
      { etiqueta: 'Cruces de horario', valor: resumenPeriodo.cruces, alerta: true },
    ].filter((c) => c.valor > 0);
    return (
      <DetailPanel
        className="cal-inspector is-empty"
        eyebrow="Resumen"
        title={cap(periodoLabel)}
        footer={feriadoFooter}
      >
        {cifras.length > 0 && <dl className="cal-pulse-metrics">
          {cifras.map((c) => <div key={c.etiqueta} className={c.alerta ? 'has-alert' : undefined}><dt>{c.etiqueta}</dt><dd className="tnum">{c.valor}</dd></div>)}
        </dl>}
        {!cifras.length && !proximos.length && <EmptyState variant="compact" Icon={IconCalendario} title="Sin eventos en este periodo" />}
        {proximos.length > 0 && <section className="cal-pulse-next" aria-labelledby="cal-pulse-next-title">
          <header><span id="cal-pulse-next-title">Próximos eventos</span></header>
          <div>{proximos.map((item) => {
            const proyecto = data.proyectos.find((p) => p.id === item.proyectoId);
            return <button key={item.id} style={{ '--event-color': colorPintado(item.color) }} onClick={() => onSelect(item)}
              aria-label={`Ver ${item.titulo}, ${rangoTexto(item)}`}>
              <i aria-hidden="true" />
              {/* En la fecha final lo que importa es qué proyecto termina (como en
                  Coordinación): el proyecto es el título y «Fecha final» va abajo. */}
              {item.sourceKind === 'deadline' && proyecto
                ? <span><strong>{proyecto.nombre}</strong><small><b className="tnum">Fecha final el {fmtCorto(item.fechaInicio)}</b></small></span>
                : <span><strong>{nombreDeEvento(item)}</strong><small><b className="tnum">{fmtCorto(item.fechaFin)}{item.horaInicio ? ` a las ${item.horaInicio}` : ''}</b>{proyecto && !item.titulo.includes(proyecto.nombre) && <span>{proyecto.nombre}</span>}</small></span>}
              <IconSiguiente aria-hidden="true" />
            </button>;
          })}</div>
        </section>}
      </DetailPanel>
    );
  }

  const proyecto = data.proyectos.find((p) => p.id === evento.proyectoId);
  const personas = evento.responsableIds.map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
  const comite = leerComiteCalendario(data, evento);
  const editable = !soloLectura && evento.sourceKind === 'evento' && !comite;
  // Una macro o una micro se lee igual que en el Plan y el Cronograma (G29).
  const actividad = ['macro', 'micro'].includes(evento.sourceKind)
    ? (evento.sourceKind === 'macro' ? data.macros : data.micros).find((item) => item.id === evento.sourceId) ?? null : null;
  // Cuando ya llegó su día, lo primero es marcarla. Quien es del equipo ve lo suyo,
  // con lo mismo que en el Cronograma (calendario-c19).
  const porMarcar = actividad && actividad.estado !== 'hecha' && evento.fechaFin <= hoyISO();
  const tarea = actividad && personaDelEquipo ? tareaDelEquipo(data, personaDelEquipo, `${evento.sourceKind}:${evento.sourceId}`, hoyISO()) : null;
  const guardado = evento.sourceKind === 'evento' ? data.eventos.find((e) => e.id === evento.sourceId) ?? null : null;
  const propuestos = onAgregarPunto && editable ? puntosPropuestos(data, guardado, { hoy: hoyISO() }) : [];
  const paraNota = onEscribirNota && editable && guardado?.reunionParticular && !guardado.reunionParticular.reunionId && guardado.fecha <= hoyISO();
  const editableCronograma = ['etapa', 'macro', 'micro'].includes(evento.sourceKind);
  // Una fecha de una reunión que se repite y cae en feriado.
  const feriadoSuyo = editable && evento.recurrencia !== 'ninguna' && evento.fechaInicio >= hoyISO() ? feriadoDe(data, evento.fechaInicio) : null;
  const habilSiguiente = feriadoSuyo && primerDiaHabil(evento.fechaInicio, feriadosSet(data));
  // En la fecha final lo que importa es qué proyecto termina: su nombre es el
  // título («Fecha final» ya va arriba) y no se repite en la fila Proyecto.
  const esFechaFinal = evento.sourceKind === 'deadline' && Boolean(proyecto);
  // Navegación bidireccional cronograma ↔ calendario: los derivados no se
  // editan aquí; la acción prominente abre el hogar que gobierna el dato.
  // `destino` sirve para no repetirla entre las acciones rápidas.
  const accionHogar = comite
    ? { destino: 'decisiones', label: 'Abrir en Decisiones', nota: 'Fecha, lugar y asistencia se ajustan aquí. Lo decidido queda en Decisiones.', onClick: () => abrirDecisiones?.(comite.eventoId) }
    : editableCronograma
      ? { destino: 'cronograma', label: 'Abrir en Cronograma', onClick: () => onEditarCronograma(evento) }
      : ['entregable', 'revision'].includes(evento.sourceKind)
        ? { destino: 'insumos', label: 'Abrir en Entregables', onClick: () => abrirProyecto(evento.proyectoId, `insumos-entregables?entregable=${encodeURIComponent(evento.sourceId)}`) }
        : evento.sourceKind === 'deadline'
          ? { destino: 'ficha', label: 'Abrir ficha del proyecto', onClick: () => abrirProyecto(evento.proyectoId) }
          : null;
  return (
    <DetailPanel
      className="cal-inspector"
      eyebrow={<span className="cal-kind">{tipoEventoLabel(evento)}</span>}
      title={esFechaFinal ? proyecto.nombre : evento.titulo}
      onClose={onClose}
    >

      {conflictos.length > 0 && <div className="cal-conflict-box" role="alert">
        <IconAlerta aria-hidden="true" />
        <div><strong>{conflictos.length === 1 ? 'Cruce de agenda' : `${conflictos.length} cruces de agenda`}</strong>
          {conflictos.slice(0, 3).map((conflicto) => {
            const otra = conflicto.eventos.find((item) => item.occurrenceId !== evento.id);
            const responsable = data.responsables.find((item) => item.id === conflicto.responsableId);
            return <span key={conflicto.id}>{responsable?.nombre ?? 'Responsable'} también está en "{otra?.title ?? 'otro evento'}".</span>;
          })}
        </div>
      </div>}

      {comite && <AgendaComite comite={comite} />}

      <dl className="cal-detail-list">
        <div><dt><IconHora aria-hidden="true" />Fecha</dt><dd className="tnum">{rangoTexto(evento)}
          {onMover && !comite && sePuedeMover(evento) && <SelectorFecha
            className="cal-mover" texto="Mover" etiqueta={evento.fechaInicio === evento.fechaFin ? 'Nueva fecha' : 'Nueva fecha de inicio'}
            valor={evento.fechaInicio} onCambio={(v) => v && onMover(evento, { dias: diasEntre(evento.fechaInicio, v) })} />}
        </dd></div>
        {evento.macroNombre && <div><dt><IconCronograma aria-hidden="true" />Macro</dt><dd>{evento.macroNombre}</dd></div>}
        {evento.sourceKind !== 'externo' && <div><dt><IconEnCurso aria-hidden="true" />Estado</dt><dd>{actividad ? estadoDeActividad(actividad, { fin: evento.fechaFin, hoy: hoyISO() }).texto : estadoEventoLabel(evento)}</dd></div>}
        {actividad?.espera && <div><dt><IconEstadoEspera aria-hidden="true" />{rotuloDeEspera(actividad.espera)}</dt><dd>
          <EsperaDeActividad actividad={actividad} onLlego={onLlegoRespuesta && (() => onLlegoRespuesta(evento.sourceKind, evento.sourceId))} />
        </dd></div>}
        {evento.entregablesCount > 0 && <div><dt><IconEntregable aria-hidden="true" />Entregables</dt><dd><b>{evento.entregablesCount} {evento.entregablesCount === 1 ? 'entregable vinculado' : 'entregables vinculados'}</b></dd></div>}
        {evento.recurrencia !== 'ninguna' && evento.recurrenciaHasta && evento.fechaInicio === evento.fechaFin && <div><dt><IconCalendario aria-hidden="true" />Serie</dt><dd>
          <b>{textoDeRepeticion({ ...evento, fecha: evento.fechaInicio })}</b>
          <span>Hasta el {fmtLargo(evento.recurrenciaHasta)}</span>
          {feriadoSuyo && onPasarFecha && <span className="cal-cae-feriado">
            <span>El {fmtCorto(evento.fechaInicio)} es feriado: {feriadoSuyo.nombre || 'día no laborable'}</span>
            <span>
              <button type="button" className="btn-ghost" onClick={() => onPasarFecha(evento, habilSiguiente)}>Pasar al {DIAS_LARGOS[(parseISO(habilSiguiente).getDay() + 6) % 7]} {fmtCorto(habilSiguiente)}</button>
              <button type="button" className="btn-ghost" onClick={() => onOmitirFecha(evento)}>Saltar esta fecha</button>
            </span>
          </span>}
        </dd></div>}
        {evento.recordatorioMinutos > 0 && <div><dt><IconRecordatorio aria-hidden="true" />Aviso</dt><dd>{recordatorioLabel(evento.recordatorioMinutos)}</dd></div>}
        {evento.origenEntregable && (() => {
          const vinculado = proyecto?.entregables?.find((item) => item.id === evento.origenEntregable.entregableId);
          return vinculado && <div><dt><IconEntregable aria-hidden="true" />Entregable</dt><dd>
            <button type="button" className="cal-text-link" onClick={() => abrirProyecto(proyecto.id, `insumos-entregables?entregable=${encodeURIComponent(vinculado.id)}`)}>{vinculado.nombre}</button>
            <span>Si cambias el día del evento, el entregable se mueve con él</span>
          </dd></div>;
        })()}
        {proyecto && !esFechaFinal && <div><dt><IconProyecto aria-hidden="true" />Proyecto</dt><dd><ProyectoIdentidad proyecto={proyecto} size="micro" /></dd></div>}
        {personas.length > 0 && <div><dt><IconParticipantes aria-hidden="true" />{personas.length === 1 ? 'Responsable' : 'Responsables'}</dt><dd className="cal-people cal-people-detalle">
          {/* En el detalle, cada persona con su avatar del chat (dueño, 20 dic). */}
          {personas.map((p) => <span key={p.id} className="cal-persona"><Avatar resp={p} title={p.nombre} dibujo /><span>{p.nombre}</span></span>)}
        </dd></div>}
        {/* En fases, macros, micros y entregables el detalle es un texto armado
            («Micro del cronograma») que repite la fuente: solo se muestra el
            que alguien escribió. */}
        {/* Una reunión agendada se lee por partes: con quién, sobre qué y la
            agenda numerada; el resto de eventos muestra su detalle con sus
            saltos de línea. */}
        {evento.reunionParticular?.contraparte && <div><dt><IconParticipantes aria-hidden="true" />Con</dt><dd>{evento.reunionParticular.contraparte}</dd></div>}
        {evento.reunionParticular?.vinculo && <div><dt><IconEntregable aria-hidden="true" />Sobre</dt><dd>
          {evento.reunionParticular.vinculo.clase === 'entregable' && proyecto
            ? <button type="button" className="cal-text-link" onClick={() => abrirProyecto(proyecto.id, `insumos-entregables?entregable=${encodeURIComponent(evento.reunionParticular.vinculo.entregableId)}`)}>{etiquetaDeVinculo(data, evento)}</button>
            : <span className="cal-dato">{etiquetaDeVinculo(data, evento)}</span>}
        </dd></div>}
        {evento.reunionParticular?.agenda?.length > 0 && <div><dt><IconListaTareas aria-hidden="true" />Agenda</dt><dd>
          <ol className="cal-agenda-puntos">{evento.reunionParticular.agenda.map((punto) => <li key={punto.id}>{punto.titulo}</li>)}</ol>
        </dd></div>}
        {/* Nota opcional, editable aquí mismo en eventos propios, macros y micros. */}
        {onGuardarNota && !comite && !evento.reunionParticular && (editable || ['macro', 'micro'].includes(evento.sourceKind))
          ? <div><dt><IconDescripcion aria-hidden="true" />Nota</dt><dd>
            <NotaDelEvento key={evento.id} texto={editable ? evento.descripcion : evento.nota} onGuardar={(texto) => onGuardarNota(evento, texto)} />
          </dd></div>
          : soloLectura && actividad ? evento.nota && <div><dt><IconDescripcion aria-hidden="true" />Nota</dt><dd className="cal-detalle-texto">{evento.nota}</dd></div>
            : evento.descripcion && !evento.reunionParticular && !comite && !editableCronograma && evento.sourceKind !== 'entregable' && <div><dt><IconDescripcion aria-hidden="true" />Detalle</dt><dd className="cal-detalle-texto">{evento.descripcion}</dd></div>}
        {evento.ubicacion && <div><dt><IconUbicacion aria-hidden="true" />Ubicación</dt><dd>{evento.ubicacion}</dd></div>}
        {evento.enlace && <div><dt><IconVideollamada aria-hidden="true" />Enlace</dt><dd><button className="cal-text-link" onClick={() => abrirEnlace(evento.enlace)}>Abrir enlace <IconEnlaceExterno aria-hidden="true" /></button></dd></div>}
      </dl>

      {propuestos.length > 0 && <section className="cal-propuestos" aria-labelledby="cal-propuestos-titulo">
        <h3 id="cal-propuestos-titulo">Puntos propuestos para la agenda</h3>
        <ul>{propuestos.map((punto) => (
          <li key={punto.id}>
            <span><strong>{punto.texto}</strong><small className="tnum">{punto.detalle}</small></span>
            <button type="button" className="btn-ghost" aria-label={`Agregar "${punto.texto}" a la agenda`} onClick={() => onAgregarPunto(guardado, punto)}>Agregar</button>
          </li>
        ))}</ul>
      </section>}

      {/* Una acción por destino: la que ya es el botón principal (p. ej. «Abrir
          ficha del proyecto» en una fecha final) no se repite aquí. */}
      {proyecto && <div className="cal-project-actions">
        {accionHogar?.destino !== 'ficha' && <button className="btn-ghost" onClick={() => abrirProyecto(proyecto.id)}>Abrir ficha</button>}
        {abrirBitacora && <button className="btn-ghost" onClick={() => abrirBitacora(proyecto.id)}>Ver bitácora</button>}
        {/* Un entregable (o la actividad que lo produce) se puede agendar con hora. */}
        {onAgendarEntregable && (evento.sourceKind === 'entregable' || (['macro', 'micro'].includes(evento.sourceKind) && evento.entregableId)) && (
          <button className="btn-ghost" onClick={(e) => onAgendarEntregable(evento, e.currentTarget)}>Agendar con hora</button>
        )}
        {evento.entregablesCount > 0 && accionHogar?.destino !== 'insumos' && <button className="btn-ghost" onClick={() => abrirProyecto(
          proyecto.id,
          `insumos-entregables${evento.entregablesCount === 1 ? `?entregable=${encodeURIComponent(evento.entregableId)}` : ''}`,
        )}>Ver {evento.entregablesCount === 1 ? 'entregable' : 'entregables'}</button>}
      </div>}
      <div className={`cal-inspector-actions ${accionHogar || evento.sourceKind === 'compromiso' ? 'is-derived' : ''} ${comite ? 'is-committee' : ''} ${editableCronograma ? 'is-schedule' : ''} ${paraNota ? 'con-nota' : ''}`.trim()}>
        {editable ? <>
          {paraNota && <button className="btn-cta" onClick={() => onEscribirNota(guardado)}><IconDescripcion aria-hidden="true" />Escribir la nota</button>}
          <button className={paraNota ? 'btn-ghost' : 'btn-cta'} data-calendar-editor-trigger="edit-event" onClick={() => onEditar(evento)}>Editar evento</button>
          <button className="cal-danger-btn" onClick={() => onEliminar(evento)} title="Eliminar evento"><IconEliminar aria-hidden="true" />Eliminar</button>
        </> : soloLectura && ['evento', 'compromiso'].includes(evento.sourceKind) && !comite ? null : evento.sourceKind === 'compromiso' ? <>
          {/* Cerrarlo desde el día en que aparece es el cierre natural: se marca
              la misma casilla de la nota, no una copia. */}
          <button className="btn-cta" onClick={() => onMarcarCompromiso(evento)}>
            <IconHecha aria-hidden="true" />Marcar como hecho
          </button>
          <p><IconRecordatorio aria-hidden="true" />Se tacha en la nota donde se escribió.</p>
        </> : comite && !abrirDecisiones ? null : comite ? <>
          <div className="cal-committee-action-row">
            <button className="btn-cta" data-calendar-editor-trigger="edit-schedule" onClick={accionHogar.onClick}>
              <IconSiguiente aria-hidden="true" />{accionHogar.label}
            </button>
            <IconButton label="Exportar informe de la reunión de estatus" Icon={IconExportar} onClick={() => accionesComite.exportar(comite.eventoId)}
              disabled={accionesComite.exportando} disabledReason="Preparando el informe…" />
          </div>
          {!soloLectura && comite.estado === 'programado' && <>
            <div className="cal-committee-acciones">
              <button className="btn-ghost" onClick={() => accionesComite.reprogramar(comite.eventoId)}><IconCalendario aria-hidden="true" />Reprogramar</button>
              <button className="btn-ghost" onClick={() => accionesComite.logistica(comite.eventoId)}><IconUbicacion aria-hidden="true" />Lugar y enlace</button>
            </div>
            <button className="cal-danger-btn" onClick={() => accionesComite.cancelar(comite.eventoId)}><IconCerrar aria-hidden="true" />Cancelar reunión</button>
          </>}
          {comite.estado === 'cancelado' && comite.reconvocadaComo && <button className="btn-ghost" onClick={() => accionesComite.verVinculado(comite.reconvocadaComo)}><IconSiguiente aria-hidden="true" />Ver nueva reunión del {fmtCorto(comite.reconvocadaComo.fecha)}</button>}
          <p><IconRecordatorio aria-hidden="true" />{accionHogar.nota}</p>
        </> : accionHogar ? <>
          {porMarcar && realizacion && <ActivityCompletionControl key={evento.id} mode="boton" actividad={actividad} kind={evento.sourceKind} responsables={data.responsables}
            onConfirmar={realizacion.confirmar} onReabrir={realizacion.reabrir} onCambiarEstado={realizacion.cambiarEstado} />}
          {tarea && <div className="tarea-equipo"><AccionesDeTarea key={`${tarea.kind}:${tarea.id}`} tarea={tarea} personaId={personaDelEquipo} navegar={onNavegar} /></div>}
          <button className={(porMarcar && realizacion) || tarea ? 'btn-ghost' : 'btn-cta'} data-calendar-editor-trigger="edit-schedule" onClick={accionHogar.onClick}>
            <IconSiguiente aria-hidden="true" />{accionHogar.label}
          </button>
        </> : <p><IconRecordatorio aria-hidden="true" />{evento.sourceKind === 'externo'
          ? 'Viene de tu Google Calendar: se cambia allá y aquí se ve al volver a abrir el Calendario.'
          : 'Este evento se actualiza desde la ficha del proyecto.'}</p>}
      </div>
    </DetailPanel>
  );
}

const horaDesdeMinutos = (minutos) => {
  const horas = String(Math.floor(minutos / 60)).padStart(2, '0');
  const resto = String(minutos % 60).padStart(2, '0');
  return `${horas}:${resto}`;
};

function ColaConflictos({ data, eventos, conflictos, seleccionId, onSelect, onAbrirPropietario }) {
  const eventoPorId = new Map(eventos.map((evento) => [evento.id, evento]));

  if (conflictos.length === 0) {
    return (
      <EmptyState
        className="cal-conflicts-empty"
        Icon={IconCalendario}
        title="Sin cruces de agenda"
        description="Nadie tiene dos eventos a la misma hora"
      />
    );
  }

  return (
    <div className="cal-conflicts-list" role="list" aria-label="Cruces por persona y horario">
      {conflictos.map((conflicto) => {
        const responsable = data.responsables.find((persona) => persona.id === conflicto.responsableId);
        return (
          <article className="cal-conflict-row" role="listitem" key={conflicto.id}>
            <header className="cal-conflict-row-head">
              <span className="cal-conflict-date">
                <IconCalendario aria-hidden="true" />
                <span><strong>{fmtLargo(conflicto.fecha)}</strong><small>Fecha del cruce</small></span>
              </span>
              <span className="cal-conflict-overlap tnum">
                <IconHora aria-hidden="true" />
                {horaDesdeMinutos(conflicto.inicio)}–{horaDesdeMinutos(conflicto.fin)}
              </span>
              <span className="cal-conflict-person">
                {responsable ? <Avatar resp={responsable} dibujo /> : <IconParticipantes aria-hidden="true" />}
                <span><strong>{responsable?.nombre ?? 'Persona no disponible'}</strong><small>Misma persona en ambos eventos</small></span>
              </span>
            </header>
            <div className="cal-conflict-events" aria-label={`Eventos que se cruzan el ${fmtLargo(conflicto.fecha)}`}>
              {conflicto.eventos.map((bloque) => {
                const evento = eventoPorId.get(bloque.occurrenceId);
                if (!evento) return null;
                const proyecto = data.proyectos.find((item) => item.id === evento.proyectoId);
                const hogar = hogarEdicionLabel(evento);
                const Glifo = iconoFuenteEvento(evento);
                return (
                  <div className="cal-conflict-side" key={bloque.occurrenceId} style={{ '--event-color': colorPintado(evento.color) }}>
                    <button
                      type="button"
                      className={`cal-conflict-open ${evento.id === seleccionId ? 'is-selected' : ''}`.trim()}
                      onClick={() => onSelect(evento)}
                      aria-label={`Abrir ${evento.titulo}, ${bloque.horaInicio} a ${bloque.horaFin || horaDesdeMinutos(bloque.fin)}`}
                    >
                      <Glifo className="cal-conflict-glyph" aria-hidden="true" />
                      <span className="cal-conflict-event-time tnum">{bloque.horaInicio}–{bloque.horaFin || horaDesdeMinutos(bloque.fin)}</span>
                      <span className="cal-conflict-event-copy">
                        <strong>{evento.titulo}</strong>
                        <small><Piezas items={[
                          proyecto?.nombre,
                          fuenteEventoLabel(evento),
                          tipoEventoLabel(evento),
                          evento.esRecurrencia ? 'Evento que se repite' : null,
                        ]} /></small>
                      </span>
                      <IconSiguiente aria-hidden="true" />
                    </button>
                    <button type="button" className="cal-conflict-owner" onClick={() => onAbrirPropietario(evento)}>
                      Gestionar en {hogar}
                      <IconSiguiente aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}

// Alto de una hora en Semana/Día: nunca menos que el del tema, y más si la
// tarjeta tiene espacio, para que la cuadrícula la llene hasta abajo en
// pantallas grandes en vez de cortarse a media altura. Todo lo que depende de
// la hora (filas, bloques, línea de «ahora») usa este mismo valor.
function useAltoHoraQueLlena(ref, horas, clave) {
  const [alto, setAlto] = useState(null);
  const base = useRef(null);
  useLayoutEffect(() => {
    const vista = ref.current;
    const contenedor = vista?.parentElement;
    if (!vista || !contenedor || !horas || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => {
      const zona = vista.querySelector('.cal-week-hours, .cal-dayview-hours');
      const eje = zona?.querySelector('.cal-week-hour-gutter');
      if (!zona || !eje) return;
      if (base.current === null) base.current = eje.offsetHeight / horas;
      // Lo que comparte el contenedor (la tira de la semana en el teléfono)
      // también resta; la copia que sale al cambiar de periodo, no.
      const hermanos = [...contenedor.children].reduce((suma, hijo) => (hijo === vista || hijo.dataset.saliente !== undefined ? suma : suma + hijo.offsetHeight), 0);
      const resto = vista.offsetHeight - zona.offsetHeight + hermanos;
      // Margen de 4px para bordes y redondeo: sin él quedaba un scroll de 2px.
      const disponible = contenedor.clientHeight - resto - 4;
      const px = Math.max(base.current, Math.floor(disponible / horas));
      setAlto((actual) => (actual === px ? actual : px));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(contenedor);
    return () => observador.disconnect();
  }, [ref, horas, clave]);
  return alto;
}

const CLAVE_ESTADO_CALENDARIO = 'arttracker:calendario:estado';
const leerEstadoCalendario = () => {
  try { return JSON.parse(sessionStorage.getItem(CLAVE_ESTADO_CALENDARIO) ?? 'null'); } catch { return null; }
};
const guardarEstadoCalendario = (estado) => {
  try { sessionStorage.setItem(CLAVE_ESTADO_CALENDARIO, JSON.stringify(estado)); } catch { /* sin almacenamiento: se empieza de cero */ }
};

// De lo más amplio a lo más cercano: cada vista se abre desde su lugar en la otra.
const ORDEN_DE_VISTAS = ['mes', 'semana', 'dia'];
function regionDeFecha(pieza, detalle, fecha) {
  const cajas = [...pieza.querySelectorAll('.cal-day[data-fecha], .cal-week-hour-col[data-fecha], .cal-week-allday-cell[data-fecha]')]
    .filter((el) => (detalle === 'semana' ? lunesDe(el.dataset.fecha) === lunesDe(fecha) : el.dataset.fecha === fecha)).map((el) => el.getBoundingClientRect());
  if (!cajas.length) return null;
  return { left: Math.min(...cajas.map((c) => c.left)), right: Math.max(...cajas.map((c) => c.right)), top: Math.min(...cajas.map((c) => c.top)), bottom: Math.max(...cajas.map((c) => c.bottom)) };
}

const CLAVE_PERSONA = 'arttracker:calendario:persona';
const leerPersonaElegida = () => { try { return localStorage.getItem(CLAVE_PERSONA); } catch { return null; } };
const guardarPersonaElegida = (id) => { try { localStorage.setItem(CLAVE_PERSONA, id); } catch { /* sin almacenamiento: vuelve a lo suyo */ } };

export default function Calendario({ abrirProyecto, abrirCronograma, abrirBitacora, abrirDecisiones, calendarioEventoId = null, calendarioSeccion = 'calendario' }) {
  // El equipo consulta el calendario y no guarda aquí: lo que creara o moviera se
  // perdía al recargar.
  const { data: guardada, mutate, setError, soloLectura = false, accionDelEquipo = null } = useStore();
  // Mover una macro o una micro se explica en una nota antes de guardarse,
  // igual que en el Cronograma y el Plan. Mientras tanto el calendario se ve
  // como va a quedar, con lo que se mueve con ella.
  const cambio = useCambioPropuesto({ data: guardada, hoy: hoyISO(), toast: useToast(), donde: soloLectura ? null : 'calendario' });
  const data = cambio.dibujo;
  const reunion = useReunionAbierta();
  const efectoAlCumplir = useEfectoAlCumplir();
  const toast = useToast();
  // Quitar un feriado es un clic sin confirmación (U27): deja aviso con
  // Deshacer. Marcarlo ya pasa por un formulario explícito. Los feriados no
  // tienen id: deshacer tras otros cambios vuelve a marcar solo ese día.
  const quitarFeriado = (fecha) => {
    const previo = feriadoDe(data, fecha);
    aplicarConDeshacer({
      toast,
      mutate,
      cambio: mut.quitarFeriado(fecha),
      siCambioDespues: previo ? (d) => mut.marcarFeriado(previo)(d) : null,
      mensaje: `El ${fmtLargo(fecha)} dejó de ser feriado`,
      uniqueID: 'feriado',
    });
  };
  const marcarFeriado = (fechas, nombre) => aplicarConDeshacer({
    toast, mutate, uniqueID: 'feriado',
    siCambioDespues: (d) => fechas.reduce((x, fecha) => mut.quitarFeriado(fecha)(x), d),
    cambio: (d) => fechas.reduce((x, fecha) => mut.marcarFeriado({ fecha, nombre })(x), d),
    mensaje: fechas.length === 1 ? `El ${fmtLargo(fechas[0])} es feriado` : `${fechas.length} días marcados como feriado`,
  });
  const guardarNota = (evento, texto) => {
    const cambio = evento.sourceKind === 'evento' ? mut.updEvento(evento.sourceId, { descripcion: texto })
      : evento.sourceKind === 'macro' ? mut.updMacro(evento.sourceId, { nota: texto })
        : mut.updMicro(evento.sourceId, { nota: texto });
    mutate(cambio);
    toast({ body: texto ? 'Nota guardada' : 'Nota quitada', uniqueID: 'nota-evento' });
  };
  const realizacion = accionesRealizacion({ toast, mutate, data });
  const agregarPuntoPropuesto = (evento, punto) => {
    // La fila se va y los botones de abajo suben a su lugar.
    ignorarSegundoClic();
    aplicarConDeshacer({
      toast, mutate, cambio: mut.updEvento(evento.id, conPunto(evento, punto.texto)), colecciones: ['eventos'], mensaje: 'Punto agregado a la agenda', uniqueID: 'punto-propuesto',
    });
  };
  const seccion = ['conflictos', 'cruces-agenda'].includes(calendarioSeccion) ? 'conflictos' : 'principal';
  const irA = useIrA();
  const eventoInicial = calendarioEventoId
    ? data.eventos.find((evento) => evento.id === calendarioEventoId) ?? null
    : null;
  // Al volver (con «Volver a Calendario», con el gesto o la flecha del
  // navegador) y al recargar, se recupera lo que se estaba mirando: vista,
  // fecha, filtros y el evento abierto. Entrar por el riel abre en hoy, con los
  // filtros de antes. El día se olvida al día siguiente.
  const location = useLocation();
  const volviendo = useNavigationType() === 'POP' || Boolean(location.state?.retornando);
  const [previo] = useState(() => {
    const guardado = eventoInicial ? null : leerEstadoCalendario();
    if (!guardado || (volviendo && guardado.dia === hoyISO())) return guardado;
    const { proyectoFiltro, personaFiltro, tipoFiltro } = guardado;
    return { proyectoFiltro, personaFiltro, tipoFiltro };
  });
  // En el teléfono (bajo 768 px) solo Agenda y Día: la semana y el mes no
  // caben a lo ancho y se leen mejor en el iPad o el computador (dueño, 13
  // dic 2026: en el iPhone se consulta y se hace lo rápido).
  const enTelefono = useEnTelefono();
  // Bajo 861 px el panel de detalle de la derecha no cabe (calendario.css):
  // tocar un evento lo abre en una hoja que sube desde abajo.
  const detalleAngosto = useConsultaMedios('(max-width: 860px)');
  const [vista, setVista] = useState(() => {
    const pedida = eventoInicial ? 'agenda' : previo?.vista ?? (enTelefono ? 'agenda' : 'mes');
    return enTelefono ? vistaEnTelefono(pedida) : pedida;
  });
  // Semana hasta 1599 px (iPad acostado, Mac de 13 a 15): con el panel al
  // lado cada día quedaba en unos 80 px y las píldoras decían «Ca…». La
  // semana usa todo el ancho y el detalle sube en una hoja al tocar.
  const semanaAncha = useConsultaMedios('(max-width: 1599px)') && vista === 'semana' && seccion === 'principal';
  const detalleEnHoja = detalleAngosto || semanaAncha;
  useEffect(() => {
    if (enTelefono && vistaEnTelefono(vista) !== vista) setVista(vistaEnTelefono(vista));
  }, [enTelefono, vista]);
  const [ancla, setAncla] = useState(eventoInicial?.fecha ?? previo?.ancla ?? hoyISO());
  const [seleccionId, setSeleccionId] = useState(eventoInicial ? `evento:${eventoInicial.id}` : previo?.seleccionId ?? null);
  const [fechaElegida, setFechaElegida] = useState(eventoInicial?.fecha ?? previo?.fechaElegida ?? hoyISO());
  // Abierto desde ayer y mostrando ayer: pasa a hoy. Otra fecha elegida se queda.
  useAlCambiarDia(useHoy(), (ayer, hoy) => {
    setAncla((actual) => (actual === ayer ? hoy : actual));
    setFechaElegida((actual) => (actual === ayer ? hoy : actual));
  });
  // Si ya estaba abierto y llega otro evento pedido (un enlace desde otra
  // sección), se muestra igual que al entrar: agenda, su fecha y su detalle.
  const eventoPedidoRef = useRef(calendarioEventoId);
  useEffect(() => {
    if (!calendarioEventoId || eventoPedidoRef.current === calendarioEventoId) return;
    eventoPedidoRef.current = calendarioEventoId;
    const evento = data.eventos.find((item) => item.id === calendarioEventoId);
    if (!evento) return;
    setVista('agenda');
    setAncla(evento.fecha);
    setFechaElegida(evento.fecha);
    setSeleccionId(`evento:${evento.id}`);
  }, [calendarioEventoId, data.eventos]);
  const [consulta, setConsulta] = useState(previo?.consulta ?? '');
  const [proyectoFiltro, setProyectoFiltro] = useState(previo?.proyectoFiltro ?? 'todos');
  // Quien no coordina entra con lo suyo; si pasa a "Todo el equipo", se recuerda.
  const delEquipo = esPublicoEquipo(data.ajustes);
  const yo = usePersonaDelEquipo(data);
  const [personaElegida, setPersonaElegida] = useState(() => (eventoInicial ? 'todos' : (delEquipo ? leerPersonaElegida() : previo?.personaFiltro) ?? null));
  const existe = personaElegida === 'todos' || data.responsables.some((r) => r.id === personaElegida);
  const personaFiltro = (existe ? personaElegida : null) ?? (delEquipo ? yo : null) ?? 'todos';
  const setPersonaFiltro = (id) => { setPersonaElegida(id); if (delEquipo) guardarPersonaElegida(id); };
  const [tipoFiltro, setTipoFiltro] = useState(previo?.tipoFiltro ?? 'operativo');
  useEffect(() => {
    guardarEstadoCalendario({ dia: hoyISO(), vista, ancla, seleccionId, fechaElegida, consulta, proyectoFiltro, personaFiltro, tipoFiltro });
  }, [vista, ancla, seleccionId, fechaElegida, consulta, proyectoFiltro, personaFiltro, tipoFiltro]);
  // Un día o periodo vacío por filtros ofrece volver a la agenda completa.
  const hayFiltrosCalendario = Boolean(consulta.trim()) || proyectoFiltro !== 'todos' || personaFiltro !== 'todos' || tipoFiltro !== 'operativo';
  const quitarFiltrosCalendario = () => {
    setConsulta('');
    setProyectoFiltro('todos');
    setPersonaFiltro('todos');
    setTipoFiltro('operativo');
  };
  const accionQuitarFiltros = hayFiltrosCalendario
    ? <button type="button" className="btn-ghost" onClick={quitarFiltrosCalendario}>Quitar filtros</button>
    : null;
  const [mostrarHistorial, setMostrarHistorial] = useState(false);
  const [formulario, setFormulario] = useState(null);
  // El renglón para escribir un evento. `borrador`: lo que dice hasta ahora, que
  // se dibuja en el calendario con los demás.
  const [escribir, setEscribir] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const renglonRef = useRef(null);
  const renglon = useSalida(seccion === 'principal' ? escribir : null);
  const [reprogramacion, setReprogramacion] = useState(null);
  const [cancelacion, setCancelacion] = useState(null);
  const [logistica, setLogistica] = useState(null);
  const [eventoEliminar, setEventoEliminar] = useState(null);
  const inspectorTriggerRef = useRef(null);
  const nuevoEventoRef = useRef(null);

  // M8b: capa de solo lectura con el Google Calendar del dueño, leída por su
  // dirección iCal privada desde la app de escritorio. Se pide al abrir el
  // Calendario o al cambiar la dirección; nunca en bucle.
  const urlExterna = data.ajustes?.calendarioExternoUrl ?? '';
  const puedeLeerExterno = typeof window !== 'undefined' && Boolean(window.arttracker?.leerCalendarioExterno);
  const [externo, setExterno] = useState({ estado: 'inactivo', eventos: [], error: '' });
  useEffect(() => {
    if (!urlExterna || !puedeLeerExterno) {
      setExterno({ estado: 'inactivo', eventos: [], error: '' });
      return undefined;
    }
    let vigente = true;
    setExterno((actual) => ({ ...actual, estado: 'cargando', error: '' }));
    window.arttracker.leerCalendarioExterno(urlExterna).then((respuesta) => {
      if (!vigente) return;
      if (!respuesta?.ok) {
        setExterno({ estado: 'error', eventos: [], error: respuesta?.error || 'No se pudo leer el calendario.' });
        return;
      }
      const hoy = hoyISO();
      const lista = leerIcs(respuesta.texto, { desde: addDays(hoy, -30), hasta: addDays(hoy, 120) }).map((evento) => ({
        ...evento,
        sourceId: evento.id,
        sourceKind: 'externo',
        tipo: 'externo',
        horaInicio: evento.horaInicio ?? '',
        horaFin: evento.horaFin ?? '',
        proyectoId: null,
        responsableIds: [],
        descripcion: '',
        enlace: '',
        color: 'var(--data-neutral)',
        estado: 'pendiente',
        esComite: false,
        estadoComite: null,
        esReconvocatoria: false,
        recurrencia: 'ninguna',
        recurrenciaHasta: '',
        recordatorioMinutos: 0,
        esRecurrencia: false,
      }));
      setExterno({ estado: 'listo', eventos: lista, error: '' });
    }).catch(() => {
      if (vigente) setExterno({ estado: 'error', eventos: [], error: 'No se pudo leer el calendario.' });
    });
    return () => { vigente = false; };
  }, [urlExterna, puedeLeerExterno]);
  const [urlBorrador, setUrlBorrador] = useState('');
  const eventosGuardados = useMemo(() => [...derivarEventosCalendario(data), ...eventosDeRevision(data), ...externo.eventos], [data, externo.eventos]);
  const eventos = useMemo(() => {
    if (!escribir || !borrador?.fecha) return eventosGuardados;
    const suyo = { ...borrador, id: ID_BORRADOR, titulo: borrador.titulo || 'Nuevo evento' };
    return [...eventosGuardados, ...derivarEventosCalendario({ ...data, eventos: [suyo] }).filter(esBorrador)];
  }, [eventosGuardados, escribir, borrador, data]);
  const totalHistoricos = useMemo(() => eventos.filter((evento) => evento.estado === 'cancelado').length, [eventos]);
  const conflictos = useMemo(() => calcularConflictosCalendario(data), [data]);
  const resumenConflictos = useMemo(() => ({
    personas: new Set(conflictos.map((conflicto) => conflicto.responsableId)).size,
    fechas: new Set(conflictos.map((conflicto) => conflicto.fecha)).size,
  }), [conflictos]);
  const conflictosPorEvento = useMemo(() => {
    const mapa = new Map();
    for (const conflicto of conflictos) {
      for (const id of conflicto.occurrenceIds) mapa.set(id, [...(mapa.get(id) ?? []), conflicto]);
    }
    return mapa;
  }, [conflictos]);
  // Lo que se dibuja con los filtros. La búsqueda no quita nada del mes, la
  // semana ni el día: lo que no coincide se atenúa y los resultados van aparte.
  const visibles = useMemo(() => {
    return ordenarEventosCalendario(eventos.filter((e) => esBorrador(e) || (
      (mostrarHistorial || e.estado !== 'cancelado') &&
      (proyectoFiltro === 'todos' || e.proyectoId === proyectoFiltro) &&
      (personaFiltro === 'todos' || e.responsableIds.includes(personaFiltro)) &&
      encajaTipo(e, tipoFiltro)
    )), conflictos);
  }, [eventos, conflictos, proyectoFiltro, personaFiltro, tipoFiltro, mostrarHistorial]);
  const buscando = Boolean(consulta.trim());
  const indiceBusqueda = useMemo(() => (buscando ? indiceDeEventos(visibles, data) : null), [buscando, visibles, data]);
  const filtrados = useMemo(
    () => (indiceBusqueda ? visibles.filter((e) => coincideConBusqueda(indiceBusqueda.get(e.id), consulta)) : visibles),
    [visibles, indiceBusqueda, consulta]
  );
  const encontrados = useMemo(() => (buscando ? new Set(filtrados.map((e) => e.id)) : null), [buscando, filtrados]);
  const seleccionado = eventos.find((e) => e.id === seleccionId) ?? null;

  const rangoMes = useMemo(() => {
    const primero = inicioMes(ancla);
    const start = lunesDe(primero);
    // Solo las semanas del mes: una fila entera del mes siguiente le quitaba
    // alto a las que sí importan.
    const semanas = Math.ceil((diasEntre(start, sumarMeses(primero, 1))) / 7);
    return Array.from({ length: semanas * 7 }, (_, i) => addDays(start, i));
  }, [ancla]);
  const rangoSemana = useMemo(() => {
    const start = lunesDe(ancla);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [ancla]);
  // Los carriles visibles del mes dependen del alto real de cada fila: con la
  // ventana baja caben menos, y el «+N más» necesita su propio espacio debajo
  // del último evento en vez de montarse encima.
  // Bajo la cabecera de la semana: qué días son feriado.
  const marcasSemana = useMemo(() => {
    const marcas = rangoSemana.map((fecha, desde) => {
      const feriado = feriadoDe(data, fecha);
      return feriado && { id: `feriado:${fecha}`, nombre: feriado.nombre || 'Feriado', desde };
    }).filter(Boolean);
    return marcas;
  }, [data, rangoSemana]);
  const cuadricula = vista === 'mes' ? rangoMes : rangoSemana;
  const mesGridRef = useRef(null);
  const [medidasMes, setMedidasMes] = useState(null);
  useEffect(() => {
    const grid = mesGridRef.current;
    if (!grid || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => {
      const estilo = getComputedStyle(grid);
      const px = (nombre) => parseFloat(estilo.getPropertyValue(nombre));
      setMedidasMes((previas) => {
        const nuevas = {
          altoTotal: grid.clientHeight,
          altoCabecera: px('--h-control'),
          altoCarril: px('--h-chip'),
          // El «+N más» mide lo que una píldora compacta (--h-badge), no un
          // carril entero: con 24 px de sobra se perdía el segundo carril en
          // portátiles de 768 px de alto y la celda solo decía «+N más».
          altoMas: px('--h-badge'),
          // Piso de una semana encogida: su número de día y un respiro del
          // alto de una píldora (no el --cal-month-row-min de filas iguales,
          // que a 720 px dejaba todas las semanas casi del mismo alto).
          altoMinimo: px('--h-control') + px('--h-badge'),
          anchoTotal: grid.clientWidth,
        };
        return previas && Object.keys(nuevas).every((k) => previas[k] === nuevas[k]) ? previas : nuevas;
      });
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(grid);
    return () => observador.disconnect();
  }, [vista]);
  const layoutMesBase = useMemo(
    () => construirLayoutMes(visibles, rangoMes, { maxCarriles: 99 }),
    [visibles, rangoMes]
  );
  // Sábado y domingo van más angostos, salvo que ahí caiga algo de un solo día.
  const conFinde = useMemo(() => layoutMesBase.segmentos.some((s) => s.columnaInicio > 5 && s.evento.fechaInicio === s.evento.fechaFin), [layoutMesBase]);
  // Lo de un día lleva su nombre entero donde hay alto: hasta tres renglones,
  // primero donde no cuesta nada, luego en la semana en curso y las que vienen.
  const { layoutMes, altosMes } = useMemo(() => {
    const semanas = Array.from({ length: Math.ceil(rangoMes.length / 7) }, (_, i) => i);
    const deUnDia = (s) => s.evento.fechaInicio === s.evento.fechaFin;
    const nivel = new Map(); // fecha -> renglones que se permiten ese día
    const partes = conFinde ? 7 : 6.4;
    const pide = new Map(layoutMesBase.segmentos.filter(deUnDia).map((s) => {
      const ancho = (medidasMes?.anchoTotal ?? 0) / partes * (s.columnaInicio > 5 && !conFinde ? 0.7 : 1);
      return [s.evento.id, renglonesDe(textoDePildora(s.evento), ancho - 26 - (s.evento.quienes?.length ? 20 : 0), anchoDeTexto)];
    }));
    const armar = (maxCarriles) => priorizarLayoutCalendario(layoutMesBase, rangoMes, conflictos, {
      maxCarriles, barrasAbajo: true,
      altoDe: (s) => (deUnDia(s) ? Math.min(nivel.get(s.inicio) ?? 1, pide.get(s.evento.id) ?? 1) : 1),
    });
    const pedir = () => {
      const demanda = semanas.map(() => 0);
      for (const s of armar(99).segmentos) demanda[s.semana] = Math.max(demanda[s.semana], s.carril + (s.alto ?? 1));
      return demanda;
    };
    let demanda = pedir();
    if (!medidasMes || !(medidasMes.altoTotal > 0)) {
      return { altosMes: { pesos: demanda.map(() => 1), carriles: demanda.map(() => 3) }, layoutMes: armar(3) };
    }
    const { altoTotal, altoCabecera, altoCarril, altoMinimo } = medidasMes;
    const ocupa = (lista) => lista.reduce((suma, n) => suma + Math.max(altoMinimo, altoCabecera + n * altoCarril), 0);
    const actual = rangoMes.indexOf(lunesDe(hoyISO())) / 7;
    const semanaDe = (fecha) => Math.floor(rangoMes.indexOf(fecha) / 7);
    const crecen = [...new Set(layoutMesBase.segmentos.filter((s) => deUnDia(s) && pide.get(s.evento.id) > 1).map((s) => s.inicio))]
      .sort((x, y) => (semanaDe(x) < actual) - (semanaDe(y) < actual) || x.localeCompare(y));
    for (const gratis of [true, false]) {
      for (const renglones of [2, 3]) {
        for (const fecha of crecen) {
          const antes = nivel.get(fecha) ?? 1;
          if (antes !== renglones - 1) continue;
          nivel.set(fecha, renglones);
          const nueva = pedir();
          if (gratis ? nueva.every((n, i) => n <= demanda[i]) : ocupa(nueva) <= altoTotal) demanda = nueva;
          else nivel.set(fecha, antes);
        }
      }
    }
    const altos = altosDeSemanasMes({ demanda, ...medidasMes });
    const cabe = semanas.map((i) => altos.carriles[i] >= demanda[i]);
    const final = () => armar((semana) => altos.carriles[semana] ?? 3);
    // En una semana que no cabe, el segundo renglón va solo donde no esconde
    // nada: le quitaba el lugar a las barras largas, que salían en pedazos.
    const escondidos = (layout) => layout.ocultos.reduce((suma, o) => suma + o.cantidad, 0);
    const enDuda = [...nivel].filter(([fecha, n]) => n > 1 && !cabe[semanaDe(fecha)]);
    enDuda.forEach(([fecha]) => nivel.delete(fecha));
    let layout = final();
    for (const [fecha, n] of enDuda) {
      nivel.set(fecha, n);
      const nuevo = final();
      if (escondidos(nuevo) <= escondidos(layout)) layout = nuevo; else nivel.delete(fecha);
    }
    return { altosMes: altos, layoutMes: layout };
  }, [layoutMesBase, rangoMes, conflictos, medidasMes, conFinde]);
  const filasMes = altosMes.pesos.map((peso) => `minmax(0, ${peso}fr)`).join(' ');
  // Semana/Día separan dos lecturas temporales: el carril de todo-el-día
  // (hitos y rangos del plan, sin hora en el dominio) y el eje de horas
  // (compromisos con franja horaria real).
  // Lo que cruza la semana entera no es de ningún día: va en un renglón que se
  // abre ("En curso 4"), y arriba queda lo que empieza, termina o vence.
  const [cruzanAbiertos, setCruzanAbiertos] = useState(false);
  const cruza = (evento) => ['etapa', 'macro', 'micro'].includes(evento.sourceKind) && evento.fechaInicio < rangoSemana[0] && evento.fechaFin > rangoSemana[6];
  const cruzanSemana = useMemo(() => visibles.filter((e) => esEventoTodoDia(e) && cruza(e)), [visibles, rangoSemana]); // eslint-disable-line react-hooks/exhaustive-deps
  const eventosSemanaTodoDia = useMemo(() => visibles.filter((e) => esEventoTodoDia(e) && (cruzanAbiertos || !cruza(e))), [visibles, rangoSemana, cruzanAbiertos]); // eslint-disable-line react-hooks/exhaustive-deps
  // En la semana todo cabe (sin tope de carriles): se ordena por tiempo, como
  // en el mes de cada día, y lo que viene de antes o dura varios días queda
  // arriba; lo de un solo día, debajo. Priorizar solo hace falta cuando hay
  // que elegir qué se ve (el mes).
  const { layoutSemana, sueltosSemana } = useMemo(() => {
    const deUnDia = (segmento) => segmento.dias === 1;
    const { segmentos } = construirLayoutMes(eventosSemanaTodoDia, rangoSemana, { maxCarriles: 99 });
    const barras = new Set(segmentos.filter((segmento) => !deUnDia(segmento)).map((segmento) => segmento.evento));
    return {
      layoutSemana: construirLayoutMes([...barras], rangoSemana, { maxCarriles: 99 }),
      sueltosSemana: rangoSemana.map((_, i) => segmentos.filter((segmento) => deUnDia(segmento) && segmento.columnaInicio === i + 1)),
    };
  }, [eventosSemanaTodoDia, rangoSemana]);
  const bloquesSemana = useMemo(() => rangoSemana.map((fecha) =>
    encajarEnColumna(apilarBloquesDia(visibles.filter((evento) => esEventoConHora(evento) && dentroDia(evento, fecha))))
  ), [visibles, rangoSemana]);
  const ejeSemana = useMemo(() => ejeHorario(bloquesSemana), [bloquesSemana]);
  const eventosDia = useMemo(() => visibles.filter((evento) => dentroDia(evento, ancla)), [visibles, ancla]);
  // En la tira cuentan los del día: con lo que solo sigue en curso, todos los
  // días tenían los mismos tres puntos.
  const conteoDelDia = (fecha) => filtrados.filter((evento) => dentroDia(evento, fecha) && (evento.fechaInicio === fecha || !sigueEnCurso(evento, fecha))).length;
  const elegirDiaTira = (fecha) => { limpiarContexto(); setAncla(fecha); setFechaElegida(fecha); };
  // Sin panel del día al lado (iPad de pie, ≤860 px), tocar un día del mes no
  // mostraba nada y los nombres se leían «Capacitaci…»: abre ese día en Día.
  const elegirDiaMes = (fecha) => {
    if (escribir) { renglonRef.current?.cambiar({ fecha }); renglonRef.current?.enfocar(); return; }
    if (detalleAngosto) { limpiarContexto(); setAncla(fecha); setFechaElegida(fecha); setVista('dia'); return; }
    setFechaElegida(fecha); setSeleccionId(null);
  };
  // Compromisos del día elegido: alimentan el estado «día» del inspector.
  const eventosDelDiaElegido = useMemo(
    () => (fechaElegida ? ordenarEventosCalendario(filtrados.filter((evento) => dentroDia(evento, fechaElegida))) : []),
    [filtrados, fechaElegida]
  );
  const { delDia: diaTodoDia, enCurso: diaEnCurso } = useMemo(() => separarDia(eventosDia.filter(esEventoTodoDia), ancla), [eventosDia, ancla]);
  const bloquesDia = useMemo(() => apilarBloquesDia(eventosDia.filter(esEventoConHora)), [eventosDia]);
  const ejeDia = useMemo(() => ejeHorario([bloquesDia]), [bloquesDia]);
  const vistaHorasRef = useRef(null);
  const altoHora = useAltoHoraQueLlena(vistaHorasRef, vista === 'semana' ? ejeSemana.horas.length : vista === 'dia' ? ejeDia.horas.length : 0, vista);
  // Al abrir una semana o un día, las horas llegan a la que importa: la próxima
  // reunión de hoy, o la hora actual; otro día, su primera reunión.
  const periodoHoras = vista === 'semana' ? rangoSemana[0] : vista === 'dia' ? ancla : null;
  useLayoutEffect(() => {
    const zona = vistaHorasRef.current;
    const marco = zona?.parentElement;
    if (!periodoHoras || !altoHora || !marco || marco.scrollHeight - marco.clientHeight < 8) return;
    const hoy = hoyISO();
    const dias = vista === 'semana' ? rangoSemana.map((fecha, i) => [fecha, bloquesSemana[i]]) : [[ancla, bloquesDia]];
    const ahora = new Date().getHours() * 60 + new Date().getMinutes();
    const deHoy = dias.find(([fecha]) => fecha === hoy)?.[1];
    const inicios = (deHoy ?? dias.flatMap(([, bloques]) => bloques)).map((b) => b.inicio).filter((m) => !deHoy || m >= ahora);
    const minuto = inicios.length ? Math.min(...inicios) : deHoy ? ahora : null;
    const eje = vista === 'semana' ? ejeSemana : ejeDia;
    const horas = zona.querySelector('.cal-week-hours, .cal-dayview-hours');
    if (minuto == null || !horas) return;
    const y = horas.offsetTop + (Math.min(minuto, eje.fin - 60) - eje.inicio) / 60 * altoHora;
    const sobra = y + altoHora * 1.5 - marco.clientHeight;
    marco.scrollTop = sobra > 0 ? sobra : 0;
  }, [periodoHoras, vista, Boolean(altoHora)]); // eslint-disable-line react-hooks/exhaustive-deps
  const estiloAltoHora = altoHora ? { '--cal-hour-h': `${altoHora}px` } : null;
  const [ahoraMinutos, setAhoraMinutos] = useState(() => {
    const ahora = new Date();
    return ahora.getHours() * 60 + ahora.getMinutes();
  });
  useEffect(() => {
    if (vista !== 'dia' && vista !== 'semana') return undefined;
    const leerAhora = () => {
      const ahora = new Date();
      setAhoraMinutos(ahora.getHours() * 60 + ahora.getMinutes());
    };
    leerAhora();
    const temporizador = setInterval(leerAhora, 60000);
    return () => clearInterval(temporizador);
  }, [vista]);
  const agenda = useMemo(() => filtrados.filter((e) => e.fechaFin >= ancla && e.fechaInicio <= addDays(ancla, 60)), [filtrados, ancla]);
  const { dias: diasAgenda, enCurso: agendaEnCurso } = useMemo(() => diasDeAgenda(agenda, ancla, addDays(ancla, 60)), [agenda, ancla]);
  const periodoVisible = useMemo(() => {
    if (vista === 'mes') {
      const inicio = inicioMes(ancla);
      return { inicio, fin: addDays(sumarMeses(inicio, 1), -1) };
    }
    if (vista === 'semana') return { inicio: rangoSemana[0], fin: rangoSemana[rangoSemana.length - 1] };
    if (vista === 'dia') return { inicio: ancla, fin: ancla };
    return { inicio: ancla, fin: addDays(ancla, 60) };
  }, [vista, rangoSemana, ancla]);
  const guardados = useMemo(() => filtrados.filter((e) => !esBorrador(e)), [filtrados]);
  const resumenPeriodo = useMemo(() => resumirPeriodoCalendario(
    guardados,
    periodoVisible.inicio,
    periodoVisible.fin,
    conflictos
  ), [guardados, periodoVisible, conflictos]);
  // Lo que viene de Google no se vuelve a exportar: ya vive allá.
  const exportables = resumenPeriodo.eventos.filter((evento) => evento.sourceKind !== 'externo');
  // M7: para llevar la agenda a Google Calendar sirve un horizonte fijo, no
  // solo lo que se ve: de hoy a tres meses, con los filtros activos.
  const DIAS_HORIZONTE_EXPORTAR = 90;
  const proximosExportables = useMemo(() => {
    const hoy = hoyISO();
    const hasta = addDays(hoy, DIAS_HORIZONTE_EXPORTAR);
    return guardados.filter((evento) => evento.sourceKind !== 'externo' && evento.fechaFin >= hoy && evento.fechaInicio <= hasta);
  }, [guardados]);
  const titulo = vista === 'mes' ? mesTitulo(ancla)
    : vista === 'semana' ? `${rangoSemana[0].slice(0, 7) === rangoSemana[6].slice(0, 7) ? parseISO(rangoSemana[0]).getDate() : fmtCorto(rangoSemana[0])} al ${fmtLargo(rangoSemana[6])}`
      : vista === 'dia' ? fmtLargo(ancla)
      : `Desde el ${fmtCorto(ancla)}`;
  const periodoLabel = vista === 'mes' ? mesTitulo(ancla)
    : vista === 'semana' ? `la semana del ${fmtCorto(periodoVisible.inicio)} al ${fmtCorto(periodoVisible.fin)}`
      : vista === 'dia' ? fmtLargo(ancla)
      : `el periodo del ${fmtCorto(periodoVisible.inicio)} al ${fmtCorto(periodoVisible.fin)}`;

  const recordarDisparadorInspector = (trigger = document.activeElement) => {
    if (trigger instanceof HTMLElement && trigger !== document.body) {
      inspectorTriggerRef.current = {
        element: trigger,
        key: trigger.dataset.calendarEditorTrigger ?? null,
      };
    }
  };
  const cancelarEvento = () => { if (!formulario.id) borrarBorrador(claveDetalle(formulario)); cancelarInspector(setFormulario); };
  const cancelarInspector = (setter) => {
    const remembered = inspectorTriggerRef.current;
    setter(null);
    requestAnimationFrame(() => {
      const fallback = remembered?.key
        ? [...document.querySelectorAll('[data-calendar-editor-trigger]')]
          .find((candidate) => candidate.dataset.calendarEditorTrigger === remembered.key)
        : null;
      const trigger = remembered?.element?.isConnected ? remembered.element : fallback;
      trigger?.focus();
    });
  };
  // Sin nada escrito, el renglón se cierra al abrir otra cosa; un filtro o cambiar de vista no lo cierra.
  const cerrarInspectorLectura = () => cancelarInspector(setSeleccionId);
  const cerrarFormulariosComite = () => { setReprogramacion(null); setCancelacion(null); setLogistica(null); };
  const limpiarContexto = () => { setSeleccionId(null); setFormulario(null); cerrarFormulariosComite(); };
  const mover = (n) => {
    limpiarContexto();
    setAncla((fecha) => vista === 'mes' ? sumarMeses(fecha, n) : addDays(fecha, n * (vista === 'semana' ? 7 : vista === 'dia' ? 1 : 14)));
  };
  const cambiarVista = (id) => {
    if (id === vista) return;
    limpiarContexto();
    // El día elegido en el mes o la semana pasa a la vista que se abre.
    const hoy = hoyISO();
    const { inicio, fin } = periodoVisible;
    const aLaVista = (fecha) => fecha >= inicio && fecha <= fin;
    if (['mes', 'semana'].includes(vista)) {
      const fecha = aLaVista(fechaElegida) ? fechaElegida : aLaVista(hoy) ? hoy : primerDiaHabil(inicio, feriadosSet(data));
      setAncla(fecha);
      setFechaElegida(fecha);
    }
    setVista(id);
  };
  const irAHoy = () => { const hoy = hoyISO(); limpiarContexto(); setAncla(hoy); setFechaElegida(hoy); };
  // Con un formulario abierto no hay teclas: cambiar de vista lo cerraría.
  const conTeclas = seccion === 'principal' && !escribir && !formulario && !reprogramacion && !cancelacion && !logistica;
  useTeclasDePantalla(!conTeclas ? {} : {
    ...(enTelefono ? {} : { m: () => cambiarVista('mes'), s: () => cambiarVista('semana') }),
    d: () => cambiarVista('dia'),
    a: () => cambiarVista('agenda'),
    h: irAHoy,
    n: () => nuevoEvento(undefined, nuevoEventoRef.current),
    ArrowLeft: () => mover(-1),
    ArrowRight: () => mover(1),
  });
  const cambiarFiltro = (setter, value) => {
    limpiarContexto();
    setter(value);
  };
  const seleccionar = (evento) => {
    if (esBorrador(evento)) { renglonRef.current?.enfocar(); return; }
    // Con algo ya escrito, mirar otro evento no lo borra.
    if (!borrador?.titulo) cerrarRenglon();
    recordarDisparadorInspector();
    setSeleccionId(evento.id);
    setFormulario(null);
    cerrarFormulariosComite();
  };
  const seleccionarDesdeConflictos = (evento) => {
    seleccionar(evento);
    setAncla(evento.fechaInicio);
    setFechaElegida(evento.fechaInicio);
  };
  // Enlace directo al propietario de cada compromiso cruzado: el comité se
  // gestiona en Decisiones, el plan en Cronograma y la agenda manual aquí.
  const abrirPropietarioConflicto = (evento) => {
    if (evento.esComite) abrirDecisiones?.(evento.sourceId);
    else if (['etapa', 'macro', 'micro'].includes(evento.sourceKind)) abrirCronograma?.(evento.proyectoId, ['macro', 'micro'].includes(evento.sourceKind) ? `${evento.sourceKind}:${evento.sourceId}` : null);
    else seleccionarDesdeConflictos(evento);
  };
  // El día elegido solo cuenta mientras está a la vista: en otro mes el panel
  // resume ese mes, y al volver se encuentra el día como estaba.
  const diaALaVista = !['mes', 'semana'].includes(vista) || (fechaElegida >= cuadricula[0] && fechaElegida <= cuadricula[cuadricula.length - 1]);
  const nuevoEvento = (fechaPedida, trigger, franja = null) => {
    if (soloLectura) return;
    // Con «Nuevo evento» y el día de hoy en fin de semana, se propone el
    // próximo día hábil: nadie agenda la reunión del equipo para el domingo.
    // Un día elegido a propósito (doble clic en la celda) se respeta.
    let fecha = fechaPedida ?? (diaALaVista ? fechaElegida : primerDiaHabil(periodoVisible.inicio, feriadosSet(data)));
    if (!fechaPedida && fecha === hoyISO()) fecha = primerDiaHabil(fecha, feriadosSet(data));
    recordarDisparadorInspector(trigger);
    cerrarFormulariosComite();
    // Hoy, la próxima hora en punto dentro de la jornada; otro día, las 9.
    const proxima = Math.ceil((ahoraMinutos + 1) / 60);
    const hora = fecha === hoyISO() && proxima > 9 && proxima < 18 ? proxima : 9;
    setSeleccionId(null);
    if (escribir && renglonRef.current) { if (fechaPedida) renglonRef.current.cambiar({ fecha, ...franja }); renglonRef.current.enfocar(); return; }
    anclaAntesRef.current = null;
    setBorrador(null);
    const nuevo = {
      titulo: '', tipo: 'reunion', fecha, horaInicio: horaDeMinutos(hora * 60), horaFin: horaDeMinutos(hora * 60 + 60),
      ...franja,
      proyectoId: proyectoFiltro === 'todos' ? null : proyectoFiltro,
      responsableIds: personaFiltro === 'todos' ? [] : [personaFiltro],
      descripcion: '', ubicacion: '', enlace: '', recurrencia: 'ninguna',
      recurrenciaHasta: '', recordatorioMinutos: 15, estado: 'pendiente',
    };
    // Lo que quedó a medias en "Más detalles" sigue ahí, en el día que se tocó.
    const aMedias = leerBorrador(claveDetalle(nuevo), CAMPOS_DETALLE);
    if (aMedias) {
      if (fechaPedida) guardarBorrador(claveDetalle(nuevo), { ...aMedias, fecha, ...franja }, CAMPOS_DETALLE);
      setFormulario(nuevo);
      return;
    }
    setFormulario(null);
    setEscribir({ clave: Date.now(), conDia: Boolean(fechaPedida), conHora: Boolean(franja), ...nuevo });
  };
  // El calendario va al día que dice la frase, tras una pausa y no con cada
  // letra; si se cierra sin guardar, vuelve a donde estaba.
  const anclaAntesRef = useRef(null);
  const fechaBorrador = escribir ? borrador?.fecha ?? null : null;
  const periodoRef = useRef(null);
  periodoRef.current = { ...periodoVisible, ancla };
  // Solo cuando cambia el día escrito: con las flechas se puede mirar otra semana.
  useEffect(() => {
    if (!fechaBorrador) return undefined;
    const espera = setTimeout(() => {
      const visto = periodoRef.current;
      // En el teléfono caben pocos días: la agenda empieza en el que se escribe.
      if (enTelefono ? fechaBorrador === visto.ancla : fechaBorrador >= visto.inicio && fechaBorrador <= visto.fin) return;
      anclaAntesRef.current ??= visto.ancla;
      setAncla(fechaBorrador);
    }, 500);
    return () => clearTimeout(espera);
  }, [fechaBorrador, enTelefono]);
  const horaBorrador = escribir ? borrador?.horaInicio : null;
  useEffect(() => {
    if (fechaBorrador && !enTelefono) document.querySelector('.cal-canvas .es-borrador')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [fechaBorrador, horaBorrador, vista, ancla, enTelefono]);
  const cerrarRenglon = ({ volver = false } = {}) => {
    if (volver && anclaAntesRef.current) setAncla(anclaAntesRef.current);
    anclaAntesRef.current = null;
    setEscribir(null);
    setBorrador(null);
  };
  // Un toque en una hora vacía programa ahí (calendario-c35). Con un detalle
  // abierto, el primer toque solo lo cierra.
  const tocarHora = (fecha, event) => {
    if (event.target !== event.currentTarget || event.detail > 1) return;
    if (seleccionId) { setSeleccionId(null); return; }
    nuevoEnHora(fecha, event);
  };
  // Lo que se tocó: programa a esa hora.
  const nuevoEnHora = (fecha, event) => {
    const columna = event.currentTarget;
    if (event.target !== columna) return;
    const inicio = Math.min(1380, Math.max(0, Math.floor(minutoEnColumna(columna, event.clientY) / 30) * 30));
    nuevoEvento(fecha, columna, { horaInicio: horaDeMinutos(inicio), horaFin: horaDeMinutos(Math.min(1425, inicio + 60)) });
  };
  // Mientras se arrastra: si a alguien ya se le juntan varias entregas ese día.
  const avisoAlMover = (evento, queda) => {
    const feriados = feriadosSet(data);
    const carga = avisoDeCarga(eventosGuardados, { responsableIds: evento.responsableIds, fecha: queda.fin, salvo: evento.id },
      { hoy: hoyISO(), esHabil: (iso) => !esFinDeSemana(iso) && !feriados.has(iso) });
    return carga && textoDeCarga(carga, data.responsables)[0];
  };
  // La fecha que se ve al arrastrar es la que queda al soltar.
  const quedaEn = (evento, dias) => quedaAlMover(data, evento, dias, cambio.comoQueda);
  // Mover arrastrando o con «Mover» en el detalle. Una fecha pactada con el
  // cliente pide antes su motivo; una serie se confirma en su formulario.
  const [movimiento, setMovimiento] = useState(null);
  const [recienId, setRecienId] = useState(null);
  useEffect(() => {
    if (!recienId) return undefined;
    const espera = setTimeout(() => setRecienId(null), 900);
    return () => clearTimeout(espera);
  }, [recienId]);
  const creadoRef = useRef(null);
  useEffect(() => {
    if (!creadoRef.current) return;
    setRecienId(`evento:${creadoRef.current}`);
    creadoRef.current = null;
  }, [data.eventos]);
  const aplicarMovimiento = (plan, motivo) => {
    aplicarConDeshacer({ toast, mutate, cambio: plan.cambio(motivo), colecciones: plan.colecciones, mensaje: plan.mensaje, uniqueID: 'mover-evento' });
    setRecienId(plan.eventoId);
    // La hoja del detalle tapaba el evento en su lugar nuevo y el «Deshacer».
    if (detalleEnHoja) setSeleccionId(null);
    if (seleccionId === plan.eventoId && plan.dias) { setFechaElegida((f) => addDays(f, plan.dias)); if (vista === 'dia') setAncla((f) => addDays(f, plan.dias)); }
  };
  const moverEvento = (evento, pedido) => {
    if (esBorrador(evento)) { renglonRef.current?.cambiar({ fecha: addDays(evento.fechaInicio, pedido.dias ?? 0), ...pedido.franja }); return; }
    const plan = planDeMovimiento(data, evento, pedido);
    if (!plan) return;
    if (plan.formulario) { editarEvento(evento, plan.formulario); return; }
    if (plan.actividad) { setSeleccionId(null); cambio.proponer(plan.actividad); return; }
    if (plan.serie) { setSerie({ ...plan.serie, evento, dias: pedido.dias ?? 0 }); return; }
    const completo = { ...plan, eventoId: evento.id, dias: pedido.dias };
    if (plan.pideMotivo) setMovimiento(completo);
    else aplicarMovimiento(completo);
  };
  // Una fecha de una serie: se elige si también las que siguen (MoverSerie).
  const [serie, setSerie] = useState(null);
  const moverSerie = (pedido, alcance) => {
    setSerie(null);
    const plan = planDeSerie(pedido, alcance);
    aplicarConDeshacer({ toast, mutate, cambio: (d) => {
      const despues = plan.cambio()(d);
      creadoRef.current = despues.eventos.find((e) => !d.eventos.some((x) => x.id === e.id))?.id ?? null;
      return despues;
    }, colecciones: plan.colecciones, mensaje: plan.mensaje, uniqueID: 'mover-evento' });
    setSeleccionId(null);
    setFechaElegida(pedido.fecha);
    if (vista === 'dia' || pedido.fecha < periodoVisible.inicio || pedido.fecha > periodoVisible.fin) setAncla(pedido.fecha);
  };
  // La etiqueta de lo que se está explicando: la ventana sale a su lado.
  const piezaDe = (clave) => [...document.querySelectorAll(`.cal-page [data-event-id="${CSS.escape(clave)}"], .cal-page [data-destacable="${CSS.escape(clave)}"]`)]
    .find((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight; }) ?? null;
  const pasarFecha = (evento, fecha) => moverSerie({ id: evento.sourceId, nombre: evento.titulo, de: evento.fechaInicio, fecha }, 'esta');
  const editarEvento = (evento, conCambios = null) => {
    const original = data.eventos.find((e) => e.id === evento.sourceId);
    if (original) {
      recordarDisparadorInspector();
      cerrarFormulariosComite();
      const antes = {
        titulo: '', tipo: 'reunion', fecha: hoyISO(), horaInicio: '', horaFin: '',
        proyectoId: null, responsableIds: [], descripcion: '', ubicacion: '', enlace: '',
        recurrencia: 'ninguna', recurrenciaHasta: '', recordatorioMinutos: 0,
        estado: 'pendiente', ...original,
      };
      setFormulario({ ...antes, ...conCambios, antes });
    }
  };
  // Agendar un entregable con hora (29 sep): el evento nace vinculado; mientras
  // exista, el calendario muestra el evento y no el entregable de todo el día.
  const agendarEntregable = (item, trigger) => {
    const entregableId = item.sourceKind === 'entregable' ? item.sourceId : item.entregableId;
    if (!entregableId) return;
    recordarDisparadorInspector(trigger);
    cerrarFormulariosComite();
    setFormulario({
      titulo: item.sourceKind === 'entregable' ? item.titulo : (data.proyectos.find((p) => p.id === item.proyectoId)?.entregables?.find((e) => e.id === entregableId)?.nombre ?? item.titulo),
      tipo: 'reunion', fecha: item.fechaFin ?? item.fechaInicio, horaInicio: '09:00', horaFin: '10:00',
      proyectoId: item.proyectoId ?? null, responsableIds: item.responsableIds ?? [],
      descripcion: '', ubicacion: '', enlace: '', recurrencia: 'ninguna',
      recurrenciaHasta: '', recordatorioMinutos: 15, estado: 'pendiente',
      origenEntregable: { proyectoId: item.proyectoId, entregableId },
    });
  };
  const guardar = ({ motivoCambio = '', ...campos }) => {
    // Un evento vinculado a un entregable que cambia de día lleva al entregable
    // (y a su actividad, si la tiene) a ese día; si es oficial, con su motivo.
    const vinculo = campos.origenEntregable;
    const entregable = vinculo ? data.proyectos.find((p) => p.id === vinculo.proyectoId)?.entregables?.find((e) => e.id === vinculo.entregableId) : null;
    const moverEntregable = entregable && campos.fecha && campos.fecha !== entregable.fecha
      ? (d) => {
        const movido = mut.moverFinDeActividadDeEntregable(vinculo.proyectoId, entregable.id, campos.fecha, motivoCambio)(d);
        if (movido !== d) return movido;
        if (entregable.macroId || entregable.microId) return d;
        return mut.updSub(vinculo.proyectoId, 'entregables', entregable.id, { fecha: campos.fecha }, { motivo: motivoCambio })(d);
      }
      : null;
    const cambio = (d) => {
      const conEvento = (campos.id ? mut.updEvento(campos.id, campos) : mut.addEvento(campos))(d);
      if (!campos.id && conEvento !== d) creadoRef.current = conEvento.eventos.find((e) => !d.eventos.some((x) => x.id === e.id))?.id ?? null;
      return moverEntregable ? moverEntregable(conEvento) : conEvento;
    };
    // Uno nuevo se dice y se ve: el calendario va a su día. Con invitados de
    // Google no se ofrece deshacer, porque la invitación ya salió.
    if (!campos.id) {
      borrarBorrador(claveDetalle(campos));
      const mensaje = esTramoDeDias(campos) ? `"${campos.titulo}": ${fmtCorto(campos.fecha)} al ${fmtCorto(campos.recurrenciaHasta)}` : `"${campos.titulo}": ${DIAS_CORTOS[parseISO(campos.fecha).getDay()]} ${fmtCorto(campos.fecha)}${campos.horaInicio ? `, ${campos.horaInicio}` : ''}`;
      if (campos.google?.eventoId || moverEntregable) { mutate(cambio); toast({ body: mensaje, uniqueID: 'evento-creado' }); }
      else aplicarConDeshacer({ toast, mutate, cambio, colecciones: ['eventos'], mensaje, uniqueID: 'evento-creado' });
      if (campos.fecha < periodoVisible.inicio || campos.fecha > periodoVisible.fin) setAncla(campos.fecha);
      setFechaElegida(campos.fecha);
      setSeleccionId(null);
    } else mutate(cambio);
    if (moverEntregable) toast({ body: `El entregable "${entregable.nombre}" pasa al ${fmtCorto(campos.fecha)} con su evento.`, uniqueID: 'evento-entregable' });
    setFormulario(null);
    cerrarRenglon();
    if (campos.id) setSeleccionId(`evento:${campos.id}`);
  };
  const editarCronograma = (evento) => {
    if (evento?.proyectoId) abrirCronograma?.(evento.proyectoId, ['macro', 'micro'].includes(evento.sourceKind) ? `${evento.sourceKind}:${evento.sourceId}` : null);
  };
  const abrirReprogramacion = (eventoId) => {
    const original = data.eventos.find((evento) => evento.id === eventoId && evento.origenComite?.tipo === 'cartera');
    if (original?.estado === 'pendiente') { recordarDisparadorInspector(); setFormulario(null); cerrarFormulariosComite(); setReprogramacion(original); }
  };
  const guardarReprogramacion = (campos) => {
    mutate(mut.reprogramarComiteCartera({ eventoId: reprogramacion.id, ...campos, fechaCambio: hoyISO() }));
    setReprogramacion(null);
    setSeleccionId(`evento:${reprogramacion.id}`);
    toast({ body: 'Reunión de estatus reprogramada. La agenda no cambia.', uniqueID: 'portfolio-committee-rescheduled' });
  };
  const abrirLogistica = (eventoId) => {
    const original = data.eventos.find((evento) => evento.id === eventoId && evento.origenComite?.tipo === 'cartera');
    if (original?.estado === 'pendiente') { recordarDisparadorInspector(); setFormulario(null); cerrarFormulariosComite(); setLogistica(original); }
  };
  const guardarLogistica = (campos) => {
    mutate(mut.completarLogisticaComite({ eventoId: logistica.id, ...campos, fechaCambio: hoyISO() }));
    setLogistica(null);
    setSeleccionId(`evento:${logistica.id}`);
    toast({ body: 'Lugar y enlace guardados.', uniqueID: 'portfolio-committee-logistics' });
  };
  const abrirCancelacion = (eventoId) => {
    const original = data.eventos.find((evento) => evento.id === eventoId && evento.origenComite?.tipo === 'cartera');
    if (original?.estado === 'pendiente') { recordarDisparadorInspector(); setFormulario(null); cerrarFormulariosComite(); setCancelacion(original); }
  };
  const guardarCancelacion = (motivo) => {
    mutate(mut.cancelarComiteCartera({ eventoId: cancelacion.id, fecha: hoyISO(), motivo }));
    setCancelacion(null);
    setSeleccionId(`evento:${cancelacion.id}`);
    toast({ body: 'Reunión cancelada. La agenda y el motivo quedan en el historial.', uniqueID: 'portfolio-committee-cancelled' });
  };
  const abrirComiteVinculado = ({ eventoId, fecha }) => {
    setSeleccionId(`evento:${eventoId}`);
    setAncla(fecha);
    setVista('agenda');
  };
  const [accionEnCurso, correrAccion] = useAccionEnCurso();
  const exportarComite = async (eventoId) => {
    try {
      const fuente = data.eventos.find((evento) => evento.id === eventoId);
      const { generarDossierComite, nombreDossierComite } = await import('../../lib/committee-report.js');
      const contenido = generarDossierComite(data, eventoId);
      const nombre = nombreDossierComite(fuente);
      let ok;
      if (window.arttracker?.exportCommittee) ok = await window.arttracker.exportCommittee(contenido, nombre);
      else {
        descargarArchivo(contenido, nombre.replace(/\.pdf$/i, '.html'), 'text/html;charset=utf-8');
        ok = true;
      }
      if (ok) toast({ body: 'Informe de la reunión de estatus exportado', uniqueID: 'committee-report' });
    } catch (error) {
      setError(errorConPaso('No se pudo exportar el informe de la reunión de estatus.', 'Si el archivo está abierto en otro programa, ciérralo o elige otra carpeta. Luego vuelve a intentarlo.', error));
    }
  };
  const eliminar = (evento) => setEventoEliminar(evento);
  const eliminarDelCalendario = useEliminarEvento({ alFallar: setError });
  const confirmarEliminacion = (soloEsta) => {
    eliminarDelCalendario(eventoEliminar, { soloEsta });
    setSeleccionId(null);
    setEventoEliminar(null);
  };
  const exportarVista = () => exportarIcs(exportables, nombreArchivoCalendario(vista, periodoVisible.inicio, periodoVisible.fin), `ArtTracker: ${titulo}`, periodoLabel);
  const exportarProximos = () => {
    const hoy = hoyISO();
    const hasta = addDays(hoy, DIAS_HORIZONTE_EXPORTAR);
    return exportarIcs(proximosExportables, nombreArchivoCalendario('proximos-3-meses', hoy, hasta), 'ArtTracker', `los próximos 3 meses`);
  };
  const exportarIcs = async (lista, nombre, nombreCalendario, etiqueta) => {
    try {
      const contenido = generarCalendarioICS(lista, {
        nombre: nombreCalendario,
        proyectos: data.proyectos,
        responsables: data.responsables,
      });
      let ok = true;
      if (window.arttracker?.exportCalendar) ok = await window.arttracker.exportCalendar(contenido, nombre);
      else descargarArchivo(contenido, nombre, 'text/calendar;charset=utf-8');
      if (ok) toast({ body: `${contar(lista.length, 'evento', 'eventos')} de ${etiqueta} ${lista.length === 1 ? 'exportado' : 'exportados'} como archivo de calendario (.ics)`, uniqueID: 'calendar-export' });
    } catch (error) {
      setError(errorConPaso('No se pudo exportar el calendario.', 'Si el archivo está abierto en otro programa, ciérralo o elige otra carpeta. Luego vuelve a intentarlo.', error));
    }
  };

  const filtrosActivos = [tipoFiltro !== 'operativo', proyectoFiltro !== 'todos', personaFiltro !== 'todos', Boolean(consulta), mostrarHistorial].filter(Boolean).length;
  const filtrosCalendario = (
    <>
            <label className="view-filter">
              <span className="sr-only">Mostrar</span>
              <select value={tipoFiltro} onChange={(e) => cambiarFiltro(setTipoFiltro, e.target.value)} aria-label="Filtrar por tipo">
                {TIPOS_FILTRO.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
            <FiltroProyecto
              proyectos={proyectosOperativos(data.proyectos)}
              value={proyectoFiltro}
              onChange={(valor) => cambiarFiltro(setProyectoFiltro, valor)}
            />
            <label className={`view-filter ${personaFiltro !== 'todos' ? 'is-active' : ''}`}>
              <span className="sr-only">Responsable</span>
              <select value={personaFiltro} onChange={(e) => cambiarFiltro(setPersonaFiltro, e.target.value)} aria-label="Filtrar por responsable">
                <option value="todos">Todo el equipo</option>
                {data.responsables.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
              </select>
            </label>
            <div className="cal-search">
              <IconBuscar aria-hidden="true" />
              <input value={consulta} onChange={(e) => cambiarFiltro(setConsulta, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && consulta) { e.stopPropagation(); setConsulta(''); }
                  if (e.key !== 'Enter' || !buscando || e.nativeEvent.isComposing) return;
                  const { proximos, pasados } = resultadosPorFecha(filtrados, hoyISO());
                  const primero = proximos[0] ?? pasados[0];
                  if (primero) seleccionarDesdeConflictos(primero);
                }}
                placeholder="Buscar" aria-label="Buscar en la agenda" />
              {consulta && <IconButton label="Limpiar búsqueda" Icon={IconCerrar} onClick={() => setConsulta('')} />}
            </div>
            {totalHistoricos > 0 && <button className="filter-chip cal-history-toggle" aria-pressed={mostrarHistorial}
              onClick={() => { limpiarContexto(); setMostrarHistorial((actual) => !actual); }}>
              Historial <b className="tnum">{totalHistoricos}</b>
            </button>}
          </>
  );

  const tira = (fija = false) => (
    <TiraDias fija={fija} ancla={ancla} conteoDe={conteoDelDia} feriadoDe={(fecha) => feriadoDe(data, fecha)}
      onElegir={elegirDiaTira} onHoy={() => elegirDiaTira(hoyISO())} />
  );
  const enCursoVista = vista === 'dia' ? diaEnCurso : agendaEnCurso;
  const conNavegador = !detalleEnHoja && seccion === 'principal' && ['dia', 'agenda'].includes(vista);
  const inspector = buscando && !seleccionado ? (
    <ResultadosBusqueda data={data} eventos={filtrados} consulta={consulta} onElegir={seleccionarDesdeConflictos} />
  ) : (
    <Inspector data={data} soloLectura={soloLectura} navegador={conNavegador && <>{tira(true)}<EnCurso data={data} eventos={enCursoVista} onSelect={seleccionar} /></>} evento={seleccionado} conflictos={seleccionado ? conflictosPorEvento.get(seleccionado.id) ?? [] : []} resumenPeriodo={resumenPeriodo} periodoLabel={periodoLabel} fechaElegida={diaALaVista ? fechaElegida : null} eventosDelDia={diaALaVista ? eventosDelDiaElegido : []} onSelect={seleccionar} onClose={cerrarInspectorLectura} onEditar={(evento) => editarEvento(evento)} onEditarCronograma={editarCronograma} onAgendarEntregable={soloLectura ? null : agendarEntregable} onEliminar={eliminar} onMarcarCompromiso={(item) => {
                        // `sourceId` es la entrada y `compromisoIndice` la casilla
                        // dentro de su texto, contada igual que en la bitácora.
                        const entrada = data.bitacora.find((registro) => registro.id === item.sourceId);
                        if (!entrada) return;
                        const cambio = mut.updEntrada(entrada.id, { texto: alternarCompromiso(entrada.texto, item.compromisoIndice) });
                        const compromiso = compromisosDeEntrada(entrada).find((c) => c.indice === item.compromisoIndice);
                        if (compromiso && efectoAlCumplir.ofrecer(compromiso)) mutate(cambio);
                        else aplicarConDeshacer({ toast, mutate, cambio, colecciones: ['bitacora'], mensaje: 'Compromiso marcado como hecho', uniqueID: 'compromiso-cumplido' });
                      }} onLlegoRespuesta={soloLectura ? null : (kind, id) => anotarLlegada({ toast, mutate, data, kind, id })} eventosTodos={visibles} onPasarFecha={soloLectura ? null : pasarFecha} realizacion={soloLectura ? null : realizacion} onNavegar={irA} personaDelEquipo={delEquipo && accionDelEquipo ? yo : null}
      onAgregarPunto={soloLectura ? null : agregarPuntoPropuesto} onEscribirNota={soloLectura ? null : (evento) => irA(`/gestion-area/reuniones?reunion=${encodeURIComponent(idDeSesion(evento))}`)} onOmitirFecha={(evento) => { eliminarDelCalendario(evento, { soloEsta: true }); setSeleccionId(null); }} onMarcarFeriado={marcarFeriado} onQuitarFeriado={quitarFeriado} onGuardarNota={soloLectura ? null : guardarNota} onMover={soloLectura ? null : moverEvento} abrirProyecto={abrirProyecto} abrirCronograma={abrirCronograma} abrirBitacora={delEquipo ? null : abrirBitacora} abrirDecisiones={delEquipo ? null : abrirDecisiones} accionesComite={{
                        reprogramar: abrirReprogramacion, logistica: abrirLogistica, cancelar: abrirCancelacion,
                        verVinculado: abrirComiteVinculado,
                        exportar: (eventoId) => correrAccion('comite', () => exportarComite(eventoId)),
                        exportando: accionEnCurso === 'comite',
                      }} />
  );
  // En la hoja solo el detalle del evento; al editar, el diálogo del editor
  // toma su lugar y al cerrar vuelve la lectura.
  const hojaDetalle = detalleEnHoja && seleccionado && !formulario && !reprogramacion && !cancelacion && !logistica && !eventoEliminar && !movimiento && !efectoAlCumplir.dialogo;

  const pintarDeSemana = (segmento) => (
    <div
      className="cal-week-segment cal-range-segment"
      data-event-id={segmento.evento.id}
      data-atenuado={(encontrados && !encontrados.has(segmento.evento.id)) || undefined}
      data-days={segmento.dias}
      data-lane={segmento.carril}
      data-continues-before={segmento.continuaAntes ? '' : undefined}
      data-continues-after={segmento.continuaDespues ? '' : undefined}
      key={segmento.evento.id}
      style={{
        gridColumn: `${segmento.columnaInicio} / span ${segmento.dias}`,
        gridRow: segmento.carril + 1,
      }}
    >
      <EventoPill evento={segmento.evento} recien={segmento.evento.id === recienId} conflicto={conflictosPorEvento.has(segmento.evento.id)} activo={segmento.evento.id === seleccionId} onSelect={seleccionar} />
    </div>
  );

  // Mes, semana o día que se ve: al cambiar, la vista se desliza hacia ese lado.
  const periodoDeVista = vista === 'mes' ? inicioMes(ancla) : vista === 'semana' ? rangoSemana[0] : ancla;

  return (
    <div className={`page-frame has-toolbar cal-page ${seccion === 'conflictos' ? 'is-conflicts' : ''} ${soloLectura ? 'es-consulta' : ''}`}>
      <PageHeader
        eyebrow={antetituloDe('calendario', 'calendario') ?? 'Fechas'}
        title={seccion === 'conflictos' ? 'Cruces de agenda' : 'Calendario'}
        /* Sin cruces no se muestran «0 cruces, 0 personas, 0 fechas»: el
           aviso del centro ya lo dice (estados vacíos sin ceros). */
        meta={seccion === 'conflictos'
          ? conflictos.length > 0 && <Cifras items={[
            { valor: conflictos.length, etiqueta: conflictos.length === 1 ? 'cruce' : 'cruces', tono: 'alerta' },
            { valor: resumenConflictos.personas, etiqueta: resumenConflictos.personas === 1 ? 'persona' : 'personas' },
            { valor: resumenConflictos.fechas, etiqueta: resumenConflictos.fechas === 1 ? 'fecha' : 'fechas' },
          ]} />
          : (
            <>
              <output aria-live="polite">
                <Cifras items={[
                  // Sin eventos no se dice «0 en diciembre · 0 en total» (17 dic).
                  resumenPeriodo.totalFiltrado > 0 && { valor: resumenPeriodo.compromisos, etiqueta: vista === 'dia' ? `el ${fmtCorto(ancla)}` : vista === 'agenda' ? `del ${fmtCorto(periodoVisible.inicio)} al ${fmtCorto(periodoVisible.fin)}` : `en ${periodoLabel}` },
                ]} />
              </output>
              {/* Los cruces son circunstanciales (dueño, 18 dic): sin pestaña;
                  el aviso aparece solo si hay alguno y abre la lista. */}
              {conflictos.length > 0 && (
                <button type="button" className="cal-ver-cruces" onClick={() => irA('/calendario/cruces-agenda')}>
                  <strong className="tnum">{conflictos.length}</strong> {conflictos.length === 1 ? 'cruce de agenda' : 'cruces de agenda'}
                </button>
              )}
            </>
          )}
        /* Un solo «Nuevo evento», también en Cruces (decisión del dueño, 12 dic):
           el panel lateral ya no repite «Programar evento». */
        /* La barra de abajo no lleva «+» (dueño, 13 dic): en el teléfono este
           botón queda redondo, junto a Calendario | Cruces (calendario.css). */
        action={!soloLectura && <button ref={nuevoEventoRef} className="btn-cta cal-nuevo-evento" onClick={(event) => nuevoEvento(undefined, event.currentTarget)}><IconNuevoEvento aria-hidden="true" /><span className="cal-nuevo-evento-texto">Nuevo evento</span></button>}
      />
      {seccion === 'principal' ? (
      <ViewToolbar
        as="section"
        className="page-frame-toolbar cal-toolbar"
        label="Controles del calendario"
        modes={(
          <AppViewSwitcher
            className="cal-view-switch"
            value={vista}
            onChange={cambiarVista}
            options={enTelefono ? VISTAS_TELEFONO : VISTAS}
            label="Vista"
          />
        )}
        filters={enTelefono ? (
          /* En el teléfono los filtros van juntos en un solo botón: tres
             listas y un buscador no caben a lo ancho (dueño, 13 dic). */
          <Popover
            placement="below"
            alignment="start"
            label="Filtros del calendario"
            closeButtonLabel="Cerrar"
            content={<div className="cal-filtros-telefono">{filtrosCalendario}</div>}
          >
            <button type="button" className={`btn-ghost cal-filtros-boton ${filtrosActivos ? 'is-active' : ''}`.trim()}>
              <IconFiltros aria-hidden="true" />
              Filtros{filtrosActivos > 0 && <b className="tnum">{filtrosActivos}</b>}
            </button>
          </Popover>
        ) : filtrosCalendario}
        end={!enTelefono && (
          <>
            <div className="cal-nav">
              <button className="btn-ghost" onClick={irAHoy}>Hoy</button>
              <span className="cal-arrow-group">
                <IconButton label="Periodo anterior" Icon={IconAnterior} onClick={() => mover(-1)} />
                <IconButton label="Periodo siguiente" Icon={IconSiguiente} onClick={() => mover(1)} />
              </span>
              <strong className="cal-periodo" aria-live="polite">{titulo}</strong>
            </div>
            {/* Exportar y conectar Google Calendar quedan para el iPad y el
                computador (dueño, 13 dic); en el teléfono, Hoy y las flechas
                van en la tira de días. */}
            <Popover
              placement="below"
              alignment="end"
              label="Exportar o conectar con Google Calendar"
              closeButtonLabel="Cerrar"
              content={(
                <div className="cal-exportar">
                  <section className="cal-exportar-opciones" aria-label="Exportación">
                    <span className="micro-label">Exportar como archivo de calendario</span>
                    <button type="button" className="cal-exportar-opcion" disabled={!proximosExportables.length || accionEnCurso === 'ics'}
                      onClick={() => correrAccion('ics', exportarProximos)}>
                      <strong>Los próximos 3 meses</strong>
                      <small>{proximosExportables.length ? `${proximosExportables.length} ${proximosExportables.length === 1 ? 'evento' : 'eventos'} desde hoy, con los filtros activos` : 'Ningún evento desde hoy con los filtros activos'}</small>
                    </button>
                    <button type="button" className="cal-exportar-opcion" disabled={!exportables.length || accionEnCurso === 'ics'}
                      onClick={() => correrAccion('ics', exportarVista)}>
                      <strong>Periodo visible</strong>
                      <small>{exportables.length ? `${exportables.length} ${exportables.length === 1 ? 'evento' : 'eventos'} de ${periodoLabel}` : `Ningún evento en ${periodoLabel}`}</small>
                    </button>
                  </section>
                  <section className="cal-exportar-externo" aria-label="Tu Google Calendar en ArtTracker">
                    <span className="micro-label">Tu Google Calendar en ArtTracker</span>
                    {!puedeLeerExterno ? (
                      <p>Disponible en la app de escritorio: muestra tu agenda de Google junto a la de los proyectos, solo para leer.</p>
                    ) : urlExterna ? (
                      <div className="cal-externo-activo">
                        <span>
                          <strong>{direccionOculta(urlExterna)}</strong>
                          <small>{externo.estado === 'cargando' ? 'Leyendo tu calendario…'
                            : externo.estado === 'error' ? externo.error
                              : `${externo.eventos.length} ${externo.eventos.length === 1 ? 'evento visible' : 'eventos visibles'}, solo para leer`}</small>
                        </span>
                        <button type="button" className="btn-ghost" onClick={() => mutate(mut.guardarCalendarioExterno(''))}>Quitar</button>
                      </div>
                    ) : (
                      <form className="cal-externo-form" onSubmit={(event) => {
                        event.preventDefault();
                        if (!esDireccionGoogleCalendar(urlBorrador)) return;
                        mutate(mut.guardarCalendarioExterno(urlBorrador));
                        setUrlBorrador('');
                      }}>
                        <label>
                          <span>Dirección secreta en formato iCal</span>
                          <input type="password" className="input" autoComplete="off" spellCheck={false} value={urlBorrador}
                            onChange={(event) => setUrlBorrador(event.target.value)}
                            placeholder="Pega la dirección de Google Calendar" />
                        </label>
                        <small>En Google Calendar: Configuración del calendario, Integrar el calendario. Es privada: no la compartas.</small>
                        {urlBorrador && !esDireccionGoogleCalendar(urlBorrador) && <small className="field-error">Debe empezar con https://calendar.google.com/calendar/ical/ y terminar en .ics</small>}
                        <button type="submit" className="btn-ghost" disabled={!esDireccionGoogleCalendar(urlBorrador)}>Mostrar mi calendario</button>
                      </form>
                    )}
                  </section>
                  <section className="cal-exportar-guia" aria-label="Importación en Google Calendar">
                    <span className="micro-label">Importación en Google Calendar</span>
                    <ol>
                      <li>Abre Google Calendar en el navegador.</li>
                      <li>Entra a Configuración y elige Importar y exportar.</li>
                      <li>Selecciona el archivo .ics y el calendario donde irá.</li>
                    </ol>
                  </section>
                </div>
              )}
            >
              <button type="button" className={`btn-ghost cal-export-btn ${urlExterna ? 'is-active' : ''}`.trim()} aria-label="Exportar o conectar con Google Calendar" title="Exportar o conectar con Google Calendar">
                {/* Solo el icono (tanda de estética, 12 dic): la palabra le
                    quitaba al buscador el ancho que necesita. */}
                <IconExportar aria-hidden="true" />
              </button>
            </Popover>
          </>
        )}
      />
      ) : (
        <section className="page-frame-toolbar view-toolbar cal-conflicts-scope" aria-label="Alcance de la revisión">
          {/* Es el alcance de la revisión, no una alerta: lupa y tono neutro
              (el ámbar se reserva para lo que pide atención). */}
          <IconBuscar aria-hidden="true" />
          {/* En piezas, sin punto (dueño, 3 oct). */}
          <p className="cal-piezas"><strong>Alcance</strong><span>Eventos con hora en los que una misma persona está dos veces</span><span>No revisa salas ni actividades del Cronograma</span></p>
        </section>
      )}

      <div className={`page-frame-body es-workbench cal-body ${renglon.mostrado ? 'con-renglon' : ''}`.trim()}>
      {renglon.mostrado && (
        <EscribirEvento key={renglon.mostrado.clave} ref={renglonRef} data={data} eventos={eventosGuardados} inicial={renglon.mostrado}
          saliendo={renglon.saliendo} alTerminar={renglon.terminar}
          onBorrador={setBorrador}
          onGuardar={(...args) => { const r = guardar(...args); nuevoEventoRef.current?.focus({ preventScroll: true }); ignorarSegundoClic(); return r; }}
          onDetalles={(campos) => { cerrarRenglon(); setFormulario(campos); }}
          onCancelar={() => { cerrarRenglon({ volver: true }); nuevoEventoRef.current?.focus(); }} />
      )}
      <ViewGrid className={`cal-workspace ${seccion === 'conflictos' && conflictos.length === 0 ? 'es-cruces-vacio' : ''} ${semanaAncha ? 'sin-panel' : ''}`.trim()}>
        <ViewRegion
          className="cal-canvas-region"
          bodyClassName="cal-canvas"
          flush
          center={seccion === 'conflictos' && conflictos.length === 0}
          label={seccion === 'conflictos' ? 'Cruces' : `Calendario, ${titulo}`}
          eyebrow={seccion === 'conflictos' ? 'Por persona y horario' : undefined}
          title={seccion === 'conflictos' ? 'Cruces detectados' : undefined}
          meta={seccion === 'conflictos' && conflictos.length > 0 ? `${conflictos.length} ${conflictos.length === 1 ? 'cruce' : 'cruces'}` : undefined}
        >
          {seccion === 'conflictos' ? (
            <ColaConflictos
              data={data}
              eventos={eventos}
              conflictos={conflictos}
              seleccionId={seleccionId}
              onSelect={seleccionarDesdeConflictos}
              onAbrirPropietario={abrirPropietarioConflicto}
            />
          ) : buscando && detalleEnHoja ? (
            <ResultadosBusqueda data={data} eventos={filtrados} consulta={consulta} onElegir={seleccionarDesdeConflictos} />
          ) : <>
          <PasoDePeriodo vista={vista} periodo={periodoDeVista} raiz=".cal-canvas" piezas=".cal-month-cuerpo, .cal-week, .cal-dayview, .cal-agenda" titulo=".cal-periodo"
            orden={ORDEN_DE_VISTAS} regionDe={(pieza, detalle) => regionDeFecha(pieza, detalle, ancla)} />
          {vista === 'dia' && <DeslizarDia raiz=".cal-canvas" onPasar={(n) => { limpiarContexto(); setAncla(addDays(ancla, n)); setFechaElegida(addDays(ancla, n)); }} />}
          <Reacomodo key={`${vista}:${periodoDeVista}`} raiz=".cal-canvas" piezas=".cal-month-segment, .cal-week-segment"
            clave={(vista === 'mes' ? layoutMes : layoutSemana).segmentos.map((x) => `${x.evento.id}:${x.semana}:${x.columnaInicio}:${x.carril}`).join('|')} />
          {enTelefono && tira()}
          <ElevarActividad raiz=".cal-canvas" />
          {!soloLectura && <ArrastreCalendario raiz=".cal-canvas" eventoDe={(id) => eventos.find((e) => e.id === id)} onSoltar={moverEvento} quedaEn={quedaEn} avisoDe={avisoAlMover}
            onCrear={(fecha, franja) => nuevoEvento(fecha, nuevoEventoRef.current, franja)} />}
          {vista === 'mes' && <div className="cal-month" data-finde={conFinde || undefined}>
            <div className="cal-weekdays">{DIAS_LARGOS.map((d) => <span key={d}>{d}</span>)}</div>
            {/* La cuadrícula lleva sus semanas como filas (role row, sin caja
                propia) para que los lectores de pantalla la recorran como
                tabla; la capa de eventos va al lado, encima de la misma área. */}
            <div className="cal-month-cuerpo" ref={mesGridRef} style={{ '--cal-month-filas': filasMes }}>
            <div className="cal-month-grid" role="grid" aria-label={`Calendario de ${mesTitulo(ancla)}`}>
              {Array.from({ length: Math.ceil(rangoMes.length / 7) }, (_, semana) => (
              <div className="cal-month-week" role="row" key={rangoMes[semana * 7]}>
              {rangoMes.slice(semana * 7, semana * 7 + 7).map((fecha, columna) => {
                const indice = semana * 7 + columna;
                const esMes = parseISO(fecha).getMonth() === parseISO(ancla).getMonth();
                const feriado = feriadoDe(data, fecha);
                return <div key={fecha} className={`cal-day ${fecha === hoyISO() ? 'is-today' : ''} ${esMes ? '' : 'is-outside'} ${fecha === fechaElegida ? 'is-chosen' : ''} ${feriado ? 'is-holiday' : ''}`}
                  data-fecha={fecha}
                  role="gridcell" tabIndex="0" aria-selected={fecha === fechaElegida}
                  onKeyDown={(e) => {
                    const saltos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
                    if (e.key in saltos) {
                      e.preventDefault();
                      const destino = Math.max(0, Math.min(rangoMes.length - 1, indice + saltos[e.key]));
                      e.currentTarget.closest('.cal-month-grid')?.querySelectorAll('.cal-day')[destino]?.focus();
                    } else if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      elegirDiaMes(fecha);
                    }
                  }}
                  title={detalleAngosto ? `Ver el ${fmtLargo(fecha)}` : undefined}
                  onClick={() => elegirDiaMes(fecha)} onDoubleClick={(event) => nuevoEvento(fecha, event.currentTarget)}>
                  {feriado && <span className="cal-day-holiday" title={feriado.nombre || 'Feriado'}>{nombreCortoFeriado(feriado.nombre) || 'Feriado'}</span>}
                  <time dateTime={fecha}>{parseISO(fecha).getDate()}</time>
                </div>;
              })}
              </div>
              ))}
            </div>
              <div className="cal-month-event-layer" role="group" aria-label="Eventos del mes">
                {layoutMes.segmentos.map((segmento) => (
                  <div
                    className="cal-month-segment cal-range-segment"
                    data-event-id={segmento.evento.id}
                    data-atenuado={(encontrados && !encontrados.has(segmento.evento.id)) || undefined}
                    data-days={segmento.dias}
                    data-lane={segmento.carril}
                    data-alto={segmento.alto > 1 ? segmento.alto : undefined}
                    data-continues-before={segmento.continuaAntes ? '' : undefined}
                    data-continues-after={segmento.continuaDespues ? '' : undefined}
                    key={`${segmento.evento.id}:${segmento.semana}`}
                    style={{
                      gridColumn: `${segmento.columnaInicio} / span ${segmento.dias}`,
                      gridRow: segmento.semana + 1,
                      '--month-lane': segmento.carril,
                      '--renglones': segmento.alto > 1 ? segmento.alto : undefined,
                    }}
                  >
                    <EventoPill evento={segmento.evento} compacto recien={segmento.evento.id === recienId} conflicto={conflictosPorEvento.has(segmento.evento.id)} activo={segmento.evento.id === seleccionId} onSelect={seleccionar} />
                  </div>
                ))}
                {layoutMes.ocultos.map((item) => <button
                  className="cal-more cal-month-more"
                  key={item.fecha}
                  style={{ gridColumn: item.columna, gridRow: item.semana + 1, '--month-lane': altosMes.carriles[item.semana] ?? 3 }}
                  onClick={(e) => {
                    e.stopPropagation(); elegirDiaMes(item.fecha);
                  }}
                  aria-label={`Ver ${item.cantidad} ${item.cantidad === 1 ? 'evento' : 'eventos'} más del ${fmtLargo(item.fecha)}`}
                >+{item.cantidad} más</button>)}
              </div>
            </div>
          </div>}

          {vista === 'semana' && <div ref={vistaHorasRef} className="cal-week" data-finde={sueltosSemana[5].length + sueltosSemana[6].length + bloquesSemana[5].length + bloquesSemana[6].length > 0 || undefined} style={{ '--hours-count': ejeSemana.horas.length, ...estiloAltoHora }}>
            <div className="cal-week-topbar">
              <span className="cal-week-gutter-head" aria-hidden="true" />
              {rangoSemana.map((fecha, i) => (
                <button key={fecha} className={`cal-week-heading ${fecha === hoyISO() ? 'is-today' : ''}`}
                  /* Sin panel al lado, tocar el día abre ese día en la vista Día. */
                  title={semanaAncha ? `Ver el ${fmtLargo(fecha)}` : undefined}
                  onClick={() => {
                    if (semanaAncha) { limpiarContexto(); setAncla(fecha); setFechaElegida(fecha); setVista('dia'); return; }
                    setFechaElegida(fecha); setSeleccionId(null);
                  }}
                  onDoubleClick={(event) => nuevoEvento(fecha, event.currentTarget)}>
                  <span>{DIAS_LARGOS[i]}</span><strong>{parseISO(fecha).getDate()}</strong>
                </button>
              ))}
              {marcasSemana.map((marca) => (
                <span key={marca.id} className="cal-week-marca" title={marca.nombre}
                  style={{ gridColumn: marca.desde + 2 }}>{marca.nombre}</span>
              ))}
            </div>
            <div className="cal-week-allday">
              <span className="cal-week-gutter-label">Todo el día</span>
              <div className="cal-week-allday-canvas" aria-label="Hitos y rangos de todo el día">
                {rangoSemana.map((fecha, i) => (
                  <button key={fecha} className={`cal-week-allday-cell ${fecha === hoyISO() ? 'is-today' : ''} ${feriadoDe(data, fecha) ? 'is-holiday' : ''}`}
                    data-fecha={fecha} style={{ gridColumn: i + 1 }}
                    aria-label={`Elegir el ${fmtLargo(fecha)}${soloLectura ? '' : '. Doble clic para programar un evento'}`}
                    onClick={() => { setFechaElegida(fecha); setSeleccionId(null); }}
                    onDoubleClick={(event) => nuevoEvento(fecha, event.currentTarget)} />
                ))}
                <div className="cal-week-event-layer" aria-label="Eventos de la semana sin hora">
                  {layoutSemana.segmentos.map(pintarDeSemana)}
                  {/* Lo de un solo día va debajo de las barras, apilado en su
                      columna: cada etiqueta mide lo que su nombre. */}
                  {rangoSemana.map((fecha, i) => sueltosSemana[i].length > 0 && (
                    <div key={fecha} className="cal-week-pila" style={{ gridColumn: i + 1, gridRow: Math.max(1, layoutSemana.carriles + 1) }}>
                      {sueltosSemana[i].map((segmento) => pintarDeSemana(segmento))}
                    </div>
                  ))}
                  {cruzanSemana.length > 0 && (
                    <button type="button" className="cal-week-cruzan" style={{ gridRow: layoutSemana.carriles + 2 }} aria-expanded={cruzanAbiertos}
                      onClick={() => setCruzanAbiertos((v) => !v)}>En curso <b className="tnum">{cruzanSemana.length}</b><IconDesplegar aria-hidden="true" /></button>
                  )}
                </div>
              </div>
            </div>
            <div className="cal-week-hours" aria-label="Eventos con hora">
              {/* Sin nada con hora, la cuadrícula vacía se explica sola. */}
              {bloquesSemana.every((bloques) => bloques.length === 0) && (
                <p className="cal-week-hours-vacio">Esta semana no hay reuniones con hora.{!soloLectura && <>{' '}<span className="cal-pista-puntero">Haz clic en una hora para programar una.</span><span className="cal-pista-tacto">Toca una hora para programar una.</span></>}</p>
              )}
              <div className="cal-week-hour-gutter" aria-hidden="true">
                {ejeSemana.horas.map((minutos) => <span key={minutos} className="tnum">{horaDesdeMinutos(minutos)}</span>)}
                {rangoSemana.includes(hoyISO()) && ahoraMinutos >= ejeSemana.inicio && ahoraMinutos <= ejeSemana.fin && (
                  <b className="cal-now-hora tnum" style={{ '--now-offset': ahoraMinutos - ejeSemana.inicio }}>{horaDesdeMinutos(ahoraMinutos)}</b>
                )}
              </div>
              {rangoSemana.map((fecha, i) => (
                <div key={fecha} className={`cal-week-hour-col ${fecha === hoyISO() ? 'is-today' : ''} ${feriadoDe(data, fecha) ? 'is-holiday' : ''}`}
                  data-fecha={fecha} data-eje-inicio={ejeSemana.inicio} data-eje-minutos={ejeSemana.fin - ejeSemana.inicio}
                  onClick={(event) => tocarHora(fecha, event)}>
                  {fecha === hoyISO() && ahoraMinutos >= ejeSemana.inicio && ahoraMinutos <= ejeSemana.fin && (
                    <div className="cal-now-line" style={{ '--now-offset': ahoraMinutos - ejeSemana.inicio }} aria-hidden="true" />
                  )}
                  {bloquesSemana[i].filter((bloque) => bloque.resto).map((bloque) => (
                    <button key={`mas:${bloque.evento.id}`} type="button" className="cal-timed-mas"
                      style={{ '--block-start': bloque.inicioGrupo - ejeSemana.inicio, '--block-length': bloque.finGrupo - bloque.inicioGrupo }}
                      aria-label={`Ver ${bloque.resto} más del ${fmtLargo(fecha)}`}
                      onClick={(event) => { event.stopPropagation(); limpiarContexto(); setAncla(fecha); setFechaElegida(fecha); setVista('dia'); }}>
                      <b className="tnum">{bloque.resto}</b> más
                    </button>
                  ))}
                  {bloquesSemana[i].map((bloque) => (
                    <BloqueHorario
                      key={bloque.evento.id}
                      bloque={bloque}
                      atenuado={Boolean(encontrados) && !encontrados.has(bloque.evento.id)}
                      eje={ejeSemana}
                      recien={bloque.evento.id === recienId}
                      proyecto={data.proyectos.find((p) => p.id === bloque.evento.proyectoId)}
                      activo={bloque.evento.id === seleccionId}
                      conflicto={conflictosPorEvento.has(bloque.evento.id)}
                      onSelect={seleccionar}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>}

          {vista === 'dia' && <div ref={vistaHorasRef} className="cal-dayview" style={{ '--hours-count': ejeDia.horas.length, ...estiloAltoHora }}>
            {eventosDia.length === 0
              ? <EmptyState className="cal-no-results" Icon={IconCalendario} title="Sin eventos este día" description={hayFiltrosCalendario ? 'Quita los filtros o programa un nuevo evento.' : 'Programa un nuevo evento para este día.'} actions={accionQuitarFiltros} />
              : <>
                {(diaTodoDia.length > 0 || (diaEnCurso.length > 0 && !conNavegador)) && <div className="cal-dayview-arriba">
                {diaTodoDia.length > 0 && <section className="cal-dayview-allday" aria-label="Eventos de todo el día">
                  <span className="cal-week-gutter-label">Todo el día</span>
                  <div>
                    {diaTodoDia.map((evento) => (
                      <EventoPill key={evento.id} evento={evento} recien={evento.id === recienId} conflicto={conflictosPorEvento.has(evento.id)} activo={evento.id === seleccionId} onSelect={seleccionar} />
                    ))}
                  </div>
                </section>}
                {!conNavegador && <EnCurso key={enTelefono} data={data} eventos={diaEnCurso} abierto={false} seleccionId={seleccionId} onSelect={seleccionar} />}
                </div>}
                <div className="cal-dayview-hours" aria-label="Eventos con hora">
                  {bloquesDia.length === 0 && (
                    <p className="cal-week-hours-vacio">Este día no hay reuniones con hora.{!soloLectura && <>{' '}<span className="cal-pista-puntero">Haz clic en una hora para programar una.</span><span className="cal-pista-tacto">Toca una hora para programar una.</span></>}</p>
                  )}
                  <div className="cal-week-hour-gutter" aria-hidden="true">
                    {ejeDia.horas.map((minutos) => <span key={minutos} className="tnum">{horaDesdeMinutos(minutos)}</span>)}
                  </div>
                  <div className={`cal-week-hour-col is-single ${feriadoDe(data, ancla) ? 'is-holiday' : ''}`} data-fecha={ancla}
                    data-eje-inicio={ejeDia.inicio} data-eje-minutos={ejeDia.fin - ejeDia.inicio} onClick={(event) => tocarHora(ancla, event)}>
                    {ancla === hoyISO() && ahoraMinutos >= ejeDia.inicio && ahoraMinutos <= ejeDia.fin && (
                      <div className="cal-now-line" style={{ '--now-offset': ahoraMinutos - ejeDia.inicio }} aria-hidden="true">
                        <span className="tnum">{horaDesdeMinutos(ahoraMinutos)}</span>
                      </div>
                    )}
                    {bloquesDia.map((bloque) => (
                      <BloqueHorario
                        key={bloque.evento.id}
                        bloque={bloque}
                      atenuado={Boolean(encontrados) && !encontrados.has(bloque.evento.id)}
                        eje={ejeDia}
                        recien={bloque.evento.id === recienId}
                        proyecto={data.proyectos.find((p) => p.id === bloque.evento.proyectoId)}
                        activo={bloque.evento.id === seleccionId}
                        conflicto={conflictosPorEvento.has(bloque.evento.id)}
                        onSelect={seleccionar}
                      />
                    ))}
                  </div>
                </div>
              </>}
          </div>}

          {vista === 'agenda' && <div className="cal-agenda">
            {/* Cada día, lo suyo: una actividad larga sale el día que empieza y el
                que termina. Lo que ya venía de antes va junto, tras el primer día. */}
            {agenda.length ? [
              ...(diasAgenda[0]?.fecha === ancla ? [] : [{ fecha: ancla, items: [] }]), ...diasAgenda,
            ].map(({ fecha, items }) => {
              const esHoy = fecha === hoyISO();
              const feriado = feriadoDe(data, fecha);
              return <Fragment key={fecha}>
                <section className={`cal-agenda-day ${esHoy ? 'is-today' : ''}`.trim()}>
                <header><time dateTime={fecha}><strong>{parseISO(fecha).getDate()}</strong><span>{DIAS_LARGOS[(parseISO(fecha).getDay() + 6) % 7]}<small>{mesDeAgenda(fecha)}</small></span>{esHoy && <em className="cal-agenda-today">Hoy</em>}</time>
                  {feriado && <small className="cal-agenda-feriado">{feriado.nombre || 'Feriado'}</small>}</header>
                <div>{items.length === 0 && <p className="cal-day-empty">{feriado ? 'Día no laborable' : 'Nada vence este día'}</p>}
                {items.map(({ evento: e, momento }) => {
                  const p = data.proyectos.find((x) => x.id === e.proyectoId);
                  const estado = estadoVisual(e);
                  const Glifo = iconoFuenteEvento(e);
                  return <button key={`${e.id}:${momento}`} data-hecha={estaHecha(e) || undefined} className={`cal-agenda-row ${e.id === seleccionId ? 'is-selected' : ''} ${conflictosPorEvento.has(e.id) ? 'has-conflict' : ''} ${estado ? `is-${estado.id}` : ''}`} style={{ '--event-color': colorPintado(e.color) }} data-destacable={e.id} onClick={() => seleccionar(e)}
                    aria-label={`${nombreDeEvento(e)}, ${rangoTexto(e)}. Fuente ${fuenteEventoLabel(e)}. Estado ${estadoEventoLabel(e)}. Se edita en ${hogarEdicionLabel(e)}.${conflictosPorEvento.has(e.id) ? ' Tiene un cruce de horario.' : ''}`}>
                    <span className="cal-agenda-time tnum">{e.horaInicio
                      ? <><b>{e.horaInicio}</b>{e.horaFin && <small>{e.horaFin}</small>}</>
                      : momento && <small data-momento={momento}>{MOMENTO_LABEL[momento]}</small>}</span>
                    <span className="cal-agenda-glyph" aria-hidden="true"><Glifo /></span>
                    <span className="cal-agenda-copy"><strong>{e.titulo}</strong><small><Piezas items={[
                      ...datosDeEvento(e, p),
                      momento !== 'termina' && e.fechaFin > fecha ? `hasta el ${fmtCorto(e.fechaFin)}` : null,
                    ]} /></small></span>
                    {estado && <span className="cal-agenda-state">{estado.label}</span>}
                    <QuienEnAgenda evento={e} />
                    <IconSiguiente aria-hidden="true" />
                  </button>;
                })}</div>
                </section>
                {fecha === ancla && !conNavegador && <EnCurso key={enTelefono} data={data} eventos={agendaEnCurso} abierto={!enTelefono} seleccionId={seleccionId} onSelect={seleccionar} />}
              </Fragment>;
            }) : <EmptyState className="cal-no-results" Icon={IconCalendario} title="Sin eventos en este periodo" description={hayFiltrosCalendario ? 'Quita los filtros o programa un nuevo evento.' : 'Programa un nuevo evento para este periodo.'} actions={accionQuitarFiltros} />}
          </div>}
          </>}
        </ViewRegion>

        {formulario && <DialogoEditor titulo={formulario.id ? 'Editar evento' : 'Nuevo evento'} subtitulo={(() => {
          // Desde una fecha de la serie se edita la serie entera: dicho antes
          // de mover la fecha, para no correr todas creyendo mover una.
          const original = formulario.id ? data.eventos.find((e) => e.id === formulario.id) : null;
          if (original && original.recurrencia && original.recurrencia !== 'ninguna') return `Los cambios se aplican a toda la serie, que empieza el ${fmtCorto(original.fecha)}`;
          // Un evento de un entregable: si cambia de día, el entregable lo sigue.
          return formulario.origenEntregable ? 'Evento del entregable: si cambias el día, el entregable se mueve con él' : 'Calendario';
        })()} onCancelar={cancelarEvento}>
          <FormularioEvento key={formulario.id ?? `new-${formulario.fecha}`} data={data} eventos={eventosGuardados} inicial={formulario} onCancelar={cancelarEvento} onGuardar={guardar} />
        </DialogoEditor>}
        {reprogramacion && <DialogoEditor titulo="Reprogramar reunión de estatus" subtitulo="La agenda no cambia" onCancelar={() => cancelarInspector(setReprogramacion)}>
          <FormularioBloqueComite key={reprogramacion.id} data={data} evento={reprogramacion} onCancelar={() => cancelarInspector(setReprogramacion)} onGuardar={guardarReprogramacion} />
        </DialogoEditor>}
        {cancelacion && <DialogoEditor titulo="Cancelar reunión" subtitulo="Queda registrada con su motivo" onCancelar={() => cancelarInspector(setCancelacion)}>
          <FormularioCancelacionComite key={cancelacion.id} evento={cancelacion} onCancelar={() => cancelarInspector(setCancelacion)} onGuardar={guardarCancelacion} />
        </DialogoEditor>}
        {logistica && <DialogoEditor titulo="Lugar y enlace de la reunión de estatus" onCancelar={() => cancelarInspector(setLogistica)}>
          <FormularioLogisticaComite key={logistica.id} evento={logistica} onCancelar={() => cancelarInspector(setLogistica)} onGuardar={guardarLogistica} />
        </DialogoEditor>}
        {!detalleEnHoja && inspector}
      </ViewGrid>
      </div>
      {hojaDetalle && (
        <Dialog isOpen onOpenChange={(abierto) => !abierto && cerrarInspectorLectura()} purpose="info" width="var(--dialog-width-form)" aria-label={`Detalle de ${seleccionado.titulo}`}>
          <div className="cal-hoja-detalle">{inspector}</div>
        </Dialog>
      )}
      {efectoAlCumplir.dialogo}
      {movimiento && <MotivoCambioDialog nombre={movimiento.nombre} textoCancelar="No mover" onClose={() => setMovimiento(null)}
        onGuardar={(motivo) => { setMovimiento(null); aplicarMovimiento(movimiento, motivo); }} />}
      {cambio.hay && (
        <ExplicarCambio key={cambio.borrador.vez} borrador={cambio.borrador} data={guardada} mutate={mutate} taller={cambio.taller} movidas={cambio.movidas} hoy={cambio.hoy} reunion={reunion} seVa={cambio.seVa}
          anclaDe={(clave) => { const r = piezaDe(clave)?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, columna: r.left, dias: 0 } : null; }}
          alProponer={cambio.proponer} alVer={cambio.setVisto} alCerrar={cambio.cerrar} />
      )}
      {serie && <MoverSerie serie={serie} tipo={tipoEventoLabel(serie.evento)} fallbackFocusRef={nuevoEventoRef}
        onClose={() => setSerie(null)} onConfirm={(alcance) => moverSerie(serie, alcance)} />}
      {eventoEliminar && (
        <EliminarEvento evento={eventoEliminar} original={data.eventos.find((item) => item.id === eventoEliminar.sourceId)}
          tipo={tipoEventoLabel(eventoEliminar)} fallbackFocusRef={nuevoEventoRef}
          onClose={() => setEventoEliminar(null)} onConfirm={confirmarEliminacion} />
      )}
    </div>
  );
}
