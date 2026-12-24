// El orden de las micros en el detalle de su macro, y de las macros en el de su fase: con el dedo no hay otro
// lugar donde cambiarlo. "Ordenar por fecha" sale solo si alguna quedó antes de
// otra con fecha anterior; no se ordenan solas, porque puede ser a propósito.
import { useRef } from 'react';
import { IconArrastrar, IconOrdenar } from '../../lib/icons.js';
import { fechasDeTramo, ordenPorFecha } from '../../lib/lista-del-plan.js';
import { useArrastreDeLista } from '../../lib/use-arrastre-de-lista.js';
import './orden-de-actividades.css';

export default function OrdenDeActividades({ actividades, label, hecho, onOrdenar }) {
  const listaRef = useRef(null);
  const ids = actividades.map((x) => x.id);
  const { arrastre, agarrar, mover } = useArrastreDeLista({ listaRef, ids, dato: 'actividad', onOrdenar });
  const visibles = (arrastre?.orden ?? ids).map((id) => actividades.find((x) => x.id === id)).filter(Boolean);
  const porFecha = ordenPorFecha(actividades);
  return (
    <div className="orden-actividades">
      <ol ref={listaRef} aria-label={label}>
        {visibles.map((x) => (
          <li key={x.id} data-actividad={x.id} data-arrastrando={arrastre?.id === x.id || undefined}>
            <button type="button" className="orden-actividades-agarre" disabled={ids.length < 2} aria-label={`Mover ${x.nombre}. Flechas arriba y abajo`}
              onPointerDown={(evento) => agarrar(evento, x.id)}
              onKeyDown={(evento) => {
                if (evento.key !== 'ArrowUp' && evento.key !== 'ArrowDown') return;
                evento.preventDefault();
                mover(x.id, evento.key === 'ArrowUp' ? -1 : 1);
              }}>
              <IconArrastrar aria-hidden="true" />
            </button>
            <span>{x.nombre}</span>
            <small className="tnum">{fechasDeTramo(x.inicio, x.fin)}</small>
          </li>
        ))}
      </ol>
      {porFecha && (
        <button type="button" className="btn-ghost" onClick={() => onOrdenar(porFecha, porFecha.find((id, i) => id !== ids[i]), hecho)}>
          <IconOrdenar aria-hidden="true" /> Ordenar por fecha
        </button>
      )}
    </div>
  );
}
