// Una pieza que ocupa el lugar de otra llega desde donde estaba la primera.
// `desde`: el recuadro de la que se fue, medido antes de quitarla.
import { CURVA_REACOMODO, DURACION_REACOMODO, movimientoReducido } from './reacomodo.js';

export function pasarA(desde, elemento) {
  if (!desde || !elemento?.animate || movimientoReducido()) return;
  const hasta = elemento.getBoundingClientRect();
  if (!hasta.width) return;
  elemento.animate([
    { transform: `translate(${desde.left - hasta.left}px, ${desde.top - hasta.top}px)`, opacity: 0 },
    { transform: 'none', opacity: 1 },
  ], { duration: DURACION_REACOMODO, easing: CURVA_REACOMODO });
}
