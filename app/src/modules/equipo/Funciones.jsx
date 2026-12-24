// Equipo › Funciones: una fila por proyecto y, en ella, cada función con la
// cara y el nombre de quien la tiene. Arriba, el equipo: al tocar a alguien se
// resalta lo suyo. Asignar y cambiar se hace aquí mismo, con el lápiz.
import { useState } from 'react';
import EditorFunciones from '../../components/EditorFunciones.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { Hueco } from '../../components/Piezas.jsx';
import { Avatar, EmptyState, IconButton, ViewRegion } from '../../components/ui.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { contar, RESPONSABILIDAD_LABEL } from '../../lib/domain.js';
import { IconAgregar, IconEditar, IconHerramienta, IconProyecto } from '../../lib/icons.js';
import { nombreCorto } from '../../lib/team-management.js';
import { useConSalida } from '../../lib/use-con-salida.js';
import './funciones-equipo.css';

// Las caras de una función. Al guardar, la nueva entra en su sitio mientras
// sale la anterior.
const claveDe = (x) => x.clave;
function Caras({ lista, cara, children }) {
  const visibles = useConSalida(lista, claveDe, 240);
  let i = -1;
  return (
    <dd>
      {visibles.map(({ x, sale }) => {
        i += 1;
        return sale
          ? <span key={`sale:${x.clave}`} className="fun-cara" data-sale="" style={{ '--i': i }} inert>{cara(x)}</span>
          : <span key={x.clave} className="fun-cara">{cara(x)}</span>;
      })}
      {children}
    </dd>
  );
}

export default function Funciones({ data, tablero, mutate, abrirProyecto, lectura = false }) {
  const [elegida, setElegida] = useState(null);
  const [editando, setEditando] = useState(null);
  const { filas, personas, hayParticipantes } = tablero;
  const columnas = [...tablero.funciones, ...(hayParticipantes ? ['participa'] : [])];
  // Si a la persona resaltada la retiran, el tablero vuelve a verse entero.
  const activa = personas.some((x) => x.persona.id === elegida) ? elegida : null;
  // Con alguien sin función queda encendido lo que está por asignar.
  const sinFuncion = activa && filas.some((f) => f.faltan.length) && !filas.some((f) => f.personaIds.has(activa));
  const encendida = (f) => !activa || f.personaIds.has(activa) || (sinFuncion && f.faltan.length > 0);
  const alternar = (id) => setElegida(activa === id ? null : id);
  const proyecto = editando && data.proyectos.find((p) => p.id === editando.proyectoId);
  const rotulo = (id) => (id === 'participa' ? 'Sin función' : RESPONSABILIDAD_LABEL[id]);
  const cara = (clave, persona, herramienta) => (persona ? (
    <button key={clave} type="button" className="fun-persona" title={persona.nombre} aria-pressed={activa === persona.id}
      aria-label={`${persona.nombre}: resaltar lo suyo`} data-fuera={activa && activa !== persona.id ? '' : undefined} onClick={() => alternar(persona.id)}>
      <Avatar resp={persona} title="" /><span>{nombreCorto(persona, data.responsables)}</span>
    </button>
  ) : (
    <span key={clave} className="fun-persona" title={herramienta} data-fuera={activa ? '' : undefined}>
      <i className="fun-herramienta"><IconHerramienta aria-hidden="true" /></i><span>{herramienta}</span>
    </span>
  ));

  if (!filas.length) {
    return <ViewRegion className="fun-region" label="Funciones por proyecto"><EmptyState variant="compact" Icon={IconProyecto} title="Sin proyectos en marcha" /></ViewRegion>;
  }
  return (
    <ViewRegion className="fun-region" flush label="Funciones por proyecto">
      <div className="fun-equipo" data-muchas={personas.length > 5 ? '' : undefined} role="group" aria-label="Resaltar lo de una persona">
        {personas.map(({ persona, proyectos }) => (
          <button key={persona.id} type="button" className="fun-tarjeta" aria-pressed={activa === persona.id} title={persona.nombre} onClick={() => alternar(persona.id)}>
            <Avatar resp={persona} title="" />
            <span><strong>{nombreCorto(persona, data.responsables)}</strong><small className="tnum">{(proyectos ? contar(proyectos, 'proyecto', 'proyectos') : 'Sin función').split(' ').map((palabra) => <span key={palabra}>{palabra} </span>)}</small></span>
          </button>
        ))}
      </div>
      <div className="fun-tablero">
        <ul>
          {filas.map(({ proyecto: p, celdas, participan, faltan }, n) => (
            <li key={p.id} className="fun-fila" data-destacable={`proyecto:${p.id}`} data-fuera={encendida(filas[n]) ? undefined : ''} style={{ '--p-color': colorPintado(p.color) }}>
              <button type="button" className="fun-proyecto-nombre" onClick={() => abrirProyecto(p.id)} title={`Abrir ${p.nombre}`}>
                <IconoProyecto proyecto={p} size="compacto" /><strong>{p.nombre}</strong>
              </button>
              <dl>
                {columnas.map((id) => {
                  const lista = id === 'participa' ? participan.map((persona) => ({ clave: persona.id, persona })) : celdas[id];
                  const falta = faltan.includes(id) && !lectura;
                  // Una función sin nadie solo ocupa sitio si su plan la pide.
                  if (!lista.length && !falta) return null;
                  return (
                    <div key={id}>
                      <dt>{rotulo(id)}</dt>
                      <Caras lista={lista} cara={(x) => cara(x.clave, x.persona, x.herramienta)}>
                        {falta && <Hueco Icon={IconAgregar} data-tono={id === 'coordina' ? 'warn' : undefined} aria-label={`Asignar ${rotulo(id)} en ${p.nombre}`} onClick={() => setEditando({ proyectoId: p.id, funcion: id })}>Asignar</Hueco>}
                      </Caras>
                    </div>
                  );
                })}
              </dl>
              {!lectura && <IconButton className="fun-lapiz" label={`Editar funciones de ${p.nombre}`} tooltip="Editar funciones" Icon={IconEditar} onClick={() => setEditando({ proyectoId: p.id, funcion: null })} />}
            </li>
          ))}
        </ul>
      </div>
      {proyecto && <EditorFunciones data={data} proyecto={proyecto} mutate={mutate} funcion={editando.funcion} onCerrar={() => setEditando(null)} />}
    </ViewRegion>
  );
}
