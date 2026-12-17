// ¿La ventana es de teléfono (bajo 768 px)? Sigue los cambios de tamaño.
// En el teléfono el toque es delicado (dueño, 13 dic 2026): ahí se consulta
// y se hacen acciones rápidas; lo pesado queda para el iPad y el computador.
import { useEffect, useState } from 'react';

export const CONSULTA_TELEFONO = '(max-width: 767px)';

// Cualquier consulta de medios, al día con los cambios de tamaño.
export function useConsultaMedios(consulta) {
  const [cumple, setCumple] = useState(() => (typeof window !== 'undefined' && window.matchMedia?.(consulta).matches) || false);
  useEffect(() => {
    const lista = window.matchMedia?.(consulta);
    if (!lista) return undefined;
    const alCambiar = () => setCumple(lista.matches);
    alCambiar();
    lista.addEventListener('change', alCambiar);
    return () => lista.removeEventListener('change', alCambiar);
  }, [consulta]);
  return cumple;
}

export function useEnTelefono() {
  return useConsultaMedios(CONSULTA_TELEFONO);
}
