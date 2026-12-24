// En el Día, deslizar de lado con el dedo pasa al siguiente o al anterior, y la
// marca de la tira lo acompaña. A medias, regresa. No dibuja nada.
import { useEffect, useRef } from 'react';

const BORDE = 24; // desde el borde, Safari vuelve a la página anterior
const HACIA_EL_LADO = 1.3;

export default function DeslizarDia({ raiz, onPasar }) {
  const pasar = useRef(onPasar);
  pasar.current = onPasar;
  useEffect(() => {
    const lienzo = document.querySelector(raiz);
    if (!lienzo) return undefined;
    let gesto = null;
    const pieza = () => lienzo.querySelector('.cal-dayview:not([data-saliente])');
    const correr = (px, suelta) => {
      const dia = pieza();
      const marca = document.querySelector('.cal-tira .cal-tira-dia.is-chosen');
      dia?.toggleAttribute('data-regresa', suelta);
      marca?.toggleAttribute('data-regresa', suelta);
      if (px) dia?.style.setProperty('--corrida', `${px}px`); else dia?.style.removeProperty('--corrida');
      const paso = marca ? -px / lienzo.clientWidth * marca.offsetWidth : 0;
      if (paso) marca.style.setProperty('--corrida', `${paso}px`); else marca?.style.removeProperty('--corrida');
    };
    const empezar = (e) => {
      const { clientX: x, clientY: y } = e.touches[0];
      gesto = e.touches.length === 1 && x >= BORDE && x <= window.innerWidth - BORDE && e.target.closest('.cal-dayview')
        ? { x, y, t: e.timeStamp, dx: 0, lado: null } : null;
    };
    const mover = (e) => {
      if (!gesto) return;
      if (e.touches.length > 1) { correr(0, true); gesto = null; return; }
      const dx = e.touches[0].clientX - gesto.x;
      const dy = e.touches[0].clientY - gesto.y;
      if (gesto.lado === null) {
        if (Math.hypot(dx, dy) < 8) return;
        gesto.lado = Math.abs(dx) > Math.abs(dy) * HACIA_EL_LADO;
        if (!gesto.lado) { gesto = null; return; }
      }
      if (e.cancelable) e.preventDefault();
      gesto.dx = dx;
      correr(dx, false);
    };
    const soltar = (e) => {
      if (!gesto?.lado) { gesto = null; return; }
      const { dx, t } = gesto;
      gesto = null;
      const rapido = Math.abs(dx) > 30 && Math.abs(dx) / Math.max(1, e.timeStamp - t) > 0.45;
      if (e.type === 'touchend' && (rapido || Math.abs(dx) > lienzo.clientWidth * 0.28)) {
        const marca = document.querySelector('.cal-tira .cal-tira-dia.is-chosen');
        marca?.style.removeProperty('--corrida');
        pasar.current(dx < 0 ? 1 : -1);
      } else correr(0, true);
    };
    lienzo.addEventListener('touchstart', empezar, { passive: true });
    lienzo.addEventListener('touchmove', mover, { passive: false });
    lienzo.addEventListener('touchend', soltar);
    lienzo.addEventListener('touchcancel', soltar);
    return () => {
      lienzo.removeEventListener('touchstart', empezar);
      lienzo.removeEventListener('touchmove', mover);
      lienzo.removeEventListener('touchend', soltar);
      lienzo.removeEventListener('touchcancel', soltar);
      correr(0, false);
    };
  }, [raiz]);
  return null;
}
