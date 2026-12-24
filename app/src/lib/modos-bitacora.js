// Los modos de la Bitácora: escribir la nota con el plan al lado (22 dic),
// leer las notas con lo pendiente a un costado y las lecciones aprendidas.
// Seguimiento y Decisiones ya no son modos aparte (dueño, 22 y 23 dic): lo
// pendiente va junto a las notas y las decisiones son un filtro de ellas.
export const MODOS_BITACORA = Object.freeze([
  { id: 'escribir', label: 'Escribir' },
  { id: 'notas', label: 'Notas' },
  { id: 'lecciones', label: 'Lecciones aprendidas' },
]);

// Del modo de la dirección (`?modo=`) a la sección, y al revés. Sin modo se
// abre Escribir, salvo que se llegue a buscar una nota o un proyecto. Los
// enlaces guardados con `pendientes` llegan a Notas, a su lista de pendientes.
const POR_MODO = { escribir: 'escribir', diario: 'notas', pendientes: 'notas', lecciones: 'lecciones' };
export const seccionDeModo = (modo, { conFiltro = false } = {}) => POR_MODO[modo] ?? (conFiltro ? 'notas' : 'escribir');
export const modoDeSeccion = (seccion) => Object.keys(POR_MODO).find((m) => POR_MODO[m] === seccion) ?? 'diario';

// "Revisar lo acordado" de una reunión: sus notas, una por una, junto al plan.
export const rutaRevisarReunion = (id) => `/gestion-area/bitacora?modo=escribir&reunion=${encodeURIComponent(id)}&revisar=1`;
