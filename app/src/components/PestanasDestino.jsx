import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { estaDentroDe } from '../app/destinos.js';
import { navigationPath } from '../app/navigation.js';
import { corrimientoDeTira } from '../lib/tira-pestanas.js';
import { etiquetaCorta, seDesliza } from '../lib/etiqueta-corta.js';
import { salirDePestanas, viajar } from '../lib/pestana-viajera.js';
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
  // La marca de la activa viaja desde la pestaña anterior (22 dic).
  const grupo = `${destino?.titulo ?? ''}|${comoModo}`;
  useLayoutEffect(() => { viajar(ref.current, grupo); }, [pathname, grupo]);
  useEffect(() => () => salirDePestanas(grupo), [grupo]);
  // Revisión estética 16 dic, punto 11: la última pestaña quedaba cortada a
  // media palabra («Fu») sin señal de que la tira sigue. Un borde que se
  // desvanece del lado donde hay más pestañas lo dice.
  useEffect(() => {
    const tira = ref.current;
    if (!tira) return undefined;
    const marcar = () => {
      const sobra = tira.scrollWidth - tira.clientWidth;
      tira.dataset.masIzquierda = String(sobra > 1 && tira.scrollLeft > 1);
      tira.dataset.masDerecha = String(sobra > 1 && tira.scrollLeft < sobra - 3);
    };
    marcar();
    tira.addEventListener('scroll', marcar, { passive: true });
    window.addEventListener('resize', marcar);
    return () => { tira.removeEventListener('scroll', marcar); window.removeEventListener('resize', marcar); };
  }, [pathname, pestanas.length]);
  if (!destino || pestanas.length < 2) return null;
  // En el teléfono las pestañas son un control segmentado de partes iguales
  // (dueño, 13 dic); con más de cuatro, la tira se desliza de lado.
  // Una vista de dentro marca a la que la contiene solo si no tiene pestaña
  // propia: en el Gantt salían marcadas "Lista" y "Gantt".
  const rutaDe = (p) => navigationPath(p.moduleId, p.sectionId, { projectId: proyectoId });
  const conPestanaPropia = pestanas.some((p) => rutaDe(p) === pathname);
  const muchas = seDesliza(pestanas.map((p) => p.etiqueta));
  return (
    <nav
      ref={ref}
      className={`pestanas-destino ${comoModo ? 'es-modo' : ''} ${muchas ? 'es-muchas' : ''}`.replace(/\s+/g, ' ').trim()}
      style={{ '--segmentos': pestanas.length }}
      aria-label={`Vistas de ${destino.titulo}`}
    >
      {pestanas.map((p) => {
        const to = rutaDe(p);
        if (!to) return null;
        return (
          <NavLink key={p.clave} to={to} end className={({ isActive }) => `pestanas-destino-item ${isActive || p.activa || (!conPestanaPropia && estaDentroDe(p.sectionId, pathname)) ? 'active' : ''}`.trim()} title={etiquetaCorta(p.etiqueta) ? p.etiqueta : undefined}>
            <EtiquetaPestana texto={p.etiqueta} />
          </NavLink>
        );
      })}
    </nav>
  );
}

// Nombre completo y forma corta: el CSS del teléfono muestra la corta cuando
// existe, y el resto de pantallas el nombre completo.
export function EtiquetaPestana({ texto }) {
  const corta = etiquetaCorta(texto);
  if (!corta) return texto;
  return (
    <>
      <span className="etq-larga">{texto}</span>
      <span className="etq-corta" aria-hidden="true">{corta}</span>
    </>
  );
}
