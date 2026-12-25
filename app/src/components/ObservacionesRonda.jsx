// Las observaciones de una ronda como se leen: el mensaje que abre, los puntos
// numerados con su detalle y lo que cierra. Con `onMarcar`, cada punto lleva su
// casilla para comprobarlo en la versión subsanada: primero los que el equipo no
// marcó, y en cada uno lo que respondió. `onFalta(punto, texto)`: se resolvió en
// parte y esto es lo que queda. `preguntas(punto, numero)`: lo que se preguntó
// sobre cada uno.
import { useState } from 'react';
import NotaDeObservacion from './NotaDeObservacion.jsx';
import TextoObservacion, { Parrafos } from './TextoObservacion.jsx';
import { porVerificar } from '../lib/ciclo-a-la-vista.js';
import { IconEstadoVencido } from '../lib/icons.js';
import './observaciones-ronda.css';

function Punto({ punto: p, numero, nombreDe, sinMarcar, onMarcar, onFalta, preguntas }) {
  const [escribiendo, setEscribiendo] = useState(false);
  const estado = p.resuelta ? 'Resuelta' : p.atendida ? `Corregida por ${nombreDe(p.atendidaPor) ?? 'el equipo'}` : null;
  const cuerpo = (
    <TextoObservacion observacion={p}>
      {estado && <small data-tono={p.resuelta ? 'success' : undefined}>{estado}</small>}
      {sinMarcar && !p.resuelta && <small className="observaciones-sin-marcar"><IconEstadoVencido aria-hidden="true" />Sin marcar como corregida</small>}
    </TextoObservacion>
  );
  const enParte = Boolean(p.falta);
  return (
    <li>
      {onMarcar ? (
        <label>
          <input type="checkbox" checked={p.resuelta} ref={(nodo) => { if (nodo) nodo.indeterminate = enParte; }}
            onChange={() => onMarcar(p)} aria-label={`Resuelta: ${p.texto}`} />
          {cuerpo}
        </label>
      ) : (
        <>
          <span className="observaciones-numero tnum" aria-hidden="true">{numero}</span>
          {cuerpo}
        </>
      )}
      {p.respuesta && <NotaDeObservacion rotulo="Qué cambió:" valor={p.respuesta} numero={numero} />}
      {onFalta && !p.resuelta && (
        <>
          <NotaDeObservacion rotulo="Falta:" valor={p.falta} numero={numero} ejemplo="Lo que queda por corregir" escribiendo={escribiendo} onEscribir={setEscribiendo}
            onGuardar={(texto) => onFalta(p, texto)} />
          {!enParte && !escribiendo && (
            <button type="button" className="btn-ghost observaciones-en-parte" aria-label={`Resuelta en parte: ${p.texto}`} onClick={() => setEscribiendo(true)}>En parte</button>
          )}
        </>
      )}
      {preguntas?.(p, numero)}
    </li>
  );
}

export default function ObservacionesRonda({ observaciones, nombreDe = () => null, onMarcar = null, onFalta = null, preguntas = null }) {
  const { apertura, puntos, cierre } = observaciones;
  // Si no marcó ninguna, no es que las demás falten: no usó las casillas.
  const algunaMarcada = puntos.some((p) => p.marcada);
  return (
    <div className="observaciones-ronda">
      <div className="observaciones-hoja">
      {!onMarcar && apertura.length > 0 && <p><Parrafos parrafos={apertura} /></p>}
      <ol>
        {(onMarcar ? porVerificar(puntos) : puntos).map((p) => (
          <Punto key={p.ids[0]} punto={p} numero={puntos.indexOf(p) + 1} nombreDe={nombreDe} sinMarcar={Boolean(onMarcar) && algunaMarcada && !p.marcada}
            onMarcar={onMarcar} onFalta={onMarcar ? onFalta : null} preguntas={preguntas} />
        ))}
      </ol>
      {!onMarcar && cierre.length > 0 && <p><Parrafos parrafos={cierre} /></p>}
      </div>
    </div>
  );
}
