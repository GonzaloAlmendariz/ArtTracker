// Al llegar un mensaje, los anteriores suben con fluidez en vez de saltar
// (18 dic 2026, «que suba ese mensaje arriba y los otros vayan más arriba: lo
// que diferencia a un servicio de mensajería normal de uno elegante»).
//
// Técnica FLIP: la lista ya quedó pegada al fondo con el mensaje nuevo; cada
// fila visible se dibuja primero donde estaba (desplazada hacia abajo lo que
// ocupa lo nuevo) y se anima hasta su lugar. El globo nuevo trae además su
// propia entrada (movimiento.css, globo-sube).

export const DURACION_DESLIZAR = 520;
// Más pareja que --ease-out (que resuelve casi todo en los primeros 100 ms y
// no se alcanza a ver): el desplazamiento se nota de principio a fin.
export const CURVA_DESLIZAR = 'cubic-bezier(.22, .8, .26, 1)';

// Cuánto subió lo anterior: el hueco entre el último mensaje que ya estaba y
// el final de la lista creció justo lo que ocupa lo nuevo.
export function desplazamiento(huecoAntes, huecoAhora, alto) {
  const d = Math.round(huecoAhora - huecoAntes);
  if (!(d > 0) || !(alto > 0) || d >= alto) return 0;
  return d;
}

export function hueco(lista, fin, clave) {
  if (!lista || !fin || clave == null) return null;
  const valor = globalThis.CSS?.escape ? CSS.escape(String(clave)) : String(clave).replace(/["\\]/g, '\\$&');
  const ancla = lista.querySelector(`[data-clave="${valor}"]`);
  if (!ancla) return null;
  return fin.getBoundingClientRect().top - ancla.getBoundingClientRect().bottom;
}

// Cuánto falta para llegar al final. Mientras las filas se deslizan, `scrollHeight`
// cuenta también lo que están corridas: parecía que alguien había subido a leer y
// los mensajes siguientes quedaban debajo, sin verse (25 dic 2026). `offsetTop` no
// cuenta el desplazamiento.
export function faltaParaElFinal(lista, fin) {
  if (!fin) return lista.scrollHeight - lista.scrollTop - lista.clientHeight;
  const desde = fin.offsetParent === lista ? 0 : lista.offsetTop + lista.clientTop;
  const alto = fin.offsetTop - desde + fin.offsetHeight + (parseFloat(globalThis.getComputedStyle?.(lista).paddingBottom) || 0);
  return Math.max(0, Math.round(alto - lista.scrollTop - lista.clientHeight));
}

export function deslizar(lista, d) {
  if (!lista || !(d > 0)) return;
  const caja = lista.getBoundingClientRect();
  for (const fila of lista.children) {
    if (typeof fila.animate !== 'function') continue;
    const r = fila.getBoundingClientRect();
    // Solo las que se ven (o entran a verse al subir): una lista larga no se anima entera.
    if (r.bottom + d < caja.top || r.top > caja.bottom) continue;
    // Si llega otro mensaje antes de que termine el deslizamiento anterior,
    // se parte de donde la fila se ve ahora (lo que le faltaba más lo nuevo),
    // para que no dé un salto al reiniciar.
    const enCurso = desplazamientoEnCurso(fila);
    for (const a of animaciones.get(fila) ?? []) a.cancel();
    const animacion = fila.animate(
      [{ transform: `translateY(${d + enCurso}px)` }, { transform: 'none' }],
      { duration: DURACION_DESLIZAR, easing: CURVA_DESLIZAR },
    );
    animaciones.set(fila, [animacion]);
  }
}

const animaciones = new WeakMap();

function desplazamientoEnCurso(fila) {
  if (!animaciones.get(fila)?.some((a) => a.playState === 'running')) return 0;
  const transform = getComputedStyle(fila).transform;
  if (!transform || transform === 'none' || typeof DOMMatrixReadOnly !== 'function') return 0;
  return new DOMMatrixReadOnly(transform).m42 || 0;
}
