// Cuántas novedades hay por atender (versión 2, tanda 10; desde el 25 dic, solo
// las que piden algo): el número que acompaña a «Novedades» en el riel. Pregunta
// al abrir, cada minuto y al volver a la pestaña; la vista de Novedades avisa lo
// que cambió con el evento EVENTO_NOVEDADES. Como sale de los datos en pantalla,
// baja en cuanto se resuelve algo. `alLeer` recibe las novedades de cada vuelta
// (el aviso de entregas).
import { useEffect, useMemo, useRef, useState } from 'react';
import { repartirNovedades } from './novedades-por-atender.js';

export const EVENTO_NOVEDADES = 'arttracker:novedades';
const CADA_MS = 60_000;

export const avisarNovedades = (novedades) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_NOVEDADES, { detail: { novedades } }));
};

export function useNovedadesPorAtender(novedades, data, alLeer = null) {
  const [bandeja, setBandeja] = useState([]);
  const escucha = useRef(alLeer);
  useEffect(() => { escucha.current = alLeer; });
  useEffect(() => {
    if (!novedades) { setBandeja([]); return undefined; }
    let vivo = true;
    const preguntar = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const r = await novedades.estado();
      if (!vivo || !r?.ok) return;
      setBandeja(r.novedades ?? []);
      escucha.current?.(r.novedades ?? []);
    };
    const alAviso = (e) => { if (Array.isArray(e.detail?.novedades)) setBandeja(e.detail.novedades); };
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
  return useMemo(() => repartirNovedades(bandeja, data).porAtender.length, [bandeja, data]);
}
