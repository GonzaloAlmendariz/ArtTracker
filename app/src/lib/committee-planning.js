import { calcularAtenciones } from './attention.js';
import { calcularConflictosParaEvento } from './calendar-conflicts.js';
import { addDays } from './domain.js';

export const ESTADOS_RESOLUCION_COMITE = ['aprobada', 'diferida', 'escalada'];
export const ESTADO_RESOLUCION_LABEL = {
  aprobada: 'Aprobada', diferida: 'Diferida', escalada: 'Escalada',
};

const HORARIOS = [
  { horaInicio: '09:00', horaFin: '10:00' },
  { horaInicio: '11:00', horaFin: '12:00' },
  { horaInicio: '15:00', horaFin: '16:00' },
];

const esLaborable = (fecha) => {
  const dia = new Date(`${fecha}T12:00:00.000Z`).getUTCDay();
  return dia !== 0 && dia !== 6;
};

// Alternativas listas para decisión humana. Se calcula con las mismas personas
// convocadas y se excluye el propio evento para poder evaluar su movimiento sin
// que el bloque actual aparezca como un falso conflicto.
function alternativasBloqueComite(data, eventoId, desde, limite, estadosPermitidos) {
  const evento = (data?.eventos ?? []).find((item) => item.id === eventoId);
  if (
    evento?.origenComite?.tipo !== 'cartera' || !estadosPermitidos.has(evento.estado)
    || !/^\d{4}-\d{2}-\d{2}$/.test(desde ?? '')
  ) return [];
  const alternativas = [];
  for (let desplazamiento = 1; desplazamiento <= 15 && alternativas.length < limite; desplazamiento += 1) {
    const fecha = addDays(desde, desplazamiento);
    if (!esLaborable(fecha)) continue;
    for (const horario of HORARIOS) {
      if (alternativas.length >= limite) break;
      if (evento.estado === 'pendiente' && fecha === evento.fecha && horario.horaInicio === evento.horaInicio && horario.horaFin === evento.horaFin) continue;
      const candidato = { ...evento, estado: 'pendiente', fecha, ...horario };
      if (!calcularConflictosParaEvento(data, candidato).length) alternativas.push({ fecha, ...horario });
    }
  }
  return alternativas;
}

export function alternativasReprogramacionComite(data, eventoId, desde, limite = 6) {
  return alternativasBloqueComite(data, eventoId, desde, limite, new Set(['pendiente']));
}

// Una reconvocatoria crea una nueva sesión, pero reutiliza la disponibilidad de
// las mismas personas que integraban la agenda cancelada.
export function alternativasReconvocacionComite(data, eventoId, desde, limite = 6) {
  return alternativasBloqueComite(data, eventoId, desde, limite, new Set(['cancelado']));
}

export function fechaSeguimientoComite(fecha, dias = 2) {
  let cursor = fecha;
  let restantes = Math.max(1, Math.min(10, Math.round(dias)));
  while (restantes > 0) {
    cursor = addDays(cursor, 1);
    if (esLaborable(cursor)) restantes -= 1;
  }
  return cursor;
}

export function decisionRequerida(item) {
  const decisiones = {
    control: 'Desbloquear la compuerta y validar su evidencia de salida.',
    proyecto: 'Aprobar cierre, ampliación o reprogramación contractual.',
    entregable: 'Acordar recuperación, responsable y nueva fecha comprometida.',
    actividad: 'Priorizar el trabajo vencido y proteger el siguiente hito.',
    'linea-base': 'Aprobar la reprogramación o exigir retorno al plan base.',
    riesgo: 'Confirmar mitigación, responsable y fecha de revisión.',
    bitacora: 'Cerrar el acuerdo pendiente o escalar su resolución.',
    carga: 'Rebalancear la semana o reducir compromisos simultáneos.',
    'capacidad-futura': 'Aprobar una reasignación antes del pico de capacidad.',
    oportunidad: 'Decidir continuidad y recursos para la propuesta.',
    agenda: 'Confirmar el acuerdo y la evidencia esperada del compromiso.',
    gobernanza: 'Redistribuir conducción o formalizar funciones y respaldos.',
  };
  return decisiones[item?.tipo] ?? 'Definir responsable, decisión y fecha de comprobación.';
}

