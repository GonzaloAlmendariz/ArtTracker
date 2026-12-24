import { useState } from 'react';
import { movimientoReducido } from '../lib/reacomodo.js';
import './plegable.css';

// Lo que se abre se cierra igual: el alto crece al abrir y se recoge al cerrar,
// y lo de abajo acompaña. El contenido se quita cuando termina de cerrarse.
export default function Plegable({ abierto, className = '', children }) {
  const [montado, setMontado] = useState(abierto);
  if (abierto && !montado) setMontado(true);
  if (!abierto && montado && movimientoReducido()) setMontado(false);
  if (!abierto && !montado) return null;
  return (
    <div className={`plegable ${className}`.trim()} data-cierra={abierto ? undefined : ''} inert={!abierto}
      onAnimationEnd={(e) => { if (e.target === e.currentTarget && !abierto) setMontado(false); }}>
      <div>{children}</div>
    </div>
  );
}
