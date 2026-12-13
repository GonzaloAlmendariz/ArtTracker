// Mide el espacio muerto de la app instalada del iPhone y lo deja en
// --hueco-inferior (ver lib/hueco-inferior.js). En Electron, en el navegador
// y en el escritorio vale 0 y no cambia nada.
import { altoDePantalla, huecoInferior } from '../lib/hueco-inferior.js';

function margenSuperior() {
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top, 0px);';
  document.body.appendChild(sonda);
  const valor = parseFloat(getComputedStyle(sonda).paddingTop) || 0;
  sonda.remove();
  return valor;
}

// Alto real de la caja de lo fijo (13 dic 2026): la barra se corría bajo el
// borde porque window.innerHeight a veces informa una ventana más baja que
// la que iOS de verdad usa para lo fijo. Lo que se corrige es lo fijo, así
// que se mide lo fijo: una sonda pegada arriba y abajo.
function altoDeLoFijo() {
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none;';
  document.body.appendChild(sonda);
  const alto = sonda.getBoundingClientRect().height;
  sonda.remove();
  return alto;
}

export function vigilarHuecoInferior() {
  if (typeof window === 'undefined' || !window.screen) return;
  const medir = () => {
    const instalada = window.navigator.standalone === true
      || (window.matchMedia?.('(display-mode: standalone)').matches ?? false);
    const horizontal = window.matchMedia?.('(orientation: landscape)').matches ?? false;
    const hueco = huecoInferior({
      instalada,
      pantallaAlto: altoDePantalla({ ancho: window.screen.width, alto: window.screen.height, horizontal }),
      ventanaAlto: instalada ? altoDeLoFijo() : window.innerHeight,
      margenSuperior: instalada ? margenSuperior() : 0,
    });
    document.documentElement.style.setProperty('--hueco-inferior', `${hueco}px`);
  };
  medir();
  // iOS puede corregir su ventana sin avisar con «resize» (al volver de
  // segundo plano, tras la carga): se vuelve a medir en esos momentos.
  window.addEventListener('resize', medir);
  window.visualViewport?.addEventListener('resize', medir);
  window.addEventListener('pageshow', medir);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) medir(); });
  window.addEventListener('orientationchange', () => setTimeout(medir, 300));
  for (const ms of [250, 1000, 2500]) setTimeout(medir, ms);
}
