// Los pasos de una actividad propia en la vista del equipo (23 dic): se marcan
// aquí mismo y coordinación ve el avance. Va por accionDelEquipo
// («equipo.marcar_paso»), que comprueba en el servidor que la actividad sea de
// la persona. La casilla responde al toque; si no se guarda, vuelve atrás.
import { useRef, useState } from 'react';
import { useStoreOpcional } from '../lib/store.jsx';
import { progresoPasos, textoProgresoPasos } from '../lib/pasos.js';
import { IconListaTareas } from '../lib/icons.js';
import './pasos-aprobacion.css';

export default function PasosDelEquipo({ actividad, kind, personaId }) {
  const accion = useStoreOpcional()?.accionDelEquipo ?? null;
  const [enCamino, setEnCamino] = useState({});
  const [error, setError] = useState('');
  // Uno tras otro: cada respuesta trae la vista entera y no debe pisar la siguiente.
  const cola = useRef(Promise.resolve());
  const pasos = (Array.isArray(actividad?.pasos) ? actividad.pasos : [])
    .map((paso) => (paso.id in enCamino ? { ...paso, hecho: enCamino[paso.id] } : paso));
  if (!pasos.length) return null;
  const vista = { ...actividad, pasos };
  const lectura = actividad.estado === 'hecha' || !accion;

  const marcar = (pasoId, hecho) => {
    setError('');
    setEnCamino((previo) => ({ ...previo, [pasoId]: hecho }));
    cola.current = cola.current.then(async () => {
      const r = await accion([{ op: 'equipo.marcar_paso', args: { tipo: kind, id: actividad.id, pasoId, hecho } }], { personaId });
      if (!r?.ok) setError(r?.error || 'No se pudo guardar. Vuelve a intentarlo.');
      setEnCamino((previo) => {
        if (previo[pasoId] !== hecho) return previo;
        const { [pasoId]: _listo, ...resto } = previo;
        return resto;
      });
    });
  };

  return (
    <section className={`detalle-seccion pasos-actividad${progresoPasos(vista).completos ? ' is-completa' : ''}`} aria-label="Pasos">
      <header>
        <h3 className="detalle-rotulo"><IconListaTareas aria-hidden="true" />Pasos<span className="detalle-rotulo-dato tnum" aria-live="polite">{textoProgresoPasos(vista)}</span></h3>
      </header>
      <ol>
        {pasos.map((paso) => (
          <li key={paso.id} data-hecho={paso.hecho || undefined}>
            <label>
              <input type="checkbox" checked={paso.hecho === true} disabled={lectura} onChange={(evento) => marcar(paso.id, evento.target.checked)} />
              <span>{paso.texto}</span>
            </label>
          </li>
        ))}
      </ol>
      {error && <p className="acciones-equipo-aviso" role="alert">{error}</p>}
    </section>
  );
}
