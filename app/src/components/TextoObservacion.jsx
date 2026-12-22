// Una observación como se lee: el enunciado y, si lo tiene, su detalle debajo
// (dueño, 22 dic 2026). La usan el equipo, el panel de revisión y el recorrido.
import './texto-observacion.css';

export default function TextoObservacion({ observacion, children = null }) {
  return (
    <span className="texto-observacion">
      <span className="texto-observacion-enunciado">{observacion.texto}</span>
      {observacion.detalle && <span className="texto-observacion-detalle">{observacion.detalle}</span>}
      {children}
    </span>
  );
}

// El mensaje que acompaña la lista: no es una observación ni se marca.
export const MensajeDevolucion = ({ texto }) => (texto ? <p className="mensaje-devolucion">{texto}</p> : null);
