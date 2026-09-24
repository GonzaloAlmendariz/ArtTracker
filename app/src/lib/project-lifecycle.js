// Contrato único del ciclo del proyecto. La pausa es una condición operativa
// ortogonal: no compite con los cuatro estados de avance exigidos por Rumbo.
export const ESTADOS_CICLO_PROYECTO = Object.freeze([
  Object.freeze({
    id: 'iniciado',
    label: 'Iniciado',
    description: 'El estudio fue creado y todavía no tiene un plan de ejecución confirmado.',
  }),
  Object.freeze({
    id: 'planificacion',
    label: 'Planificación',
    description: 'El alcance, las fechas, los roles y los insumos se están definiendo.',
  }),
  Object.freeze({
    id: 'ejecucion',
    label: 'Ejecución',
    description: 'El proyecto forma parte de la operación y el seguimiento actuales.',
  }),
  Object.freeze({
    id: 'finalizado',
    label: 'Finalizado',
    description: 'Sale de las vistas operativas y conserva ficha, presupuesto, bitácora y actas.',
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

export function proyectosVisiblesEnRail(proyectos, {
  incluirFinalizados = false,
  soloActivos = false,
} = {}) {
  const lista = Array.isArray(proyectos) ? proyectos : [];
  if (soloActivos) return proyectosOperativos(lista);
  return incluirFinalizados ? [...lista] : proyectosOperativos(lista);
}
