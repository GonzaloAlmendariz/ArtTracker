// Lo último que se puede deshacer con ⌘Z (Ctrl+Z) en cualquier pantalla. Cada
// cambio que ofrece "Deshacer" se anota aquí, y la tecla hace lo mismo que su
// botón, también cuando el aviso ya se cerró (dueño, 24 dic: el Cronograma no
// respondía a ⌘Z; solo el Plan lo tenía).
import { seEstaEscribiendo } from './recorrido-teclado.js';

const TOPE = 20;
// Recién hecho se deshace aunque la acción haya llevado a otra pantalla.
// Después, solo donde se hizo: no se cambia algo que no se está viendo.
export const RECIEN = 30_000;
const rutaActual = () => (globalThis.location?.hash ?? '').split('?')[0];

let pila = [];

// `deshacer`: lo mismo que hace el botón del aviso. `nombre`: qué se cambió.
// `callado`: no hace falta decir que se deshizo, porque se ve. Devuelve cómo
// olvidarlo: ya se deshizo, o ya no se puede. `grupo`: uno nuevo del mismo grupo
// ocupa el aviso del anterior y suelta su correo, así que el anterior se olvida.
export function recordarCambio({ deshacer, nombre = null, callado = false, grupo = null }, { ruta = rutaActual(), ahora = Date.now() } = {}) {
  const cambio = { deshacer, nombre, callado, grupo, ruta, en: ahora };
  pila = [...pila.filter((x) => !grupo || x.grupo !== grupo), cambio].slice(-TOPE);
  return () => { pila = pila.filter((x) => x !== cambio); };
}

export function deshacerUltimo({ ruta = rutaActual(), ahora = Date.now() } = {}) {
  const ultimo = pila.at(-1);
  if (!ultimo) return null;
  if (ultimo.ruta !== ruta && ahora - ultimo.en > RECIEN) { pila = []; return null; }
  pila = pila.slice(0, -1);
  ultimo.deshacer();
  return ultimo;
}

// Al escribir, ⌘Z es del texto. Con una ventana abierta que tapa la pantalla,
// tampoco se cambia lo de atrás.
export function pideDeshacer(event, documento = globalThis.document) {
  if (event.defaultPrevented || event.repeat || event.isComposing) return false;
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key?.toLowerCase() !== 'z') return false;
  return !seEstaEscribiendo(event.target) && !documento?.querySelector?.('dialog[open]');
}

// Los avisos nombran lo que cambió entre comillas: "Informe" pasó a hecha.
export const nombreEn = (mensaje) => (typeof mensaje === 'string' ? /"([^"]+)"/.exec(mensaje)?.[1] ?? null : null);
