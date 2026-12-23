// Una observación como se lee: el enunciado y, si lo tiene, su detalle debajo
// (dueño, 22 dic 2026). La usan el equipo, el panel de revisión y el recorrido.
import { parrafosDe } from '../lib/devolucion.js';
import './texto-observacion.css';

export default function TextoObservacion({ observacion, children = null }) {
  return (
    <span className="texto-observacion">
      <span className="texto-observacion-enunciado">{observacion.texto}</span>
      {observacion.detalle && <span className="texto-observacion-detalle"><Parrafos parrafos={parrafosDe(observacion.detalle)} /></span>}
      {children}
    </span>
  );
}

// Párrafos y viñetas separados. Son <span> porque también van dentro de un botón.
export const Parrafos = ({ parrafos }) => parrafos.map((p, i) => <span key={i} className="parrafo" data-vineta={p.vineta || undefined}>{p.texto}</span>);

// El mensaje que acompaña la lista: no es una observación ni se marca.
export const MensajeDevolucion = ({ parrafos }) => (parrafos.length ? <p className="mensaje-devolucion"><Parrafos parrafos={parrafos} /></p> : null);
