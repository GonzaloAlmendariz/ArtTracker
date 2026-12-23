// Las observaciones de una ronda como se leen: el mensaje que abre, los puntos
// numerados con su detalle y lo que cierra. Con `onMarcar`, cada punto lleva su
// casilla para comprobarlo en la versión subsanada.
import TextoObservacion, { Parrafos } from './TextoObservacion.jsx';
import './observaciones-ronda.css';

export default function ObservacionesRonda({ observaciones, nombreDe = () => null, onMarcar = null }) {
  const { apertura, puntos, cierre } = observaciones;
  return (
    <div className="observaciones-ronda">
      <div className="observaciones-hoja">
      {!onMarcar && apertura.length > 0 && <p><Parrafos parrafos={apertura} /></p>}
      <ol>
        {puntos.map((p, i) => {
          const estado = p.resuelta ? 'Resuelta' : p.atendida ? `Corregida por ${nombreDe(p.atendidaPor) ?? 'el equipo'}` : null;
          const cuerpo = (
            <TextoObservacion observacion={p}>
              {estado && <small data-tono={p.resuelta ? 'success' : undefined}>{estado}</small>}
            </TextoObservacion>
          );
          return (
            <li key={p.ids[0]}>
              {onMarcar ? (
                <label>
                  <input type="checkbox" checked={p.resuelta} onChange={() => onMarcar(p)} aria-label={`Resuelta: ${p.texto}`} />
                  {cuerpo}
                </label>
              ) : (
                <>
                  <span className="observaciones-numero tnum" aria-hidden="true">{i + 1}</span>
                  {cuerpo}
                </>
              )}
            </li>
          );
        })}
      </ol>
      {!onMarcar && cierre.length > 0 && <p><Parrafos parrafos={cierre} /></p>}
      </div>
    </div>
  );
}
