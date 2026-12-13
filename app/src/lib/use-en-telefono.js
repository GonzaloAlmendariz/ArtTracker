// ¿La ventana es de teléfono (bajo 768 px)? Sigue los cambios de tamaño.
// En el teléfono el toque es delicado (dueño, 13 dic 2026): ahí se consulta
// y se hacen acciones rápidas; lo pesado queda para el iPad y el computador.
import { useEffect, useState } from 'react';

export const CONSULTA_TELEFONO = '(max-width: 767px)';

export function useEnTelefono() {
  const [enTelefono, setEnTelefono] = useState(() => (typeof window !== 'undefined' && window.matchMedia?.(CONSULTA_TELEFONO).matches) || false);
  useEffect(() => {
    const consulta = window.matchMedia?.(CONSULTA_TELEFONO);
    if (!consulta) return undefined;
    const alCambiar = () => setEnTelefono(consulta.matches);
    alCambiar();
    consulta.addEventListener('change', alCambiar);
    return () => consulta.removeEventListener('change', alCambiar);
  }, []);
  return enTelefono;
}
