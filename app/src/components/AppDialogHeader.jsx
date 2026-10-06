import { useEffect, useRef } from 'react';
import { DialogHeader } from '@astryxdesign/core/Dialog';
import { IconCerrar } from '../lib/icons.js';
import { resolveConnectedFocusTarget } from '../lib/focus-restoration.js';
import { IconButton } from './ui.jsx';
import './app-dialog-header.css';

const CAMPO_EDITABLE = [
  'input:not([type="hidden"]):not([disabled]):not([readonly])',
  'select:not([disabled])',
  'textarea:not([disabled]):not([readonly])',
  '[contenteditable="true"]',
  // El selector de fechas de la app reemplaza al campo de fecha nativo.
  '.sf-disparador:not([disabled])',
].join(', ');

// Un diálogo de formulario empieza en su primer campo: el título se lee igual
// (es el nombre accesible del diálogo) y se puede escribir sin un Tab previo.
// Un diálogo sin campos (confirmaciones) deja el foco en el título.
function enfocarPrimerCampo(dialogo) {
  if (!dialogo || dialogo.contains(document.activeElement) === false) return;
  if (document.activeElement?.matches(CAMPO_EDITABLE)) return;
  const marcado = dialogo.querySelector('[data-autofocus]');
  const campo = marcado ?? [...dialogo.querySelectorAll(CAMPO_EDITABLE)]
    .find((nodo) => nodo.getClientRects().length > 0);
  campo?.focus({ preventScroll: true });
}

export default function AppDialogHeader({
  onClose,
  // Botones antes del de cerrar (p. ej. abrir el anotador en panel aparte).
  acciones = null,
  closeDisabled = false,
  restoreFocusRef = null,
  fallbackFocusRef = null,
  ...props
}) {
  const capturedFocusRef = useRef(
    document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : null,
  );
  const closeControlRef = useRef(null);

  useEffect(() => {
    // Astryx enfoca el título al montar y abre el <dialog> después; se espera
    // un cuadro para que el diálogo ya sea visible.
    const cuadro = requestAnimationFrame(() => enfocarPrimerCampo(closeControlRef.current?.closest('dialog')));
    return () => cancelAnimationFrame(cuadro);
  }, []);

  useEffect(() => {
    const closeControl = closeControlRef.current;

    return () => {
      requestAnimationFrame(() => {
        const returnFocus = resolveConnectedFocusTarget(
          restoreFocusRef?.current,
          capturedFocusRef.current,
          fallbackFocusRef?.current,
        );
        if (!closeControl?.isConnected) returnFocus?.focus();
      });
    };
  }, []);

  return (
    <div className="app-dialog-header">
      <DialogHeader
        {...props}
        endContent={(
          <>
          {acciones}
          <IconButton
            buttonRef={closeControlRef}
            className="app-dialog-close"
            label="Cerrar diálogo"
            Icon={IconCerrar}
            onClick={onClose}
            disabled={closeDisabled}
            disabledReason={closeDisabled ? 'Espera a que termine la operación' : undefined}
          />
          </>
        )}
      />
    </div>
  );
}
