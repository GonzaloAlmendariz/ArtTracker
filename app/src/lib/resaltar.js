// Marca lo buscado dentro de un texto ya dibujado, sin tocarlo: CSS Custom
// Highlight (::highlight(buscado)). Donde no existe, no se marca nada.
import { llano } from './buscar.js';

// Dónde está cada palabra o frase dentro de `raiz`. Con `dentro`, solo en lo que
// está bajo ese selector.
export function rangosDe(raiz, buscadas, dentro = null) {
  const rangos = [];
  if (!raiz || !buscadas.length) return rangos;
  const nodos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  while (nodos.nextNode()) {
    const nodo = nodos.currentNode;
    const texto = llano(nodo.data);
    if (texto.length !== nodo.data.length || (dentro && !nodo.parentElement.closest(dentro))) continue;
    for (const buscada of buscadas) {
      for (let i = texto.indexOf(buscada); i >= 0; i = texto.indexOf(buscada, i + buscada.length)) {
        const rango = document.createRange();
        rango.setStart(nodo, i);
        rango.setEnd(nodo, i + buscada.length);
        rangos.push(rango);
      }
    }
  }
  return rangos;
}

export function resaltar(rangos) {
  const marcas = globalThis.CSS?.highlights;
  if (!marcas) return;
  if (rangos.length) marcas.set('buscado', new globalThis.Highlight(...rangos)); else marcas.delete('buscado');
}
