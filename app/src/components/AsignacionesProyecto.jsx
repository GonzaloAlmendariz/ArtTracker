// Funciones de un proyecto: se leen aquí y se cambian con el lápiz, en el mismo
// editor que usa Equipo › Funciones.
import { useState } from 'react';
import { RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO } from '../lib/domain.js';
import { DETALLE_FUNCION, funcionesDeProyecto } from '../lib/funciones-equipo.js';
import { funcionesNecesarias } from '../lib/funciones-plan.js';
import { IconAgregar, IconEditar, IconHerramienta } from '../lib/icons.js';
import { proyectoFinalizado } from '../lib/project-lifecycle.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import EditorFunciones from './EditorFunciones.jsx';
import { Hueco } from './Piezas.jsx';
import { Avatar } from './ui.jsx';
import './funciones.css';

export default function AsignacionesProyecto({ data, proyecto, mutate }) {
  const { soloLectura = false } = useStoreOpcional() ?? {};
  const finalizado = proyectoFinalizado(proyecto);
  const lectura = finalizado || soloLectura;
  const [editando, setEditando] = useState(null);
  const celdas = funcionesDeProyecto(data, proyecto.id);
  const puestas = RESPONSABILIDADES_PROYECTO.filter((id) => celdas[id].length);
  // Solo se reclaman las que pide su plan; las demás se agregan al editar.
  const faltan = funcionesNecesarias(data, proyecto).filter((id) => !celdas[id].length);
  return (
    <section className="panel ficha-panel fun-proyecto" aria-label="Funciones del proyecto" style={{ '--p-color': colorPintado(proyecto.color) }}>
      {puestas.length > 0 && (
        <dl className="fun-lista">
          {puestas.map((id) => (
            <div key={id}>
              <dt><strong>{RESPONSABILIDAD_LABEL[id]}</strong><small>{DETALLE_FUNCION[id]}</small></dt>
              <dd>
                {celdas[id].map(({ clave, persona, herramienta }) => (
                  <span key={clave} className="fun-persona">
                    {persona ? <Avatar resp={persona} title="" /> : <i className="fun-herramienta"><IconHerramienta aria-hidden="true" /></i>}
                    <span>{persona?.nombre ?? herramienta}</span>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {lectura ? puestas.length === 0 && <p className="fun-nota">Sin funciones asignadas</p> : faltan.length > 0 && (
        <div className="fun-faltan">
          <h3>Sin asignar</h3>
          <div>{faltan.map((id) => <Hueco key={id} Icon={IconAgregar} aria-label={`Asignar ${RESPONSABILIDAD_LABEL[id]}`} onClick={() => setEditando(id)}>{RESPONSABILIDAD_LABEL[id]}</Hueco>)}</div>
        </div>
      )}
      {!lectura && (
        <button type="button" className="btn-ghost fun-editar" onClick={() => setEditando('todas')}><IconEditar aria-hidden="true" /> Editar funciones</button>
      )}
      {finalizado && <p className="fun-nota">Proyecto finalizado. Para cambiar sus funciones hay que reabrirlo desde Cierre.</p>}
      {editando && !lectura && (
        <EditorFunciones data={data} proyecto={proyecto} mutate={mutate} funcion={editando === 'todas' ? null : editando} onCerrar={() => setEditando(null)} />
      )}
    </section>
  );
}
