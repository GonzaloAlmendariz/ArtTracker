import { NavLink } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import SelectorDeObjeto from './SelectorDeObjeto.jsx';
import IconoProyecto from './IconoProyecto.jsx';
import IsotipoVivo from './IsotipoVivo.jsx';
import {
  IconBuscar, IconMas, IconCatalogos, IconHistorial, IconInforme, IconImportar,
  IconExportar, IconKit, IconTema, IconTeclado, IconAjustes, IconAcoplarIzquierda, IconEquipo,
} from '../lib/icons.js';
import './app-rail.css';
import './menu-lateral.css';

// Menú lateral con nombres (núcleo simple, dic 2026). Reemplaza al riel de
// iconos mudos: pocos destinos con nombre (destinos.js); las secciones de
// cada uno son pestañas dentro de la vista. Contraído, queda en iconos con el
// nombre al pasar el puntero. Lo de los módulos apagados ya llega filtrado.
export default function MenuLateral({
  destinos, objeto = null,
  plegado = false, onPlegar,
  onBuscar, onAjustes, onPersonas, onCatalogos, onAtajos, onKit, onRespaldos, onCorte, onImport, onExport,
  tema = 'light', onCambiarTema,
}) {
  const generales = destinos.filter((d) => !d.deProyecto && d.id !== 'notas' && d.id !== 'calendario' && d.id !== 'equipo');
  const deProyecto = destinos.filter((d) => d.deProyecto);
  const finales = destinos.filter((d) => !d.deProyecto && !generales.includes(d));

  const masOpciones = [
    ...(import.meta.env.DEV && onKit ? [{ label: 'Kit visual…', icon: <IconKit aria-hidden="true" />, onClick: onKit }] : []),
    ...(onPersonas ? [{ label: 'Personas del equipo', icon: <IconEquipo aria-hidden="true" />, onClick: onPersonas }] : []),
    { label: 'Catálogos…', icon: <IconCatalogos aria-hidden="true" />, onClick: onCatalogos },
    ...(onAtajos ? [{ label: 'Atajos de teclado · ?', icon: <IconTeclado aria-hidden="true" />, onClick: onAtajos }] : []),
    { label: 'Historial de recuperación…', icon: <IconHistorial aria-hidden="true" />, onClick: onRespaldos },
    { label: tema === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro', icon: <IconTema aria-hidden="true" />, onClick: onCambiarTema },
    { type: 'divider' },
    { label: 'Informe de cartera PDF…', icon: <IconInforme aria-hidden="true" />, onClick: onCorte },
    { label: 'Importar datos…', icon: <IconImportar aria-hidden="true" />, onClick: onImport },
    { label: 'Exportar datos…', icon: <IconExportar aria-hidden="true" />, onClick: onExport },
  ];

  return (
    <aside className={`app-sidebar menu-lateral ${plegado ? 'is-plegado' : ''}`}>
      <div className="menu-lateral-cabeza">
        <span className="menu-lateral-marca"><IsotipoVivo /></span>
        {!plegado && <strong className="menu-lateral-nombre">ArtTracker</strong>}
        <button
          type="button"
          className="menu-lateral-plegar"
          onClick={() => onPlegar?.(!plegado)}
          aria-label={plegado ? 'Expandir el menú' : 'Contraer el menú'}
          title={plegado ? 'Expandir el menú' : 'Contraer el menú'}
          aria-pressed={plegado}
        >
          <IconAcoplarIzquierda aria-hidden="true" />
        </button>
      </div>

      <button type="button" className="menu-lateral-item menu-lateral-buscar" onClick={onBuscar}
        aria-keyshortcuts="Meta+K Control+K" title="Buscar · ⌘K">
        <span className="menu-lateral-icono"><IconBuscar aria-hidden="true" /></span>
        {!plegado && <><span className="menu-lateral-texto">Buscar</span><kbd className="menu-lateral-atajo">⌘K</kbd></>}
      </button>

      <nav className="menu-lateral-nav" aria-label="Menú principal">
        <ul className="menu-lateral-lista">
          {generales.map((d) => <ItemDestino key={d.id} destino={d} plegado={plegado} />)}
        </ul>
        {objeto && (
          <section className="menu-lateral-grupo" aria-label="Proyecto">
            {!plegado && <span className="menu-lateral-rotulo">Proyecto</span>}
            <div className="menu-lateral-fila-objeto">
              <SelectorDeObjeto
                proyectos={objeto.proyectos}
                proyecto={objeto.proyecto}
                recientes={objeto.recientes}
                fijados={objeto.fijados}
                onSeleccionar={objeto.onSeleccionar}
                onNuevo={objeto.onNuevo}
                placement="end"
                disparadorClase="menu-lateral-item menu-lateral-objeto"
                contenidoDisparador={(proyecto) => (
                  <>
                    <span className="menu-lateral-icono">
                      {proyecto ? <IconoProyecto proyecto={proyecto} size="proyecto" /> : <IconBuscar aria-hidden="true" />}
                    </span>
                    {!plegado && <span className="menu-lateral-texto">{proyecto ? proyecto.nombre : 'Elegir un proyecto'}</span>}
                  </>
                )}
              />
            </div>
            <ul className="menu-lateral-lista">
              {deProyecto.map((d) => <ItemDestino key={d.id} destino={d} plegado={plegado} />)}
            </ul>
          </section>
        )}
        <ul className="menu-lateral-lista">
          {finales.map((d) => <ItemDestino key={d.id} destino={d} plegado={plegado} />)}
        </ul>
      </nav>

      <div className="menu-lateral-pie">
        <button type="button" className="menu-lateral-item" onClick={onAjustes} title="Ajustes y módulos">
          <span className="menu-lateral-icono"><IconAjustes aria-hidden="true" /></span>
          {!plegado && <span className="menu-lateral-texto">Ajustes</span>}
        </button>
        <DropdownMenu
          placement="above"
          className="app-dropdown-menu is-above"
          button={{
            label: 'Más opciones',
            icon: <IconMas aria-hidden="true" />,
            variant: 'ghost',
            size: 'sm',
            className: 'menu-lateral-mas',
            tooltip: 'Más opciones',
            isIconOnly: true,
          }}
          hasChevron={false}
          menuWidth="var(--popover-menu-width)"
          items={masOpciones}
        />
      </div>
    </aside>
  );
}

// Un destino del menú: icono y nombre; plegado, solo el icono con su nombre
// al pasar el puntero. Sin proyecto elegido, los destinos del proyecto se ven
// desactivados en vez de desaparecer (contrato §5.5).
function ItemDestino({ destino, plegado }) {
  const { titulo, Icon: Icono, to, activo, aviso } = destino;
  const contenido = (
    <>
      <span className="menu-lateral-icono">
        {Icono && <Icono aria-hidden="true" />}
        {aviso && plegado && <b className="menu-lateral-aviso tnum" aria-hidden="true">{aviso.total}</b>}
      </span>
      {!plegado && <span className="menu-lateral-texto">{titulo}</span>}
      {aviso && !plegado && <b className="menu-lateral-cuenta tnum" aria-hidden="true">{aviso.total}</b>}
    </>
  );
  return (
    <li>
      {to ? (
        <NavLink
          to={to}
          className={`menu-lateral-item menu-lateral-destino ${activo ? 'is-activo' : ''}`}
          aria-current={activo ? 'page' : undefined}
          aria-label={aviso ? `${titulo}: ${aviso.total} para atender hoy` : (plegado ? titulo : undefined)}
          title={plegado ? titulo : undefined}
          onMouseEnter={destino.cargar}
          onFocus={destino.cargar}
        >
          {contenido}
        </NavLink>
      ) : (
        <span className="menu-lateral-item menu-lateral-destino is-desactivada" aria-disabled="true" title={`${titulo}: elige un proyecto`}>
          {contenido}
        </span>
      )}
    </li>
  );
}
