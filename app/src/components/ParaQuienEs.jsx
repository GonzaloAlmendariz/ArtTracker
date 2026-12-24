// Con el visto bueno dado y sin saber si el documento va al cliente: uno
// interno termina aquí; el otro queda por enviar.
import { Button } from '@astryxdesign/core/Button';

export default function ParaQuienEs({ onElegir }) {
  return (
    <>
      <Button label="No, es interno" variant="secondary" size="sm" onClick={() => onElegir('interno')} />
      <Button label="Sí, va al cliente" variant="secondary" size="sm" onClick={() => onElegir('cliente')} />
    </>
  );
}
