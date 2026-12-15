// Cuántas novedades sin leer tiene quien usa la app (versión 2, tanda 10):
// el número que acompaña a «Novedades» en el riel. Pregunta al abrir, cada
// minuto y al volver a la pestaña; la vista de Novedades avisa al marcar
// leído con el evento EVENTO_NOVEDADES para que el número baje al instante.
import { useEffect, useState } from 'react';

export const EVENTO_NOVEDADES = 'arttracker:novedades';
const CADA_MS = 60_000;

export const avisarNoLeidas = (noLeidas) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_NOVEDADES, { detail: { noLeidas } }));
};

export function useNovedadesSinLeer(novedades) {
  const [noLeidas, setNoLeidas] = useState(0);
  useEffect(() => {
    if (!novedades) { setNoLeidas(0); return undefined; }
    let vivo = true;
    const preguntar = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const r = await novedades.estado();
      if (vivo && r?.ok) setNoLeidas(Number(r.noLeidas) || 0);
    };
    const alAviso = (e) => { if (Number.isFinite(e.detail?.noLeidas)) setNoLeidas(e.detail.noLeidas); };
    void preguntar();
    const reloj = setInterval(preguntar, CADA_MS);
    document.addEventListener('visibilitychange', preguntar);
    window.addEventListener(EVENTO_NOVEDADES, alAviso);
    return () => {
      vivo = false;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', preguntar);
      window.removeEventListener(EVENTO_NOVEDADES, alAviso);
    };
  }, [novedades]);
  return noLeidas;
}
