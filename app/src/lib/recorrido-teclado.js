// Una lista se recorre con las flechas y es una sola parada de Tab: la fila
// donde se quedó. Las otras se saltan. Sin React, para probarlo con un DOM mínimo.

const CAMPOS = 'input, textarea, select, [contenteditable="true"], [role="combobox"]';
const ENFOCABLES = 'button, a[href], [tabindex]';

export const seEstaEscribiendo = (destino) => Boolean(destino?.closest?.(CAMPOS));

// A qué fila se va. Los extremos se quedan donde están.
export function filaSiguiente(tecla, actual, cuantas) {
  if (!cuantas) return -1;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return cuantas - 1;
  if (tecla !== 'ArrowDown' && tecla !== 'ArrowUp') return -1;
  if (actual < 0) return tecla === 'ArrowDown' ? 0 : cuantas - 1;
  return Math.min(cuantas - 1, Math.max(0, actual + (tecla === 'ArrowDown' ? 1 : -1)));
}

// Derecha abre e izquierda cierra. Si ya está así, no hay nada que tocar.
export function pideAlternar(tecla, abierta) {
  if (abierta === null) return false;
  return (tecla === 'ArrowRight' && !abierta) || (tecla === 'ArrowLeft' && abierta);
}

// Una tecla suelta ("H", "N"…) solo cuenta fuera de los campos, sin otra tecla
// apretada y sin un diálogo o un menú encima.
export function teclaSuelta(event, documento = globalThis.document) {
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return null;
  if (seEstaEscribiendo(event.target)) return null;
  // En unas pestañas o unas opciones, las flechas ya eligen.
  if (event.key?.startsWith('Arrow') && event.target?.closest?.('[role="tablist"], [role="radiogroup"], [role="slider"]')) return null;
  const encima = [...(documento?.querySelectorAll?.('dialog[open], [role="dialog"], [role="menu"], [role="listbox"]') ?? [])]
    .some((el) => (el.getClientRects?.().length ?? 1) > 0);
  if (encima) return null;
  return event.key?.length === 1 ? event.key.toLowerCase() : event.key;
}

const principalDe = (fila, principales) => {
  for (const selector of principales) {
    const el = fila.querySelector(selector);
    if (el) return el;
  }
  return null;
};

// Las filas que se pueden recorrer: las que tienen dónde poner el foco.
export function filasDe(raiz, { filas, principales }) {
  if (!raiz) return [];
  return [...raiz.querySelectorAll(filas)]
    .map((fila) => ({ fila, principal: principalDe(fila, principales) }))
    .filter(({ principal }) => principal);
}

// Deja una sola parada de Tab. En la fila actual siguen a mano sus otros
// botones, salvo los que ya hacen las flechas (`conFlechas`).
export function dejarUnaParada(raiz, opciones, actual) {
  const lista = filasDe(raiz, opciones);
  const elegida = lista.find(({ fila }) => fila === actual) ?? lista[0];
  for (const { fila, principal } of lista) {
    for (const el of fila.querySelectorAll(ENFOCABLES)) {
      const esParada = fila === elegida.fila
        && (el === principal || !(opciones.conFlechas && el.matches(opciones.conFlechas)));
      const valor = esParada ? 0 : -1;
      if (el.tabIndex !== valor) el.tabIndex = valor;
    }
  }
  return elegida?.fila ?? null;
}
