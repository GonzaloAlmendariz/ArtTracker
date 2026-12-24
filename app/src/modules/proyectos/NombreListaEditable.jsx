import { useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { IconButton } from '../../components/ui.jsx';
import { IconDesplegar, IconEditar } from '../../lib/icons.js';

// El nombre de una fila de la lista. Con `onAbrir` (entregables), el nombre
// abre su detalle de lectura y editar es una acción aparte: el lápiz de la
// esquina (dueño, 1 oct). Sin `onAbrir` (insumos), el nombre se edita directo.
export default function NombreListaEditable({
  nombre,
  // Una línea tenue bajo el nombre (de qué actividad sale el entregable).
  detalle = null,
  tipo,
  Icon,
  buttonRef,
  onEdit,
  onAbrir = null,
  abierto = false,
  detalleId,
  tieneBorrador = false,
  // 'seleccionar' (dic 2026): el detalle vive en el inspector de la derecha;
  // el nombre lo selecciona en vez de desplegarlo bajo la fila.
  modo = 'desplegar',
  tabIndex,
}) {
  const selecciona = Boolean(onAbrir) && modo === 'seleccionar';
  const anchorRef = useRef(null);
  const etiquetaRef = useRef(null);
  const [truncado, setTruncado] = useState(false);

  useLayoutEffect(() => {
    const etiqueta = etiquetaRef.current;
    if (!etiqueta) return undefined;

    const medir = () => setTruncado(etiqueta.scrollWidth > etiqueta.clientWidth);
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(medir);
    observer.observe(etiqueta);
    return () => observer.disconnect();
  }, [nombre]);

  return (
    <>
      <button
        ref={(node) => {
          anchorRef.current = node;
          buttonRef?.(node);
        }}
        type="button"
        tabIndex={tabIndex}
        className={`${Icon ? 'entregable-name' : 'insumo-name'} lista-nombre-editable`}
        aria-label={selecciona
          ? `Ver el detalle de ${tipo} ${nombre}`
          : onAbrir
          ? `${abierto ? 'Ocultar' : 'Ver'} el detalle de ${tipo} ${nombre}`
          : tieneBorrador
            ? `Continuar edición de ${tipo} ${nombre}, borrador sin guardar`
            : `Editar ${tipo} ${nombre}`}
        aria-expanded={onAbrir && !selecciona ? abierto : undefined}
        aria-current={selecciona && abierto ? 'true' : undefined}
        aria-controls={onAbrir && abierto ? detalleId : undefined}
        onClick={onAbrir ?? onEdit}
      >
        {Icon && <Icon aria-hidden="true" />}
        <span className="lista-nombre-copia">
          <span ref={etiquetaRef} className="lista-nombre-texto">{nombre}</span>
          {detalle && <small>{detalle}</small>}
        </span>
        {tieneBorrador && <Badge variant="neutral" label="Borrador" />}
        {/* El detalle se abre de a uno: la flecha dice cuál está abierto. */}
        {onAbrir && !selecciona && <IconDesplegar className="lista-nombre-flecha" data-abierto={abierto || undefined} aria-hidden="true" />}
      </button>
      {onAbrir && onEdit && (
        <IconButton
          className="lista-editar"
          label={tieneBorrador ? `Continuar edición de ${tipo} ${nombre}, borrador sin guardar` : `Editar ${tipo} ${nombre}`}
          tooltip={tieneBorrador ? 'Continuar edición' : `Editar ${tipo}`}
          tooltipAlignment="end"
          Icon={IconEditar}
          onClick={onEdit}
        />
      )}
      {truncado && (
        <Tooltip
          anchorRef={anchorRef}
          content={nombre}
          focusTrigger="always"
          hasHoverIndication={false}
        />
      )}
    </>
  );
}
