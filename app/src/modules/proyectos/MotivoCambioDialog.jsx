// «Agregar motivo» desde el aviso de un arrastre: en un cronograma estricto,
// por qué se movió la fecha. Se anota en el último cambio de la actividad.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CampoMotivoCambio from '../../components/CampoMotivoCambio.jsx';

export default function MotivoCambioDialog({ nombre, onClose, onGuardar }) {
  const [motivo, setMotivo] = useState('');
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={`Motivo del cambio de «${nombre}»`} onClose={onClose} />
      <form className="astryx-dialog-cuerpo form-stack" onSubmit={(event) => { event.preventDefault(); if (motivo.trim()) onGuardar(motivo); }}>
        <CampoMotivoCambio valor={motivo} onCambio={setMotivo} autoFocus />
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="Cancelar" variant="ghost" onClick={onClose} />
          <Button label="Guardar motivo" variant="primary" isDisabled={!motivo.trim()} onClick={() => onGuardar(motivo)} />
        </div>
      </form>
    </Dialog>
  );
}
