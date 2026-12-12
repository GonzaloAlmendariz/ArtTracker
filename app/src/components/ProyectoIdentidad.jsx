// Lockup de identidad de proyecto: ícono teñido + nombre humano + código
// secundario. Es el patrón canónico para nombrar un proyecto en TODA la app;
// evita mostrar el código técnico pelado. Envuelve a IconoProyecto (el átomo
// de ícono+color) y añade el texto con jerarquía (nombre fuerte, código tenue).
//
// `proyecto` acepta cualquier objeto con { nombre, codigo, color, icono } — el
// proyecto real, o uno mínimo reconstruido (p. ej. desde una actividad del
// diagnóstico de carga que solo carga esos campos).
import IconoProyecto from './IconoProyecto.jsx';
import './proyecto-identidad.css';
import { colorPintado } from '../lib/colorProyecto.js';

export default function ProyectoIdentidad({
  proyecto,
  size = 'compacto',
  secundario,
  mostrarCodigo = true,
  sinFondo = false,
  className = '',
}) {
  if (!proyecto) return null;
  const sub = secundario !== undefined ? secundario : (mostrarCodigo ? proyecto.codigo : null);
  return (
    <span
      className={`proyecto-identidad ${className}`.trim()}
      style={{ '--p-color': colorPintado(proyecto.color ?? 'var(--primary)') }}
    >
      <IconoProyecto proyecto={proyecto} size={size} sinFondo={sinFondo} />
      <span className="proyecto-identidad-texto">
        <strong title={proyecto.nombre}>{proyecto.nombre}</strong>
        {sub ? <small title={sub}>{sub}</small> : null}
      </span>
    </span>
  );
}