function agendaEjecutiva(data, hoy) {
  const eventosComite = new Set((data.eventos ?? [])
    .filter((evento) => evento.origenComite?.tipo === 'cartera')
    .map((evento) => evento.id));
  const pausadas = new Set();
  for (const evento of data.eventos ?? []) {
    const acta = evento.origenComite?.acta;
    if (evento.origenComite?.tipo !== 'cartera' || !acta?.cerradaEn) continue;
    for (const resolucion of acta.resoluciones ?? []) {
      const hasta = resolucion.estado === 'aprobada'
        ? addDays(acta.cerradaEn, 7)
        : resolucion.seguimientoFecha;
      if (hasta && hasta >= hoy) pausadas.add(resolucion.itemId);
    }
  }
  const candidatas = calcularAtenciones(data, hoy)
    // El estado de preparación pertenece al comité, pero no es una decisión
    // para su propia agenda: excluirlo evita una recursión de gobernanza.
    .filter((item) => item.tipo !== 'alistamiento')
    .filter((item) => ![...eventosComite].some((eventoId) => item.id.startsWith(`agenda:${eventoId}:`)))
    .filter((item) => !pausadas.has(item.id));
  const estructurales = ['gobernanza', 'linea-base', 'capacidad-futura']
    .map((tipo) => candidatas.find((item) => item.tipo === tipo && item.prioridad !== 'critica'))
    .filter(Boolean);
  const seleccion = [];
  const vistos = new Set();
  for (const item of [...candidatas.filter((candidata) => candidata.prioridad === 'critica'), ...estructurales, ...candidatas]) {
    if (vistos.has(item.id)) continue;
    vistos.add(item.id);
    seleccion.push(item);
  }
  return seleccion.slice(0, 6)
    .map((item) => ({
      itemId: item.id,
      tipo: item.tipo,
      prioridad: item.prioridad,
      proyectoId: item.proyectoId,
      responsableIds: item.responsableIds ?? (item.responsableId ? [item.responsableId] : []),
      responsableId: item.responsableId,
      titulo: item.titulo,
      decision: decisionRequerida(item),
    }));
}

function proximoComite(data, hoy) {
  return (data.eventos ?? [])
    .filter((evento) => !['cancelado', 'completado'].includes(evento.estado)
      && evento.fecha >= hoy
      && evento.origenComite?.tipo === 'cartera')
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.horaInicio.localeCompare(b.horaInicio))[0] ?? null;
}

function ultimoComiteCerrado(data) {
  return (data.eventos ?? [])
    .filter((evento) => evento.origenComite?.tipo === 'cartera' && evento.origenComite?.acta?.cerradaEn)
    .sort((a, b) => b.origenComite.acta.cerradaEn.localeCompare(a.origenComite.acta.cerradaEn))[0] ?? null;
}

export function prepararComiteCartera(data, hoy) {
  const agenda = agendaEjecutiva(data, hoy);
  const participantes = [...new Set(agenda.flatMap((item) => [
    ...(item.responsableIds ?? []), item.responsableId,
  ]).filter((id) =>
    (data.responsables ?? []).some((responsable) => responsable.id === id)))];
  const programado = proximoComite(data, hoy);
  const itemsProgramados = new Set(programado?.origenComite?.agenda?.map((item) => item.itemId) ?? []);
  const nuevas = programado ? agenda.filter((item) => !itemsProgramados.has(item.itemId)) : [];
  let recomendado = null;
  for (let desplazamiento = 1; desplazamiento <= 10 && !recomendado; desplazamiento += 1) {
    const fecha = addDays(hoy, desplazamiento);
    if (!esLaborable(fecha)) continue;
    for (const horario of HORARIOS) {
      const candidato = {
        id: '__comite_cartera__', fecha, ...horario,
        responsableIds: participantes, recurrencia: 'ninguna', estado: 'pendiente',
      };
      if (!calcularConflictosParaEvento(data, candidato).length) {
        recomendado = { fecha, ...horario };
        break;
      }
    }
  }
  const clave = agenda.length
    ? `comite:${agenda.map((item) => item.itemId).sort().join('|')}`
    : null;
  return {
    agenda,
    participantes,
    recomendado,
    programado,
    ultimoCerrado: ultimoComiteCerrado(data),
    nuevas,
    clave,
    preparadoEn: hoy,
    criticas: agenda.filter((item) => item.prioridad === 'critica').length,
    altas: agenda.filter((item) => item.prioridad === 'alta').length,
  };
}
