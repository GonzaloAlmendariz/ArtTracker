// El paso entre las tarjetas y la ficha (24 dic 2026): la cara viaja de un
// sitio al otro y la lista vuelve a la altura en que estaba. Con posición y
// tamaño, como Reacomodo: la transición nativa cierra la página en Safari.
import { CURVA_REACOMODO, movimientoReducido } from '../../lib/reacomodo.js';

const VIGENTE = 800;
let salida = null; // { caras: Map(id → rect), cuando }
let altura = 0;

const deslizable = (el) => {
  for (let p = el; p; p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.scrollingElement;
};

// Al irse una vista: dónde estaba cada cara.
export function recordarCaras(pares) {
  const caras = new Map(pares.filter(([, el]) => el?.isConnected).map(([id, el]) => [id, el.getBoundingClientRect()]));
  salida = { caras, cuando: performance.now() };
}
export const recordarAltura = (el) => { altura = el ? deslizable(el)?.scrollTop ?? 0 : 0; };
export const volverAAltura = (el) => { const caja = el && deslizable(el); if (caja) caja.scrollTop = altura; };
export const alInicio = (el) => { const caja = el && deslizable(el); if (caja) caja.scrollTop = 0; };

// Al llegar la otra: true si la cara venía de algún sitio.
export function llegarCara(id, el) {
  const de = salida && performance.now() - salida.cuando < VIGENTE ? salida.caras.get(id) : null;
  if (!de?.width || !el || movimientoReducido() || typeof el.animate !== 'function') return false;
  const a = el.getBoundingClientRect();
  if (!a.width || de.bottom < 0 || de.top > window.innerHeight) return false;
  el.animate([
    { transformOrigin: '0 0', transform: `translate(${de.left - a.left}px, ${de.top - a.top}px) scale(${de.width / a.width})`, zIndex: 3 },
    { transformOrigin: '0 0', transform: 'none', zIndex: 3 },
  ], { duration: 420, easing: CURVA_REACOMODO });
  return true;
}
