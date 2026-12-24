// La nueva fecha al devolver un producto con observaciones (dueño, 3 oct
// 2026: «definimos otro plazo, puede ser incluso el mismo día al cierre»).
// Atajos para lo de siempre (hoy, el siguiente día hábil, en dos días
// hábiles) y el calendario para cualquier otra. La usan el panel de revisión
// del entregable y Panorama › Por revisar. Fuera del horario laboral dice cuándo
// sale el correo.
import { useId } from 'react';
import AppDateField from './AppDateField.jsx';
import { moverDiasHabiles } from '../lib/revision.js';
import { esDiaHabil, fmtCorto } from '../lib/domain.js';
import { IconCronograma, IconEstadoPorVencer as IconReloj } from '../lib/icons.js';
import './plazo-devolucion.css';

// «sáb 3 oct»: el atajo ya dice cuándo; aquí va la fecha.
const DIA_CORTO = new Intl.DateTimeFormat('es-PE', { weekday: 'short', timeZone: 'UTC' });
const fechaCorta = (iso) => `${DIA_CORTO.format(new Date(`${iso}T12:00:00Z`)).replace('.', '')} ${fmtCorto(iso)}`;

export default function PlazoDevolucion({ value, onChange, hoy, feriados = null, alargue = null, cuandoSaleElCorreo = null }) {
  const tituloId = useId();
  const atajos = [
    { id: 'hoy', titulo: 'Hoy mismo', fecha: esDiaHabil(hoy, feriados ?? undefined) ? hoy : null },
    { id: 'siguiente', titulo: 'Siguiente día hábil', fecha: moverDiasHabiles(hoy, 1, feriados) },
    { id: 'dos', titulo: 'En 2 días hábiles', fecha: moverDiasHabiles(hoy, 2, feriados) },
  ].filter((atajo, i, todos) => atajo.fecha && todos.findIndex((otro) => otro.fecha === atajo.fecha) === i);
  const enAtajo = atajos.some((atajo) => atajo.fecha === value);
  return (
    <div className="plazo-devolucion">
      <span className="micro-label" id={tituloId}>Nueva fecha de entrega</span>
      <div className="plazo-devolucion-atajos" role="radiogroup" aria-labelledby={tituloId}>
        {atajos.map((atajo) => (
          <button key={atajo.id} type="button" role="radio" aria-checked={value === atajo.fecha}
            className="plazo-devolucion-atajo" onClick={() => onChange(atajo.fecha)}>
            <strong>{atajo.titulo}</strong>
            <small className="tnum">{fechaCorta(atajo.fecha)}</small>
          </button>
        ))}
      </div>
      {cuandoSaleElCorreo && (
        <p className="plazo-devolucion-correo"><IconReloj aria-hidden="true" /><span>El correo sale {cuandoSaleElCorreo}</span></p>
      )}
      <AppDateField label="Otra fecha" value={enAtajo ? '' : value} min={hoy}
        onChange={(fecha) => onChange(fecha ?? '')} className="plazo-devolucion-otra" />
      {alargue && (
        <p className="plazo-devolucion-alargue"><IconCronograma aria-hidden="true" /><span>{alargue}</span></p>
      )}
    </div>
  );
}
