// El día cambia aunque nadie toque la pantalla: la app se queda abierta de un
// día a otro en el iPad o en el computador, y al volver tiene que decir hoy.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { hoyISO } from './domain.js';
import { diaDeTrabajo } from './momento-dia.js';

const CADA_MS = 60 * 1000;
const seguir = (avisar) => {
  const reloj = setInterval(avisar, CADA_MS);
  document.addEventListener('visibilitychange', avisar);
  window.addEventListener('pageshow', avisar);
  return () => {
    clearInterval(reloj);
    document.removeEventListener('visibilitychange', avisar);
    window.removeEventListener('pageshow', avisar);
  };
};

export const useHoy = () => useSyncExternalStore(seguir, hoyISO);
// El día de trabajo: hasta las 6:00 a. m. sigue siendo el de la noche anterior.
export const useDiaDeTrabajo = () => useSyncExternalStore(seguir, () => diaDeTrabajo(new Date()) ?? hoyISO());

// Los mismos datos con otra referencia al cambiar el día: así se vuelve a
// calcular lo que depende de hoy, sin perder lo que se estaba escribiendo.
export function useDatosAlDia(data) {
  const dia = `${useHoy()} ${useDiaDeTrabajo()}`;
  const [diaInicial] = useState(dia);
  return useMemo(() => (data && dia !== diaInicial ? { ...data } : data), [data, dia, diaInicial]);
}

// Avisa cuando `dia` deja de ser `anterior`; no al abrir la pantalla.
export function useAlCambiarDia(dia, alCambiar) {
  const previo = useRef(dia);
  useEffect(() => {
    if (previo.current === dia) return;
    const anterior = previo.current;
    previo.current = dia;
    alCambiar(anterior, dia);
  }, [dia]); // eslint-disable-line react-hooks/exhaustive-deps
}
