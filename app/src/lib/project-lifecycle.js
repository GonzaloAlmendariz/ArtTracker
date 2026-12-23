// Contrato único del ciclo del proyecto. La pausa es una condición operativa
// ortogonal: no compite con los cuatro estados de avance exigidos por ArtTracker.
export const ESTADOS_CICLO_PROYECTO = Object.freeze([
  Object.freeze({
    id: 'iniciado',
    label: 'Iniciado',
    description: 'El estudio fue creado y todavía no tiene un plan de ejecución confirmado.',
  }),
  Object.freeze({
    id: 'planificacion',
    label: 'Planificación',
    description: 'El alcance, las fechas, las funciones y los insumos se están definiendo.',
  }),
  Object.freeze({
    id: 'ejecucion',
    label: 'Ejecución',
    description: 'El proyecto forma parte de la operación y el seguimiento actuales.',
  }),
  Object.freeze({
    id: 'finalizado',
    label: 'Finalizado',
    description: 'Deja de aparecer en las vistas diarias. Se conservan la ficha, el presupuesto, la bitácora y las actas.',
  }),
]);

export const ESTADOS_PROYECTO = Object.freeze(ESTADOS_CICLO_PROYECTO.map((estado) => estado.id));

const ESTADO_POR_ID = new Map(ESTADOS_CICLO_PROYECTO.map((estado) => [estado.id, estado]));
const LEGACY_A_CANONICO = Object.freeze({
  planificado: 'planificacion',
  activo: 'ejecucion',
  pausado: 'ejecucion',
  cerrado: 'finalizado',
});

export function normalizarEstadoProyecto(estadoId) {
  return ESTADO_POR_ID.has(estadoId) ? estadoId : LEGACY_A_CANONICO[estadoId] ?? 'iniciado';
}

export function estadoCicloProyecto(estadoId) {
  return ESTADO_POR_ID.get(normalizarEstadoProyecto(estadoId));
}

// Aprobado = tiene fecha de aprobación (decisión del dueño, 2026-09-25).
// Aprobado: tiene fecha de aprobación, o ya está en Ejecución o Finalizado
// (nadie ejecuta un proyecto sin aprobar; en los datos reales la fecha a
// menudo no se registró y la reunión de estatus los daba por «sin aprobar»).
export function proyectoAprobado(proyecto) {
  if (!proyecto) return false;
  if (proyecto.fechaAprobacion) return true;
  return ['ejecucion', 'finalizado'].includes(normalizarEstadoProyecto(proyecto.estado));
}

export function proyectoFinalizado(proyecto) {
  return normalizarEstadoProyecto(proyecto?.estado) === 'finalizado';
}

export function proyectoOperativo(proyecto) {
  return Boolean(proyecto) && !proyectoFinalizado(proyecto);
}

export function proyectoEnPausa(proyecto) {
  return proyecto?.condicionOperativa === 'pausado' || proyecto?.estado === 'pausado';
}

export function proyectosOperativos(proyectos) {
  return (Array.isArray(proyectos) ? proyectos : []).filter(proyectoOperativo);
}

export function proyectosFinalizados(proyectos) {
  return (Array.isArray(proyectos) ? proyectos : []).filter(proyectoFinalizado);
}
