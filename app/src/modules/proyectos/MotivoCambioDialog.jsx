// Mover una fecha oficial en el cronograma (arrastre): por qué se movió. Se
// anota en el último cambio de la actividad; cancelar deshace el movimiento,
// porque una fecha pactada con el cliente no se cambia sin motivo (U5).
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CampoMotivoCambio, { motivoValido } from '../../components/CampoMotivoCambio.jsx';

export default function MotivoCambioDialog({ nombre, textoCancelar = 'Deshacer el cambio', onClose, onGuardar }) {
  const [motivo, setMotivo] = useState('');
  const listo = motivoValido(motivo);
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={`Motivo del cambio de "${nombre}"`} onClose={onClose} />
      <form className="astryx-dialog-cuerpo form-stack" onSubmit={(event) => { event.preventDefault(); if (listo) onGuardar(motivo); }}>
        <CampoMotivoCambio valor={motivo} onCambio={setMotivo} autoFocus />
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label={textoCancelar} variant="ghost" onClick={onClose} />
          <Button label="Guardar motivo" variant="primary" isDisabled={!listo} tooltip={listo ? undefined : 'Elige el motivo del cambio'} onClick={() => onGuardar(motivo)} />
        </div>
      </form>
    </Dialog>
  );
}
