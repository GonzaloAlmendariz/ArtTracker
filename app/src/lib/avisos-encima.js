// Los avisos entran a la capa de arriba al abrir la app, así que una hoja que
// se abre después los tapa: el aviso con "Deshacer" salía detrás y no se veía.
// Mientras la hoja está abierta, cada aviso nuevo pasa al frente. Los que ya
// estaban esperan escondidos hasta que se cierre, para no tapar sus botones.
const AVISO = '[data-toast-id]';

export function avisosEncima(doc = document) {
  const zona = doc.querySelector(AVISO)?.closest('[popover]') ?? doc.querySelector('[popover][aria-label="Avisos"]');
  if (!zona?.showPopover) return () => {};
  const previos = new Set(zona.querySelectorAll(AVISO));
  const observador = new MutationObserver((cambios) => {
    const nuevo = cambios.some((c) => [...c.addedNodes].some((n) => n.matches?.(AVISO) || n.querySelector?.(AVISO)));
    // Con una ventana modal abierta, lo de afuera no se puede tocar.
    if (!nuevo || doc.querySelector('dialog[open]')) return;
    for (const aviso of previos) aviso.dataset.detras = '';
    if (zona.matches(':popover-open')) zona.hidePopover();
    zona.showPopover();
  });
  observador.observe(zona, { childList: true, subtree: true });
  return () => {
    observador.disconnect();
    for (const aviso of previos) delete aviso.dataset.detras;
  };
}

// Con una ventana modal abierta, lo de afuera queda debajo y no se puede tocar:
// "Poner al día" marca algo como hecho, sigue abierta y su "Deshacer" no se
// veía. El aviso se copia dentro de la ventana, y tocar la copia toca el
// original. Se copia en vez de moverlo para no quitarle a React su elemento.
export function avisosEnVentana(doc = document) {
  const zona = doc.querySelector('[role="region"][popover]:is([aria-label="Avisos"], [aria-label="Notifications"])');
  if (!zona) return () => {};
  const copias = new Map();
  const quitar = (aviso) => { copias.get(aviso)?.remove(); copias.delete(aviso); };
  const copiar = (aviso, ventana) => {
    const copia = zona.cloneNode(false);
    copia.append(aviso.cloneNode(true));
    // Tocar el aviso no cuenta como tocar fuera de la ventana, que la cierra.
    for (const tipo of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'touchstart', 'touchend']) copia.addEventListener(tipo, (e) => e.stopPropagation());
    copia.addEventListener('click', (e) => {
      e.stopPropagation();
      const boton = e.target.closest('button');
      const i = [...copia.querySelectorAll('button')].indexOf(boton);
      if (i < 0) return;
      const original = aviso.querySelectorAll('button')[i];
      quitar(aviso);
      original?.click();
    });
    ventana.append(copia);
    copia.showPopover?.();
    copias.set(aviso, copia);
  };
  const observador = new MutationObserver((cambios) => {
    for (const aviso of [...copias.keys()]) if (!aviso.isConnected) quitar(aviso);
    const ventana = [...doc.querySelectorAll('dialog[open]')].filter((d) => d.matches(':modal')).at(-1);
    if (!ventana) return;
    for (const cambio of cambios) {
      for (const nodo of cambio.addedNodes) if (nodo.matches?.(AVISO) && nodo.isConnected && !copias.has(nodo)) copiar(nodo, ventana);
    }
  });
  observador.observe(zona, { childList: true });
  return () => { observador.disconnect(); for (const aviso of [...copias.keys()]) quitar(aviso); };
}
