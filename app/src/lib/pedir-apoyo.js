// «Pedir apoyo» desde una tarea (23 dic): el mensaje directo a coordinación,
// que la nombra (le llega a Novedades) y dice de qué tarea y proyecto se trata.
import { piezaComoTexto } from './chat-piezas.js';

export function textoDeApoyo({ coordinacion, tarea, texto }) {
  const quien = piezaComoTexto('persona', coordinacion.id, coordinacion.nombre);
  const donde = tarea.producto
    ? piezaComoTexto('entregable', `${tarea.proyecto.id}/${tarea.producto.id}`, tarea.producto.nombre)
    : piezaComoTexto('proyecto', tarea.proyecto.id, tarea.proyecto.nombre);
  return `${quien} necesito apoyo con "${tarea.actividad.nombre}", de ${donde}: ${String(texto ?? '').trim()}`;
}
