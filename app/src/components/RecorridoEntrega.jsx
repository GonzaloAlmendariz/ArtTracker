import { Fragment } from 'react';
import { Avatar } from './ui.jsx';
import IconoPaso from '../modules/proyectos/IconoPaso.jsx';
import { IconActual } from '../lib/icons.js';
import './recorrido-entrega.css';

const DICE = { hecho: 'Terminado', ahora: 'Ahora', luego: 'Falta' };
const MAX_TRAMOS = 12;

// El recorrido de una entrega (dueño, 23 dic): un paso tras otro, cada tipo con
// su icono de siempre. Lo terminado va lleno y con visto; el paso de ahora, en
// una pastilla con su nombre y su responsable; lo que falta, solo el contorno.
// La forma lo dice sin depender del color.
export default function RecorridoEntrega({ pasos, personas = [] }) {
  return (
    <span className="cadena" data-largo={pasos.length > 3 || undefined}>
      {pasos.map((p, k) => {
        const quien = personas.find((x) => x.id === p.quien);
        return (
          <Fragment key={p.id}>
            {k > 0 && <i className="cadena-tramo" data-e={pasos[k - 1].estado} aria-hidden="true" />}
            <span className="cadena-paso" data-e={p.estado} title={quien ? `${p.nombre}, ${quien.nombre}` : p.nombre}>
              <span className="sr-only">{DICE[p.estado]}: </span>
              <span className="cadena-punto" aria-hidden="true">
                {p.tipo ? <IconoPaso tipo={p.tipo} oculto /> : <i className="cadena-suelto" />}
                <span className="cadena-visto"><IconActual strokeWidth={3.5} /></span>
              </span>
              <span className="cadena-nombre">{p.nombre}</span>
              {quien && <Avatar resp={quien} title={quien.nombre} />}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

// Cuánto va de la lista de pasos de una tarea: un tramo por paso y la cuenta.
export function AvancePasos({ avance }) {
  if (!avance) return null;
  const { hechos, total } = avance;
  return (
    <span className="avance-pasos">
      {total <= MAX_TRAMOS && (
        <span className="avance-pasos-barra" aria-hidden="true">
          {Array.from({ length: total }, (_, k) => <i key={k} data-hecho={k < hechos || undefined} />)}
        </span>
      )}
      <span className="tnum">{hechos} de {total} {total === 1 ? 'paso' : 'pasos'}</span>
    </span>
  );
}
