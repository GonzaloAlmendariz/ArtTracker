import { useRef } from 'react';

// Una cifra que cambia a la vista rueda: la anterior sale y la nueva entra,
// hacia arriba si subió y hacia abajo si bajó (movimiento.css). Al dibujarse
// por primera vez, o si no cambia, es solo el número.
export default function CifraViva({ valor }) {
  const cambio = useRef({ valor, antes: null });
  if (cambio.current.valor !== valor) cambio.current = { valor, antes: cambio.current.valor };
  const { antes } = cambio.current;
  if (antes == null || typeof valor !== 'number' || typeof antes !== 'number') return valor;
  return (
    <span className="cifra-viva" data-sentido={valor > antes ? 'sube' : 'baja'} key={`${antes}-${valor}`}>
      <span>{valor}</span>
      <span aria-hidden="true">{antes}</span>
    </span>
  );
}
