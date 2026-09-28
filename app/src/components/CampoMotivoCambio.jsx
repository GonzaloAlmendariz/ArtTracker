// Cronograma estricto con plan aprobado: mover una fecha es una desviación y
// se anota por qué. El motivo queda en los cambios recientes de la actividad.
import { cronogramaFlexible } from '../lib/domain.js';

export const pideMotivoCambio = (proyecto) => Boolean(proyecto?.cronogramaBaseline) && !cronogramaFlexible(proyecto);

export default function CampoMotivoCambio({ valor, onCambio, autoFocus = false }) {
  return (
    <div className="field">
      <label htmlFor="motivo-cambio-fecha">Motivo del cambio</label>
      <input id="motivo-cambio-fecha" className="input" maxLength={200} value={valor ?? ''} autoFocus={autoFocus}
        placeholder="Ej.: el cliente pidió más tiempo para revisar"
        aria-describedby="motivo-cambio-fecha-ayuda"
        onChange={(event) => onCambio(event.target.value)} />
      <small id="motivo-cambio-fecha-ayuda" className="panel-hint">El cronograma de este proyecto es estricto: mover una fecha se registra como desviación del plan aprobado.</small>
    </div>
  );
}
