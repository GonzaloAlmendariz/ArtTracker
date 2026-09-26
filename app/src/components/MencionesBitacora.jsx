import { fmtCorto } from '../lib/domain.js';
import { mencionesDe } from '../lib/menciones.js';
import './menciones-bitacora.css';

// Lo que se dijo de esta pieza en la bitácora (U11): lectura, sin editar.
// Se muestran las tres menciones más recientes y cuántas más hay.
const VISIBLES = 3;

export default function MencionesBitacora({ data, clase, id, nombre }) {
  const menciones = mencionesDe(data, { clase, id });
  const restantes = menciones.length - VISIBLES;
  return (
    <section className="menciones-bitacora" aria-label={`Menciones en la bitácora de ${nombre}`}>
      <span className="micro-label">En la bitácora</span>
      {menciones.length === 0 ? (
        <p className="menciones-bitacora-vacio">Ninguna nota la menciona todavía. Al escribir en la bitácora, «#» la vincula aquí.</p>
      ) : (
        <ol className="menciones-bitacora-lista">
          {menciones.slice(0, VISIBLES).map((mencion, indice) => (
            <li key={`${mencion.entradaId}-${indice}`}>
              <span>{mencion.texto}</span>
              <small className="tnum">{fmtCorto(mencion.fecha)}{mencion.autor ? ` · ${mencion.autor}` : ''}</small>
            </li>
          ))}
        </ol>
      )}
      {restantes > 0 && <small className="menciones-bitacora-mas">y {restantes} {restantes === 1 ? 'mención más' : 'menciones más'} en la bitácora</small>}
    </section>
  );
}
