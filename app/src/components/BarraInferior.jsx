import { NavLink, useNavigate } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { IconAjustes, IconBuscar } from '../lib/icons.js';
import './barra-inferior.css';

// Barra inferior del celular (núcleo simple, dic 2026; tab bar de iOS desde
// la ola 2 de estética). Bajo 768 px el menú lateral se oculta y los mismos
// destinos viven aquí: cuatro pestañas que solo navegan (Hoy, Proyectos,
// Notas, Calendario) y Buscar aparte, en un botón redondo. Dentro de un
// proyecto, sus vistas son las pestañas bajo el título. Ajustes y los
// destinos opcionales (Equipo) van en el botón de arriba a la derecha.
// No es una segunda navegación: son los destinos del menú lateral con otra
// forma, y solo uno de los dos se ve a la vez.
const PESTANAS = ['hoy', 'proyectos', 'notas', 'calendario'];

export default function BarraInferior({ destinos, onBuscar, onAjustes }) {
  const navigate = useNavigate();
  const porId = Object.fromEntries(destinos.map((d) => [d.id, d]));
  const enProyecto = destinos.some((d) => d.deProyecto && d.activo);
  const extra = destinos.filter((d) => !d.deProyecto && !PESTANAS.includes(d.id));
  const proyectos = porId.proyectos ? { ...porId.proyectos, activo: porId.proyectos.activo || enProyecto } : null;

  return (
    <>
      <nav className="barra-inferior" aria-label="Menú principal">
        <div className="barra-inferior-pestanas">
          <Destino destino={porId.hoy} />
          <Destino destino={proyectos} />
          <Destino destino={porId.notas} />
          <Destino destino={porId.calendario} />
        </div>
        <button type="button" className="barra-inferior-buscar" onClick={onBuscar} aria-label="Buscar">
          <IconBuscar aria-hidden="true" />
        </button>
      </nav>
      <div className="barra-superior-ajustes">
        {extra.length ? (
          <DropdownMenu
            placement="below"
            hasChevron={false}
            menuWidth="var(--popover-menu-width)"
            button={{ label: 'Ajustes y más', icon: <IconAjustes aria-hidden="true" />, variant: 'ghost', className: 'barra-superior-boton', isIconOnly: true }}
            items={[
              ...extra.map((d) => ({
                label: d.titulo,
                icon: d.Icon ? <d.Icon aria-hidden="true" /> : undefined,
                onClick: () => d.to && navigate(d.to),
              })),
              { type: 'divider' },
              { label: 'Ajustes', icon: <IconAjustes aria-hidden="true" />, onClick: onAjustes },
            ]}
          />
        ) : (
          <button type="button" className="barra-superior-boton" onClick={onAjustes} aria-label="Ajustes">
            <IconAjustes aria-hidden="true" />
          </button>
        )}
      </div>
    </>
  );
}

function Destino({ destino }) {
  if (!destino) return null;
  const { titulo, Icon: Icono, to, activo, aviso } = destino;
  return (
    <span className={`barra-inferior-celda ${activo ? 'is-activo' : ''}`}>
      <NavLink
        to={to ?? '#'}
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
