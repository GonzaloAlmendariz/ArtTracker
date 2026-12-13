import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { navigationPath } from '../app/navigation.js';
import { corrimientoDeTira } from '../lib/tira-pestanas.js';
import './pestanas-destino.css';

// El shell deja aquí las pestañas del destino actual; PageHeader las dibuja en
// la línea de su antetítulo, así no suman una fila más sobre cada vista.
export const PestanasContext = createContext(null);
export const usePestanasDestino = () => useContext(PestanasContext);
// Modos de la página (Plan: Lista | Gantt): van junto al título en todas las
// pantallas, porque son dos formas de ver el mismo lugar y no dos lugares.
export const ModosContext = createContext(null);
export const useModosDeTitulo = () => useContext(ModosContext);

// Pestañas del destino (núcleo simple): las secciones de un mismo lugar del
// menú como modos de la vista, p. ej. Plan › Lista | Gantt. Cada pestaña es la
// ruta de siempre; con una sola pestaña no se muestra nada.
export default function PestanasDestino({ destino, pestanas, proyectoId = null, comoModo = false }) {
  const ref = useRef(null);
  const { pathname } = useLocation();
  // En el iPhone las pestañas se deslizan de lado: la activa (p. ej.
  // Coordinación, la tercera de Proyectos) quedaba fuera de la pantalla y no
  // se sabía dónde estabas. Se corre la tira, sin mover la página, para que
  // la activa quede a la vista.
  useLayoutEffect(() => {
    // La tira arranca en el borde de una pestaña entera: antes quedaba una
    // astilla de la anterior pegada al borde izquierdo (dueño, 12 dic).
    const tira = ref.current;
    if (!tira || tira.scrollWidth <= tira.clientWidth) return;
    const enlaces = [...tira.querySelectorAll('.pestanas-destino-item')];
    const activa = enlaces.findIndex((enlace) => enlace.classList.contains('active'));
    if (activa < 0) return;
    const origen = tira.getBoundingClientRect().left - tira.scrollLeft;
    const items = enlaces.map((enlace) => ({ inicio: enlace.getBoundingClientRect().left - origen, ancho: enlace.offsetWidth }));
    tira.scrollLeft = corrimientoDeTira({ items, activa, anchoVisible: tira.clientWidth, actual: tira.scrollLeft });
  }, [pathname]);
  if (!destino || pestanas.length < 2) return null;
  return (
    <nav ref={ref} className={`pestanas-destino ${comoModo ? 'es-modo' : ''}`.trim()} aria-label={`Vistas de ${destino.titulo}`}>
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
