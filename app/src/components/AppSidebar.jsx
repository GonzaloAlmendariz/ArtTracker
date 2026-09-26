import { Fragment, useCallback, useEffect, useId, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import {
  IconBuscar, IconMas, IconCatalogos, IconHistorial,
  IconInforme, IconImportar, IconExportar, IconKit, IconTema, IconTeclado,
} from '../lib/icons.js';
import { navigationPath } from '../app/navigation.js';
import SelectorDeObjeto from './SelectorDeObjeto.jsx';
import './app-rail.css';

// Tiempos del panel: abrir con una intención breve evita parpadeos al cruzar
// el riel; cerrar con gracia deja llegar el puntero al panel. 840 ms de espera
// + 160 ms de desvanecido: el panel se va ~1 s después de retirar el puntero.
const PANEL_ABRIR_MS = 90;
const PANEL_CERRAR_MS = 840;

function seccionPath(modulo, seccion, proyectoActivoId) {
  return navigationPath(modulo.id, seccion.id, { projectId: proyectoActivoId });
}

// Navegación primaria como riel fijo (capas 1 a 3 del contrato). El riel
// muestra solo los módulos, con icono; sus secciones viven en un panel que se
// abre al pasar el puntero, con el teclado (flecha derecha) o con un clic, y
// se leen en texto. En Proyectos el panel empieza con el selector de proyecto.
export function AppSidebar({
  modulos, moduloActivo, proyectoActivoId, objeto = null, traffic, urgentes = null,
  onBuscar, onCatalogos, onAtajos, onKit, onRespaldos, onCorte, onImport, onExport,
  tema = 'light', onCambiarTema,
}) {
  const railRef = useRef(null);
  const abrirTimer = useRef(null);
  const cerrarTimer = useRef(null);
  const baseId = useId();
  // panel = { id, fijado }: «fijado» cuando lo abrió el teclado; entonces solo
  // se cierra con Escape, un clic fuera o al elegir un destino.
  const [panel, setPanel] = useState(null);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const panelRef = useRef(null);
  useEffect(() => { panelRef.current = panel; }, [panel]);

  const limpiarTimers = () => {
    window.clearTimeout(abrirTimer.current);
    window.clearTimeout(cerrarTimer.current);
  };
  useEffect(() => limpiarTimers, []);

  const cerrarPanel = useCallback((devolverFoco = false) => {
    limpiarTimers();
    // Un foco que queda dentro del panel (tras un clic) no debe mantenerlo a
    // la vista: se suelta al cerrar, salvo que el teclado lo devuelva al riel.
    const activo = document.activeElement;
    if (!devolverFoco && activo?.closest?.('.rail-panel') && railRef.current?.contains(activo)) activo.blur();
    setPanel((actual) => {
      if (actual && devolverFoco) {
        requestAnimationFrame(() => railRef.current?.querySelector(`[data-module-id="${actual.id}"]`)?.focus());
      }
      return null;
    });
    setSelectorAbierto(false);
  }, []);

  const asomar = (id) => {
    limpiarTimers();
    abrirTimer.current = window.setTimeout(() => {
      setPanel((actual) => (actual?.fijado && actual.id !== id
        ? actual
        : { id, fijado: Boolean(actual?.id === id && actual.fijado) }));
    }, panel ? 0 : PANEL_ABRIR_MS);
  };
  // Retirar el puntero cierra el panel abierto por hover, también con el
  // buscador de proyectos desplegado: vive dentro del panel, así que salir de
  // él es terminar la consulta.
  const retirar = (id) => {
    limpiarTimers();
    cerrarTimer.current = window.setTimeout(() => {
      const actual = panelRef.current;
      if (actual?.id === id && !actual.fijado) cerrarPanel();
    }, PANEL_CERRAR_MS);
  };
  const fijar = (id) => {
    limpiarTimers();
    setPanel({ id, fijado: true });
    requestAnimationFrame(() => {
      document.getElementById(`${baseId}-panel-${id}`)
        ?.querySelector('.selector-objeto, a.rail-seccion')?.focus();
    });
  };

  // Cualquier panel abierto se cierra al hacer clic fuera del riel.
  useEffect(() => {
    if (!panel) return undefined;
    const alPulsar = (event) => {
      if (!railRef.current?.contains(event.target)) cerrarPanel();
    };
    document.addEventListener('pointerdown', alPulsar);
    return () => document.removeEventListener('pointerdown', alPulsar);
  }, [cerrarPanel, panel]);

  // Escape cierra el panel y devuelve el foco a su módulo.
  const alTeclearPanel = (event) => {
    if (event.key === 'Escape' && !selectorAbierto) {
      event.preventDefault();
      event.stopPropagation();
      cerrarPanel(true);
    }
  };

  // Flechas en el riel: arriba/abajo recorren módulos; derecha abre el panel
  // y lleva el foco a su primer destino.
  const alTeclearModulo = (event, id) => {
    const modulosDom = Array.from(railRef.current?.querySelectorAll('.rail-nav .rail-modulo') ?? []);
    const indice = modulosDom.indexOf(event.currentTarget);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const paso = event.key === 'ArrowDown' ? 1 : -1;
      modulosDom[(indice + paso + modulosDom.length) % modulosDom.length]?.focus();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      fijar(id);
    } else if (event.key === 'Escape' && panel) {
      event.preventDefault();
      cerrarPanel();
    }
  };

  return (
    <aside ref={railRef} className={`app-sidebar app-rail is-collapsed ${traffic ? 'has-traffic-lights' : ''}`}>
      {traffic && <div className="app-titlebar-drag" aria-hidden="true" />}
      <div className="rail-marca">
        <img src="./brand/isotipo.svg" alt="ArtTracker" />
      </div>

      <nav className="rail-nav" aria-label="Navegación">
        <ul>
          {modulos.map((m) => {
            const activo = m.id === moduloActivo;
            const abierto = panel?.id === m.id;
            const panelId = `${baseId}-panel-${m.id}`;
            const esProyectos = m.id === 'proyectos' && Boolean(objeto);
            const colorProyecto = esProyectos ? objeto.proyecto?.color ?? null : null;
            return (
              <li
                key={m.id}
                className={`rail-nodo ${abierto ? 'is-open' : ''}`}
                onPointerEnter={() => asomar(m.id)}
                onPointerLeave={() => retirar(m.id)}
              >
                <NavLink
                  to={m.path}
                  className={`rail-modulo ${activo ? 'is-active' : ''}`}
                  data-module-id={m.id}
                  aria-label={m.id === 'panorama' && urgentes?.total ? `${m.titulo} · ${urgentes.total} para atender hoy` : m.titulo}
                  aria-current={activo ? 'page' : undefined}
                  aria-expanded={abierto}
                  aria-controls={panelId}
                  onMouseEnter={m.cargar}
                  onFocus={m.cargar}
                  onKeyDown={(event) => alTeclearModulo(event, m.id)}
                >
                  <m.Icon aria-hidden="true" />
                  {/* En Proyectos, un punto con el color del proyecto abierto
                      recuerda el objeto sin abrir el panel. */}
                  {colorProyecto && activo && <i className="rail-objeto-punto" style={{ '--p-color': colorProyecto }} aria-hidden="true" />}
                  {/* Bandeja (U4): lo urgente de tu equipo se nota desde cualquier
                      pantalla; lo rutinario no suma. */}
                  {m.id === 'panorama' && urgentes?.total > 0 && <b className="rail-aviso tnum" aria-hidden="true">{urgentes.total}</b>}
                </NavLink>

                <div
                  id={panelId}
                  className={`rail-panel ${esProyectos ? 'rail-panel--objeto' : ''} ${esProyectos && selectorAbierto ? 'is-eligiendo' : ''}`}
                  role="group"
                  aria-label={m.titulo}
                  style={colorProyecto ? { '--p-color': colorProyecto } : undefined}
                  onKeyDown={alTeclearPanel}
                >
                  <p className="rail-panel-titulo" aria-hidden="true">{m.titulo}</p>
                  {esProyectos && (
                    <div className="rail-panel-objeto">
                      <SelectorDeObjeto
                        key={abierto ? 'abierto' : 'cerrado'}
                        proyectos={objeto.proyectos}
                        proyecto={objeto.proyecto}
                        recientes={objeto.recientes}
                        fijados={objeto.fijados}
                        onSeleccionar={(id) => { cerrarPanel(); objeto.onSeleccionar(id); }}
                        onNuevo={() => { cerrarPanel(); objeto.onNuevo(); }}
                        onAbiertoCambia={setSelectorAbierto}
                        enLinea
                      />
                    </div>
                  )}
                  <ul className="rail-secciones">
                    {m.secciones.map((s, index) => {
                      const aviso = m.id === 'panorama' && s.id === 'estado-alertas' && urgentes?.total > 0 ? urgentes : null;
                      const base = seccionPath(m, s, proyectoActivoId);
                      const to = aviso && base && aviso.alcance === 'mi-equipo' ? `${base}?alcance=mi-equipo` : base;
                      return (
                        <Fragment key={s.id}>
                          {s.grupo && m.secciones[index - 1]?.grupo !== s.grupo && (
                            <li className="rail-grupo" aria-hidden="true">{s.grupo}</li>
                          )}
                          <li>
                            {to ? (
                              <NavLink to={to} end className="rail-seccion" onClick={() => cerrarPanel()}
                                aria-label={aviso ? `${s.titulo} · ${aviso.total} para atender hoy${aviso.alcance === 'mi-equipo' ? ' de tu equipo' : ''}` : undefined}>
                                {s.titulo}
                                {aviso && <b className="rail-seccion-aviso tnum" aria-hidden="true">{aviso.total}</b>}
                              </NavLink>
                            ) : (
                              // Sin objeto elegido la sección se ve desactivada; no
                              // desaparece en silencio (contrato §5.5).
                              <span className="rail-seccion is-disabled" aria-disabled="true" title="Elige un proyecto">
                                {s.titulo}
                              </span>
                            )}
                          </li>
                        </Fragment>
                      );
                    })}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="rail-utilidades">
        <button type="button" className="rail-modulo rail-utilidad" onClick={onBuscar} aria-label="Buscar (⌘K)" aria-keyshortcuts="Meta+K Control+K" title="Buscar · ⌘K">
          <IconBuscar aria-hidden="true" />
        </button>
        <DropdownMenu
          placement="above"
          className="app-dropdown-menu is-above"
          button={{
            label: 'Más opciones',
            icon: <IconMas aria-hidden="true" />,
            variant: 'ghost',
            size: 'sm',
            className: 'rail-modulo rail-utilidad',
            isIconOnly: true,
          }}
          hasChevron={false}
          menuWidth="var(--popover-menu-width)"
          items={[
            ...(import.meta.env.DEV && onKit
              ? [{ label: 'Kit visual…', icon: <IconKit aria-hidden="true" />, onClick: onKit }]
              : []),
            { label: 'Catálogos…', icon: <IconCatalogos aria-hidden="true" />, onClick: onCatalogos },
            ...(onAtajos ? [{ label: 'Atajos de teclado · ?', icon: <IconTeclado aria-hidden="true" />, onClick: onAtajos }] : []),
            { label: 'Historial de recuperación…', icon: <IconHistorial aria-hidden="true" />, onClick: onRespaldos },
            { label: tema === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro', icon: <IconTema aria-hidden="true" />, onClick: onCambiarTema },
            { type: 'divider' },
            { label: 'Informe de cartera PDF…', icon: <IconInforme aria-hidden="true" />, onClick: onCorte },
            { label: 'Importar datos…', icon: <IconImportar aria-hidden="true" />, onClick: onImport },
            { label: 'Exportar datos…', icon: <IconExportar aria-hidden="true" />, onClick: onExport },
          ]}
        />
      </div>
    </aside>
  );
}
