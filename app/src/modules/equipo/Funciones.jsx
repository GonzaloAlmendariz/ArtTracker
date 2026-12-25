// Equipo › Funciones: una fila por proyecto y, en ella, cada función con la
// cara, el nombre y lo pendiente de quien la tiene. Tocar una casilla abre sus
// pendientes y deja cambiar de persona. Arriba, el equipo: al tocar a alguien
// se resalta lo suyo. Lo que falta trae a quien ya hace ese trabajo, y se
// confirma con un toque. El lápiz edita el proyecto entero.
import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import EditorFunciones, { guardarFunciones } from '../../components/EditorFunciones.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import PanelFuncion from '../../components/PanelFuncion.jsx';
import { Hueco } from '../../components/Piezas.jsx';
import { Avatar, EmptyState, IconButton, ViewRegion } from '../../components/ui.jsx';
import { colorPintado } from '../../lib/colorProyecto.js';
import { asignacionesDe, contar, fmtCorto, hoyISO, RESPONSABILIDAD_LABEL } from '../../lib/domain.js';
import { pendientesDeFuncion, propuestasDeFunciones, quienHaceLaFuncion } from '../../lib/funciones-a-cargo.js';
import { IconAgregar, IconActual, IconEditar, IconHerramienta, IconProyecto } from '../../lib/icons.js';
import { nombreCorto } from '../../lib/team-management.js';
import { useConSalida } from '../../lib/use-con-salida.js';
import './funciones-equipo.css';

// Las caras de una función. Al guardar, la nueva entra en su sitio mientras
// sale la anterior.
const claveDe = (x) => x.clave;
function Caras({ lista, cara, llena = null, children }) {
  const visibles = useConSalida(lista, claveDe, 240);
  let i = -1;
  return (
    <dd>
      {visibles.map(({ x, sale }) => {
        i += 1;
        return sale
          ? <span key={`sale:${x.clave}`} className="fun-cara" data-sale="" style={{ '--i': i }} inert>{cara(x)}</span>
          : <span key={x.clave} className="fun-cara" data-llena={llena != null ? '' : undefined} style={llena ? { '--turno': llena } : undefined}>{cara(x)}</span>;
      })}
      {children}
    </dd>
  );
}

// "3 pendientes, 23 jul". Con atraso, eso es lo que se dice. Sin nada, vacío.
function resumen({ grupos, siguiente, atrasados, porRevisar }) {
  if (porRevisar.length) return `${porRevisar.length} por revisar`;
  if (!grupos.length) return '';
  if (atrasados === grupos.length) return `${atrasados} con atraso`;
  const cuantos = contar(grupos.length, 'pendiente', 'pendientes');
  if (atrasados) return `${cuantos}, ${atrasados} con atraso`;
  return siguiente ? `${cuantos}, ${fmtCorto(siguiente)}` : cuantos;
}

