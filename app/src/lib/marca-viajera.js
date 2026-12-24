// Al mover algo desde Hoy, una marca del color de su proyecto va de la fila al
// día elegido en la tira: dice a dónde fue lo que cambió de lugar (dueño, 23
// dic). Si ese día no está a la vista, no hay viaje y el aviso dice la fecha.
import { CURVA_REACOMODO, movimientoReducido } from './reacomodo.js';

const DURACION = 420;

export function llevarMarca(fila, fecha) {
  if (!fila || !fecha || movimientoReducido()) return;
  const destino = document.querySelector(`.tira-dia[data-celda="${fecha}"]`);
  const a = fila.getBoundingClientRect();
  const b = destino?.getBoundingClientRect();
  if (!b?.width || b.bottom < 0 || b.top > globalThis.innerHeight) return;
  const marca = document.createElement('i');
  marca.className = 'marca-viajera';
  marca.setAttribute('aria-hidden', 'true');
  marca.style.setProperty('--p-color', getComputedStyle(fila).getPropertyValue('--p-color'));
  marca.style.left = `${a.left + 20}px`;
  marca.style.top = `${a.top + 16}px`;
  document.body.append(marca);
  const animacion = marca.animate?.([
    { transform: 'none' },
    { transform: `translate(${b.left + 12 - a.left - 20}px, ${b.bottom - 14 - a.top - 16}px)` },
  ], { duration: DURACION, easing: CURVA_REACOMODO });
  if (!animacion) { marca.remove(); return; }
  animacion.onfinish = () => marca.remove();
  animacion.oncancel = () => marca.remove();
}
