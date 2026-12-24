import { useLayoutEffect, useRef } from 'react';
import { CURVA_REACOMODO, movimientoReducido } from './reacomodo.js';

// Panel de detalle: al elegir otro elemento, su contenido llega con un gesto
// corto en vez de cambiar de golpe, para que se note que ya es otro. No se
// anima al abrir (el panel trae su propia entrada).
// `quieto`: ref que, encendida, cambia sin animar (una flecha apretada).
export function useRelevo(ref, clave, quieto = null) {
  const previa = useRef(clave);
  useLayoutEffect(() => {
    if (previa.current === clave) return;
    previa.current = clave;
    if (movimientoReducido() || quieto?.current) return;
    for (const parte of ref.current?.children ?? []) {
      parte.animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: CURVA_REACOMODO });
    }
  }, [ref, clave, quieto]);
}