export default function Funciones({ data, tablero, mutate, abrirProyecto, lectura = false }) {
  const [elegida, setElegida] = useState(null);
  const [editando, setEditando] = useState(null);
  const [viendo, setViendo] = useState(null);
  // Las que se acaban de confirmar se llenan de color, una tras otra.
  const [llenas, setLlenas] = useState(() => new Map());
  const toast = useToast();
  const hoy = hoyISO();
  const { filas, personas, hayParticipantes } = tablero;
  const porId = new Map(personas.map(({ persona }) => [persona.id, persona]));
  // Lo que se lee bajo cada nombre y a quién proponer donde falta alguien.
  const lecturas = useMemo(() => new Map(filas.map(({ proyecto: p, celdas, faltan }) => [p.id, {
    propuestas: lectura ? {} : propuestasDeFunciones(data, p.id, faltan),
    debajo: new Map(Object.entries(celdas).flatMap(([funcion, suyas]) => {
      const otra = lectura ? null : quienHaceLaFuncion(data, p.id, funcion);
      const quien = otra && data.responsables.find((x) => x.id === otra.personaId);
      return suyas.filter((x) => x.persona).map((x) => [x.clave, quien
        ? `${nombreCorto(quien, data.responsables)} hace ${otra.cuantas} de ${otra.de}`
        : resumen(pendientesDeFuncion(data, p, funcion, x.persona.id, hoy))]);
    })),
  }])), [data, filas, hoy, lectura]);
  const columnas = [...tablero.funciones, ...(hayParticipantes ? ['participa'] : [])];
  // Si a la persona resaltada la retiran, el tablero vuelve a verse entero.
  const activa = personas.some((x) => x.persona.id === elegida) ? elegida : null;
  // Con alguien sin función queda encendido lo que está por asignar.
  const sinFuncion = activa && filas.some((f) => f.faltan.length) && !filas.some((f) => f.personaIds.has(activa));
  const encendida = (f) => !activa || f.personaIds.has(activa) || (sinFuncion && f.faltan.length > 0);
  const alternar = (id) => setElegida(activa === id ? null : id);
  const proyecto = editando && data.proyectos.find((p) => p.id === editando.proyectoId);
  const panel = viendo && { proyecto: data.proyectos.find((p) => p.id === viendo.proyectoId), persona: data.responsables.find((r) => r.id === viendo.personaId) };
  const rotulo = (id) => (id === 'participa' ? 'Sin función' : RESPONSABILIDAD_LABEL[id]);
  // Una función o varias de un proyecto, con quien se propuso.
  const confirmar = (p, funciones) => {
    const { propuestas } = lecturas.get(p.id);
    const antes = asignacionesDe(data, p.id);
    const nuevas = funciones.map((funcion) => ({ responsabilidad: funcion, sujetoTipo: 'persona', responsableId: propuestas[funcion].personaId, recurso: null }));
    setLlenas(new Map(funciones.map((funcion, i) => [`${p.id}:${funcion}`, i])));
    const [una] = nuevas;
    guardarFunciones({
      toast, mutate, data, proyecto: p, antes, despues: [...antes, ...nuevas],
      mensaje: nuevas.length === 1 ? `${rotulo(una.responsabilidad)} quedó a cargo de ${porId.get(una.responsableId).nombre}` : `${nuevas.length} funciones confirmadas en ${p.nombre}`,
    });
  };
  const cara = (p, funcion, { clave, persona, herramienta }) => (persona ? (
    <button key={clave} type="button" className="fun-persona" title={persona.nombre} data-activa={activa === persona.id ? '' : undefined}
      aria-label={[persona.nombre, funcion !== 'participa' && rotulo(funcion), lecturas.get(p.id).debajo.get(clave)].filter(Boolean).join(', ')}
      data-fuera={activa && activa !== persona.id ? '' : undefined}
      onClick={() => (funcion === 'participa' ? alternar(persona.id) : setViendo({ proyectoId: p.id, funcion, personaId: persona.id }))}>
      <Avatar resp={persona} title="" /><span>{nombreCorto(persona, data.responsables)}{lecturas.get(p.id).debajo.get(clave) && <small className="tnum">{lecturas.get(p.id).debajo.get(clave)}</small>}</span>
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
          {filas.map(({ proyecto: p, celdas, participan, faltan }, n) => {
            const { propuestas } = lecturas.get(p.id);
            const propuestos = Object.keys(propuestas);
            return (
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
                      <Caras lista={lista} cara={(x) => cara(p, id, x)} llena={llenas.get(`${p.id}:${id}`) ?? null}>
                        {falta && propuestas[id] && (
                          <button type="button" className="fun-persona fun-propuesta" data-tono={id === 'coordina' ? 'warn' : undefined} title={porId.get(propuestas[id].personaId).nombre}
                            aria-label={`Confirmar a ${porId.get(propuestas[id].personaId).nombre} en ${rotulo(id)} de ${p.nombre}. ${propuestas[id].motivo}`}
                            onClick={() => confirmar(p, [id])}>
                            <Avatar resp={porId.get(propuestas[id].personaId)} title="" />
                            <span>{nombreCorto(porId.get(propuestas[id].personaId), data.responsables)}<small className="tnum">{propuestas[id].motivo}</small></span>
                            <IconAgregar aria-hidden="true" />
                          </button>
                        )}
                        {falta && !propuestas[id] && <Hueco Icon={IconAgregar} data-tono={id === 'coordina' ? 'warn' : undefined} aria-label={`Asignar ${rotulo(id)} en ${p.nombre}`} onClick={() => setEditando({ proyectoId: p.id, funcion: id })}>Asignar</Hueco>}
                      </Caras>
                    </div>
                  );
                })}
                {propuestos.length > 1 && (
                  <div className="fun-confirmar"><button type="button" className="btn-ghost" onClick={() => confirmar(p, propuestos)}><IconActual aria-hidden="true" /> Confirmar las {propuestos.length}</button></div>
                )}
              </dl>
              {!lectura && <IconButton className="fun-lapiz" label={`Editar funciones de ${p.nombre}`} tooltip="Editar funciones" Icon={IconEditar} onClick={() => setEditando({ proyectoId: p.id, funcion: null })} />}
            </li>
            );
          })}
        </ul>
      </div>
      {panel?.persona && panel.proyecto && <PanelFuncion key={`${viendo.proyectoId}:${viendo.funcion}:${viendo.personaId}`} data={data} {...panel} funcion={viendo.funcion} mutate={lectura ? null : mutate} onCerrar={() => setViendo(null)} />}
      {proyecto && <EditorFunciones data={data} proyecto={proyecto} mutate={mutate} funcion={editando.funcion} onCerrar={() => setEditando(null)} />}
    </ViewRegion>
  );
}
