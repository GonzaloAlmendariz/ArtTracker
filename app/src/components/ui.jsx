import { MarcaTono } from './Piezas.jsx';
import BotonProyecto, { ProyectosContext } from './CambiarProyecto.jsx';
import { useEnTelefono } from '../lib/use-en-telefono.js';
import { EtiquetaPestana, useModosDeTitulo, usePestanasDestino } from './PestanasDestino.jsx';
import { MAXIMO_SEGMENTOS } from '../lib/etiqueta-corta.js';
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRelevo } from '../lib/use-relevo.js';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { IconCerrar, IconSiguiente } from '../lib/icons.js';
import BitacoraFormattedContent from './BitacoraFormattedContent.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import IconoProyecto from './IconoProyecto.jsx';

// Primitivas de producto compartidas (bajo los recipes del manifiesto).
import {
  ESTADO_LABEL, TIPO_LABEL, ROL_LABEL, fmtCorto, diasAlDeadline,
  ESTADO_PROYECTO_LABEL, ETAPA_ESTUDIO_LABEL,
  ESFUERZO_NIVELES, factorDeEsfuerzo, nivelDeEsfuerzo,
} from '../lib/domain.js';
import { normalizarEstadoProyecto } from '../lib/project-lifecycle.js';
import { enlaceParaAbrir, rutaPropia } from '../lib/enlace.js';
import { ISOTIPO } from '../lib/marca.js';
import { colorPintado } from '../lib/colorProyecto.js';
import { useStoreOpcional } from '../lib/store.jsx';
import { tonoDePersona } from '../lib/tono-persona.js';
import { usePixelesDe } from './pixeles-de-persona.js';
import { DibujoPixeles } from '../modules/chat/Avatar.jsx';

// Abre un enlace externo (Drive, cronograma) en el navegador del sistema.
export function abrirEnlace(valor) {
  const url = enlaceParaAbrir(valor);
  if (!url) return;
  const ruta = rutaPropia(url);
  if (ruta) { window.location.hash = `#${ruta}`; return; }
  if (window.arttracker?.openExternal) window.arttracker.openExternal(url);
  else window.open(url, '_blank', 'noopener');
}

// La persona: el avatar que dibujó en el chat o, si no tiene, sus iniciales
// sobre un tono propio, el mismo del cronograma (dueño, 22 dic: «GA» y «GO» se
// confundían). Con `dibujo={false}` van solo las iniciales: así se ven en el
// calendario y el árbol (dueño, 20 dic), que tienen poco sitio.
export function Avatar({ resp, title, dibujo = true }) {
  const rol = ROL_LABEL[resp.rol] ? resp.rol : 'sin_definir';
  const pixelesDe = usePixelesDe();
  const px = dibujo ? pixelesDe(resp.id) : null;
  const indice = useStoreOpcional()?.data?.responsables?.findIndex((r) => r.id === resp.id) ?? -1;
  const conTono = !px && indice >= 0;
  return (
    <span
      className={`avatar avatar--rol-${rol} ${px ? 'avatar--dibujo' : ''}${conTono ? 'avatar--tono' : ''}`.trim()}
      style={conTono ? { '--persona-tono': tonoDePersona(indice) } : undefined}
      title={title ?? `${resp.nombre}, ${ROL_LABEL[rol]}`}
    >
      {px ? <DibujoPixeles px={px} /> : resp.iniciales}
    </span>
  );
}

