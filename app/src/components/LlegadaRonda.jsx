// Cuándo te entregaron un producto que registras después (dueño, 3 oct 2026:
// «registré hoy que lo mandó, pero lo mandó ayer a las 6 cuando ya no estaba
// en mi laptop»). El día con atajos y la hora si se sabe; sin hora, la ronda
// guarda solo el día. De esa llegada sale si cumplió con lo pactado.
import { useId } from 'react';
import AppDateField from './AppDateField.jsx';
import { addDays } from '../lib/domain.js';
import { diaEnFrase } from '../lib/revision.js';
import './llegada-ronda.css';

const conMayuscula = (texto) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);

export default function LlegadaRonda({ value, onChange, hoy, min = undefined, max = undefined, titulo = '¿Cuándo te lo entregaron?', className = '' }) {
  const tituloId = useId();
  const tope = max ?? hoy;
  const atajos = [hoy, addDays(hoy, -1)]
    .filter((dia) => dia <= tope && (!min || dia >= min))
    .map((dia) => ({ dia, titulo: conMayuscula(diaEnFrase(dia, hoy)) }));
  const enAtajo = atajos.some((atajo) => atajo.dia === value.dia);
  return (
    <fieldset className={`llegada-ronda ${className}`.trim()}>
      <legend className="micro-label" id={tituloId}>{titulo}</legend>
      <div className="llegada-ronda-fila">
        <div className="llegada-ronda-atajos" role="radiogroup" aria-labelledby={tituloId}>
          {atajos.map((atajo) => (
            <button key={atajo.dia} type="button" role="radio" aria-checked={value.dia === atajo.dia}
              className="llegada-ronda-atajo" onClick={() => onChange({ ...value, dia: atajo.dia })}>
              {atajo.titulo}
            </button>
          ))}
        </div>
        <AppDateField label="Otro día" value={enAtajo ? '' : value.dia} min={min} max={tope} permiteVaciar={false}
          onChange={(dia) => dia && onChange({ ...value, dia })} className="llegada-ronda-otro" />
        <label className="llegada-ronda-hora">
          <span>Hora</span>
          <input type="time" className="tnum" aria-label="Hora en que llegó, si la sabes" value={value.hora ?? ''} onChange={(evento) => onChange({ ...value, hora: evento.target.value || null })} />
        </label>
      </div>
    </fieldset>
  );
}
