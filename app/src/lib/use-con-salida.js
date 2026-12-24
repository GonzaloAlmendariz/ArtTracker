// Una lista corta que se dibuja completa: lo que se quita se queda un momento
// en su lugar, marcado, para que salga con el mismo gesto con que entró.
import { useEffect, useRef, useState } from 'react';
import { movimientoReducido } from './reacomodo.js';

// Junta lo de ahora con lo que acaba de irse, cada cosa en su sitio.
export function conLosQueSalen(antes, ahora, claveDe) {
  const son = new Set(ahora.map(claveDe));
  const salida = ahora.map((x) => ({ x, sale: false }));
  antes.forEach((x, i) => { if (!son.has(claveDe(x))) salida.splice(Math.min(i, salida.length), 0, { x, sale: true }); });
  return salida;
}

export function useConSalida(lista, claveDe, ms = 200) {
  const firma = lista.map(claveDe).join('|');
  const previa = useRef({ firma, lista });
  const [antes, setAntes] = useState(null);
  const cambio = previa.current.firma !== firma;
  const quedan = cambio ? previa.current.lista : antes;
  useEffect(() => {
    if (previa.current.firma === firma) return undefined;
    const dejo = previa.current.lista;
    previa.current = { firma, lista };
    if (movimientoReducido()) return undefined;
    setAntes(dejo);
    const reloj = globalThis.setTimeout(() => setAntes(null), ms);
    return () => globalThis.clearTimeout(reloj);
  }, [firma, ms]);
  return quedan && !movimientoReducido() ? conLosQueSalen(quedan, lista, claveDe) : lista.map((x) => ({ x, sale: false }));
}
