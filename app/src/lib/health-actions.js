import { addDays, esFinDeSemana } from './domain.js';

export const PLANES_RECUPERACION = Object.freeze({
  bloqueos: {
    label: 'Compuertas bloqueadas', diasRevision: 2,
    accion: 'Resolver la compuerta, registrar la decisión y confirmar el nuevo responsable o plazo.',
  },
  ejecucion: {
    label: 'Ejecución frente al plan', diasRevision: 7,
    accion: 'Acordar un plan de recuperación con hitos semanales y evidencia de cierre.',
  },
  plazo: {
    label: 'Plazo contractual', diasRevision: 2,
    accion: 'Acordar con el cliente el cierre, la reprogramación del contrato o el alcance pendiente.',
  },
  riesgos: {
    label: 'Exposición de riesgos', diasRevision: 7,
    accion: 'Revisar mitigación, disparador, dueño y fecha de próxima revisión.',
  },
  'linea-base': {
    label: 'Desviación de línea base', diasRevision: 5,
    accion: 'Validar la variación, su impacto y si corresponde aprobar una nueva línea base.',
  },
  capacidad: {
    label: 'Presión de capacidad', diasRevision: 3,
    accion: 'Aplicar una reasignación segura o mover trabajo táctico antes del pico previsto.',
  },
  control: {
    label: 'Control fuera de fecha', diasRevision: 5,
    accion: 'Actualizar evidencia y fecha objetivo de las compuertas pendientes.',
  },
  gobernanza: {
    label: 'Conducción sin asignar', diasRevision: 2,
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
