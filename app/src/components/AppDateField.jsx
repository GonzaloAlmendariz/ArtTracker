import { useId } from 'react';
import './app-date-field.css';

// `ayuda` (U16): una línea bajo el campo con la regla que la fecha debe
// cumplir; el lector de pantalla la anuncia con el campo.
export default function AppDateField({ label, value = '', onChange, min, max, isDisabled = false, className = '', ayuda = null }) {
  const ayudaId = useId();
  return (
    <label className={`app-date-field ${className}`.trim()}>
      <span>{label}</span>
      <input
        type="date"
        className="input tnum"
        value={value ?? ''}
        min={min}
        max={max}
        disabled={isDisabled}
        aria-describedby={ayuda ? ayudaId : undefined}
        onChange={(event) => onChange?.(event.target.value || null)}
      />
      {ayuda && <small id={ayudaId} className="app-date-field-ayuda">{ayuda}</small>}
    </label>
  );
}
