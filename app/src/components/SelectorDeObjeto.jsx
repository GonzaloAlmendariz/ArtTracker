import { cloneElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import IconoProyecto from './IconoProyecto.jsx';
import { IconActual, IconAgregar, IconBuscar, IconCambiarObjeto } from '../lib/icons.js';
import { estadoCicloProyecto } from '../lib/project-lifecycle.js';
import { gruposDelSelector, opcionesEnOrden } from '../lib/selector-objeto.js';
import './selector-objeto.css';
import { colorPintado } from '../lib/colorProyecto.js';

// Nivel 2 del contrato de interfaz: el objeto que se está mirando. Vive en el
// sidebar, encima de las secciones del proyecto. Abre un buscador (combobox +
// listbox) operable solo con teclado: escribir filtra, flechas recorren,
// Intro elige, Escape cierra y devuelve el foco al disparador.
// `enLinea`: el buscador se despliega bajo el disparador, dentro de la misma
// superficie (panel del riel), en vez de abrir una segunda capa flotante.
// `disparadorClase` + `contenidoDisparador(proyecto)`: el riel en C dibuja su
// propio disparador (fila con icono y nombre) y conserva el buscador.
export default function SelectorDeObjeto({
  proyectos, proyecto, recientes = [], fijados = [], onSeleccionar, onNuevo, compacto = false,
  onAbiertoCambia, placement = null, enLinea = false, disparadorClase = null, contenidoDisparador = null,
}) {
  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [activoId, setActivoId] = useState(null);
  const inputRef = useRef(null);
  const listaRef = useRef(null);
  const disparadorRef = useRef(null);
  const baseId = useId();

  const grupos = useMemo(
    () => gruposDelSelector(proyectos, { recientes, fijados, consulta }),
    [consulta, fijados, proyectos, recientes],
  );
  const opciones = useMemo(() => opcionesEnOrden(grupos), [grupos]);
  const opcionId = (id) => `${baseId}-op-${id}`;

  // Al abrir o filtrar, la opción activa es el proyecto actual si está visible;
  // si no, la primera coincidencia.
  useEffect(() => {
    if (!abierto) return;
    setActivoId((actual) => {
      if (actual && opciones.some((item) => item.id === actual)) return actual;
      return opciones.find((item) => item.id === proyecto?.id)?.id ?? opciones[0]?.id ?? null;
    });
  }, [abierto, opciones, proyecto?.id]);

  // En línea no hay capa de Astryx que lleve el foco: se lleva al buscador.
  useEffect(() => {
    if (enLinea && abierto) inputRef.current?.focus();
  }, [enLinea, abierto]);

  useEffect(() => {
    if (!abierto || !activoId) return;
    document.getElementById(opcionId(activoId))?.scrollIntoView({ block: 'nearest' });
  }, [abierto, activoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarAbierto = (valor) => {
    setAbierto(valor);
    onAbiertoCambia?.(valor);
    if (!valor) {
      setConsulta('');
      setActivoId(null);
    }
  };

  const elegir = (id) => {
    cambiarAbierto(false);
    if (id && id !== proyecto?.id) onSeleccionar?.(id);
  };

  const mover = (paso) => {
    if (!opciones.length) return;
    const indice = opciones.findIndex((item) => item.id === activoId);
    const siguiente = indice < 0
      ? (paso > 0 ? 0 : opciones.length - 1)
      : Math.min(Math.max(indice + paso, 0), opciones.length - 1);
    setActivoId(opciones[siguiente].id);
  };

  const alTeclear = (event) => {
    switch (event.key) {
      case 'ArrowDown': event.preventDefault(); mover(1); break;
      case 'ArrowUp': event.preventDefault(); mover(-1); break;
      case 'PageDown': event.preventDefault(); mover(5); break;
      case 'PageUp': event.preventDefault(); mover(-5); break;
      case 'Home': if (!consulta) { event.preventDefault(); setActivoId(opciones[0]?.id ?? null); } break;
      case 'End': if (!consulta) { event.preventDefault(); setActivoId(opciones.at(-1)?.id ?? null); } break;
      case 'Enter': event.preventDefault(); elegir(activoId); break;
      case 'Escape':
        if (enLinea) {
          event.preventDefault();
          event.stopPropagation();
          cambiarAbierto(false);
          disparadorRef.current?.focus();
        }
        break;
      default: break;
    }
  };

  const estado = proyecto ? estadoCicloProyecto(proyecto.estado).label : null;
  const etiquetaDisparador = proyecto
    ? `Proyecto: ${proyecto.codigo} · ${proyecto.nombre}. Cambiar de proyecto`
    : 'Elegir un proyecto';

  const contenido = (
    <div className={`selector-objeto-panel ${enLinea ? 'is-en-linea' : ''}`.trim()}>
      <label className="selector-objeto-busqueda">
        <IconBuscar aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${baseId}-lista`}
          aria-activedescendant={activoId ? opcionId(activoId) : undefined}
          aria-autocomplete="list"
          aria-label="Buscar proyecto por código, nombre o cliente"
          placeholder="Buscar proyecto…"
          value={consulta}
          onChange={(event) => setConsulta(event.target.value)}
          onKeyDown={alTeclear}
        />
      </label>
      <ul ref={listaRef} id={`${baseId}-lista`} role="listbox" aria-label="Proyectos" className="selector-objeto-lista">
        {grupos.map((grupo) => (
          <li key={grupo.id} role="none" className="selector-objeto-grupo">
            <span id={`${baseId}-g-${grupo.id}`} className="selector-objeto-grupo-label" aria-hidden="true">{grupo.label}</span>
            <ul role="group" aria-labelledby={`${baseId}-g-${grupo.id}`}>
              {grupo.proyectos.map((item) => (
                <li
                  key={item.id}
                  id={opcionId(item.id)}
                  role="option"
                  aria-selected={item.id === proyecto?.id}
                  data-activo={item.id === activoId || undefined}
                  className="selector-objeto-opcion"
                  style={{ '--p-color': colorPintado(item.color ?? 'var(--brand-primary)') }}
                  onPointerMove={() => setActivoId(item.id)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => elegir(item.id)}
                >
                  <IconoProyecto proyecto={item} size="compacto" />
                  <span className="selector-objeto-opcion-copy">
                    <strong>{item.nombre}</strong>
                    <small className="tnum">{item.codigo}{item.cliente ? ` · ${item.cliente}` : ''}</small>
                  </span>
                  {item.id === proyecto?.id && <IconActual className="selector-objeto-actual" aria-hidden="true" />}
                </li>
              ))}
            </ul>
          </li>
        ))}
        {opciones.length === 0 && (
          <li role="none" className="selector-objeto-vacio">
            {consulta.trim() ? `Ningún proyecto coincide con "${consulta.trim()}".` : 'Todavía no hay proyectos registrados.'}
          </li>
        )}
      </ul>
      {onNuevo && (
        <footer className="selector-objeto-pie">
          <button type="button" className="btn-quiet selector-objeto-nuevo" onClick={() => { cambiarAbierto(false); onNuevo(); }}>
            <IconAgregar aria-hidden="true" /> Nuevo proyecto
          </button>
          {!enLinea && (
            <span className="selector-objeto-ayuda" aria-hidden="true">
              <kbd>↑↓</kbd> recorrer <kbd>Intro</kbd> abrir <kbd>Esc</kbd> cerrar
            </span>
          )}
        </footer>
      )}
    </div>
  );

  const disparador = contenidoDisparador ? (
    <button
      ref={disparadorRef}
      type="button"
      className={disparadorClase ?? undefined}
      style={proyecto?.color ? { '--p-color': colorPintado(proyecto.color) } : undefined}
      aria-label={etiquetaDisparador}
    >
      {contenidoDisparador(proyecto)}
    </button>
  ) : (
    <button
      ref={disparadorRef}
      type="button"
      className={`selector-objeto ${compacto ? 'is-compacto' : ''} ${proyecto ? '' : 'is-vacio'}`.trim()}
      style={proyecto?.color ? { '--p-color': colorPintado(proyecto.color) } : undefined}
      aria-label={etiquetaDisparador}
      title={compacto && proyecto ? `${proyecto.codigo} · ${proyecto.nombre}` : undefined}
    >
      {proyecto ? <IconoProyecto proyecto={proyecto} size={compacto ? 'estandar' : 'compacto'} /> : <IconBuscar aria-hidden="true" />}
      {!compacto && (
        <span className="selector-objeto-copy">
          <strong>{proyecto ? proyecto.nombre : 'Elige un proyecto'}</strong>
          <small className="tnum">{proyecto ? `${proyecto.codigo} · ${estado}` : `${proyectos.length} disponibles`}</small>
        </span>
      )}
      {!compacto && <IconCambiarObjeto aria-hidden="true" className="selector-objeto-chevron" />}
    </button>
  );

  if (enLinea) {
    return (
      <div className="selector-objeto-en-linea">
        {cloneElement(disparador, {
          'aria-expanded': abierto,
          onClick: () => cambiarAbierto(!abierto),
        })}
        {abierto && contenido}
      </div>
    );
  }

  return (
    <Popover
      isOpen={abierto}
      onOpenChange={cambiarAbierto}
      placement={placement ?? (compacto ? 'end' : 'below')}
      alignment="start"
      label="Elegir proyecto"
      closeButtonLabel="Cerrar selector de proyecto"
      content={contenido}
      className="selector-objeto-popover"
    >
      {disparador}
    </Popover>
  );
}
