// Al guardar una nota corregida, lo que la corrección cambiaría en el plan:
// una fila por decisión, con sus dos salidas a la vista.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import AppDialogHeader from '../../../components/AppDialogHeader.jsx';
import { Dialog } from '../../../components/DialogoFormulario.jsx';
import { conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { diaEnZona } from '../../../lib/operaciones/reloj.js';

export default function CambiosAlCorregir({ filas, alCerrar, alGuardar }) {
  const [elegidas, setElegidas] = useState({});
  const eleccion = (f) => elegidas[f.clave] ?? f.elegida;
  const faltan = filas.some((f) => !f.cambioDespues && eleccion(f) == null);
  return (
    <Dialog isOpen onOpenChange={(abierto) => !abierto && alCerrar()} purpose="form" width="var(--dialog-width-form)">
      <AppDialogHeader title="Cambios en el plan" onClose={alCerrar} />
      <div className="astryx-dialog-cuerpo">
        <ul className="np-correcciones">
          {filas.map((f) => (
            <li key={f.clave}>
              <span className="np-correccion-que">
                <strong>{f.nombre}</strong>
                {f.tipo === 'quita' && <small>Se quitó de la nota</small>}
                {f.mas.length > 0 && <small>También {f.mas.length === 1 ? f.mas[0].nombre : `${f.mas.length} actividades que dependen de ella`}</small>}
              </span>
              {f.cambioDespues ? (
                <p className="np-correccion-despues">
                  Queda como está{f.cambioDespues.cuando ? `: cambió después, el ${conDia(deIso(diaEnZona(new Date(f.cambioDespues.cuando))))}` : ''}.
                  {f.cambioDespues.motivo && <q>{f.cambioDespues.motivo}</q>}
                </p>
              ) : (
                <span className="filter-chips" role="radiogroup" aria-label={f.nombre}>
                  {[[true, f.si], [false, f.no]].map(([valor, texto]) => (
                    <button key={texto} type="button" className="filter-chip" role="radio" aria-checked={eleccion(f) === valor} aria-pressed={eleccion(f) === valor}
                      onClick={() => setElegidas((e) => ({ ...e, [f.clave]: valor }))}>{texto}</button>
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="dialog-actions">
          <span className="dialog-actions-espacio" />
          <Button label="Volver a la nota" variant="ghost" onClick={alCerrar} />
          <Button label="Guardar" variant="primary" isDisabled={faltan} title={faltan ? 'Falta elegir' : undefined} onClick={() => alGuardar(elegidas)} />
        </div>
      </div>
    </Dialog>
  );
}
