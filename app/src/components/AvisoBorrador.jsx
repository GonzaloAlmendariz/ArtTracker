// Aviso de borrador recuperado: «Se recuperó lo que estabas escribiendo (hora)»
// con «Descartar borrador». Lo usan los formularios que guardan borrador.
// Sin `onDescartar` el aviso va solo: la página ya tiene su «Descartar».
import { Button } from '@astryxdesign/core/Button';
import { IconHistorial } from '../lib/icons.js';
import { horaDelBorrador } from '../lib/borrador.js';
import './aviso-borrador.css';

export default function AvisoBorrador({ borrador, onDescartar }) {
  if (!borrador) return null;
  const hora = horaDelBorrador(borrador);
  return (
    <p className="aviso-borrador" role="status">
      <IconHistorial aria-hidden="true" />
      <span>Se recuperó lo que estabas escribiendo{hora ? ` (${hora})` : ''}.</span>
      {onDescartar && <Button label="Descartar borrador" variant="ghost" size="sm" onClick={onDescartar} />}
    </p>
  );
}
