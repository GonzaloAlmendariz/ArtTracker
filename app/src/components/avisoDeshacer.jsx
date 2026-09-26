// Un arrastre deja siempre el mismo retorno (U17): un aviso que dice qué
// cambió y ofrece «Deshacer» durante 8 s, como en el Plan de trabajo.
import { Button } from '@astryxdesign/core/Button';
import { cambioDeshacible } from '../lib/deshacer.js';

export function aplicarConDeshacer({ toast, mutate, cambio, siCambioDespues = null, colecciones, mensaje, uniqueID }) {
  const deshacible = cambioDeshacible(cambio, { siCambioDespues, ...(colecciones ? { colecciones } : {}) });
  mutate(deshacible.aplicar);
  let cerrar = null;
  cerrar = toast({
    body: mensaje,
    uniqueID,
    autoHideDuration: 8000,
    endContent: (
      <Button label="Deshacer" variant="ghost" size="sm" onClick={() => { mutate(deshacible.deshacer); cerrar?.(); }} />
    ),
  });
  return deshacible;
}
