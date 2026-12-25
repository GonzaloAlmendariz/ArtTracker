// Mover varias a la vez: qué se mueve, de qué día a cuál, y por qué. Todavía no
// se guardó nada; "No mover" lo deja como estaba. Si alguna es oficial (pactada
// con el cliente), el motivo se elige como en una fecha oficial suelta.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CampoMotivoCambio, { motivoValido } from '../../components/CampoMotivoCambio.jsx';
import { fmtSegunAnio, hoyISO } from '../../lib/domain.js';
import './motivo-lote.css';

const A_LA_VISTA = 6;

export default function MotivoLoteDialog({ movidas: { lista, oficial }, onClose, onMover }) {
  const [motivo, setMotivo] = useState('');
  const hoy = hoyISO();
  const listo = oficial ? motivoValido(motivo) : Boolean(motivo.trim());
  const aLaVista = lista.length > A_LA_VISTA + 1 ? lista.slice(0, A_LA_VISTA) : lista;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title={lista.length === 1 ? 'Mover una actividad' : `Mover ${lista.length} actividades`} onClose={onClose} />
      <form className="astryx-dialog-cuerpo form-stack" onSubmit={(event) => { event.preventDefault(); if (listo) onMover(motivo.trim()); }}>
        <ul className="motivo-lote">
          {aLaVista.map((x) => (
            <li key={`${x.kind}:${x.id}`}>
              <span>{x.nombre}</span>
              <span className="motivo-lote-fechas tnum"><s>{fmtSegunAnio(x.de, hoy)}</s> <b>{fmtSegunAnio(x.a, hoy)}</b></span>
            </li>
          ))}
          {aLaVista.length < lista.length && <li className="motivo-lote-resto">y {lista.length - aLaVista.length} más</li>}
        </ul>
        {oficial ? <CampoMotivoCambio valor={motivo} onCambio={setMotivo} autoFocus /> : (
          <label className="motivo-lote-campo">Motivo del cambio
            <input className="input" maxLength={200} value={motivo} autoFocus onChange={(event) => setMotivo(event.target.value)} />
          </label>
        )}
        <div className="dialog-actions">
          <span style={{ flex: 1 }} />
          <Button label="No mover" variant="ghost" onClick={onClose} />
          <Button label="Mover" variant="primary" isDisabled={!listo} tooltip={listo ? undefined : 'Falta el motivo del cambio'} onClick={() => onMover(motivo.trim())} />
        </div>
      </form>
    </Dialog>
  );
}
