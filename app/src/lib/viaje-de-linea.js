// La línea de un proyecto viaja entre Todos los proyectos y su Resumen: las dos
// vistas dibujan el mismo plan y el corte entre una y otra lo escondía. Se hace
// a mano porque startViewTransition cierra la página en el motor de Safari.
import { CURVA_REACOMODO, movimientoReducido } from './reacomodo.js';

// Si la otra vista tarda más que esto, el viaje ya no se entiende.
const VIGENCIA = 1500;
const DURACION = 420;
let pendiente = null;
let ultimoViaje = 0;

const medida = (el) => { const r = el?.getBoundingClientRect(); return r && r.width > 0 && r.bottom > 0 && r.top < innerHeight ? r : null; };

export function dejarLinea(clave, el) {
  // La vista nueva puede montarse dos veces seguidas: ese segundo corte no es un regreso.
  if (Date.now() - ultimoViaje < DURACION) return;
  const r = movimientoReducido() ? null : medida(el);
  pendiente = r ? { clave, copia: el.cloneNode(true), r, cuando: Date.now() } : null;
}

export const proyectoEnViaje = () => pendiente?.clave ?? null;

// `hasta` es donde queda la línea en la vista nueva.
export function traerLinea(clave, hasta) {
  const viaje = pendiente;
  if (viaje?.clave !== clave) return;
  pendiente = null;
  const fin = medida(hasta);
  if (!fin || Date.now() - viaje.cuando > VIGENCIA || !viaje.copia.animate) return;
  ultimoViaje = Date.now();
  const { copia, r } = viaje;
  copia.setAttribute('aria-hidden', 'true');
  copia.inert = true;
  Object.assign(copia.style, { position: 'fixed', zIndex: '40', margin: '0', pointerEvents: 'none', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(copia);
  const quitar = () => copia.remove();
  const animacion = copia.animate([
    { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, opacity: 1 },
    { opacity: 1, offset: 0.7 },
    { left: `${fin.left}px`, top: `${fin.top}px`, width: `${fin.width}px`, height: `${fin.height}px`, opacity: 0 },
  ], { duration: DURACION, easing: CURVA_REACOMODO, fill: 'forwards' });
  animacion.onfinish = quitar;
  animacion.oncancel = quitar;
}
