// Cuándo es lo que no se ve (22 dic 2026): si la barra de una fila queda antes
// o después de los días a la vista, la fila lo dice en el borde ("4 ene" y una
// flecha) y al tocarlo el cronograma se desliza hasta ella. Antes esas filas se
// veían vacías. Se calcula por aritmética y se escribe en el DOM: deslizar no
// vuelve a dibujar el cronograma.
import { useEffect } from 'react';
import { IconPasaA } from '../../lib/icons.js';
import { fmtCorto } from '../../lib/domain.js';

// Mientras se lea bien el responsable junto a la barra, no hace falta.
const RESPONSABLE_PX = 48;

export function MarcaFuera({ ini, fin, inicio, hasta = inicio }) {
  return (
    <span className="gantt-fuera" aria-hidden="true">
      <button type="button" tabIndex={-1} className="gantt-fuera-boton tnum" data-ini={ini} data-fin={fin}>
        <IconPasaA />
        <span className="gantt-fuera-antes">{fmtCorto(hasta)}</span>
        <span className="gantt-fuera-despues">{fmtCorto(inicio)}</span>
      </button>
    </span>
  );
}

export function useFueraDeVista(scrollRef, { diaW, modelo, nivel }) {
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !modelo) return undefined;
    let cuadro = 0;
    const ancho = () => el.clientWidth - (el.querySelector('.gantt-label')?.offsetWidth ?? 0);
    const marcar = () => {
      cuadro = 0;
      const desde = el.scrollLeft;
      const hasta = desde + ancho();
      for (const boton of el.querySelectorAll('.gantt-fuera-boton')) {
        const x0 = Number(boton.dataset.ini) * diaW;
        const x1 = (Number(boton.dataset.fin) + 1) * diaW;
        const lado = x0 >= hasta - 4 ? 'despues' : x1 + RESPONSABLE_PX <= desde ? 'antes' : '';
        if ((boton.dataset.lado ?? '') === lado) continue;
        if (lado) boton.dataset.lado = lado;
        else delete boton.dataset.lado;
      }
    };
    const pedir = () => { if (!cuadro) cuadro = requestAnimationFrame(marcar); };
    const ir = (evento) => {
      const boton = evento.target.closest?.('.gantt-fuera-boton');
      if (!boton) return;
      const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      // Queda a la vista el día que anuncia: el del comienzo si lo de la fila
      // viene después, el del final si ya pasó.
      const izquierda = boton.dataset.lado === 'antes'
        ? (Number(boton.dataset.fin) + 1) * diaW - ancho() * 0.6
        : Number(boton.dataset.ini) * diaW - ancho() / 5;
      el.scrollTo({ left: Math.max(0, Math.round(izquierda / diaW) * diaW), behavior: quieto ? 'instant' : 'smooth' });
    };
    marcar();
    el.addEventListener('scroll', pedir, { passive: true });
    el.addEventListener('click', ir);
    const observador = typeof ResizeObserver === 'function' ? new ResizeObserver(pedir) : null;
    observador?.observe(el);
    return () => {
      cancelAnimationFrame(cuadro);
      el.removeEventListener('scroll', pedir);
      el.removeEventListener('click', ir);
      observador?.disconnect();
    };
  }, [scrollRef, diaW, modelo, nivel]);
}