export function ModuleHeading({ eyebrow, title, description, Icon, className = '' }) {
  return (
    <div className={`module-heading ${className}`.trim()}>
      {Icon && <span className="module-heading-icon"><Icon aria-hidden="true" /></span>}
      <div className="module-heading-copy">
        {eyebrow && <span className="module-heading-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p className="module-heading-description">{description}</p>}
      </div>
    </div>
  );
}

// Nivel 4 del contrato de interfaz: dónde estoy. Antetítulo = módulo, o el
// objeto (código y nombre del proyecto, con su color); título = la sección.
// A la derecha, como mucho una línea de estado y una acción principal. Los
// indicadores no van aquí: son la primera región de la superficie.
// Un meta de texto que es solo conteos ("3 abiertas, 2 cerradas") se dibuja
// como cifras: cada tramo, con su número destacado.
export function metaComoCifras(meta) {
  if (typeof meta !== 'string' || !meta.includes(', ')) return meta;
  const tramos = meta.split(', ').map((tramo) => tramo.match(/^([\d.,]+%?(?:\s+de\s+[\d.,]+)?)\s+(.+)$/));
  if (!tramos.every(Boolean)) return meta;
  const items = tramos.map((m) => ({ valor: m[1], etiqueta: m[2] }));
  return <Cifras items={items} />;
}

// Cifras de cabecera: número destacado + etiqueta, separadas por un divisor
// fino (en vez de «5 activos · 0 retirados · …»). `tono: 'alerta'` marca la
// cifra que pide atención cuando no es cero.
export function Cifras({ items }) {
  // Sin cifras que decir (cartera vacía), no queda una línea en blanco. Un cero
  // no dice nada: "0 proyectos" sobre "Todavía no participas en un proyecto".
  const visibles = items.filter((item) => item && item.valor !== 0);
  if (!visibles.length) return null;
  return (
    <span className="cifras">
      {/* Un espacio real entre cifras: separadas solo por margen, el lector de
          pantalla las leía pegadas («5 en setiembre20 en la agenda»). */}
      {visibles.map((item, i) => (
        <span key={`${i}-${item.etiqueta}`} className="cifra" data-tono={item.tono && item.valor ? item.tono : undefined}>
          {i > 0 && <span className="sr-only"> </span>}
          {item.etiquetaPrimero ? <>{item.etiqueta} <strong className="tnum">{item.valor}</strong></> : (
            <>{item.valor != null && <><strong className="tnum">{item.valor}</strong> </>}{item.etiqueta}</>
          )}
        </span>
      ))}
    </span>
  );
}

// `modes`: el modo de vista de la página (un ViewSwitch) vive en la cabecera
// cuando no hay filtros que lo acompañen; así no ocupa una barra entera.
export function PageHeader({ eyebrow: antetitulo, objeto = null, title, meta, action, modes = null, className = '' }) {
  // Un antetítulo igual al título («Calendario / Calendario») no dice nada.
  const eyebrow = typeof antetitulo === 'string' && antetitulo === title ? null : antetitulo;
  // Las pestañas del grupo van en la línea del antetítulo, después de él o de
  // la identidad del proyecto. Solo se ven en el celular: en pantallas más
  // grandes las secciones están en la C del riel.
  const pestanas = usePestanasDestino();
  const modos = useModosDeTitulo();
  const enTelefono = useEnTelefono();
  const conCambio = Boolean(useContext(ProyectosContext)) && enTelefono;
  // En el celular (dueño, 12 dic): antetítulo, pestañas y título decían lo
  // mismo dos veces («Calendario · Calendario | Cruces · Cruces»). Lo que ya
  // dice una pestaña no se repite: esas piezas se marcan y el CSS del celular
  // las oculta a la vista (el h1 sigue para lectores de pantalla).
  const etiquetas = new Set([
    pestanas?.props?.destino?.titulo,
    ...(pestanas?.props?.pestanas ?? []).map((p) => p.etiqueta),
  ].filter(Boolean));
  const tituloRepetido = Boolean(pestanas) && typeof title === 'string' && etiquetas.has(title);
  const antetituloRepetido = Boolean(pestanas) && typeof eyebrow === 'string' && etiquetas.has(eyebrow);
  return (
    <header
      className={`page-frame-header page-header ${objeto ? 'page-header--objeto' : ''} ${className}`.trim()}
      style={objeto?.color ? { '--p-color': colorPintado(objeto.color) } : undefined}
    >
      <div className="page-header-copy">
        <span className={`page-header-eyebrow ${pestanas ? 'con-pestanas' : ''}`.trim()}>
          {objeto ? (
            <>
              {/* En el teléfono el nombre es el botón para cambiar de
                  proyecto; en iPad y PC eso vive en la C del riel. */}
              {conCambio ? <BotonProyecto proyecto={objeto} /> : (
                <>
                  <IconoProyecto proyecto={objeto} size="micro" />
                  <span className="page-header-objeto">
                    <span className="page-header-codigo tnum">{objeto.codigo}</span> {objeto.nombre}
                  </span>
                </>
              )}
              {pestanas}
            </>
          ) : (
            <>
              {antetituloRepetido ? <span className="page-header-antetitulo-repetido">{eyebrow}</span> : eyebrow}
              {pestanas}
            </>
          )}
        </span>
        {modos
          // Con modos (Plan › Lista | Gantt) el título es el destino: «Gantt»
          // junto a «Lista | Gantt» se decía dos veces (17 dic).
          ? <div className="page-header-titulo"><h1 className={pestanas && etiquetas.has(modos.props?.destino?.titulo) ? 'page-header-titulo-repetido' : undefined}>{modos.props?.destino?.titulo ?? title}</h1>{modos}<div className="page-header-controles" id="controles-de-vista" /></div>
          : <h1 className={tituloRepetido ? 'page-header-titulo-repetido' : undefined}>{title}</h1>}
      </div>
      {(meta || action || modes) && (
        <div className="page-header-end">
          {modes && <div className="page-header-modes">{modes}</div>}
          {meta && <span className="page-header-meta">{metaComoCifras(meta)}</span>}
          {action}
        </div>
      )}
    </header>
  );
}

// Nivel 5 del contrato: barra de vista de una sola fila. Con ranuras se arma
// siempre igual: izquierda, el modo de vista (pestañas); centro, los filtros;
// derecha, periodo y «Opciones». Sin ranuras conserva el contenedor libre.
export function ViewToolbar({
  as: Tag = 'div', children, className = '', label, modes, filters, end,
}) {
  const conRanuras = Boolean(modes || filters || end);
  return (
    <Tag className={`view-toolbar ${conRanuras ? 'view-bar' : ''} ${className}`.trim()} aria-label={label}>
      {conRanuras ? (
        <>
          {modes && <div className="view-bar-modes">{modes}</div>}
          {filters && <div className="view-bar-filters" role="group" aria-label="Filtros">{filters}</div>}
          <span className="view-bar-spacer" aria-hidden="true" />
          {end && <div className="view-bar-end">{end}</div>}
          {children}
        </>
      ) : children}
    </Tag>
  );
}

// Filtro de proyecto (capa C): el mismo control en todas las vistas generales.
// Recorta lo visible; ir al proyecto es un enlace aparte («Abrir proyecto»).
export function FiltroProyecto({ proyectos = [], value = 'todos', onChange, label = 'Filtrar por proyecto', className = '' }) {
  return (
    <label className={`view-filter ${value !== 'todos' ? 'is-active' : ''} ${className}`.trim()}>
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => onChange?.(event.target.value)} aria-label={label}>
        <option value="todos">Todos los proyectos</option>
        {proyectos.map((proyecto) => (
          <option key={proyecto.id} value={proyecto.id} data-detalle={proyecto.codigo} data-color={proyecto.color ?? undefined}>{proyecto.nombre}</option>
        ))}
      </select>
    </label>
  );
}

