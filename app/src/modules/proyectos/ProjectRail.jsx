import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import { useListFocus } from '@astryxdesign/core/hooks';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { progresoProyecto } from '../../lib/domain.js';
import { IconAnterior, IconCartera, IconSiguiente } from '../../lib/icons.js';
import { estadoCicloProyecto, proyectoFinalizado, proyectosVisiblesEnRail } from '../../lib/project-lifecycle.js';
import './project-rail.css';

// Solo activos al frente: los proyectos en marcha (ejecución) encabezan el
// rail; planificación e iniciado los siguen sin perder su orden relativo.
const ORDEN_OPERATIVO = { ejecucion: 0, planificacion: 1, iniciado: 2 };
const ordenarOperativos = (proyectos) => proyectos
  .map((project, index) => ({ project, index }))
  .sort((a, b) =>
    (ORDEN_OPERATIVO[estadoCicloProyecto(a.project.estado).id] ?? 9)
    - (ORDEN_OPERATIVO[estadoCicloProyecto(b.project.estado).id] ?? 9)
    || a.index - b.index)
  .map(({ project }) => project);

function ProjectRailItem({ active, className = '', color, detail, icon, label, onSelect, tabbable = active }) {
  const anchorRef = useRef(null);
  const nameRef = useRef(null);
  const metaRef = useRef(null);
  const [truncated, setTruncated] = useState(false);
  const [suppressTooltip, setSuppressTooltip] = useState(false);

  useLayoutEffect(() => {
    const name = nameRef.current;
    const meta = metaRef.current;
    if (!name || !meta) return undefined;

    const measure = () => setTruncated(
      name.scrollWidth > name.clientWidth || meta.scrollWidth > meta.clientWidth,
    );
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(measure);
    observer.observe(name);
    observer.observe(meta);
    return () => observer.disconnect();
  }, [detail, label]);

  const accessibleLabel = `${label} · ${detail}`;
  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className={`project-rail-item ${className} ${active ? 'is-active' : ''}`.trim()}
        style={color ? { '--p-color': color } : undefined}
        aria-current={active ? 'page' : undefined}
        aria-label={accessibleLabel}
        tabIndex={tabbable ? 0 : -1}
        onPointerDown={() => setSuppressTooltip(true)}
        onPointerCancel={() => setSuppressTooltip(false)}
        onPointerLeave={() => setSuppressTooltip(false)}
        onBlur={() => setSuppressTooltip(false)}
        onClick={onSelect}
      >
        {icon}
        <span className="project-rail-copy">
          <strong ref={nameRef}>{label}</strong>
          <small ref={metaRef} className="tnum">{detail}</small>
        </span>
      </button>
      {truncated && !suppressTooltip && (
        <Tooltip
          anchorRef={anchorRef}
          content={accessibleLabel}
          focusTrigger="always"
          hasHoverIndication={false}
        />
      )}
    </>
  );
}

