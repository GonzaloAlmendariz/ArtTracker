// Los puntos de la pauta que el equipo dejó sin marcar al enviar. Nada se agrega
// solo: un botón los pasa a las observaciones.
import { Button } from '@astryxdesign/core/Button';
import { puntosSinMarcar } from '../lib/ayudas-al-devolver.js';
import { IconAlerta } from '../lib/icons.js';
import './puntos-sin-marcar.css';

export default function PuntosSinMarcar({ ronda, onAgregar }) {
  const faltan = puntosSinMarcar(ronda);
  if (!faltan.length) return null;
  return (
    <section className="aviso-revision" aria-label="Puntos de la pauta sin marcar">
      <IconAlerta aria-hidden="true" />
      <div>
        <strong>Sin marcar en la pauta</strong>
        <ul>{faltan.map((texto) => <li key={texto}>{texto}</li>)}</ul>
      </div>
      <Button label="Agregar a las observaciones" variant="secondary" size="sm" onClick={() => onAgregar(faltan)} />
    </section>
  );
}
