import { NavLink } from 'react-router-dom';
import { navigationPath } from '../app/navigation.js';
import './pestanas-destino.css';

// Pestañas del destino (núcleo simple): las secciones de un mismo lugar del
// menú como modos de la vista, p. ej. Plan › Lista | Gantt. Cada pestaña es la
// ruta de siempre; con una sola pestaña no se muestra nada.
export default function PestanasDestino({ destino, pestanas, proyectoId = null }) {
  if (!destino || pestanas.length < 2) return null;
  return (
    <nav className="pestanas-destino" aria-label={`Vistas de ${destino.titulo}`}>
      {pestanas.map((p) => {
        const to = navigationPath(p.moduleId, p.sectionId, { projectId: proyectoId });
        if (!to) return null;
        return (
          <NavLink key={p.clave} to={to} end className="pestanas-destino-item">
            {p.etiqueta}
          </NavLink>
        );
      })}
    </nav>
  );
}
