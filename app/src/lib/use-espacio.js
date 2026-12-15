// Ajustes del espacio para los componentes: nombre de la organización y de su
// metodología, sin escribirlos en cada pantalla. Fuera del proveedor de datos
// (kit visual, pruebas) devuelve los valores por defecto.
import { useMemo } from 'react';
import { leerEspacio } from './espacio.js';
import { useStoreOpcional } from './store.jsx';

export function useEspacio() {
  const datos = useStoreOpcional()?.data ?? null;
  const espacio = datos?.ajustes?.espacio;
  return useMemo(() => leerEspacio({ ajustes: { espacio } }), [espacio]);
}
