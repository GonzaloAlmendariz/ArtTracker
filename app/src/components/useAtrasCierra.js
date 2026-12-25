import { useEffect, useRef } from 'react';
import { crearAtrasCierra } from '../lib/atras-cierra.js';
import { useEnTelefono } from '../lib/use-en-telefono.js';

const atras = typeof window === 'undefined' ? null : crearAtrasCierra(window);
export const anotarLugarParaAtras = () => atras?.anotarLugar();

// `abierto`: el detalle o la ventana está a la vista y tapa la pantalla.
export function useAtrasCierra(abierto, cerrar) {
  const enTelefono = useEnTelefono();
  const alCerrar = useRef(cerrar);
  alCerrar.current = cerrar;
  useEffect(() => (abierto && enTelefono ? atras?.poner(() => alCerrar.current?.()) : undefined), [abierto, enTelefono]);
}
