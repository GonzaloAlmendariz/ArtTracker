// Lo último que se mostró, mientras dura su salida: [valor, saliendo]. Sirve
// para que algo que deja de existir en los datos salga con su animación.
import { useEffect, useRef, useState } from 'react';

export function useUltimo(valor, duracion) {
  const ultimo = useRef(valor);
  const [, volver] = useState(0);
  if (valor) ultimo.current = valor;
  const hay = Boolean(valor);
  useEffect(() => {
    if (hay || !ultimo.current) return undefined;
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const reloj = window.setTimeout(() => { ultimo.current = null; volver((n) => n + 1); }, quieto ? 0 : duracion);
    return () => window.clearTimeout(reloj);
  }, [hay, duracion]);
  return [ultimo.current, !hay && Boolean(ultimo.current)];
}
