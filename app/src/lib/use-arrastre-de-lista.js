// Ordenar una lista con el mouse, con el dedo o con las flechas: se reacomoda
// mientras se arrastra y el orden se guarda al soltar. Cada fila lleva su id en
// `data-<dato>`. Lo usan los pasos y las micros de una macro.
import { useState } from 'react';
import { mitadDeFila, reordenar } from './orden-arrastre.js';

export function useArrastreDeLista({ listaRef, ids, dato, onOrdenar }) {
  const [arrastre, setArrastre] = useState(null); // { id, orden }
  const mover = (id, salto) => {
    const destino = ids[ids.indexOf(id) + salto];
    if (destino) onOrdenar(reordenar(ids, id, destino, salto < 0 ? 'antes' : 'despues'), id);
  };
  const agarrar = (evento, id) => {
    if (evento.button > 0 || ids.length < 2) return;
    const agarre = evento.currentTarget;
    const puntero = evento.pointerId;
    let orden = ids;
    const mueve = (e) => {
      if (e.pointerId !== puntero) return;
      const fila = [...(listaRef.current?.querySelectorAll(`[data-${dato}]`) ?? [])].find((li) => {
        const { top, bottom } = li.getBoundingClientRect();
        return e.clientY >= top && e.clientY <= bottom;
      });
      if (!fila || fila.dataset[dato] === id) return;
      orden = reordenar(orden, id, fila.dataset[dato], mitadDeFila(e.clientY, fila.getBoundingClientRect()));
      setArrastre({ id, orden });
    };
    const termina = (e) => {
      if (e.pointerId !== puntero) return;
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', termina);
      window.removeEventListener('pointercancel', termina);
      setArrastre(null);
      if (e.type === 'pointerup' && orden.join() !== ids.join()) onOrdenar(orden, id);
    };
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', termina);
    window.addEventListener('pointercancel', termina);
    agarre.focus({ preventScroll: true });
    setArrastre({ id, orden });
  };
  return { arrastre, agarrar, mover };
}
