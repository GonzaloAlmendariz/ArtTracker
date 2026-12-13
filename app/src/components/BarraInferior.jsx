import { NavLink, useNavigate } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import { IconAgregar } from '../lib/icons.js';
import { pestanasDeBarra, RUTA_ESCRIBIR_NOTA } from '../lib/barra-telefono.js';
import './barra-inferior.css';

// Barra de abajo del teléfono (dueño, 13 dic 2026: «como Apple Music»).
// Bajo 768 px el riel se oculta y sus grupos viven aquí: una sola cápsula de
// vidrio flotante con Hoy, Proyectos, Notas, Calendario y Equipo. La pestaña
// activa es una burbuja de vidrio que viaja de una a otra con un resorte
// (Motion, layoutId, la misma librería que FlowTracker). Buscar y el panel
// lateral van arriba (BarraSuperior); el «+» de Escribir nota flota sobre
// la barra, a la derecha, como el de Drive.
// No es una segunda navegación: son los grupos del riel con otra forma, y
// solo uno de los dos se ve a la vez.
const MUELLE = { type: 'spring', bounce: 0.28, duration: 0.5 };
const ESTIRON = { type: 'spring', bounce: 0.45, duration: 0.6 };

export default function BarraInferior({ grupos, grupoActivoId, iconos = {}, aviso, puedeEscribir = true }) {
  const navigate = useNavigate();
  const pestanas = pestanasDeBarra(grupos, grupoActivoId, aviso);

  return (
    <MotionConfig reducedMotion="user">
      <nav className="barra-inferior" aria-label="Menú principal">
        <div className="barra-inferior-pestanas" style={{ '--pestanas': pestanas.length }}>
          {pestanas.map((p) => (
            <Pestana key={p.id} pestana={p} Icono={iconos[p.id]} />
          ))}
        </div>
      </nav>
      {puedeEscribir && (
        <button
          type="button"
          className="barra-inferior-nueva"
          aria-label="Escribir nota"
          title="Escribir nota"
          onClick={() => navigate(RUTA_ESCRIBIR_NOTA)}
        >
          <IconAgregar aria-hidden="true" />
        </button>
      )}
    </MotionConfig>
  );
}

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
        aria-current={activo ? 'page' : undefined}
        aria-label={aviso ? `${titulo}: ${aviso.total} para atender hoy` : undefined}
      >
        <span className="barra-inferior-icono">
          {Icono && <Icono aria-hidden="true" />}
          {aviso && <b className="barra-inferior-aviso tnum" aria-hidden="true">{aviso.total}</b>}
        </span>
        <span className="barra-inferior-texto">{titulo}</span>
      </NavLink>
    </span>
  );
}
