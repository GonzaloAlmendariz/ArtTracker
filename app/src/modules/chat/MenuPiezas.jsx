// Lista de sugerencias del cuadro del chat al escribir «@», «#», «$» o «/».
// 21 dic, dueño: «no es para nada intuitivo, no se ve bien ni profesional».
// Cada fila dice qué es antes de leerla: la cara de la persona, el icono del
// proyecto, un documento para el entregable o un calendario para la fecha.
// El nombre va sin signo y con lo escrito en negrita; debajo, de qué proyecto
// es o qué día cae. Como en el menú del editor de notas (MenuReferencias),
// las filas van agrupadas con su título; al pie, cómo moverse y elegir.
import { useEffect, useRef } from 'react';
import { IconAbrir, IconCalendario, IconEntregable, IconVolver } from '../../lib/icons.js';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import Avatar from './Avatar.jsx';

const TITULOS = { '@': 'Personas', '#': 'Proyectos y entregables', $: 'Fechas', '/': 'Comandos' };
const GRUPOS = { persona: 'Personas', proyecto: 'Proyectos', entregable: 'Entregables', fecha: 'Fechas' };
const AYUDA_PROYECTOS = <><kbd>Enter</kbd> ver sus entregables · </>;

// Sin tildes ni mayúsculas, letra por letra, para marcar lo escrito dentro
// del nombre sin perder su posición.
const base = (c) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() || c;

export function Resaltado({ texto, consulta }) {
  const letras = [...String(texto)];
  const aguja = [...String(consulta ?? '').trim()].map(base).join('');
  const i = aguja ? letras.map(base).join('').indexOf(aguja) : -1;
  // Cada letra cuenta como una sola tras quitarle la tilde: la posición vale.
  if (i < 0 || letras.map(base).join('').length !== letras.length) return texto;
  return (
    <>
      {letras.slice(0, i).join('')}
      <b>{letras.slice(i, i + aguja.length).join('')}</b>
      {letras.slice(i + aguja.length).join('')}
    </>
  );
}

function Marca({ opcion, proyectos }) {
  if (opcion.comando) return <span className="chat-sug-marca chat-sug-marca--signo" aria-hidden="true">/</span>;
  if (opcion.clase === 'persona') return <Avatar nombre={opcion.etiqueta} clave={opcion.valor} tamano="chica" />;
  if (opcion.clase === 'proyecto') {
    const proyecto = proyectos?.find((p) => p.id === opcion.valor);
    if (proyecto) return <span className="chat-sug-proyecto" aria-hidden="true"><IconoProyecto proyecto={proyecto} size="grande" /></span>;
  }
  const Icono = opcion.clase === 'fecha' ? IconCalendario : IconEntregable;
  return <span className="chat-sug-marca" data-clase={opcion.clase} aria-hidden="true"><Icono size={15} /></span>;
}

// Debajo del nombre: de qué proyecto es el entregable, qué día es la fecha.
function detalleDe(opcion) {
  if (opcion.comando) return opcion.detalle;
  if (opcion.clase === 'entregable') return String(opcion.detalle ?? '').replace(/^Entregable · /, 'Entregable de ');
  if (opcion.clase === 'proyecto') return opcion.detalle === 'Todo el proyecto' ? 'Nombrar el proyecto entero' : 'Proyecto';
  return opcion.detalle ?? null;
}

export default function MenuPiezas({ disparador, consulta, opciones, elegida, proyectos, proyectoAbierto = null, onElegir, onAbrir, onVolver, onSenalar }) {
  const listaRef = useRef(null);
  // La fila elegida con las flechas siempre queda a la vista.
  useEffect(() => {
    listaRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [elegida]);
  const titulo = proyectoAbierto ? `Entregables de ${proyectoAbierto.nombre}` : TITULOS[disparador] ?? 'Sugerencias';
  return (
    <div className="chat-sugerencias">
      {proyectoAbierto && (
        <div className="chat-sug-dentro">
          <button type="button" className="chat-sug-volver" onMouseDown={(e) => { e.preventDefault(); onVolver(); }} aria-label="Volver a los proyectos">
            <IconVolver size={14} aria-hidden="true" />Proyectos
          </button>
          <span className="chat-sug-dentro-nombre">
            <span className="chat-sug-proyecto" aria-hidden="true"><IconoProyecto proyecto={proyectoAbierto} size="grande" /></span>
            {proyectoAbierto.nombre}
          </span>
        </div>
      )}
      {proyectoAbierto && !opciones.length && <p className="chat-sug-vacio">Ningún entregable de este proyecto se llama así.</p>}
      <div ref={listaRef} className="chat-menu-piezas" role="listbox" aria-label={titulo}>
        {agrupar(opciones, Boolean(proyectoAbierto)).map((grupo) => (
          <div key={grupo.nombre} className="chat-sug-grupo" role="group" aria-label={grupo.nombre}>
            <span className="chat-sug-grupo-titulo" aria-hidden="true">{grupo.nombre}</span>
            {grupo.filas.map(({ o, i }) => {
              // Dentro de un proyecto no se repite de qué proyecto es cada entregable.
              const detalle = proyectoAbierto && o.clase === 'entregable' ? null : detalleDe(o);
              return (
                <button
                  key={o.comando ?? `${o.clase}:${o.valor}`}
                  type="button"
                  role="option"
                  aria-selected={i === elegida}
                  onMouseDown={(e) => { e.preventDefault(); onElegir(o); }}
                  onMouseEnter={() => onSenalar(i)}
                >
                  <Marca opcion={o} proyectos={proyectos} />
                  <span className="chat-sug-texto">
                    <span className="chat-sug-nombre">
                      {o.comando ? <Resaltado texto={o.visible} consulta={`/${consulta}`} /> : <Resaltado texto={o.etiqueta ?? o.visible} consulta={consulta} />}
                    </span>
                    {detalle && <small>{detalle}</small>}
                  </span>
                  {o.abre && !proyectoAbierto && (
                    <span
                      className="chat-sug-entrar"
                      aria-hidden="true"
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onAbrir(o.valor); }}
                    >
                      Entregables<IconAbrir size={14} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="chat-sug-pie" aria-hidden="true">
        <span className="chat-sug-ayuda">
          <kbd>↑</kbd><kbd>↓</kbd> moverse · {opciones[elegida]?.abre && !proyectoAbierto ? AYUDA_PROYECTOS : <><kbd>Enter</kbd> elegir · </>}
          {proyectoAbierto ? <><kbd>←</kbd> volver · </> : null}<kbd>Esc</kbd> cerrar
        </span>
      </p>
    </div>
  );
}

// Filas seguidas de la misma clase van bajo un mismo título; cada una guarda
// su posición en la lista para las flechas.
function agrupar(opciones, dentro = false) {
  const grupos = [];
  opciones.forEach((o, i) => {
    const nombre = o.comando ? 'Comandos' : o.grupo ?? (dentro && o.clase === 'proyecto' ? 'Proyecto' : GRUPOS[o.clase] ?? 'Sugerencias');
    const ultimo = grupos.at(-1);
    if (ultimo?.nombre === nombre) ultimo.filas.push({ o, i });
    else grupos.push({ nombre, filas: [{ o, i }] });
  });
  return grupos;
}
