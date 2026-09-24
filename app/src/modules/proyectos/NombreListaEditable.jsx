import { useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Tooltip } from '@astryxdesign/core/Tooltip';

export default function NombreListaEditable({
  nombre,
  tipo,
  Icon,
  buttonRef,
  onEdit,
  tieneBorrador = false,
}) {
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
        className={`${Icon ? 'entregable-name' : 'insumo-name'} lista-nombre-editable`}
        aria-label={tieneBorrador
          ? `Continuar edición de ${tipo} ${nombre}; borrador sin guardar`
          : `Editar ${tipo} ${nombre}`}
        onClick={onEdit}
      >
        {Icon && <Icon aria-hidden="true" />}
        <span ref={etiquetaRef} className="lista-nombre-texto">{nombre}</span>
        {tieneBorrador && <Badge variant="neutral" label="Borrador" />}
      </button>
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
