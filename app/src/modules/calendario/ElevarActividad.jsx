// Una actividad que cruza semanas se dibuja en un tramo por semana. Al pasar el
// puntero por uno se elevan todos, para que se lea como una sola. Vive aparte y
// marca los tramos directo, para no redibujar el calendario con cada movimiento.
import { useEffect } from 'react';

export default function ElevarActividad({ raiz }) {
  useEffect(() => {
    const lienzo = document.querySelector(raiz);
    if (!lienzo) return undefined;
    let elevada = null;
    const elevar = (id) => {
      if (id === elevada) return;
      elevada = id;
      for (const el of lienzo.querySelectorAll('[data-event-id]')) {
        if (id && el.dataset.eventId === id) el.dataset.elevada = '';
        else delete el.dataset.elevada;
      }
    };
    // Al dedo no hay puntero encima: tocar abre el detalle, sin dejar nada elevado.
    const alPasar = (e) => elevar(e.pointerType === 'touch' ? null : e.target.closest?.('[data-event-id]')?.dataset.eventId ?? null);
    const alSalir = () => elevar(null);
    lienzo.addEventListener('pointerover', alPasar);
    lienzo.addEventListener('pointerleave', alSalir);
    return () => {
      lienzo.removeEventListener('pointerover', alPasar);
      lienzo.removeEventListener('pointerleave', alSalir);
      elevar(null);
    };
  }, [raiz]);
  return null;
}