export function ViewSwitch({ value, onChange, options, label, className = '' }) {
  const rootRef = useRef(null);
  // M4: una sola píldora que se desliza hasta la opción activa. Se mide del
  // botón activo; la transición se enciende después de la primera medida para
  // que no entre deslizándose desde el borde.
  const [pildora, setPildora] = useState(null);
  const [lista, setLista] = useState(false);
  useLayoutEffect(() => {
    const raiz = rootRef.current;
    if (!raiz) return undefined;
    const medir = () => {
      const activo = raiz.querySelector('button.is-active');
      setPildora(activo ? { x: activo.offsetLeft, y: activo.offsetTop, w: activo.offsetWidth, h: activo.offsetHeight } : null);
    };
    medir();
    const observador = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    observador?.observe(raiz);
    return () => observador?.disconnect();
  }, [value, options]);
  useEffect(() => {
    if (!pildora || lista) return undefined;
    const cuadro = requestAnimationFrame(() => setLista(true));
    return () => cancelAnimationFrame(cuadro);
  }, [pildora, lista]);
  const moveFocus = (event, index) => {
    const enabled = Array.from(rootRef.current?.querySelectorAll('button:not(:disabled)') ?? []);
    const current = enabled.indexOf(event.currentTarget);
    if (current < 0 || enabled.length === 0) return;
    let next = current;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % enabled.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + enabled.length) % enabled.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = enabled.length - 1;
    else return;
    event.preventDefault();
    enabled[next]?.focus();
    const selected = options.find((option) => String(option.id) === enabled[next]?.dataset.optionId);
    if (selected) onChange(selected.id, index);
  };

  return (
    <div
      ref={rootRef}
      className={`seg-switch ${pildora ? 'con-pildora' : ''} ${options.length > MAXIMO_SEGMENTOS ? 'es-muchas' : ''} ${className}`.replace(/\s+/g, ' ').trim()}
      data-lista={lista || undefined}
      role="tablist"
      aria-label={label}
      style={{
        '--segmentos': options.length,
        ...(pildora ? { '--seg-x': `${pildora.x}px`, '--seg-y': `${pildora.y}px`, '--seg-w': `${pildora.w}px`, '--seg-h': `${pildora.h}px` } : {}),
      }}
    >
      {pildora && <span className="seg-switch-pildora" aria-hidden="true" />}
      {options.map((option, index) => {
        const active = option.id === value;
        const OptionIcon = option.Icon;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            data-option-id={option.id}
            title={option.title ?? (typeof option.label === 'string' && option.label.length > 14 ? option.label : undefined)}
            className={active ? 'is-active' : ''}
            disabled={option.disabled}
            onClick={() => onChange(option.id, index)}
            onKeyDown={(event) => moveFocus(event, index)}
          >
            {OptionIcon && <OptionIcon aria-hidden="true" />}
            {OptionIcon
              ? <span className="seg-switch-label"><EtiquetaPestana texto={option.label} /></span>
              : <EtiquetaPestana texto={option.label} />}
          </button>
        );
      })}
    </div>
  );
}

