// Bajo la nota, al encargar algo con día: lo que esa persona ya tiene esa
// semana. Con cero o una actividad no se dice nada.
import { useMemo, useState } from 'react';
import { LineaConFecha } from '../../../components/LineasDeProyecto.jsx';
import Plegable from '../../../components/Plegable.jsx';
import { Avatar } from '../../../components/ui.jsx';
import { IconDesplegar } from '../../../lib/icons.js';
import { loDeEsaSemana } from '../../../lib/lo-de-esa-semana.js';

const DESDE = 2;

function DeUna({ persona, tareas, porId }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <li>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <Avatar resp={persona} /><span>{persona.nombre.split(' ')[0]} tiene {tareas.length} más esa semana</span><IconDesplegar className="lin-flecha" aria-hidden="true" />
      </button>
      <Plegable abierto={abierto}>
        <ul>{tareas.map((t) => <LineaConFecha key={t.id} e={t} porId={porId}><span>{t.proyecto.nombre}</span></LineaConFecha>)}</ul>
      </Plegable>
    </li>
  );
}

// `encargos`: [{ personaId, fecha }].
export default function LoDeEsaSemana({ data, encargos, porId }) {
  const clave = encargos.map((e) => `${e.personaId}:${e.fecha}`).join();
  const filas = useMemo(() => {
    const vistos = new Set();
    return encargos.flatMap(({ personaId, fecha }) => {
      const persona = porId(personaId);
      const tareas = persona ? loDeEsaSemana(data, personaId, fecha) : [];
      const suya = `${personaId}:${tareas[0]?.id}`;
      if (tareas.length < DESDE || vistos.has(suya)) return [];
      vistos.add(suya);
      return [{ clave: suya, persona, tareas }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, clave, porId]);
  if (!filas.length) return null;
  return <ul className="np-esa-semana">{filas.map((f) => <DeUna key={f.clave} persona={f.persona} tareas={f.tareas} porId={porId} />)}</ul>;
}
