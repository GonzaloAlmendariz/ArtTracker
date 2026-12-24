// Piezas comunes (22 dic 2026): lo visual de Notas para toda la app. Cuándo
// usar cada una: docs/tecnico/guia-diseno.md, sección 11. Los estilos están en
// app/piezas.css y se cargan siempre. El color es el del proyecto: se pasa
// `proyecto` o se hereda --p-color de un contenedor.
import { colorPintado } from '../lib/colorProyecto.js';
import { Avatar } from './ui.jsx';

const estiloDe = (proyecto) => (proyecto?.color ? { '--p-color': colorPintado(proyecto.color) } : undefined);

// "+3 días", "2 días antes": cuánto se movió algo. Brota al aparecer y cada
// vez que cambia.
export function Cambio({ children, tono, Icon }) {
  if (children == null || children === '' || children === false) return null;
  return <em className="cambio" data-tono={tono} key={String(children)}>{Icon && <Icon aria-hidden="true" />}{children}</em>;
}

// Los días que se corrió una fecha: tarde en ámbar, antes en verde, 0 nada.
export function CambioDeDias({ dias }) {
  if (!dias) return null;
  const n = Math.abs(dias);
  return <Cambio tono={dias > 0 ? 'warn' : 'ok'}>{`${dias > 0 ? '+' : '-'}${n} ${n === 1 ? 'día' : 'días'}`}</Cambio>;
}

// El dato que manda en la vista. Uno, o dos, por pantalla.
export function Destacado({ etiqueta, valor, tono, children, className = '' }) {
  return (
    <dl className={`destacado ${className}`.trim()} data-tono={tono}>
      <dt>{etiqueta}</dt>
      <dd>{valor}{children}</dd>
    </dl>
  );
}

// tipo: "persona" (con `persona`), "fecha" o "cosa". Con onClick es un botón.
export function Capsula({ tipo = 'cosa', persona, proyecto, Icon, detalle, tono, onClick, children, className = '', ...resto }) {
  const Etiqueta = onClick ? 'button' : 'span';
  return (
    <Etiqueta
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`capsula capsula--${tipo} ${className}`.trim()}
      data-tono={tono}
      style={estiloDe(proyecto)}
      {...resto}
    >
      {persona ? <Avatar resp={persona} title="" /> : Icon && <Icon aria-hidden="true" />}
      <span>{children ?? persona?.nombre}</span>
      {detalle && <small>{detalle}</small>}
    </Etiqueta>
  );
}

// Lo que falta: un botón punteado que dice qué va ahí ("Responsable").
export function Hueco({ Icon, children, className = '', ...resto }) {
  return (
    <button type="button" className={`hueco ${className}`.trim()} {...resto}>
      {Icon && <Icon aria-hidden="true" />}<span>{children}</span>
    </button>
  );
}

export function AntesAhora({ antes, ahora, Icon, children, proyecto }) {
  return (
    <span className="antes-ahora" style={estiloDe(proyecto)}>
      {Icon && <Icon aria-hidden="true" />}{children && <span>{children}</span>}
      {antes != null && <s><span className="sr-only">Antes: </span>{antes}</s>}
      <b>{antes != null && <span className="sr-only">Ahora: </span>}{ahora}</b>
    </span>
  );
}

export function MarcaTono({ Icon, tamano, apagada = false, proyecto }) {
  return (
    <span className="marca-tono" data-tamano={tamano} data-apagada={apagada || undefined} style={estiloDe(proyecto)} aria-hidden="true">
      <Icon />
    </span>
  );
}
