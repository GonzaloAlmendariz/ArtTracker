// Las líneas que no son de la persona elegida se pliegan en su sitio y vuelven
// igual. Cada pieza lleva `data-de` con a quiénes pertenece; un proyecto sin
// ninguna línea a la vista se pliega entero.
import { useLayoutEffect, useRef } from 'react';
import { movimientoReducido } from '../../../lib/reacomodo.js';

const DURACION = 360;
const enCurso = new WeakMap();

function plegar(el, fuera, animar) {
  if (el.hasAttribute('data-fuera') === fuera) return;
  enCurso.get(el)?.cancel();
  const alto = () => { const s = getComputedStyle(el); return { height: `${el.offsetHeight}px`, paddingTop: s.paddingTop, paddingBottom: s.paddingBottom, marginTop: s.marginTop, marginBottom: s.marginBottom, opacity: 1 }; };
  const nada = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0 };
  if (!animar) { el.toggleAttribute('data-fuera', fuera); return; }
  const de = fuera ? alto() : nada;
  if (!fuera) el.removeAttribute('data-fuera');
  const a = fuera ? nada : alto();
  if (fuera) el.setAttribute('data-fuera', '');
  // Mientras se pliega sigue a la vista: lo quita al terminar.
  el.setAttribute('data-plegando', '');
  const paso = el.animate([{ ...de, overflow: 'clip' }, { ...a, overflow: 'clip' }], { duration: DURACION, easing: 'cubic-bezier(.4, 0, .2, 1)' });
  enCurso.set(el, paso);
  const fin = () => { if (enCurso.get(el) !== paso) return; enCurso.delete(el); el.removeAttribute('data-plegando'); };
  paso.onfinish = fin;
  paso.oncancel = fin;
}

export function usePlegado(raiz, solo) {
  const antes = useRef(solo);
  useLayoutEffect(() => {
    if (!raiz.current) return;
    const animar = antes.current !== solo && !movimientoReducido();
    antes.current = solo;
    const es = (el) => !solo || (el.dataset.de ?? '').split(' ').includes(solo);
    for (const proyecto of raiz.current.querySelectorAll('.dia-proyecto, .dia-equipo')) {
      const lineas = [...proyecto.querySelectorAll('.lin, .dia-equipo-nota')];
      const fuera = !lineas.some(es);
      const estaba = proyecto.hasAttribute('data-fuera');
      // Dentro de un proyecto que se pliega entero nada se mueve aparte.
      for (const linea of lineas) plegar(linea, fuera ? linea.hasAttribute('data-fuera') : !es(linea), animar && !estaba);
      plegar(proyecto, fuera, animar);
    }
  });
}
