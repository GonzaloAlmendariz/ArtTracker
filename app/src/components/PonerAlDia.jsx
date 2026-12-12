import { useMemo } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import AppDialogHeader from './AppDialogHeader.jsx';
import { MarcaEstado } from './Estado.jsx';
import { AccionesRapidas, FechaRapida, useCierreRapido } from './CierreRapido.jsx';
import { urgenciasDeHoy } from '../lib/hoy.js';
import { fmtCorto } from '../lib/domain.js';

// Lo vencido o del día de un proyecto, para cerrarlo de un toque (dic 2026).
export function pendientesParaPonerAlDia(data, proyectoId, hoy) {
  const r = urgenciasDeHoy(data, hoy);
  return [...r.grupos.atrasado, ...r.grupos.hoy].filter((i) => i.proyectoId === proyectoId && i.lote);
}

// «Poner al día» (dic 2026): desde el encabezado de cada proyecto, lo que ya
// pasó y la app aún no sabe. Cada fila se cierra con un toque y se deshace
// desde el aviso; la lista se acorta sola.
export default function PonerAlDia({ data, proyecto, hoy, onCerrar, restoreFocusRef }) {
  const items = useMemo(() => pendientesParaPonerAlDia(data, proyecto.id, hoy), [data, proyecto.id, hoy]);
  const rapida = useCierreRapido({ data, hoy });
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && onCerrar()} purpose="form" width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title="Poner al día"
        subtitle={items.length
          ? 'Marca lo que ya pasó. Cada cambio se puede deshacer desde el aviso.'
          : 'Nada vencido ni pendiente para hoy en este proyecto.'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo poner-al-dia">
        {items.length > 0 && (
          <ul className="poner-al-dia-lista" aria-label={`Pendientes de ${proyecto.nombre}`}>
            {items.map((item) => (
              <li key={item.clave} className="hoy-li-rapido poner-al-dia-fila">
                <span className="poner-al-dia-texto">
                  <strong>{item.titulo}</strong>
                  <small>
                    {item.detalle}
                    {item.fecha ? ` · ${item.fecha === hoy ? 'hoy' : fmtCorto(item.fecha)}` : ''}
                  </small>
                  {item.aviso && <MarcaEstado tono={item.tono ?? 'pendiente'}>{item.aviso}</MarcaEstado>}
                </span>
                <AccionesRapidas item={item} ctl={rapida} hoy={hoy} />
                <FechaRapida item={item} ctl={rapida} hoy={hoy} />
              </li>
            ))}
          </ul>
        )}
        <div className="dialog-actions">
          <span className="dialog-actions-espacio" />
          <Button label="Listo" variant="primary" onClick={onCerrar} />
        </div>
      </div>
    </Dialog>
  );
}
