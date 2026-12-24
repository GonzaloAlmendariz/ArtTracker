// Al agendar, quién ya tiene otra reunión a esa hora y si el día es feriado. Avisa
// y no impide guardar. `conflictos`: lo que da `calcularConflictosParaEvento`.
import { IconAlerta } from '../lib/icons.js';
import './cruces-de-horario.css';

export default function CrucesDeHorario({ data, conflictos, eventoId = null, feriado = null }) {
  if (!conflictos.length && !feriado) return null;
  const cruces = [...new Set(conflictos.slice(0, 3).map((conflicto) => {
    const otra = conflicto.eventos.find((item) => item.eventId !== (eventoId || '__arttracker_draft__'));
    const responsable = data.responsables.find((item) => item.id === conflicto.responsableId);
    return `${responsable?.nombre ?? 'Responsable'} ya está en "${otra?.title ?? 'otro evento'}"`;
  }))];
  return (
    <div className="cal-form-conflict" role="status">
      <IconAlerta aria-hidden="true" />
      <div>
        {feriado && <strong>Ese día es feriado{feriado.nombre && feriado.nombre !== 'Feriado' ? `: ${feriado.nombre}` : ''}</strong>}
        {conflictos.length > 0 && <strong>{conflictos.length === 1 ? 'Este horario tiene un cruce' : `Este horario tiene ${conflictos.length} cruces`}</strong>}
        {cruces.length > 0 && <ul>{cruces.map((texto) => <li key={texto}>{texto}</li>)}</ul>}
      </div>
    </div>
  );
}
