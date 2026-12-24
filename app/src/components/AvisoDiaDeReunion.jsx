// La reunión semanal cae en un día sin trabajo (S4, 23 dic): se elige una vez
// entre pasarla al siguiente día hábil y saltar la semana. Lo usan Estado
// semanal y Reuniones.
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { conDia, deIso } from '../lib/notas-plan/dias.js';
import { conReunionMovida } from '../lib/dia-de-reunion.js';
import { actualizarEspacio } from '../lib/espacio.js';
import { IconCalendario } from '../lib/icons.js';
import './aviso-dia-de-reunion.css';

export default function AvisoDiaDeReunion({ reunion }) {
  const { mutate, soloLectura } = useStore();
  const toast = useToast();
  if (!reunion?.sinTrabajo) return null;
  const { motivo, propuesta } = reunion.sinTrabajo;
  const elegir = (fecha, mensaje) => aplicarConDeshacer({
    toast, mutate, mensaje, uniqueID: 'dia-de-reunion',
    siCambioDespues: (d) => { const { [reunion.original]: _elegida, ...resto } = conReunionMovida(d, reunion.original, null); return actualizarEspacio({ reunionesMovidas: resto })(d); },
    cambio: (d) => actualizarEspacio({ reunionesMovidas: conReunionMovida(d, reunion.original, fecha) })(d),
  });
  return (
    <div className="aviso-reunion" role="group" aria-label="Día de la reunión">
      <span className="aviso-reunion-texto"><IconCalendario aria-hidden="true" /><span>El {conDia(deIso(reunion.original))} no se trabaja: {motivo}</span></span>
      {!soloLectura && (
        <span className="aviso-reunion-acciones">
          <button type="button" className="btn-cta" onClick={() => elegir(propuesta, `La reunión pasó al ${conDia(deIso(propuesta))}`)}>Pasar al {conDia(deIso(propuesta))}</button>
          <button type="button" className="btn-ghost" onClick={() => elegir(null, 'Esta semana no hay reunión')}>Saltar esta semana</button>
        </span>
      )}
    </div>
  );
}
