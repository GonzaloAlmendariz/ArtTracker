import { Fragment, useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import {
  IconBuscar, IconMas, IconCatalogos, IconHistorial,
  IconInforme, IconImportar, IconExportar, IconVolver, IconAbrir, IconKit,
  IconTema,
} from '../lib/icons.js';
import { navigationPath } from '../app/navigation.js';
import SelectorDeObjeto from './SelectorDeObjeto.jsx';

const FLYOUT_CLOSE_GRACE_MS = 520;

// Ruta de una sección anidada. Proyectos cuelga del proyecto activo; el resto
// son secciones de módulo.
function seccionPath(modulo, seccion, proyectoActivoId) {
  return navigationPath(modulo.id, seccion.id, { projectId: proyectoActivoId });
}

// Navegación primaria + secundaria en un solo árbol (capas 1-2): sidebar
// vertical de altura completa, estilo nativo macOS. Bajo el módulo activo se
// despliegan sus secciones jerarquizadas; colapsado, un flyout al hover.
// Semántica de árbol (role=tree) con navegación por teclado.
export function AppSidebar({
  modulos, moduloActivo, proyectoActivoId, objeto = null, activos, colapsado, onToggle, traffic,
  onBuscar, onCatalogos, onKit, onRespaldos, onCorte, onImport, onExport,
  tema = 'light', onCambiarTema,
}) {
  const navRef = useRef(null);
  const flyoutCloseTimerRef = useRef(null);
  const [flyoutAbierto, setFlyoutAbierto] = useState(null);

  const cancelarCierreFlyout = () => {
    if (flyoutCloseTimerRef.current === null) return;
    window.clearTimeout(flyoutCloseTimerRef.current);
    flyoutCloseTimerRef.current = null;
  };

  const abrirFlyout = (moduloId) => {
    cancelarCierreFlyout();
    setFlyoutAbierto(moduloId);
  };

  const programarCierreFlyout = (moduloId) => {
    cancelarCierreFlyout();
    flyoutCloseTimerRef.current = window.setTimeout(() => {
      setFlyoutAbierto((actual) => (actual === moduloId ? null : actual));
      flyoutCloseTimerRef.current = null;
    }, FLYOUT_CLOSE_GRACE_MS);
  };

  const anclarFlyout = (event, moduloId) => {
    event.preventDefault();
    abrirFlyout(moduloId);
  };

  useEffect(() => () => {
    if (flyoutCloseTimerRef.current !== null) window.clearTimeout(flyoutCloseTimerRef.current);
  }, []);

  useEffect(() => {
    if (colapsado) return;
    cancelarCierreFlyout();
    setFlyoutAbierto(null);
  }, [colapsado]);

  // Roving tabindex: un solo tabstop en el árbol (el ítem activo, o el primero).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const items = nav.querySelectorAll('[role="treeitem"]');
    const stop = nav.querySelector('[role="treeitem"][aria-current="page"]') || items[0];
    items.forEach((el) => { el.tabIndex = el === stop ? 0 : -1; });
  });

  const onKeyDown = (e) => {
    const nav = navRef.current;
    if (!nav) return;
    if (e.key === 'Escape' && flyoutAbierto) {
      e.preventDefault();
      cancelarCierreFlyout();
      setFlyoutAbierto(null);
      nav.querySelector(`[data-module-id="${flyoutAbierto}"]`)?.focus();
      return;
    }
    const items = Array.from(nav.querySelectorAll('[role="treeitem"]'));
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    const focusItem = (el) => {
      if (!el) return;
      items.forEach((x) => { x.tabIndex = x === el ? 0 : -1; });
      el.focus();
    };
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); focusItem(items[Math.min(i + 1, items.length - 1)]); break;
      case 'ArrowUp': e.preventDefault(); focusItem(items[Math.max(i - 1, 0)]); break;
      case 'Home': e.preventDefault(); focusItem(items[0]); break;
      case 'End': e.preventDefault(); focusItem(items[items.length - 1]); break;
      case 'ArrowRight': {
        const el = items[i];
        if (el.getAttribute('aria-expanded') === 'false') { e.preventDefault(); el.click(); }
        else if (el.getAttribute('aria-expanded') === 'true') {
          e.preventDefault();
          focusItem(nav.querySelector('[role="group"] [role="treeitem"]'));
        }
        break;
      }
      case 'ArrowLeft': {
        if (items[i].dataset.level === 'section') {
          e.preventDefault();
          focusItem(nav.querySelector('[data-level="module"][aria-current="page"]')
            || nav.querySelector('[data-level="module"]'));
        }
        break;
      }
      case 'Enter': case ' ':
        e.preventDefault();
        if (items[i].getAttribute('aria-disabled') !== 'true') items[i].click();
        break;
      default: break;
    }
  };

  return (
    <aside className={`app-sidebar ${colapsado ? 'is-collapsed' : ''} ${traffic ? 'has-traffic-lights' : ''}`}>
      {traffic && <div className="app-titlebar-drag" aria-hidden="true" />}
      <div className="app-sidebar-top">
        <span className="brand-lockup">
          <img src="./brand/isotipo.svg" alt="" />
          {!colapsado && <strong>Rumbo</strong>}
        </span>
        <button
          className="sidebar-toggle"
          onClick={onToggle}
          title={colapsado ? 'Expandir barra' : 'Colapsar barra'}
          aria-label={colapsado ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
        >
          {colapsado ? <IconAbrir aria-hidden="true" /> : <IconVolver aria-hidden="true" />}
        </button>
      </div>

      {!colapsado && (
        <p className="sidebar-activos">
          <strong className="tnum">{activos}</strong> proyectos activos
        </p>
      )}

      <nav className="app-sidebar-nav" aria-label="Navegación">
        <ul role="tree" ref={navRef} onKeyDown={onKeyDown}>
          {modulos.map((m) => {
            const activo = m.id === moduloActivo;
            const conSecciones = Boolean(m.secciones);
            const flyoutVisible = conSecciones && colapsado && flyoutAbierto === m.id;
            return (
              <Fragment key={m.id}>
              <li
                role="none"
                className={`sidebar-module-node ${flyoutVisible ? 'is-flyout-open' : ''}`}
                onPointerEnter={conSecciones && colapsado ? () => abrirFlyout(m.id) : undefined}
                onPointerLeave={conSecciones && colapsado ? () => programarCierreFlyout(m.id) : undefined}
              >
                <NavLink
                  to={m.path}
                  role="treeitem"
                  data-level="module"
                  data-module-id={m.id}
                  aria-expanded={conSecciones ? (colapsado ? flyoutVisible : activo) : undefined}
                  aria-label={colapsado ? m.titulo : undefined}
                  className="sidebar-item"
                  onMouseEnter={m.cargar}
                  onFocus={m.cargar}
                  onClick={conSecciones && colapsado ? (event) => anclarFlyout(event, m.id) : undefined}
                >
                  <m.Icon aria-hidden="true" />
                  <span className="sidebar-item-label">{m.titulo}</span>
                </NavLink>

                {/* Nivel 2 (objeto): en Proyectos, el proyecto se elige aquí,
                    encima de sus secciones, y las secciones llevan su color. */}
                {m.id === 'proyectos' && objeto && activo && !colapsado && (
                  <div className="sidebar-objeto">
                    <SelectorDeObjeto
                      proyectos={objeto.proyectos}
                      proyecto={objeto.proyecto}
                      recientes={objeto.recientes}
                      onSeleccionar={objeto.onSeleccionar}
                      onNuevo={objeto.onNuevo}
                                          />
                  </div>
                )}

                {conSecciones && activo && !colapsado && (
                  <ul
                    className={`sidebar-subnav ${m.id === 'proyectos' ? 'sidebar-subnav--objeto' : ''}`.trim()}
                    role="group"
                    style={m.id === 'proyectos' && objeto?.proyecto?.color ? { '--p-color': objeto.proyecto.color } : undefined}
                  >
                    {m.secciones.map((s, index) => {
                      const to = seccionPath(m, s, proyectoActivoId);
                      return (
                        <Fragment key={s.id}>
                          {s.grupo && m.secciones[index - 1]?.grupo !== s.grupo && (
                            <li role="none" className="sidebar-subnav-group-label">{s.grupo}</li>
                          )}
                          <li role="none">
                            {to ? (
                              <NavLink to={to} end role="treeitem" data-level="section" className="sidebar-subitem">
                                <s.Icon aria-hidden="true" />
                                <span className="sidebar-item-label">{s.titulo}</span>
                              </NavLink>
                            ) : (
                              // Sin objeto elegido la sección se ve desactivada; no
                              // desaparece en silencio (contrato §5.5).
                              <span role="treeitem" data-level="section" aria-disabled="true"
                                className="sidebar-subitem is-disabled" title="Elige un proyecto">
                                <s.Icon aria-hidden="true" />
                                <span className="sidebar-item-label">{s.titulo}</span>
                              </span>
                            )}
                          </li>
                        </Fragment>
                      );
                    })}
                  </ul>
                )}

                {conSecciones && colapsado && (
                  <div
                    className="sidebar-flyout app-popover-surface"
                    role="menu"
                    aria-label={m.titulo}
                    onPointerEnter={() => abrirFlyout(m.id)}
                    onPointerLeave={() => programarCierreFlyout(m.id)}
                  >
                    <p className="sidebar-flyout-title">{m.titulo}</p>
                    {m.secciones.map((s, index) => (
                      <Fragment key={s.id}>
                        {s.grupo && m.secciones[index - 1]?.grupo !== s.grupo && (
                          <span role="presentation" className="sidebar-flyout-group-label">{s.grupo}</span>
                        )}
                        <NavLink
                          to={seccionPath(m, s, proyectoActivoId) ?? m.path}
                          end
                          role="menuitem"
                          className="sidebar-flyout-item"
                          onClick={(event) => {
                            cancelarCierreFlyout();
                            setFlyoutAbierto(null);
                            event.currentTarget.blur();
                          }}
                        >
                          <s.Icon aria-hidden="true" />
                          <span>{s.titulo}</span>
                        </NavLink>
                      </Fragment>
                    ))}
                  </div>
                )}
              </li>
              {/* Rail colapsado: el selector queda como hermano del módulo, fuera
                  del nodo que abre el flyout al pasar el puntero. */}
              {m.id === 'proyectos' && objeto && activo && colapsado && (
                <li role="none" className="sidebar-objeto is-collapsed">
                  <SelectorDeObjeto
                    proyectos={objeto.proyectos}
                    proyecto={objeto.proyecto}
                    recientes={objeto.recientes}
                    onSeleccionar={objeto.onSeleccionar}
                    onNuevo={objeto.onNuevo}
                    compacto
                  />
                </li>
              )}
              </Fragment>
            );
          })}
        </ul>
      </nav>

      <div className="app-sidebar-bottom">
        <button className="sidebar-item" onClick={onBuscar} title={colapsado ? 'Buscar (⌘K)' : undefined}>
          <IconBuscar aria-hidden="true" />
          <span className="sidebar-item-label">Buscar</span>
          {!colapsado && <kbd className="tnum">⌘K</kbd>}
        </button>
        <DropdownMenu
          placement="above"
          className="app-dropdown-menu is-above"
          button={{
            label: 'Más opciones',
            icon: <IconMas aria-hidden="true" />,
            variant: 'ghost',
            size: 'sm',
            className: 'sidebar-item sidebar-more',
            isIconOnly: colapsado,
          }}
          hasChevron={false}
          menuWidth="var(--popover-menu-width)"
          items={[
            ...(import.meta.env.DEV && onKit
              ? [{ label: 'Kit visual…', icon: <IconKit aria-hidden="true" />, onClick: onKit }]
              : []),
            { label: 'Catálogos…', icon: <IconCatalogos aria-hidden="true" />, onClick: onCatalogos },
            { label: 'Historial de recuperación…', icon: <IconHistorial aria-hidden="true" />, onClick: onRespaldos },
            { label: tema === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro', icon: <IconTema aria-hidden="true" />, onClick: onCambiarTema },
            { type: 'divider' },
            { label: 'Corte ejecutivo PDF…', icon: <IconInforme aria-hidden="true" />, onClick: onCorte },
            { label: 'Importar datos…', icon: <IconImportar aria-hidden="true" />, onClick: onImport },
            { label: 'Exportar datos…', icon: <IconExportar aria-hidden="true" />, onClick: onExport },
          ]}
        />
      </div>
    </aside>
  );
}
