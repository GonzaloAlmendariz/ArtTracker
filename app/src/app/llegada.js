// Señal al llegar (R2): cuando un enlace contextual lleva a un elemento
// concreto (irA(ruta, { destacar: { tipo, id, nombre } })), al llegar ese
// elemento se centra, toma el foco y «levita» un momento para que se sepa de
// qué se hablaba. Los elementos señalables llevan data-destacable="tipo:id".
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Igual a la animación: calc(var(--mov-lento) * 4) = 1200 ms (antes 3,36 s;
// la investigación de detalle pidió ≤ 1,2–1,3 s). La marca se
// quita al terminar la animación (sin corte), con este tope de respaldo.
export const DURACION_LLEGADA_MS = 1200;
const ESPERA_MAXIMA_MS = 3000;

export const selectorDestacable = ({ tipo, id }) => `[data-destacable="${CSS.escape(`${tipo}:${id}`)}"]`;

// El elemento visible (una misma macro puede estar en el Gantt y en su
// inspector; se prefiere el primero que se ve).
function buscar(destacar) {
  const candidatos = [...document.querySelectorAll(`.app-main ${selectorDestacable(destacar)}`)];
  return candidatos.find((el) => (el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null)) ?? null;
}

function anunciar(texto) {
  let region = document.getElementById('llegada-anuncio');
  if (!region) {
    region = document.createElement('div');
    region.id = 'llegada-anuncio';
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.appendChild(region);
  }
  region.textContent = '';
  requestAnimationFrame(() => { region.textContent = texto; });
}

// Señales en curso: un mismo destino puede pedirse dos veces al llegar (la
// dirección y el estado de la navegación); la segunda no la reinicia.
const enCurso = new WeakSet();

export function senalar(el, { nombre } = {}) {
  const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reducido ? 'auto' : 'smooth' });
  if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  if (enCurso.has(el)) return;
  enCurso.add(el);
  el.setAttribute('data-llegada', '');
  let quitado = false;
  const quitar = () => {
    if (quitado) return;
    quitado = true;
    enCurso.delete(el);
    el.removeAttribute('data-llegada');
    el.removeEventListener('animationend', alTerminar);
  };
  const alTerminar = (event) => { if (event.target === el && event.animationName === 'llegada-levita') quitar(); };
  el.addEventListener('animationend', alTerminar);
  // Con movimiento reducido no hay animación: el tinte dura lo mismo.
  window.setTimeout(quitar, DURACION_LLEGADA_MS + 200);
  if (nombre) anunciar(`Aquí: ${nombre}`);
}

// En el Shell.
export function useLlegada({ avisar } = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const destacar = location.state?.destacar;
    if (!destacar?.tipo || !destacar?.id) return undefined;
    let terminado = false;
    let observador = null;
    const limpiarEstado = () => {
      const { destacar: _usado, ...resto } = location.state ?? {};
      navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { replace: true, state: resto });
    };
    const intentar = () => {
      if (terminado) return;
      const el = buscar(destacar);
      if (!el) return;
      terminado = true;
      observador?.disconnect();
      // Un cuadro después: que el destino termine de abrir lo que haga falta.
      requestAnimationFrame(() => senalar(el, destacar));
      limpiarEstado();
    };
    observador = new MutationObserver(intentar);
    observador.observe(document.querySelector('.app-main') ?? document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-destacable', 'hidden', 'class'] });
    intentar();
    const tope = window.setTimeout(() => {
      if (terminado) return;
      terminado = true;
      observador.disconnect();
      avisar?.(destacar.nombre ? `No encontré «${destacar.nombre}» en esta vista.` : 'No encontré el elemento en esta vista.');
      limpiarEstado();
    }, ESPERA_MAXIMA_MS);
    return () => { terminado = true; observador?.disconnect(); window.clearTimeout(tope); };
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps
}
