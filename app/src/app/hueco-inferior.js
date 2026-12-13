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

export function vigilarHuecoInferior() {
  if (typeof window === 'undefined' || !window.screen) return;
  const medir = () => {
    const instalada = window.navigator.standalone === true
      || (window.matchMedia?.('(display-mode: standalone)').matches ?? false);
    const horizontal = window.matchMedia?.('(orientation: landscape)').matches ?? false;
    const hueco = huecoInferior({
      instalada,
      pantallaAlto: altoDePantalla({ ancho: window.screen.width, alto: window.screen.height, horizontal }),
      ventanaAlto: window.innerHeight,
      margenSuperior: instalada ? margenSuperior() : 0,
    });
    document.documentElement.style.setProperty('--hueco-inferior', `${hueco}px`);
  };
  medir();
  window.addEventListener('resize', medir);
  window.addEventListener('orientationchange', () => setTimeout(medir, 300));
}
