// Los diálogos se cierran con la misma animación con que abren (18 dic 2026,
// pasada de pulido: «que todo se vea así de pulido»).
//
// Astryx anima la entrada del diálogo desde el botón que lo abrió
// (--dialog-dir-x/-y, enterDirectional) pero al cerrar lo quita de golpe, y
// muchos diálogos de la app además se desmontan al cerrarse. No hay manera de
// animar con CSS algo que ya no está en la capa superior (ni en el DOM), así
// que, igual que con los globos en Safari (salida-globos.js), en su lugar
// queda una copia inerte con el mismo aspecto, que hace el camino de vuelta
// hacia el botón y se borra al terminar. El diálogo real se cierra como
// siempre: foco, estado y lectores de pantalla no cambian.

const SELECTOR = 'dialog.astryx-dialog:not(.dialogo-saliente)';
const ESPERA_MAXIMA = 700; // por si `animationend` no llega

// Lo último que se supo de cada diálogo abierto: al cerrarse ya no se puede
// medir (display:none o fuera del documento).
const vistos = new WeakMap();

// Con movimiento reducido también sale, pero solo con un fundido (CSS).
export function debeAnimarse(datos) {
  return Boolean(datos?.rect && datos.rect.width > 0 && datos.rect.height > 0);
}

function medir(dialogo) {
  if (!dialogo.open || dialogo.hasAttribute('data-sin-salida')) return;
  const rect = dialogo.getBoundingClientRect();
  if (!rect.width) return;
  const fondo = getComputedStyle(dialogo, '::backdrop');
  const estilo = getComputedStyle(dialogo);
  vistos.set(dialogo, {
    rect,
    modal: dialogo.matches(':modal'),
    fondo: fondo.backgroundColor,
    filtro: fondo.backdropFilter,
    // Lo que da `:modal` (la hoja inferior del teléfono) y la copia no tendría.
    radio: estilo.borderRadius,
    dirX: estilo.getPropertyValue('--dialog-dir-x') || '0px',
    dirY: estilo.getPropertyValue('--dialog-dir-y') || '16px',
    contenedor: dialogo.closest('[data-astryx-theme]') ?? dialogo.parentElement,
  });
}

function copiarValores(origen, copia) {
  const a = origen.querySelectorAll('input, textarea, select');
  const b = copia.querySelectorAll('input, textarea, select');
  a.forEach((campo, i) => {
    const otro = b[i];
    if (!otro) return;
    if (campo.type === 'checkbox' || campo.type === 'radio') otro.checked = campo.checked;
    else otro.value = campo.value;
  });
}

function borrarAlTerminar(nodo) {
  let hecho = false;
  const borrar = () => { if (!hecho) { hecho = true; nodo.remove(); } };
  nodo.addEventListener('animationend', (e) => { if (e.target === nodo) borrar(); });
  globalThis.setTimeout(borrar, ESPERA_MAXIMA);
}

function despedir(dialogo) {
  const datos = vistos.get(dialogo);
  vistos.delete(dialogo);
  if (!debeAnimarse(datos)) return;
  const contenedor = datos.contenedor?.isConnected ? datos.contenedor : document.body;

  if (datos.modal) {
    const fondo = document.createElement('div');
    fondo.className = 'dialogo-saliente-fondo';
    fondo.setAttribute('aria-hidden', 'true');
    fondo.style.backgroundColor = datos.fondo;
    if (datos.filtro && datos.filtro !== 'none') fondo.style.backdropFilter = datos.filtro;
    contenedor.append(fondo);
    borrarAlTerminar(fondo);
  }

  const copia = dialogo.cloneNode(true);
  copiarValores(dialogo, copia);
  copia.removeAttribute('id');
  copia.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  copia.setAttribute('open', '');
  copia.setAttribute('aria-hidden', 'true');
  copia.inert = true;
  copia.classList.add('dialogo-saliente');
  const { rect } = datos;
  Object.assign(copia.style, {
    position: 'fixed',
    inset: 'auto',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    maxWidth: 'none',
    maxHeight: 'none',
    margin: '0',
    overflow: 'hidden',
    borderRadius: datos.radio,
    zIndex: '2147483001',
  });
  copia.style.setProperty('display', 'flex', 'important');
  copia.style.setProperty('--dialog-dir-x', datos.dirX);
  copia.style.setProperty('--dialog-dir-y', datos.dirY);
  contenedor.append(copia);
  borrarAlTerminar(copia);
}

function dialogosEn(nodo) {
  if (!(nodo instanceof Element)) return [];
  const propios = nodo.matches(SELECTOR) ? [nodo] : [];
  return [...propios, ...nodo.querySelectorAll(SELECTOR)];
}

let instalado = false;
export function instalarSalidaDeDialogos() {
  if (instalado || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  instalado = true;
  const tamanos = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entradas) => {
    for (const e of entradas) medir(e.target);
  });
  const observador = new MutationObserver((cambios) => {
    for (const c of cambios) {
      if (c.type === 'attributes') {
        const d = c.target;
        if (!d.matches?.(SELECTOR)) continue;
        if (d.open) { medir(d); tamanos?.observe(d); } else if (vistos.has(d)) { tamanos?.unobserve(d); despedir(d); }
        continue;
      }
      for (const nodo of c.addedNodes) for (const d of dialogosEn(nodo)) if (d.open) { medir(d); tamanos?.observe(d); }
      // Se desmontó abierto (el componente dejó de dibujarlo): también sale.
      for (const nodo of c.removedNodes) for (const d of dialogosEn(nodo)) if (vistos.has(d)) { tamanos?.unobserve(d); despedir(d); }
    }
  });
  // La caja se mide sin la animación de entrada encima (escala .95): al
  // terminar esa animación y al cambiar el tamaño de la ventana.
  document.addEventListener('animationend', (e) => { if (e.target.matches?.(SELECTOR)) medir(e.target); }, true);
  globalThis.addEventListener?.('resize', () => document.querySelectorAll(`${SELECTOR}[open]`).forEach(medir));
  observador.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
}
