import { useMemo, useState } from 'react';
import { RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO, hoyISO } from '../lib/domain.js';
import { espacioDe } from '../lib/que-te-toca.js';
import { usePersonaDelEquipo } from '../lib/use-persona-sesion.js';
import { useIrA } from '../app/ir-a.jsx';
import TareaDelEquipo from './TareaDelEquipo.jsx';
import { Avatar, QuietAction, ViewRegion } from './ui.jsx';
import { MarcaEstado } from './Estado.jsx';
import { IconEntregable, IconEnCurso, IconEstadoEspera, IconEstadoPorVencer, IconPendiente } from '../lib/icons.js';
import '../modules/puerto/hoy.css';
import './tu-parte-proyecto.css';

const TOPE = 6;

const conMayuscula = (texto) => String(texto ?? '').replace(/^./, (c) => c.toUpperCase());
const unir = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
// La ruta de la pieza, relativa al proyecto (onNavegar ya la antepone).
const relativa = (ruta) => ruta.replace(/^\/proyectos\/[^/]+\//, '');

export function funcionesDe(proyecto, personaId) {
  return RESPONSABILIDADES_PROYECTO
    .filter((f) => (proyecto.asignaciones ?? []).some((a) => a.responsabilidad === f && a.responsableId === personaId))
    .map((f) => RESPONSABILIDAD_LABEL[f]);
}

// Tu parte (vistas por rol, 16 dic, E3): en la vista del equipo, el proyecto
// abre con lo de la persona: su función, sus productos y sus actividades.
export default function TuParteProyecto({ data, proyecto, onNavegar }) {
  const hoy = hoyISO();
  const personaId = usePersonaDelEquipo(data);
  const espacio = useMemo(() => (personaId ? espacioDe(data, personaId, hoy, { dias: 60 }) : null), [data, personaId, hoy]);
  const [tarea, setTarea] = useState(null);
  const [todo, setTodo] = useState(false);
  const irA = useIrA();
  if (!espacio) return null;
  const productos = espacio.productos.filter((x) => x.proyectoId === proyecto.id);
  const actividades = espacio.cronograma.filter((a) => a.proyectoId === proyecto.id);
  // Una sola lista por cuándo toca: lo atrasado, lo que sigue por fecha y, al
  // final, lo que ya se envió y espera revisión y lo que espera a otra persona.
  const filas = [
    ...productos.map((x) => ({
      clave: x.id, nombre: x.nombre, detalle: null, ruta: x.ruta, texto: x.estado.texto, tono: x.estado.tono, Icono: IconEntregable,
      orden: `${x.estado.tono === 'revision' ? 2 : x.estado.atraso ? 0 : 1}${x.fecha ?? '9999'}`,
    })),
    ...actividades.map((a) => ({
      clave: a.clave, tarea: a.clave, nombre: a.nombre, detalle: a.detalle, ruta: a.ruta, texto: conMayuscula(a.texto),
      tono: a.espera ? 'espera' : a.atraso ? 'por-vencer' : a.enCurso ? 'curso' : 'pendiente',
      Icono: a.espera ? IconEstadoEspera : a.atraso ? IconEstadoPorVencer : a.enCurso ? IconEnCurso : IconPendiente,
      orden: a.espera ? `3${a.desdeEspera ?? ''}` : a.abierta ? '19998' : `${a.atraso ? 0 : 1}${a.atraso || a.enCurso ? a.fin : a.inicio ?? a.fin}`,
    })),
  ].sort((x, y) => x.orden.localeCompare(y.orden));
  const funciones = funcionesDe(proyecto, personaId);
  return (
    <ViewRegion
      eyebrow={funciones.length ? unir(funciones) : undefined}
      title="Tu parte"
      meta={<span className="tnum">{productos.length} {productos.length === 1 ? 'producto' : 'productos'}, {actividades.length} {actividades.length === 1 ? 'actividad' : 'actividades'}</span>}
      className="ficha-resumen-card ficha-tu-parte"
      flush
    >
      {productos.length + actividades.length === 0 ? (
        <p className="hoy-vacio">Nada tuyo pendiente en este proyecto.</p>
      ) : (
        <ul className="hoy-grupo">
          {(todo ? filas : filas.slice(0, TOPE)).map(({ Icono, ...x }) => (
            <li key={x.clave}>
              <button type="button" className="hoy-fila" onClick={() => (x.tarea ? setTarea(x.tarea) : onNavegar?.(relativa(x.ruta)))}>
                <Icono className="hoy-fila-icono" aria-hidden="true" />
                <span className="hoy-fila-texto">
                  <strong>{x.nombre}</strong>
                  {x.detalle && <span className="hoy-fila-linea">{x.detalle}</span>}
                </span>
                <MarcaEstado tono={x.tono} className="hoy-fila-plazo">{x.texto}</MarcaEstado>
              </button>
            </li>
          ))}
        </ul>
      )}
      {tarea && <TareaDelEquipo clave={tarea} personaId={personaId} navegar={irA} onCerrar={() => setTarea(null)} />}
      {filas.length > TOPE && (
        <QuietAction onClick={() => setTodo((v) => !v)}>{todo ? 'Ver menos' : `Ver ${filas.length - TOPE} más`}</QuietAction>
      )}
    </ViewRegion>
  );
}

// El equipo del proyecto, hacia el equipo: quién está y con qué función. Sin
// el medidor ni las funciones sin responsable, que son de coordinación.
export function EquipoDelProyecto({ data, proyecto }) {
  const personas = (data.responsables ?? [])
    .map((r) => ({ r, funciones: funcionesDe(proyecto, r.id) }))
    .filter((x) => x.funciones.length);
  if (!personas.length) return null;
  return (
    <ViewRegion eyebrow="Equipo" title="Personas del proyecto" className="ficha-resumen-card ficha-equipo-proyecto" flush>
      <ul className="hoy-grupo">
        {personas.map(({ r, funciones }) => (
          <li key={r.id}><div className="hoy-fila ficha-equipo-fila">
            <Avatar resp={r} />
            <span className="hoy-fila-texto"><strong>{r.nombre}</strong></span>
            <span className="hoy-fila-plazo hoy-fila-fecha">{unir(funciones)}</span>
          </div></li>
        ))}
      </ul>
    </ViewRegion>
  );
}
