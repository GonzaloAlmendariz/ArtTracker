import { NavLink } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import { pestanasDeBarra } from '../lib/barra-telefono.js';
import { cifraDeAviso } from '../lib/chat.js';
import { useChat } from '../modules/chat/chat-contexto.jsx';
import './barra-inferior.css';

// Barra de abajo del teléfono (dueño, 13 dic 2026: «como Apple Music»).
// Bajo 768 px el riel se oculta y sus grupos viven aquí: una sola cápsula de
// vidrio flotante con Hoy, Proyectos, Notas, Calendario y Equipo. La pestaña
// activa es una burbuja de vidrio que viaja de una a otra con un resorte
// (Motion, layoutId, la misma librería que FlowTracker). Buscar y el panel
// lateral van arriba (BarraSuperior). La barra no lleva «+» (dueño, 13 dic):
// cada pantalla crea con su propio botón.
// No es una segunda navegación: son los grupos del riel con otra forma, y
// solo uno de los dos se ve a la vez.
const MUELLE = { type: 'spring', bounce: 0.28, duration: 0.5 };
const ESTIRON = { type: 'spring', bounce: 0.45, duration: 0.6 };

export default function BarraInferior({ grupos, grupoActivoId, iconos = {}, aviso }) {
  const noLeidosChat = useChat()?.noLeidos ?? 0;
  const pestanas = pestanasDeBarra(grupos, grupoActivoId, aviso, noLeidosChat);

  return (
    <MotionConfig reducedMotion="user">
      <nav className="barra-inferior" aria-label="Menú principal">
        <div className="barra-inferior-pestanas" style={{ '--pestanas': pestanas.length }}>
          {pestanas.map((p) => (
            <Pestana key={p.id} pestana={p} Icono={iconos[p.id]} />
          ))}
        </div>
      </nav>
    </MotionConfig>
  );
}

// Tocar la sección abierta sube al inicio.
const subir = () => document.querySelector('.app-main')?.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

function Pestana({ pestana, Icono }) {
  const { titulo, to, activo, aviso } = pestana;
  return (
    <span className={`barra-inferior-celda ${activo ? 'is-activo' : ''}`}>
      {activo && (
        <motion.span
          layoutId="barra-inferior-burbuja"
          className="barra-inferior-burbuja"
          // Al llegar se estira a lo ancho y vuelve, como la gota de Apple Music.
          initial={{ scaleX: 1.18, scaleY: 0.92 }}
          animate={{ scaleX: 1, scaleY: 1 }}
          transition={{ default: MUELLE, scaleX: ESTIRON, scaleY: ESTIRON }}
          aria-hidden="true"
        />
      )}
      <NavLink
        to={to}
        className="barra-inferior-item"
        onClick={activo ? subir : undefined}
        aria-current={activo ? 'page' : undefined}
        aria-label={aviso ? `${titulo}: ${aviso.total} ${aviso.que}` : undefined}
      >
        <span className="barra-inferior-icono">
          {Icono && <Icono aria-hidden="true" />}
          {aviso && <b className="barra-inferior-aviso tnum" aria-hidden="true">{cifraDeAviso(aviso.total)}</b>}
        </span>
        <span className="barra-inferior-texto">{titulo}</span>
      </NavLink>
    </span>
  );
}