export function IconButton({
  label,
  tooltip = label,
  tooltipPlacement = 'above',
  tooltipAlignment = 'center',
  disabledReason,
  Icon,
  buttonRef,
  danger = false,
  className = '',
  type = 'button',
  disabled = false,
  onClick,
  onKeyDown,
  ...props
}) {
  const hasDisabledReason = disabled && Boolean(disabledReason);
  const tooltipContent = hasDisabledReason ? disabledReason : tooltip;
  const button = (
    <button
      ref={buttonRef}
      type={type}
      className={`icon-btn ${danger ? 'icon-btn--danger' : ''} ${className}`.trim()}
      aria-label={label}
      aria-disabled={hasDisabledReason || undefined}
      disabled={disabled && !hasDisabledReason}
      onClick={(event) => {
        if (hasDisabledReason) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      onKeyDown={(event) => {
        if (hasDisabledReason && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          return;
        }
        onKeyDown?.(event);
      }}
      {...props}
    >
      <Icon aria-hidden="true" />
    </button>
  );

  if (!tooltipContent) return button;
  return (
    <Tooltip
      content={tooltipContent}
      placement={tooltipPlacement}
      alignment={tooltipAlignment}
      hasHoverIndication={false}
    >
      {button}
    </Tooltip>
  );
}

// Solo un diálogo que se ve tiene prioridad sobre Escape. Un popover montado
// pero oculto (el selector de proyecto del riel) también lleva
// role="dialog" y, contado, dejaba a todos los inspectores sin Escape.
function hayDialogoVisible() {
  return [...document.querySelectorAll('[role="dialog"], dialog[open]')].some((nodo) => {
    if (typeof nodo.checkVisibility === 'function') {
      return nodo.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    }
    const estilo = getComputedStyle(nodo);
    return estilo.display !== 'none' && estilo.visibility !== 'hidden' && Number(estilo.opacity) > 0;
  });
}

// Acción lenta (PDF, exportar, importar): una a la vez. La ref frena el
// segundo clic antes del próximo render; el estado bloquea el botón y cambia
// su texto mientras corre. Devuelve [clave en curso o null, correr(clave, fn)].
export function useAccionEnCurso() {
  const [enCurso, setEnCurso] = useState(null);
  const enCursoRef = useRef(null);
  const correr = useCallback(async (clave, accion) => {
    if (enCursoRef.current) return undefined;
    enCursoRef.current = clave;
    setEnCurso(clave);
    try {
      return await accion();
    } finally {
      enCursoRef.current = null;
      setEnCurso(null);
    }
  }, []);
  return [enCurso, correr];
}

export function useInspectorEscape(onClose, active = true) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!active || typeof closeRef.current !== 'function') return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
      if (hayDialogoVisible()) return;
      event.preventDefault();
      event.stopPropagation();
      closeRef.current?.();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [active]);
}

// Contrato de Armonía v1.0.0 §5 — grilla de vista y región con scroll propio.
// ViewGrid reparte todo el alto del workbench; ViewRegion es el panel canónico
// head (auto) · body (1fr, dueño de scroll). Los módulos no re-inventan esta
// estructura: declaran plantilla y regiones.
export function ViewGrid({ template, className = '', style, children, as: Tag = 'div' }) {
  const templates = Array.isArray(template) ? template : [template];
  const classes = templates.filter(Boolean).map((name) => `view-grid--${name}`).join(' ');
  return <Tag className={`view-grid ${classes} ${className}`.trim()} style={style}>{children}</Tag>;
}

