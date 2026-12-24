// Cerrar una micro sin abrir la ventana (dueño, 23 dic 2026): queda a nombre de
// quien la tiene asignada. La ventana sale solo cuando falta un dato.
import { bloqueoFinalizacionActividad, rangoMicro, responsablesDeActividad } from './domain.js';
import { esperaActiva } from './esperas.js';

// `modo`: 'directo', 'que-dia' (ya venció: se pregunta cuándo se hizo) o
// 'ventana' (macro, sin responsable, espera a alguien o le falta algo).
export function cierreDeUnToque(data, actividad, kind, hoy) {
  const ventana = { modo: 'ventana', ids: [], previsto: null };
  if (kind !== 'micro' || !actividad || actividad.estado === 'hecha' || esperaActiva(actividad)) return ventana;
  if (bloqueoFinalizacionActividad(data, kind, actividad.id).bloqueada) return ventana;
  const activas = new Set((data?.responsables ?? []).filter((r) => r.estado !== 'retirado').map((r) => r.id));
  const ids = responsablesDeActividad(actividad).filter((id) => activas.has(id));
  if (!ids.length) return ventana;
  const previsto = actividad.fecha ? rangoMicro(actividad).fin : null;
  return previsto && previsto < hoy ? { modo: 'que-dia', ids, previsto } : { modo: 'directo', ids, previsto };
}

// El registro guarda un instante. Un día anterior se guarda a mediodía de Lima,
// para que se lea como ese día en cualquier zona.
export const momentoDelDia = (dia, hoy) => (!dia || dia >= hoy ? new Date().toISOString() : `${dia}T17:00:00.000Z`);
