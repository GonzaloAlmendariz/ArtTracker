// Las fechas de una entrega que se repite, en puntos: entregada, en revisión,
// la que sigue y las que faltan. Tocar una abre esa semana en el detalle.
import { useState } from 'react';
import { IconHecha } from '../../lib/icons.js';
import { fmtCorto } from '../../lib/domain.js';
import { parteDeSerie, puntoDe, puntosALaVista } from '../../lib/filas-entregables.js';
import '../../components/serie-puntos.css';

const DICHO = { entregado: 'entregado', revision: 'en revisión', visto_bueno: 'con visto bueno', pendiente: 'pendiente' };

export default function PuntosDeSerie({ serie, frente, onElegir }) {
  const [todas, setTodas] = useState(false);
  const visibles = puntosALaVista(serie, frente, todas);
  const ocultas = serie.entregables.length - visibles.length;
  return (
    <span className="serie-puntos" role="group" aria-label={`Fechas de ${serie.base}`}>
      {visibles.map((e) => {
        const punto = puntoDe(e);
        const n = parteDeSerie(e.nombre)?.n;
        return (
          <button key={e.id} type="button" className="serie-punto tnum" data-punto={punto} data-entrega={e.id} tabIndex={-1}
            aria-current={e === frente ? 'true' : undefined}
            aria-label={`${serie.unidad} ${n}, ${fmtCorto(e.fecha)}, ${DICHO[punto]}`} onClick={() => onElegir(e.id)}>
            <i aria-hidden="true">{punto === 'entregado' && <IconHecha />}</i>
            {fmtCorto(e.fecha)}
          </button>
        );
      })}
      {(ocultas > 0 || todas) && (
        <button type="button" className="serie-punto serie-punto--mas" onClick={() => setTodas(!todas)}>
          {todas ? 'Ver menos' : `Ver las ${serie.entregables.length}`}
        </button>
      )}
    </span>
  );
}
