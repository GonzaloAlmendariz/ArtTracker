import { useLayoutEffect } from 'react';

export default function useEditorEntregableVisible({ entregableId, listaRef, medir }) {
  useLayoutEffect(() => {
    const lista = listaRef.current;
    if (!lista || !entregableId) return undefined;

    const fila = [...lista.querySelectorAll('[data-entregable-id]')]
      .find((elemento) => elemento.dataset.entregableId === String(entregableId));
    if (!fila) return undefined;

    const objetivo = fila.querySelector('form') ?? fila;
    let frame;
    const mantenerEditorVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const listaRect = lista.getBoundingClientRect();
        const objetivoRect = objetivo.getBoundingClientRect();
        const maximo = Math.max(0, lista.scrollHeight - lista.clientHeight);
        const ajuste = objetivoRect.bottom > listaRect.bottom
          ? objetivoRect.bottom - listaRect.bottom
          : objetivoRect.top < listaRect.top
            ? objetivoRect.top - listaRect.top
            : 0;
        if (ajuste) {
          lista.scrollTo({
            top: Math.min(maximo, Math.max(0, lista.scrollTop + ajuste)),
            behavior: 'auto',
          });
        }
        objetivo.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
        medir();
      });
    };
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(mantenerEditorVisible);

    mantenerEditorVisible();
    window.addEventListener('resize', mantenerEditorVisible);
    observer?.observe(lista);
    observer?.observe(objetivo);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', mantenerEditorVisible);
      observer?.disconnect();
    };
  }, [entregableId, listaRef, medir]);
}
