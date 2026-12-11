import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import SelectorDeObjeto from './SelectorDeObjeto.jsx';
import IconoProyecto from './IconoProyecto.jsx';
import IsotipoVivo from './IsotipoVivo.jsx';
import {
  IconBuscar, IconMas, IconCatalogos, IconHistorial, IconInforme, IconImportar,
  IconExportar, IconKit, IconTema, IconTeclado, IconAjustes, IconDesplegar, IconAcoplarIzquierda,
} from '../lib/icons.js';
import { navigationPath } from '../app/navigation.js';
import './app-rail.css';
import './menu-lateral.css';

// Menú lateral con nombres (núcleo simple, dic 2026). Reemplaza al riel de
// iconos mudos: cada módulo es un grupo con su nombre y sus secciones a la
// vista. Solo se despliega el grupo donde uno está (y los que la persona
// abra); plegado, el menú queda en iconos con el nombre al pasar el puntero.
// Las secciones de los módulos opcionales apagados ya llegan filtradas.
export default function MenuLateral({
  modulos, moduloActivo, proyectoActivoId, objeto = null, urgentes = null,
  plegado = false, onPlegar,
  onBuscar, onAjustes, onCatalogos, onAtajos, onKit, onRespaldos, onCorte, onImport, onExport,
  tema = 'light', onCambiarTema,
}) {
  const [abiertos, setAbiertos] = useState(() => new Set([moduloActivo]));
  useEffect(() => {
    setAbiertos((actual) => (actual.has(moduloActivo) ? actual : new Set([...actual, moduloActivo])));
  }, [moduloActivo]);
  const alternar = (id) => setAbiertos((actual) => {
    const siguiente = new Set(actual);
    if (siguiente.has(id)) siguiente.delete(id);
    else siguiente.add(id);
    return siguiente;
  });

  const masOpciones = [
    ...(import.meta.env.DEV && onKit ? [{ label: 'Kit visual…', icon: <IconKit aria-hidden="true" />, onClick: onKit }] : []),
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
          aria-label={plegado ? 'Mostrar los nombres del menú' : 'Plegar el menú'}
          title={plegado ? 'Mostrar los nombres del menú' : 'Plegar el menú'}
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
        {modulos.map((m) => (
          <GrupoModulo
            key={m.id}
            modulo={m}
            activo={m.id === moduloActivo}
            abierto={!plegado && abiertos.has(m.id)}
            plegado={plegado}
            onAlternar={() => alternar(m.id)}
            proyectoActivoId={proyectoActivoId}
            objeto={m.id === 'proyectos' ? objeto : null}
            urgentes={m.id === 'panorama' ? urgentes : null}
          />
        ))}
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

function GrupoModulo({ modulo, activo, abierto, plegado, onAlternar, proyectoActivoId, objeto, urgentes }) {
  const aviso = urgentes?.total > 0 ? urgentes : null;
  const Icono = modulo.Icon;
  const idLista = `menu-grupo-${modulo.id}`;

  // Plegado, el módulo es un enlace directo a su sección de partida.
  if (plegado) {
    return (
      <NavLink
        to={modulo.path}
        className={`menu-lateral-item menu-lateral-modulo ${activo ? 'is-activo' : ''}`}
        aria-current={activo ? 'page' : undefined}
        aria-label={aviso ? `${modulo.titulo}: ${aviso.total} para atender hoy` : modulo.titulo}
        title={modulo.titulo}
        onMouseEnter={modulo.cargar}
        onFocus={modulo.cargar}
      >
        <span className="menu-lateral-icono">
          {Icono && <Icono aria-hidden="true" />}
          {aviso && <b className="menu-lateral-aviso tnum" aria-hidden="true">{aviso.total}</b>}
        </span>
      </NavLink>
    );
  }

  return (
    <section className={`menu-lateral-grupo ${activo ? 'is-activo' : ''}`}>
      <button
        type="button"
        className="menu-lateral-item menu-lateral-modulo"
        aria-expanded={abierto}
        aria-controls={idLista}
        onClick={onAlternar}
        onMouseEnter={modulo.cargar}
        onFocus={modulo.cargar}
      >
        <span className="menu-lateral-icono">{Icono && <Icono aria-hidden="true" />}</span>
        <span className="menu-lateral-texto">{modulo.titulo}</span>
        {aviso && !abierto && <b className="menu-lateral-cuenta tnum" aria-label={`${aviso.total} para atender hoy`}>{aviso.total}</b>}
        <IconDesplegar className="menu-lateral-flecha" aria-hidden="true" />
      </button>
      {abierto && (
        <ul id={idLista} className="menu-lateral-lista">
          {objeto && (
            <li className="menu-lateral-fila-objeto">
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
                    <span className="menu-lateral-texto">{proyecto ? proyecto.nombre : 'Elegir un proyecto'}</span>
                  </>
                )}
              />
            </li>
          )}
          {modulo.secciones.map((s) => {
            const avisoSeccion = aviso && s.id === 'estado-alertas' ? aviso : null;
            const base = navigationPath(modulo.id, s.id, { projectId: proyectoActivoId });
            const to = avisoSeccion && base && avisoSeccion.alcance === 'mi-equipo' ? `${base}?alcance=mi-equipo` : base;
            const IconoSeccion = s.Icon;
            const contenido = (
              <>
                <span className="menu-lateral-icono">{IconoSeccion && <IconoSeccion aria-hidden="true" />}</span>
                <span className="menu-lateral-texto">{s.titulo}</span>
                {avisoSeccion && <b className="menu-lateral-cuenta tnum" aria-hidden="true">{avisoSeccion.total}</b>}
              </>
            );
            return (
              <li key={s.id}>
                {to ? (
                  <NavLink
                    to={to}
                    end
                    className="menu-lateral-item menu-lateral-seccion"
                    aria-label={avisoSeccion ? `${s.titulo} · ${avisoSeccion.total} para atender hoy` : undefined}
                  >
                    {contenido}
                  </NavLink>
                ) : (
                  // Sin proyecto elegido la sección se ve desactivada; no
                  // desaparece en silencio (contrato §5.5).
                  <span className="menu-lateral-item menu-lateral-seccion is-desactivada" aria-disabled="true" title="Elige un proyecto">
                    {contenido}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
