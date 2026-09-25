import { calcularConflictosParaEvento } from './calendar-conflicts.js';
import { addDays } from './domain.js';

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

// Reunión de estatus del formato anterior: sus acuerdos se leen y una reunión
// todavía programada puede moverse. Ya no se arma agenda ni se convoca otra.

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

export function decisionRequerida(item) {
  const decisiones = {
    control: 'Desbloquear el control y validar su evidencia de salida.',
    proyecto: 'Aprobar cierre, ampliación o reprogramación contractual.',
    entregable: 'Acordar cómo recuperarlo, quién lo hace y la nueva fecha.',
    actividad: 'Priorizar el trabajo vencido y proteger el siguiente hito.',
    'linea-base': 'Aprobar la reprogramación o exigir retorno al plan base.',
    riesgo: 'Confirmar mitigación, responsable y fecha de revisión.',
    bitacora: 'Cerrar el acuerdo pendiente o escalar su resolución.',
    carga: 'Rebalancear la semana o reducir el trabajo simultáneo.',
    'capacidad-futura': 'Aprobar una reasignación antes del pico de capacidad.',
    oportunidad: 'Decidir continuidad y recursos para la propuesta.',
    agenda: 'Confirmar el propósito y el resultado esperado del evento.',
    gobernanza: 'Reasignar quién conduce o asignar funciones y suplentes.',
  };
  return decisiones[item?.tipo] ?? 'Definir responsable, decisión y fecha de comprobación.';
}
