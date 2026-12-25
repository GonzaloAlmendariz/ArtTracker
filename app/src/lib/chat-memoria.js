// Lo ya visto de cada conversación, para abrirla sin pantalla vacía (25 dic 2026,
// CH14). Vive en la memoria de la pestaña: nada queda en el equipo. Sin React.
import { mezclarMensajes } from './chat.js';

export const MAX_GUARDADOS = 80;

export function guardarVisto(memoria, { canal, lista, hayMas }) {
  if (!memoria || !canal) return;
  memoria.set(canal, { lista: lista.slice(-MAX_GUARDADOS), hayMas: Boolean(hayMas) || lista.length > MAX_GUARDADOS });
}

// Lo guardado de un canal, todavía sin confirmar con el servidor; {} si no hay.
export function guardadoDe(memoria, canal) {
  const g = memoria?.get(canal);
  return g ? { canal, lista: g.lista, hayMas: g.hayMas, fresco: false } : {};
}

// Un cambio (borrado, editado, reacción) en algo guardado. Lo nuevo no se suma: si
// se perdió algo entre medio quedaría un hueco sin que se note.
export function ponerAlDiaGuardado(memoria, mensaje) {
  const g = memoria?.get(mensaje?.canal);
  if (g?.lista.some((m) => m.id === mensaje.id)) g.lista = mezclarMensajes(g.lista, [mensaje]);
}

// Lo que se mostraba más lo que trajo el servidor. Si lo traído no alcanza a lo
// anterior, se queda solo lo traído: lo de en medio llega al pedir los anteriores.
export function juntarTraidos(previo, { mensajes, hayMas }) {
  if (!previo?.lista.length) return { lista: mensajes, hayMas: Boolean(hayMas) };
  const hueco = hayMas && mensajes.length && mensajes[0].en > previo.lista.at(-1).en;
  if (hueco) return { lista: mensajes, hayMas: true };
  return { lista: mezclarMensajes(previo.lista, mensajes), hayMas: Boolean(previo.hayMas) };
}
