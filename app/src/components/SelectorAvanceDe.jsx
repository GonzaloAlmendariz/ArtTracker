// «Es avance de»: el entregable del cronograma formal que este adelanta
// (dueño, 1 oct: «muchas veces versiones anticipadas de un entregable en
// cronograma formal»). Opcional; solo ofrece los formales del proyecto.
import { Selector } from '@astryxdesign/core/Selector';
import { fmtCorto } from '../lib/domain.js';
import { esEntregableFormal } from '../lib/revision.js';

export function opcionesAvanceDe(proyecto, propioId = null) {
  return (proyecto?.entregables ?? [])
    .filter((item) => item.id !== propioId && esEntregableFormal(item))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))
    .map((item) => ({ value: item.id, label: `${item.nombre}, ${fmtCorto(item.fecha)}` }));
}

// `enFila`: dentro de una fila de controles de una sola altura (Revisar lo
// acordado), sin etiqueta encima; la opción elegida dice «Avance de …».
export default function SelectorAvanceDe({ proyecto, propioId = null, valor = null, onCambio, enFila = false }) {
  const opciones = opcionesAvanceDe(proyecto, propioId);
  if (!opciones.length) return null;
  return (
    <Selector
      label="Es avance de"
      isLabelHidden={enFila}
      placeholder="No es avance de otro"
      hasClear
      options={enFila ? opciones.map((opcion) => ({ ...opcion, label: `Avance de ${opcion.label}` })) : opciones}
      value={valor ?? null}
      onChange={(valor) => onCambio(valor ?? null)}
    />
  );
}
