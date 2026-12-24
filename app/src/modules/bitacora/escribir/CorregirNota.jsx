// Una nota guardada, abierta otra vez junto al plan: el lápiz de Notas y
// "Revisar lo acordado" (`revisar`: se lee entera, no solo lo que cambia).
import { useLayoutEffect, useMemo } from 'react';
import { datosAntesDeNota } from '../../../lib/notas-plan/corregir.js';
import EscribirConPlan from './EscribirConPlan.jsx';

export default function CorregirNota({ data, mutate, nota, revisar = false, modos, alTerminar }) {
  const { datos, movidas } = useMemo(() => datosAntesDeNota(data, nota), [data, nota]);
  // Se llega desde el lápiz de una lista ya bajada: la nota empieza arriba.
  useLayoutEffect(() => {
    for (let el = document.querySelector('.np-hoja'); el; el = el.parentElement) if (el.scrollTop > 0) el.scrollTop = 0;
  }, []);
  return <EscribirConPlan data={datos} mutate={mutate} modos={modos} edicion={{ nota, data, movidas, revisar, alTerminar }} />;
}
