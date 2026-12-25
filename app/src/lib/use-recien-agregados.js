// Hook de lib/recien-agregados.js: devuelve el conjunto de ids recién
// agregados (vacío casi siempre). El componente marca esas filas con
// `{...marcaRecien(recientes, id)}`; movimiento.css las anima. Si la fila
// nueva quedó fuera de la pantalla y la agregó esta persona, se desplaza lo justo
// para mostrarla.
import { useEffect, useRef, useState } from 'react';
import { fueCambioPropio } from './cambio-propio.js';
import { ATRIBUTO_RECIEN, DURACION_RECIEN, idsRecienAgregados } from './recien-agregados.js';

const VACIO = new Set();

export function useRecienAgregados(ids, { tope = 3, desplazar = true } = {}) {
  const previos = useRef(null);
  const [recientes, setRecientes] = useState(VACIO);
  const clave = ids.join('\u0001');

  useEffect(() => {
    const nuevos = idsRecienAgregados(previos.current, ids, { tope });
    previos.current = new Set(ids);
    if (nuevos.length) setRecientes(new Set(nuevos));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  useEffect(() => {
    if (!recientes.size) return undefined;
    let cuadro = 0;
    if (desplazar && fueCambioPropio()) {
      cuadro = window.requestAnimationFrame(() => {
        const fila = document.querySelector(`[${ATRIBUTO_RECIEN}]`);
        const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        fila?.scrollIntoView?.({ block: 'nearest', behavior: reducir ? 'auto' : 'smooth' });
      });
    }
    const timer = window.setTimeout(() => setRecientes(VACIO), DURACION_RECIEN);
    return () => { window.cancelAnimationFrame(cuadro); window.clearTimeout(timer); };
  }, [recientes, desplazar]);

  return recientes;
}

export function marcaRecien(recientes, id) {
  return recientes.has(id) ? { [ATRIBUTO_RECIEN]: '' } : {};
}