export function ViewRegion({
  eyebrow, title, description, meta, actions, label,
  flush = false, center = false, flat = false,
  className = '', bodyClassName = '', as: Tag = 'section', children,
}) {
  const hasHead = Boolean(eyebrow || title || description || meta || actions);
  const bodyClasses = [
    'view-region-body',
    flush ? 'view-region-body--flush' : '',
    center ? 'view-region-body--center' : '',
    bodyClassName,
  ].filter(Boolean).join(' ');
  return (
    <Tag className={`view-region ${flat ? 'view-region--flat' : ''} ${className}`.trim()} aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      {hasHead && (
        <header className="view-region-head">
          <div className="view-region-head-copy">
            {eyebrow && <span className="micro-label">{eyebrow}</span>}
            {title && <h3 className="section-title">{title}</h3>}
            {description && <p className="view-region-head-description">{description}</p>}
          </div>
          {meta && <span className="view-region-head-meta">{metaComoCifras(meta)}</span>}
          {actions && <div className="view-region-actions">{actions}</div>}
        </header>
      )}
      <div className={bodyClasses}>{children}</div>
    </Tag>
  );
}

// Acción silenciosa de navegación: "Abrir X →". Terciaria, sin borde; como
// último hijo de un view-region-body se convierte en pie de tarjeta con
// hairline (ver theme.css). Para saltar al hogar editable de un dato.
export function QuietAction({ children, onClick, disabled = false, title, className = '' }) {
  return (
    <button type="button" className={`btn-quiet ${className}`.trim()} onClick={onClick} disabled={disabled} title={title}>
      <span>{children}</span>
      <IconSiguiente aria-hidden="true" />
    </button>
  );
}

export function EmptyState({
  Icon, title, description, actions, variant = 'default', className = '',
}) {
  const variantClass = variant === 'brand' ? 'empty-brand' : variant === 'compact' ? 'empty-state--compact' : '';
  return (
    <div className={`empty-state ${variantClass} ${className}`.trim()}>
      {variant === 'brand'
        ? <img className="empty-mark" src={ISOTIPO} alt="" />
        : Icon && <MarcaTono Icon={Icon} tamano={variant === 'compact' ? undefined : 'grande'} />}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {actions && <div className="empty-actions">{actions}</div>}
    </div>
  );
}

export function ReadInspector({
  eyebrow, title, lead = null, onClose, returnFocusRef, closeLabel = 'Cerrar detalle', children, footer, className = '',
  ariaLabel,
}) {
  const closeInspector = () => {
    onClose?.();
    requestAnimationFrame(() => returnFocusRef?.current?.focus());
  };
  useInspectorEscape(closeInspector, Boolean(onClose));
  const cuerpoRef = useRef(null);
  useRelevo(cuerpoRef, typeof title === 'string' ? title : null);

  return (
    <aside className={`inspector read-inspector ${className}`.trim()} aria-label={ariaLabel ?? (typeof title === 'string' ? title : undefined)}>
      <header className="inspector-head">
        <div>
          {eyebrow && <span className="micro-label">{eyebrow}</span>}
          <h2 className="inspector-title">{title}</h2>
          {/* Lo que debe leerse a primera vista (la fecha, en el cronograma):
              va en la cabecera y se queda con ella al bajar. */}
          {lead && <div className="inspector-lead">{lead}</div>}
        </div>
        {onClose && <IconButton label={closeLabel} Icon={IconCerrar} onClick={closeInspector} />}
      </header>
      <div className="inspector-body" ref={cuerpoRef}>{children}</div>
      {footer && <footer className="inspector-actions">{footer}</footer>}
    </aside>
  );
}

export function DataTable({ density = 'standard', caption, children, className = '' }) {
  return (
    <table className={`data-table data-table--${density} ${className}`.trim()}>
      {caption && <caption className="sr-only">{caption}</caption>}
      {children}
    </table>
  );
}

// Contratos visuales de aplicación. Estos adapters conservan la identidad de
// ArtTracker y evitan que cada módulo vuelva a inventar switches, inspectores,
// metadata, grupos de personas o tablas densas.
export function AppViewSwitcher(props) {
  return <ViewSwitch {...props} />;
}

