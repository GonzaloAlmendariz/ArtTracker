// ¿La ventana está a la vista? Falso en otra pestaña, minimizada o con el
// teléfono bloqueado.
import { useSyncExternalStore } from 'react';

const seguir = (avisar) => {
  document.addEventListener('visibilitychange', avisar);
  return () => document.removeEventListener('visibilitychange', avisar);
};

export const useVentanaVisible = () => useSyncExternalStore(seguir, () => document.visibilityState !== 'hidden');
