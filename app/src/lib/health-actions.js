import { addDays, esFinDeSemana } from './domain.js';

export const PLANES_RECUPERACION = Object.freeze({
  bloqueos: {
    label: 'Controles bloqueados', diasRevision: 2,
    accion: 'Resolver el control, registrar la decisión y confirmar el nuevo responsable o plazo.',
  },
  ejecucion: {
    label: 'Va por detrás del plan', diasRevision: 7,
    accion: 'Acordar un plan de recuperación con hitos semanales y evidencia de cierre.',
  },
  plazo: {
    label: 'Fecha final vencida', diasRevision: 2,
    accion: 'Acordar con el cliente el cierre, la reprogramación del contrato o el alcance pendiente.',
  },
  riesgos: {
    label: 'Riesgos altos abiertos', diasRevision: 7,
    accion: 'Revisar la mitigación, el responsable y la fecha de la próxima revisión.',
  },
  'linea-base': {
    label: 'Fechas atrasadas frente al plan aprobado', diasRevision: 5,
    accion: 'Revisar la variación y su impacto, y decidir si se aprueba un nuevo plan.',
  },
  capacidad: {
    label: 'Sobrecarga del equipo', diasRevision: 3,
    accion: 'Pasar actividades a quien tenga días libres o mover las que pueden esperar a después de la semana más cargada.',
  },
  control: {
    label: 'Control fuera de fecha', diasRevision: 5,
    accion: 'Actualizar la evidencia y la fecha límite de los controles pendientes.',
  },
  gobernanza: {
    label: 'Sin equipo asignado', diasRevision: 2,
    accion: 'Asignar coordinación, ejecución e información antes de continuar.',
  },
});

export const planRecuperacion = (factorId) => PLANES_RECUPERACION[factorId] ?? null;

export function fechaRevisionPlan(factorId, fecha) {
  const plan = planRecuperacion(factorId);
  if (!plan || !/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) return null;
  let cursor = fecha;
  let pendientes = plan.diasRevision;
  while (pendientes > 0) {
    cursor = addDays(cursor, 1);
    if (!esFinDeSemana(cursor)) pendientes -= 1;
  }
  return cursor;
}
