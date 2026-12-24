// A quién se espera, qué, desde y hasta cuándo, y el botón para cerrar la
// espera. Es el mismo bloque en el detalle del Plan, el Cronograma y el
// Calendario; cada uno pone su rótulo ("Espera", o "Cierre" si sigue abierta).
import { fmtLargo, hoyISO } from '../lib/domain.js';
import { esperaActiva, esperaVencida, textoEspera } from '../lib/esperas.js';
import './espera-de-actividad.css';

export const rotuloDeEspera = (espera) => (espera?.abierta && !espera.llegoEn ? 'Cierre' : 'Espera');

export default function EsperaDeActividad({ actividad, onLlego = null }) {
  const { espera } = actividad;
  if (!espera) return null;
  const abierta = espera.abierta && !espera.llegoEn;
  const fechas = espera.llegoEn ? [`Llegó el ${fmtLargo(espera.llegoEn)}`] : [
    espera.desde ? `Desde el ${fmtLargo(espera.desde)}` : null,
    espera.hasta ? `respuesta esperada hasta el ${fmtLargo(espera.hasta)}` : null,
  ].filter(Boolean);
  return (
    <span className="espera-actividad">
      <span>{abierta ? textoEspera(espera) : `${espera.de ? `De ${espera.de}` : 'De alguien de fuera'}${espera.que ? `: ${espera.que}` : ''}`}</span>
      {!abierta && fechas.length > 0 && <small className="tnum">{fechas.join(', ')}</small>}
      {!abierta && esperaVencida(espera, hoyISO()) && <small className="espera-actividad-aviso">La respuesta no llegó a tiempo: insiste o mueve la fecha</small>}
      {onLlego && esperaActiva(actividad) && (
        <button type="button" className="btn-ghost" onClick={onLlego}>{abierta ? 'Ya tiene fecha' : 'Llegó la respuesta'}</button>
      )}
    </span>
  );
}
