// La reunión de estatus, proyecto por proyecto: lo que pasó en la semana, lo que
// viene y los acuerdos, que se escriben como cualquier nota con el plan al lado.
// El plan parte de cómo estaba en la reunión anterior.
// Cada nota se guarda al pasar al siguiente y queda en la sesión; al volver a
// abrirla se sigue donde quedó.
import { useMemo, useState } from 'react';
import { PageHeader } from '../../components/ui.jsx';
import { hoyISO, uid } from '../../lib/domain.js';
import { insumoDeReunion, tituloDePaso, vieneHasta } from '../../lib/insumo-reunion.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { reunionEnCurso } from '../../lib/notas-plan/reunion.js';
import EscribirConPlan from '../bitacora/escribir/EscribirConPlan.jsx';

// `sesionId`: 'nueva' o la reunión que se retoma.
export default function ReunionConPlan({ data, mutate, sesionId, proyectoInicial = null, alGuardar, alTerminar }) {
  const [id] = useState(() => (sesionId === 'nueva' ? uid('reu') : sesionId));
  const sesion = useMemo(() => reunionEnCurso(data, { id, hoy: hoyISO() }), [data, id]);
  // El resumen y lo que hay que conversar son de la reunión de hoy; a una pasada
  // solo se le agregan notas.
  const hoy = hoyISO();
  const insumo = useMemo(() => (sesion.fecha === hoy ? insumoDeReunion(data, { hoy, fecha: hoy }) : null), [data, hoy, sesion.fecha]);
  const reunion = useMemo(() => {
    const filas = new Map((insumo?.proyectos ?? []).map((p) => [p.id, p]));
    return {
      ...sesion,
      puntosDe: (pid) => filas.get(pid)?.puntos ?? [],
      semanaDe: (pid) => {
        const fila = filas.get(pid);
        return fila ? { titulo: tituloDePaso(insumo), paso: fila.paso, viene: vieneHasta(fila, insumo.hasta) } : null;
      },
      alGuardar: () => alGuardar(id), alTerminar: () => alTerminar(id),
    };
  }, [sesion, insumo, id, alGuardar, alTerminar]);
  return (
    <div className="page-frame has-toolbar gestion-frame">
      <PageHeader
        className="reu-encabezado"
        eyebrow="Reuniones"
        title={`Reunión del ${conDia(deIso(sesion.fecha))}`}
        action={<button type="button" className="btn-ghost" onClick={() => alTerminar(id)}>Terminar</button>}
      />
      <EscribirConPlan data={data} mutate={mutate} proyectoInicial={proyectoInicial} reunion={reunion} />
    </div>
  );
}
