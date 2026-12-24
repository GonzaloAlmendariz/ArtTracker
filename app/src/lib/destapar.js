// La hoja que sube desde abajo cubre desde `borde`: se baja la página lo justo
// para que `el` quede encima.
const MARGEN = 12;

function bajadas(el, borde) {
  let falta = el ? el.getBoundingClientRect().bottom + MARGEN - borde : 0;
  const pasos = [];
  for (let padre = el?.parentElement; padre && falta > 0; padre = padre.parentElement) {
    const queda = padre.scrollHeight - padre.clientHeight - padre.scrollTop;
    if (queda <= 0 || !/auto|scroll/.test(getComputedStyle(padre).overflowY)) continue;
    pasos.push({ padre, baja: Math.min(falta, queda) });
    falta -= queda;
  }
  return { pasos, falta: Math.max(0, falta) };
}

// Lo que no alcanza a bajar porque la página se acaba antes.
export const loQueFalta = (el, borde) => bajadas(el, borde).falta;

// Lo que le sobra a la página por debajo de `el`, su último elemento: hasta que
// no se llene, agregarle alto no la deja bajar. Hay listas que se desplazan
// dentro de otras, y el hueco puede estar en cualquiera.
export function loQueSobra(el) {
  let sobra = 0;
  for (let padre = el?.parentElement; padre; padre = padre.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(padre).overflowY)) continue;
    sobra = Math.max(sobra, padre.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom);
  }
  return sobra;
}

export function destapar(el, borde) {
  for (const { padre, baja } of bajadas(el, borde).pasos) padre.scrollBy({ top: baja, behavior: 'smooth' });
}
