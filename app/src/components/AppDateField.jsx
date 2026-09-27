import { useId } from 'react';
import SelectorFecha from './SelectorFecha.jsx';
import './app-date-field.css';

// Campo de fecha de los formularios: la etiqueta arriba y el selector de la
// app (calendario con atajos y confirmación) en vez del de macOS.
// `ayuda` (U16): una línea bajo el campo con la regla que la fecha debe
// cumplir; el lector de pantalla la anuncia con el campo.
// `contexto` (opcional): la macro o fase donde vive la fecha; la limita.
export default function AppDateField({
  label, value = '', onChange, min, max, isDisabled = false, className = '', ayuda = null,
  contexto = null, fechaFinal = null, permiteVaciar = true,
}) {
  const ayudaId = useId();
  return (
    <div className={`app-date-field ${className}`.trim()}>
      <span>{label}</span>
      <SelectorFecha
        valor={value || null}
        onCambio={(v) => onChange?.(v || null)}
        etiqueta={label}
        min={min}
        max={max}
        contexto={contexto}
        fechaFinal={fechaFinal}
        isDisabled={isDisabled}
        permiteVaciar={permiteVaciar}
        describedBy={ayuda ? ayudaId : undefined}
      />
      {ayuda && <small id={ayudaId} className="app-date-field-ayuda">{ayuda}</small>}
    </div>
  );
}
