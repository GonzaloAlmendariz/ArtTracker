import { useLayoutEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { navigationPath } from '../app/navigation.js';

// Vista previa de otro módulo (D23): al detener el puntero sobre un módulo
// que no es el activo, sus secciones aparecen en una tarjeta liviana al lado
// del riel para saltar directo a una, sin abandonar el módulo actual. Es un
// atajo de lectura: no reemplaza a la C ni cambia de módulo por sí sola.
export default function RielVistaPrevia({
  hostRef, modulo, ancla, proyectoActivoId, proyecto = null, onEntrar, onSalir, onElegir,
}) {
  const ref = useRef(null);

  // Centrada en su módulo, sin salir de la franja visible del riel.
  useLayoutEffect(() => {
    const host = hostRef.current;
    const tarjeta = ref.current;
    if (!host || !tarjeta || !ancla) return;
    const caja = host.getBoundingClientRect();
    const rect = ancla.getBoundingClientRect();
    const margen = Number.parseFloat(getComputedStyle(host).getPropertyValue('--riel-c-margen')) || 0;
    const centro = rect.top - caja.top + rect.height / 2;
    const alto = tarjeta.offsetHeight;
    const arriba = Math.min(Math.max(centro - alto / 2, margen), host.clientHeight - margen - alto);
    tarjeta.style.top = `${Math.max(margen, arriba)}px`;
  }, [hostRef, ancla, modulo?.id]);

  if (!modulo) return null;
  const esProyectos = modulo.id === 'proyectos';

  return (
    <nav
      ref={ref}
      key={modulo.id}
      className="riel-vista-previa"
      aria-label={`Vista previa de ${modulo.titulo}`}
      onPointerEnter={onEntrar}
      onPointerLeave={onSalir}
    >
      <p className="riel-vista-previa-titulo">
        {modulo.titulo}
        {esProyectos && proyecto && <span className="tnum"> · {proyecto.codigo}</span>}
      </p>
      {esProyectos && !proyectoActivoId && (
        <p className="riel-vista-previa-nota">Elige un proyecto para abrir sus secciones.</p>
      )}
      <ul>
        {modulo.secciones.map((s, i) => {
          const to = navigationPath(modulo.id, s.id, { projectId: proyectoActivoId });
          const Icono = s.Icon;
          const contenido = (
            <>
              {Icono && <Icono aria-hidden="true" />}
              <span>{s.titulo}</span>
            </>
          );
          return (
            <li key={s.id} style={{ '--i': i }}>
              {to ? (
                <NavLink to={to} className="riel-vista-previa-item" onClick={onElegir}>{contenido}</NavLink>
              ) : (
                <span className="riel-vista-previa-item is-disabled" aria-disabled="true" title="Elige un proyecto">{contenido}</span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
