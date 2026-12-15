import { Button } from '@astryxdesign/core/Button';
import { verComoEquipo } from '../lib/como-equipo.js';
import './aviso-servidor.css';

// «Ver como equipo»: un aviso tranquilo abajo, mientras coordinación mira la
// app tal como la ve el equipo. Nada se guarda en este modo.
export default function AvisoComoEquipo() {
  return (
    <section className="aviso-servidor" data-tipo="como-equipo" role="status" aria-live="polite" aria-label="Vista del equipo">
      <span className="aviso-servidor-texto">
        <strong>Estás viendo lo que ve el equipo</strong>
        <span>Sin tus vistas de gestión y en solo lectura: nada de lo que hagas aquí se guarda.</span>
      </span>
      <Button label="Volver a mi vista" variant="primary" size="sm" onClick={() => verComoEquipo(false)} />
    </section>
  );
}
