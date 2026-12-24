import { useMemo, useState } from 'react';
import { RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO, hoyISO } from '../lib/domain.js';
import { miDia } from '../lib/que-te-toca.js';
import { usePersonaDelEquipo } from '../lib/use-persona-sesion.js';
import { useIrA } from '../app/ir-a.jsx';
import FilaMiDia, { useAccionesDeFila } from './FilaMiDia.jsx';
import TareaDelEquipo from './TareaDelEquipo.jsx';
import { Avatar, QuietAction, ViewRegion } from './ui.jsx';
import '../modules/puerto/hoy.css';
import './tu-parte-proyecto.css';

const TOPE = 6;

const unir = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);

export function funcionesDe(proyecto, personaId) {
  return RESPONSABILIDADES_PROYECTO
    .filter((f) => (proyecto.asignaciones ?? []).some((a) => a.responsabilidad === f && a.responsableId === personaId))
    .map((f) => RESPONSABILIDAD_LABEL[f]);
}

// Tu parte (vistas por rol, 16 dic, E3): en la vista del equipo, el proyecto
// abre con lo de la persona: su función, sus productos y sus actividades.
export default function TuParteProyecto({ data, proyecto }) {
  const hoy = hoyISO();
  const personaId = usePersonaDelEquipo(data);
  const dia = useMemo(() => (personaId ? miDia(data, personaId, hoy, { dias: 60 }) : null), [data, personaId, hoy]);
  const acciones = useAccionesDeFila(personaId);
  const [tarea, setTarea] = useState(null);
  const [todo, setTodo] = useState(false);
  const irA = useIrA();
  if (!dia) return null;
  // Una sola lista por cuándo toca, en el orden de Mi día; al final, lo que ya
  // se envió o se avisó.
  const filas = [...['atrasado', 'hoy', 'curso', 'semana', 'despues', 'espera'].flatMap((id) => dia.grupos[id]), ...dia.avisadas]
    .filter((x) => x.proyectoId === proyecto.id);
  const productos = filas.filter((x) => x.tipo === 'producto').length;
  const actividades = filas.length - productos;
  const funciones = funcionesDe(proyecto, personaId);
  return (
    <ViewRegion
      eyebrow={funciones.length ? unir(funciones) : undefined}
      title="Tu parte"
      meta={filas.length ? <span className="tnum">{[productos && `${productos} ${productos === 1 ? 'producto' : 'productos'}`, actividades && `${actividades} ${actividades === 1 ? 'actividad' : 'actividades'}`].filter(Boolean).join(', ')}</span> : undefined}
      className="ficha-resumen-card ficha-tu-parte"
      flush
    >
      {filas.length === 0 ? (
        <p className="hoy-vacio">Nada pendiente en este proyecto</p>
      ) : (
        <ul className="filas-mi-dia">
          {(todo ? filas : filas.slice(0, TOPE)).map((x) => (
            <FilaMiDia key={x.clave} data={data} hoy={hoy} item={x} proyecto={proyecto} conProyecto={false} navegar={irA} onTarea={setTarea} entregar acciones={acciones} />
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
