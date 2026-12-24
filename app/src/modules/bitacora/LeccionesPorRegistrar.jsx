// Actividades que terminaron con varios cambios de fecha: se ofrece registrar la
// lección con lo ocurrido ya escrito. Descartada, no vuelve a salir.
import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { IconButton } from '../../components/ui.jsx';
import { descartarLeccionDe, leccionDeActividad, leccionesPorRegistrar, tramoDeCambios } from '../../lib/lecciones.js';
import { IconCerrar } from '../../lib/icons.js';
import FormularioLeccion from './FormularioLeccion.jsx';
import { conColor } from './ProyectosEnBarra.jsx';
import './lecciones.css';

const A_LA_VISTA = 3;

export default function LeccionesPorRegistrar({ data, mutate, proyectoId = null }) {
  const toast = useToast();
  const [abierta, setAbierta] = useState(null);
  const propuestas = useMemo(() => leccionesPorRegistrar(data, { proyectoId }).slice(0, A_LA_VISTA), [data, proyectoId]);
  return (
    <>
      {propuestas.length > 0 && (
        <section className="lec-propuestas" aria-labelledby="lec-propuestas">
          <h3 id="lec-propuestas">Lecciones por registrar</h3>
          <ul>
            {propuestas.map((x) => {
              const proyecto = data.proyectos.find((p) => p.id === x.proyectoId);
              return (
                <li key={x.clave} style={conColor(proyecto)}>
                  <IconoProyecto proyecto={proyecto} size="compacto" />
                  <span><strong>{x.nombre}</strong><small>{tramoDeCambios(x)}</small></span>
                  <button type="button" className="btn-ghost" onClick={() => setAbierta(leccionDeActividad(x))}>Registrar</button>
                  <IconButton label={`Descartar la lección de ${x.nombre}`} tooltip="Descartar" Icon={IconCerrar}
                    onClick={() => aplicarConDeshacer({ toast, mutate, cambio: descartarLeccionDe(x.clave), colecciones: ['macros', 'micros'], mensaje: 'Lección descartada', uniqueID: 'leccion-descartada' })} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {abierta && <FormularioLeccion data={data} mutate={mutate} propuesta={abierta} onCerrar={() => setAbierta(null)} />}
    </>
  );
}
