// Contraer y expandir por el mismo camino: lo que se guarda se recoge bajo su
// título mientras lo de abajo sube a la vez; al abrir, el camino inverso.
import { CURVA_REACOMODO, detenerPiezas, medirPiezas, movimientoReducido } from './reacomodo.js';

export const DURACION_PLIEGUE = 300;
export const FIN_DE_PLIEGUE = 'fin-de-pliegue';
// Con más filas que estas a la vista, las que sobran cambian sin animarse.
const TOPE_FILAS = 60;

// Las piezas que solo están en `de`, juntas en tramos seguidos: cada tramo se
// recoge hasta su borde de arriba. Una pieza dentro de otra que también se va
// viaja con ella.
export function tramosDelPliegue(de, a) {
  const tramos = [];
  let abierto = null;
  const seVan = new Set([...de].filter(([clave]) => !a.has(clave)).map(([, m]) => m.el));
  for (const [clave, m] of [...de].sort(([, x], [, y]) => x.top - y.top)) {
    if (a.has(clave)) { abierto = null; continue; }
    if ([...seVan].some((otro) => otro !== m.el && otro.contains?.(m.el))) continue;
    if (!abierto) { abierto = { arriba: m.top, abajo: m.top + m.height, piezas: [] }; tramos.push(abierto); }
    abierto.piezas.push(m);
    abierto.abajo = Math.max(abierto.abajo, m.top + m.height);
  }
  return tramos;
}

// Cuadros de una pieza que sube `alto` con su tramo y se recorta en su borde.
export function cuadrosDePliegue({ top, height }, { arriba, abajo }) {
  const alto = Math.max(1, abajo - arriba);
  const desde = Math.min(1, Math.max(0, (top - arriba) / alto));
  const hasta = Math.min(1, desde + height / alto);
  const cuadro = (offset, recorte) => ({ offset, transform: `translateY(${-alto * offset}px)`, clipPath: `inset(${recorte}px -100vw -100vh -100vw)` });
  return [cuadro(0, 0), ...(desde > 0 && desde < 1 ? [cuadro(desde, 0)] : []), ...(hasta < 1 && hasta > desde ? [cuadro(hasta, height)] : []), cuadro(1, Math.max(height, alto - (top - arriba)))];
}

// Cuadros dados vuelta, no `direction: 'reverse'`: eso también invierte la curva
// y las filas de abajo se despegarían de las que llegan.
const alReves = (cuadros) => cuadros.map((c) => ({ ...c, offset: 1 - c.offset })).reverse();
const seVe = (m) => m.top < globalThis.innerHeight && m.top + m.height > 0;
const opciones = { duration: DURACION_PLIEGUE, easing: CURVA_REACOMODO };

export function plegar(raiz, selector, antes) {
  if (!raiz?.animate || !antes?.size || movimientoReducido()) return;
  detenerPiezas(raiz, selector);
  for (const copia of raiz.querySelectorAll('[data-plegandose]')) copia.remove();
  const despues = medirPiezas(raiz, selector);
  const animaciones = [];

  // Lo que se va: una copia en su sitio, que se recoge y se quita.
  for (const tramo of tramosDelPliegue(antes, despues)) {
    for (const m of tramo.piezas.filter(seVe).slice(0, TOPE_FILAS)) {
      const copia = m.el.cloneNode(true);
      copia.dataset.plegandose = '';
      copia.setAttribute('aria-hidden', 'true');
      copia.inert = true;
      for (const nodo of [copia, ...copia.querySelectorAll('[id]')]) nodo.removeAttribute('id');
      Object.assign(copia.style, { position: 'absolute', margin: '0', left: '0', top: '0', width: `${m.width}px`, height: `${m.height}px`, pointerEvents: 'none' });
      // Junto a sus vecinas, para que conserve su aspecto.
      (m.padre?.isConnected ? m.padre : raiz).append(copia);
      const r = copia.getBoundingClientRect();
      copia.style.left = `${m.left - r.left}px`;
      copia.style.top = `${m.top - r.top}px`;
      const animacion = copia.animate(cuadrosDePliegue(m, tramo), { ...opciones, fill: 'forwards' });
      animacion.onfinish = () => copia.remove();
      animacion.oncancel = () => copia.remove();
      animaciones.push(animacion);
    }
  }
  // Lo que llega: el mismo camino al revés.
  for (const tramo of tramosDelPliegue(despues, antes)) {
    for (const m of tramo.piezas.filter(seVe).slice(0, TOPE_FILAS)) {
      animaciones.push(m.el.animate(alReves(cuadrosDePliegue(m, tramo)), opciones));
    }
  }
  // Lo que sigue: se desliza a la vez. Dentro de otra pieza, descuenta lo que ella se mueve.
  const corrimiento = new Map();
  for (const [clave, d] of despues) if (antes.has(clave)) corrimiento.set(d.el, antes.get(clave).top - d.top);
  for (const [clave, d] of despues) {
    if (!corrimiento.has(d.el) || !(seVe(d) || seVe(antes.get(clave)))) continue;
    let padre = d.el.parentElement;
    while (padre && padre !== raiz && !corrimiento.has(padre)) padre = padre.parentElement;
    const y = Math.round(corrimiento.get(d.el) - (corrimiento.get(padre) ?? 0));
    if (y) animaciones.push(d.el.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], opciones));
  }
  if (!animaciones.length) return;
  raiz.dataset.plegando = '';
  Promise.allSettled(animaciones.map((x) => x.finished)).then(() => {
    delete raiz.dataset.plegando;
    raiz.dispatchEvent(new Event(FIN_DE_PLIEGUE));
  });
}
