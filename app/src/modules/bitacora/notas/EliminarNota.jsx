// Eliminar una nota: qué cambió en el plan y si eso se queda o vuelve atrás.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import AppDialogHeader from '../../../components/AppDialogHeader.jsx';
import { conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { planAlEliminar } from '../../../lib/notas-plan/corregir.js';
import { ListaDeCambios, rotuloDeCambio } from '../escribir/rotulos.jsx';
import { conColor } from '../ProyectosEnBarra.jsx';

const nombres = (cambios) => new Intl.ListFormat('es', { type: 'conjunction' }).format([...new Set(cambios.map((c) => `"${c.nombre}"`))]);

export default function EliminarNota({ data, nota, proyecto, alCerrar, alEliminar }) {
  const plan = useMemo(() => planAlEliminar(data, nota), [data, nota]);
  const [vuelve, setVuelve] = useState(false);
  const rotulos = plan.cambios.map((c, i) => ({ ...rotuloDeCambio(c), clave: i }));
  const quedan = plan.quedan.filter((c) => c.nombre);
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && alCerrar()} purpose="form" width="var(--dialog-width-form)" role="alertdialog" aria-label="Eliminar nota">
      <AppDialogHeader title="Eliminar nota" subtitle={[proyecto?.nombre, conDia(deIso(nota.fecha))].filter(Boolean).join(', ')} onClose={alCerrar} />
      <div className="astryx-dialog-cuerpo nt-eliminar" style={conColor(proyecto)}>
        {rotulos.length > 0 && (
          <section>
            <h3>Cambios de esta nota en el plan</h3>
            <ListaDeCambios rotulos={rotulos} />
            {plan.conCada > 0 && <p>{plan.conCada === 1 ? '1 fecha más se movió con ella' : `${plan.conCada} fechas más se movieron con ella`}</p>}
          </section>
        )}
        {plan.sePuede && (
          <div className="nt-eliminar-plan" role="radiogroup" aria-label="Cambios en el plan">
            {[[false, 'Conservar los cambios'], [true, 'Deshacer también los cambios']].map(([valor, texto]) => (
              <label key={texto}><input type="radio" name="plan-de-la-nota" checked={vuelve === valor} onChange={() => setVuelve(valor)} />{texto}</label>
            ))}
            {vuelve && quedan.length > 0 && <p>{nombres(quedan)} {quedan.length === 1 ? 'se conserva: cambió' : 'se conservan: cambiaron'} después de la nota</p>}
          </div>
        )}
        <div className="dialog-actions">
          <Button label="Cancelar" variant="ghost" onClick={alCerrar} />
          <Button label="Eliminar nota" variant="destructive" onClick={() => alEliminar(vuelve ? plan.deshacer : null)} />
        </div>
      </div>
    </Dialog>
  );
}
