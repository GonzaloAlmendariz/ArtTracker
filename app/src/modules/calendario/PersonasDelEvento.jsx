// Quiénes van al evento: un botón con sus nombres que abre la lista del equipo.
import { useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { Avatar } from '../../components/ui.jsx';
import { IconActual, IconEquipo } from '../../lib/icons.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';

const CUANTOS_NOMBRES = 2;

export default function PersonasDelEvento({ responsables, elegidas, onCambio }) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  const puestas = elegidas.map((id) => responsables.find((r) => r.id === id)).filter(Boolean);
  const nombres = puestas.length > CUANTOS_NOMBRES
    ? `${puestas[0].nombre} y ${puestas.length - 1} más` : puestas.map((r) => r.nombre).join(' y ');
  const visibles = responsables.filter((r) => r.estado !== 'retirado' || elegidas.includes(r.id));
  return (
    <Popover isOpen={abierto} onOpenChange={setAbierto} placement="below" alignment="start" label="Personas del evento" closeButtonLabel="Cerrar"
      className="cal-personas-globo"
      content={montado ? (
        <div className="cal-personas-lista" role="group" aria-label="Personas del evento">
          {visibles.map((r) => (
            <button key={r.id} type="button" aria-pressed={elegidas.includes(r.id)} onClick={() => onCambio(r.id)}>
              <Avatar resp={r} title="" /><span>{r.nombre}</span>{elegidas.includes(r.id) && <IconActual aria-hidden="true" />}
            </button>
          ))}
        </div>
      ) : <span />}>
      {(trigger) => (
        <button {...trigger} type="button" className="cal-dato cal-dato-personas" data-vacio={!puestas.length || undefined}
          aria-label={puestas.length ? `Personas: ${puestas.map((r) => r.nombre).join(', ')}` : 'Personas'}>
          {puestas.length ? puestas.slice(0, 3).map((r) => <Avatar key={r.id} resp={r} title="" />) : <IconEquipo aria-hidden="true" />}
          <span>{nombres || 'Personas'}</span>
        </button>
      )}
    </Popover>
  );
}
