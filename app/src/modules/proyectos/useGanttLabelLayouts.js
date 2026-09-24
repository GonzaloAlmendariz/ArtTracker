import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { resolverLayoutEtiqueta } from '../../lib/gantt-label-layout.js';

export default function useGanttLabelLayouts({ bodyRef, diaW, filas = [] }) {
  const [layouts, setLayouts] = useState(new Map());
  const revision = useMemo(() => `${diaW}|${filas
    .filter((fila) => fila.kind === 'macro' || fila.kind === 'micro')
    .map((fila) => `${fila.proyectoId}:${fila.kind}:${fila.id}:${fila.nombre}:${fila.inicio}:${fila.fin}:${fila.responsableId ?? ''}`)
    .join('|')}`, [diaW, filas]);

  useLayoutEffect(() => {
    setLayouts(new Map());
  }, [revision]);

  useEffect(() => {
    const viewport = bodyRef.current?.closest('.gantt-scroll');
    if (!viewport || typeof ResizeObserver === 'undefined') return undefined;
    let anchoAnterior = viewport.clientWidth;
    const observer = new ResizeObserver(([entry]) => {
      const ancho = entry.contentRect.width;
      if (ancho === anchoAnterior) return;
      anchoAnterior = ancho;
      setLayouts(new Map());
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [bodyRef, revision]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const etiquetas = body.querySelectorAll('[data-gantt-label-key]');
    setLayouts((actuales) => {
      const siguientes = new Map(actuales);
      let cambio = false;
      for (const etiqueta of etiquetas) {
        const key = etiqueta.dataset.ganttLabelKey;
        const layout = etiqueta.dataset.ganttLabelLayout;
        const siguiente = resolverLayoutEtiqueta({
          kind: etiqueta.dataset.ganttLabelKind,
          layout,
          clientWidth: etiqueta.clientWidth,
          scrollWidth: etiqueta.scrollWidth,
          clientHeight: etiqueta.clientHeight,
          scrollHeight: etiqueta.scrollHeight,
        });
        if (siguiente === layout) continue;
        if (siguientes.get(key) === siguiente) continue;
        siguientes.set(key, siguiente);
        cambio = true;
      }
      return cambio ? siguientes : actuales;
    });
  });

  return layouts;
}
