import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import {
  IconBuscar, IconMas, IconCatalogos, IconHistorial,
  IconInforme, IconImportar, IconExportar, IconKit, IconTema, IconTeclado,
} from '../lib/icons.js';
import RielC from './RielC.jsx';
import RielVistaPrevia from './RielVistaPrevia.jsx';
import './app-rail.css';
import { ISOTIPO } from '../lib/marca.js';

// Vista previa de otro módulo: aparece si el puntero se detiene sobre él y se
// va poco después de retirarlo (tiempo para cruzar hasta la tarjeta).
const PREVIA_ABRIR_MS = 450;
const PREVIA_CERRAR_MS = 220;

// Navegación primaria (D23): un riel fijo de módulos con icono, centrados, y
// a su lado el riel en C con las secciones del módulo activo. Hacer clic en
// el módulo activo muestra u oculta la C; en otro módulo, lo abre. Con el
// teclado: flechas arriba/abajo recorren módulos, derecha entra a la C y
// izquierda o Escape vuelven al módulo.
export function AppSidebar({
  modulos, moduloActivo, proyectoActivoId, objeto = null, traffic, urgentes = null,
  onBuscar, onCatalogos, onAtajos, onKit, onRespaldos, onCorte, onImport, onExport,
  tema = 'light', onCambiarTema, rielVisible = true, onRielVisible,
}) {
  const railRef = useRef(null);
  const navigate = useNavigate();
  const moduloC = modulos.find((m) => m.id === moduloActivo) ?? null;
  const abierta = rielVisible && Boolean(moduloC);

  const anclaDe = useCallback(
    (id) => railRef.current?.querySelector(`.rail-nav [data-module-id="${id}"]`) ?? null,
    [],
  );
  const volverAlModulo = useCallback(() => anclaDe(moduloActivo)?.focus(), [anclaDe, moduloActivo]);

  const [previa, setPrevia] = useState(null);
  const previaTimer = useRef(null);
  const programarPrevia = (id, espera) => {
    window.clearTimeout(previaTimer.current);
    previaTimer.current = window.setTimeout(() => setPrevia(id), espera);
  };
  const cerrarPrevia = useCallback(() => {
    window.clearTimeout(previaTimer.current);
    setPrevia(null);
  }, []);
  useEffect(() => () => window.clearTimeout(previaTimer.current), []);
  // Cambiar de módulo o pulsar Escape la retira.
  useEffect(() => { cerrarPrevia(); }, [moduloActivo, cerrarPrevia]);
  useEffect(() => {
    if (!previa) return undefined;
    const alTeclear = (event) => { if (event.key === 'Escape') cerrarPrevia(); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [previa, cerrarPrevia]);
  const moduloPrevia = previa ? modulos.find((m) => m.id === previa) ?? null : null;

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
      if (m.id !== moduloActivo) navigate(m.path);
      if (!rielVisible) onRielVisible?.(true);
      entrarALaC(m.id);
    }
  };

  return (
    <aside ref={railRef} className={`app-sidebar app-rail is-collapsed ${traffic ? 'has-traffic-lights' : ''}`}>
      {traffic && <div className="app-titlebar-drag" aria-hidden="true" />}
      <div className="rail-marca">
        <img src={ISOTIPO} alt="ArtTracker" />
      </div>

      <nav className="rail-nav" aria-label="Módulos">
        <ul>
          {modulos.map((m) => {
            const activo = m.id === moduloActivo;
            const esProyectos = m.id === 'proyectos' && Boolean(objeto);
            const colorProyecto = esProyectos ? objeto.proyecto?.color ?? null : null;
            return (
              <li
                key={m.id}
                onPointerEnter={() => {
                  if (activo) programarPrevia(null, previa ? 0 : PREVIA_CERRAR_MS);
                  else programarPrevia(m.id, previa ? 0 : PREVIA_ABRIR_MS);
                }}
                onPointerLeave={() => programarPrevia(null, PREVIA_CERRAR_MS)}
              >
                <NavLink
                  to={m.path}
                  className={`rail-modulo ${activo ? 'is-active' : ''}`}
                  data-module-id={m.id}
                  aria-label={m.id === 'panorama' && urgentes?.total ? `${m.titulo} · ${urgentes.total} para atender hoy` : m.titulo}
                  aria-current={activo ? 'page' : undefined}
                  aria-expanded={activo ? abierta : undefined}
                  // Inactivo: la tarjeta de vista previa ya muestra el nombre y sus
                  // secciones; un title encima daba dos globos a la vez.
                  title={activo ? `${m.titulo} · ${abierta ? 'ocultar' : 'mostrar'} secciones` : undefined}
                  onClick={(event) => {
                    cerrarPrevia();
                    // El módulo activo no navega: muestra u oculta sus secciones.
                    if (!activo || event.metaKey || event.ctrlKey || event.shiftKey) return;
                    event.preventDefault();
                    onRielVisible?.(!rielVisible);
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
                </NavLink>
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

      <RielVistaPrevia
        hostRef={railRef}
        modulo={moduloPrevia}
        ancla={moduloPrevia ? anclaDe(moduloPrevia.id) : null}
        proyectoActivoId={proyectoActivoId}
        proyecto={objeto?.proyecto ?? null}
        onEntrar={() => window.clearTimeout(previaTimer.current)}
        onSalir={() => programarPrevia(null, PREVIA_CERRAR_MS)}
        onElegir={cerrarPrevia}
      />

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
