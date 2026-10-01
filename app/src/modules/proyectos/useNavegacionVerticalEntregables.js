import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const ESTADO_SCROLL_INICIAL = {
  hayDesborde: false,
  puedeSubir: false,
  puedeBajar: false,
  inicioVisible: 0,
  finVisible: 0,
  total: 0,
};

// Las filas son los entregables, aunque la lista los agrupe por fase y
// actividad: se cuentan y recorren por su marca, no por los hijos directos.
const filasDe = (lista) => [...lista.querySelectorAll('[data-entregable-id]')];

export default function useNavegacionVerticalEntregables(claveMedida) {
  const listaRef = useRef(null);
  const [estado, setEstado] = useState(ESTADO_SCROLL_INICIAL);

  const medir = useCallback(() => {
    const lista = listaRef.current;
    if (!lista) {
      setEstado((actual) => actual.hayDesborde ? ESTADO_SCROLL_INICIAL : actual);
      return;
    }

    const alturasFilas = filasDe(lista)
      .map((fila) => fila.getBoundingClientRect().height);
    const alturaFilaMinima = alturasFilas.length ? Math.min(...alturasFilas) : 0;
    const tolerancia = Math.max(1, alturaFilaMinima / 8);
    const maximo = Math.max(0, lista.scrollHeight - lista.clientHeight);
    const listaRect = lista.getBoundingClientRect();
    const visibles = filasDe(lista)
      .map((fila, indice) => ({ indice, rect: fila.getBoundingClientRect() }))
      .filter(({ rect }) => rect.bottom > listaRect.top + tolerancia
        && rect.top < listaRect.bottom - tolerancia);
    const siguiente = {
      hayDesborde: maximo > tolerancia,
      puedeSubir: lista.scrollTop > tolerancia,
      puedeBajar: lista.scrollTop < maximo - tolerancia,
      inicioVisible: visibles.length ? visibles[0].indice + 1 : 0,
      finVisible: visibles.length ? visibles.at(-1).indice + 1 : 0,
      total: filasDe(lista).length,
    };
    setEstado((actual) => actual.hayDesborde === siguiente.hayDesborde
      && actual.puedeSubir === siguiente.puedeSubir
      && actual.puedeBajar === siguiente.puedeBajar
      && actual.inicioVisible === siguiente.inicioVisible
      && actual.finVisible === siguiente.finVisible
      && actual.total === siguiente.total
      ? actual
      : siguiente);
  }, []);

  useLayoutEffect(() => {
    const lista = listaRef.current;
    medir();
    if (!lista || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(medir);
    observer.observe(lista);
    return () => observer.disconnect();
  }, [claveMedida, medir]);

  const recorrer = useCallback((direccion) => {
    const lista = listaRef.current;
    if (!lista) return;

    const limiteSuperior = lista.getBoundingClientRect().top + 1;
    const primeraFilaVisible = filasDe(lista)
      .find((fila) => fila.getBoundingClientRect().bottom > limiteSuperior);
    const avance = primeraFilaVisible?.getBoundingClientRect().height ?? lista.clientHeight;
    const maximo = Math.max(0, lista.scrollHeight - lista.clientHeight);
    lista.scrollTo({
      top: Math.min(maximo, Math.max(0, lista.scrollTop + (direccion * avance))),
      behavior: 'auto',
    });
  }, []);

  return { listaRef, estado, medir, recorrer };
}
