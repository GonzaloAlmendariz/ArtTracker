// Aviso de borrador recuperado: «Se recuperó lo que estabas escribiendo (hora)»
// con «Descartar borrador»; de otro día, «Borrador del mié 23 dic» y, donde el
// texto se lee con su fecha, «Pasar a hoy». Lo usan los formularios que guardan borrador.
// Sin `onDescartar` el aviso va solo: la página ya tiene su «Descartar».
import { Button } from '@astryxdesign/core/Button';
import { IconHistorial } from '../lib/icons.js';
import { hoyISO } from '../lib/domain.js';
import { conDia, deIso } from '../lib/notas-plan/dias.js';
import { diaDelBorrador, horaDelBorrador } from '../lib/borrador.js';
import './aviso-borrador.css';

export default function AvisoBorrador({ borrador, onDescartar, alPasarAHoy = null }) {
  if (!borrador) return null;
  const hora = horaDelBorrador(borrador);
  const dia = diaDelBorrador(borrador);
  const deOtroDia = dia && dia !== hoyISO();
  return (
    <p className="aviso-borrador" role="status">
      <IconHistorial aria-hidden="true" />
      <span>{deOtroDia ? `Borrador del ${conDia(deIso(dia))}` : `Se recuperó lo que estabas escribiendo${hora ? ` (${hora.replace(/\s/g, '\u00a0')})` : ''}.`}</span>
      {deOtroDia && alPasarAHoy && <Button label="Pasar a hoy" variant="ghost" size="sm" onClick={alPasarAHoy} />}
      {onDescartar && <Button label={deOtroDia ? 'Descartar' : 'Descartar borrador'} variant="ghost" size="sm" onClick={onDescartar} />}
    </p>
  );
}
