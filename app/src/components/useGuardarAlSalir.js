// Un campo que se guarda al salir también se guarda si desaparece sin perder el
// foco: "Atrás" desmonta la pantalla y lo escrito se perdía (25 dic 2026).
import { useCallback, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';

// `pendiente`: la función que guarda lo escrito, o null si no hay nada por
// guardar. Devuelve cómo guardarlo ya, sin que se repita al desmontar.
export function useGuardarAlSalir(pendiente) {
  const actual = useRef(null);
  actual.current = pendiente;
  const guardar = useCallback(() => {
    const hacer = actual.current;
    actual.current = null;
    return hacer?.();
  }, []);
  useEffect(() => {
    // Al recargar, el cambio tiene que llegar a los datos antes de que la app
    // haga su último guardado, que también escucha "pagehide".
    const alIrse = () => { if (actual.current) flushSync(() => { guardar(); }); };
    window.addEventListener('pagehide', alIrse, true);
    return () => { window.removeEventListener('pagehide', alIrse, true); guardar(); };
  }, [guardar]);
  return guardar;
}
