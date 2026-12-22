// Decisiones vive dentro de la Bitácora (decisión del dueño, 12 dic): es un
// modo más del mismo lugar; su registro sigue en /gestion-area/decisiones.
// Escribir va primero (22 dic): la nota con el plan al lado.
export const MODOS_BITACORA = Object.freeze([
  { id: 'escribir', label: 'Escribir' },
  { id: 'registro', label: 'Entradas' },
  { id: 'seguimiento', label: 'Seguimiento' },
  { id: 'decisiones', label: 'Decisiones' },
  { id: 'lecciones', label: 'Lecciones aprendidas' },
]);

// Del modo de la dirección (`?modo=`) a la sección, y al revés. Sin modo se
// abre Escribir, salvo que se llegue a buscar una entrada o un proyecto.
const POR_MODO = { escribir: 'escribir', diario: 'registro', pendientes: 'seguimiento', lecciones: 'lecciones' };
export const seccionDeModo = (modo, { conFiltro = false } = {}) => POR_MODO[modo] ?? (conFiltro ? 'registro' : 'escribir');
export const modoDeSeccion = (seccion) => Object.keys(POR_MODO).find((m) => POR_MODO[m] === seccion) ?? 'diario';
