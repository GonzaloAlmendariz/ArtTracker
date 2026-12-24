// Lo que se movió en su plan los últimos siete días: cuánto, y al tocarlo,
// de qué fecha a cuál y por qué.
import { useState } from 'react';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { AntesAhora, CambioDeDias } from '../../components/Piezas.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { IconSiguiente } from '../../lib/icons.js';
import { rutaActividad } from '../../lib/que-te-toca.js';

export default function CambiosDeFecha({ cambios, navegar }) {
  const [abierto, setAbierto] = useState(null);
  if (!cambios.length) return null;
  return (
    <section className="fic-cambios" aria-label="Cambios de fecha">
      <h3>Cambios de fecha</h3>
      <ul>
        {cambios.map((c) => (
          <li key={c.id}>
            <button type="button" aria-expanded={abierto === c.id} onClick={() => setAbierto(abierto === c.id ? null : c.id)}>
              <IconoProyecto proyecto={c.proyecto} size="micro" /><span>{c.nombre}</span><CambioDeDias dias={c.dias} /><IconSiguiente className="fic-flecha" aria-hidden="true" />
            </button>
            <div className="fic-cambio-detalle" data-abierto={abierto === c.id ? '' : undefined} inert={abierto !== c.id}>
              <div>
                <p className="tnum"><AntesAhora antes={fmtCorto(c.antes)} ahora={fmtCorto(c.ahora)} /></p>
                {c.motivo && <p>{c.motivo}</p>}
                <button type="button" className="btn-ghost" onClick={() => navegar(rutaActividad(c.proyecto.id, c.kind, c.id))}>Abrir en el plan</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
