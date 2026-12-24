// Lo que cambia de lugar se desliza hasta él (22 dic 2026). Cuando una lista
// pierde, gana o reordena filas, las demás saltaban de golpe a su nueva
// posición. Técnica FLIP: se mide cada pieza antes y después del cambio, se
// dibuja donde estaba y se anima hasta donde queda.

export const DURACION_REACOMODO = 380;
// Pareja de principio a fin, como los mensajes del chat (deslizar-mensajes.js):
// --ease-out resuelve casi todo en los primeros 100 ms y no se alcanza a ver.
export const CURVA_REACOMODO = 'cubic-bezier(.22, .8, .26, 1)';
export const ATRIBUTO_PIEZA = 'data-pieza';

export function movimientoReducido() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

// Una pieza se reconoce por su clave (sigue siendo la misma si pasa a otro
// grupo y React la vuelve a crear) o, sin clave, por su elemento.
const identidad = (el) => el.getAttribute(ATRIBUTO_PIEZA) || el;

export function medirPiezas(raiz, selector) {
  const medidas = new Map();
  for (const el of raiz?.querySelectorAll?.(selector) ?? []) {
    if (el.closest('[data-plegandose]')) continue;
    const { left, top, width, height } = el.getBoundingClientRect();
    if (width || height) medidas.set(identidad(el), { el, padre: el.parentElement, left, top, width, height });
  }
  return medidas;
}

// Más que esto hacia un lado es otra columna: cruzarla recortaría la fila en el
// borde de cada caja.
const OTRA_COLUMNA = 80;
// Una fila que crece más que esto se abrió (por ejemplo, para editarla).
const SE_ABRIO = 40;

// Qué hace cada pieza: deslizarse {x, y}, o llegar si no estaba, si viene de
// otra columna o si se abrió. Una pieza dentro de otra descuenta lo que ya la
// mueve su contenedor.
export function planDeReacomodo(antes, despues, { alto = Infinity } = {}) {
  const plan = [];
  const corrimiento = new Map();
  for (const [clave, d] of despues) {
    const a = antes.get(clave);
    const sigue = a && Math.abs(a.left - d.left) < OTRA_COLUMNA;
    corrimiento.set(d.el, sigue ? { x: a.left - d.left, y: a.top - d.top } : null);
  }
  const contenedores = new Set();
  for (const { el } of despues.values()) {
    for (let p = el.parentElement; p; p = p.parentElement) if (corrimiento.has(p)) contenedores.add(p);
  }
  for (const [clave, d] of despues) {
    const a = antes.get(clave);
    if (a && !contenedores.has(d.el) && d.height - a.height > SE_ABRIO) corrimiento.set(d.el, null);
  }
  for (const [clave, d] of despues) {
    let padre = d.el.parentElement;
    while (padre && !corrimiento.has(padre)) padre = padre.parentElement;
    const propio = corrimiento.get(d.el);
    const delPadre = padre ? corrimiento.get(padre) : { x: 0, y: 0 };
    // Dentro de algo que está llegando, llega con él.
    if (!delPadre) continue;
    const seVeia = (antes.get(clave)?.top ?? d.top) < alto && (antes.get(clave) ?? d).top + (antes.get(clave) ?? d).height > 0;
    const seVe = d.top < alto && d.top + d.height > 0;
    if (!seVeia && !seVe) continue;
    if (!propio) { plan.push({ el: d.el, llega: true }); continue; }
    const x = Math.round(propio.x - delPadre.x);
    const y = Math.round(propio.y - delPadre.y);
    if (x || y) plan.push({ el: d.el, x, y });
  }
  return plan;
}

const enCurso = new WeakMap();

export function detenerPiezas(raiz, selector) {
  for (const el of raiz?.querySelectorAll?.(selector) ?? []) {
    enCurso.get(el)?.cancel();
    enCurso.delete(el);
  }
}

export function reacomodar(raiz, selector, antes) {
  if (!raiz || !antes?.size || movimientoReducido()) return;
  // Lo que venía moviéndose se midió donde se veía; ahora se mide sin eso.
  detenerPiezas(raiz, selector);
  const plan = planDeReacomodo(antes, medirPiezas(raiz, selector), { alto: globalThis.innerHeight });
  for (const { el, x, y, llega } of plan) {
    // Lo recién agregado ya trae su propia entrada (movimiento.css).
    if (typeof el.animate !== 'function' || (llega && el.hasAttribute('data-recien-agregado'))) continue;
    const animacion = el.animate(
      llega
        // Espera a que las demás le abran lugar, para no encimarse con ellas.
        ? [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 0, offset: 0.6 }, { opacity: 1, transform: 'none' }]
        : [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
      { duration: DURACION_REACOMODO, easing: CURVA_REACOMODO },
    );
    enCurso.set(el, animacion);
  }
}