export default function ProjectRail({
  data,
  projects = data.proyectos,
  selectedProjectId,
  onSelectProject,
  portfolio = null,
  className = '',
  label = 'Proyectos',
  incluirFinalizados = false,
  soloActivos = false,
}) {
  const railRef = useRef(null);
  const railId = useId();
  const {
    listRef,
    handleKeyDown: handleListKeyDown,
    handleFocus: handleListFocus,
  } = useListFocus({
    itemSelector: '.project-rail-item',
    orientation: 'horizontal',
    wrap: false,
    hasRovingTabIndex: true,
  });
  const [railOverflow, setRailOverflow] = useState({
    hasOverflow: false,
    overflowStart: false,
    overflowEnd: false,
  });
  const finalizados = projects.filter(proyectoFinalizado);
  const seleccionadoFinalizado = finalizados.some((project) => project.id === selectedProjectId);
  const [mostrarFinalizados, setMostrarFinalizados] = useState(seleccionadoFinalizado);
  useEffect(() => {
    if (seleccionadoFinalizado) setMostrarFinalizados(true);
  }, [seleccionadoFinalizado]);
  const { hasOverflow, overflowStart, overflowEnd } = railOverflow;
  const operativos = ordenarOperativos(proyectosVisiblesEnRail(projects, { incluirFinalizados: false, soloActivos }));
  const proyectosVisibles = incluirFinalizados && mostrarFinalizados ? [...operativos, ...finalizados] : operativos;
  const railItemCount = proyectosVisibles.length + (portfolio ? 1 : 0) + (incluirFinalizados && finalizados.length ? 1 : 0);
  const proyectoSeleccionadoVisible = proyectosVisibles.some((project) => project.id === selectedProjectId);

  const setRailRef = useCallback((node) => {
    railRef.current = node;
    listRef.current = node;
  }, [listRef]);

  const desplazarRail = useCallback((direction) => {
    const rail = railRef.current;
    const item = rail?.querySelector('.project-rail-item');
    if (!rail || !item) return;
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap || getComputedStyle(rail).gap) || 0;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({
      left: direction * (item.offsetWidth + gap),
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, []);

  const measureRail = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;

    const tolerance = 1;
    const maxScroll = rail.scrollWidth - rail.clientWidth;
    const nextOverflow = {
      hasOverflow: rail.scrollWidth > rail.clientWidth + tolerance,
      overflowStart: Math.abs(rail.scrollLeft) > tolerance,
      overflowEnd: Math.abs(rail.scrollLeft) < maxScroll - tolerance,
    };
    setRailOverflow((current) => (
      current.hasOverflow === nextOverflow.hasOverflow
      && current.overflowStart === nextOverflow.overflowStart
      && current.overflowEnd === nextOverflow.overflowEnd
        ? current
        : nextOverflow
    ));
  }, []);

  const mantenerActivoVisible = useCallback(() => {
    const rail = railRef.current;
    const activo = rail?.querySelector('[aria-current="page"]');
    if (!rail || !activo) return;

    const railRect = rail.getBoundingClientRect();
    const activoRect = activo.getBoundingClientRect();
    if (activoRect.left >= railRect.left && activoRect.right <= railRect.right) return;

    activo.scrollIntoView({
      behavior: 'auto',
      block: 'nearest',
      inline: 'nearest',
    });
  }, []);

  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return undefined;

    const handleRailResize = () => {
      measureRail();
      mantenerActivoVisible();
    };
    handleRailResize();
    if (typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(handleRailResize);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [mantenerActivoVisible, measureRail, railItemCount]);

  useEffect(() => {
    mantenerActivoVisible();
  }, [mantenerActivoVisible, portfolio?.active, selectedProjectId]);

  return (
    <div className="project-rail-frame" data-overflow={hasOverflow || undefined}>
      {hasOverflow && (
        <IconButton
          className="project-rail-control"
          label={overflowStart ? 'Desplazar proyectos hacia la izquierda' : 'Inicio de la lista de proyectos'}
          tooltip={overflowStart ? 'Proyectos anteriores' : 'Inicio de la lista'}
          icon={<IconAnterior aria-hidden="true" />}
          size="sm"
          variant="ghost"
          isDisabled={!overflowStart}
          tabIndex={-1}
          aria-controls={railId}
          onClick={() => desplazarRail(-1)}
        />
      )}
      <nav
        id={railId}
        ref={setRailRef}
        className={`project-rail ${className}`.trim()}
        aria-label={label}
        aria-describedby={`${railId}-instructions`}
        onFocus={(event) => {
          handleListFocus(event);
          event.target.closest?.('.project-rail-item')?.scrollIntoView({
            behavior: 'auto',
            block: 'nearest',
            inline: 'nearest',
          });
        }}
        onKeyDown={handleListKeyDown}
        onScroll={measureRail}
      >
        <VisuallyHidden id={`${railId}-instructions`}>
          Usa las flechas izquierda y derecha para recorrer los proyectos; Inicio y Fin saltan a los extremos.
        </VisuallyHidden>
      {portfolio && (
        <ProjectRailItem
          active={portfolio.active}
          className="is-portfolio"
          detail={portfolio.meta ?? `${proyectosVisibles.length} en cartera`}
          icon={<span className="project-rail-icon"><IconCartera aria-hidden="true" /></span>}
          label={portfolio.label ?? 'Todos los proyectos'}
          onSelect={portfolio.onSelect}
          tabbable={portfolio.active || !proyectoSeleccionadoVisible}
        />
      )}

      {proyectosVisibles.map((project, index) => {
        const progress = progresoProyecto(data, project.id);
        const active = !portfolio?.active && selectedProjectId === project.id;
        const detail = `${project.codigo} · ${estadoCicloProyecto(project.estado).label} · ${progress}%`;
        return (
          <ProjectRailItem
            key={project.id}
            active={active}
            color={project.color}
            detail={detail}
            icon={<IconoProyecto proyecto={project} size="estandar" />}
            label={project.nombre}
            onSelect={() => onSelectProject(project.id)}
            tabbable={active || (!proyectoSeleccionadoVisible && index === 0)}
          />
        );
      })}

      {incluirFinalizados && finalizados.length > 0 && (
        <ProjectRailItem
          active={false}
          className="is-archive"
          detail={mostrarFinalizados ? 'Volver a solo activos' : 'Consulta bajo demanda'}
          icon={<span className="project-rail-icon"><IconCartera aria-hidden="true" /></span>}
          label={mostrarFinalizados ? 'Ocultar histórico' : `Histórico (${finalizados.length})`}
          onSelect={() => setMostrarFinalizados((actual) => !actual)}
          tabbable={!proyectoSeleccionadoVisible && operativos.length === 0}
        />
      )}

      {proyectosVisibles.length === 0 && !portfolio && (
        <p className="project-rail-empty">No hay proyectos visibles en esta sección.</p>
      )}
      </nav>
      {hasOverflow && (
        <IconButton
          className="project-rail-control"
          label={overflowEnd ? 'Desplazar proyectos hacia la derecha' : 'Fin de la lista de proyectos'}
          tooltip={overflowEnd ? 'Más proyectos' : 'Fin de la lista'}
          icon={<IconSiguiente aria-hidden="true" />}
          size="sm"
          variant="ghost"
          isDisabled={!overflowEnd}
          tabIndex={-1}
          aria-controls={railId}
          onClick={() => desplazarRail(1)}
        />
      )}
    </div>
  );
}
