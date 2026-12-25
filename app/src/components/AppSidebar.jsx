import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import {
  IconBuscar, IconMas, IconHistorial, IconAjustes, IconEquipo,
  IconImportar, IconExportar, IconKit, IconTema, IconTeclado,
} from '../lib/icons.js';
import RielC from './RielC.jsx';
import './app-rail.css';
import IsotipoVivo from './IsotipoVivo.jsx';
import { colorPintado } from '../lib/colorProyecto.js';
import { avisoDeGrupo, cifraDeAviso } from '../lib/chat.js';
import { useChat } from '../modules/chat/chat-contexto.jsx';

// Navegación primaria (D23, el sello de la app): un riel fijo de grupos con
// icono, centrados, y a su lado el riel en C con las secciones del grupo
// activo. Núcleo simple (dic 2026): los grupos son los lugares del núcleo
// (Hoy, Proyectos, Notas, Calendario; Equipo si está encendido). En
// Proyectos la C lista los proyectos y despliega el abierto (variante B).
// Elegir otro grupo lo abre en su última sección y muestra su C; hacer clic
// en el grupo activo muestra u oculta la C. Con el teclado: flechas
// arriba/abajo recorren grupos, derecha entra a la C e izquierda o Escape
// vuelven al grupo.
// La C solo aparece si hay entre qué elegir: Proyectos siempre (lista los
// proyectos), y los demás grupos con más de una sección.
export const tieneC = (m) => Boolean(m) && (m.conProyectos || m.id === 'proyectos' || (m.secciones?.length ?? 0) > 1);

const pantallaTactil = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

