// Las dos personas que podrían hacer una actividad nueva, cada una con su
// motivo. Sale solo cuando hay duda; la lista completa sigue encima.
import { Avatar } from '../../components/ui.jsx';
import '../../components/funciones.css';

export default function DosPersonas({ dudas, onElegir }) {
  if (!dudas?.length) return null;
  return (
    <div className="dos-personas se-arma" role="group" aria-label="Personas propuestas">
      {dudas.map(({ persona, motivo }) => (
        <button key={persona.id} type="button" onClick={() => onElegir(persona.id)}>
          <Avatar resp={persona} title="" /><span><strong>{persona.nombre}</strong><small className="tnum">{motivo}</small></span>
        </button>
      ))}
    </div>
  );
}
