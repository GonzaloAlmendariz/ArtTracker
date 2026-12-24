// Lo que entra con animación sale con la misma: al cerrarse, la pieza se queda
// dibujada con lo que mostraba hasta que termina de irse. `terminar` va en el
// onAnimationEnd de la pieza; si la animación no llega a correr, se quita sola.
import { useEffect, useState } from 'react';

const TOPE = 500;
const quieto = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export function useSalida(valor, { anima = true } = {}) {
  const [ultimo, setUltimo] = useState(valor);
  if (valor && valor !== ultimo) setUltimo(valor);
  const saliendo = !valor && Boolean(ultimo) && anima && !quieto();
  useEffect(() => {
    if (valor || !ultimo) return undefined;
    if (!saliendo) { setUltimo(null); return undefined; }
    const espera = setTimeout(() => setUltimo(null), TOPE);
    return () => clearTimeout(espera);
  }, [valor, ultimo, saliendo]);
  return { mostrado: valor || (saliendo ? ultimo : null), saliendo, terminar: () => { if (!valor) setUltimo(null); } };
}
