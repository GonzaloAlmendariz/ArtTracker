// La sugerencia que se acepta viaja hasta su lugar en el texto y ahí queda como
// cápsula; la que se descarta se encoge donde estaba. Se mueve una copia suelta
// sobre la página, porque al aceptar la barra ya volvió a sus botones.
import { movimientoReducido } from '../../lib/reacomodo.js';

const DURACION = 240;

function copiaSuelta(el) {
  if (!el || movimientoReducido() || typeof el.animate !== 'function') return null;
  const r = el.getBoundingClientRect();
  const copia = el.cloneNode(true);
  copia.querySelector('kbd')?.remove();
  copia.setAttribute('aria-hidden', 'true');
  copia.tabIndex = -1;
  copia.classList.add('chat-ofrecida-viaja');
  Object.assign(copia.style, { left: `${r.left}px`, top: `${r.top}px`, height: `${r.height}px` });
  return { copia, r };
}

function animar(copia, cuadros, opciones, alFinal) {
  document.body.append(copia);
  const fin = () => { copia.remove(); alFinal?.(); };
  const a = copia.animate(cuadros, { fill: 'forwards', ...opciones });
  a.onfinish = fin;
  a.oncancel = fin;
}

// Se llama antes de cambiar el texto. Devuelve la función que, con la cápsula ya
// dibujada, hace el viaje.
export function prepararViaje(el) {
  const suelta = copiaSuelta(el);
  if (!suelta) return () => {};
  return (capsula) => {
    if (!capsula) return;
    const { copia, r } = suelta;
    const d = capsula.getClientRects()[0];
    if (!d) return;
    capsula.style.opacity = '0';
    const texto = copia.querySelector('span:not(.chat-iniciales)');
    document.body.append(copia);
    const t = texto?.getBoundingClientRect() ?? r;
    const x = Math.round(d.left - t.left);
    const y = Math.round(d.top + d.height / 2 - (r.top + r.height / 2));
    animar(copia, [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px)` }],
      { duration: DURACION, easing: 'cubic-bezier(.22, .8, .26, 1)' }, () => { capsula.style.opacity = ''; });
  };
}

export function encoger(el) {
  const suelta = copiaSuelta(el);
  if (suelta) animar(suelta.copia, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 160, easing: 'ease-in' });
}
