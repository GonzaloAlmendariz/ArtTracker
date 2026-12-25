// En el Resumen, los días que siguen a un cambio de etapa: lo que otros estudios
// aprendieron en la etapa que empieza. Dos como máximo.
import { useMemo } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { ViewRegion } from '../../components/ui.jsx';
import { leccionesParaElProyecto, TIPO_LECCION_LABEL } from '../../lib/lecciones.js';
import { IconHecha, IconRehacer } from '../../lib/icons.js';
import { quitarLeccionDe } from './quitar-leccion.js';
import './lecciones.css';

export default function LeccionesDeOtros({ data, proyecto, mutate }) {
  const toast = useToast();
  const lecciones = useMemo(() => leccionesParaElProyecto(data, proyecto), [data, proyecto]);
  if (!lecciones.length) return null;
  return (
    <ViewRegion title="Lecciones de otros proyectos" className="lec-de-otros">
      <ul>
        {lecciones.map((l) => {
          const suyo = data.proyectos.find((p) => p.id === l.proyectoId);
          const Icono = l.tipo === 'repetir' ? IconHecha : IconRehacer;
          return (
            <li key={l.id}>
              <div>
                <strong>{l.titulo}</strong>
                {(l.aprendizaje || l.quepaso) && <p>{l.aprendizaje || l.quepaso}</p>}
                <small>
                  <span className="lec-tipo" data-tipo={l.tipo}><Icono aria-hidden="true" />{TIPO_LECCION_LABEL[l.tipo]}</span>
                  {suyo && <span><IconoProyecto proyecto={suyo} size="micro" />{suyo.nombre}</span>}
                </small>
              </div>
              <button type="button" className="btn-ghost" onClick={() => quitarLeccionDe({ data, mutate, toast, leccion: l, proyecto })}>No aplica</button>
            </li>
          );
        })}
      </ul>
    </ViewRegion>
  );
}
