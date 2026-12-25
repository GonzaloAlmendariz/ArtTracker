// Si lo último que cambió lo hizo esta persona. Lo que llega de otra no debe
// mover la pantalla: quien está leyendo perdería su lugar (25 dic 2026).
const VIGENTE = 1500;
let ultimo = -Infinity;

export const anotarCambioPropio = (ahora = Date.now()) => { ultimo = ahora; };
export const fueCambioPropio = (ahora = Date.now()) => ahora - ultimo < VIGENTE;
