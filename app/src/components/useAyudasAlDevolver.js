// Lo que el editor de observaciones necesita saber del proyecto: los nombres que
// termina y la pauta del tipo de entregable, a la que se puede sumar un punto.
import { useMemo } from 'react';
import { crearTerminar } from '../lib/ayudas-al-devolver.js';
import { leerEspacio } from '../lib/espacio.js';
import { MAX_PUNTOS_PAUTA, MAX_TEXTO_PAUTA, guardarPauta, pautasDe } from '../lib/pautas-revision.js';

export function useAyudasAlDevolver({ data, proyecto, entregable, ronda, hoy, mutate }) {
  const terminar = useMemo(() => crearTerminar(data, proyecto, ronda, hoy), [data, proyecto, ronda, hoy]);
  const tipo = entregable.tipo ? leerEspacio(data).tiposEntregable.find((t) => t.id === entregable.tipo) : null;
  if (!tipo) return { terminar, pauta: null };
  const puntos = pautasDe(data)[tipo.id] ?? [];
  const cambiar = (hacer) => mutate((d) => guardarPauta({ tipoId: tipo.id, puntos: hacer(pautasDe(d)[tipo.id] ?? []) })(d));
  const pauta = {
    nombre: tipo.nombre,
    cabe: (texto) => Boolean(texto) && texto.length <= MAX_TEXTO_PAUTA && puntos.length < MAX_PUNTOS_PAUTA && !puntos.includes(texto),
    // Devuelve cómo deshacerlo: el aviso va en el propio editor, porque el de la
    // pantalla queda detrás del diálogo.
    agregar: (texto) => {
      cambiar((actuales) => [...actuales, texto]);
      return () => cambiar((actuales) => actuales.filter((t) => t !== texto));
    },
  };
  return { terminar, pauta };
}
