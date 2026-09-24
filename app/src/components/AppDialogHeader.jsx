import { useEffect, useRef } from 'react';
import { DialogHeader } from '@astryxdesign/core/Dialog';
import { IconCerrar } from '../lib/icons.js';
import { resolveConnectedFocusTarget } from '../lib/focus-restoration.js';
import { IconButton } from './ui.jsx';
import './app-dialog-header.css';

export default function AppDialogHeader({
  onClose,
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
          <IconButton
            buttonRef={closeControlRef}
            className="app-dialog-close"
            label="Cerrar diálogo"
            Icon={IconCerrar}
            onClick={onClose}
            disabled={closeDisabled}
            disabledReason={closeDisabled ? 'Espera a que termine la operación' : undefined}
          />
        )}
      />
    </div>
  );
}
