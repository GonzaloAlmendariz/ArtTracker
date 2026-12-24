// Con las cuatro semanas libres, su ficha muestra lo que podría tomar: lo que
// no tiene responsable y lo de quien está con carga de más.
import { useMemo } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Avatar } from '../../components/ui.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { IconAlerta } from '../../lib/icons.js';
import { pasarA, trabajoParaTomar } from '../../lib/quien-la-toma.js';

export default function TrabajoLibre({ data, persona, hoy, libre, mutate }) {
  const toast = useToast();
  const actividades = useMemo(() => (libre ? trabajoParaTomar(data, persona.id, { hoy }) : []), [data, persona.id, hoy, libre]);
  if (!actividades.length) return null;
  const pasar = (x) => aplicarConDeshacer({
    toast, mutate,
    cambio: pasarA(x, x.de?.id ?? null, persona.id, x.de ? `Carga: ${x.de.nombre} tenía carga de más la semana del ${fmtCorto(x.semana)}` : 'No tenía responsable'),
    mensaje: `"${x.nombre}" pasó a ${persona.nombre}`,
    uniqueID: 'quien-la-toma',
  });
  return (
    <section className="panel fic-bloque" aria-label="Actividades que puede tomar">
      <h2>Actividades que puede tomar</h2>
      <ul className="fic-tomar">
        {actividades.map((x) => (
          <li key={x.id}>
            <IconoProyecto proyecto={x.proyecto} />
            <div>
              <strong>{x.nombre}</strong>
              <small>{x.proyecto.nombre}, {x.inicio === x.fin ? fmtCorto(x.inicio) : `${fmtCorto(x.inicio)} al ${fmtCorto(x.fin)}`}</small>
              <span className="fic-tomar-datos">
                <span>{x.de ? <><Avatar resp={x.de} title="" />{x.de.nombre}, con carga de más</> : 'Sin responsable'}</span>
                {!x.enProyecto && <span className="toma-aviso"><IconAlerta aria-hidden="true" />No está en el proyecto</span>}
              </span>
            </div>
            <Button label={`Pasar a ${persona.nombre}`} variant="secondary" size="sm" onClick={() => pasar(x)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
