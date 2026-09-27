import { useCallback, useEffect, useRef, useState } from 'react';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import {
  IconBuscar, IconMas, IconCatalogos, IconHistorial,
  IconInforme, IconImportar, IconExportar, IconKit, IconTema, IconTeclado,
} from '../lib/icons.js';
import RielC from './RielC.jsx';
import './app-rail.css';
import { ISOTIPO } from '../lib/marca.js';

// Navegación primaria (D23): un riel fijo de módulos con icono, centrados, y
// a su lado el riel en C con las secciones del módulo activo. Hacer clic en
// el módulo activo muestra u oculta la C; en otro módulo, lo abre. Con el
// teclado: flechas arriba/abajo recorren módulos, derecha entra a la C y
// izquierda o Escape vuelven al módulo.
export function AppSidebar({
  modulos, moduloActivo, proyectoActivoId, objeto = null, urgentes = null,
  onBuscar, onCatalogos, onAtajos, onKit, onRespaldos, onCorte, onImport, onExport,
  tema = 'light', onCambiarTema, rielVisible = true, onRielVisible,
}) {
  const railRef = useRef(null);
  // Módulo cuyas secciones muestra la C. Hacer clic en un módulo solo muestra
  // sus secciones; se navega recién al elegir una. Al cambiar de página, la C
  // vuelve al módulo donde uno está.
  const [moduloMostrado, setModuloMostrado] = useState(moduloActivo);
  useEffect(() => { setModuloMostrado(moduloActivo); }, [moduloActivo]);
  const moduloC = modulos.find((m) => m.id === moduloMostrado) ?? null;
  const abierta = rielVisible && Boolean(moduloC);

  const anclaDe = useCallback(
    (id) => railRef.current?.querySelector(`.rail-nav [data-module-id="${id}"]`) ?? null,
    [],
  );
  const volverAlModulo = useCallback(() => anclaDe(moduloMostrado)?.focus(), [anclaDe, moduloMostrado]);
  // Escape devuelve la C al módulo donde uno está, si mostraba otro.
  useEffect(() => {
    if (moduloMostrado === moduloActivo) return undefined;
    const alTeclear = (event) => { if (event.key === 'Escape') setModuloMostrado(moduloActivo); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [moduloMostrado, moduloActivo]);


  // Lleva el foco a la sección activa (o a la primera) cuando la C ya muestra
  // las secciones de ese módulo: al cambiar de módulo la lista se rehace.
  const entrarALaC = (id) => {
    let intentos = 0;
    const buscar = () => {
      const c = railRef.current?.querySelector(`.riel-c[data-modulo="${id}"]:not(.is-cerrada)`);
      const destino = c?.querySelector('.riel-c-item.active') ?? c?.querySelector('.riel-c-item:not(.is-disabled)');
      if (destino) destino.focus();
      else if (intentos++ < 30) requestAnimationFrame(buscar);
    };
    requestAnimationFrame(buscar);
  };

  const alTeclearModulo = (event, m) => {
    const modulosDom = Array.from(railRef.current?.querySelectorAll('.rail-nav .rail-modulo') ?? []);
    const indice = modulosDom.indexOf(event.currentTarget);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const paso = event.key === 'ArrowDown' ? 1 : -1;
      modulosDom[(indice + paso + modulosDom.length) % modulosDom.length]?.focus();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (m.id !== moduloMostrado) setModuloMostrado(m.id);
      if (!rielVisible) onRielVisible?.(true);
      entrarALaC(m.id);
    }
  };

  return (
    <aside ref={railRef} className="app-sidebar app-rail is-collapsed">
      <div className="rail-marca">
        <img src={ISOTIPO} alt="ArtTracker" />
      </div>

      <nav className="rail-nav" aria-label="Módulos">
        <ul>
          {modulos.map((m) => {
            const activo = m.id === moduloActivo;
            const mostrado = m.id === moduloMostrado;
            const esProyectos = m.id === 'proyectos' && Boolean(objeto);
            const colorProyecto = esProyectos ? objeto.proyecto?.color ?? null : null;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  className={`rail-modulo ${activo ? 'is-active' : ''} ${mostrado ? 'is-mostrado' : ''}`}
                  data-module-id={m.id}
                  aria-label={m.id === 'panorama' && urgentes?.total ? `${m.titulo}: ${urgentes.total} para atender hoy` : m.titulo}
                  aria-current={activo ? 'page' : undefined}
                  aria-expanded={mostrado && abierta}
                  // El cursor sobre un módulo no abre nada: solo el nombre del
                  // sistema. Las secciones se ven al hacer clic.
                  title={mostrado ? `${m.titulo}: ${abierta ? 'ocultar' : 'mostrar'} secciones` : `${m.titulo}: ver sus secciones`}
                  onClick={() => {
                    // Un módulo no navega: muestra sus secciones en la C (o, si
                    // ya las muestra, las oculta). Se navega al elegir una.
                    if (mostrado) { onRielVisible?.(!rielVisible); return; }
                    setModuloMostrado(m.id);
                    if (!rielVisible) onRielVisible?.(true);
                  }}
                  onMouseEnter={m.cargar}
                  onFocus={m.cargar}
                  onKeyDown={(event) => alTeclearModulo(event, m)}
                >
                  <m.Icon aria-hidden="true" />
                  {/* En Proyectos, un punto con el color del proyecto abierto
                      recuerda el objeto aunque la C esté oculta. */}
                  {colorProyecto && activo && <i className="rail-objeto-punto" style={{ '--p-color': colorProyecto }} aria-hidden="true" />}
                  {/* Bandeja (U4): lo urgente de tu equipo se nota desde cualquier
                      pantalla; lo rutinario no suma. */}
                  {m.id === 'panorama' && urgentes?.total > 0 && <b className="rail-aviso tnum" aria-hidden="true">{urgentes.total}</b>}
                </button>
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
            tooltip: 'Más opciones',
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

      <RielC
        hostRef={railRef}
        modulo={moduloC}
        abierto={abierta}
        anclaDe={anclaDe}
        proyectoActivoId={proyectoActivoId}
        objeto={objeto}
        urgentes={urgentes}
        onSalir={volverAlModulo}
      />
    </aside>
  );
}
