// Una lista vuelve como estaba (H12, 23 dic): lo que se abrió, el día elegido y
// la fila que se tocó. Se guarda al salir por una fila y se lee solo al volver
// (con «Volver a…» o con el atrás del navegador); entrar por el menú empieza de
// cero. La altura la repone app/ir-a.jsx.
const CLAVE = (lista) => `arttracker:lista:${lista}`;

export function guardarLista(lista, estado, almacen = globalThis.sessionStorage) {
  try { almacen?.setItem(CLAVE(lista), JSON.stringify(estado)); } catch { /* sin sesión: se pierde el recuerdo */ }
}

export function leerLista(lista, { volviendo }, almacen = globalThis.sessionStorage) {
  try {
    const estado = volviendo ? JSON.parse(almacen?.getItem(CLAVE(lista)) ?? 'null') : null;
    return estado && typeof estado === 'object' && !Array.isArray(estado) ? estado : {};
  } catch {
    return {};
  }
}
