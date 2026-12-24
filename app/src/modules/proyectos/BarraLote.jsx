import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import SelectorFecha from '../../components/SelectorFecha.jsx';
import { useEnTelefono } from '../../lib/use-en-telefono.js';
import { Avatar } from '../../components/ui.jsx';
import { IconCerrar, IconHecha, IconEquipo } from '../../lib/icons.js';

// Cambiar varias a la vez: mover, quién y marcar hechas (dueño, 23 dic 2026).
// "Mover" pide el día de la primera; las demás conservan su distancia en días
// hábiles. Cada acción se aplica de una vez y se deshace desde el aviso.
export default function BarraLote({ cantidad, primera, responsables, onAplicar, onTerminar }) {
  const vacia = cantidad === 0;
  const enTelefono = useEnTelefono();
  const barra = (
    <div className="acts-lote" role="toolbar" aria-label="Cambiar varias a la vez">
      <strong className="acts-lote-cuenta tnum" aria-live="polite">{vacia ? 'Marca una fila' : cantidad}{!vacia && <span> {cantidad === 1 ? 'elegida' : 'elegidas'}</span>}</strong>
      <SelectorFecha etiqueta="Día al que pasa la primera" valor={primera} texto="Mover" detalle="" isDisabled={vacia}
        onCambio={(fecha) => fecha && fecha !== primera && onAplicar({ tipo: 'mover', fecha })} />
      <DropdownMenu hasChevron={false} menuWidth="var(--popover-menu-width)" isMenuOpen={vacia ? false : undefined}
        button={{ label: 'Quién', icon: <IconEquipo aria-hidden="true" />, variant: 'secondary', isDisabled: vacia }}
        items={responsables.map((persona) => ({
          label: persona.nombre, icon: <Avatar resp={persona} />, onClick: () => onAplicar({ tipo: 'responsable', responsableId: persona.id }),
        }))} />
      <button type="button" className="btn-ghost" disabled={vacia} onClick={() => onAplicar({ tipo: 'hecha' })}>
        <IconHecha aria-hidden="true" /> Marcar hechas
      </button>
      <button type="button" className="icon-btn" aria-label="Terminar selección" title="Terminar selección" aria-keyshortcuts="Escape" onClick={onTerminar}>
        <IconCerrar aria-hidden="true" />
      </button>
    </div>
  );
  // En el teléfono va fija sobre el menú. Dentro de la vista quedaba al final
  // del Plan: lo que la contiene tiene animación y ancla ahí lo fijo.
  return enTelefono ? createPortal(barra, document.body) : barra;
}

// En el teléfono se entra manteniendo el dedo sobre una fila.
export function usePresionLarga(alMantener) {
  const [presion, setPresion] = useState(null); // { x, y, dato }
  useEffect(() => {
    if (!presion) return undefined;
    let cumplida = false;
    const reloj = window.setTimeout(() => {
      cumplida = true;
      alMantener(presion.dato);
    }, 480);
    const mueve = (e) => { if (Math.hypot(e.clientX - presion.x, e.clientY - presion.y) > 8) setPresion(null); };
    const suelta = () => setPresion(null);
    // El toque que sigue al soltar no abre el detalle.
    const traga = (e) => { if (cumplida) { e.preventDefault(); e.stopPropagation(); } };
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', suelta);
    window.addEventListener('pointercancel', suelta);
    window.addEventListener('click', traga, { capture: true });
    return () => {
      window.clearTimeout(reloj);
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', suelta);
      window.removeEventListener('pointercancel', suelta);
      window.setTimeout(() => window.removeEventListener('click', traga, { capture: true }), 60);
    };
  }, [presion]); // eslint-disable-line react-hooks/exhaustive-deps
  return (dato) => ({
    onPointerDown: (e) => { if (e.pointerType === 'touch') setPresion({ x: e.clientX, y: e.clientY, dato }); },
  });
}
