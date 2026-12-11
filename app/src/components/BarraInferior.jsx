import { NavLink, useNavigate } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { IconAjustes, IconBuscar, IconMas, IconProyectos } from '../lib/icons.js';
import './barra-inferior.css';

// Barra inferior del celular (núcleo simple, dic 2026). Bajo 768 px el menú
// lateral se oculta y los mismos destinos viven aquí, al alcance del pulgar:
// Hoy, Proyectos, el proyecto elegido (sus vistas en un menú), Notas,
// Calendario y «Más». No es una segunda navegación: son los destinos del
// menú lateral con otra forma, y solo uno de los dos se ve a la vez.
export default function BarraInferior({ destinos, proyecto = null, onBuscar, onAjustes }) {
  const navigate = useNavigate();
  const porId = Object.fromEntries(destinos.map((d) => [d.id, d]));
  const deProyecto = destinos.filter((d) => d.deProyecto);
  const enProyecto = deProyecto.some((d) => d.activo);
  const extra = destinos.filter((d) => !d.deProyecto && !['hoy', 'proyectos', 'notas', 'calendario'].includes(d.id));

  const itemsProyecto = [
    ...deProyecto.map((d) => ({
      label: d.titulo,
      icon: d.Icon ? <d.Icon aria-hidden="true" /> : undefined,
      isDisabled: !d.to,
      onClick: () => d.to && navigate(d.to),
    })),
    { type: 'divider' },
    { label: 'Cambiar de proyecto', icon: <IconProyectos aria-hidden="true" />, onClick: () => navigate('/panorama/vista-general') },
  ];
  const itemsMas = [
    { label: 'Buscar', icon: <IconBuscar aria-hidden="true" />, onClick: onBuscar },
    ...extra.map((d) => ({
      label: d.titulo,
      icon: d.Icon ? <d.Icon aria-hidden="true" /> : undefined,
      onClick: () => d.to && navigate(d.to),
    })),
    { label: 'Ajustes', icon: <IconAjustes aria-hidden="true" />, onClick: onAjustes },
  ];
  const IconoProyecto = porId.resumen?.Icon;

  return (
    <nav className="barra-inferior" aria-label="Menú principal">
      <Destino destino={porId.hoy} />
      <Destino destino={porId.proyectos} />
      <span className={`barra-inferior-celda ${enProyecto ? 'is-activo' : ''}`}>
        <DropdownMenu
          placement="above"
          hasChevron={false}
          menuWidth="var(--popover-menu-width)"
          button={{
            label: 'Proyecto',
            icon: IconoProyecto ? <IconoProyecto aria-hidden="true" /> : undefined,
            variant: 'ghost',
            className: 'barra-inferior-item',
            tooltip: proyecto ? proyecto.nombre : 'Elige un proyecto',
          }}
          items={itemsProyecto}
        />
      </span>
      <Destino destino={porId.notas} />
      <Destino destino={porId.calendario} />
      <span className="barra-inferior-celda">
        <DropdownMenu
          placement="above"
          hasChevron={false}
          menuWidth="var(--popover-menu-width)"
          button={{
            label: 'Más',
            icon: <IconMas aria-hidden="true" />,
            variant: 'ghost',
            className: 'barra-inferior-item',
          }}
          items={itemsMas}
        />
      </span>
    </nav>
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
