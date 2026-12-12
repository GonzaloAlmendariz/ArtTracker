import { useState } from 'react';
import { marcarPistaVista, pistasVistas } from '../lib/pistas.js';
import './pista-primer-uso.css';

// Pista de primer uso (U12): una frase y «Entendido». Al descartarla no vuelve
// en este equipo; la misma ayuda sigue en los títulos y en la hoja de atajos (?).
export default function PistaPrimerUso({ id, children }) {
  const storage = typeof window === 'undefined' ? null : window.localStorage;
  const [vista, setVista] = useState(() => pistasVistas(storage).has(id));
  if (vista) return null;
  return (
    <div className="pista-primer-uso" data-pista={id} role="note" aria-label="Pista de primer uso">
      <p>{children}</p>
      <button type="button" className="btn-ghost" onClick={() => { marcarPistaVista(storage, id); setVista(true); }}>
        Entendido
      </button>
    </div>
  );
}
