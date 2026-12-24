// Quitar del plan una fase, una macro o una micro: se quita al momento y el aviso
// dice qué se conserva, con "Deshacer". Solo pregunta con una macro que tiene
// micros, para elegir si se van con ella.
import { useState } from 'react';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { entregablesDeMacro, entregablesDeMicro } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';

const cuantas = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

// Lo que cuelga de la actividad.
export function loQueContiene(data, { kind, id, proyectoId }) {
  const proyecto = data.proyectos.find((p) => p.id === (proyectoId ?? [...data.macros, ...data.micros].find((x) => x.id === id)?.proyectoId));
  if (!proyecto) return { proyecto: null, micros: [], macros: [], entregables: [] };
  const micros = kind === 'macro' ? data.micros.filter((mi) => mi.macroId === id) : [];
  const macros = kind === 'fase' ? data.macros.filter((m) => m.proyectoId === proyecto.id && m.etapaId === id) : [];
  const entregables = kind === 'macro' ? entregablesDeMacro(proyecto, id) : kind === 'micro' ? entregablesDeMicro(proyecto, id) : [];
  return { proyecto, micros, macros, entregables, deMicros: micros.flatMap((mi) => entregablesDeMicro(proyecto, mi.id)) };
}

export function textoAlEliminar({ nombre }, { micros, macros, entregables, deMicros = [] }, conMicros) {
  const siguen = [...entregables, ...(conMicros ? deMicros : [])].length;
  const partes = [
    `"${nombre}" eliminada${conMicros && micros.length ? ` con ${cuantas(micros.length, 'micro', 'micros')}` : ''}`,
    siguen > 0 && (siguen === 1 ? 'El entregable sigue en Entregables' : `Los ${siguen} entregables siguen en Entregables`),
    !conMicros && micros.length > 0 && (micros.length === 1 ? 'La micro queda en "Micros sin macro"' : `Las ${micros.length} micros quedan en "Micros sin macro"`),
    macros.length > 0 && (macros.length === 1 ? 'La macro queda en "Macros sin fase"' : `Las ${macros.length} macros quedan en "Macros sin fase"`),
  ].filter(Boolean);
  return partes.join('. ');
}

export function eliminarActividad({ data, mutate, toast, actividad, conMicros = false }) {
  const contenido = loQueContiene(data, actividad);
  if (!contenido.proyecto) return;
  const { kind, id } = actividad;
  aplicarConDeshacer({
    toast, mutate, colecciones: ['macros', 'micros', 'proyectos'], uniqueID: 'actividad-eliminada',
    cambio: kind === 'macro' ? mut.delMacro(id, { conMicros }) : kind === 'micro' ? mut.delMicro(id) : mut.delSub(contenido.proyecto.id, 'etapas', id),
    mensaje: textoAlEliminar(actividad, contenido, conMicros),
  });
}

export default function EliminarMacro({ macro, micros, onClose, onConfirm }) {
  const [alcance, setAlcance] = useState('sola');
  const n = micros.length;
  return (
    <ConfirmActionDialog
      title="Eliminar macro"
      tone="destructive"
      confirmLabel={alcance === 'sola' ? 'Eliminar macro' : `Eliminar con ${cuantas(n, 'micro', 'micros')}`}
      onClose={onClose}
      onConfirm={() => onConfirm(alcance === 'todo')}
      opciones={{
        nombre: 'Micros de la macro', valor: alcance, alCambiar: setAlcance,
        lista: [
          { id: 'sola', titulo: 'Solo la macro', detalle: n === 1 ? 'Su micro se conserva sin macro' : `Sus ${n} micros se conservan sin macro` },
          { id: 'todo', titulo: n === 1 ? 'La macro y su micro' : `La macro y sus ${n} micros` },
        ],
      }}
    >
      <b>{macro.nombre}</b>
    </ConfirmActionDialog>
  );
}
