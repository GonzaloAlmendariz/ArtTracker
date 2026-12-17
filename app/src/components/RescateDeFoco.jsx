// Monta lib/rescate-foco.js sobre toda la app (ver ahí el porqué).
import { useEffect } from 'react';
import { destinoDeRescate, recordar } from '../lib/rescate-foco.js';

export default function RescateDeFoco() {
  useEffect(() => {
    let recuerdo = null;
    let cuadro = 0;
    const alEnfocar = (evento) => {
      const nuevo = recordar(evento.target);
      if (nuevo) recuerdo = nuevo;
    };
    const revisar = () => {
      cuadro = 0;
      const destino = destinoDeRescate(recuerdo, document.activeElement, document.body, document.getElementById('contenido'));
      if (!destino) return;
      recuerdo = null;
      destino.focus({ preventScroll: true });
    };
    const observador = new MutationObserver(() => { if (!cuadro) cuadro = window.requestAnimationFrame(revisar); });
    document.addEventListener('focusin', alEnfocar);
    observador.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('focusin', alEnfocar);
      observador.disconnect();
      if (cuadro) window.cancelAnimationFrame(cuadro);
    };
  }, []);
  return null;
}
