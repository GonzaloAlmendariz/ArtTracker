// Lo recién agregado llega con una marca (17 dic 2026, segunda pasada de
// movimiento y accesibilidad): al crear una micro, un entregable, una nota o
// al llegar un mensaje, la fila nueva entra con un leve desplazamiento y un
// tono que se apaga, y la vista la trae a la vista si quedó fuera. Así se ve
// dónde quedó lo que se acaba de crear o responder, sin buscarlo.
//
// Qué cuenta como «recién agregado»: ids que no estaban en la lista anterior
// del mismo contexto. No cuenta la primera vez que se arma la lista, ni un
// cambio de contexto (otro proyecto, otra conversación: ningún id en común),
// ni una carga en lote (más de `tope` nuevos a la vez, como importar un Excel).
export function idsRecienAgregados(previos, actuales, { tope = 3 } = {}) {
  if (!previos) return [];
  const nuevos = actuales.filter((id) => !previos.has(id));
  if (!nuevos.length || nuevos.length > tope) return [];
  if (previos.size > 0 && !actuales.some((id) => previos.has(id))) return [];
  return nuevos;
}

// Cuánto dura la marca: lo justo para que el ojo la encuentre (el tono se
// apaga en recien-tinta, movimiento.css).
export const DURACION_RECIEN = 1800;

export const ATRIBUTO_RECIEN = 'data-recien-agregado';
