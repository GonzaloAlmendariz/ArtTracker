import { useMemo } from 'react';
import { RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO, hoyISO } from '../lib/domain.js';
import { espacioDe, personaDelEspacio } from '../lib/que-te-toca.js';
import { usePersonaSesion } from '../lib/use-persona-sesion.js';
import { QuietAction, ViewRegion } from './ui.jsx';
import { MarcaEstado } from './Estado.jsx';
import { IconEntregable, IconEnCurso, IconEstadoPorVencer, IconPendiente } from '../lib/icons.js';
import '../modules/puerto/hoy.css';
import './tu-parte-proyecto.css';

const TOPE = 5;

const unir = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
// La ruta de la pieza, relativa al proyecto (onNavegar ya la antepone).
const relativa = (ruta) => ruta.replace(/^\/proyectos\/[^/]+\//, '').replace(/^plan-trabajo/, 'cronograma');

export function funcionesDe(proyecto, personaId) {
  return RESPONSABILIDADES_PROYECTO
    .filter((f) => (proyecto.asignaciones ?? []).some((a) => a.responsabilidad === f && a.responsableId === personaId))
    .map((f) => RESPONSABILIDAD_LABEL[f]);
}

// Tu parte (vistas por rol, 16 dic, E3): en la vista del equipo, el proyecto
// abre con lo de la persona: su función, sus productos y sus actividades.
export default function TuParteProyecto({ data, proyecto, onNavegar }) {
  const hoy = hoyISO();
  const sesion = usePersonaSesion();
  const personaId = personaDelEspacio(data, { sesion, demo: Boolean(import.meta.env?.DEV) })
    ?? (import.meta.env?.DEV ? (data.responsables ?? []).find((r) => r.estado !== 'retirado')?.id ?? null : null);
  const espacio = useMemo(() => (personaId ? espacioDe(data, personaId, hoy, { dias: 60 }) : null), [data, personaId, hoy]);
  if (!espacio) return null;
  const productos = espacio.productos.filter((x) => x.proyectoId === proyecto.id);
  const actividades = espacio.cronograma.filter((a) => a.proyectoId === proyecto.id);
  const funciones = funcionesDe(proyecto, personaId);
  return (
    <ViewRegion
      eyebrow="Tu parte"
      title={funciones.length ? unir(funciones) : 'Sin función asignada'}
      meta={<span className="tnum">{productos.length} {productos.length === 1 ? 'producto' : 'productos'} · {actividades.length} {actividades.length === 1 ? 'actividad' : 'actividades'}</span>}
      className="ficha-resumen-card ficha-tu-parte"
      flush
    >
      {productos.length + actividades.length === 0 ? (
        <p className="hoy-vacio">Nada tuyo pendiente en este proyecto.</p>
      ) : (
        <ul className="hoy-grupo">
          {productos.map((x) => (
            <li key={x.id}>
              <button type="button" className="hoy-fila" onClick={() => onNavegar?.(relativa(x.ruta))}>
                <IconEntregable className="hoy-fila-icono" aria-hidden="true" />
                <span className="hoy-fila-texto"><strong>{x.nombre}</strong></span>
                <MarcaEstado tono={x.estado.tono} className="hoy-fila-plazo">{x.estado.texto}</MarcaEstado>
              </button>
            </li>
          ))}
          {actividades.slice(0, TOPE).map((a) => {
            const Icono = a.atraso ? IconEstadoPorVencer : a.enCurso ? IconEnCurso : IconPendiente;
            return (
              <li key={a.clave}>
                <button type="button" className="hoy-fila" onClick={() => onNavegar?.(relativa(a.ruta))}>
                  <Icono className="hoy-fila-icono" aria-hidden="true" />
                  <span className="hoy-fila-texto"><strong>{a.nombre}</strong></span>
                  <MarcaEstado tono={a.atraso ? 'por-vencer' : a.enCurso ? 'curso' : 'pendiente'} className="hoy-fila-plazo">{a.texto}</MarcaEstado>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {actividades.length > TOPE && (
        <QuietAction onClick={() => onNavegar?.('cronograma')}>
          {actividades.length - TOPE} {actividades.length - TOPE === 1 ? 'actividad más' : 'actividades más'} en el cronograma
        </QuietAction>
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
            <span className="hoy-fila-texto"><strong>{r.nombre}</strong></span>
            <span className="hoy-fila-plazo hoy-fila-fecha">{unir(funciones)}</span>
          </div></li>
        ))}
      </ul>
    </ViewRegion>
  );
}
