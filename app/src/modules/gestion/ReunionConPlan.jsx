// La reunión de estatus, proyecto por proyecto: la misma vista de escribir
// notas con el plan al lado, que parte de cómo estaba en la reunión anterior.
// Cada nota se guarda al pasar al siguiente y queda en la sesión; al volver a
// abrirla se sigue donde quedó.
import { useMemo, useState } from 'react';
import { PageHeader } from '../../components/ui.jsx';
import { hoyISO, uid } from '../../lib/domain.js';
import { insumoDeReunion } from '../../lib/insumo-reunion.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';
import { reunionEnCurso } from '../../lib/notas-plan/reunion.js';
import EscribirConPlan from '../bitacora/escribir/EscribirConPlan.jsx';

// `sesionId`: 'nueva' o la reunión que se retoma.
export default function ReunionConPlan({ data, mutate, sesionId, proyectoInicial = null, alGuardar, alTerminar }) {
  const [id] = useState(() => (sesionId === 'nueva' ? uid('reu') : sesionId));
  const sesion = useMemo(() => reunionEnCurso(data, { id, hoy: hoyISO() }), [data, id]);
  // Lo que hay que conversar es de la reunión de hoy; a una pasada solo se le
  // agregan notas.
  const hoy = hoyISO();
  const puntos = useMemo(() => (sesion.fecha === hoy ? new Map(insumoDeReunion(data, { hoy, fecha: hoy }).proyectos.map((p) => [p.id, p.puntos])) : new Map()), [data, hoy, sesion.fecha]);
  const reunion = useMemo(() => ({ ...sesion, puntosDe: (pid) => puntos.get(pid) ?? [], alGuardar: () => alGuardar(id), alTerminar: () => alTerminar(id) }), [sesion, puntos, id, alGuardar, alTerminar]);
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