export function DetailPanel({ mode = 'docked', ...props }) {
  return <ReadInspector {...props} className={`detail-panel is-${mode} ${props.className ?? ''}`.trim()} />;
}

export function MetadataList({ items = [], className = '', label }) {
  return (
    <dl className={`metadata-list ${className}`.trim()} aria-label={label}>
      {items.map((item) => (
        <div className="metadata-list-row" key={item.id ?? item.label}>
          <dt>{item.label}</dt>
          {/* Sin dato: dicho con palabras, no con un «—» suelto. */}
          <dd className={item.numeric ? 'tnum' : undefined} data-vacio={item.value == null || undefined}>{item.value ?? 'Sin registrar'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PeopleGroup({ people = [], limit = 4, className = '', empty = '—' }) {
  const visibles = people.filter(Boolean).slice(0, limit);
  const restantes = Math.max(0, people.filter(Boolean).length - visibles.length);
  const nombre = people.filter(Boolean).map((persona) => persona.nombre).join(', ') || 'Sin personas asignadas';
  return (
    <span className={`people-group ${className}`.trim()} role="img" aria-label={nombre}>
      {visibles.map((persona) => <Avatar key={persona.id} resp={persona} />)}
      {restantes > 0 && <b className="people-group-overflow">+{restantes}</b>}
      {visibles.length === 0 && <span className="people-group-empty">{empty}</span>}
    </span>
  );
}

export function AppDataTable(props) {
  return <DataTable {...props} className={`app-data-table ${props.className ?? ''}`.trim()} />;
}

export function HeatmapTable({ caption, children, className = '' }) {
  return (
    <section className={`heatmap-table-scroll ${className}`.trim()}>
      <table className="heatmap-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </section>
  );
}

export function ChipRol({ resp }) {
  return (
    <span className={`chip chip--rol-${resp.rol}`}>
      {resp.iniciales}, {ROL_LABEL[resp.rol]}
    </span>
  );
}

const TONO_TIPO = {
  avance: 'chip--success',
  dificultad: 'chip--warn',
  observacion: 'chip--info',
  reporte: 'chip--info chip--reporte',
  decision: 'chip--accent chip--decision',
  reunion: 'chip--meeting',
};
export function ChipTipo({ tipo }) {
  return <span className={`chip ${TONO_TIPO[tipo]}`}>{TIPO_LABEL[tipo]}</span>;
}

export function ChipDeadline({ proyecto }) {
  // Sin fecha final (un frente interno) no hay plazo que mostrar.
  if (!proyecto?.deadline) return null;
  const dias = diasAlDeadline(proyecto);
  const tono = dias < 0 ? 'chip--danger' : dias <= 7 ? 'chip--danger' : dias <= 14 ? 'chip--warn' : '';
  const estimada = proyecto.confianzaFin === 'estimada';
  // Sin abreviaturas (V20): «4 días», no «4 d»; lo estimado lo dicen el borde
  // punteado y la ayuda, y el lector de pantalla lo oye completo.
  const nDias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;
  const texto =
    dias < 0 ? `Venció hace ${nDias(-dias)}` : dias === 0 ? 'Vence hoy'
      // Fecha y cuánto falta en dos piezas, sin «·» entre ellas.
      : <><span>{fmtCorto(proyecto.deadline)}</span><span className="chip-relativo">en {nDias(dias)}</span></>;
  return (
    <span
      className={`chip tnum ${tono} ${estimada ? 'chip--estimada' : ''}`}
      title={estimada ? 'Fecha estimada, aún sin confirmar con el cliente' : undefined}
    >
      {texto}{estimada && <span className="sr-only">. Fecha estimada</span>}
    </span>
  );
}

// Estilo de chip para colores asignables del catálogo (alphas de la identidad)
// En oscuro, --asignable-tinta aclara el texto mezclándolo con la tinta del
// tema; en claro vale 100 % y el color queda tal cual.
export const estiloAsignable = (hex) => ({
  background: `color-mix(in srgb, ${hex} 12%, var(--surface-paper))`,
  borderColor: `color-mix(in srgb, ${hex} 30%, transparent)`,
  color: `color-mix(in srgb, ${hex} var(--asignable-tinta, 100%), var(--text))`,
});

export function ChipEstadoProyecto({ proyecto, data, siempre = false }) {
  const estado = normalizarEstadoProyecto(proyecto.estado);
  if (!siempre && estado === 'ejecucion') return null;
  const cat = data?.catalogos?.estadosProyecto.find((e) => e.id === estado);
  if (cat) return <span className="chip" style={estiloAsignable(cat.color)}>{cat.nombre}</span>;
  return <span className="chip">{ESTADO_PROYECTO_LABEL[estado] ?? estado}</span>;
}

export function ChipPipeline({ proyecto }) {
  if (!proyecto.etapaEstudio) return null;
  return (
    <span className="chip chip--accent" title="Etapa del estudio">
      {ETAPA_ESTUDIO_LABEL[proyecto.etapaEstudio] ?? proyecto.etapaEstudio}
    </span>
  );
}

export function ChipCategoria({ proyecto, data }) {
  const cat = data?.catalogos?.categorias.find((c) => c.id === proyecto.categoriaId);
  if (!cat) return null;
  return <span className="chip" style={estiloAsignable(cat.color)} title="Categoría del estudio">{cat.nombre}</span>;
}

export function Kpi({ label, value, tone = '', hero = false, detalle = null }) {
  return (
    <div className={`mod-kpi ${tone} ${hero ? 'mod-kpi--hero' : ''}`}>
      <span>{label}</span>
      <strong className="tnum">{value}</strong>
      {detalle && <small className="mod-kpi-detalle">{detalle}</small>}
    </div>
  );
}

export function Progress({ pct, label = 'Avance' }) {
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

// Indicador sobrio del esfuerzo declarado: diez marcas finas, tantas llenas
// como el nivel (1 a 10). Monocromo: la intensidad la da el conteo, no el
// color. Lectura compartida por el Plan de trabajo y Equipo › Carga actual.
export const textoFactorEsfuerzo = (nivel) => {
  const factor = factorDeEsfuerzo(nivel);
  return `${String(Math.round(factor * 10) / 10).replace('.', ',')} ${factor === 1 ? 'día' : 'días'}`;
};
export function EsfuerzoNivel({ esfuerzo, mixto = false, supuesto = false }) {
  const nivel = nivelDeEsfuerzo(esfuerzo) ?? 5;
  const etiqueta = mixto ? 'Esfuerzo distinto por persona' : supuesto ? `Sin esfuerzo declarado: cuenta como ${nivel} de 10` : `Esfuerzo ${nivel} de 10`;
  if (mixto) {
    return (
      <span className="esfuerzo-nivel" data-mixto="" role="img" aria-label={etiqueta}
        title={`${etiqueta}: abre el detalle para ver el de cada uno`}>
        <b aria-hidden="true">Varía</b>
      </span>
    );
  }
  return (
    <span
      className="esfuerzo-nivel"
      data-esfuerzo={nivel}
      data-supuesto={supuesto || undefined}
      role="img"
      aria-label={etiqueta}
      title={`${etiqueta}: cada día cuenta como ${textoFactorEsfuerzo(nivel)} de carga`}
    >
      <b className="tnum" aria-hidden="true">{nivel}</b>
      {ESFUERZO_NIVELES.map((paso) => <i key={paso} data-activo={paso <= nivel || undefined} />)}
    </span>
  );
}

// `onToggleTarea`: con él, las casillas de la entrada se marcan ahí mismo.
export function LogEntry({ entrada, resp, proyecto, onToggleTarea = null }) {
  return (
    <article className="log-entry" data-tipo={entrada.tipo}>
      {/* Cabecera por bloques (sin «·»): tipo, quién y cuándo, y el proyecto
          como píldora teñida con su color. */}
      <div className="log-entry-meta">
        <ChipTipo tipo={entrada.tipo} />
        <span className="log-entry-quien">
          {resp && <Avatar resp={resp} title="" />}
          <span className="log-entry-quien-texto">
            {resp && <strong>{resp.nombre}</strong>}
            <time dateTime={entrada.fecha}>{fmtCorto(entrada.fecha)}</time>
          </span>
        </span>
        {proyecto && (
          <span className="log-entry-proyecto" style={{ '--p-color': colorPintado(proyecto.color ?? 'var(--primary)') }}>
            <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} />
          </span>
        )}
        {entrada.importSource?.importId && <span className="log-entry-source" title="Entrada creada al confirmar una importación de cronograma">Importación Excel</span>}
      </div>
      <BitacoraFormattedContent texto={entrada.texto} onToggleTarea={onToggleTarea} />
    </article>
  );
}
