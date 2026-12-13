// Mide el espacio muerto de la app instalada del iPhone y lo deja en
// --hueco-inferior (ver lib/hueco-inferior.js). En Electron, en el navegador
// y en el escritorio vale 0 y no cambia nada.
import { altoDePantalla, hayVaiven, huecoInferior } from '../lib/hueco-inferior.js';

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
  // Se mide con window.innerHeight, nunca con la caja de lo fijo, y el
  // documento ya no se estira: las dos cosas hacían que la corrección se
  // persiguiera a sí misma (13 dic, parpadeo con la barra doble). Si aun así
  // el valor va y viene, se queda con la primera medida, la que se tomó sin
  // corrección, hasta que el teléfono gire.
  let actual = null;
  let cambios = [];
  let quieto = false;
  // Primera medida, tomada sin ninguna corrección puesta: es la que vale si
  // después el valor va y viene.
  let sinCorregir = null;
  const poner = (hueco) => {
    if (hueco === actual) return;
    actual = hueco;
    document.documentElement.style.setProperty('--hueco-inferior', `${hueco}px`);
  };
  const medir = () => {
    if (quieto) return;
    const instalada = window.navigator.standalone === true
      || (window.matchMedia?.('(display-mode: standalone)').matches ?? false);
    const horizontal = window.matchMedia?.('(orientation: landscape)').matches ?? false;
    const hueco = huecoInferior({
      instalada,
      pantallaAlto: altoDePantalla({ ancho: window.screen.width, alto: window.screen.height, horizontal }),
      ventanaAlto: window.innerHeight,
      margenSuperior: instalada ? margenSuperior() : 0,
    });
    if (sinCorregir === null) sinCorregir = hueco;
    if (hueco === actual) return;
    const ahora = Date.now();
    if (actual !== null) cambios = [...cambios, ahora];
    if (hayVaiven(cambios, ahora)) {
      // Antes se dejaba en 0 y volvía el espacio muerto bajo la barra (13 dic,
      // captura del dueño). Se queda con la medida sin corregir.
      quieto = true;
      poner(sinCorregir);
      return;
    }
    poner(hueco);
  };
  medir();
  // iOS puede corregir su ventana sin avisar con «resize» (al volver de
  // segundo plano, tras la carga): se vuelve a medir en esos momentos.
  window.addEventListener('resize', medir);
  window.visualViewport?.addEventListener('resize', medir);
  window.addEventListener('pageshow', medir);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) medir(); });
  window.addEventListener('orientationchange', () => {
    quieto = false;
    cambios = [];
    sinCorregir = null;
    setTimeout(medir, 300);
  });
  for (const ms of [250, 1000, 2500]) setTimeout(medir, ms);
}