export function AppSidebar({
  modulos, moduloActivo, proyectoActivoId, objeto = null, urgentes = null,
  onBuscar, onAtajos, onKit, onRespaldos, onImport, onExport,
  tema = 'light', onCambiarTema, rielVisible = true, onRielVisible,
  onAjustes, onPersonas, cFija = false, angosta = false, cRecogida = false, onRecoger,
}) {
  const navigate = useNavigate();
  const railRef = useRef(null);
  // Módulo cuyas secciones muestra la C. Hacer clic en un módulo solo muestra
  // sus secciones; se navega recién al elegir una. Al cambiar de página, la C
  // vuelve al módulo donde uno está.
  const [moduloMostrado, setModuloMostrado] = useState(moduloActivo);
  const paraMiChat = useChat()?.paraMi ?? 0;
  const avisoDe = (m) => avisoDeGrupo(m, { urgentes, paraMiChat });
  useEffect(() => { setModuloMostrado(moduloActivo); }, [moduloActivo]);
  const moduloC = modulos.find((m) => m.id === moduloMostrado) ?? null;
  // Un grupo con una sola sección (p. ej. Chat) no necesita la C: el grupo ya
  // es la puerta.
  const abierta = rielVisible && Boolean(moduloC) && tieneC(moduloC);

  // iPad de pie: la C va en iconos y ahí no hay puntero que pasar para leer los
  // nombres. Tocar el grupo los muestra sobre el contenido; tocar fuera, elegir
  // una sección o volver a tocar el grupo la deja otra vez en iconos.
  const [conNombres, setConNombres] = useState(false);
  const nombresAlTocar = () => angosta && pantallaTactil();
  useEffect(() => {
    if (!conNombres) return undefined;
    const alTocar = (event) => { if (!railRef.current?.contains(event.target)) setConNombres(false); };
    document.addEventListener('pointerdown', alTocar, true);
    return () => document.removeEventListener('pointerdown', alTocar, true);
  }, [conNombres]);
  useEffect(() => { if (!angosta) setConNombres(false); }, [angosta]);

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
        <IsotipoVivo />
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
                  className={`rail-modulo ${m.corto ? 'con-etiqueta' : ''} ${activo ? 'is-active' : ''} ${mostrado ? 'is-mostrado' : ''}`}
                  data-module-id={m.id}
                  aria-label={avisoDe(m) ? `${m.titulo}: ${avisoDe(m).total} ${avisoDe(m).que}` : m.titulo}
                  aria-current={activo ? 'page' : undefined}
                  aria-expanded={tieneC(m) ? mostrado && abierta : undefined}
                  // El cursor sobre un módulo no abre nada: solo el nombre del
                  // sistema. Las secciones se ven al hacer clic.
                  title={mostrado && tieneC(m) ? `${m.titulo}: ${abierta ? 'ocultar' : 'mostrar'} secciones` : m.titulo}
                  onClick={() => {
                    // Un módulo no navega: muestra sus secciones en la C (o, si
                    // ya las muestra, las oculta). Se navega al elegir una.
                    if (!tieneC(m)) { setConNombres(false); setModuloMostrado(m.id); if (m.path) navigate(m.path); return; }
                    if (mostrado && nombresAlTocar()) {
                      if (!rielVisible) onRielVisible?.(true);
                      setConNombres(!rielVisible || !conNombres);
                      return;
                    }
                    if (mostrado) {
                      // Recogida en iconos: el clic la vuelve a abrir con nombres.
                      if (rielVisible && cRecogida) { onRecoger?.(false); return; }
                      onRielVisible?.(!rielVisible);
                      return;
                    }
                    onRecoger?.(false);
                    setConNombres(nombresAlTocar());
                    setModuloMostrado(m.id);
                    if (!rielVisible) onRielVisible?.(true);
                    // Núcleo simple: el grupo también abre su última sección
                    // (el del proyecto, solo si hay uno elegido).
                    if (m.path) navigate(m.path);
                  }}
                  onMouseEnter={m.cargar}
                  onFocus={m.cargar}
                  onKeyDown={(event) => alTeclearModulo(event, m)}
                >
                  <m.Icon aria-hidden="true" />
                  {/* Nombre corto bajo el icono: el riel se lee sin adivinar. */}
                  {m.corto && <span className="rail-etiqueta" aria-hidden="true">{m.corto}</span>}
                  {/* En Proyectos, un punto con el color del proyecto abierto
                      recuerda el objeto aunque la C esté oculta. */}
                  {colorProyecto && activo && !abierta && <i className="rail-objeto-punto" style={{ '--p-color': colorPintado(colorProyecto) }} aria-hidden="true" />}
                  {/* Bandeja (U4): lo urgente de tu equipo se nota desde cualquier
                      pantalla; lo rutinario no suma. */}
                  {/* Y el chat, los mensajes para quien lee. */}
                  {avisoDe(m) && <b className="rail-aviso tnum" aria-hidden="true">{cifraDeAviso(avisoDe(m).total)}</b>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="rail-utilidades">
        <button type="button" className="rail-modulo rail-utilidad" onClick={onBuscar} aria-label="Buscar (⌘K)" aria-keyshortcuts="Meta+K Control+K" title="Buscar (⌘K)">
          <IconBuscar aria-hidden="true" />
        </button>
        {onAjustes && (
          <button type="button" className="rail-modulo rail-utilidad" onClick={onAjustes} aria-label="Ajustes" title="Ajustes y módulos">
            <IconAjustes aria-hidden="true" />
          </button>
        )}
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
              ? [{ label: 'Kit visual', icon: <IconKit aria-hidden="true" />, onClick: onKit }]
              : []),
            ...(onPersonas ? [{ label: 'Personas del equipo', icon: <IconEquipo aria-hidden="true" />, onClick: onPersonas }] : []),
            ...(onAtajos ? [{ label: 'Atajos de teclado (?)', icon: <IconTeclado aria-hidden="true" />, onClick: onAtajos }] : []),
            { label: 'Historial de recuperación', icon: <IconHistorial aria-hidden="true" />, onClick: onRespaldos },
            { label: tema === 'dark' ? 'Usar modo claro' : 'Usar modo oscuro', icon: <IconTema aria-hidden="true" />, onClick: onCambiarTema },
            { type: 'divider' },
            ...(onImport ? [{ label: 'Importar datos', icon: <IconImportar aria-hidden="true" />, onClick: onImport }] : []),
            { label: 'Exportar datos', icon: <IconExportar aria-hidden="true" />, onClick: onExport },
            ...(import.meta.env.VITE_BACKEND === 'nube'
              ? [{ type: 'divider' }, { label: `Publicado ${__PUBLICACION__.fecha}${__PUBLICACION__.commit ? `, ${__PUBLICACION__.commit}` : ''}`, isDisabled: true }]
              : []),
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
        // Al elegir una sección la C se recoge en sus iconos (no desaparece):
        // al pasar el puntero muestra los nombres y un clic en el grupo la
        // vuelve a dejar abierta.
        onElegido={() => { setConNombres(false); onRecoger?.(true); }}
        fija={cFija}
        conNombres={conNombres}
      />
    </aside>
  );
}
