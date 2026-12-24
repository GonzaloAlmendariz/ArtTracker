// Propuestas que se quitaron o se dejaron con "Ahora no": no vuelven a salir en
// este equipo. No van en los datos: son del uso, no del estudio.
import { useCallback, useState } from 'react';

const TOPE = 200;
const leer = (clave) => {
  try {
    const valor = JSON.parse(window.localStorage.getItem(clave) ?? '[]');
    return Array.isArray(valor) ? valor.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
};

export function useDescartadas(proyectoId) {
  const clave = `arttracker:propuestas-descartadas:${proyectoId}`;
  const [ids, setIds] = useState(() => leer(clave));
  const descartar = useCallback((nuevas) => {
    const lista = [...new Set([...leer(clave), ...nuevas])].slice(-TOPE);
    try { window.localStorage.setItem(clave, JSON.stringify(lista)); } catch { /* sin almacenamiento */ }
    setIds(lista);
  }, [clave]);
  return [ids, descartar];
}
