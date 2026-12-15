import { useId } from 'react';
import SelectorFecha from './SelectorFecha.jsx';
import { useStoreOpcional } from '../lib/store.jsx';
import { avisoDiaNoLaborable } from '../lib/jornada.js';
import './app-date-field.css';

// Campo de fecha de los formularios: la etiqueta arriba y el selector de la
// app (calendario con atajos y confirmación) en vez del de macOS.
// `ayuda` (U16): una línea bajo el campo con la regla que la fecha debe
// cumplir; el lector de pantalla la anuncia con el campo.
// `contexto` (opcional): la macro o fase donde vive la fecha; la limita.
export default function AppDateField({
  label, value = '', onChange, min, max, isDisabled = false, className = '', ayuda = null,
  contexto = null, fechaFinal = null, permiteVaciar = true, plazoDe,
}) {
  const ayudaId = useId();
  const avisoId = useId();
  const data = useStoreOpcional()?.data;
  // `plazoDe`: de quién es el plazo (id, lista de ids, o null para el equipo
  // en general). Si cae en un día no laborable, lo dice bajo el campo.
  const aviso = plazoDe !== undefined && value
    ? avisoDiaNoLaborable(data, value, Array.isArray(plazoDe) ? { responsableIds: plazoDe } : { responsableId: plazoDe })
    : null;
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
        describedBy={[ayuda && ayudaId, aviso && avisoId].filter(Boolean).join(' ') || undefined}
        aviso={aviso}
      />
      {ayuda && <small id={ayudaId} className="app-date-field-ayuda">{ayuda}</small>}
      {aviso && <small id={avisoId} className="app-date-field-aviso" role="status">{aviso}</small>}
    </div>
  );
}
