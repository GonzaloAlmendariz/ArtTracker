// Salida animada de los globos en Safari (iPhone, iPad y Mac).
//
// En Chromium la salida la hace solo el CSS (astryx-bridge.css: transición
// con `display`/`overlay` allow-discrete). WebKit no tiene `overlay`: al
// cerrarse, el globo deja la capa superior en el acto y no hay forma de
// animarlo con CSS. Aquí, justo antes de que se cierre (`beforetoggle`), se
// deja en su lugar una copia inerte con su mismo aspecto y posición, que sale
// con una animación (movimiento.css, .globo-saliente) y se borra al terminar.
// El globo real se cierra como siempre: foco, estado y lectores no cambian.

const ESPERA_MAXIMA = 500; // por si `animationend` no llega

export function necesitaCopia(soporta = globalThis.CSS?.supports?.bind(globalThis.CSS)) {
  return !(soporta?.('overlay', 'auto'));
}

// Los avisos (región de toasts) se van solos; los globos sin tamaño no se ven.
export function esGloboAnimable(el, rect) {
  if (!el || el.getAttribute?.('role') === 'region') return false;
  if (el.hasAttribute?.('data-sin-salida')) return false;
  return Boolean(rect && rect.width > 0 && rect.height > 0);
}

function quitarIds(nodo) {
  nodo.removeAttribute?.('id');
  nodo.querySelectorAll?.('[id]').forEach((n) => n.removeAttribute('id'));
}

function borrarAlTerminar(nodo) {
  let hecho = false;
  const borrar = () => { if (!hecho) { hecho = true; nodo.remove(); } };
  nodo.addEventListener('animationend', (e) => { if (e.target === nodo) borrar(); });
  globalThis.setTimeout(borrar, ESPERA_MAXIMA);
}

function alPorCerrar(evento) {
  if (evento.newState !== 'closed') return;
  const el = evento.target;
  if (!(el instanceof HTMLElement) || !el.isConnected) return;
  const rect = el.getBoundingClientRect();
  if (!esGloboAnimable(el, rect)) return;

  const calculado = getComputedStyle(el);
  const desde = calculado.getPropertyValue('--emergente-desde');
  const origen = calculado.transformOrigin;
  const copia = el.cloneNode(true);
  quitarIds(copia);
  copia.setAttribute('aria-hidden', 'true');
  copia.inert = true;
  copia.classList.add('globo-saliente');
  // Fuera de la capa superior: se fija donde estaba, por encima de todo.
  Object.assign(copia.style, {
    position: 'fixed',
    inset: 'auto',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    positionArea: 'none',
    positionAnchor: 'none',
    zIndex: '2147483000',
    transformOrigin: origen,
  });
  // Cerrado, un [popover] no se dibuja (estilo del navegador): se fuerza.
  copia.style.setProperty('display', 'block', 'important');
  // La dirección de salida venía de position-area, que la copia ya no tiene.
  if (desde) copia.style.setProperty('--emergente-desde', desde);
  const scroll = el.scrollTop;
  el.after(copia);
  if (scroll) copia.scrollTop = scroll;
  borrarAlTerminar(copia);

  // La hoja del teléfono lleva un fondo oscuro: también se aclara despacio.
  if (el.getAttribute('popover') === 'auto' && globalThis.matchMedia?.('(max-width: 767px)').matches) {
    const fondo = document.createElement('div');
    fondo.className = 'globo-saliente-fondo';
    fondo.setAttribute('aria-hidden', 'true');
    copia.before(fondo);
    borrarAlTerminar(fondo);
  }
}

let instalado = false;
export function instalarSalidaDeGlobos({ forzar = false } = {}) {
  if (instalado || typeof document === 'undefined') return;
  if (!forzar && !necesitaCopia()) return;
  instalado = true;
  // `beforetoggle` no burbujea: se escucha en la fase de captura.
  document.addEventListener('beforetoggle', alPorCerrar, true);
}
