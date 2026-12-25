import { useId } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { IconAlerta, IconHistorial } from '../lib/icons.js';
import AppDialogHeader from './AppDialogHeader.jsx';
import { useAtrasCierra } from './useAtrasCierra.js';
import './confirm-action-dialog.css';

export default function ConfirmActionDialog({
  title,
  subtitle,
  eyebrow = 'Revisión antes de confirmar',
  tone = 'default',
  details = [],
  // Alternativas con consecuencias distintas: { nombre, valor, lista: [{ id, titulo, detalle }], alCambiar }.
  opciones = null,
  // Lo que haga falta ver antes de decidir y no cabe en `details`, como una tabla.
  cuerpo = null,
  note,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  confirmDisabled = false,
  busy = false,
  onConfirm,
  onClose,
  restoreFocusRef = null,
  fallbackFocusRef = null,
  children,
}) {
  const descriptionId = useId();
  useAtrasCierra(true, () => { if (!busy) onClose(); });

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && !busy && onClose()}
      purpose="form"
      width="var(--dialog-width-form)"
      role={tone === 'destructive' ? 'alertdialog' : undefined}
      aria-label={title}
      aria-describedby={children ? descriptionId : undefined}
    >
      <AppDialogHeader
        title={title}
        subtitle={subtitle}
        onClose={onClose}
        closeDisabled={busy}
        restoreFocusRef={restoreFocusRef}
        fallbackFocusRef={fallbackFocusRef}
      />
      <div className="astryx-dialog-cuerpo confirm-action" data-tone={tone}>
        <div className="confirm-action-intro">
          <span aria-hidden="true">{tone === 'destructive' ? <IconAlerta /> : <IconHistorial />}</span>
          <div><span className="micro-label">{eyebrow}</span>{children && <div id={descriptionId}>{children}</div>}</div>
        </div>
        {details.length > 0 && (
          <dl className="confirm-action-details">
            {details.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
          </dl>
        )}
        {cuerpo}
        {opciones && (
          <fieldset className="confirm-action-opciones" aria-label={opciones.nombre}>
            {opciones.lista.map((o) => (
              <label key={o.id} data-elegida={opciones.valor === o.id || undefined}>
                <input type="radio" name={`${descriptionId}-opcion`} checked={opciones.valor === o.id} onChange={() => opciones.alCambiar(o.id)} />
                <span><b>{o.titulo}</b>{o.detalle && <small>{o.detalle}</small>}</span>
              </label>
            ))}
          </fieldset>
        )}
        {note && <p className="confirm-action-note">{note}</p>}
        <div className="dialog-actions">
          <Button label={cancelLabel} variant="ghost" isDisabled={busy} onClick={onClose} />
          <Button
            label={busy ? 'Procesando…' : confirmLabel}
            variant={tone === 'destructive' ? 'destructive' : 'primary'}
            isDisabled={confirmDisabled || busy}
            onClick={onConfirm}
          />
        </div>
      </div>
    </Dialog>
  );
}
